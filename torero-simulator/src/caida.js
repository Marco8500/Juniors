// El toro en tierra: se echa sobre las patas dobladas y, atronado, cae de costado con las patas tiesas.
// Ningún hueso baja de la arena: cada tramo se mide con puntos de la propia malla y se levanta lo que falte.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './rig.js';
const V3 = THREE.Vector3, { sin, cos, atan2, asin, hypot, PI } = Math;
const _p = new V3(), _q = new V3(), _m = new V3(), _ax = new V3(), _t = new THREE.Quaternion(), _u = new THREE.Quaternion(), ARRIBA = new V3(0, 1, 0);
// Ángulo de cada tramo de la pata respecto a la vertical (positivo hacia atrás): brazo, antebrazo, caña y pezuña
const ECHADO = { F: [0.95, -1.05, 1.62, 1.9], H: [-0.95, 1.1, -1.5, -1.5] }, COSTADO = { F: [0.12, -0.22, 0.1, -0.35], H: [-0.12, 0.62, 0.02, -0.4] };
const HUNDE = 0.012; // lo que cede la arena bajo el peso
export const CADENAS = { FL: ['shoulderL', 'forearmL', 'cannonFL', 'hoofFL'], FR: ['shoulderR', 'forearmR', 'cannonFR', 'hoofFR'], HL: ['thighL', 'shinL', 'cannonHL', 'hoofHL'], HR: ['thighR', 'shinR', 'cannonHR', 'hoofHR'] };

