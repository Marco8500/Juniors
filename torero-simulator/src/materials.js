import * as THREE from 'three';
import { noiseTex, noiseGrad, embroidery, peloTex } from './textures.js';

const TRI = /* glsl */`
  vec4 tri(sampler2D t, vec3 p, vec3 n){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z+1e-5; return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; }
  vec3 triG(sampler2D t, vec3 p, vec3 n, float hi){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z+1e-5; vec4 A=texture2D(t,p.zy),B=texture2D(t,p.xz),C=texture2D(t,p.xy); vec2 a=mix(A.xy,A.zw,hi)*2.-1.,b=mix(B.xy,B.zw,hi)*2.-1.,c=mix(C.xy,C.zw,hi)*2.-1.; return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z; }
  vec3 bumpN(vec3 vp, vec3 N, float h, float s, float fd){ vec2 d=vec2(dFdx(h),dFdy(h))*s; vec3 sx=dFdx(vp), sy=dFdy(vp); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(d.x*r1+d.y*r2); return normalize(abs(det)*N-g); }
`;
// Material PBR que calcula color, metal, rugosidad y relieve en el espacio de reposo del modelo.
function restMat({ uniforms = {}, vert = '', frag, base = {}, physical = false, ao = false }) {
  const m = physical ? new THREE.MeshPhysicalMaterial(base) : new THREE.MeshStandardMaterial(base);
  m.userData.u = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    const decl = Object.entries(uniforms).map(([k, u]) => `uniform ${u.t} ${k};`).join('\n');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying mat3 vRM;\n${ao ? 'attribute float ao; varying float vAO;' : ''}\n${decl}`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\nvRM=normalMatrix;\n#ifdef USE_SKINNING\nvRM=normalMatrix*mat3(skinMatrix);\n#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest=position; vRestN=normal;${ao ? 'vAO=ao;' : ''}\n${vert}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying mat3 vRM;${ao ? 'varying float vAO;' : ''}\n${decl}\n${TRI}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 P=vRest, RN=normalize(vRestN); vec3 col=diffuseColor.rgb; float metal=metalness, rough=roughness, hgt=0.; vec3 grd=vec3(0.);\n${frag}\ndiffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal-faceDirection*(vRM*(grd-RN*dot(grd,RN))));');
  };
  m.customProgramCacheKey = () => frag + vert + ao;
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
      vec4 sA=texture2D(pt,(vec2(P.y+P.z*.35,P.z)+wv)*K), sL=texture2D(pt,(vec2(P.z,P.y)+wv)*K), sB=texture2D(pt,(P.xz+wv)*K), sC=texture2D(pt,(P.xy+wv)*K);
      vec4 fA=mix(sA,sL,lg), fur=fA*w.x+sB*w.y+sC*w.z; vec2 gA=sA.xy*2.-1., gL=sL.xy*2.-1., gB=sB.xy*2.-1., gC=sC.xy*2.-1.;
      vec3 fg=mix(vec3(0.,gA.x,gA.y),vec3(0.,gL.y,gL.x),lg)*w.x+vec3(gB.x,0.,gB.y)*w.y+vec3(gC.x,gC.y,0.)*w.z;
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
export function skinMaterial() {
  const u = { nt: T(noiseTex()), ng: T(noiseGrad()), hairC: C('#1a110c'), beard: F(0.35), fat: F(0) };
  return restMat({
    uniforms: u, base: { color: '#b98062', roughness: 0.5 }, physical: false, vert: 'transformed+=normal*fat*.5*smoothstep(1.66,1.55,position.y);',
    frag: `vec4 n=tri(nt,P*7.,RN), f=tri(nt,P*38.,RN); vec3 q=vec3(abs(P.x),P.yz);
      col*=.88+.24*n.g; col=mix(col,col*vec3(1.12,.78,.72),.35*smoothstep(.04,.0,distance(q,vec3(.043,1.592,.07)))+.4*smoothstep(.02,.0,distance(q,vec3(0.,1.594,.116))));
      rough=.42+.2*f.g; grd=triG(ng,P*38.,RN,0.)*.13+triG(ng,P*7.,RN,1.)*.05; if(P.y>1.4){
      float lip=smoothstep(1.15,.75,length((vec2(P.x,P.y)-vec2(0.,1.5545))/vec2(.0245,.0098)))*step(.085,P.z); col=mix(col,vec3(.36,.12,.1),lip*.8); rough=mix(rough,.34,lip);
      float bd=smoothstep(1.578,1.56,P.y-.35*max(0.,.045-P.z)-abs(P.x)*.12)*smoothstep(1.49,1.515,P.y+max(0.,P.z-.03)*.1)*smoothstep(-.012,.02,P.z)*(1.-lip); bd=max(bd,smoothstep(.007,.003,abs(P.y-1.572))*smoothstep(.026,.018,abs(P.x))*step(.09,P.z)); col=mix(col,mix(col*.55,hairC,.45),bd*beard*(.65+.6*f.a));
      float bx=q.x-.031; float by=q.y-1.6505-(.006-bx*bx*16.)+bx*.1; float br=smoothstep(.0052,.0022,abs(by))*smoothstep(.021,.014,abs(bx+.001))*step(.05,P.z); col=mix(col,hairC*.8,br*(.75+.25*f.a));
      float ln=smoothstep(.0175,.0135,length((q.xy-vec2(.031,1.6262))/vec2(1.05,.55)))*step(.075,P.z); col=mix(col,hairC*.5,ln*.6); }`,
  });
}
export const hairMaterial = () => restMat({ uniforms: { nt: T(noiseTex()), ng: T(noiseGrad()) }, base: { color: '#120c08', roughness: 0.42 }, frag: `float s=tri(nt,P*vec3(16.,3.,2.),RN).b; col*=.6+.9*s; grd=triG(ng,P*vec3(16.,3.,2.),RN,0.)*.5; rough=.34+.3*s;` });
export const monteraMaterial = () => restMat({ uniforms: { nt: T(noiseTex()), ng: T(noiseGrad()) }, base: { color: '#0b0a0a', roughness: 0.92 }, frag: `float s=tri(nt,P*14.,RN).b; col*=.5+1.2*s; grd=triG(ng,P*14.,RN,0.)*.9;` });

// Traje de luces: zonas calculadas en reposo (zapatillas, medias, taleguilla, faja, camisa, chaquetilla)
const suitU = () => ({ mainC: C('#7a1420'), gold: C('#d9a441'), sock: C('#d9718f'), sash: C('#101010'), emb: T(embroidery('clasico')), emg: T(embroidery('clasico').userData.grad), nt: T(noiseTex()), ng: T(noiseGrad()), fat: F(0), dens: F(1) });
const EMB = `vec4 e=tri(emb,P*5.2,RN); float sil=tri(nt,P*vec3(30.,6.,30.),RN).g; `;
export function bodyMaterial(u = suitU()) {
  return restMat({
    uniforms: u, base: { roughness: 0.45 }, vert: 'transformed+=normal*fat*smoothstep(.5,.75,position.y)*smoothstep(1.52,1.42,position.y);',
    frag: `${EMB} float ax=abs(P.x);
      if(P.y<.105+.35*max(0.,-.0-abs(P.z)) && (P.y<.078||P.z>.03)){ col=vec3(.018); rough=.35; if(P.y<.014) col=vec3(.09,.06,.04); }
      else if(P.y<.455){ col=sock*(.86+.2*sil); rough=.36; float k=smoothstep(.011,.007,abs(P.z+.018-.012*sin(P.y*70.)*step(.16,P.y)))*step(.12,ax)*smoothstep(.12,.14,P.y)*smoothstep(.34,.3,P.y); col=mix(col,vec3(.95),k*.8); 
        if(P.y>.42&&ax>.138){col=gold;metal=1.;rough=.3;} }
      else if(P.y<1.035){ col=mainC*(.8+.35*sil); rough=.52; float band=smoothstep(.5,.62,abs(RN.x))*step(.0,(ax-.1)*1.); band=max(band*step(.1,ax),step(P.y,.482)); float th=max(e.r*band, smoothstep(.95,1.,band)*smoothstep(.02,.0,abs(abs(P.z+.0)-.05))*0.);
        th=max(th,smoothstep(.006,.003,abs(abs(P.z-.002)-.052))*band); if(P.y<.51&&ax>.135) th=1.; col=mix(col,gold,th*dens); metal=th*.95*dens; rough=mix(rough,.27+.2*sil,th); grd=triG(emg,P*5.2,RN,0.)*band*.9*dens+triG(ng,P*vec3(30.,6.,30.),RN,1.)*.04; }
      else if(P.y<1.105){ col=sash*(.7+.6*step(.5,fract(P.y*85.))); rough=.4; grd=vec3(0.,sin(P.y*534.)*.35,0.); }
      else { col=vec3(.86,.85,.82); rough=.7; float pl=abs(fract(ax*70.)-.5); grd=vec3(sin(P.x*440.)*.25*step(ax,.075),0.,0.); col*=.86+.2*pl;
        if(ax<.012+.004*smoothstep(1.3,1.42,P.y)&&P.y<1.47){ col=sash; rough=.35; grd=vec3(0.); } if(ax>.08&&P.y<1.462&&(ax>.1||P.y<1.4)){ col=mainC*(.8+.35*sil); float t=e.r*dens; col=mix(col,gold,t); metal=t; rough=.35; grd=triG(emg,P*5.2,RN,0.)*.6*dens; } }`,
  });
}
export function jacketMaterial(u) {
  return restMat({
    uniforms: u, base: { roughness: 0.45, side: THREE.DoubleSide }, vert: 'transformed+=normal*fat*smoothstep(1.55,1.4,position.y)*smoothstep(.3,.17,abs(position.x));',
    frag: `${EMB} float ax=abs(P.x); vec4 e2=tri(emb,P*8.5+.3,RN); col=mainC*(.8+.35*sil); rough=.34;
      float op=.052+max(0.,1.3-P.y)*.36+max(0.,P.y-1.42)*.05; float front=step(0.,P.z);
      float sh=smoothstep(.15,.185,ax)*smoothstep(1.36,1.39,P.y);
      float edge=front*smoothstep(.05,.04,ax-op)*step(ax,.17); float hem=smoothstep(.045,.035,P.y-1.115)*step(ax,.2);
      float slv=step(.23,ax)*step(P.y,1.37); float s1=slv*max(smoothstep(.35,.5,abs(RN.z)*-1.+.75),step(P.y,1.035));
      float back=(1.-front)*smoothstep(.085,.07,abs(ax-.0))*step(1.13,P.y);
      float reg=clamp(max(max(sh,edge),max(max(hem,s1),back)),0.,1.);
      float th=max(e.r*max(reg,.0),e.b*.55*(1.-reg)); th=max(th,sh*e2.r); 
      float alm=front*smoothstep(.03,.022,abs(ax-op-.022))*smoothstep(.013,.008,abs(fract((P.y-1.17)/.06)-.5)*.06)*step(1.17,P.y)*step(P.y,1.41); th=max(th,alm);
      if(ax>.255&&P.y>1.345&&P.y<1.4&&ax<.285) th=1.; th*=dens; col=mix(col,gold*(.75+.5*e.g),th); metal=th*.95; rough=mix(rough,.25+.22*sil,th); grd=(triG(emg,P*5.2,RN,0.)*reg+triG(emg,P*8.5+.3,RN,0.)*sh*.7)*dens+triG(ng,P*vec3(30.,6.,30.),RN,1.)*.05; if(!gl_FrontFacing){ col=mainC*.35; metal=0.; grd=vec3(0.); }`,
  });
}
export const newSuit = () => { const u = suitU(); return { u, body: bodyMaterial(u), jacket: jacketMaterial(u) }; };

export function eyeTexture(iris = '#4a2c16') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#b9aea6'; x.fillRect(0, 0, 512, 256); const g = x.createRadialGradient(256, 128, 2, 256, 128, 47); g.addColorStop(0, '#050303'); g.addColorStop(0.42, '#050303'); g.addColorStop(0.5, iris); g.addColorStop(0.85, iris); g.addColorStop(1, '#1b0f08'); x.fillStyle = g; x.beginPath(); x.arc(256, 128, 47, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function clothMaterial(front) {
  return restMat({ uniforms: { nt: T(noiseTex()) }, physical: true, base: { color: front, roughness: 0.62, side: THREE.DoubleSide, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(front).lerp(new THREE.Color('#fff'), 0.3) },
    frag: `vec2 uv2=P.xy; float wv=texture2D(nt,uv2*vec2(9.,9.)).b; col*=.86+.24*texture2D(nt,uv2*1.7).g; rough=.55+.2*wv;` });
}
