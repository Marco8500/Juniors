import * as THREE from 'three';
import { clothMaterial } from './materials.js';
// Tela con integración de Verlet: capote (abanico sujeto con dos manos) y muleta (sujeta al estaquillador).
export class Cloth {
  constructor(kind, scene) {
    this.kind = kind; const cap = kind === 'capote'; this.nx = cap ? 27 : 17; this.ny = cap ? 13 : 15; const { nx, ny } = this, n = nx * ny;
    this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); const rest = this.rest = new Float32Array(n * 3);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i / (nx - 1) * 2 - 1, v = j / (ny - 1), k = (j * nx + i) * 3;
      if (cap) { const a = u * 1.32, r = 0.3 + v * 0.86; rest[k] = Math.sin(a) * r; rest[k + 1] = -Math.cos(a) * r; } else { rest[k] = u * (0.29 + v * 0.27); rest[k + 1] = -v * 0.98 + (1 - u * u) * -0.05 * v; }
    }
    const c = []; const add = (a, b, s) => { const l = Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1]); c.push(a, b, l, s); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i < nx - 1) add(k, k + 1, 1); if (j < ny - 1) add(k, k + nx, 1); if (i < nx - 1 && j < ny - 1) { add(k, k + nx + 1, 0.5); add(k + 1, k + nx, 0.5); } if (i < nx - 2) add(k, k + 2, 0.12); if (j < ny - 2) add(k, k + nx * 2, 0.12); }
    this.c = new Float32Array(c); this.w = new Float32Array(n).fill(1);
    this.pins = cap ? [[1 * nx + 7, 0], [1 * nx + 8, 0], [0 * nx + 7, 0], [1 * nx + nx - 8, 1], [1 * nx + nx - 9, 1], [0 * nx + nx - 8, 1]] : Array.from({ length: nx }, (_, i) => [i, i / (nx - 1)]);
    for (const [i] of this.pins) this.w[i] = 0;
    const g = this.geo = new THREE.BufferGeometry(); const idx = []; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => rest[(i >> 1) * 3 + (i & 1)]), 2)); g.setIndex(idx);
    const mk = (col, side) => { const m = clothMaterial(col); m.side = side; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old(s, r); s.vertexShader = s.vertexShader.replace('vRest=position;', 'vRest=vec3(uv,0.);').replace('#include <uv_vertex>', '#include <uv_vertex>'); if (!s.vertexShader.includes('attribute vec2 uv;')) s.vertexShader = s.vertexShader; }; return m; };
    this.front = mk(cap ? '#c2185b' : '#b01018', THREE.FrontSide); this.back = mk(cap ? '#e2b01c' : '#c4a13a', THREE.BackSide);
    this.group = new THREE.Group(); for (const m of [this.front, this.back]) { const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.receiveShadow = true; s.castShadow = m === this.front; if (s.castShadow) m.shadowSide = THREE.DoubleSide; this.group.add(s); }
    scene.add(this.group); this.A = new THREE.Vector3(); this.B = new THREE.Vector3(); this.first = true; this.acc = 0; this.bodies = [];
  }
  colors(f, b) { this.front.color.set(f); this.front.sheenColor.set(f).lerp(new THREE.Color('#fff'), 0.3); this.back.color.set(b); this.back.sheenColor.set(b).lerp(new THREE.Color('#fff'), 0.3); }
  // A y B: extremos de agarre en el mundo. bodies: [{a:Vector3,b:Vector3,r}]
  update(dt, A, B, bodies, wind = 0.4, time = 0) {
    if (this.first || this.A.distanceTo(A) > 1.2) { this.reset(A, B); this.first = false; }
    this.acc = Math.min(this.acc + dt, 1 / 20); const h = 1 / 90, A0 = this.A.clone(), B0 = this.B.clone(); let steps = Math.floor(this.acc / h); this.acc -= steps * h;
    for (let s = 1; s <= steps; s++) this.step(h, A0.clone().lerp(A, s / steps), B0.clone().lerp(B, s / steps), bodies, wind, time + s * h);
    if (steps) { this.A.copy(A); this.B.copy(B); } this.sync();
  }
  // Tela suelta: cae al suelo sin manos que la sujeten
  suelta(dt, bodies, wind, time) { this.acc = Math.min(this.acc + dt, 1 / 20); const h = 1 / 90, n = Math.floor(this.acc / h); this.acc -= n * h; const W = this.w; if (!this.w1) this.w1 = new Float32Array(W.length).fill(1); this.w = this.w1; const P = this.pins; this.pins = []; for (let s = 0; s < n; s++) this.step(h, this.A, this.B, bodies, wind, time + s * h); this.pins = P; this.w = W; this.sync(); }
  borde(A, B) { const p = this.p, k = (this.nx - 1) * 3; A.set(p[0], p[1], p[2]); B.set(p[k], p[k + 1], p[k + 2]); }
  sync() { this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals(); }
  pinPos(t, A, B, i, out) { if (this.kind === 'capote') { const s = t ? B : A; const col = i % this.nx, d = t ? col - (this.nx - 8) : col - 7; out[0] = s.x + (B.x - A.x) * 0.03 * d; out[1] = s.y + (i < this.nx ? 0.045 : 0); out[2] = s.z + (B.z - A.z) * 0.03 * d; } else { out[0] = A.x + (B.x - A.x) * t; out[1] = A.y + (B.y - A.y) * t; out[2] = A.z + (B.z - A.z) * t; } return out; }
  reset(A, B) {
    const { p, o, rest } = this, ax = new THREE.Vector3().subVectors(B, A).setY(0).normalize(), m = A.clone().add(B).multiplyScalar(0.5);
    for (let k = 0; k < p.length; k += 3) { p[k] = m.x + ax.x * rest[k]; p[k + 1] = Math.max(0.03, m.y + rest[k + 1] + (this.kind === 'capote' ? 0.35 : 0)); p[k + 2] = m.z + ax.z * rest[k] + Math.sin(k) * 0.002; } o.set(p); this.A.copy(A); this.B.copy(B);
  }
  step(h, A, B, bodies, wind, t) {
    const { p, o, c, w } = this, n = w.length, g = -9.8 * h * h, dr = 0.982; const wx = Math.sin(t * 1.3) * wind * h * h * 2, wz = Math.cos(t * 0.9 + 1) * wind * h * h * 2;
    for (let i = 0; i < n; i++) { if (!w[i]) continue; const k = i * 3, f = 1 + 0.6 * Math.sin(i * 0.7 + t * 5); const x = p[k], y = p[k + 1], z = p[k + 2]; p[k] += (x - o[k]) * dr + wx * f; p[k + 1] += (y - o[k + 1]) * dr + g; p[k + 2] += (z - o[k + 2]) * dr + wz * f; o[k] = x; o[k + 1] = y; o[k + 2] = z; }
    const tmp = [0, 0, 0]; for (const [i, s] of this.pins) { this.pinPos(s, A, B, i, tmp); p[i * 3] = tmp[0]; p[i * 3 + 1] = tmp[1]; p[i * 3 + 2] = tmp[2]; }
    for (let it = 0; it < 7; it++) {
      for (let q = 0; q < c.length; q += 4) { const a = c[q], b = c[q + 1], i = a * 3, j = b * 3; const dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, W = w[a] + w[b]; if (!W) continue; let f = ((l - c[q + 2]) / l) * c[q + 3] / W; if (c[q + 3] < 0.2 && l > c[q + 2]) continue; const wa = f * w[a], wb = f * w[b]; p[i] += dx * wa; p[i + 1] += dy * wa; p[i + 2] += dz * wa; p[j] -= dx * wb; p[j + 1] -= dy * wb; p[j + 2] -= dz * wb; }
    }
    for (let i = 0; i < n; i++) {
      if (!w[i]) continue; const k = i * 3; if (p[k + 1] < 0.015) { p[k + 1] = 0.015; o[k] += (p[k] - o[k]) * 0.25; o[k + 2] += (p[k + 2] - o[k + 2]) * 0.25; }
      for (const b of bodies) { const ex = b.b.x - b.a.x, ey = b.b.y - b.a.y, ez = b.b.z - b.a.z, L = ex * ex + ey * ey + ez * ez || 1; let s = ((p[k] - b.a.x) * ex + (p[k + 1] - b.a.y) * ey + (p[k + 2] - b.a.z) * ez) / L; s = s < 0 ? 0 : s > 1 ? 1 : s; const dx = p[k] - b.a.x - ex * s, dy = p[k + 1] - b.a.y - ey * s, dz = p[k + 2] - b.a.z - ez * s, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < b.r && d > 1e-5) { const f = (b.r - d) / d; p[k] += dx * f; p[k + 1] += dy * f; p[k + 2] += dz * f; } }
    }
  }
}
