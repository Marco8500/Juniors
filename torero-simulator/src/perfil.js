// Volumen real de un cuerpo para que la tela lo rodee: cada segmento (muslo, gemelo, cuello, pata…) lleva una tabla con la distancia
// de su eje a la piel en cada dirección, medida sobre la propia malla. Donde un cilindro se queda corto, la tabla no.
import * as THREE from 'three';
const NA = 24, NF = 9, NE = 3, NR = NF + 2 * NE, HPI = Math.PI / 2, KA = NA / (Math.PI * 2);
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _r = new THREE.Vector3();

// marco del segmento: eje u y dos perpendiculares; ref es cualquier dirección pegada al hueso
function marco(q, rx, ry, rz) {
  let ux = q.b.x - q.a.x, uy = q.b.y - q.a.y, uz = q.b.z - q.a.z; const L = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1e-6; ux /= L; uy /= L; uz /= L; const d = rx * ux + ry * uy + rz * uz; rx -= ux * d; ry -= uy * d; rz -= uz * d; const l = 1 / (Math.sqrt(rx * rx + ry * ry + rz * rz) || 1e-6); rx *= l; ry *= l; rz *= l;
  q.L = L; q.ux = ux; q.uy = uy; q.uz = uz; q.fx = rx; q.fy = ry; q.fz = rz; q.gx = uy * rz - uz * ry; q.gy = uz * rx - ux * rz; q.gz = ux * ry - uy * rx;
}
// casilla de la tabla para un punto: h a lo largo del eje, (dx,dy,dz) desde el punto más cercano del segmento
let R = 0, A = 0;
function casilla(q, h, dx, dy, dz) {
  const x = dx * q.fx + dy * q.fy + dz * q.fz, y = dx * q.gx + dy * q.gy + dz * q.gz; A = Math.atan2(y, x) * KA; if (A < 0) A += NA;
  if (h < 0) R = NE * (1 - Math.atan2(-h, Math.sqrt(x * x + y * y)) / HPI); else if (h > q.L) R = NE + NF - 1 + NE * Math.atan2(h - q.L, Math.sqrt(x * x + y * y)) / HPI; else R = NE + (h / q.L) * (NF - 1);
}
function lee(t) { const r = Math.min(NR - 2, R | 0), a = Math.min(NA - 1, A | 0), fr = R - r, fa = A - a, k = r * NA, b = a === NA - 1 ? 0 : a + 1; return (t[k + a] * (1 - fa) + t[k + b] * fa) * (1 - fr) + (t[k + NA + a] * (1 - fa) + t[k + NA + b] * fa) * fr; }
// Distancia del eje a la piel (más el aire q.m) en la dirección del punto
export function radio(q, h, dx, dy, dz) { casilla(q, h, dx, dy, dz); return lee(q.t) * q.S + q.m; }