export class Suelo {
  constructor(rig, geo) {
    this.r = rig; this.geo = geo; const L = rig.list, P = geo.attributes.position, N = geo.attributes.normal, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, por = L.map(() => []);
    for (let i = 0; i < P.count; i++) { let b = 0, m = -1; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > m) { m = w; b = J.getComponent(i, k); } } por[b].push(i); }
    const dirs = []; for (let i = 0; i < 72; i++) { const y = 1 - (i + 0.5) / 36, a = i * 2.39996, s = Math.sqrt(1 - y * y); dirs.push([cos(a) * s, y, sin(a) * s]); } // los puntos más salientes de cada tramo en 72 direcciones
    this.base = por.map((ids) => { const S = new Set(); if (ids.length) for (const d of dirs) { let b = -1, m = -1e9; for (const i of ids) { const v = P.getX(i) * d[0] + P.getY(i) * d[1] + P.getZ(i) * d[2]; if (v > m) { m = v; b = i; } } S.add(b); } return [...S].map((i) => ({ p: new V3(P.getX(i), P.getY(i), P.getZ(i)), n: new V3(N.getX(i), N.getY(i), N.getZ(i)).normalize(), j: [0, 1, 2, 3].map((k) => J.getComponent(i, k)), w: [0, 1, 2, 3].map((k) => W.getComponent(i, k)), v: new V3() })); });
    for (const l of this.base) for (const q of l) { const s = q.w.reduce((a, b) => a + b, 0) || 1; q.w = q.w.map((x) => x / s); q.o = q.p.clone(); } this.pt = {}; L.forEach((e, i) => { this.pt[e.name] = this.base[i]; }); this.asta = [];
  }
  // La lámina de cada toro engorda la malla en el sombreador: los puntos llevan el mismo abultado
  ajusta(u, astas) {
    const S = smooth; for (const l of this.base) for (const q of l) { const { x, y, z } = q.o, hb = S(1.05, 1.36, y) * S(0.12, 0.45, z) * (1 - S(0.72, 0.95, z)), bl = S(0.42, 0.6, y) * (1 - S(0.95, 1.15, y)) * S(-0.75, -0.4, z) * (1 - S(0.3, 0.6, z)), f = u.fat.value, g = f * bl + u.hump.value * hb + f * 0.35 * S(0.5, 0.75, y) * (1 - S(0.75, 0.95, z)); q.p.set(x * (1 + u.ancho.value * bl), y, z + u.largo.value * Math.min(0, z - 0.3)).addScaledVector(q.n, g); }
    const P = astas.attributes.position, n = this.r.list.indexOf(this.r.b.head); this.asta = []; for (let i = 0; i < P.count; i += 41) this.asta.push({ p: new V3().fromBufferAttribute(P, i), j: [n, n, n, n], w: [1, 0, 0, 0], v: new V3() });
  }
  // Altura de la piel, ya engordada, sobre un punto del lomo (postura de reposo)
  cima(u, x0, z0) { // se corta el triángulo que hay justo en esa vertical
    const G = this.geo, I = G.index, P = G.attributes.position, N = G.attributes.normal, S = smooth, f = u.fat.value, c = [0, 1, 2].map(() => new V3()); let m = 0;
    for (let i = 0; i < I.count; i += 3) { let fuera = false; for (let k = 0; k < 3 && !fuera; k++) { const n = I.getX(i + k), q = c[k].fromBufferAttribute(P, n); if (q.y < 0.9 || Math.abs(q.z - z0) > 0.2 || Math.abs(q.x - x0) > 0.2) { fuera = true; break; } const hb = S(1.05, 1.36, q.y) * S(0.12, 0.45, q.z) * (1 - S(0.72, 0.95, q.z)), g = u.hump.value * hb + f * 0.35 * S(0.5, 0.75, q.y) * (1 - S(0.75, 0.95, q.z)); q.x += N.getX(n) * g; q.y += N.getY(n) * g; q.z += N.getZ(n) * g; } if (fuera) continue;
      const [a, b, d] = c, D = (b.z - d.z) * (a.x - d.x) + (d.x - b.x) * (a.z - d.z); if (Math.abs(D) < 1e-12) continue; const l = ((b.z - d.z) * (x0 - d.x) + (d.x - b.x) * (z0 - d.z)) / D, e = ((d.z - a.z) * (x0 - d.x) + (a.x - d.x) * (z0 - d.z)) / D; if (l < 0 || e < 0 || l + e > 1) continue; m = Math.max(m, l * a.y + e * b.y + (1 - l - e) * d.y); } return m;
  }
  punto(q) { const L = this.r.list; q.v.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = q.w[k]; if (w < 0.02) continue; const e = L[q.j[k]]; q.v.addScaledVector(_p.copy(q.p).sub(e.rest).applyQuaternion(e.mq).add(e.mp), w); } return q.v; }
  // Altura del punto más bajo de estos tramos si cada uno fuera rígido (el tronco casi lo es)
  tronco(nombres) { let m = 1e9; for (const n of nombres) { const e = this.r.b[n]; for (const q of this.pt[n]) m = Math.min(m, _p.copy(q.p).sub(e.rest).applyQuaternion(e.mq).y + e.mp.y); } return m; }
  // Gira el hueso lo justo para que sus puntos no bajen del suelo
  levanta(e, grupos, y0 = 0, tope = 1.2) {
    for (let it = 0; it < 3; it++) {
      let ang = 0, bx = 0, bz = 1; for (const g of grupos) for (const q of g) { const v = this.punto(q); if (v.y >= y0) continue; const dx = v.x - e.mp.x, dz = v.z - e.mp.z, dy = v.y - e.mp.y, l = hypot(dx, dy, dz); if (l < 0.04) continue; const a = asin(clamp((y0 - e.mp.y) / l, -1, 1)) - asin(clamp(dy / l, -1, 1)); if (a > ang) { ang = a; bx = dx; bz = dz; } }
      if (ang < 0.004) return; const h = hypot(bx, bz); if (h < 1e-3) return; _ax.set(-bz / h, 0, bx / h); e.mq.premultiply(_t.setFromAxisAngle(_ax, Math.min(ang, tope))); e.q.copy(_u.copy(e.parent.mq).invert()).multiply(e.mq); this.baja(e);
    }
  }
  baja(e) { const L = this.r.list; for (let i = L.indexOf(e) + 1; i < L.length; i++) { let p = L[i].parent; while (p && p !== e) p = p.parent; if (p) this.r.up(L[i]); } }
}
const abs0 = {}; // ángulo de reposo de cada tramo
const reposo = (r, C, k) => abs0[k] ||= C.map((n, i) => { const e = r.b[n].rest, f = i < 3 ? r.b[C[i + 1]].rest : { y: e.y - 0.105, z: e.z + 0.08 }; return atan2(-(f.z - e.z), -(f.y - e.y)); });

