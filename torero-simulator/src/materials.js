import * as THREE from 'three';
import { CRANEO, MAN } from './man.js';
import { noiseTex, noiseGrad, peloTex, arrugasTex } from './textures.js';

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
function restMat({ p0 = false, extra = false, func = '', uniforms = {}, vert = '', frag, base = {}, physical = false, ao = false, uv = false }) {
  const m = physical ? new THREE.MeshPhysicalMaterial(base) : new THREE.MeshStandardMaterial(base);
  m.userData.u = uniforms; vivos.add(m); m.addEventListener('dispose', () => vivos.delete(m)); if (physical && base.sheen) m.userData.sheen = base.sheen; if (LIG.on) { m.defines.LIGERO = 1; if (physical) m.sheen = 0; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    const decl = Object.entries(uniforms).map(([k, u]) => `uniform ${u.t} ${k};`).join('\n');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying mat3 vRM;\n${p0 ? 'attribute vec3 p0;' : ''}${extra ? 'attribute float capa; varying float vCapa;' : ''}${ao ? 'attribute float ao; varying float vAO;' : ''}${uv ? 'varying vec2 vT;' : ''}${uv === 2 ? 'attribute vec4 color; varying vec4 vZ;' : ''}\n${decl}`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\nvRM=normalMatrix;\n#ifdef USE_SKINNING\nvRM=normalMatrix*mat3(skinMatrix);\n#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest=${p0 ? 'p0' : 'position'}; vRestN=normal;${ao ? 'vAO=ao;' : ''}${uv ? 'vT=uv;' : ''}${uv === 2 ? 'vZ=color;' : ''}\n${vert}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying mat3 vRM;${extra ? 'varying float vCapa;' : ''}${ao ? 'varying float vAO;' : ''}${uv ? 'varying vec2 vT;' : ''}${uv === 2 ? 'varying vec4 vZ;' : ''}\n${decl}\n${TRI}${uv ? TAN : ''}${func}`)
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
  negro: ['#0d0c0d', '#1a1512', 0], 'negro bragado': ['#0c0a09', '#d8d0c4', 1], 'negro mulato': ['#17110d', '#2f231a', 0],
  colorado: ['#46240f', '#69401f', 0], castaño: ['#3a1c0e', '#140b07', 2], cárdeno: ['#8a8987', '#151516', 3], 'cárdeno oscuro': ['#5a5a5b', '#0f0f11', 3],
  'berrendo en negro': ['#0e0c0b', '#ddd6ca', 4], 'berrendo en colorado': ['#46240f', '#d9cfbd', 4], jabonero: ['#a88d68', '#c8b08a', 0],
  ensabanado: ['#cfc6b6', '#e8e1d4', 0], burraco: ['#0d0b0a', '#c9c1b5', 5], chorreado: ['#432213', '#120b08', 6], melocotón: ['#95603a', '#b98357', 0],
};
const RIEGO = /* glsl */`
  // Regueros desde una herida w=(z,y) con anchura s: cada hilo baja una distancia distinta y se afina
  float riego(float a, vec3 P, float k, vec2 w, float s, float me, float f){ if(k<=0.) return a; float b=w.y-P.y, z=P.z-w.x+me*smoothstep(0.,.35,b)+.10*b, c=z*f/6.2832, i=floor(c), h=fract(sin(i*12.9898+w.x*91.)*43758.5453), g=abs(fract(c)-.5), L=k*(.16+.78*h*h), u=b/L;
    float an=mix(.42,.13,clamp(u,0.,1.))*(.6+.6*h), hi=smoothstep(an,an*.45,g+.12*(h-.5))*smoothstep(1.,.93,u)*step(-.06,b)*smoothstep(s*1.25,s*.7,abs(z)); hi=max(hi,smoothstep(.055,.02,length(vec2((fract(c)-.5)*6.2832/f*1.6,b-L*.97)*3.)) *step(.3,h)*smoothstep(s*1.2,s*.7,abs(z)));
    float cu=smoothstep(1.55,.25,length(vec2(z/(s*.85),(b-.03)/(.05+.07*k)))+me*5.); return max(a,max(hi*.75,cu)*smoothstep(0.,.12,k)); }`;
