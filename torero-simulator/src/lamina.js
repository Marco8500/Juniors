// Lámina de cada toro. El Real Decreto 60/2001 describe el prototipo racial de cada encaste (alzada, cuello,
// morrillo, papada, cabeza, hueso y encornadura); aquí ese tipo deforma la malla, el esqueleto y las astas.
// Sin gráficos: la simulación usa las mismas medidas para saber dónde llegan el hocico y los pitones.
const { min, max, abs, sin, cos, hypot, PI } = Math;
const cl = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, S = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const pica = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

// alz alzada · lar largo · cue cuello largo · gro cuello grueso · mor morrillo · pap papada · anc caja · vie vientre · gru grupa
// cab cabeza larga · sie ancho de sienes · hoc hocico (- de rata, + chato) · hue hueso · ens ensillado · por porte de la cabeza · cl/cg largo y grosor de asta
const BASE = { alz: 0, lar: 0, cue: 0.35, gro: 0.5, mor: 0.5, pap: -0.1, anc: 0.1, vie: 0, gru: 0, cab: 0, sie: 0, hoc: 0, hue: 0, ens: 0, por: 0, cl: 0, cg: 0, asta: 0 };
export const LAMINAS = {
  victoriano: { alz: 0.15, lar: 0.15, cue: 0.35, gro: 0.7, mor: 0.62, anc: 0.5, gru: 0.2, hue: 0.1, cl: 0.2 },
  cuvillo: { alz: -0.6, lar: -0.35, cue: 0.45, gro: 0.35, mor: 0.42, anc: -0.05, gru: 0.15, hue: -0.7, sie: -0.2, por: 0.05, cl: -0.35, cg: -0.5 },
  garcigrande: { alz: -0.25, lar: -0.1, cue: 0.1, gro: 0.75, mor: 0.66, anc: 0.55, gru: 0.35, hoc: 0.3, cl: -0.1, cg: 0.1 },
  jandilla: { alz: 0.05, lar: 0.35, cue: 0.7, gro: 0.35, mor: 0.36, anc: 0, gru: 0, hue: -0.45, por: 0.04, cl: 0.1, cg: -0.35 },
  miura: { alz: 1.6, lar: 1.2, cue: 1.15, gro: 0.15, mor: 0.14, pap: -0.5, anc: -0.55, vie: -1, gru: -0.45, cab: 1, sie: -0.3, hue: 0.45, por: -0.06, cl: 0.75, cg: 0.6 },
  victorino: { alz: 0.25, lar: 0.35, cue: 0.95, gro: 0.12, mor: 0.08, pap: -1, anc: -0.2, vie: -0.55, gru: -0.1, cab: 0.65, sie: -0.9, hoc: -1, hue: -0.3, cl: 0.25, cg: -0.15, asta: 1 },
  laquinta: { alz: -0.6, lar: -0.5, cue: 0.4, gro: 0.2, mor: 0.2, pap: -0.9, anc: -0.15, vie: -0.3, gru: 0.35, cab: -0.2, sie: 0.25, hoc: 0.25, hue: -0.8, cl: -0.6, cg: -0.4, asta: 1 },
  fuenteymbro: { alz: 0.4, lar: 0.4, cue: 0.4, gro: 0.65, mor: 0.56, anc: 0.35, gru: 0.35, hue: 0.15, cl: 0.35, cg: 0.1 },
  alcurrucen: { alz: -0.35, lar: 0.1, cue: 0.75, gro: 0.4, mor: 0.46, anc: 0.05, gru: 0.3, hue: -0.35, ens: 0.9, cl: 0.5, cg: -0.55 },
  jpdomecq: { alz: -0.45, lar: 0.05, cue: 0.65, gro: 0.45, mor: 0.5, pap: 0.1, anc: 0.1, gru: -0.5, hue: -0.6, ens: 0.35, por: 0.07, cl: -0.15, cg: -0.3 },
  sdomecq: { alz: -0.05, lar: 0.2, cue: 0.5, gro: 0.5, mor: 0.46, anc: 0.25, gru: 0.1, hue: -0.2, cl: 0.1, cg: -0.2 },
  elpilar: { alz: 1.05, lar: 1, cue: 0.55, gro: 0.55, mor: 0.34, pap: 0.35, anc: 0.45, vie: 0.35, gru: 0.35, cab: 0.4, hoc: 0.2, hue: 0.5, cl: 0.45, cg: 0.35 },
};
// Dirección del asta (afuera, arriba, adelante) en la cepa, al tercio, a los dos tercios y en el pitón
const ASTAS = {
  astifino: [[1, 0, 0.08], [0.8, 0.12, 0.62], [0.08, 0.5, 0.88], [-0.42, 0.84, 0.4]],
  cornidelantero: [[1, -0.08, 0.3], [0.42, 0, 0.92], [-0.06, 0.2, 1], [-0.22, 0.38, 0.92]],
  abierto: [[1, 0.02, 0], [0.92, 0.14, 0.4], [0.5, 0.46, 0.74], [0.04, 0.84, 0.54]],
  playero: [[1, -0.1, 0], [1, -0.06, 0.2], [0.86, 0.12, 0.5], [0.5, 0.36, 0.78]],
  veleto: [[1, 0.2, 0.05], [0.7, 0.66, 0.42], [0.2, 0.95, 0.34], [-0.02, 1, 0.12]],
  cornivuelto: [[1, 0.2, 0.12], [0.62, 0.74, 0.42], [0.2, 1, 0.02], [0.06, 0.82, -0.56]],
  cornipaso: [[1, 0.18, 0.1], [0.48, 0.82, 0.38], [0.42, 0.9, 0], [0.82, 0.36, -0.5]],
  gacho: [[1, -0.3, 0.12], [0.74, -0.3, 0.6], [0.1, 0.08, 1], [-0.3, 0.52, 0.8]],
  brocho: [[1, -0.12, 0.22], [0.52, -0.08, 0.86], [-0.34, 0.06, 0.94], [-0.8, 0.04, 0.56]],
  acapachado: [[1, -0.36, 0.16], [0.78, -0.2, 0.62], [0.04, 0.36, 0.94], [-0.5, 0.74, 0.42]],
  corniapretado: [[0.94, 0.16, 0.2], [0.44, 0.52, 0.74], [-0.12, 0.74, 0.66], [-0.32, 0.9, 0.3]],
};
export const NOMBRE_ASTAS = { astifino: 'En gancho, astifino', abierto: 'Corniabierto', gacho: 'Gacho', acapachado: 'Acapachado', veleto: 'Veleto', brocho: 'Brocho' };
export const nombreAsta = (e) => NOMBRE_ASTAS[e] || e[0].toUpperCase() + e.slice(1);

