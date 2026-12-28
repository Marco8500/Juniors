import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Cloth } from './cloth.js';
import { Particulas } from './particulas.js';
import { Sangre } from './sangre.js';
import { Sombras } from './sombra.js';
import { buildPlaza, skyDome, horaEn, stamp, AMBIENTE } from './plaza.js';
import { aligera } from './materials.js';
import { damp, clamp, lerp, wrapPi } from './rig.js';
const ESC = [1, 0.88, 0.88, 0.78, 0.68, 0.58]; // escalones de resolución
const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z);

export const QUALITY = [
  { level: 0, name: 'Bajo', dpr: 1.35, lig: true, shadow: 1024, fija: 2048, crowd: 0.72, near: 0, medio: 1, post: false, ao: false, bloom: false, msaa: 0 },
  { level: 1, name: 'Medio', dpr: 1.75, lig: true, shadow: 1024, fija: 2048, crowd: 0.82, near: 0, medio: 3, post: false, ao: false, bloom: false, msaa: 0 },
  { level: 2, name: 'Alto', dpr: 1.75, shadow: 2048, fija: 4096, crowd: 0.93, near: 3, medio: 9, post: true, ao: false, bloom: true, msaa: 4 },
  { level: 3, name: 'Ultra', dpr: 2, shadow: 4096, fija: 4096, crowd: 1, near: 7, medio: 99, post: true, ao: true, bloom: true, msaa: 4 },
];
export const esMovil = () => matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
// Frecuencia real de la pantalla: se cuenta con la página en reposo, así un juego lento no la confunde
export function mideHz(n = 22) { return new Promise((ok) => { const L = []; let u = 0; const f = (t) => { if (u) L.push(t - u); u = t; if (L.length < n) return requestAnimationFrame(f); L.sort((a, b) => a - b); const r = 1000 / L[L.length >> 1]; ok([60, 72, 90, 120, 144, 165].reduce((a, h) => (Math.abs(h - r) < Math.abs(a - r) ? h : a), 60)); }; requestAnimationFrame(f); setTimeout(() => ok(60), 1500); }); }
export function detectQuality(gl) {
  let name = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* sin información */ }
  if (/swiftshader|llvmpipe|software/i.test(name)) return 0; if (esMovil()) return /Adreno.*(7[4-9]|8)\d|Apple|Immortalis/i.test(name) && (navigator.deviceMemory || 8) >= 6 ? 1 : 0; // en el móvil manda la fluidez
  if (/RTX|RX [6-9]\d{3}|M[1-9]( |$)|Arc/i.test(name)) return 3; if (/Intel|UHD|Iris|HD Graphics/i.test(name)) return 1; return 2;
}
// Revelado de cámara de televisión: contraste suave, sombras algo frías, luces cálidas, viñeta leve y grano mínimo
const VS = 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const GRADE = { uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uV: { value: 0.1 }, uS: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float uT,uV,uS; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; vec2 q=u-.5; c=clamp((c-.035)*1.06,0.,1.); c=mix(c,c*c*(3.-2.*c),.55); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.08-uS*.35); c+=mix(vec3(-.004,0.,.01),vec3(-.002,.001,.004),l); c*=1.-uV*smoothstep(.22,.95,dot(q,q)*2.2); c+=(fract(sin(dot(u*917.+uT,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; gl_FragColor=vec4(c,1.); }` };
// Profundidad de campo de teleobjetivo: nítido entre el torero y el toro, desenfocado el resto
const DOF = { uniforms: { tDiffuse: { value: null }, tD: { value: null }, uN: { value: 0.08 }, uF: { value: 1200 }, near: { value: 4 }, far: { value: 9 }, uA: { value: 1 }, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse,tD; uniform float uN,uF,near,far,uA; uniform vec2 px;
  float z(vec2 p){ float d=texture2D(tD,p).r; return uN*uF/(uF-d*(uF-uN)); }
  float coc(float d){ return clamp(d>far?(1./far-1./d)*uA*far:d<near?(1./d-1./near)*uA*near*.6:0.,0.,1.); }
  void main(){ float d0=z(u), c0=coc(d0); vec3 s=texture2D(tDiffuse,u).rgb; float w=1.; const float R=9.;
    float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*.9;
    for(int i=1;i<=26;i++){ float r=sqrt(float(i)/26.)*R; a+=2.39996; vec2 p=u+vec2(cos(a),sin(a))*r*px; float d=z(p), c=coc(d)*R; if(d>d0) c=min(c,c0*R); float k=smoothstep(r-1.5,r+.5,c); vec3 t=texture2D(tDiffuse,p).rgb; s+=min(t,vec3(6.))*k; w+=k; }
    gl_FragColor=vec4(s/w,1.); }` };

// Barrido de obturador: solo el movimiento de cámara y solo fuera del plano de foco, para que toro y torero no se emborronen
const BARRIDO = { uniforms: { tDiffuse: { value: null }, tD: { value: null }, uI: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, uN: { value: 0.08 }, uF: { value: 1200 }, near: { value: 4 }, far: { value: 9 }, uK: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse,tD; uniform mat4 uI,uP; uniform float uN,uF,near,far,uK;
  void main(){ float z=texture2D(tD,u).r, d=uN*uF/(uF-z*(uF-uN)); vec4 w=uI*vec4(vec3(u,z)*2.-1.,1.); w/=w.w; vec4 a=uP*w; vec2 v=(u-(a.xy/a.w*.5+.5))*uK*smoothstep(far,far+4.,d); float l=length(v); v*=min(1.,.022/max(l,1e-5)); vec3 c=texture2D(tDiffuse,u).rgb; if(l>.0006){ float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5, n=1.; for(int i=0;i<8;i++){ vec2 p=u+v*((float(i)+j)/8.-.5+.0625); float zz=texture2D(tD,p).r, e=uN*uF/(uF-zz*(uF-uN)); float k=step(far,e); c+=texture2D(tDiffuse,p).rgb*k; n+=k; } c/=n; } gl_FragColor=vec4(c,1.); }` };

// Sin posproceso (Bajo y Medio), el mismo contraste se aplica dentro del propio revelado
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 color ) { vec3 c=pow(max(AgXToneMapping(color),0.),vec3(1./2.2)); c=clamp((c-.035)*1.06,0.,1.); c=mix(c,c*c*(3.-2.*c),.55); float l=dot(c,vec3(.3,.59,.11)); c=clamp(mix(vec3(l),c,1.08),0.,1.); return pow(c,vec3(2.2)); }');

export class Engine {
  constructor(canvas) {
    const R = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.AgXToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, 0.08, 1200); this.pm = new THREE.PMREMGenerator(R); this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#dbe8f5', '#b98a52', 0.5); this.scene.add(this.hemi); this.som = new Sombras(R, this.sun);
    this.camPos = v(0, 6, 20); this.camAt = v(0, 1, 0); this.fov = 42; this.shake = 0; this.foco = [2, 9]; this.orbit = { yaw: 0, pitch: 0, idle: 9 }; this.modo = 'tercera'; this.time = 0; this.scaleDyn = 1; this.fps = 60; this.par = new Particulas(this.scene); this.sangre = new Sangre(this.scene); this.viento = 0.3; addEventListener('resize', () => this.resize());
  }
  setQuality(i) { this.q = QUALITY[i]; this.r.shadowMap.type = this.q.lig ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; aligera(!!this.q.lig); this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); this.onQ?.(i); this.scaleDyn = 1; this.esc = 0; this.somAlt = this.sobra = false; this.techo = null; this.med0 = this.tope = undefined; this.mal = 0; this.calma = 3; Cloth.ahorro = false; this.sun.shadow.mapSize.set(this.q.shadow, this.q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.makePost(); this.resize(); if (this.plazaD) this.setPlaza(this.plazaD, this.hora, true); }
  calienta(g) { const r = this.r, t = this.comp ? this.comp.renderTarget1 : null; r.setRenderTarget(t); try { r.compile(g, this.cam, this.scene); } finally { r.setRenderTarget(null); } } // compila sus materiales antes de que salga a escena
  makePost() {
    this.comp?.dispose(); this.comp = null; this.r.toneMapping = this.q.post ? THREE.AgXToneMapping : THREE.CustomToneMapping; if (!this.q.post) return; const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.msaa }); const c = this.comp = new EffectComposer(this.r, rt); const rp = new RenderPass(this.scene, this.cam), f0 = rp.render.bind(rp); rp.render = (r, w, b, ...x) => { this.rtZ = b; f0(r, w, b, ...x); }; c.renderTarget1.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); c.renderTarget2.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); c.addPass(rp);
    if (this.q.ao) { const g = this.ao = new GTAOPass(this.scene, this.cam, 4, 4); g.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12 }); g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); // con la profundidad de la propia imagen: un segundo dibujo no conoce las deformaciones del toro, la tela ni el público
      const f3 = g.render.bind(g); g.setGBuffer(c.renderTarget2.depthTexture); g.render = (r, w, b, ...x) => { g.gtaoMaterial.uniforms.tDepth.value = g.pdMaterial.uniforms.tDepth.value = this.rtZ.depthTexture; f3(r, w, b, ...x); }; c.addPass(g); }
    { const p = this.dof = new ShaderPass(DOF), f1 = p.render.bind(p); p.render = (r, w, b, ...x) => { const U = p.uniforms, k = 0.42 * Math.min(1, 30 / this.cam.fov); U.tD.value = this.rtZ.depthTexture; U.uN.value = this.cam.near; U.uF.value = this.cam.far; U.px.value.set(1 / b.width, 1 / b.height).multiplyScalar(b.height / 1080); U.near.value = this.foco[0]; U.far.value = this.foco[1]; U.uA.value = k; f1(r, w, b, ...x); }; c.addPass(p); }
    { const p = this.barrido = new ShaderPass(BARRIDO), f2 = p.render.bind(p), M = new THREE.Matrix4(); p.render = (r, w, b, ...x) => { const U = p.uniforms; U.tD.value = this.rtZ.depthTexture; U.uI.value.copy(this.cam.matrixWorld).multiply(this.cam.projectionMatrixInverse); M.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse); U.uP.value.copy(this.vpA ? this.vpP : M); this.vpP.copy(M); this.vpA = true; U.uN.value = this.cam.near; U.uF.value = this.cam.far; U.near.value = this.foco[0]; U.far.value = this.foco[1]; U.uK.value = this.dtR > 0 ? Math.min(1, 0.0085 / this.dtR) : 0; f2(r, w, b, ...x); }; this.vpP = new THREE.Matrix4(); this.vpA = false; p.enabled = this.barre !== false; c.addPass(p); }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.7, 0.92); c.addPass(this.bloom); c.addPass(new OutputPass()); this.grade = new ShaderPass(GRADE); c.addPass(this.grade);
  }
  ponBarrido(v) { this.barre = v; if (this.barrido) this.barrido.enabled = v; }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.q.dpr) * this.scaleDyn; this.r.setPixelRatio(d); this.r.setSize(w, h); if (this.comp) { this.comp.setPixelRatio(d); this.comp.setSize(w, h); } this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  // La tarde avanza durante la corrida: k de 0 (primer toro) a 1 (último). Se cambia en los cambios de tercio.
  diaDe(o, f = 0) { return o.reto || o.tutorial ? 0 : o.turno === undefined ? f * 0.3 : (o.turno + f) / 6; }
  avanza(k) { if (!this.plazaD || Math.abs(k - (this.dia || 0)) < 0.02) return; const h = this.hora; this.dia = k; this.hora = null; this.setPlaza(this.plazaD, h, false, k); }
  setPlaza(d, hora, force, dia = 0) {
    hora = hora || d.hora; if (!force && this.plazaD === d && this.hora === hora && Math.abs(dia - (this.dia || 0)) < 0.02) return; const same = this.plazaD === d && !force; this.plazaD = d; this.hora = hora; if (force) dia = this.dia || 0;
    if (!same) { if (this.plaza) { this.scene.remove(this.plaza); this.plaza.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); this.plaza.userData.sand.userData.tr.dispose(); } this.plaza = buildPlaza(d, this.q, this.r); this.scene.add(this.plaza); }
    this.dia = dia; const h = this.h = horaEn(hora, dia), pu = this.plaza.userData; if (this.sky) { this.scene.remove(this.sky); this.sky.material.dispose(); this.sky.geometry.dispose(); } this.sky = skyDome(h, !this.q.lig); this.scene.add(this.sky); const s = this.sky.userData.sun;
    const es = new THREE.Scene(); es.add(skyDome(h, false, false)); const gr = new THREE.Mesh(new THREE.CircleGeometry(500, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(d.albero).multiplyScalar(h.night ? 0.25 : 0.62) })); gr.rotation.x = -Math.PI / 2; gr.position.y = -6; es.add(gr); if (h.night) for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.4, 5) })); l.position.set(Math.sin(i / 8 * 6.283) * 60, 34, Math.cos(i / 8 * 6.283) * 60); l.lookAt(0, 0, 0); es.add(l); } this.env?.dispose(); this.env = this.pm.fromScene(es, 0, 0.1, 1000); es.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.scene.environment = this.env.texture; this.scene.environmentIntensity = h.amb;
    this.sun.color.set(h.sc); this.sun.intensity = h.si; this.sun.shadow.radius = 1.6; this.som.fija(this.plaza, s, pu.R + 9, this.q.fija); { const c = new THREE.Color(h.hor).lerp(new THREE.Color(h.top), 0.45), g = new THREE.Color(d.albero); AMBIENTE.aCie.value.copy(c).multiplyScalar(h.amb * 0.95); AMBIENTE.aSue.value.copy(g).multiplyScalar(h.amb * (h.night ? 0.25 : 0.55)); }
    this.hemi.intensity = h.night ? 0.12 : 0.28; this.scene.fog = new THREE.Fog(h.fog, 70, h.night ? 420 : 620); this.r.toneMappingExposure = h.exp * (this.q.post ? 1.45 : 1.52); pu.lamps.visible = !!h.night || hora === 'cubierta'; pu.arch.userData.U.lamp.value = h.night ? 1 : 0; if (this.bloom) this.bloom.strength = h.night ? 0.32 : 0.16; this.par.col.value.set(d.albero).lerp(new THREE.Color('#fff'), 0.28).multiplyScalar(h.night ? 0.75 : 1); this.par.sol.value.copy(s); this.par.luz.value = h.cloud > 0.9 ? 0.15 : 1; this.viento = 0.25 + (h.cloud || 0) * 0.35;
  }
  puff(x, z, k, n) { this.par.puff(x, z, k, n); }
  tira(...a) { this.par.tira(...a); }
  stamp(x, z, size, dark, ang, len) { stamp(this.plaza, x, z, size, dark, ang, len); }
  // ---- Cámara ----  T: torero, B: toro (posiciones 2D)
  camera(dt, T, B, o = {}) {
    const p = this.plazaD, R = p.r, m = o.modo || this.modo, dx = B.x - T.x, dz = B.z - T.z, d = Math.hypot(dx, dz) || 1; this.orbit.idle += dt; if (this.orbit.idle > 3.5) { this.orbit.yaw = damp(this.orbit.yaw, 0, 0.9, dt); this.orbit.pitch = damp(this.orbit.pitch, 0, 0.9, dt); }
    let a = Math.atan2(dx, dz); if (this.aBase === undefined) this.aBase = a; this.aBase += wrapPi(a - this.aBase) * (1 - Math.exp(-(o.quieto ? 0.5 : d < 2.5 ? 0.7 : 2.2) * dt)); const y = this.aBase + this.orbit.yaw, port = innerWidth < innerHeight; const P = _a, L = _b; let f = 42, k = 4.5;
    const back = (D, h, s) => P.set(T.x - Math.sin(y) * D + Math.cos(y) * s, Math.max(0.5, h + this.orbit.pitch * D * 0.8), T.z - Math.cos(y) * D - Math.sin(y) * s);
    switch (m) {
      case 'lateral': back(1.5, 1.7, port ? 9 : 7.2); P.x += dx * 0.35; P.z += dz * 0.35; L.set(T.x + dx * 0.35, 0.95, T.z + dz * 0.35); f = clamp(30 + d * 1.6, 34, 62); break;
      case 'cercana': back(3.1, 1.65, 1.1); L.set(T.x + dx / d * Math.min(d, 3), 1.05, T.z + dz / d * Math.min(d, 3)); f = 48; break;
      case 'panoramica': P.set(Math.sin(y + 2.4) * (R + 13), 14 + this.orbit.pitch * 10, Math.cos(y + 2.4) * (R + 13)); L.set((T.x + B.x) / 2 * 0.8, 0.5, (T.z + B.z) / 2 * 0.8); f = port ? 62 : 44; k = 1.5; break;
      case 'tele': { // cámara de tendido con teleobjetivo: fija en su sitio, panea y ajusta el encuadre
        const A = [2.35, 4.3, 0.55, 5.9]; if (this.tv === undefined || o.corte) this.tv = A.reduce((g, q, i) => { const e = Math.abs(wrapPi(q - y - 1.45)); return e < g[0] ? [e, i] : g; }, [9, 0])[1]; const q = A[this.tv] + this.orbit.yaw; P.set(Math.sin(q) * (R + 5.5) * p.ex, 4.6 + this.orbit.pitch * 8, Math.cos(q) * (R + 5.5)); const mx = (T.x + B.x) / 2, mz = (T.z + B.z) / 2, k2 = Math.min(1, 9 / d); L.set(lerp(T.x, mx, k2), 0.95, lerp(T.z, mz, k2)); const D = P.distanceTo(L); f = clamp(2 * Math.atan((Math.min(d, 9) * 0.42 + 1.75) * (port ? 1.7 : 1) / D) * 57.3, 8, 46); k = 3; break; }
      case 'frontal': { // de cara al torero, por detrás del toro; si se da la vuelta entre pases, corta como en televisión
        const h0 = o.frente ?? T.h ?? a; if (this.hF === undefined || o.corte) this.hF = h0; const er = wrapPi(h0 - this.hF); this.tFr = Math.abs(er) > 1.1 && !o.quieto ? (this.tFr || 0) + dt : 0; if (this.tFr > 0.8) { this.hF = h0; this.tFr = 0; o.corte = true; } else if (Math.abs(er) < 1.1) this.hF += er * (1 - Math.exp(-0.8 * dt)); const q = this.hF + 0.12 + this.orbit.yaw, s = Math.sin(q), c = Math.cos(q); let D = Math.min(d, 7) + 5.2; for (; D > 3.4 && Math.hypot((T.x + s * D + c * 1.2) / p.ex, T.z + c * D - s * 1.2) > R - 0.8; D -= 0.4); P.set(T.x + s * D + c * 1.2, 1.7 + this.orbit.pitch * 5, T.z + c * D - s * 1.2); L.set(T.x + dx * 0.25, 1.0, T.z + dz * 0.25); f = clamp((port ? 380 : 270) / D, 30, 66); k = 3; break; }
      case 'cabeza': { const h = B.h + 0.62 * (this.lado ||= 1), D = 3.1; P.set(B.x + Math.sin(B.h) * 0.9 + Math.sin(h) * D, 1.3 + this.orbit.pitch * 2, B.z + Math.cos(B.h) * 0.9 + Math.cos(h) * D); L.set(B.x + Math.sin(B.h) * 0.85, 1.05 - (B.low || 0) * 0.3, B.z + Math.cos(B.h) * 0.85); f = port ? 48 : 34; k = 5; break; }
      case 'pase': { // a ras de albero, acompaña el viaje del toro sin perder al torero
        if ((d > 3 && !o.quieto) || this.ladoP === undefined || o.corte) this.ladoP = Math.sin((o.frente ?? a) - y) >= 0 ? 1 : -1; const q = y + 1.35 * this.ladoP, mx = T.x + dx * Math.min(0.5, 1.6 / d), mz = T.z + dz * Math.min(0.5, 1.6 / d), sq = Math.sin(q), cq = Math.cos(q); let D = port ? 6.2 : 4.7; for (; D > 3 && Math.hypot((mx + sq * D) / p.ex, mz + cq * D) > R - 0.8; D -= 0.3); P.set(mx + Math.sin(q) * D, 1.05 + this.orbit.pitch * 4, mz + Math.cos(q) * D); L.set(mx, 0.98, mz); f = clamp((36 + d * 1.5) * (port ? 6.2 : 4.7) / D, 40, 66); k = 3.2; break; }
      case 'primer': P.set(T.x + Math.sin(y + 0.65) * 1.9, 1.62 + this.orbit.pitch, T.z + Math.cos(y + 0.65) * 1.9); L.set(T.x, 1.42, T.z); f = 34; break;
      case 'toro': { const h = B.h; P.set(B.x - Math.sin(h) * 4.4 + Math.cos(h) * 0.9, 2.25 + this.orbit.pitch * 2, B.z - Math.cos(h) * 4.4 - Math.sin(h) * 0.9); L.set(B.x + Math.sin(h) * 3, 0.9, B.z + Math.cos(h) * 3); f = 52; k = 3; break; }
      case 'libre': P.copy(o.pos); L.copy(o.at); f = o.fov || 40; k = o.k ?? 2.2; break;
      default: back((port ? 6.4 : 4.9) + Math.min(d * 0.07, 1.4), 2.25, port ? 0.35 : 1.25); { const q = Math.min(0.5, 2.6 / d + 0.12); L.set(T.x + dx * q, 0.95, T.z + dz * q); } f = port ? 58 : 46;
    }
    this.som.sigue((T.x + B.x) / 2, (T.z + B.z) / 2, Math.max(4.5, Math.min(d / 2 + 3.4, R + 2), o.sombra || 0));
    const e = Math.hypot(P.x / p.ex, P.z), lim = P.y > 2.1 ? 1e9 : R - 0.5; if (e > lim) { P.x *= lim / e; P.z *= lim / e; } if (m !== 'panoramica' && m !== 'libre' && m !== 'tele' && e > R - 0.5) P.y = Math.max(P.y, 1.9 + (e - R + 0.5) * 0.62);
    if (o.corte) { this.vpA = false; this.camPos.copy(P); this.camAt.copy(L); this.fov = f; } else { const q = 1 - Math.exp(-k * dt), q2 = 1 - Math.exp(-k * 1.5 * dt); this.camPos.lerp(P, q); this.camAt.lerp(L, q2); this.fov = damp(this.fov, f, 3, dt); }
    { const D = (q) => Math.hypot(this.camPos.x - q.x, this.camPos.y - 1, this.camPos.z - q.z), a = D(T), b = D(B), c = this.camPos.distanceTo(this.camAt); let n = Math.min(a, c) - 0.9, l = Math.max(a, c) + 1.3; if (m === 'cabeza') { n = b - 1.9; l = b + 1.4; } else if (m !== 'primer' && b < 40) { n = Math.min(n, b - 1.6); l = Math.max(l, b + 2.2); } n = Math.max(0.25, n); if (o.corte) this.foco[0] = n, this.foco[1] = l; else { this.foco[0] = damp(this.foco[0], n, 3.5, dt); this.foco[1] = damp(this.foco[1], l, 3.5, dt); } }
    this.shake = damp(this.shake, 0, 5, dt); const s = this.shake * 0.12, t = this.time; this.cam.position.copy(this.camPos); this.cam.position.x += Math.sin(t * 41) * s + Math.sin(t * 0.7) * 0.012; this.cam.position.y += Math.sin(t * 53) * s + Math.sin(t * 0.9) * 0.009; { const d = this.camPos.distanceTo(this.camAt) * 0.0011; _c.set(this.camAt.x + d * (Math.sin(t * 1.13) + Math.sin(t * 2.31 + 1) * 0.6), this.camAt.y + d * (Math.sin(t * 0.83 + 2) + Math.sin(t * 1.9) * 0.5), this.camAt.z + d * Math.sin(t * 0.97 + 4)); this.cam.lookAt(_c); } if (Math.abs(this.cam.fov - this.fov) > 0.01) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
  }
  // Fluidez: la frecuencia de la pantalla se mide al arrancar, antes de dibujar nada (hz), y el juego se ajusta hasta alcanzarla.
  // Orden: menos resolución, sombras en fotogramas alternos, menos resolución y, si aún falta, un nivel de calidad menos.
  // Si bajar la resolución no gana nada, el límite es el procesador: se recupera la nitidez y se aligeran las telas.
  ritmo(real) {
    if (!(real > 0 && real < 0.4) || document.visibilityState !== 'visible') { this.iv = []; return; } this.fps = lerp(this.fps, 1 / real, 0.08); const L = this.iv = this.iv || []; L.push(real); this.sIv = L.length === 1 ? real : this.sIv + real; if (this.sIv < 0.5 || L.length < 8) return;
    L.sort((a, b) => a - b); const n = Math.ceil(L.length * 0.92); let med = 0; for (let i = 0; i < n; i++) med += L[i] / n; this.hz = Math.max(this.hz || 60, ...[60, 72, 90, 120, 144, 165].filter((h) => 1 / L[(L.length * 0.15) | 0] > h * 0.93)); this.iv = []; this.med = med; if (this.auto === false) return;
    const meta = 1 / Math.min(this.hz, 120), w = this.time; let e = this.esc | 0;
    if (med > meta * 1.15) {
      this.bien = 0; if (this.calma > 0) { this.calma--; return; } if (this.med0 === undefined) this.med0 = med; const fin = this.tope ?? ESC.length - 1;
      if (e >= 3 && med > this.med0 * 0.93 && this.tope === undefined) { this.tope = e = 1; Cloth.ahorro = true; this.calma = 2; } // manda el procesador
      else if (e < fin) { e = Math.min(fin, e + (med > meta * 1.6 ? 2 : 1)); this.techo = [e, w]; } else if ((this.mal = (this.mal || 0) + 1) > 3) this.sobra = true;
    } else { this.mal = 0; if (e > 0 && ++this.bien > 8 && !(this.techo && e <= this.techo[0] && w - this.techo[1] < 60)) { e--; this.bien = 0; } }
    if (e !== (this.esc | 0)) { this.escala(e); this.onRitmo?.(); }
  }
  escala(e) { this.esc = e; this.somAlt = e >= 2; if (this.scaleDyn !== ESC[e]) { this.scaleDyn = ESC[e]; this.resize(); } }
  render(dt, real) {
    this.ritmo(real); if (this.somAlt) { this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = (this.nf = (this.nf || 0) + 1) % 2 === 0; } else this.r.shadowMap.autoUpdate = true;
    this.time += dt; const C = this.plaza.userData.crowd; C.uT.value += dt; this.par.alto.value = this.r.domElement.height / (2 * Math.tan(this.cam.fov * 0.00873)); this.par.motas.visible = this.q.level > 0 && !this.h.night; this.par.update(dt, this.viento); this.sangre.alto.value = this.par.alto.value; this.sangre.luz.value = this.h.night ? 0.45 : 1; this.sangre.update(dt);
    const tr = this.plaza.userData.sand.userData.tr; this.trT = (this.trT || 0) + dt; if (tr.userData.dirty && this.trT > 0.45) { tr.needsUpdate = true; tr.userData.dirty = false; this.trT = 0; }
    this.dtR = dt; this.antes?.(this.cam); this.r.info.reset(); if (this.comp) { this.grade.uniforms.uT.value = this.time % 10; this.comp.render(dt); } else this.r.render(this.scene, this.cam);
  }
}
const _a = v(0, 0, 0), _b = v(0, 0, 0), _c = v(0, 0, 0);

// ---- Repeticiones: guarda huesos y tela a 30 Hz y los interpola ----
export class Replay {
  constructor(bull, tor, secs = 22) { this.bull = bull; this.tor = tor; this.max = secs * 30; this.fr = []; this.acc = 0; }
  clear() { this.fr.length = 0; }
  rec(dt, info) { this.acc += dt; if (this.acc < 1 / 30) return; this.acc %= 1 / 30; const a = new Float32Array(this.bull.rig.size + this.tor.rig.size + 14), t = this.tor; let o = this.bull.rig.save(a, 0); o = t.rig.save(a, o); for (const m of [t.stick, t.sword]) { m.position.toArray(a, o); m.quaternion.toArray(a, o + 3); o += 7; } const c = t.tool === 'capote' ? t.capote : t.tool === 'muleta' ? t.muleta : null; this.fr.push({ a, kill: t.sword.kill, tool: t.tool, c: c ? c.p.slice() : null, info }); if (this.fr.length > this.max) this.fr.shift(); }
  get len() { return this.fr.length / 30; }
  show(t) { const f = clamp(t * 30, 0, this.fr.length - 1.001), i = Math.floor(f), k = f - i, A = this.fr[i], B = this.fr[i + 1]; if (!B) return null; let o = this.bull.rig.load(A.a, B.a, k, 0); const q = this.tor; o = q.rig.load(A.a, B.a, k, o); for (const m of [q.stick, q.sword]) { m.position.fromArray(A.a, o).lerp(_a.fromArray(B.a, o), k); m.quaternion.fromArray(A.a, o + 3).slerp(new THREE.Quaternion().fromArray(B.a, o + 3), k); o += 7; } q.setTool(A.tool); q.sword.matar(A.kill || false); const c = A.tool === 'capote' ? q.capote : A.tool === 'muleta' ? q.muleta : null; if (c && A.c && B.c && A.c.length === B.c.length) { for (let n = 0; n < c.p.length; n++) c.p[n] = lerp(A.c[n], B.c[n], k); c.o.set(c.p); c.sync(); } return A.info; }
}