export function bullMaterial(base) { // con base: capas de pelo que comparten sus ajustes
  const pelaje = !!base, u = base || { cA: C('#0c0a09'), cB: C('#fff'), pat: F(0), seed: F(0), pt: T(peloTex()), dust: F(0.3), sudor: F(0), san: { t: 'vec4', value: new THREE.Vector4() }, nt: T(noiseTex()), ng: T(noiseGrad()) };
  return restMat({
    uniforms: u, base: { roughness: 0.5, metalness: 0 }, ao: true, p0: true,
    vert: pelaje ? `{ float me=smoothstep(1.12,1.32,p0.y)*smoothstep(.3,.55,p0.z)*(1.-smoothstep(1.0,1.1,p0.z)); float ho=smoothstep(.085,.13,p0.y)*(1.-smoothstep(1.1,1.2,p0.z)*.95)*step(-.69,p0.z); vCapa=capa; transformed+=normal*(capa*(.0045+.0095*me)*ho-.0004)+vec3(0.,-.35,-.6)*capa*capa*(.0045+.007*me)*ho; }` : '',
    frag: (pelaje ? 'if(P.y<.1||P.z>1.17||P.z<-.69) discard;\n' : '') + `float osc=1.; vec4 n1=tri(nt,P*.55+seed,RN), n2=tri(nt,P*vec3(3.,2.,1.2)+seed,RN);
      vec3 w=pow(abs(RN),vec3(4.)); w/=w.x+w.y+w.z+1e-5; float lg=smoothstep(.62,.5,P.y+.12*(n2.r-.5)), hd=smoothstep(.86,.98,P.z); vec2 wv=(n2.rg-.5)*.05; float K=4.4;
#ifdef LIGERO
      vec4 fur; vec3 fg; if(w.x>.45){ vec4 s=lg>.5?texture2D(pt,(vec2(P.z,P.y)+wv)*K):texture2D(pt,(vec2(P.y+P.z*.35,P.z)+wv)*K); fur=s; s=s*2.-1.; fg=lg>.5?vec3(0.,s.y,s.x):vec3(0.,s.x,s.y); } else if(w.y>w.z){ fur=texture2D(pt,(P.xz+wv)*K); fg=vec3(fur.x*2.-1.,0.,fur.y*2.-1.); } else { fur=texture2D(pt,(P.xy+wv)*K); fg=vec3(fur.xy*2.-1.,0.); }
#else
      vec4 sA=texture2D(pt,(vec2(P.y+P.z*.35,P.z)+wv)*K), sL=texture2D(pt,(vec2(P.z,P.y)+wv)*K), sB=texture2D(pt,(P.xz+wv)*K), sC=texture2D(pt,(P.xy+wv)*K);
      vec4 fA=mix(sA,sL,lg), fur=fA*w.x+sB*w.y+sC*w.z; vec2 gA=sA.xy*2.-1., gL=sL.xy*2.-1., gB=sB.xy*2.-1., gC=sC.xy*2.-1.;
      vec3 fg=mix(vec3(0.,gA.x,gA.y),vec3(0.,gL.y,gL.x),lg)*w.x+vec3(gB.x,0.,gB.y)*w.y+vec3(gC.x,gC.y,0.)*w.z;
#endif
` + (pelaje ? `{ float me=smoothstep(1.12,1.32,P.y)*smoothstep(.3,.55,P.z)*(1.-smoothstep(1.02,1.1,P.z)); if(fur.b*.5+tri(nt,P*vec3(17.,11.,8.)+seed,RN).b*.62<.26+mix(.72,.62,me)*vCapa+.5*vCapa*smoothstep(.45,.08,abs(dot(normalize(vNormal),normalize(vViewPosition))))) discard; }
` : '') + `      col=cA*(.72+.56*n2.g); float m=0.;
      if(pat<.5) m=smoothstep(.5,.75,n1.r)*.3;
      else if(pat<1.5) m=smoothstep(.0,-.05,P.y-.52+.1*(n2.r-.5))*step(-.55,P.z)*(1.-smoothstep(.3,.42,P.z))*smoothstep(.36,.42,P.y)*step(abs(P.x),.24);
      else if(pat<2.5) m=smoothstep(.6,.2,P.y)*.85+hd*.8+smoothstep(1.2,1.4,P.y)*.6;
      else if(pat<3.5) m=smoothstep(.3,.75,fur.a*.55+n2.b*.25+n1.g*.3-.05+.4*hd+.35*smoothstep(.62,.3,P.y)+.2*smoothstep(.4,.7,P.z)*smoothstep(1.,.7,P.y));
      else if(pat<4.5){ float q=n1.r*.7+n2.r*.22+fur.a*.08-.45*smoothstep(.5,.68,P.z)-.28*smoothstep(-.42,-.62,P.z)*smoothstep(.55,.8,P.y)-.14*smoothstep(.55,.3,P.y); m=smoothstep(.33,.38,q); }
      else if(pat<5.5) m=smoothstep(.6,.66,n1.r*.6+n2.r*.32+fur.a*.08+.25*smoothstep(.75,.5,P.y))*(1.-hd);
      else m=smoothstep(.45,.95,.5+.5*sin(P.z*30.+n1.r*26.+n2.r*9.))*smoothstep(.45,.7,P.y)*(.35+.45*n2.g);
      { float claro=smoothstep(.02,.16,dot(cA,vec3(.3,.6,.1)))*(1.-step(2.5,pat)*step(pat,3.5)); float cabos=max(max(smoothstep(.5,.16,P.y+.1*(n2.r-.5)),.75*smoothstep(.96,1.2,P.z+.05*(n2.g-.5))),.5*smoothstep(1.12,1.36,P.y+.08*(n2.r-.5))*step(P.z,.95)); col*=1.-claro*.62*cabos; col*=1.+claro*(.42*(n1.g-.5)+.55*(n2.b-.5)+.3*(fur.a-.5)); col=mix(col,vec3(dot(col,vec3(.34))),claro*.12*smoothstep(.4,.8,n1.b)); }
      col=mix(col,cB*(.82+.3*fur.a),clamp(m,0.,1.));
      col*=.42+.75*fur.b+.35*(fur.a-.5); float mo=smoothstep(1.12,1.32,P.y)*smoothstep(.25,.5,P.z)*(1.-smoothstep(1.02,1.12,P.z));
      grd=fg*(.55+.3*mo)+triG(ng,P*vec3(3.,2.,1.2),RN,1.)*.07; rough=mix(.5,.34,sudor)-.14*fur.b+.1*mo+.2*smoothstep(.01,.12,dot(cA,vec3(.33)))+.12*smoothstep(.0008,.005,fwidth(P.y)+fwidth(P.z))+.3*(n2.g-.5)+.18*(n1.b-.5);
      { float cu=smoothstep(.5,.66,P.z)*(1.-smoothstep(.9,1.02,P.z))*smoothstep(.62,.78,P.y)*(1.-smoothstep(1.2,1.34,P.y))*smoothstep(.06,.16,abs(P.x)); float f1=(P.z*.86-P.y*.5)*92.+n2.r*7.+n1.g*5., pl=pow(.5+.5*sin(f1),3.); float ij=smoothstep(-.18,-.34,P.z)*(1.-smoothstep(-.42,-.5,P.z))*smoothstep(.56,.68,P.y)*(1.-smoothstep(.86,.98,P.y)); float f2=(P.y*.5+P.z)*74.+n2.g*8.; float cd=smoothstep(.2,.3,P.z)*(1.-smoothstep(.44,.52,P.z))*smoothstep(.6,.66,P.y)*(1.-smoothstep(.74,.82,P.y)); float am=cu*(.35+.65*n1.b); vec3 dv=vec3(0.,-.5,.86); grd+=dv*cos(f1)*.36*am+vec3(0.,.45,.9)*cos(f2)*.2*max(ij*.8,cd); col*=1.-.24*am*pl; }
      float curl=smoothstep(1.36,1.44,P.y)*smoothstep(.84,.92,P.z)*(1.-smoothstep(1.02,1.1,P.z)); grd+=curl*triG(ng,P*14.,RN,0.)*.9; rough+=curl*.25; col*=1.-curl*.35*tri(nt,P*14.,RN).b;
      { float x=abs(P.x); vec2 q=mat2(.82,-.57,.57,.82)*(vec2(x,P.y)-vec2(.0415,1.186)); float fr=smoothstep(1.235,1.262,P.z), ol=length(q/vec2(.0165,.0092)); float h=-.007*smoothstep(1.05,.35,ol)*fr+.0025*smoothstep(1.75,1.25,ol)*smoothstep(.95,1.25,ol)*fr; float bo=abs(P.y-(1.131-.10*(1.29-P.z))), lb=smoothstep(1.150,1.175,P.z); h-=.0022*smoothstep(.006,.001,bo)*lb; float oj=length(vec3(x,P.yz)-vec3(.112,1.282,1.083)); h+=.0009*sin(clamp((oj-.027)/.007,0.,2.)*3.1416)*smoothstep(.052,.036,oj)*smoothstep(.026,.03,oj);
        vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), N0=normalize(cross(px,py)), r1=cross(py,N0), r2=cross(N0,px); float de=dot(px,r1); if(abs(de)>1e-12) nv-=clamp(sign(de)*(dFdx(h)*r1+dFdy(h)*r2)/abs(de),-1.5,1.5); osc=1.-.92*smoothstep(.95,.5,ol)*fr; osc*=1.-.8*smoothstep(.0035,.001,bo)*lb; }
      float na=smoothstep(.024,.012,length((P-vec3(sign(P.x)*.05,1.178,1.275))*vec3(1.,1.3,.5))); col*=1.-.9*na; 
      float muz=smoothstep(1.215,1.25,P.z+(1.12-P.y)*.25); col=mix(col,vec3(.05,.045,.044),muz); rough=mix(rough,.3+.2*n2.b,muz); grd*=1.-.75*muz; grd+=muz*triG(ng,P*9.,RN,1.)*.35;
      float ear=smoothstep(.17,.2,abs(P.x))*smoothstep(1.375,1.35,P.y)*step(1.2,P.y)*step(.8,P.z)*step(.35,RN.z); col=mix(col,vec3(.13,.07,.055),ear*.8);
      float hoof=smoothstep(.074,.068,P.y+.006*(n2.b-.5)); {
#ifdef LIGERO
      float ve=n2.b;
#else
      float ve=hoof>.01?tri(nt,P*vec3(26.,2.5,26.),RN).b:.5;
#endif
      float an=.5+.5*sin(P.y*520.+n1.r*5.); vec3 q=mix(vec3(.03,.026,.023),vec3(.062,.051,.041),smoothstep(.35,.8,ve)); q*=.9+.12*an; q=mix(q,vec3(.13,.1,.07),.5*smoothstep(.022,.004,P.y)); col=mix(col*(1.-.45*smoothstep(.105,.078,P.y)),q,hoof); rough=mix(rough,.34+.22*ve,hoof); grd=mix(grd,vec3(0.,cos(P.y*520.+n1.r*5.)*.07,0.),hoof); }
      float tuft=step(P.z,-.7)*smoothstep(.5,.44,P.y)*step(abs(P.x),.08); col=mix(col,min(cA*.5,vec3(.045,.036,.03)),tuft); grd+=tuft*triG(ng,P*vec3(40.,4.,40.),RN,0.)*.6;
      float du=dust*(smoothstep(.5,.04,P.y)*.7+smoothstep(.55,1.,n2.r)*.2); col=mix(col,vec3(.42,.3,.17),du*.5); rough=mix(rough,.95,du);
      if(san.x+san.y+san.z+san.w>0.){ // puyazo, palos, estocada y boca: cuajo en la herida y regueros que bajan por el costado
        float me=(n2.r-.5)*.07+(n1.g-.5)*.09, s=0., hu=0.; 
        s=riego(s,P,san.x,vec2(.40,1.385),.12,me,52.); s=riego(s,P,san.y,vec2(.47,1.375),.13,me*1.2,64.); s=riego(s,P,san.z*smoothstep(.13,.0,P.x+(n2.b-.5)*.12),vec2(.20,1.25),.075,me,44.); s=riego(s,P,san.z*.55,vec2(.21,1.25),.05,me,58.);
        s=max(s,smoothstep(.055*san.z+.001,.018*san.z,length((P-vec3(-.03,1.235,.18))*vec3(1.,.5,1.))+(n2.g-.5)*.02));
        s=max(s,san.w*smoothstep(1.17,1.2,P.z+.03*(n2.b-.5))*smoothstep(1.135,1.115,P.y+.02*(n2.r-.5)+.06*(1.-san.w)));
        float me2=fur.a*.55+n1.b*.45, ra=(me2-.5)*.7+(n2.r-.5)*.55+(n1.g-.5)*.35; hu=smoothstep(.28,.72,s+ra*(1.-.35*s)); vec3 rojo=vec3(.075,.0042,.0036)*(.3+1.4*me2*me2+.5*smoothstep(.62,.8,n1.r))*mix(1.,.6,smoothstep(.6,1.,s)*n2.g); col=mix(col,rojo,hu*.9); rough=mix(rough,mix(.3,.62,smoothstep(.3,.7,me2)),hu*.8); grd*=1.-.2*hu; } // el pelo empapado se apelmaza: brilla a trozos y se ve la capa entre mechones
      col*=(.35+.65*vAO)*osc;` + (pelaje ? 'col*=.72+.55*vCapa; rough=min(1.,rough+.06);' : ''),
    extra: pelaje, func: RIEGO });
}
// Asta: queratina con láminas en la cepa, vetas a lo largo y pitón pulido
export const astaMaterial = () => restMat({ uniforms: { nt: T(noiseTex()), ng: T(noiseGrad()) }, ao: true, base: { vertexColors: true, roughness: 0.4 }, frag: `float u=vAO; vec3 q=vec3(abs(P.x)*2.2,P.y*26.,P.z*26.); float ve=tri(nt,q,RN).b, gr=tri(nt,P*5.,RN).g, ce=1.-smoothstep(.04,.34,u+.08*(gr-.5)); float an=u*230.+gr*9.; col*=.74+.5*ve; col=mix(col,col*vec3(1.05,.93,.76),smoothstep(.35,.7,gr)*.6); col*=(1.-.3*ce*(.5+.5*sin(an)))*(1.-.3*ce); col=mix(col,vec3(.05,.035,.022),smoothstep(.05,.0,u)*.8); rough=.36+.24*ce+.16*ve-.1*smoothstep(.65,.95,u); grd=triG(ng,q*.5,RN,0.)*.1+vec3(sign(P.x),0.,0.)*cos(an)*.3*ce;` });
// Cada mapa nace con su color medio: aunque la red tarde o falle nunca se ve negro. Si falla, lo reintenta.
const tex = {}, MEDIO = { 'piel1.jpg': '#daa282', 'piel2.jpg': '#c49478', 'caballo.jpg': '#71767b' }, llegadas = {};
const punto = (c) => { const k = document.createElement('canvas'); k.width = k.height = 4; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 4, 4); return k; };
const trae = (t, n, i = 0) => new Promise((si) => { const m = new Image(); m.onload = () => { t.dispose(); t.image = m; t.needsUpdate = true; si(true); }; m.onerror = () => { if (i > 4) return si(false); setTimeout(() => trae(t, n, i + 1).then(si), 600 * 2 ** i); }; m.src = `/tex/${n}`; });
export const textura = (n, col = true) => { if (tex[n]) return tex[n]; const t = tex[n] = Object.assign(new THREE.Texture(punto(MEDIO[n] || '#777')), { flipY: false, anisotropy: 8, colorSpace: col ? THREE.SRGBColorSpace : THREE.NoColorSpace }); t.needsUpdate = true; llegadas[n] = trae(t, n); return t; };
export const texturasListas = (ms) => Promise.race([Promise.all(Object.values(llegadas)), new Promise((s) => setTimeout(s, ms))]);
// Piel: mapa fotográfico CC0 teñido al tono elegido, poros, barba y labios
export function skinMaterial() {
  const u = { pm: T(textura('piel1.jpg')), pm2: T(textura('piel2.jpg')), edad: F(0), nt: T(noiseTex()), ng: T(noiseGrad()), hairC: C('#1a110c'), beard: F(0.35), patilla: F(0.4), sudor: F(0), cr: { t: 'vec3', value: new THREE.Vector3(CRANEO.boca, CRANEO.bocaz, CRANEO.menton) } };
  const m = restMat({
    uniforms: u, base: { color: '#b98062', roughness: 0.5 }, ao: true, uv: 1,
    frag: `vec3 a=mix(texture2D(pm,vT).rgb,texture2D(pm2,vT).rgb,edad); float l=dot(a,vec3(.3,.6,.1)); vec2 px=vec2(1./1230.,1./1424.)*1.2; float lx=dot(texture2D(pm,vT+vec2(px.x,0.)).rgb,vec3(.3,.6,.1))-dot(texture2D(pm,vT-vec2(px.x,0.)).rgb,vec3(.3,.6,.1)), ly=dot(texture2D(pm,vT+vec2(0.,px.y)).rgb,vec3(.3,.6,.1))-dot(texture2D(pm,vT-vec2(0.,px.y)).rgb,vec3(.3,.6,.1));
      col=mix(vec3(dot(a,vec3(.33))),a,.72)/vec3(.62,.46,.365)*mix(vec3(dot(col,vec3(.33))),col,.76); vec4 n=tri(nt,P*9.,RN), f=tri(nt,P*46.,RN); col*=.93+.14*n.g; nv=tanN(vT,vec2(lx,ly)*2.*(1.-smoothstep(.0008,.004,fwidth(vT.x)))); grd=triG(ng,P*60.,RN,0.)*.05+triG(ng,P*190.,RN,0.)*.07*(1.-smoothstep(.0004,.0016,fwidth(P.y))); col*=vec3(.985,.955,.9);
      rough=.52+.14*f.g-.1*sudor; float ax=abs(P.x);
      if(P.y>1.4){ float k=smoothstep(cr.y-.075,cr.y-.045,P.z); rough-=.07*k*smoothstep(.03,.0,ax);
        float lip=smoothstep(1.2,.7,length(vec2(ax,P.y-cr.x)/vec2(.026,.0105)))*k; col=mix(col,col*vec3(.98,.74,.72),lip); rough=mix(rough,.4,lip);
        float top=cr.x+.012+.42*max(0.,ax-.034)+.2*max(0.,cr.y-.045-P.z); float bd=smoothstep(top+.008,top-.008,P.y+(n.r-.5)*.012)*smoothstep(cr.z-.028,cr.z-.004,P.y+max(0.,P.z-cr.y+.05)*.12)*smoothstep(cr.y-.105,cr.y-.08,P.z)*(1.-lip);
        float bi=smoothstep(.0065,.003,abs(P.y-cr.x-.0145-ax*.0))*smoothstep(.029,.02,ax)*k; bd=max(bd,bi); float pe=smoothstep(.35,.75,f.a); float pt=smoothstep(.052,.058,ax)*smoothstep(cr.y-.112,cr.y-.1,P.z)*smoothstep(cr.y-.07,cr.y-.084,P.z)*smoothstep(cr.x+.002,cr.x+.022,P.y+(n.r-.5)*.02)*smoothstep(cr.x+.105,cr.x+.09,P.y)*patilla*1.5; pt=min(pt,1.);
        float bw=bd*clamp(beard*1.5,0.,1.); col=mix(col,mix(col*vec3(.5,.5,.56),hairC*1.6,.25+.65*smoothstep(.35,.85,beard)*pe),bw*(.6+.4*pe)); col=mix(col,mix(col*.45,hairC*1.6,.4+.5*pe),pt*(.45+.5*pe)); rough=mix(rough,.7,max(bw,pt));
        float hl=smoothstep(-.006,.014,P.y-(cr.x+.125-.9*max(0.,cr.y-.045-P.z))+(n.r-.5)*.014)*smoothstep(.081,.075,ax); col=mix(col,hairC*(1.1+1.2*f.a),hl*(.55+.4*smoothstep(.3,.7,f.a))); rough=mix(rough,.6,hl); // raíz del pelo: el corte no nace de golpe
        col=mix(col,col*vec3(1.05,.86,.82),.3*smoothstep(.035,.0,distance(vec3(ax,P.yz),vec3(.044,cr.x+.035,cr.y-.03)))); }
      col*=mix(vec3(.46,.36,.34),vec3(1.),vAO);`,
  });
  // La luz entra en la piel y sale enrojecida: el borde de la sombra nunca es un corte seco
  const b = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { b(s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'vec3 wr_=vec3(.24,.085,.045), wi_=max(vec3(0.),(dot(geometryNormal,directLight.direction)+wr_)/(1.+wr_)); reflectedLight.directDiffuse += wi_*directLight.color * BRDF_Lambert( material.diffuseColor );')); };
  return m;
}
// Con la montera calada solo asoma el pelo que queda por debajo de su borde
export const calada = (m, tope) => { m.userData.tope = tope; m.onBeforeCompile = (s) => { s.uniforms.tope = tope; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPe=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPe; uniform float tope;').replace('#include <color_fragment>', '#include <color_fragment>\nif(vPe.y>tope-.13*abs(vPe.x)+.24*max(0.,.045-vPe.z)) discard;'); }; return m; };
const pelo = (map, corte, extra = {}) => new THREE.MeshStandardMaterial({ map: textura(map), alphaTest: corte, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.78, envMapIntensity: 0.4, color: '#120c08', ...extra });
export const hairMaterial = (n, tope = { value: 9 }) => calada(pelo(`pelo${n}.png`, 0.42, { bumpMap: textura(`pelo${n}.png`), bumpScale: 2.2 }), tope);
export const puntasMaterial = (h) => { const m = h.clone(); m.alphaTest = 0.04; m.alphaToCoverage = false; m.transparent = true; m.depthWrite = false; m.opacity = 0.85; m.side = THREE.FrontSide; m.polygonOffset = true; m.polygonOffsetFactor = -1; return calada(m, h.userData.tope); };
export const browMaterial = () => pelo('cejas.png', 0.02, { transparent: true, alphaTest: 0.01, alphaToCoverage: false, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
export const lashMaterial = () => pelo('pestanas.png', 0.01, { transparent: true, alphaToCoverage: false, depthWrite: false, color: '#0a0706', roughness: 0.9 });
export const monteraMaterial = () => restMat({ uniforms: { nt: T(noiseTex()), ng: T(noiseGrad()) }, base: { color: '#0b0a0a', roughness: 0.95 }, frag: `float s=tri(nt,P*14.,RN).b; vec2 q=vec2(atan(P.x,P.z-.06)*14.,P.y*95.); q.x+=step(1.,mod(q.y,2.))*.5; vec2 k=fract(q)-.5; float b=1.-smoothstep(.2,.55,length(k)); col*=.35+1.1*b+.4*s; grd=triG(ng,P*14.,RN,0.)*.9+vec3(-k.x*P.z*8.,-k.y,k.x*P.x*8.)*.7;` });

// Traje de luces: cada prenda lleva su zona (vZ.r), la distancia al borde (vZ.g) y coordenadas de patronaje en metros (vT)
const teselas = {};
// Tesela de bordado (10 cm de hilo): pendientes en R y G, tono del oro en B
export function bordado(n) {
  if (teselas[n]) return teselas[n]; const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = 'rgb(128,128,150)'; x.fillRect(0, 0, 4, 4);
  const t = teselas[n] = Object.assign(new THREE.Texture(c), { flipY: false, anisotropy: 8, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace }); t.needsUpdate = true;
  llegadas['b' + n] = (async () => { for (let k = 0; k < 4; k++) { try { const im = new Image(); im.src = `/tex/${n}.webp${k ? '?r' + k : ''}`; await im.decode(); const N = im.width, d = document.createElement('canvas'); d.width = N; d.height = N * 3; const y = d.getContext('2d', { willReadFrequently: true }); y.drawImage(im, 0, 0); const a = y.getImageData(0, 0, N, N * 3).data, o = new ImageData(N, N), q = N * N * 4; for (let i = 0; i < q; i += 4) { o.data[i] = a[i]; o.data[i + 1] = a[i + q]; o.data[i + 2] = a[i + 2 * q]; o.data[i + 3] = 255; } d.height = N; y.putImageData(o, 0, 0); t.dispose(); t.image = d; t.needsUpdate = true; return; } catch { await new Promise((s) => setTimeout(s, 600 * (k + 1))); } } })(); return t;
}
const PUNTO = { clasico: 'bordado1', floral: 'bordado2', barroco: 'bordado1', minimal: 'bordado2' };
export const puntoDe = (estilo) => bordado(PUNTO[estilo] || 'bordado1');
const pierna = ['legL', 'footL'].map((n) => MAN.find((x) => x[0] === n)[2]), V3 = (p, dy) => new THREE.Vector3(p[0], p[1] + dy, p[2]);
const suitU = () => ({ mainC: C('#7a1420'), gold: C('#d9a441'), sock: C('#d9718f'), sash: C('#101010'), mori: C('#efe9dc'), joya: C('#a30f1c'), emb: T(puntoDe('clasico')), ram: T(bordado('ramos')), nt: T(noiseTex()), ng: T(noiseGrad()), dens: F(1), liso: F(0), casa: C('#fff'), cami: { t: 'vec3', value: new THREE.Color(0.74, 0.735, 0.715) }, PL: { t: 'vec3', value: V3(pierna[0], 0.1) }, PF: { t: 'vec3', value: V3(pierna[1], 0) } });
export function suitMaterial(u = suitU()) {
  return restMat({
    uniforms: u, base: { roughness: 0.45, side: THREE.DoubleSide }, ao: true, uv: 2,
    frag: `float z=floor(vZ.r*15.9375+.5), d=vZ.g*.1, lleno=0., ramo=0., hc=0., cor=0.; vec2 t=vT*2.; vec4 n1=tri(nt,P*3.1,RN), n2=tri(nt,P*vec3(40.,9.,40.),RN); if(liso>.5&&((z>7.5&&z<9.5)||(z>10.5&&z<12.5))) discard; vec3 raso=(liso>.5&&z>5.5?casa:mainC)*(.8+.26*n2.g+.14*(n1.g-.5));
      #define CORDON(x,r) { float q_=clamp(1.-abs(x)/(r),0.,1.); hc=max(hc,(r)*sqrt(q_*(2.-q_))); cor=max(cor,smoothstep(0.,.3,q_)); }
      if(z<.5){ col=vec3(.014); rough=.32+.15*n2.g; grd=triG(ng,P*40.,RN,0.)*.05; }
      else if(z<1.5){ vec3 ax_=vec3(abs(P.x),P.yz); float k_=clamp((PL.y-P.y)/(PL.y-PF.y),0.,1.); vec2 ce=mix(PL.xz,PF.xz,k_); float an_=atan(ax_.z-ce.y,ax_.x-ce.x), fk=fwidth(P.y)*900.+fwidth(ax_.x)*900., vk=smoothstep(1.6,.4,fk); float pu=.5+.5*sin(an_*72.); col=sock*(.82+.14*n2.g+.1*n1.g)*(1.-.16*vk*(1.-pu)); rough=.64; grd=vec3(-sin(an_)*sign(P.x),0.,cos(an_))*cos(an_*72.)*.1*vk+triG(ng,P*vec3(5.,2.,5.),RN,1.)*.05; { vec3 V_=normalize(vViewPosition); col+=sock*.22*pow(1.-abs(dot(V_,normalize(vNormal))),2.5); } }
      else if(z<2.5){ { float s=P.x<0.?-1.:1.; vec3 A=vec3(PL.x*s,PL.yz), Bq=vec3(PF.x*s,PF.yz), D_=normalize(Bq-A), f_=normalize(vec3(s,0.,0.)-D_*(D_.x*s)), r_=P-A; t.x=abs(atan(dot(r_,cross(D_,f_)),dot(r_,f_)))*.075; } col=raso; rough=.5; float ho=smoothstep(.058,.1,t.x); lleno=smoothstep(.0545,.0535,t.x); CORDON(t.x-.0555,.0022) CORDON(t.x-.0615,.0014) CORDON(d-.0032,.0032) grd=triG(ng,P*vec3(2.2,5.,2.2),RN,1.)*.16*ho+triG(ng,P*vec3(7.,3.,7.),RN,1.)*.05*ho; }
      else if(z<3.5){ float q=fract(t.y*105.+n1.r*.7); col=sash*(.55+.7*q); rough=.5; grd=vec3(0.,q-.5,0.)*.9; }
      else if(z<4.5){ col=cami*(.93+.1*n2.g); rough=.86; float pl=step(t.x,.062)*smoothstep(.015,.03,P.z); float w=sin(t.x*560.+sin(t.y*46.)*.7); col*=1.-.12*pl*(.5-.5*w); grd=vec3(cos(t.x*560.+sin(t.y*46.)*.7)*.4*pl,0.,0.)+triG(ng,P*6.,RN,1.)*.06; }
      else if(z<5.5){ col=sash*.7+.006; rough=.46; float q=sin((P.x+P.y)*2400.); col*=.9+.1*q; }
      else if(z<8.5){ col=raso; rough=.48; float torso=step(z,6.5)*step(vZ.b,.5), man=step(z,7.5)*step(.5,vZ.b), del=torso*step(0.,P.z), esp=torso-del;
        if(z>7.5){ lleno=1.; CORDON(d-.0095,.0024) }
        else { float an=esp*.045+man*.05; lleno=max(del,max(smoothstep(an+.0005,an-.0005,d),max(man*smoothstep(.0365,.0355,t.x),esp*max(smoothstep(.0465,.0455,t.x),smoothstep(1.385,1.387,P.y))))); if(del<.5){ float dentro=step(an,d); CORDON(d-an-.002,.0021) if(man>.5){ if(dentro>.5) CORDON(t.x-.038,.0021) } else if(dentro>.5&&P.y<1.386) CORDON(t.x-.048,.0021) } CORDON(d-.0028,.0028) ramo=1.-lleno; }
        grd=triG(ng,P*4.,RN,1.)*.07*(1.-lleno); if(!gl_FrontFacing){ col=mainC*.35; lleno=ramo=cor=hc=0.; grd=vec3(0.); rough=.8; } }
      else if(z<9.5){ col=gold*1.45; rough=.4; metal=.35; float a=t.x*12.566, k=step(.05,t.y); col*=1.-.28*k*(.5+.5*cos(a*15.)); hc=k*.0004*cos(a*15.)+.00025*sin(t.y*3600.)*k; }
      else if(z<10.5){ col=vec3(.05,.032,.02); rough=.8; }
      else if(z<11.5){ vec4 f=tri(nt,P*52.,RN); col=mori*(.62+.62*f.b); rough=1.; grd=triG(ng,P*70.,RN,0.)*.9; }
      else if(z<12.5){ col=joya; rough=.1; metal=.15; }
      else { col=raso; rough=.5; lleno=smoothstep(.0135,.0125,d); CORDON(d-.0145,.0017) CORDON(d-.0022,.0022) ramo=1.-lleno; if(!gl_FrontFacing){ col=mainC*.35; lleno=ramo=cor=hc=0.; } }
      if(liso>.5){ lleno=ramo=cor=hc=0.; if(z>1.5&&z<14.) rough=.82; }
      vec3 B1=texture2D(emb,t*10.).rgb, B2=texture2D(ram,t*8.5).rgb; float th=smoothstep(.1,.22,B1.b)*lleno*dens+smoothstep(.1,.22,B2.b)*ramo; th=min(th,1.); float tono=mix(B2.b,B1.b,step(.5,lleno)); float pieza=max(step(z,8.5),step(12.5,z)); vec2 pe=((B1.rg-.50196)*lleno+(B2.rg-.50196)*ramo)*4.4*pieza;
      if(pieza>.5){ pe*=1.-cor; th=max(th,cor); tono=mix(tono,.85,cor); vec3 hilo=gold*(.4+1.15*tono*tono)*(.9+.2*n2.b); col=mix(col*(1.-.45*lleno*(1.-th)),hilo,th); metal=th*.4; rough=mix(rough,.36+.12*n2.g,th); }
      nv=tanN(t,pe); { vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), N0=normalize(cross(px,py)), r1=cross(py,N0), r2=cross(N0,px); float de=dot(px,r1); if(abs(de)>1e-12) nv-=clamp(sign(de)*(dFdx(hc)*r1+dFdy(hc)*r2)/abs(de),-1.2,1.2); }
      { float fw=length(fwidth(t))*1000.; rough=min(1.,rough+.16*th*smoothstep(.15,1.2,fw)); }
      col*=mix(.5,.28,pieza)+mix(.5,.72,pieza)*vAO;`,
  });
}
export const newSuit = () => { const u = suitU(); return { u, mat: suitMaterial(u) }; };

export function eyeTexture(iris = '#3d2413') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), cx = 512, cy = 256, R = 82; // 29° de iris, como en un ojo de verdad
  const e = x.createRadialGradient(cx, cy, R * 0.9, cx, cy, 330); e.addColorStop(0, '#d8d0c8'); e.addColorStop(0.5, '#cbb9ae'); e.addColorStop(1, '#b07a6c'); x.fillStyle = e; x.fillRect(0, 0, 1024, 512);
  x.lineWidth = 1; for (let i = 0; i < 46; i++) { const a = (i * 2.399) % 6.283; let px = cx + Math.cos(a) * 330, py = cy + Math.sin(a) * 250; x.strokeStyle = `rgba(160,50,40,${0.08 + (i % 5) * 0.03})`; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += (cx - px) * 0.12 + Math.sin(i * 7 + k * 3) * 7; py += (cy - py) * 0.12 + Math.cos(i * 5 + k * 2) * 7; x.lineTo(px, py); } x.stroke(); }
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.fillStyle = iris; x.fillRect(cx - R, cy - R, R * 2, R * 2); for (let i = 0; i < 420; i++) { const a = (i / 420) * 6.283, q = Math.sin(i * 12.9898) * 43758.5, r = q - Math.floor(q); x.strokeStyle = r > 0.5 ? `rgba(190,130,70,${0.1 + r * 0.22})` : `rgba(10,5,2,${0.12 + r * 0.35})`; x.lineWidth = 1.4; x.beginPath(); x.moveTo(cx + Math.cos(a) * R * 0.34, cy + Math.sin(a) * R * 0.34); x.lineTo(cx + Math.cos(a + (r - 0.5) * 0.05) * R * (0.7 + r * 0.3), cy + Math.sin(a + (r - 0.5) * 0.05) * R * (0.7 + r * 0.3)); x.stroke(); }
  const g = x.createRadialGradient(cx, cy, R * 0.7, cx, cy, R); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,4,2,.92)'); x.fillStyle = g; x.fillRect(cx - R, cy - R, R * 2, R * 2); x.restore(); const li = x.createRadialGradient(cx, cy, R * 0.86, cx, cy, R * 1.12); li.addColorStop(0, 'rgba(20,12,8,0)'); li.addColorStop(0.5, 'rgba(20,12,8,.62)'); li.addColorStop(1, 'rgba(60,40,32,0)'); x.fillStyle = li; x.beginPath(); x.arc(cx, cy, R * 1.12, 0, 7); x.fill(); const pu = x.createRadialGradient(cx, cy, R * 0.34, cx, cy, R * 0.44); pu.addColorStop(0, '#020101'); pu.addColorStop(1, 'rgba(2,1,1,0)'); x.fillStyle = pu; x.beginPath(); x.arc(cx, cy, R * 0.46, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Percal y franela: trama, arrugas menudas y dobladillo con pespunte (P.xy = patrón en metros, P.z = distancia al borde)
export function clothMaterial(front) {
  const m = restMat({ uniforms: { nt: T(noiseTex()), ng: T(noiseGrad()), ar: T(arrugasTex()) }, physical: true, base: { color: front, roughness: 0.62, side: THREE.DoubleSide, sheen: 0.5, sheenRoughness: 0.45, sheenColor: new THREE.Color(front).lerp(new THREE.Color('#fff'), 0.25) },
    frag: `vec2 q=P.xy; vec4 a=texture2D(nt,q*1.7), b=texture2D(nt,q*9.); float d=P.z, dob=smoothstep(.0215,.0195,d);
#ifdef LIGERO
      vec4 A=texture2D(ar,q*.62);
#else
      vec4 A=texture2D(ar,q*.62), B=texture2D(ar,vec2(q.y,-q.x)*1.13+.31); A=mix(A,B,.35);
#endif
      col*=.86+.12*a.g+.05*b.b; col*=.8+.4*A.b; float hilo=smoothstep(.0012,.0005,abs(d-.0185))*step(.35,fract((q.x+q.y)*130.)); col=mix(col*(1.-.13*dob),col*1.25+.05,hilo*.7); rough=.54+.12*b.b-.1*(A.b-.5); vec2 g=(A.rg*2.-1.)*.85;
#ifndef LIGERO
      g+=(texture2D(ng,q*11.).rg*2.-1.)*.035;
#endif
      vec3 vx=dFdx(-vViewPosition), vy=dFdy(-vViewPosition); vec2 ux=dFdx(q), uy=dFdy(q); float e=ux.x*uy.y-uy.x*ux.y; if(abs(e)>1e-12){ float s=sign(e); vec3 ta=(vx*uy.y-vy*ux.y)*s, tb=(vy*ux.x-vx*uy.x)*s; nv=-(ta/(length(ta)+1e-9)*g.x+tb/(length(tb)+1e-9)*g.y); }
` }), f = m.onBeforeCompile;
  // a contraluz la tela deja pasar el sol: se suma la luz (ya con su sombra) que entra por la otra cara
  m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
      vec3 tras=directLight.color;
#ifdef LIGERO
      tras=mix(tras,directionalLights[0].color,.75)*.7; // la sombra de baja resolución raya la tela a contraluz
#endif
      reflectedLight.directDiffuse+=tras*saturate(-dot(normal,directLight.direction))*.42*RECIPROCAL_PI*diffuseColor.rgb*mix(vec3(1.),diffuseColor.rgb/(max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)+1e-3),.6);
#endif`); };
  return m;
}