// Perfil de la malla base (altura del lomo y de la papada cada 5 cm, de z=-0,8 a 1,3)
const LOMO = [0.93, 0.97, 1.027, 1.066, 1.093, 1.111, 1.127, 1.139, 1.145, 1.152, 1.152, 1.153, 1.155, 1.158, 1.161, 1.166, 1.173, 1.181, 1.193, 1.205, 1.223, 1.253, 1.28, 1.312, 1.342, 1.367, 1.388, 1.403, 1.41, 1.412, 1.413, 1.418, 1.431, 1.449, 1.46, 1.458, 1.453];
// El mismo lomo sin morrillo: de la cruz a la nuca casi en línea recta
const RASO = [0.93, 0.97, 1.027, 1.066, 1.093, 1.111, 1.127, 1.139, 1.145, 1.152, 1.152, 1.153, 1.155, 1.158, 1.161, 1.165, 1.17, 1.176, 1.184, 1.193, 1.202, 1.212, 1.222, 1.232, 1.242, 1.252, 1.262, 1.273, 1.285, 1.299, 1.316, 1.338, 1.37, 1.412, 1.446, 1.456, 1.453];
const GARGANTA = [0.42, 0.42, 0.42, 0.43, 0.48, 0.53, 0.585, 0.674, 0.8, 0.89, 0.927, 0.964, 0.99, 1.012]; // desde z=0,40
const tab = (T, z0) => (z) => { const f = cl((z - z0) / 0.05, 0, T.length - 1.0001), i = f | 0, t = f - i, a = T[max(0, i - 1)], b = T[i], c = T[min(T.length - 1, i + 1)], d = T[min(T.length - 1, i + 2)]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
const lomo = tab(LOMO, -0.8), raso = tab(RASO, -0.8), garganta = tab(GARGANTA, 0.4);

export function lamina(t) {
  const g = { ...BASE, ...LAMINAS[t.ganaderia] }, h = pica(`${t.nombre}·${t.numero || 0}`); let s = h || 1; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }, j = (a) => (r() + r() - 1) * a; r(); r();
  const mu = (t.musculatura - 78) / 22, joven = t.edad <= 2 ? 1 : t.edad === 3 ? 0.55 : 0, w = cl((t.peso - 420) / 220), L = {}; // el utrero y el eral aún no han echado morrillo ni culata
  for (const k in BASE) L[k] = g[k]; for (const [k, a] of [['alz', 0.3], ['lar', 0.35], ['cue', 0.3], ['gro', 0.25], ['pap', 0.35], ['anc', 0.25], ['vie', 0.3], ['gru', 0.25], ['cab', 0.25], ['sie', 0.25], ['hoc', 0.25], ['hue', 0.25], ['cl', 0.35], ['cg', 0.25]]) L[k] += j(a);
  L.por += j(0.05); L.mor = cl(g.mor + j(0.16) + mu * 0.1 - joven * 0.32, 0, 0.85); L.gro = cl(L.gro + mu * 0.12 - joven * 0.35, 0, 1); L.anc += (w - 0.55) * 0.9 - joven * 0.45; L.vie += (w - 0.55) * 0.5 - joven * 0.3; L.gru += mu * 0.3 - joven * 0.4; L.cl -= joven * 0.55 - (t.trapio - 82) / 60; L.cg -= joven * 0.4; L.biz = abs(j(1)) > 0.62 ? j(0.13) : j(0.03);
  const alza = 0.055 * L.alz, tira = 0.065 * L.lar, cu = max(0, 0.045 + 0.075 * L.cue), m = L.mor, pap = 0.035 - 0.075 * L.pap, ancho = 0.095 * L.anc, vie = 0.055 * L.vie, gru = 0.08 * L.gru, cab = 0.1 * L.cab, sie = 0.1 * L.sie, hoc = 0.17 * L.hoc, hue = 0.14 * L.hue, ens = 0.03 * L.ens, fino = 0.24 * (1 - L.gro);
  // Lleva un punto de la malla base al sitio que le corresponde en este toro
  const W = (x, y, z, o) => {
    let X = x, Y = y, Z = z; const caja = S(-0.36, -0.22, z) * (1 - S(0.2, 0.34, z));
    Y += alza * lerp(cl((y - 0.09) / 0.5) ** 1.15, 1, caja * S(0.3, 0.42, y)); // las patas crecen; el tronco solo sube
    Z -= tira * cl((0.24 - z) / 0.62);
    if (y > 0.65 && z > -0.1 && z < 0.96) { const T = lomo(z), R = raso(z), b = (z - 0.53) / 0.34, H = abs(b) < 1 ? 0.125 * (1 - b * b) ** 1.4 : 0; Y += (R + m * H - T) * S(T - 0.44, T - 0.01, y); }
    const cuello = S(0.3, 0.56, z) * (1 - S(0.84, 0.97, z)), alto = S(1.05, 1.36, y); if (cuello > 0) X *= 1 - cuello * (fino + (1 - m) * 0.2 * alto);
    if (z > 0.42 && z < 0.98) { const B = garganta(z), k = S(0.46, 0.66, z) * (1 - S(0.8, 0.95, z)); Y += pap * k * (1 - S(B, B + 0.42, y)); }
    { const t = cl(((y - 1) * 0.3 + (z - 0.46) * 0.95) / 0.43), k = t * t * (3 - 2 * t) * 0.6 + t * 0.4; Z += cu * 0.97 * k; Y += cu * 0.18 * k; }
    const bl = S(0.42, 0.6, y) * (1 - S(0.98, 1.18, y)) * S(-0.78, -0.4, z) * (1 - S(0.32, 0.64, z)); X *= 1 + ancho * bl; Y -= vie * (1 - S(0.42, 0.78, y)) * S(-0.42, -0.2, z) * (1 - S(-0.05, 0.3, z)) * S(0.36, 0.44, y);
    if (z < -0.15) X *= 1 + gru * S(0.2, 0.42, -z) * S(0.46, 0.62, y); if (ens && y > 0.75) Y -= ens * S(-0.55, -0.2, z) * (1 - S(-0.05, 0.28, z)) * S(0.78, 1.1, y);
    if (hue && y < 0.58 && caja < 1) { const f = hue * (1 - S(0.4, 0.58, y)) * (1 - caja) * S(0.05, 0.13, abs(x)), az = z > 0 ? (y > 0.3 ? lerp(0.41, 0.375, cl((y - 0.3) / 0.27)) : 0.405) : y > 0.4 ? lerp(-0.63, -0.36, cl((y - 0.4) / 0.2)) : -0.615; X += (abs(x) - 0.2) * f * (x > 0 ? 1 : -1); Z += (z - az) * f; }
    if (z > 0.86) { const k = S(0.88, 1, z), u = max(0, (1.36 - y) * 0.64 + (z - 0.98) * 0.77), p = (y - 1.36) * 0.77 + (z - 0.98) * 0.64, e = cab * u * k, q = hoc * S(0.12, 0.33, u) * k; Y += -0.64 * e + 0.77 * p * q * 0.7; Z += 0.77 * e + 0.64 * p * q * 0.7; X *= (1 + sie * k * (1 - S(0.1, 0.28, u))) * (1 + q); }
    o[0] = X; o[1] = Y; o[2] = Z; return o;
  };
  // Eje de cada asta desde dentro de la cepa hasta el pitón: [x, y, z, radio, u] del lado izquierdo (+X) y del derecho
  const D = ASTAS[t.encornadura] || ASTAS.astifino, cepa = W(0.125, 1.388, 0.938, []), largo = 0.52 * (1 + 0.21 * L.cl) * ({ playero: 0.82, abierto: 0.92, corniapretado: 0.92 }[t.encornadura] || 1), rad = 0.0415 * (1 + 0.16 * L.cg), N = 30, V = ASTAS[t.encornadura] ? D.map((d, i) => d.map((q) => q + j(0.07 * (i ? 1 : 0.4)))) : D;
  const astas = [1, -1].map((sg) => { const p = [cepa[0], cepa[1], cepa[2]], l = largo * (1 + sg * j(0.02)), P = []; for (let i = 0; i <= N; i++) { const u = i / N, f = min(2.9999, u * 3), k = f | 0, e = f - k, a = V[max(0, k - 1)], b = V[k], c = V[k + 1], d = V[min(3, k + 2)], v = [0, 1, 2].map((q) => b[q] + 0.5 * e * (c[q] - a[q] + e * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + e * (3 * (b[q] - c[q]) + d[q] - a[q])))); v[1] += sg * L.biz * u * 1.6; const n = hypot(...v); P.push([p[0] * sg, p[1], p[2], rad * (u < 0.06 ? 1 : 1 - 0.3 * S(0.05, 0.5, u) - 0.62 * S(0.42, 1, u) ** 1.12) * (u > 0.97 ? 0.55 : 1), u]); for (let q = 0; q < 3; q++) p[q] += v[q] / n * l / N; } return P; });
  let ax = 0, az = 0, zx = 1, xz = 0, sx = 0, sz = 0; for (const P of astas) for (const p of P) { if (abs(p[0]) > ax) { ax = abs(p[0]); zx = p[2]; sx = p[1] - cepa[1]; } if (p[2] > az) { az = p[2]; xz = abs(p[0]); sz = p[1] - cepa[1]; } } // el punto más ancho y el más adelantado, con lo que levantan sobre la cepa
  const nz = W(0, 1.14, 1.27, [])[2] - 1.27; return { L, W, astas, dim: { n: nz, cu, ax, zx, sx, az, xz, sz, an: 1 + ancho * 0.8, la: tira }, tono: g.asta };
}
// Para la simulación: solo las medidas en planta
export const medidas = (t) => (t && t.nombre ? lamina(t).dim : null);

