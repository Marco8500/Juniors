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
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i < nx - 1) add(k, k + 1, 1); if (j < ny - 1) add(k, k + nx, 1); if (i < nx - 1 && j < ny - 1) { add(k, k + nx + 1, 0.5); add(k + 1, k + nx, 0.5); } if (i < nx - 2) add(k, k + 2, 0.18); if (j < ny - 2) add(k, k + nx * 2, 0.18); if (i % 2 === 0 && i < nx - 4) add(k, k + 4, 0.17); if (j < ny - 4 && i % 2 === 0) add(k, k + nx * 4, 0.17); } // las largas dan el apresto: sin pliegues más cerrados que la propia tela
    this.gr = cap ? 0.078 : 0.066; this.cab = new Int16Array(TB); this.sig = new Int16Array(n); this.par = new Uint16Array(n * 48); this.libre = new Uint8Array(n); this.nPar = 0;
    const m = c.length / 4; this.ci = new Uint16Array(m * 2); this.cl = new Float32Array(m); this.cs = new Float32Array(m); for (let q = 0; q < m; q++) { this.ci[q * 2] = c[q * 4] * 3; this.ci[q * 2 + 1] = c[q * 4 + 1] * 3; this.cl[q] = c[q * 4 + 2]; this.cs[q] = c[q * 4 + 3]; } this.w = new Float32Array(n).fill(1);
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
    this.arrastra(bodies); if (this.first || this.A.distanceTo(A) > 1.2) { this.reset(A, B, bodies); this.first = false; for (let i = 0; i < (this.lejos ? 30 : 110); i++) this.step(1 / 120, A, B, bodies, wind, time); }
    const n = this.pasos(dt), h = this.h; _A0.copy(this.A); _B0.copy(this.B); for (let s = 1; s <= n; s++) this.step(h, _A.lerpVectors(_A0, A, s / n), _B.lerpVectors(_B0, B, s / n), bodies, wind, time + s * h);
    if (n) { this.A.copy(A); this.B.copy(B); } if (!this.lejos && (this.nd = (this.nd || 0) + 1) % (this.lejos || Cloth.ahorro ? 3 : 2) === 0) this.desenreda(); this.sync();
  }
  // Cambio de mano: se intercambian los bordes sin mover un solo punto en el aire
  voltea() { const { nx, ny } = this; for (const q of [this.p, this.o]) for (let j = 0; j < ny; j++) for (let i = 0; i < nx >> 1; i++) { const a = (j * nx + i) * 3, b = (j * nx + nx - 1 - i) * 3; for (let d = 0; d < 3; d++) { const t = q[a + d]; q[a + d] = q[b + d]; q[b + d] = t; } } _A.copy(this.A); this.A.copy(this.B); this.B.copy(_A); }
  // La tela viaja con quien la lleva: hereda casi todo su desplazamiento y parte de su giro, y solo el resto la hace volar
  arrastra(bodies) {
    const C = bodies.centro, M = this.marco; if (!C) return; const g = bodies.giro || 0; if (!M || this.first) { this.marco = [C.x, C.z, g]; return; }
    const dx = C.x - M[0], dz = C.z - M[1], a = Math.atan2(Math.sin(g - M[2]), Math.cos(g - M[2])), kt = this.lejos ? 1 : 0.85, kg = this.lejos ? 1 : 0.6, { p, o } = this, x0 = M[0], z0 = M[1]; M[0] = C.x; M[1] = C.z; M[2] = g; if (dx * dx + dz * dz < 1e-10 && Math.abs(a) < 1e-5) return; if (dx * dx + dz * dz > 1) { this.first = true; return; }
    const s = Math.sin(a * kg), c = Math.cos(a * kg), tx = x0 + dx * kt, tz = z0 + dz * kt; for (const q of [p, o]) for (let k = 0; k < q.length; k += 3) { const x = q[k] - x0, z = q[k + 2] - z0; q[k] = tx + x * c + z * s; q[k + 2] = tz - x * s + z * c; }
    for (const q of [this.A, this.B]) { const x = q.x - x0, z = q.z - z0; q.x = tx + x * c + z * s; q.z = tz - x * s + z * c; }
  }
  // El paso acompaña a la pantalla (120 Hz: uno por fotograma), sin saltos entre fotogramas
  pasos(dt) { dt = Math.min(dt, 1 / 20); if (dt < 1e-4) return 0; const n = Math.max(1, Math.min(5, Math.round(dt * (this.lejos || Cloth.ahorro ? 60 : 120)))); this.h = dt / n; return n; }
  // Tela suelta: cae al suelo sin manos que la sujeten
