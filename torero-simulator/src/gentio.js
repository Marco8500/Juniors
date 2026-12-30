// Público de los tendidos: cada persona es una lámina que mira a la cámara con la figura completa (piel, pelo y ropa) revelada fuera de línea por
// tools/gentio.py en cinco posturas y tres ángulos. Lleva su mapa de relieve, así que recibe el sol y la sombra de la plaza. 2 triángulos por espectador.
import * as THREE from 'three';
import { pendiente } from './foto.js';
const N = 20, POS = 5, VIS = 3, COLS = 25, FILAS = N * POS * VIS / COLS, Y0 = -0.5, ALT = 1.85, ADEL = 0.17;
export const TENIBLES = [0, 1, 2, 5, 7, 8, 9, 11, 12, 14, 16, 18, 19], TRAJES = [3, 6, 10]; // a quién se le puede cambiar el color de la camisa y quién va de traje
let U = null;
export function cargaGentio(fino) {
  if (U) return; const s = fino ? '' : 'm';
  const t = (f, pre) => { const x = new THREE.Texture(); x.colorSpace = THREE.NoColorSpace; x.premultiplyAlpha = pre; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = 2; pendiente(new Promise((ok) => { const i = new Image(); i.onload = () => { x.image = i; x.needsUpdate = true; ok(); }; i.onerror = () => ok(); i.src = f; })); return { value: x }; };
  U = { at: t(`/tex/gentio${s && '_m'}.webp`, true), rel: t(`/tex/gentio_n${s}.webp`, false) }
}
export function materialGentio(CROWD, luzCielo, mate) {
  const m = mate({ roughness: 0.88, side: THREE.DoubleSide }); m.alphaToCoverage = true;
  m.onBeforeCompile = (s) => {
    luzCielo(s); Object.assign(s.uniforms, CROWD, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 sitio,inf,cl; uniform float uT,uEx,uPan,uClap,uOle; varying vec2 vU; varying vec3 vCl,vD,vA,vF; varying vec4 vI;`)
      .replace('#include <beginnormal_vertex>', `vec2 fr=normalize(cameraPosition.xz-sitio.xz+1e-4), mira=vec2(sin(inf.w),cos(inf.w)); vec3 dcha=vec3(fr.y,0.,-fr.x), objectNormal=vec3(fr.x,0.,fr.y);
        float lado=dot(mira,dcha.xz), ang=acos(clamp(dot(mira,fr),-1.,1.)), vista=ang<.35?0.:ang<1.05?1.:2., esp=vista<.5?step(.5,inf.x):step(0.,lado);`)
      .replace('#include <begin_vertex>', `float ph=inf.x*6.283, cp=step(inf.y*.9+.05,uClap), pn=step(inf.y*.9+.05,uPan), up=smoothstep(inf.y*.8,inf.y*.8+.2,uOle); float pose=pn>.5?4.:(up>.5&&inf.x>.4)?3.:cp>.5?(sin(uT*(17.+inf.y*6.)+ph)>-.1?1.:2.):0.;
        float esc=.93+.1*inf.z, h=(position.y+.5)*${ALT}+(${Y0}), alt=max(h,0.), sw=sin(uT*(.5+inf.y*.6)+ph)*.02*alt+pn*sin(uT*(7.+inf.y*4.)+ph)*.11*smoothstep(.8,1.3,h);
        vec3 transformed=sitio.xyz+dcha*(position.x+sw)*esc+vec3(0.,h*esc+up*.1,0.); transformed.xz+=mira*${ADEL}*esc+fr*(cl.w-(sin(uT*.37+ph*2.)*.025+up*.05)*alt);
        float ux=esp>.5?.5-position.x:position.x+.5, q=floor(sitio.w+.5)*${POS * VIS}.+vista*${POS}.+pose, fila=floor((q+.5)/${COLS}.); vU=vec2((q-fila*${COLS}.+mix(.006,.994,ux))/${COLS}.,1.-(fila+mix(.004,.996,.5-position.y))/${FILAS}.);
        vCl=cl.rgb; vI=vec4(inf.xyz,h); vD=mat3(viewMatrix)*dcha*(esp>.5?-1.:1.); vA=mat3(viewMatrix)*vec3(0.,1.,0.); vF=mat3(viewMatrix)*vec3(fr.x,0.,fr.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU; varying vec3 vCl,vD,vA,vF; varying vec4 vI; uniform sampler2D at,rel; vec3 rl;').replace('#include <color_fragment>', `vec4 A=texture2D(at,vU,-.4); float al=clamp((A.a-.42)/max(fwidth(A.a),1e-3)+.5,0.,1.); if(al<.02) discard; diffuseColor.a=al; rl=texture2D(rel,vU).rgb;
        vec3 bc=A.rgb/max(A.a,.05); bc*=bc; bc=max(vec3(0.),mix(vec3(dot(bc,vec3(.3,.59,.11))),bc,1.14))*1.06; diffuseColor.rgb=mix(bc,vCl*bc*1.55,smoothstep(.35,.65,rl.b))*mix(vec3(.86,.84,.82),vec3(1.05,1.03,1.),vI.z)*mix(.55,1.,smoothstep(-.5,.05,vI.w));`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.07;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec2 nq=rl.xy*2.-1.; vec3 normal=normalize(vD*nq.x+vA*nq.y+vF*sqrt(max(.02,1.-dot(nq,nq)))), nonPerturbedNormal=normal;');
  };
  return m;
}
const plano = new THREE.PlaneGeometry(1, 1);
export function sector(list, mat, dato) { // list: [x,y,z] por persona; dato(i) → {inf:[azar,azar,azar,hacia dónde mira], cl:[r,g,b, cuánto se adelanta la figura para que las piernas cuelguen por delante de su grada], v}
  const n = list.length, g = new THREE.InstancedBufferGeometry(), S = new Float32Array(n * 4), I = new Float32Array(n * 4), C = new Float32Array(n * 4), c = new THREE.Box3(), p = new THREE.Vector3();
  g.index = plano.index; g.setAttribute('position', plano.attributes.position); g.setAttribute('normal', plano.attributes.normal); list.forEach((q, i) => { const d = dato(i, q); S.set([q[0], q[1], q[2], d.v], i * 4); I.set(d.inf, i * 4); C.set(d.cl, i * 4); c.expandByPoint(p.set(q[0], q[1], q[2])); });
  g.setAttribute('sitio', new THREE.InstancedBufferAttribute(S, 4)); g.setAttribute('inf', new THREE.InstancedBufferAttribute(I, 4)); g.setAttribute('cl', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = n; g.boundingSphere = c.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1.8;
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.publico = 1; return m;
}
