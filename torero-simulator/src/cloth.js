import * as THREE from 'three';
import { clothMaterial } from './materials.js';
// Tela con integración de Verlet: capote (abanico sujeto con dos manos) y muleta (sujeta al estaquillador).
const COLGADA = {}; // forma ya asentada de cada engaño
const GC = 8; // columna por la que se agarra el capote
function telaMat(col) { const m = clothMaterial(col), old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.side = THREE.FrontSide; m.onBeforeCompile = (s, r) => { old(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float bor;').replace('vRest=position;', 'vRest=vec3(uv,bor);'); }; m.customProgramCacheKey = () => 'tela' + key; return m; }
export class Cloth {
  constructor(kind, scene) {
    this.kind = kind; const cap = kind === 'capote'; this.nx = cap ? 31 : 17; this.ny = cap ? 14 : 15; const { nx, ny } = this, n = nx * ny;
    this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); const rest = this.rest = new Float32Array(n * 3);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i / (nx - 1) * 2 - 1, v = j / (ny - 1), k = (j * nx + i) * 3;
      if (cap) { const a = u * 1.38, r = 0.3 + v * 0.97; rest[k] = Math.sin(a) * r; rest[k + 1] = -Math.cos(a) * r; } // capa de casi media luna: 97 cm de vuelo y 3,5 m de ruedo
      else { const e = Math.max(0, (v - 0.62) / 0.38); rest[k] = u * (0.29 + 0.31 * Math.pow(v, 0.85)) * (1 - 0.16 * e * e); rest[k + 1] = -v * (0.76 + 0.2 * (1 - u * u)); } // muleta: abre hacia abajo y remata en curva
    }
    const c = []; const add = (a, b, s) => { const l = Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1]); c.push(a, b, l, s); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i < nx - 1) add(k, k + 1, 1); if (j < ny - 1) add(k, k + nx, 1); if (i < nx - 1 && j < ny - 1) { add(k, k + nx + 1, 0.5); add(k + 1, k + nx, 0.5); } if (i < nx - 2) add(k, k + 2, 0.18); if (j < ny - 2) add(k, k + nx * 2, 0.18); if (i % 2 === 0 && i < nx - 4) add(k, k + 4, 0.17); if (j < ny - 4 && i % 2 === 0) add(k, k + nx * 4, 0.17); } // las largas dan el apresto: sin pliegues más cerrados que la propia tela
    this.gr = cap ? 0.078 : 0.066; this.cab = new Int16Array(TB); this.sig = new Int16Array(n); this.par = new Uint16Array(n * 48); this.libre = new Uint8Array(n); this.nPar = 0;
    const m = c.length / 4; this.ci = new Uint16Array(m * 2); this.cl = new Float32Array(m); this.cs = new Float32Array(m); for (let q = 0; q < m; q++) { this.ci[q * 2] = c[q * 4] * 3; this.ci[q * 2 + 1] = c[q * 4 + 1] * 3; this.cl[q] = c[q * 4 + 2]; this.cs[q] = c[q * 4 + 3]; } this.w = new Float32Array(n).fill(1);
    this.pins = cap ? [[nx + GC, 0], [nx + GC + 1, 0], [GC, 0], [nx + nx - 1 - GC, 1], [nx + nx - 2 - GC, 1], [nx - 1 - GC, 1]] : Array.from({ length: nx }, (_, i) => [i, i / (nx - 1)]);
    for (const [i] of this.pins) this.w[i] = 0; this.ag = [1, 1]; if (cap) { this.an = new Float32Array(n); this.ro = new Float32Array(n); for (let i = 0; i < n; i++) { this.an[i] = Math.atan2(rest[i * 3], -rest[i * 3 + 1]); this.ro[i] = Math.hypot(rest[i * 3], rest[i * 3 + 1]) - 0.3; } }
    this.front = telaMat(cap ? '#c2185b' : '#b01018'); this.back = telaMat(cap ? '#e2b01c' : '#c4a13a'); this.group = new THREE.Group(); this.mF = new THREE.Mesh(new THREE.BufferGeometry(), this.front); this.mB = new THREE.Mesh(new THREE.BufferGeometry(), this.back); this.mF.castShadow = true; this.front.shadowSide = THREE.DoubleSide; const M = [this.mF, this.mB];
    if (cap) { this.escl = telaMat('#c2185b'); this.escl.side = THREE.DoubleSide; M.push(this.mE = new THREE.Mesh(new THREE.BufferGeometry(), this.escl)); } for (const m of M) { m.frustumCulled = false; m.receiveShadow = true; this.group.add(m); }
    scene.add(this.group); this.A = new THREE.Vector3(); this.B = new THREE.Vector3(); this.first = true; this.acc = 0; this.bodies = [];
  }
  colors(f, b) { this.front.color.set(f); this.front.sheenColor.set(f).lerp(new THREE.Color('#fff'), 0.3); this.back.color.set(b); this.back.sheenColor.set(b).lerp(new THREE.Color('#fff'), 0.3); if (this.escl) { this.escl.color.set(f).multiplyScalar(0.8); this.escl.sheenColor.copy(this.front.sheenColor); } }
  // A y B: extremos de agarre en el mundo. bodies: [{a:Vector3,b:Vector3,r}]
  update(dt, A, B, bodies, wind = 0.4, time = 0) {
    this.arrastra(bodies, dt); this.sujeta(bodies.vuelo?.suj, dt); if (this.first || this.A.distanceTo(A) > 1.2) { const c = this.reset(A, B, bodies); this.first = false; for (let i = 0, n = c ? 10 : this.lejos ? 30 : 110; i < n; i++) this.step(1 / 120, A, B, bodies, wind, time); if (!c && !this.lejos) this.guarda(); }
    const n = this.pasos(dt), h = this.h; _A0.copy(this.A); _B0.copy(this.B); for (let s = 1; s <= n; s++) this.step(h, _A.lerpVectors(_A0, A, s / n), _B.lerpVectors(_B0, B, s / n), bodies, wind, time + s * h);
    if (n) { this.A.copy(A); this.B.copy(B); } if (!this.lejos && (this.nd = (this.nd || 0) + 1) % (this.lejos || Cloth.ahorro ? 3 : 2) === 0) this.desenreda(); this.sync();
  }
  // Cada mano puede soltar su punta y volver a tomarla: al cogerla de nuevo llega a la mano sin saltos
  sujeta(s, dt) { if (this.kind !== 'capote') return; const a = this.ag; for (let g = 0; g < 2; g++) { const on = s ? s[g] : 1; if (!on !== !a[g]) { for (const [i, t] of this.pins) if (t === g) this.w[i] = on ? 0 : 1; a[g] = on ? 0.02 : 0; this.wt = null; } else if (on && a[g] < 1) a[g] = this.first ? 1 : Math.min(1, a[g] + dt * 6); } }
  // Cambio de mano: se intercambian los bordes sin mover un solo punto en el aire
  voltea() { const { nx, ny } = this; for (const q of [this.p, this.o]) for (let j = 0; j < ny; j++) for (let i = 0; i < nx >> 1; i++) { const a = (j * nx + i) * 3, b = (j * nx + nx - 1 - i) * 3; for (let d = 0; d < 3; d++) { const t = q[a + d]; q[a + d] = q[b + d]; q[b + d] = t; } } _A.copy(this.A); this.A.copy(this.B); this.B.copy(_A); }
  // La tela viaja con quien la lleva: hereda casi todo su desplazamiento y parte de su giro, y solo el resto la hace volar
  arrastra(bodies, dt) {
    const C = bodies.centro, M = this.marco, V = this.vu = bodies.vuelo || null; if (!C) return; const g = V ? V.ang : bodies.giro || 0, ai = V ? V.aire : bodies.aire || 0; if (M && !V !== !this.enV) M[2] = g; this.enV = V; this.om = 0; if (!M || this.first) { this.marco = [C.x, C.z, g]; return; }
    const dx = C.x - M[0], dz = C.z - M[1], a = Math.atan2(Math.sin(g - M[2]), Math.cos(g - M[2])), kt = this.lejos ? 1 : 0.85, kg = this.lejos || V ? 1 : 0.6, { p, o } = this, x0 = M[0], z0 = M[1]; M[0] = C.x; M[1] = C.z; M[2] = g; if (ai && dt > 1e-4) this.om = Math.max(-12, Math.min(12, a * kg / dt)) * Math.sqrt(ai); if (dx * dx + dz * dz < 1e-10 && Math.abs(a) < 1e-5) return; if (dx * dx + dz * dz > 1) { this.first = true; return; }
    const s = Math.sin(a * kg), c = Math.cos(a * kg), tx = x0 + dx * kt, tz = z0 + dz * kt; for (const q of [p, o]) for (let k = 0; k < q.length; k += 3) { const x = q[k] - x0, z = q[k + 2] - z0; q[k] = tx + x * c + z * s; q[k + 2] = tz - x * s + z * c; }
    for (const q of [this.A, this.B]) { const x = q.x - x0, z = q.z - z0; q.x = tx + x * c + z * s; q.z = tz - x * s + z * c; }
  }
  // El paso acompaña a la pantalla (120 Hz: uno por fotograma), sin saltos entre fotogramas
  pasos(dt) { dt = Math.min(dt, 1 / 20); if (dt < 1e-4) return 0; const n = Math.max(1, Math.min(5, Math.round(dt * (this.lejos || Cloth.ahorro ? 60 : 120)))); this.h = dt / n; return n; }
  // Tela suelta: cae al suelo sin manos que la sujeten
  suelta(dt, bodies, wind, time) { this.om = 0; this.vu = null; const n = this.pasos(dt), W = this.w; if (!this.w1) this.w1 = new Float32Array(W.length).fill(1); this.w = this.w1; const P = this.pins; this.pins = []; for (let s = 0; s < n; s++) this.step(this.h, this.A, this.B, bodies, wind, time + s * this.h); this.pins = P; this.w = W; this.sync(); }
  borde(A, B) { const p = this.p, k = (this.nx - 1) * 3; A.set(p[0], p[1], p[2]); B.set(p[k], p[k + 1], p[k + 2]); }
  // Paño que se ve: la rejilla simulada se afina con una curva suave y se le da grueso (haz, envés y canto con dobladillo)
  teje(f) {
    const { nx, ny, rest } = this, X = this.fx = (nx - 1) * f + 1, Y = this.fy = (ny - 1) * f + 1, n = X * Y; this.fino = f; this.q = f > 1 ? new Float32Array(n * 3) : null; this.tmp = f > 1 ? new Float32Array(X * ny * 3) : null;
    const R = new Float32Array(n * 3), v3 = new Float32Array(nx * ny * 3); for (let i = 0; i < nx * ny; i++) { v3[i * 3] = rest[i * 3]; v3[i * 3 + 1] = rest[i * 3 + 1]; } this.afina(v3, R);
    const D = new Float32Array(n), cap = this.kind === 'capote'; for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const k = (j * X + i) * 3; let d = 9; for (const [a, b] of [[0, j], [X - 1, j], [i, Y - 1], ...(cap ? [[i, 0]] : [])]) { const q = (b * X + a) * 3; d = Math.min(d, Math.hypot(R[k] - R[q], R[k + 1] - R[q + 1])); } D[j * X + i] = d; }
    const P = this.pp = new Float32Array(n * 6), N = this.pn = new Float32Array(n * 6), U = new Float32Array(n * 4), B = new Float32Array(n * 2); this.gru = new Float32Array(n); for (let i = 0; i < n; i++) { for (const o of [0, n]) { U[(i + o) * 2] = R[i * 3]; U[(i + o) * 2 + 1] = R[i * 3 + 1]; B[i + o] = D[i]; } this.gru[i] = D[i] < 0.03 ? 0.0052 : 0.0026; }
    // caída en pliegues: nacen en el agarre y se abren hacia el vuelo, desiguales entre sí
    const np = Math.min(cap ? 8.5 : 5.5, (X - 1) / 5), AM = cap ? 0.02 : 0.012, dx = [], pa = this.pa = new Float32Array(n), pd = this.pd = new Float32Array(n); for (let i = 0; i < X; i++) { const u = i / (X - 1); dx.push(TAU * (np * u + 0.35 * Math.sin(u * 7.3 + 1) + 0.2 * Math.sin(u * 13.1))); }
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const m = j * X + i, t = j / (Y - 1), a = AM * Math.min(1, t * 1.5) * (0.65 + 0.35 * Math.sin(i / X * 11 + t * 2.2)); pa[m] = a * Math.sin(dx[i] + t * 0.9); }
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const m = j * X + i, l = i ? m - 1 : m, d = i < X - 1 ? m + 1 : m; pd[m] = pa[d] - pa[l]; }
    const F = [], E = []; for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const k = j * X + i; F.push(k, k + X, k + 1, k + 1, k + X, k + X + 1); E.push(n + k, n + k + 1, n + k + X, n + k + 1, n + k + X + 1, n + k + X); }
    const canto = (a, b) => F.push(a, b, n + a, b, n + b, n + a); for (let i = 0; i < X - 1; i++) { canto(i, i + 1); canto((Y - 1) * X + i + 1, (Y - 1) * X + i); } for (let j = 0; j < Y - 1; j++) { canto((j + 1) * X, j * X); canto(j * X + X - 1, (j + 1) * X + X - 1); }
    const at = { position: new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage), normal: new THREE.BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage), uv: new THREE.BufferAttribute(U, 2), bor: new THREE.BufferAttribute(B, 1) };
    for (const [m, I] of [[this.mF, F], [this.mB, E]]) { m.geometry.dispose(); const g = m.geometry = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(I); } this.at = at; if (this.mE) this.cose(R, X, Y);
  }
  // Esclavina: capa corta cosida al escote, que cae suelta sobre el haz y termina en curva
  cose(R, X, Y) {
    const M = 29, K = 7, S = this.es = { M, K, ix: new Int32Array(M * K), w: new Float32Array(M * K * 2), q: new Float32Array(M * K) }, U = new Float32Array(M * K * 2), B = new Float32Array(M * K), I = [], G = (a, b) => { const i = Math.min(X - 2, a | 0), j = Math.min(Y - 2, b | 0); return [j * X + i, a - i, b - j]; };
    for (let j = 0; j < K; j++) for (let i = 0; i < M; i++) { const o = j * M + i, s = i / (M - 1) * 2 - 1, q = j / (K - 1), h = 0.31 * Math.sqrt(Math.max(0.002, 1 - Math.pow(Math.abs(s), 5))), [k, a, b] = G((s * 0.66 + 1) / 2 * (X - 1), q * h / 0.97 * (Y - 1)); S.ix[o] = k; S.w[o * 2] = a; S.w[o * 2 + 1] = b; S.q[o] = q * h / 0.31; const an = s * 0.66 * 1.38, r = 0.3 + q * h; U[o * 2] = Math.sin(an) * r + 3; U[o * 2 + 1] = -Math.cos(an) * r; B[o] = Math.min((1 - q) * h, (1 - Math.abs(s)) * 0.3); if (i < M - 1 && j < K - 1) I.push(o, o + M, o + 1, o + 1, o + M, o + M + 1); }
    this.mE.geometry.dispose(); const g = this.mE.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M * K * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(M * K * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('bor', new THREE.BufferAttribute(B, 1)); g.setIndex(I);
  }
  afina(p, q) { // duplica nudos con Catmull-Rom: primero a lo ancho y luego a lo largo
    const { nx, ny, fx: X, fino: f } = this; if (f === 1) { q.set(p); return; } const t = this.tmp;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = (j * nx + i) * 3, o = (j * X + i * 2) * 3; t[o] = p[a]; t[o + 1] = p[a + 1]; t[o + 2] = p[a + 2]; if (i === nx - 1) continue; const l = i ? a - 3 : a, b = a + 3, r = i < nx - 2 ? a + 6 : b; for (let d = 0; d < 3; d++) t[o + 3 + d] = (p[a + d] + p[b + d]) * 0.5625 - (p[l + d] + p[r + d]) * 0.0625; }
    const W = X * 3; for (let j = 0; j < ny; j++) { const a = j * W, l = j ? a - W : a, b = a + W, r = j < ny - 2 ? b + W : b, o = j * 2 * W; for (let d = 0; d < W; d++) q[o + d] = t[a + d]; if (j < ny - 1) for (let d = 0; d < W; d++) q[o + W + d] = (t[a + d] + t[b + d]) * 0.5625 - (t[l + d] + t[r + d]) * 0.0625; }
  }
  sync() { // normales por diferencias en la rejilla: diez veces más barato que recorrer triángulos
    const f = this.lejos || Cloth.ahorro ? 1 : 2; if (this.fino !== f) this.teje(f); const { fx: X, fy: Y, pp: P, pn: N, gru, pa, pd } = this, n3 = X * Y * 3; let q = this.p; if (f > 1) { this.afina(this.p, this.q); q = this.q; }
    for (let j = 0, k = 0, m = 0; j < Y; j++) for (let i = 0; i < X; i++, k += 3, m++) { const l = i ? k - 3 : k, r = i < X - 1 ? k + 3 : k, u = j ? k - X * 3 : k, d = j < Y - 1 ? k + X * 3 : k, ax = q[r] - q[l], ay = q[r + 1] - q[l + 1], az = q[r + 2] - q[l + 2], bx = q[d] - q[u], by = q[d + 1] - q[u + 1], bz = q[d + 2] - q[u + 2]; let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const w = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), g = gru[m]; x *= w; y *= w; z *= w; const px = q[k] + x * pa[m], py = q[k + 1] + y * pa[m], pz = q[k + 2] + z * pa[m]; { const e = pd[m] / (ax * ax + ay * ay + az * az || 1); x -= ax * e; y -= ay * e; z -= az * e; const e1 = 1 / Math.sqrt(x * x + y * y + z * z); x *= e1; y *= e1; z *= e1; } N[k] = x; N[k + 1] = y; N[k + 2] = z; N[n3 + k] = -x; N[n3 + k + 1] = -y; N[n3 + k + 2] = -z; P[k] = px + x * g; P[k + 1] = py + y * g; P[k + 2] = pz + z * g; P[n3 + k] = px - x * g; P[n3 + k + 1] = py - y * g; P[n3 + k + 2] = pz - z * g; }
    this.at.position.needsUpdate = this.at.normal.needsUpdate = true; if (!this.mE) return;
    const S = this.es, a = this.mE.geometry.attributes, E = a.position.array, F = a.normal.array, X3 = X * 3; this.tE = (this.tE || 0) + (this.h || 0.008);
    for (let o = 0, k = 0; o < S.ix.length; o++, k += 3) { const b = S.ix[o] * 3, u = S.w[o * 2], v = S.w[o * 2 + 1], w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, c = S.q[o], g = 0.007 + c * (0.042 + 0.012 * Math.sin(this.tE * 5 + (o % S.M) * 0.9)); for (let d = 0; d < 3; d++) { const e = b + d, nn = N[e] * w0 + N[e + 3] * w1 + N[e + X3] * w2 + N[e + X3 + 3] * w3; F[k + d] = nn; E[k + d] = q[e] * w0 + q[e + 3] * w1 + q[e + X3] * w2 + q[e + X3 + 3] * w3 + nn * g; } } a.position.needsUpdate = a.normal.needsUpdate = true;
  }
  pinPos(t, A, B, i, out) { if (this.kind === 'capote') { const s = t ? B : A; const col = i % this.nx, d = t ? col - (this.nx - 1 - GC) : col - GC; out[0] = s.x + (B.x - A.x) * 0.03 * d; out[1] = s.y + (i < this.nx ? 0.012 : -0.034); out[2] = s.z + (B.z - A.z) * 0.03 * d; } else { out[0] = A.x + (B.x - A.x) * t; out[1] = A.y + (B.y - A.y) * t; out[2] = A.z + (B.z - A.z) * t; } return out; }
  reset(A, B, bodies = []) {
    const { p, o, rest } = this, ax = new THREE.Vector3().subVectors(B, A).setY(0).normalize(), m = A.clone().add(B).multiplyScalar(0.5), C = bodies.centro, f = new THREE.Vector3(-ax.z, 0, ax.x); if (C && f.dot(_A.subVectors(m, C).setY(0)) < 0) f.negate(); const e = C ? Math.max(0, 0.3 - f.dot(_A.subVectors(m, C).setY(0))) : 0; // nace por delante del cuerpo, nunca dentro
    const R = this.marcoR = { m, ax, f, y: (B.y - A.y) / (A.distanceTo(B) || 1), w: A.distanceTo(B) }, G = COLGADA[this.kind]; if (G && !this.lejos && Math.abs(G.y - R.y) < 0.35 && Math.abs(G.w - R.w) < 0.3) { const L = G.p, dy = R.y - G.y; for (let k = 0; k < p.length; k += 3) { const x = L[k], z = L[k + 2]; p[k] = m.x + ax.x * x + f.x * z; p[k + 1] = Math.max(0.03, m.y + L[k + 1] + x * dy); p[k + 2] = m.z + ax.z * x + f.z * z; } o.set(p); this.A.copy(A); this.B.copy(B); this.hp = 0; this.ag[0] = this.ag[0] ? 1 : 0; this.ag[1] = this.ag[1] ? 1 : 0; return true; }
    for (let k = 0; k < p.length; k += 3) { const q = e * Math.min(1, -rest[k + 1] * 1.6); p[k] = m.x + ax.x * rest[k] + f.x * q; p[k + 1] = Math.max(0.03, m.y + rest[k + 1] + (this.kind === 'capote' ? 0.35 : 0)); p[k + 2] = m.z + ax.z * rest[k] + f.z * q + Math.sin(k) * 0.002; } o.set(p); this.A.copy(A); this.B.copy(B); this.hp = 0; this.ag[0] = this.ag[0] ? 1 : 0; this.ag[1] = this.ag[1] ? 1 : 0;
  }
  // Cómo cuelga la tela una vez asentada: al volver a tomarla se parte de aquí y no hay que simular un segundo de golpe
  guarda() { const { m, ax, f, y, w } = this.marcoR, p = this.p, L = new Float32Array(p.length); for (let k = 0; k < p.length; k += 3) { const x = p[k] - m.x, z = p[k + 2] - m.z; L[k] = x * ax.x + z * ax.z; L[k + 1] = p[k + 1] - m.y; L[k + 2] = x * f.x + z * f.z; } COLGADA[this.kind] = { p: L, y, w }; }
  step(h, A, B, bodies, wind, t) {
    const { p, o, ci, cl, cs, w } = this, n = w.length, M = cl.length, its = this.lejos || Cloth.ahorro ? 4 : 8, tope = this.gr * 0.42; let ux = 0, uy = 0, uz = 0; for (let i = 0, k = 0; i < n; i++, k += 3) { if (!w[i]) continue; ux += p[k] - o[k]; uy += p[k + 1] - o[k + 1]; uz += p[k + 2] - o[k + 2]; } ux /= n; uy /= n; uz /= n; const g = -9.8 * h * h, dr = Math.pow(0.982, h * 90) * (this.hp ? Math.min(1.6, h / this.hp) : 1); this.hp = h; const wx = Math.sin(t * 1.3) * wind * h * h * 2, wz = Math.cos(t * 0.9 + 1) * wind * h * h * 2;
    for (let i = 0, k = 0; i < n; i++, k += 3) { if (!w[i]) continue; const f = 1 + 0.6 * Math.sin(i * 0.7 + t * 5), x = p[k], y = p[k + 1], z = p[k + 2]; let vx = x - o[k] - ux, vy = y - o[k + 1] - uy, vz = z - o[k + 2] - uz; const V = Math.sqrt(vx * vx + vy * vy + vz * vz); if (V > tope) { const q = tope / V; vx *= q; vy *= q; vz *= q; } p[k] += (vx + ux) * dr + wx * f; p[k + 1] += (vy + uy) * dr + g; p[k + 2] += (vz + uz) * dr + wz * f; o[k] = x; o[k + 1] = y; o[k + 2] = z; }
    if (this.om && this.marco) { // el paño que gira se abre: fuerza centrífuga y resistencia del aire, que lo deja atrás
      const cx = this.marco[0], cz = this.marco[1], O = this.om, h2 = h * h, sg = O > 0 ? -1 : 1; for (let i = 0, k = 0; i < n; i++, k += 3) { if (!w[i]) continue; const x = p[k] - cx, z = p[k + 2] - cz, r = Math.sqrt(x * x + z * z) || 1e-4, v = Math.abs(O) * r, c = O * O * h2, d = sg * Math.min(26, 1.3 * v * v) * h2 / r; p[k] += x * c + z * d; p[k + 2] += z * c - x * d; }
    }
    const V = this.vu; if (V && V.k > 0.01) { // capote desplegado al vuelo: el aire lo mantiene abierto como una rueda alrededor del torero
      const { an, ro } = this, cx = this.marco[0], cz = this.marco[1], e = 1 - Math.exp(-V.k * h), co = Math.cos(V.cae), si = Math.sin(V.cae); for (let i = 0, k = 0; i < n; i++, k += 3) { if (!w[i]) continue; const r = ro[i], a = V.ang + an[i] - V.sg * r * 0.22, R = 0.3 + r * co, y = V.y - r * si + 0.05 * r * Math.sin(an[i] * 4.2 - V.sg * t * 11) + 0.03 * r * Math.sin(an[i] * 9 + t * 7), dx = (cx + Math.sin(a) * R - p[k]) * e, dy = (y - p[k + 1]) * e, dz = (cz + Math.cos(a) * R - p[k + 2]) * e; p[k] += dx; p[k + 1] += dy; p[k + 2] += dz; o[k] += dx * 0.6; o[k + 1] += dy * 0.6; o[k + 2] += dz * 0.6; }
    }
    const G = this.ag, mu = this.kind !== 'capote'; for (const [i, s] of this.pins) { const g = mu ? 1 : G[s]; if (!g) continue; this.pinPos(s, A, B, i, _t); const q = i * 3, f = g >= 1 ? 1 : g * g * 0.6 + 0.05; p[q] += (_t[0] - p[q]) * f; p[q + 1] += (_t[1] - p[q + 1]) * f; p[q + 2] += (_t[2] - p[q + 2]) * f; if (f < 1) { o[q] = p[q]; o[q + 1] = p[q + 1]; o[q + 2] = p[q + 2]; } }
    if (this.lejos || (this.nv = (this.nv | 0) ^ 1)) this.vecinos(); if (this.wt !== w) { this.wt = w; const W = this.cw = new Float32Array(M * 2); for (let q = 0; q < M; q++) { const a = w[ci[q * 2] / 3], b = w[ci[q * 2 + 1] / 3], t = a + b; W[q * 2] = t ? a / t * cs[q] : 0; W[q * 2 + 1] = t ? b / t * cs[q] : 0; } } const cw = this.cw;
    for (let it = 0; it < its; it++) {
      for (let q = 0; q < M; q++) { const i = ci[q * 2], j = ci[q * 2 + 1], dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], L = cl[q], l2 = dx * dx + dy * dy + dz * dz; if (cs[q] < 0.2 && l2 > L * L) continue; const l = Math.sqrt(l2) || 1e-6, f = (l - L) / l, a = f * cw[q * 2], b = f * cw[q * 2 + 1]; p[i] += dx * a; p[i + 1] += dy * a; p[i + 2] += dz * a; p[j] -= dx * b; p[j + 1] -= dy * b; p[j + 2] -= dz * b; }
      this.propia(); if (it > its - 4) this.choca(bodies);
    }
    for (let i = 0, k = 0; i < n; i++, k += 3) if (w[i] && p[k + 1] < 0.015) { p[k + 1] = 0.015; o[k] += (p[k] - o[k]) * 0.25; o[k + 2] += (p[k + 2] - o[k + 2]) * 0.25; }
  }
  // Un vuelo no atraviesa a otro: parejas de nudos cercanos en el aire pero alejados sobre la tela (rejilla espacial)
  vecinos() {
    const { p, rest, cab, sig, par } = this, n = sig.length, R = this.gr * 1.45, q = 1 / R, R2 = R * R, L2 = (this.gr * 1.25) ** 2; cab.fill(-1); let m = 0;
    for (let i = 0, k = 0; i < n; i++, k += 3) {
      const x = p[k], y = p[k + 1], z = p[k + 2], X = Math.floor(x * q), Y = Math.floor(y * q), Z = Math.floor(z * q);
      for (let a = X - 1; a <= X + 1; a++) for (let b = Y - 1; b <= Y + 1; b++) for (let c = Z - 1; c <= Z + 1; c++) for (let j = cab[celda(a, b, c)]; j >= 0; j = sig[j]) { const l = j * 3, dx = p[l] - x, dy = p[l + 1] - y, dz = p[l + 2] - z; if (dx * dx + dy * dy + dz * dz > R2) continue; const ex = rest[l] - rest[k], ey = rest[l + 1] - rest[k + 1]; if (ex * ex + ey * ey < L2) continue; if (Math.floor(p[l] * q) !== a || Math.floor(p[l + 1] * q) !== b || Math.floor(p[l + 2] * q) !== c) continue; if (m + 2 > par.length) break; par[m++] = i; par[m++] = j; }
      const h = celda(X, Y, Z); sig[i] = cab[h]; cab[h] = i;
    }
    this.nPar = m;
  }
  propia() {
    const { p, w, par, gr, libre } = this, g2 = gr * gr; for (let q = 0; q < this.nPar; q += 2) { const a = par[q], b = par[q + 1], W = w[a] + w[b]; if (!W || (libre[a] && libre[b])) continue; const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l2 = dx * dx + dy * dy + dz * dz; if (l2 >= g2) continue; const l = Math.sqrt(l2) || 1e-6, f = (l - gr) / l / W, wa = f * w[a], wb = f * w[b]; p[i] += dx * wa; p[i + 1] += dy * wa; p[i + 2] += dz * wa; p[j] -= dx * wb; p[j + 1] -= dy * wb; p[j + 2] -= dz * wb; }
  }
  // Si pese a todo dos vuelos se han cruzado, los nudos del cruce dejan de repelerse un instante y el más corto vuelve a su lado
  desenreda() {
    const { p, o, w, nx, libre } = this, n = w.length; for (let i = 0; i < n; i++) if (libre[i]) libre[i]--; this.cruces = 0;
    const par = this.par; // parejas de vuelos próximos, ya halladas en vecinos()
    for (let r = 0; r < this.nPar; r += 2) for (let v = 0; v < 2; v++) {
      const i = par[r + v], j = par[r + 1 - v]; // aristas de i contra los triángulos que rodean a j
      for (const e of [1, nx]) { const b = i + e; if (b >= n || (e === 1 && (i + 1) % nx === 0)) continue; const cj = j % nx, fj = (j / nx) | 0;
        for (let t = 0; t < 8; t++) { const ci = cj - (t & 1), fi = fj - ((t >> 1) & 1); if (ci < 0 || fi < 0 || ci >= nx - 1 || fi >= this.ny - 1) continue; const k = fi * nx + ci, a0 = t & 4 ? k + 1 : k, a1 = k + nx, a2 = t & 4 ? k + nx + 1 : k + 1; if (a0 === i || a1 === i || a2 === i || a0 === b || a1 === b || a2 === b) continue; const f = corta(p, i * 3, b * 3, a0 * 3, a1 * 3, a2 * 3); if (f < 0) continue;
          this.cruces++; const s = f < 0.5 ? i : b, lado = f < 0.5 ? f : f - 1, S = s * 3, I = i * 3, B = b * 3; for (const z of [i, b, a0, a1, a2]) libre[z] = 6; // el extremo que apenas asoma retrocede hasta detrás del paño y el paño cede en sentido contrario
          const mx = (p[B] - p[I]) * lado * 0.55, my = (p[B + 1] - p[I + 1]) * lado * 0.55, mz = (p[B + 2] - p[I + 2]) * lado * 0.55; if (w[s]) { p[S] += mx; p[S + 1] += my; p[S + 2] += mz; o[S] += mx; o[S + 1] += my; o[S + 2] += mz; } for (const z of [a0, a1, a2]) if (w[z]) { const Z = z * 3; p[Z] -= mx * 0.4; p[Z + 1] -= my * 0.4; p[Z + 2] -= mz * 0.4; o[Z] -= mx * 0.4; o[Z + 1] -= my * 0.4; o[Z + 2] -= mz * 0.4; } } }
    }
  }
  // Cápsulas de radio variable (r en a, r2 en b). Si un nudo entra a fondo, sale por el lado por el que venía.
  choca(bodies) {
    const { p, o, w } = this, n = w.length;
    for (const b of bodies) {
      const ax = b.a.x, ay = b.a.y, az = b.a.z, ex = b.b.x - ax, ey = b.b.y - ay, ez = b.b.z - az, L = 1 / (ex * ex + ey * ey + ez * ez || 1), r1 = b.r, dr = (b.r2 ?? b.r) - r1, R = Math.max(r1, r1 + dr);
      const x0 = Math.min(ax, b.b.x) - R, x1 = Math.max(ax, b.b.x) + R, z0 = Math.min(az, b.b.z) - R, z1 = Math.max(az, b.b.z) + R, y0 = Math.min(ay, b.b.y) - R, y1 = Math.max(ay, b.b.y) + R;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const x = p[k], y = p[k + 1], z = p[k + 2]; if (x < x0 || x > x1 || z < z0 || z > z1 || y < y0 || y > y1 || !w[i]) continue;
        let s = ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) * L; s = s < 0 ? 0 : s > 1 ? 1 : s; const r = r1 + dr * s; let dx = x - ax - ex * s, dy = y - ay - ey * s, dz = z - az - ez * s, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= r) continue;
        if (b.f && d < r * 0.8) { const g = (r - d) * 1.3; dx += b.f.x * g; dz += b.f.z * g; d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4; p[k] = ax + ex * s + dx / d * r; p[k + 1] = ay + ey * s + dy / d * r; p[k + 2] = az + ez * s + dz / d * r; o[k] += (p[k] - x) * 0.9; o[k + 1] += (p[k + 1] - y) * 0.9; o[k + 2] += (p[k + 2] - z) * 0.9; continue; } // cuerpo del propio torero: siempre sale hacia el lado del engaño
        if (d < r * 0.55) { const qx = o[k] - ax - ex * s, qy = o[k + 1] - ay - ey * s, qz = o[k + 2] - az - ez * s, q = Math.sqrt(qx * qx + qy * qy + qz * qz); if (q > d && q > 1e-4) { dx = qx; dy = qy; dz = qz; d = q; p[k] = ax + ex * s + dx / d * r; p[k + 1] = ay + ey * s + dy / d * r; p[k + 2] = az + ez * s + dz / d * r; continue; } if (d < 1e-5) continue; }
        const f = (r - d) / d; p[k] += dx * f; p[k + 1] += dy * f; p[k + 2] += dz * f; const m = 0.35; o[k] += (p[k] - o[k]) * m; o[k + 2] += (p[k + 2] - o[k + 2]) * m;
      }
    }
  }
}
// Fracción de la arista i-b en la que corta al triángulo u-v-t, o -1
function corta(p, i, b, u, v, t) { const dx = p[b] - p[i], dy = p[b + 1] - p[i + 1], dz = p[b + 2] - p[i + 2], ax = p[v] - p[u], ay = p[v + 1] - p[u + 1], az = p[v + 2] - p[u + 2], bx = p[t] - p[u], by = p[t + 1] - p[u + 1], bz = p[t + 2] - p[u + 2], hx = dy * bz - dz * by, hy = dz * bx - dx * bz, hz = dx * by - dy * bx, d = ax * hx + ay * hy + az * hz; if (d < 1e-10 && d > -1e-10) return -1; const sx = p[i] - p[u], sy = p[i + 1] - p[u + 1], sz = p[i + 2] - p[u + 2], U = (sx * hx + sy * hy + sz * hz) / d; if (U < 0 || U > 1) return -1; const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, V = (dx * qx + dy * qy + dz * qz) / d; if (V < 0 || U + V > 1) return -1; const f = (bx * qx + by * qy + bz * qz) / d; return f > 0 && f < 1 ? f : -1; }
const TAU = Math.PI * 2;
const TB = 1024, celda = (a, b, c) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & (TB - 1);
const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _A0 = new THREE.Vector3(), _B0 = new THREE.Vector3(), _t = [0, 0, 0];