// Cuánto se hunde una bola (centro p, radio r) en un volumen; si se hunde deja en out la salida
export function hunde(q, x, y, z, r, out) {
  const ex = q.b.x - q.a.x, ey = q.b.y - q.a.y, ez = q.b.z - q.a.z, h = ((x - q.a.x) * ex + (y - q.a.y) * ey + (z - q.a.z) * ez) / (q.L * q.L), s = h < 0 ? 0 : h > 1 ? 1 : h, dx = x - q.a.x - ex * s, dy = y - q.a.y - ey * s, dz = z - q.a.z - ez * s, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= q.mx + r || d < 1e-5) return 0;
  const f = radio(q, h * q.L, dx, dy, dz) - q.m + r - d; if (f > 0) out.set(dx / d, dy / d, dz / d); return f;
}
// segs: [{ a, b, ref, ix:Set de huesos, n }] en postura de reposo. mallas: [{ g, w: [[k, peso]…], n }] con las formas aplicadas; un segmento con n solo mide la malla de ese nombre
export function mide(segs, mallas) {
  return segs.map((s) => {
    const q = { a: s.a, b: s.b }, t = new Float32Array(NR * NA), P = []; marco(q, s.ref.x, s.ref.y, s.ref.z);
    for (const { g, w = [], n } of mallas) { if (n !== s.n) continue;
      const p = g.attributes.position, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight, M = w.filter((x) => x[1]).map(([k, f]) => [g.morphAttributes.position[k], f]);
      for (let i = 0; i < p.count; i++) { let e = 0; for (let k = 0; k < 4; k++) if (s.ix.has(I[i * 4 + k])) e += W.getComponent(i, k); if (e < 0.25) continue; let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [m, f] of M) { x += m.getX(i) * f; y += m.getY(i) * f; z += m.getZ(i) * f; }
        const h = (x - q.a.x) * q.ux + (y - q.a.y) * q.uy + (z - q.a.z) * q.uz, c = Math.min(q.L, Math.max(0, h)), dx = x - q.a.x - q.ux * c, dy = y - q.a.y - q.uy * c, dz = z - q.a.z - q.uz * c, d = Math.sqrt(dx * dx + dy * dy + dz * dz); casilla(q, h, dx, dy, dz); P.push(R, A, d); }
    }
    const cerca = () => Math.round(R) * NA + (Math.round(A) % NA); for (let i = 0; i < P.length; i += 3) { R = P[i]; A = P[i + 1]; const k = cerca(); if (P[i + 2] > t[k]) t[k] = P[i + 2]; }
    for (let v = 0; v < 40; v++) { const o = t.slice(); let falta = 0; for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) { if (o[r * NA + a]) continue; let n = 0, m = 0; for (const [x, y] of [[0, 1], [0, NA - 1], [1, 0], [-1, 0]]) { const u = r + x; if (u < 0 || u >= NR) continue; const e = o[u * NA + (a + y) % NA]; if (e) { m += e; n++; } } if (n) t[r * NA + a] = m / n; else falta++; } if (!falta) break; } // huecos sin vértices: lo que digan los vecinos
    for (let v = 0; v < 3; v++) { const s2 = new Float32Array(t.length); for (let i = 0; i < P.length; i += 3) { R = P[i]; A = P[i + 1]; const e = P[i + 2] - lee(t), k = cerca(); if (e > s2[k]) s2[k] = e; } for (let k = 0; k < t.length; k++) t[k] += s2[k]; } // la tabla interpolada nunca queda por dentro de la piel
    if (s.bajo) for (let a = 0; a < NA; a++) { const f = Math.min(1, Math.max(0, -0.1 - Math.cos(a / KA)) / 0.4) * s.bajo; for (let r = 0; r < NR; r++) t[r * NA + a] += f; }
    let mx = 0; for (const x of t) if (x > mx) mx = x; const me = (r) => { let e = 0; for (let a = 0; a < NA; a++) e += t[r * NA + a]; return e / NA; }; return { t, mx, r: me(NE + 1), r2: me(NE + NF - 2) };
  });
}
// Segmentos de un esqueleto. defs: [hueso de a, punto a, hueso de b, punto b, [huesos cuya piel mide], aire, malla propia, holgura por debajo (pliegues que se estiran al galopar)]
export class Cuerpo {
  constructor(rig, defs) { this.rig = rig; const L = rig.list, n = (h) => L.findIndex((e) => e.name === h); this.d = defs.map(([ha, a, hb, b, hs, m, de, bajo = 0]) => ({ n: de, bajo, ha: rig.b[ha], hb: rig.b[hb], a0: a, b0: b, ix: new Set(hs.map(n)), m })); this.q = defs.map(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0, r2: 0, t: null, S: 1, m: 0 })); }
  // W: forma del cuerpo (cada toro tiene la suya)
  ajusta(mallas, W = (p, q) => q.copy(p)) { for (const s of this.d) { W(s.a0, s.a = s.a || new THREE.Vector3()); W(s.b0, s.b = s.b || new THREE.Vector3()); const z = Math.abs(s.b.z - s.a.z) > 0.8 * s.a.distanceTo(s.b); s.ref = new THREE.Vector3(0, z ? 1 : 0, z ? 0 : 1); } this.tab = mide(this.d, mallas); return this; }
  // Lleva los segmentos a donde están ahora los huesos. Hace falta la matriz de mundo al día
  pon(S, fuera = 1) {
    for (let i = 0; i < this.d.length; i++) { const s = this.d[i], q = this.q[i], T = this.tab[i], M = s.ha.bone.matrixWorld; q.a.copy(s.a).sub(s.ha.rest).applyMatrix4(M); q.b.copy(s.b).sub(s.hb.rest).applyMatrix4(s.hb.bone.matrixWorld); _r.copy(s.ref).transformDirection(M); marco(q, _r.x, _r.y, _r.z); q.t = T.t; q.S = S; q.m = s.m * fuera; q.mx = T.mx * S + q.m; q.r = T.r * S + q.m; q.r2 = T.r2 * S + q.m; }
    return this.q;
  }
}