// Caballo de picar: capa torda de la malla CC0, venda, cabezada, cuello y cola con movimiento; peto acolchado y cuero
let capaCab; const texCaballo = () => { if (!capaCab) { capaCab = new THREE.TextureLoader().load('/tex/caballo.jpg'); capaCab.flipY = false; capaCab.colorSpace = THREE.SRGBColorSpace; capaCab.anisotropy = 8; } return capaCab; };
// Mula de arrastre: capa oscura con morro claro, al trote en diagonal, y las guarniciones pintadas y en relieve sobre la propia malla:
// collerón, manta con fleco, cincha y cabezada
export function mulaMaterial(capa = '#5a4030', manta = '#9c1420') {
  const u = { uP: { value: 0 }, uW: { value: 0 }, uT: { value: 0 }, capa: { value: new THREE.Color(capa) }, manta: { value: new THREE.Color(manta) } }, m = new THREE.MeshStandardMaterial({ map: texCaballo(), roughness: 0.6 });
  const G = `float col_(vec3 p){ return dot(p.zy-vec2(.50,1.24),vec2(.87,.493)); } float zc(vec3 p){ return smoothstep(.075,.06,abs(col_(p)))*smoothstep(.86,.92,p.y); } float zm(vec3 p){ return smoothstep(.33,.32,abs(p.z+.08))*smoothstep(1.02,1.03,p.y+.06*smoothstep(.2,.33,abs(p.z+.08))); } float zi(vec3 p){ return smoothstep(.034,.028,abs(p.z-.2))*step(.8,p.y); }`;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uP,uW,uT; attribute float ao; varying vec3 vR; varying float vAo; ${G}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vR=position; vAo=ao; transformed+=normal*(mix(.034,.012,smoothstep(.55,.68,position.z))*zc(position)+.012*zm(position)+.006*zi(position)); float fr=uP+(position.z>0.?(position.x>0.?0.:.5):(position.x>0.?.5:0.)); { float k=smoothstep(1.02,.12,position.y), f=fract(fr), s=clamp((f-.5)/.5,0.,1.), q=s*s*(3.-2.*s); transformed.z+=(f<.5?mix(.5,-.5,f/.5):mix(-.5,.5,q))*.8*k*uW; transformed.y+=sin(3.14159*s)*.2*uW*smoothstep(.75,.05,position.y); }
      float cu=smoothstep(.55,1.15,position.z)*smoothstep(1.15,1.6,position.y), an=sin(uP*12.566)*.05*uW+sin(uT*.9)*.03; vec2 d=vec2(position.z-.62,position.y-1.45); transformed.z+=cu*(-d.y*an); transformed.y+=cu*d.x*an; float co=smoothstep(-.82,-1.02,position.z)*smoothstep(1.45,.9,position.y); transformed.x+=co*sin(uT*2.6+position.y*2.)*.05;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 capa,manta; varying vec3 vR; varying float vAo; ${G}`).replace('#include <map_fragment>', `#include <map_fragment>
      float lu=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=capa*(.45+1.1*lu); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.29,.22),smoothstep(1.08,1.2,vR.z)*.7); diffuseColor.rgb*=mix(1.,.45,smoothstep(.5,.2,vR.y)); float cue=zc(vR), man=zm(vR)*(1.-cue), cin=zi(vR)*(1.-cue)*(1.-man), rg=.62;
      if(man>.01){ float bo=max(smoothstep(.255,.262,abs(vR.z+.08)),smoothstep(1.105,1.098,vR.y)), fl=smoothstep(1.062,1.058,vR.y+.06*smoothstep(.2,.33,abs(vR.z+.08))); vec3 c=mix(manta*(.8+.2*sin(vR.z*900.)*sin(vR.y*900.)),vec3(.62,.40,.10),bo); c*=1.-.45*fl*step(.5,fract(vR.z*70.)); diffuseColor.rgb=mix(diffuseColor.rgb,c,man); rg=.85; }
      if(cue>.01){ float t=col_(vR); vec3 c=mix(vec3(.10,.03,.018),manta*.9,smoothstep(.03,.024,abs(t))); c=mix(c,vec3(.7,.48,.14),smoothstep(.007,.004,abs(abs(t)-.036))); diffuseColor.rgb=mix(diffuseColor.rgb,c,cue); rg=.5; }
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.022,.012),cin); vec2 e=normalize(vec2(.23,-.37)); float t=dot(vR.zy-vec2(1.02,1.82),e); if(vR.z>.9&&vR.y>1.4){ float c=smoothstep(.236,.24,t)*smoothstep(.274,.27,t); c=max(c,smoothstep(.016,.012,abs(t-.02))*step(vR.y,1.93)); c=max(c,smoothstep(.014,.010,abs(dot(vR.zy-vec2(1.02,1.74),vec2(e.y,-e.x))))*step(.02,t)*step(t,.24)*step(.03,abs(vR.x))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.022,.012),c); }
      diffuseColor.rgb*=mix(.35,1.,vAo);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rg;'); };
  m.userData.u = u; return m;
}
export function caballoMaterials() {
  const u = { uT: { value: 0 }, uOn: { value: 0 }, uP: { value: 0 }, uW: { value: 0 } }, map = texCaballo();
  const caballo = new THREE.MeshStandardMaterial({ map, roughness: 0.62, color: '#cfcac4' });
  caballo.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uOn,uP,uW; attribute float ao; varying vec3 vR; varying float vAo;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vR=position; vAo=ao; { float k=smoothstep(1.02,.12,position.y), f=fract(uP+(position.z>0.?(position.x>0.?.25:.75):(position.x>0.?0.:.5))), s=clamp((f-.62)/.38,0.,1.), q=s*s*(3.-2.*s); transformed.z+=(f<.62?mix(.5,-.5,f/.62):mix(-.5,.5,q))*.68*k*uW; transformed.y+=sin(3.14159*s)*.13*uW*smoothstep(.62,.05,position.y); }
      float cu=smoothstep(.55,1.15,position.z)*smoothstep(1.15,1.6,position.y); float an=sin(uT*.9)*.045+sin(uT*2.1)*.015-uOn*.16; vec2 d=vec2(position.z-.62,position.y-1.45); transformed.z+=cu*(-d.y*an); transformed.y+=cu*d.x*an; transformed.x+=cu*sin(uT*.6)*.05*d.x;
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
