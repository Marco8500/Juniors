// Albero en movimiento: polvo en nubes deshilachadas, terrones que saltan y caen, y motas que brillan a contraluz.
import * as THREE from 'three';
import { noiseTex } from './textures.js';
const attr = (g, n, a, k) => { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
export class Particulas {
  constructor(scene) {
    this.col = { value: new THREE.Color('#d8b080') }; this.alto = { value: 700 }; this.uT = { value: 0 }; this.sol = { value: new THREE.Vector3(0, 1, 0) }; this.luz = { value: 1 };
    const pts = (N, g, vs, fs, extra = {}) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: this.col, h: this.alto, uT: this.uT, sol: this.sol, luz: this.luz, nt: { value: noiseTex() } }, vertexShader: vs, fragmentShader: fs, ...extra }), p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); return p; };
    const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
    { // polvo: posición, [opacidad, tamaño], velocidad y vida
      const N = this.N = 420, g = new THREE.BufferGeometry(); this.P = new Float32Array(N * 3); this.A = new Float32Array(N * 2); this.V = new Float32Array(N * 4); this.bP = attr(g, 'position', this.P, 3); this.bA = attr(g, 'a', this.A, 2); this.i = 0;
      this.polvo = pts(N, g, 'attribute vec2 a; varying float o,s; uniform float h; void main(){ o=a.x; s=float(gl_VertexID); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(a.y*h/-p.z,340.); o*=smoothstep(.4,1.6,-p.z); if(a.x<=.002){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; } }',
        `varying float o,s; uniform vec3 col; uniform sampler2D nt; void main(){ vec2 c=gl_PointCoord-.5; float a=s*2.399, x=cos(a), y=sin(a); vec2 q=mat2(x,-y,y,x)*c, w=vec2(fract(s*.37),fract(s*.61)); float n=texture2D(nt,q*.16+w).g*.6+texture2D(nt,q*.42+w).b*.4; float k=smoothstep(.5,.0,length(c)+(n-.5)*.42); k*=k*smoothstep(.22,.72,n+.18); float al=o*k; if(al<.004) discard; gl_FragColor=vec4(col*(.86+.24*n),al);${FIN}`);
    }
    { // terrones: granos con peso, sin transparencia
      const N = this.Nt = 260, g = new THREE.BufferGeometry(); this.tP = new Float32Array(N * 3).fill(-9); this.tV = new Float32Array(N * 4); this.tS = new Float32Array(N); this.bT = attr(g, 'position', this.tP, 3); this.bS = attr(g, 'a', this.tS, 1); this.j = 0; this.vivos = 0;
      this.terron = pts(N, g, 'attribute float a; varying float s; uniform float h; void main(){ s=float(gl_VertexID); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=a*h/-p.z; if(a<=0.||gl_PointSize<.6){ gl_Position=vec4(2.,2.,2.,1.); } }',
        `varying float s; uniform vec3 col; void main(){ vec2 c=gl_PointCoord-.5; float r=length(c*vec2(1.,1.+.5*fract(s*.37))); if(r>.36+.12*fract(sin(atan(c.y,c.x)*3.+s)*7.)) discard; gl_FragColor=vec4(col*(.42+.2*fract(s*.73)-c.y*.45),1.);${FIN}`, { transparent: false, depthWrite: true });
    }
    { // motas: una caja que viaja con la cámara; solo se ven con el sol de cara
      const N = 520, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      this.motas = pts(N, g, 'varying float o; uniform float h,uT,luz; uniform vec3 sol; void main(){ vec3 L=vec3(16.,4.5,16.), d=vec3(uT*.012,sin(uT*.13+position.x*40.)*.02-uT*.0015,uT*.007); vec3 w=(fract(position+d-cameraPosition/L)-.5)*L+cameraPosition; vec4 p=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*p; float D=-p.z, b=max(dot(normalize(w-cameraPosition),sol),0.); o=luz*(.05+.75*pow(b,5.))*smoothstep(.5,1.5,D)*smoothstep(9.,4.,D)*smoothstep(0.,.25,w.y)*(.5+.5*sin(uT*1.7+position.z*60.)); float s=.0065*h/D; gl_PointSize=max(s,1.4); o*=min(1.,s/1.4); if(o<.01) gl_Position=vec4(2.,2.,2.,1.); }',
        `varying float o; uniform vec3 col; void main(){ float k=smoothstep(.5,.1,length(gl_PointCoord-.5)); gl_FragColor=vec4(mix(col,vec3(1.),.6),o*k*.55);${FIN}`);
    }
  }
  puff(x, z, k = 1, n = 3) { for (let i = 0; i < n * 1.5; i++) { const j = this.i = (this.i + 1) % this.N, r = Math.random; this.P.set([x + (r() - 0.5) * 0.35, 0.06 + r() * 0.1, z + (r() - 0.5) * 0.35], j * 3); this.A.set([0.13 * Math.min(1.5, k) + 0.02, 0.34 + r() * 0.34], j * 2); this.V.set([(r() - 0.5) * 0.9, 0.3 + r() * 0.6 * k, (r() - 0.5) * 0.9, 0.7 + r() * 1.3], j * 4); } }
  // Arena arrancada: sale hacia (dx,dz) con fuerza k
  tira(x, z, dx, dz, k = 1, n = 5) { const r = Math.random; for (let i = 0; i < n; i++) { const j = this.j = (this.j + 1) % this.Nt, f = k * (0.5 + r()); this.tP.set([x + (r() - 0.5) * 0.12, 0.02, z + (r() - 0.5) * 0.12], j * 3); this.tV.set([dx * f * 1.7 + (r() - 0.5) * 0.9 * k, (0.8 + r() * 1.7) * k, dz * f * 1.7 + (r() - 0.5) * 0.9 * k, 2.4 + r() * 2], j * 4); this.tS[j] = 0.007 + r() * r() * 0.017; } this.vivos = 5; }
  update(dt, viento = 0.3) {
    this.uT.value += dt; const D = this.P, A = this.A, W = this.V, f = Math.exp(-2.2 * dt); let on = false;
    for (let i = 0; i < this.N; i++) { if (A[i * 2] <= 0) continue; on = true; A[i * 2] = Math.max(0, A[i * 2] - dt * 0.13 / W[i * 4 + 3]); A[i * 2 + 1] += dt * (0.5 + W[i * 4 + 3] * 0.25); D[i * 3] += (W[i * 4] + viento * 0.5) * dt; D[i * 3 + 1] += W[i * 4 + 1] * dt; D[i * 3 + 2] += (W[i * 4 + 2] + viento * 0.2) * dt; W[i * 4] *= f; W[i * 4 + 1] *= f; W[i * 4 + 2] *= f; }
    this.polvo.visible = on; if (on) this.bP.needsUpdate = this.bA.needsUpdate = true;
    if (this.vivos > 0) { this.vivos -= dt; const T = this.tP, V = this.tV; for (let i = 0; i < this.Nt; i++) { if (this.tS[i] <= 0) continue; const q = i * 4, p = i * 3; if ((V[q + 3] -= dt) <= 0) { this.tS[i] = 0; continue; } if (T[p + 1] <= 0.006 && V[q + 1] <= 0) continue; V[q + 1] -= 9.8 * dt; T[p] += V[q] * dt; T[p + 1] += V[q + 1] * dt; T[p + 2] += V[q + 2] * dt; if (T[p + 1] < 0.006) { T[p + 1] = 0.006; V[q] *= 0.25; V[q + 2] *= 0.25; V[q + 1] = V[q + 1] < -1.2 ? -V[q + 1] * 0.18 : 0; } } this.bT.needsUpdate = this.bS.needsUpdate = true; }
    this.terron.visible = this.vivos > 0;
  }
}
