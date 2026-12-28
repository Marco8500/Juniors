import * as THREE from 'three';
import { CRANEO } from './man.js';
import { noiseTex, noiseGrad, embroidery, peloTex } from './textures.js';

// Versión ligera (móviles): una lectura por el eje dominante en vez de tres
export const LIG = { on: false }; const vivos = new Set();
export function aligera(on) { LIG.on = on; for (const m of vivos) { if (on) m.defines.LIGERO = 1; else delete m.defines.LIGERO; if (m.userData.sheen !== undefined) m.sheen = on ? 0 : m.userData.sheen; m.needsUpdate = true; } }
const TRI = /* glsl */`
#ifdef LIGERO
  vec2 uvd(vec3 p, vec3 n){ vec3 a=abs(n); return a.x>a.y&&a.x>a.z?p.zy:a.y>a.z?p.xz:p.xy; }
  vec4 tri(sampler2D t, vec3 p, vec3 n){ return texture2D(t,uvd(p,n)); }
  vec3 triG(sampler2D t, vec3 p, vec3 n, float hi){ vec3 a=abs(n); vec4 A=texture2D(t,uvd(p,n)); vec2 g=mix(A.xy,A.zw,hi)*2.-1.; return a.x>a.y&&a.x>a.z?vec3(0.,g.y,g.x):a.y>a.z?vec3(g.x,0.,g.y):vec3(g.x,g.y,0.); }
#else
  vec4 tri(sampler2D t, vec3 p, vec3 n){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z+1e-5; return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; }
  vec3 triG(sampler2D t, vec3 p, vec3 n, float hi){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z+1e-5; vec4 A=texture2D(t,p.zy),B=texture2D(t,p.xz),C=texture2D(t,p.xy); vec2 a=mix(A.xy,A.zw,hi)*2.-1.,b=mix(B.xy,B.zw,hi)*2.-1.,c=mix(C.xy,C.zw,hi)*2.-1.; return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z; }
#endif
  vec3 bumpN(vec3 vp, vec3 N, float h, float s, float fd){ vec2 d=vec2(dFdx(h),dFdy(h))*s; vec3 sx=dFdx(vp), sy=dFdy(vp); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(d.x*r1+d.y*r2); return normalize(abs(det)*N-g); }
`;
const TAN = /* glsl */`
  vec3 tanN(vec2 T, vec2 g){ vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); vec2 ux=dFdx(T), uy=dFdy(T); float d=ux.x*uy.y-uy.x*ux.y; if(abs(d)<1e-12) return vec3(0.); float s=sign(d); vec3 a=(px*uy.y-py*ux.y)*s, b=(py*ux.x-px*uy.x)*s; return -(a/(length(a)+1e-9)*g.x+b/(length(b)+1e-9)*g.y); }
  vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy)*2.-1.; }
`;
// Material PBR que calcula color, metal, rugosidad y relieve en el espacio de reposo del modelo.
function restMat({ uniforms = {}, vert = '', frag, base = {}, physical = false, ao = false, uv = false }) {
  const m = physical ? new THREE.MeshPhysicalMaterial(base) : new THREE.MeshStandardMaterial(base);
  m.userData.u = uniforms; vivos.add(m); m.addEventListener('dispose', () => vivos.delete(m)); if (physical && base.sheen) m.userData.sheen = base.sheen; if (LIG.on) { m.defines.LIGERO = 1; if (physical) m.sheen = 0; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    const decl = Object.entries(uniforms).map(([k, u]) => `uniform ${u.t} ${k};`).join('\n');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying mat3 vRM;\n${ao ? 'attribute float ao; varying float vAO;' : ''}${uv ? 'varying vec2 vT;' : ''}${uv === 2 ? 'attribute vec4 color; varying vec4 vZ;' : ''}\n${decl}`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\nvRM=normalMatrix;\n#ifdef USE_SKINNING\nvRM=normalMatrix*mat3(skinMatrix);\n#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest=position; vRestN=normal;${ao ? 'vAO=ao;' : ''}${uv ? 'vT=uv;' : ''}${uv === 2 ? 'vZ=color;' : ''}\n${vert}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying mat3 vRM;${ao ? 'varying float vAO;' : ''}${uv ? 'varying vec2 vT;' : ''}${uv === 2 ? 'varying vec4 vZ;' : ''}\n${decl}\n${TRI}${uv ? TAN : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 P=vRest, RN=normalize(vRestN); vec3 col=diffuseColor.rgb; float metal=metalness, rough=roughness, hgt=0.; vec3 grd=vec3(0.), nv=vec3(0.);\n${frag}\ndiffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal-faceDirection*(vRM*(grd-RN*dot(grd,RN)))+nv*faceDirection);');
  };
  m.customProgramCacheKey = () => frag + vert + ao + uv;
  return m;
}
const C = (c) => ({ t: 'vec3', value: new THREE.Color(c) });
const F = (v) => ({ t: 'float', value: v });
const T = (v) => ({ t: 'sampler2D', value: v });

// ---- Pelajes ----
export const COATS = {
  negro: ['#0c0a09', '#1a1512', 0], 'negro bragado': ['#0c0a09', '#d8d0c4', 1], 'negro mulato': ['#17110d', '#2f231a', 0],
  colorado: ['#4a2212', '#6b371c', 0], castaño: ['#3a1c0e', '#140b07', 2], cárdeno: ['#8a8987', '#151516', 3], 'cárdeno oscuro': ['#5a5a5b', '#0f0f11', 3],
  'berrendo en negro': ['#0e0c0b', '#ddd6ca', 4], 'berrendo en colorado': ['#4a2212', '#d9cfbd', 4], jabonero: ['#a88d68', '#c8b08a', 0],
  ensabanado: ['#cfc6b6', '#e8e1d4', 0], burraco: ['#0d0b0a', '#c9c1b5', 5], chorreado: ['#432213', '#120b08', 6], melocotón: ['#95603a', '#b98357', 0],
};
export function bullMaterial() {
  const u = { cA: C('#0c0a09'), cB: C('#fff'), pat: F(0), seed: F(0), fat: F(0), hump: F(0), largo: F(0), ancho: F(0), pt: T(peloTex()), dust: F(0.3), sudor: F(0), nt: T(noiseTex()), ng: T(noiseGrad()) };
  return restMat({
    uniforms: u, base: { roughness: 0.5, metalness: 0 }, ao: true,
    vert: `float hb=smoothstep(1.05,1.36,position.y)*smoothstep(.12,.45,position.z)*(1.-smoothstep(.72,.95,position.z));
      float bl=smoothstep(.42,.6,position.y)*(1.-smoothstep(.95,1.15,position.y))*smoothstep(-.75,-.4,position.z)*(1.-smoothstep(.3,.6,position.z));
      transformed.z+=largo*min(0.,position.z-.3); transformed.x*=1.+ancho*bl;
      transformed+=normal*(fat*bl+hump*hb+fat*.35*smoothstep(.5,.75,position.y)*(1.-smoothstep(.75,.95,position.z)));`,
    frag: `vec4 n1=tri(nt,P*.55+seed,RN), n2=tri(nt,P*vec3(3.,2.,1.2)+seed,RN);
      vec3 w=pow(abs(RN),vec3(4.)); w/=w.x+w.y+w.z+1e-5; float lg=smoothstep(.62,.5,P.y+.12*(n2.r-.5)), hd=smoothstep(.86,.98,P.z); vec2 wv=(n2.rg-.5)*.05; float K=4.4;
#ifdef LIGERO
      vec4 fur; vec3 fg; if(w.x>.45){ vec4 s=lg>.5?texture2D(pt,(vec2(P.z,P.y)+wv)*K):texture2D(pt,(vec2(P.y+P.z*.35,P.z)+wv)*K); fur=s; s=s*2.-1.; fg=lg>.5?vec3(0.,s.y,s.x):vec3(0.,s.x,s.y); } else if(w.y>w.z){ fur=texture2D(pt,(P.xz+wv)*K); fg=vec3(fur.x*2.-1.,0.,fur.y*2.-1.); } else { fur=texture2D(pt,(P.xy+wv)*K); fg=vec3(fur.xy*2.-1.,0.); }
#else
      vec4 sA=texture2D(pt,(vec2(P.y+P.z*.35,P.z)+wv)*K), sL=texture2D(pt,(vec2(P.z,P.y)+wv)*K), sB=texture2D(pt,(P.xz+wv)*K), sC=texture2D(pt,(P.xy+wv)*K);
      vec4 fA=mix(sA,sL,lg), fur=fA*w.x+sB*w.y+sC*w.z; vec2 gA=sA.xy*2.-1., gL=sL.xy*2.-1., gB=sB.xy*2.-1., gC=sC.xy*2.-1.;
      vec3 fg=mix(vec3(0.,gA.x,gA.y),vec3(0.,gL.y,gL.x),lg)*w.x+vec3(gB.x,0.,gB.y)*w.y+vec3(gC.x,gC.y,0.)*w.z;
#endif
      col=cA*(.72+.56*n2.g); float m=0.;
      if(pat<.5) m=smoothstep(.5,.75,n1.r)*.3;
      else if(pat<1.5) m=smoothstep(.0,-.05,P.y-.52+.1*(n2.r-.5))*step(-.55,P.z)*(1.-smoothstep(.3,.42,P.z))*smoothstep(.36,.42,P.y)*step(abs(P.x),.24);
      else if(pat<2.5) m=smoothstep(.6,.2,P.y)*.85+hd*.8+smoothstep(1.2,1.4,P.y)*.6;
      else if(pat<3.5) m=smoothstep(.3,.75,fur.a*.55+n2.b*.25+n1.g*.3-.05+.4*hd+.35*smoothstep(.62,.3,P.y)+.2*smoothstep(.4,.7,P.z)*smoothstep(1.,.7,P.y));
      else if(pat<4.5){ float q=n1.r*.7+n2.r*.22+fur.a*.08-.45*smoothstep(.5,.68,P.z)-.28*smoothstep(-.42,-.62,P.z)*smoothstep(.55,.8,P.y)-.14*smoothstep(.55,.3,P.y); m=smoothstep(.33,.38,q); }
      else if(pat<5.5) m=smoothstep(.6,.66,n1.r*.6+n2.r*.32+fur.a*.08+.25*smoothstep(.75,.5,P.y))*(1.-hd);
      else m=smoothstep(.45,.95,.5+.5*sin(P.z*30.+n1.r*26.+n2.r*9.))*smoothstep(.45,.7,P.y)*(.35+.45*n2.g);
      col=mix(col,cB*(.82+.3*fur.a),clamp(m,0.,1.));
      col*=.42+.75*fur.b+.35*(fur.a-.5); float mo=smoothstep(1.12,1.32,P.y)*smoothstep(.25,.5,P.z)*(1.-smoothstep(1.02,1.12,P.z));
      grd=fg*(.55+.3*mo)+triG(ng,P*vec3(3.,2.,1.2),RN,1.)*.07; rough=mix(.62,.42,sudor)-.16*fur.b+.1*mo;
      float curl=smoothstep(1.36,1.44,P.y)*smoothstep(.84,.92,P.z)*(1.-smoothstep(1.02,1.1,P.z)); grd+=curl*triG(ng,P*14.,RN,0.)*.9; rough+=curl*.25; col*=1.-curl*.35*tri(nt,P*14.,RN).b;
      float na=smoothstep(.024,.012,length((P-vec3(sign(P.x)*.05,1.178,1.275))*vec3(1.,1.3,.5))); col*=1.-.9*na; 
      float muz=smoothstep(1.215,1.25,P.z+(1.12-P.y)*.25); col=mix(col,vec3(.03,.026,.026),muz); rough=mix(rough,.3+.2*n2.b,muz); grd*=1.-.75*muz; grd+=muz*triG(ng,P*9.,RN,1.)*.35;
      float ear=smoothstep(.17,.2,abs(P.x))*smoothstep(1.375,1.35,P.y)*step(1.2,P.y)*step(.8,P.z)*step(.35,RN.z); col=mix(col,vec3(.13,.07,.055),ear*.8);
      float hoof=smoothstep(.078,.066,P.y); col=mix(col,vec3(.05,.042,.036)*(.5+n2.g),hoof); rough=mix(rough,.42,hoof);
      float tuft=step(P.z,-.7)*smoothstep(.5,.44,P.y)*step(abs(P.x),.08); col=mix(col,cA*.6,tuft); grd+=tuft*triG(ng,P*vec3(40.,4.,40.),RN,0.)*.6;
      float du=dust*(smoothstep(.5,.04,P.y)*.7+smoothstep(.55,1.,n2.r)*.2); col=mix(col,vec3(.42,.3,.17),du*.5); rough=mix(rough,.95,du); grd*=1.-.8*hoof;
      col*=.35+.65*vAO;`,
  });
}
// Cada mapa nace con su color medio: aunque la red tarde o falle nunca se ve negro. Si falla, lo reintenta.
const tex = {}, MEDIO = { 'piel1.jpg': '#daa282', 'piel2.jpg': '#c49478', 'caballo.jpg': '#71767b' }, llegadas = {};
const punto = (c) => { const k = document.createElement('canvas'); k.width = k.height = 4; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 4, 4); return k; };
const trae = (t, n, i = 0) => new Promise((si) => { const m = new Image(); m.onload = () => { t.dispose(); t.image = m; t.needsUpdate = true; si(true); }; m.onerror = () => { if (i > 4) return si(false); setTimeout(() => trae(t, n, i + 1).then(si), 600 * 2 ** i); }; m.src = `/tex/${n}`; });
export const textura = (n, col = true) => { if (tex[n]) return tex[n]; const t = tex[n] = Object.assign(new THREE.Texture(punto(MEDIO[n] || '#777')), { flipY: false, anisotropy: 8, colorSpace: col ? THREE.SRGBColorSpace : THREE.NoColorSpace }); t.needsUpdate = true; llegadas[n] = trae(t, n); return t; };
export const texturasListas = (ms) => Promise.race([Promise.all(Object.values(llegadas)), new Promise((s) => setTimeout(s, ms))]);
// Piel: mapa fotográfico CC0 teñido al tono elegido, poros, barba y labios
export function skinMaterial() {
  const u = { pm: T(textura('piel1.jpg')), pm2: T(textura('piel2.jpg')), edad: F(0), nt: T(noiseTex()), ng: T(noiseGrad()), hairC: C('#1a110c'), beard: F(0.35), patilla: F(0.4), sudor: F(0), cr: { t: 'vec3', value: new THREE.Vector3(CRANEO.boca, CRANEO.bocaz, CRANEO.menton) } };
  return restMat({
    uniforms: u, base: { color: '#b98062', roughness: 0.5 }, ao: true, uv: 1,
    frag: `vec3 a=mix(texture2D(pm,vT).rgb,texture2D(pm2,vT).rgb,edad); float l=dot(a,vec3(.3,.6,.1)); vec2 px=vec2(1./1230.,1./1424.)*1.2; float lx=dot(texture2D(pm,vT+vec2(px.x,0.)).rgb,vec3(.3,.6,.1))-dot(texture2D(pm,vT-vec2(px.x,0.)).rgb,vec3(.3,.6,.1)), ly=dot(texture2D(pm,vT+vec2(0.,px.y)).rgb,vec3(.3,.6,.1))-dot(texture2D(pm,vT-vec2(0.,px.y)).rgb,vec3(.3,.6,.1));
      col=mix(vec3(dot(a,vec3(.33))),a,.72)/vec3(.62,.46,.365)*mix(vec3(dot(col,vec3(.33))),col,.86); vec4 n=tri(nt,P*9.,RN), f=tri(nt,P*46.,RN); col*=.93+.14*n.g; nv=tanN(vT,vec2(lx,ly)*1.6*(1.-smoothstep(.0008,.004,fwidth(vT.x)))); grd=triG(ng,P*60.,RN,0.)*.035;
      rough=.52+.14*f.g-.1*sudor; float ax=abs(P.x);
      if(P.y>1.4){ float k=smoothstep(cr.y-.075,cr.y-.045,P.z); rough-=.07*k*smoothstep(.03,.0,ax);
        float lip=smoothstep(1.2,.7,length(vec2(ax,P.y-cr.x)/vec2(.026,.0105)))*k; col=mix(col,col*vec3(.98,.74,.72),lip); rough=mix(rough,.4,lip);
        float top=cr.x+.012+.42*max(0.,ax-.034)+.2*max(0.,cr.y-.045-P.z); float bd=smoothstep(top+.008,top-.008,P.y+(n.r-.5)*.012)*smoothstep(cr.z-.028,cr.z-.004,P.y+max(0.,P.z-cr.y+.05)*.12)*smoothstep(cr.y-.105,cr.y-.08,P.z)*(1.-lip);
        float bi=smoothstep(.0065,.003,abs(P.y-cr.x-.0145-ax*.0))*smoothstep(.029,.02,ax)*k; bd=max(bd,bi); float pe=smoothstep(.35,.75,f.a); float pt=smoothstep(.052,.058,ax)*smoothstep(cr.y-.112,cr.y-.1,P.z)*smoothstep(cr.y-.07,cr.y-.084,P.z)*smoothstep(cr.x+.002,cr.x+.022,P.y+(n.r-.5)*.02)*smoothstep(cr.x+.105,cr.x+.09,P.y)*patilla*1.5; pt=min(pt,1.);
        float bw=bd*clamp(beard*1.5,0.,1.); col=mix(col,mix(col*vec3(.5,.5,.56),hairC*1.6,.25+.65*smoothstep(.35,.85,beard)*pe),bw*(.6+.4*pe)); col=mix(col,mix(col*.45,hairC*1.6,.4+.5*pe),pt*(.45+.5*pe)); rough=mix(rough,.7,max(bw,pt));
        col=mix(col,col*vec3(1.05,.86,.82),.3*smoothstep(.035,.0,distance(vec3(ax,P.yz),vec3(.044,cr.x+.035,cr.y-.03)))); }
      col*=mix(vec3(.46,.36,.34),vec3(1.),vAO);`,
  });
}
const pelo = (map, corte, extra = {}) => new THREE.MeshStandardMaterial({ map: textura(map), alphaTest: corte, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.6, envMapIntensity: 0.7, color: '#120c08', ...extra });
export const hairMaterial = (n) => pelo(`pelo${n}.png`, 0.42);
export const puntasMaterial = (h) => { const m = h.clone(); m.alphaTest = 0.04; m.alphaToCoverage = false; m.transparent = true; m.depthWrite = false; m.opacity = 0.85; m.side = THREE.FrontSide; m.polygonOffset = true; m.polygonOffsetFactor = -1; return m; };
export const browMaterial = () => pelo('cejas.png', 0.02, { transparent: true, alphaTest: 0.01, alphaToCoverage: false, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
export const lashMaterial = () => pelo('pestanas.png', 0.01, { transparent: true, alphaToCoverage: false, depthWrite: false, color: '#0a0706', roughness: 0.9 });
export const monteraMaterial = () => restMat({ uniforms: { nt: T(noiseTex()), ng: T(noiseGrad()) }, base: { color: '#0b0a0a', roughness: 0.95 }, frag: `float s=tri(nt,P*14.,RN).b; vec2 q=vec2(atan(P.x,P.z-.06)*14.,P.y*95.); q.x+=step(1.,mod(q.y,2.))*.5; vec2 k=fract(q)-.5; float b=1.-smoothstep(.2,.55,length(k)); col*=.35+1.1*b+.4*s; grd=triG(ng,P*14.,RN,0.)*.9+vec3(-k.x*P.z*8.,-k.y,k.x*P.x*8.)*.7;` });

// Traje de luces: cada prenda lleva su zona (vZ.r), la distancia al borde (vZ.g) y coordenadas de patronaje en metros (vT)
const suitU = () => ({ mainC: C('#7a1420'), gold: C('#d9a441'), sock: C('#d9718f'), sash: C('#101010'), emb: T(embroidery('clasico')), emg: T(embroidery('clasico').userData.grad), nt: T(noiseTex()), ng: T(noiseGrad()), dens: F(1) });
export function suitMaterial(u = suitU()) {
  return restMat({
    uniforms: u, base: { roughness: 0.45, side: THREE.DoubleSide }, ao: true, uv: 2,
    frag: `float z=floor(vZ.r*15.9375+.5), d=vZ.g*.1, th=0., rel=0.; vec2 t=vT*2.; vec4 n1=tri(nt,P*3.1,RN), n2=tri(nt,P*vec3(40.,9.,40.),RN); vec3 raso=mainC*(.78+.3*n2.g+.14*(n1.g-.5)); vec4 E1=texture2D(emb,t*6.4), E2=texture2D(emb,t*11.+.37); vec2 G1=texture2D(emg,t*6.4).rg*2.-1., G2=texture2D(emg,t*11.+.37).rg*2.-1.; vec2 gg=vec2(0.);
      float borde=smoothstep(.0105,.009,d), ribete=smoothstep(.0135,.0125,abs(d-.0145)-.0)*0.;
      if(z<.5){ col=vec3(.014); rough=.32+.15*n2.g; grd=triG(ng,P*40.,RN,0.)*.05; }
      else if(z<1.5){ col=sock*(.84+.22*n2.g); rough=.44; float s=abs(t.x-.012-.004*sin(t.y*95.)*step(.17,t.y)*step(t.y,.3)); float k=smoothstep(.0022,.0012,s)*smoothstep(.1,.12,t.y)*smoothstep(.34,.32,t.y); k=max(k,smoothstep(.0015,.0008,abs(abs(t.x-.012)-.008*smoothstep(.34,.2,t.y)))*smoothstep(.2,.22,t.y)*smoothstep(.34,.32,t.y)); col=mix(col,vec3(.9),k*.75); grd=triG(ng,P*vec3(30.,8.,30.),RN,1.)*.05; }
      else if(z<2.5){ col=raso; rough=.4; float b=smoothstep(.047,.044,t.x); float ln=smoothstep(.0028,.0018,abs(t.x-.047))+smoothstep(.0016,.0009,abs(t.x-.053)); th=max(max(E1.r*b,ln),borde); rel=b; gg=G1*b; float ho=smoothstep(.047,.09,t.x); th=max(th,E2.b*.0); grd=triG(ng,P*vec3(2.2,5.,2.2),RN,1.)*.1*ho; }
      else if(z<3.5){ float q=fract(t.y*105.+n1.r*.7); col=sash*(.55+.7*q); rough=.42; grd=vec3(0.,q-.5,0.)*.9; }
      else if(z<4.5){ col=vec3(.83,.82,.79); rough=.78; float pl=t.x<.062?1.:0.; float w=sin(t.x*560.+sin(t.y*46.)*.7); col*=1.-.12*pl*(.5-.5*w); grd=vec3(cos(t.x*560.+sin(t.y*46.)*.7)*.4*pl,0.,0.)+triG(ng,P*6.,RN,1.)*.12; }
      else if(z<5.5){ col=sash*.8+.004; rough=.36; }
      else if(z<8.5){ col=raso; rough=.36; float torso=step(z,6.5)*step(vZ.b,.5), man=step(z,7.5)*step(.5,vZ.b); float ancho=torso*.05+man*.03; float f=smoothstep(ancho+.001,ancho-.001,d); float esp=man*smoothstep(.034,.031,t.x)+torso*smoothstep(.05,.047,t.x)*step(P.z,0.); if(z>7.5) f=1.; float r=max(f,esp);
        th=max(E1.r*r,E2.r*step(7.5,z)*.9); th=max(th,(1.-r)*E1.b*.8); float l1=smoothstep(.0022,.0014,abs(d-ancho-.004))*(1.-step(7.5,z)); float l2=man*smoothstep(.0022,.0014,abs(t.x-.036))*step(ancho,d)+torso*step(P.z,0.)*smoothstep(.0022,.0014,abs(t.x-.052))*step(ancho,d); th=max(th,max(max(l1,l2),borde)); if(z>7.5) th=max(th,smoothstep(.0022,.0012,abs(d-.021))); gg=G1*max(r,.6*(1.-r)*step(.3,E1.b)); if(z>7.5) gg=G1*.7+G2*.6; rel=r; grd=triG(ng,P*4.,RN,1.)*.09*(1.-r); if(!gl_FrontFacing){ col=mainC*.3; th=0.; gg=vec2(0.); grd=vec3(0.); rough=.8; } }
      else if(z<9.5){ th=1.; float q=sin(atan(RN.x,RN.z)*9.); col=gold; grd=vec3(q*.3,0.,0.); }
      else { col=vec3(.05,.032,.02); rough=.8; }
      th=clamp(th,0.,1.)*mix(dens,1.,step(8.5,z)); vec3 hilo=gold*(.62+.5*E1.g+.25*n2.b); col=mix(col,hilo,th); metal=th*.92; rough=mix(rough,.3+.22*n2.g,th);
      nv=tanN(t,gg*.85*dens); { vec2 q=t*430.; float fw=fwidth(q.x)+fwidth(q.y), lv=clamp(1.3-fw*.9,0.,1.); vec2 h=h22(floor(q)); nv+=tanN(t,h*.55*th*lv*step(z,8.5)); rough=mix(rough,rough+.14,th*(1.-lv)); }
      col*=.3+.7*vAO;`,
  });
}
export const newSuit = () => { const u = suitU(); return { u, mat: suitMaterial(u) }; };

export function eyeTexture(iris = '#3d2413') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), cx = 512, cy = 256, R = 128;
  const e = x.createRadialGradient(cx, cy, R * 0.9, cx, cy, 330); e.addColorStop(0, '#d8d0c8'); e.addColorStop(0.5, '#cbb9ae'); e.addColorStop(1, '#b07a6c'); x.fillStyle = e; x.fillRect(0, 0, 1024, 512);
  x.lineWidth = 1; for (let i = 0; i < 46; i++) { const a = (i * 2.399) % 6.283; let px = cx + Math.cos(a) * 330, py = cy + Math.sin(a) * 250; x.strokeStyle = `rgba(160,50,40,${0.08 + (i % 5) * 0.03})`; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += (cx - px) * 0.12 + Math.sin(i * 7 + k * 3) * 7; py += (cy - py) * 0.12 + Math.cos(i * 5 + k * 2) * 7; x.lineTo(px, py); } x.stroke(); }
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.fillStyle = iris; x.fillRect(cx - R, cy - R, R * 2, R * 2); for (let i = 0; i < 420; i++) { const a = (i / 420) * 6.283, q = Math.sin(i * 12.9898) * 43758.5, r = q - Math.floor(q); x.strokeStyle = r > 0.5 ? `rgba(190,130,70,${0.1 + r * 0.22})` : `rgba(10,5,2,${0.12 + r * 0.35})`; x.lineWidth = 1.4; x.beginPath(); x.moveTo(cx + Math.cos(a) * R * 0.34, cy + Math.sin(a) * R * 0.34); x.lineTo(cx + Math.cos(a + (r - 0.5) * 0.05) * R * (0.7 + r * 0.3), cy + Math.sin(a + (r - 0.5) * 0.05) * R * (0.7 + r * 0.3)); x.stroke(); }
  const g = x.createRadialGradient(cx, cy, R * 0.7, cx, cy, R); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,4,2,.92)'); x.fillStyle = g; x.fillRect(cx - R, cy - R, R * 2, R * 2); x.restore(); const pu = x.createRadialGradient(cx, cy, R * 0.34, cx, cy, R * 0.44); pu.addColorStop(0, '#020101'); pu.addColorStop(1, 'rgba(2,1,1,0)'); x.fillStyle = pu; x.beginPath(); x.arc(cx, cy, R * 0.46, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function clothMaterial(front) {
  return restMat({ uniforms: { nt: T(noiseTex()) }, physical: true, base: { color: front, roughness: 0.62, side: THREE.DoubleSide, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(front).lerp(new THREE.Color('#fff'), 0.3) },
    frag: `vec2 uv2=P.xy; float wv=texture2D(nt,uv2*vec2(9.,9.)).b; col*=.86+.24*texture2D(nt,uv2*1.7).g; rough=.55+.2*wv;` });
}

// Caballo de picar: capa torda de la malla CC0, venda, cabezada, cuello y cola con movimiento; peto acolchado y cuero
export function caballoMaterials() {
  const u = { uT: { value: 0 }, uOn: { value: 0 } }, L = new THREE.TextureLoader(), map = L.load('/tex/caballo.jpg'); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const caballo = new THREE.MeshStandardMaterial({ map, roughness: 0.62, color: '#cfcac4' });
  caballo.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uOn; attribute float ao; varying vec3 vR; varying float vAo;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vR=position; vAo=ao; float cu=smoothstep(.55,1.15,position.z)*smoothstep(1.15,1.6,position.y); float an=sin(uT*.9)*.045+sin(uT*2.1)*.015-uOn*.16; vec2 d=vec2(position.z-.62,position.y-1.45); transformed.z+=cu*(-d.y*an); transformed.y+=cu*d.x*an; transformed.x+=cu*sin(uT*.6)*.05*d.x;
      float co=smoothstep(-.82,-1.02,position.z)*smoothstep(1.45,.9,position.y); transformed.x+=co*sin(uT*1.6+position.y*2.)*.07; transformed.x*=1.+.012*sin(uT*2.)*smoothstep(1.,1.2,position.y)*smoothstep(.5,.2,abs(position.z));
      { vec2 e=normalize(vec2(.23,-.37)); float t=dot(position.zy-vec2(1.02,1.82),e); if(position.z>.9&&position.y>1.4) transformed+=normal*(.007*smoothstep(-.085,-.07,t)*smoothstep(.1,.085,t)*step(position.y,1.93)+.005*smoothstep(.235,.24,t)*smoothstep(.275,.27,t)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying float vAo;').replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb*=mix(.35,1.,vAo); vec2 e=normalize(vec2(.23,-.37)); float t=dot(vR.zy-vec2(1.02,1.82),e); if(vR.z>.9&&vR.y>1.4){ float v=smoothstep(-.08,-.075,t)*smoothstep(.095,.09,t)*step(vR.y,1.93); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.012,.02)*(.85+.15*sin(vR.y*900.)),v); float c=smoothstep(.236,.24,t)*smoothstep(.274,.27,t); c=max(c,smoothstep(.014,.010,abs(dot(vR.zy-vec2(1.02,1.74),vec2(e.y,-e.x))))*step(.09,t)*step(t,.24)*step(.03,abs(vR.x))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.02,.01),c); }`); };
  // acolchado en rombos: relieve calculado, lona gastada y ribete de cuero
  const peto = new THREE.MeshStandardMaterial({ color: '#b08a4e', roughness: 0.93, side: THREE.DoubleSide });
  peto.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=vec2(uv.x*44.,uv.y*10.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vQ; float hq(vec2 q){ vec2 r=vec2(q.x+q.y,q.x-q.y)*.5; vec2 f=abs(sin(r*3.14159)); float m=min(f.x,f.y); return pow(m,.45); }
      float rn(vec2 p){ return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453); } float vn(vec2 p){ vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(rn(p),rn(p+vec2(1,0)),f.x),mix(rn(p+vec2(0,1)),rn(p+1.),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float hh=hq(vQ), su=vn(vQ*.6)*.5+vn(vQ*2.3)*.3+vn(vQ*7.)*.2; diffuseColor.rgb*=(.5+.5*hh)*(.72+.45*su); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.05,.03),smoothstep(.5,.8,vn(vQ*.45+7.))*.45*smoothstep(8.,1.,vQ.y)); float ri=max(smoothstep(.55,.5,vQ.y),smoothstep(9.45,9.5,vQ.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.045,.02),ri);`)
      .replace('#include <normal_fragment_maps>', `{ vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); float k=.022*(1.-ri), a=k*dFdx(hh), b=k*dFdy(hh); vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1)*faceDirection; vec3 g=sign(det)*(a*r1+b*r2); normal=normalize(abs(det)*normal-g); }`); };
  const cuero = new THREE.MeshStandardMaterial({ color: '#4a2412', roughness: 0.42, side: THREE.DoubleSide });
  return { u, caballo, peto, cuero };
}