export const Caida = {
  // Altura del cuerpo: de las patas a quedar posado en la arena
  posa(D, V) {
    const r = this.rig, b = r.b, S = this.suelo; if (D <= 0) return; const m = S.tronco(['root', 'spine', 'chest']), y = lerp(0, -m - HUNDE, D); r.rootOff.y += y; for (const n of ['root', 'spine', 'chest']) r.up(b[n]);
  },
  // Dobla una pata hacia la postura en tierra
  dobla(k, D, V, t, tiembla) {
    const r = this.rig, C = CADENAS[k], F = k[0], l = k[1] === 'L' ? 1 : -1, R0 = reposo(r, C, k), A = ECHADO[F], B = COSTADO[F], w = smooth(0.2, 0.95, D), abajo = l < 0; let prev = 0;
    for (let i = 0; i < 4; i++) {
      const e = r.b[C[i]], v = smooth(0.1 * i, 0.55 + 0.15 * i, V), a = lerp(A[i] + (l > 0 ? 0.07 : -0.05) * (i < 2 ? 1 : -1), B[i] + (l > 0 ? 0.16 : -0.06) * (F === 'F' ? -1 : 1), v) + (i ? tiembla * sin(t * 33 + i * 2 + l + (F === 'F' ? 0 : 1.7)) * 0.07 : 0), x = a - R0[i], loc = x - prev; prev = x;
      const abre = i ? 0 : lerp(F === 'F' ? 0.1 : 0.34, abajo ? -0.04 : -0.3, V) * l + (abajo ? 0.75 * sin(PI * V) : 0); // echado abre los muslos; de costado, la pata de arriba se vence
      e.q.slerp(_u.setFromEuler(_e.set(loc, 0, abre, 'YXZ')), w); r.up(e);
    }
  },
  apoyaPatas() {
    const S = this.suelo, b = this.rig.b; for (const k in CADENAS) { const C = CADENAS[k], P = C.map((n) => S.pt[n]); S.levanta(b[C[0]], [P[0]]); S.levanta(b[C[0]], P, 0, 0.5); S.levanta(b[C[1]], P.slice(1)); S.levanta(b[C[2]], P.slice(2)); S.levanta(b[C[3]], [P[3]]); }
  },
  // Con todos los huesos en su sitio: el peso baja hasta tocar y lo que sobresale por debajo se recoge
  asienta(D) {
    const S = this.suelo, L = this.rig.list, T = ['root', 'spine', 'chest']; for (let it = 0; it < 2; it++) {
      this.apoyaPatas(); let c = 1e9, m = 1e9; for (const n of T) for (const q of S.pt[n]) c = Math.min(c, S.punto(q).y); for (const k in CADENAS) for (const n of CADENAS[k]) for (const q of S.pt[n]) m = Math.min(m, S.punto(q).y);
      const dy = D > 0.97 ? -c - HUNDE : -Math.min(c + HUNDE, m); if (Math.abs(dy) > 5e-4) { for (const e of L) e.mp.y += dy; this.rig.rootOff.y += dy; }
    }
    this.apoyaPatas(); this.reposa();
  },
  // Cuello, cabeza, astas, orejas y rabo descansan en la arena
  reposa() {
    const S = this.suelo, b = this.rig.b, P = S.pt; S.levanta(b.neck, [P.neck, P.neck2, P.head, S.asta]); S.levanta(b.neck2, [P.neck2, P.head, S.asta]); S.levanta(b.head, [P.head, S.asta]); for (const e of ['earL', 'earR']) S.levanta(b[e], [P[e]]);
    for (const n of ['tail1', 'tail2', 'tail3', 'tail4']) S.levanta(b[n], [P[n]], 0.004);
  },
  // Los palos se vencen hacia donde quepan: ni bajo el toro ni bajo la arena
  palosTierra(D, V) {
    const e = this.rig.b.chest; for (let i = 0; i < 6; i++) { const s = this.sticks[i]; if (!s.visible) break; const k = i % 2 ? 1 : -1, d = _m.copy(ARRIBA).applyQuaternion(s.quaternion); if (k < 0) d.lerp(_q.set(-0.3, 0.8, 0.12 + 0.12 * (i >> 1)), V).normalize(); d.applyQuaternion(e.mq); const y = _p.copy(s.position).sub(e.rest).applyQuaternion(e.mq).y + e.mp.y, m = (0.035 - y) / 0.7; if (d.y < m) { const h = hypot(d.x, d.z) || 1, q = Math.sqrt(Math.max(0, 1 - m * m)); d.set(d.x / h * q, m, d.z / h * q); } d.applyQuaternion(_u.copy(e.mq).invert()); s.quaternion.setFromUnitVectors(ARRIBA, d.normalize()); }
  },
};
const _e = new THREE.Euler();
