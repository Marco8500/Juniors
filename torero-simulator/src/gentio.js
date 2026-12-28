// Público lejano: cada persona es una lámina que mira a la cámara con la figura revelada desde los propios modelos 3D
// en cuatro posturas (sentado, palmas, brazos en alto y pañuelo). 2 triángulos por espectador en lugar de 200.
import * as THREE from 'three';
const N = 8, POS = 4, CW = 96, CH = 176, X0 = -0.5, Y0 = -0.5, ANC = 1, ALT = 1.85; let atlas = null;
function revela(r, gente) {
  const mk = () => { const t = new THREE.WebGLRenderTarget(CW * N, CH * POS, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 }); t.texture.anisotropy = 2; return t; };
  const A = mk(), B = mk(), S = new THREE.Scene(), cam = new THREE.OrthographicCamera(X0, X0 + ANC, Y0 + ALT, Y0, -5, 5);
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { pose: { value: 0 }, capa: { value: 0 } }, vertexShader: `attribute vec4 color; attribute vec3 palm,alto; uniform float pose; varying vec4 c; varying vec3 n;
    void main(){ float part=color.a*8., lado=uv.x*2.-1., br=abs(lado); bool pano=part>4.5&&part<5.5; vec3 p=position; if(pose>.5&&pose<1.5) p+=palm; else if(pose>1.5) p+=alto; if(pano&&pose<2.5) p=vec3(0.); if(!pano&&pose>1.5&&pose<2.5){ p.x+=sign(lado)*br*.1; p.y+=br*.2; } c=vec4(color.rgb,part); n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float capa; varying vec4 c; varying vec3 n; void main(){ float p=c.a; vec3 q=normalize(n); float s=.72+.2*q.y+.12*q.z; vec3 k=p>4.5&&p<5.5?vec3(.96):c.rgb; gl_FragColor=capa<.5?vec4(k*sqrt(clamp(s,.3,1.)),1.):vec4(p<.5?1.:0.,p>.5&&p<1.5?1.:0.,p>2.5&&p<3.5?1.:0.,1.); }` });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.frustumCulled = false; S.add(mesh); const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), ac = r.autoClear, sh = r.shadowMap.enabled; r.setClearColor(0, 0); r.autoClear = false; r.shadowMap.enabled = false;
  [A, B].forEach((t, capa) => { mat.uniforms.capa.value = capa; r.setRenderTarget(t); r.clear(); for (let k = 0; k < N; k++) { mesh.geometry = gente[k]; for (let p = 0; p < POS; p++) { mat.uniforms.pose.value = p; t.viewport.set(k * CW, p * CH, CW, CH); t.scissor.set(k * CW, p * CH, CW, CH); t.scissorTest = true; r.setRenderTarget(t); r.render(S, cam); } } t.viewport.set(0, 0, t.width, t.height); t.scissorTest = false; r.setRenderTarget(t); r.render(new THREE.Scene(), cam); });
  r.setRenderTarget(null); r.autoClear = ac; r.shadowMap.enabled = sh; r.setClearColor(cc, ca); mat.dispose(); return [A.texture, B.texture];
}
export function materialGentio(r, gente, CROWD, luzCielo, mate) {
  atlas = atlas || revela(r, gente); const m = mate({ roughness: 0.85, side: THREE.DoubleSide }); const U = { at: { value: atlas[0] }, pt: { value: atlas[1] } };
  m.onBeforeCompile = (s) => {
    luzCielo(s); Object.assign(s.uniforms, CROWD, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 sitio,inf; attribute vec3 cl; uniform float uT,uEx,uPan,uClap,uOle; varying vec2 vU; varying vec3 vCl; varying vec4 vI;`)
      .replace('#include <beginnormal_vertex>', 'vec2 fr=normalize(cameraPosition.xz-sitio.xz+1e-4); vec3 dcha=vec3(fr.y,0.,-fr.x); vec3 objectNormal=normalize(vec3(fr.x,.35,fr.y)+dcha*position.x*1.5);')
      .replace('#include <begin_vertex>', `float ph=inf.x*6.283, cp=step(inf.y*.9+.05,uClap), pn=step(inf.y*.9+.05,uPan), up=smoothstep(inf.y*.8,inf.y*.8+.2,uOle); float pose=pn>.5?3.:(up>.5&&inf.x>.4)?2.:(cp>.5&&sin(uT*(8.5+inf.y*3.)+ph)>-.2)?1.:0.;
        float esc=.9+.12*inf.z, h=(position.y+.5)*${ALT}+(${Y0}); float alt=max(h,0.), sw=sin(uT*(.5+inf.y*.6)+ph)*.022*alt+pn*sin(uT*(8.+inf.y*4.)+ph)*.05*smoothstep(.7,1.2,h);
        vec3 transformed=sitio.xyz+dcha*(position.x*${ANC.toFixed(1)}+sw)*esc+vec3(0.,h*esc+up*.12,0.); transformed.xz-=fr*(sin(uT*.37+ph*2.)*.03+up*.05)*alt;
        float ux=step(.5,inf.x)>.5?.5-position.x:position.x+.5; vU=vec2((floor(sitio.w+.5)+mix(.01,.99,ux))/${N}.,(pose+mix(.004,.996,position.y+.5))/${POS}.); vCl=cl; vI=vec4(inf.xyz,h);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU; varying vec3 vCl; varying vec4 vI; uniform sampler2D at,pt;').replace('#include <color_fragment>', `vec4 A=texture2D(at,vU); if(A.a<.3) discard; vec3 bc=A.rgb/A.a; bc*=bc; vec3 w=texture2D(pt,vU).rgb/A.a; float lm=dot(bc,vec3(.3,.59,.11));
        vec3 q=bc; q=mix(q,vCl*clamp(lm*5.+.35,.4,1.1),clamp(w.r,0.,1.)); q=mix(q,bc*mix(vec3(.62,.55,.5),vec3(.95,.86,.8),vI.z),clamp(w.g,0.,1.)); q=mix(q,mix(bc,vCl.zyx*lm*2.4+.02,step(.45,vI.x)*.8),clamp(w.b,0.,1.)); diffuseColor.rgb=(q*.92+vec3(.008,.007,.006))*mix(.5,1.,smoothstep(-.25,.35,vI.w));`)
      .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection=1.;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
  };
  return m;
}
const plano = new THREE.PlaneGeometry(1, 1);
export function sector(list, mat, dato) { // list: [x,y,z] por persona; dato(i) → {inf:[…4], cl:[r,g,b], v}
  const n = list.length, g = new THREE.InstancedBufferGeometry(), S = new Float32Array(n * 4), I = new Float32Array(n * 4), C = new Float32Array(n * 3), c = new THREE.Box3(), p = new THREE.Vector3();
  g.index = plano.index; g.setAttribute('position', plano.attributes.position); g.setAttribute('normal', plano.attributes.normal); list.forEach((q, i) => { const d = dato(i); S.set([q[0], q[1], q[2], d.v], i * 4); I.set(d.inf, i * 4); C.set(d.cl, i * 3); c.expandByPoint(p.set(q[0], q[1], q[2])); });
  g.setAttribute('sitio', new THREE.InstancedBufferAttribute(S, 4)); g.setAttribute('inf', new THREE.InstancedBufferAttribute(I, 4)); g.setAttribute('cl', new THREE.InstancedBufferAttribute(C, 3)); g.instanceCount = n; g.boundingSphere = c.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1.6;
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.publico = 1; return m;
}