// Cómo lo describiría un aficionado en el sorteo
export const hechuras = (t) => describe(lamina(t).L), hechurasDe = (id) => describe({ ...BASE, ...LAMINAS[id] });
function describe(L) {
  const o = [], di = (v, a, b, c = 0.45, d = -0.45) => { if (v > c) o.push(a); else if (v < d) o.push(b); }; di(L.alz, L.alz > 1.1 ? 'muy alto y zancudo' : 'alto de agujas', 'bajo, cerca de tierra'); di(L.lar, 'largo', 'corto de tronco'); di(L.anc, 'ancho y hondo', L.vie < -0.6 ? 'agalgado' : 'estrecho de caja', 0.4, -0.35); if (L.ens > 0.7) o.push('ensillado'); di(L.hue, 'de mucho hueso', 'fino de cabos', 0.5, -0.5);
  const c = L.cue > 0.75 ? 'cuello largo' : L.cue < 0.15 ? 'cuello corto' : 'cuello medio', m = L.mor > 0.6 ? 'mucho morrillo' : L.mor > 0.4 ? 'buen morrillo' : L.mor > 0.22 ? 'morrillo justo' : 'casi sin morrillo'; return `${o.length ? o.slice(0, 3).join(', ') : 'proporcionado'}; ${c}, ${m}`;
}