suelta(dt, bodies, wind, time) { const n = this.pasos(dt), W = this.w; if (!this.w1) this.w1 = new Float32Array(W.length).fill(1); this.w = this.w1; const P = this.pins; this.pins = []; for (let s = 0; s < n; s++) this.step(this.h, this.A, this.B, bodies, wind, time + s * this.h); this.pins = P; this.w = W; this.sync(); }
  borde(A, B) { const p = this.p, k = (this.nx - 1) * 3; A.set(p[0], p[1], p[2]); B.set(p[k], p[k + 1], p[k + 2]); }
  sync() { // normales por diferencias en la rejilla: diez veces más barato que recorrer triángulos
    const { p, nx, ny } = this, a = this.geo.attributes, N = a.normal.array; a.position.needsUpdate = a.normal.needsUpdate = true;
    for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k += 3) { const l = i ? k - 3 : k, r = i < nx - 1 ? k + 3 : k, u = j ? k - nx * 3 : k, d = j < ny - 1 ? k + nx * 3 : k, ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2]; const x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax, q = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); N[k] = x * q; N[k + 1] = y * q; N[k + 2] = z * q; }
  }
  pinPos(t, A, B, i, out) { if (this.kind === 'capote') { const s = t ? B : A; const col = i % this.nx, d = t ? col - (this.nx - 8) : col - 7; out[0] = s.x + (B.x - A.x) * 0.03 * d; out[1] = s.y + (i < this.nx ? 0.012 : -0.034); out[2] = s.z + (B.z - A.z) * 0.03 * d; } else { out[0] = A.x + (B.x - A.x) * t; out[1] = A.y + (B.y - A.y) * t; out[2] = A.z + (B.z - A.z) * t; } return out; }
  reset(A, B, bodies = []) {
    const { p, o, rest } = this, ax = new THREE.Vector3().subVectors(B, A).setY(0).normalize(), m = A.clone().add(B).multiplyScalar(0.5), C = bodies.centro, f = new THREE.Vector3(-ax.z, 0, ax.x); if (C && f.dot(_A.subVectors(m, C).setY(0)) < 0) f.negate(); const e = C ? Math.max(0, 0.3 - f.dot(_A.subVectors(m, C).setY(0))) : 0; // nace por delante del cuerpo, nunca dentro
    for (let k = 0; k < p.length; k += 3) { const q = e * Math.min(1, -rest[k + 1] * 1.6); p[k] = m.x + ax.x * rest[k] + f.x * q; p[k + 1] = Math.max(0.03, m.y + rest[k + 1] + (this.kind === 'capote' ? 0.35 : 0)); p[k + 2] = m.z + ax.z * rest[k] + f.z * q + Math.sin(k) * 0.002; } o.set(p); this.A.copy(A); this.B.copy(B); this.hp = 0;
  }
  step(h, A, B, bodies, wind, t) {
    const { p, o, ci, cl, cs, w } = this, n = w.length, M = cl.length, its = this.lejos || Cloth.ahorro ? 4 : 8, tope = this.gr * 0.42; let ux = 0, uy = 0, uz = 0; for (let i = 0, k = 0; i < n; i++, k += 3) { if (!w[i]) continue; ux += p[k] - o[k]; uy += p[k + 1] - o[k + 1]; uz += p[k + 2] - o[k + 2]; } ux /= n; uy /= n; uz /= n; const g = -9.8 * h * h, dr = Math.pow(0.982, h * 90) * (this.hp ? Math.min(1.6, h / this.hp) : 1); this.hp = h; const wx = Math.sin(t * 1.3) * wind * h * h * 2, wz = Math.cos(t * 0.9 + 1) * wind * h * h * 2;
    for (let i = 0, k = 0; i < n; i++, k += 3) { if (!w[i]) continue; const f = 1 + 0.6 * Math.sin(i * 0.7 + t * 5), x = p[k], y = p[k + 1], z = p[k + 2]; let vx = x - o[k] - ux, vy = y - o[k + 1] - uy, vz = z - o[k + 2] - uz; const V = Math.sqrt(vx * vx + vy * vy + vz * vz); if (V > tope) { const q = tope / V; vx *= q; vy *= q; vz *= q; } p[k] += (vx + ux) * dr + wx * f; p[k + 1] += (vy + uy) * dr + g; p[k + 2] += (vz + uz) * dr + wz * f; o[k] = x; o[k + 1] = y; o[k + 2] = z; }
    for (const [i, s] of this.pins) { this.pinPos(s, A, B, i, _t); p[i * 3] = _t[0]; p[i * 3 + 1] = _t[1]; p[i * 3 + 2] = _t[2]; }
    this.vecinos(); if (this.wt !== w) { this.wt = w; const W = this.cw = new Float32Array(M * 2); for (let q = 0; q < M; q++) { const a = w[ci[q * 2] / 3], b = w[ci[q * 2 + 1] / 3], t = a + b; W[q * 2] = t ? a / t * cs[q] : 0; W[q * 2 + 1] = t ? b / t * cs[q] : 0; } } const cw = this.cw;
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
const TB = 1024, celda = (a, b, c) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & (TB - 1);
const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _A0 = new THREE.Vector3(), _B0 = new THREE.Vector3(), _t = [0, 0, 0];
