// Sangre del toro: gotas que caen de las heridas y manchas que la arena va empapando.
import * as THREE from 'three';
const N = 150, G = 70, R = Math.random, _m = new THREE.Matrix4(), _c = new THREE.Vector3();
export class Sangre {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); this.fr = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('mancha', this.fr);
    const m = new THREE.MeshStandardMaterial({ color: '#340800', roughness: 0.85, envMapIntensity: 0.12, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mancha; varying vec4 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=vec4(position.xz*2.,mancha);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vM; float hs(vec2 p){ return fract(sin(dot(floor(p),vec2(12.99,78.23)))*43758.5); } float vs(vec2 p){ vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(p),hs(p+vec2(1,0)),f.x),mix(hs(p+vec2(0,1)),hs(p+1.),f.x),f.y); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec2 q=vM.xy; float a=atan(q.y,q.x), r=length(q), n=vs(q*2.6+vM.z*31.)*.55+vs(q*7.+vM.z*17.)*.3+vs(q*19.+vM.z)*.15; float b=smoothstep(.98,.72,r+(n-.5)*.95); if(b<.02) discard; float den=smoothstep(.95,.25,r+(n-.5)*.7); diffuseColor.rgb*=mix(1.25,.62,den)*(.8+.4*vs(q*40.)); diffuseColor.a=b*mix(.55,.93,den)*vM.w; float moj=den*vM.w;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.7,moj);');
    };
    const M = this.man = new THREE.InstancedMesh(g, m, N); M.frustumCulled = false; M.receiveShadow = true; M.renderOrder = 1; M.count = 0; M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(M); this.L = []; this.i = 0;
    this.P = new Float32Array(G * 3).fill(-9); this.V = new Float32Array(G * 4); const pg = new THREE.BufferGeometry(); this.bP = new THREE.BufferAttribute(this.P, 3); this.bP.setUsage(THREE.DynamicDrawUsage); pg.setAttribute('position', this.bP); this.alto = { value: 700 }; this.luz = { value: 1 };
    this.got = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { h: this.alto, luz: this.luz }, vertexShader: 'uniform float h; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=max(1.5,.011*h/-p.z); if(position.y<-1.) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'uniform float luz; void main(){ vec2 c=gl_PointCoord-.5; if(length(c)>.5) discard; gl_FragColor=vec4(vec3(.17,.006,.005)*luz*(1.1-c.y)+.25*smoothstep(.2,.0,length(c+.16)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.got.frustumCulled = false; this.got.visible = false; scene.add(this.got); this.j = 0;
  }
  limpia() { this.L.length = 0; this.i = 0; this.man.count = 0; this.P.fill(-9); this.bP.needsUpdate = true; }
  // Mancha de radio r que crece hasta r1 en t segundos
  mancha(x, z, r, r1 = r, t = 1, largo = 1, ang = R() * 6.3) { const k = this.i = (this.i + 1) % N; const o = this.L[k] = { x, z, r, r0: r, r1, t: 0, T: t, l: largo, a: ang, s: R() }; this.pon(k, o); this.man.count = Math.max(this.man.count, k + 1); return o; }
  pon(k, o) { const c = Math.cos(o.a), s = Math.sin(o.a), w = o.r * 2, l = w * o.l; _m.set(c * w, 0, s * l, o.x, 0, 1, 0, 0.006 + k * 0.00002, -s * w, 0, c * l, o.z, 0, 0, 0, 1); this.man.setMatrixAt(k, _m); this.man.instanceMatrix.needsUpdate = true; this.fr.setXY(k, o.s, 1); this.fr.needsUpdate = true; }
  gota(p, vx = 0, vy = 0, vz = 0) { const j = this.j = (this.j + 1) % G; p.toArray(this.P, j * 3); this.V.set([vx, vy, vz, 1], j * 4); this.viv = 2; }
  chorro(p, dx, dz, n = 10, k = 1) { for (let i = 0; i < n; i++) this.gota(_c.copy(p).addScalar((R() - 0.5) * 0.04), (dx * (0.4 + R()) + (R() - 0.5) * 0.7) * k, (0.4 + R() * 1.3) * k, (dz * (0.4 + R()) + (R() - 0.5) * 0.7) * k); }
  update(dt) {
    for (let k = 0; k < this.L.length; k++) { const o = this.L[k]; if (o && o.t < o.T) { o.t += dt; const u = Math.min(1, o.t / o.T); o.r = o.r0 + (o.r1 - o.r0) * (1 - (1 - u) ** 2); this.pon(k, o); } }
    if (this.viv > 0) { this.viv -= dt; const P = this.P, W = this.V; for (let j = 0; j < G; j++) { const p = j * 3, q = j * 4; if (P[p + 1] < -1) continue; W[q + 1] -= 9.8 * dt; for (let a = 0; a < 3; a++) P[p + a] += W[q + a] * dt; if (P[p + 1] <= 0) { const v = Math.hypot(W[q], W[q + 2]); this.mancha(P[p], P[p + 2], 0.012 + R() * 0.022, 0.018 + R() * 0.03, 0.4, 1 + Math.min(1.6, v * 0.5), Math.atan2(W[q], W[q + 2])); P[p + 1] = -9; } } this.bP.needsUpdate = true; } this.got.visible = this.viv > 0;
  }
}
