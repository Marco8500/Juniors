// Escultor procedural: define cada modelo como campo de distancias (SDF) con uniones suaves,
// lo poligoniza con "surface nets", ajusta los vértices a la superficie y calcula pesos de hueso.
// Los modelos son originales; no reproducen a ninguna persona concreta.
import { writeFileSync } from 'node:fs';
import { BULL, MAN } from '../src/skeletons.js';

const { abs, min, max, hypot, sqrt } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const ell = (p, c, r) => {
  const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
  const k0 = hypot(x / r[0], y / r[1], z / r[2]);
  const k1 = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2);
  return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1;
};
const cone = (p, a, b, r1, r2 = r1) => {
  const ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], pa = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const h = clamp((pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / (ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2));
  return hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - (r1 + (r2 - r1) * h);
};
const box = (p, c, h, r) => {
  const q = [abs(p[0] - c[0]) - h[0] + r, abs(p[1] - c[1]) - h[1] + r, abs(p[2] - c[2]) - h[2] + r];
  return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(...q), 0) - r;
};
const U = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const S = (a, b, k) => { const h = max(k - abs(a + b), 0) / k; return max(a, -b) + h * h * k * 0.25; };
const sym = (p) => [abs(p[0]), p[1], p[2]];

// ---------- TORO ----------
function bullBody(p) {
  const q = sym(p);
  let d = ell(p, [0, 1.0, 0.16], [0.325, 0.4, 0.64]);
  d = U(d, ell(p, [0, 0.98, -0.35], [0.285, 0.33, 0.55]), 0.16);
  d = U(d, ell(p, [0, 1.06, -0.8], [0.275, 0.31, 0.4]), 0.14);
  d = U(d, ell(q, [0.13, 1.17, -0.7], [0.09, 0.12, 0.16]), 0.1); // caderas
  d = U(d, cone(p, [0, 1.33, 0.3], [0, 1.3, -0.95], 0.06, 0.05), 0.12); // espinazo
  d = U(d, ell(q, [0.17, 0.99, 0.52], [0.16, 0.35, 0.24]), 0.1); // espaldas
  d = U(d, ell(q, [0.1, 0.78, 0.68], [0.13, 0.16, 0.16]), 0.1); // pechos
  d = U(d, cone(p, [0, 1.16, 0.66], [0, 1.22, 1.08], 0.29, 0.185), 0.14);
  d = U(d, ell(p, [0, 1.36, 0.64], [0.17, 0.2, 0.4]), 0.12); // morrillo
  d = U(d, ell(p, [0, 0.93, 0.92], [0.05, 0.19, 0.27]), 0.1); // papada
  d = U(d, ell(p, [0, 0.72, -0.45], [0.05, 0.05, 0.12]), 0.06);
  d = U(d, ell(q, [0.035, 0.69, -0.86], [0.04, 0.075, 0.05]), 0.03);
  // cabeza
  let h = cone(p, [0, 1.3, 1.2], [0, 1.03, 1.48], 0.137, 0.084);
  h = U(h, ell(p, [0, 1.36, 1.19], [0.135, 0.075, 0.09]), 0.06); // testuz
  h = U(h, ell(q, [0.075, 1.2, 1.22], [0.055, 0.12, 0.09]), 0.06); // carrillos
  h = U(h, ell(q, [0.1, 1.285, 1.285], [0.032, 0.03, 0.04]), 0.03); // cuenca
  h = U(h, ell(p, [0, 1.0, 1.5], [0.1, 0.076, 0.072]), 0.05); // hocico
  h = S(h, ell(q, [0.05, 1.022, 1.565], [0.016, 0.02, 0.02]), 0.014); // ollares
  h = S(h, ell(p, [0, 0.965, 1.55], [0.09, 0.006, 0.05]), 0.012); // boca
  h = U(h, cone(q, [0.13, 1.31, 1.13], [0.29, 1.27, 1.08], 0.03, 0.012), 0.025); // orejas
  h = U(h, ell(q, [0.215, 1.285, 1.1], [0.075, 0.042, 0.018]), 0.02);
  d = U(d, h, 0.09);
  // manos
  d = U(d, cone(q, [0.18, 0.82, 0.5], [0.17, 0.62, 0.49], 0.13, 0.092), 0.08);
  d = U(d, cone(q, [0.17, 0.64, 0.49], [0.165, 0.43, 0.52], 0.088, 0.058), 0.05);
  d = U(d, ell(q, [0.165, 0.42, 0.525], [0.06, 0.066, 0.06]), 0.03);
  d = U(d, cone(q, [0.165, 0.4, 0.515], [0.165, 0.16, 0.5], 0.046, 0.041), 0.03);
  d = U(d, ell(q, [0.165, 0.14, 0.5], [0.045, 0.045, 0.048]), 0.03);
  d = U(d, cone(q, [0.165, 0.1, 0.515], [0.165, 0.035, 0.535], 0.044, 0.056), 0.02);
  // patas
  d = U(d, ell(q, [0.165, 0.88, -0.78], [0.14, 0.34, 0.285]), 0.08);
  d = U(d, cone(q, [0.17, 0.76, -0.68], [0.165, 0.6, -0.82], 0.15, 0.105), 0.06);
  d = U(d, cone(q, [0.165, 0.62, -0.82], [0.16, 0.49, -0.96], 0.095, 0.058), 0.05);
  d = U(d, ell(q, [0.16, 0.485, -0.985], [0.042, 0.062, 0.05]), 0.03);
  d = U(d, cone(q, [0.16, 0.45, -0.975], [0.16, 0.16, -0.905], 0.05, 0.042), 0.03);
  d = U(d, ell(q, [0.16, 0.14, -0.9], [0.046, 0.045, 0.049]), 0.03);
  d = U(d, cone(q, [0.16, 0.1, -0.885], [0.16, 0.035, -0.865], 0.044, 0.056), 0.02);
  d = max(d, -p[1]);
  d = S(d, box(q, [0.1625, 0.03, 0.58], [0.006, 0.05, 0.05], 0.004), 0.008);
  d = S(d, box(q, [0.16, 0.03, -0.82], [0.006, 0.05, 0.05], 0.004), 0.008);
  // rabo
  let t = cone(p, [0, 1.27, -1.08], [0, 1.03, -1.2], 0.04, 0.026);
  t = U(t, cone(p, [0, 1.03, -1.2], [0, 0.58, -1.21], 0.024, 0.017), 0.02);
  t = U(t, ell(p, [0, 0.42, -1.21], [0.038, 0.17, 0.038]), 0.03);
  return U(d, t, 0.03);
}

// ---------- CABALLO DE PICAR (peto acolchado y manguitos) ----------
function horse(p) {
  const q = sym(p);
  let d = ell(p, [0, 1.2, 0], [0.33, 0.36, 0.85]);
  d = U(d, ell(p, [0, 1.25, -0.6], [0.3, 0.34, 0.38]), 0.15);
  d = U(d, cone(p, [0, 1.3, 0.6], [0, 1.85, 1.1], 0.26, 0.13), 0.14);
  d = U(d, cone(p, [0, 1.92, 1.12], [0, 1.55, 1.52], 0.12, 0.07), 0.07);
  d = U(d, ell(p, [0, 1.72, 1.24], [0.075, 0.12, 0.12]), 0.05);
  d = U(d, cone(q, [0.06, 1.98, 1.08], [0.075, 2.12, 1.1], 0.03, 0.008), 0.03);
  for (const [z, fz] of [[0.5, 0.52], [-0.72, -0.8]]) {
    d = U(d, cone(q, [0.17, 0.95, z], [0.17, 0.5, fz], 0.13, 0.065), 0.08);
    d = U(d, cone(q, [0.17, 0.5, fz], [0.17, 0.12, z], 0.055, 0.045), 0.03);
    d = U(d, cone(q, [0.17, 0.1, z], [0.17, 0.04, z + 0.03], 0.05, 0.065), 0.02);
  }
  d = U(d, cone(p, [0, 1.4, -0.92], [0, 0.6, -1.12], 0.05, 0.075), 0.05);
  return max(d, -p[1]);
}
function peto(p) {
  const q = sym(p);
  const flare = clamp((1.35 - p[1]) / 0.9) * 0.1;
  const w = hypot(max(abs(p[0]) - 0.16, 0) / (0.28 + flare), max(abs(p[2] + 0.05) - 0.6, 0) / (0.42 + flare)) - 1;
  let outer = w * 0.3 + Math.sin(p[2] * 28) * 0.004 + Math.sin(p[1] * 28) * 0.004;
  let d = max(outer, p[1] - 1.48, 0.42 - p[1]);
  const inner = max(w * 0.3 + 0.05, p[1] - 1.6, 0.3 - p[1]);
  d = max(d, -inner);
  d = U(d, box(p, [0, 1.6, -0.05], [0.2, 0.06, 0.28], 0.05), 0.05);
  return U(d, box(p, [0, 1.7, -0.32], [0.19, 0.12, 0.04], 0.035), 0.05);
}

// ---------- TORERO ----------
const arm = (q, r, k = 0.03) => {
  let d = cone(q, [0.18, 1.425, -0.01], [0.345, 1.185, -0.012], 0.052 + r, 0.041 + r);
  d = U(d, cone(q, [0.345, 1.185, -0.012], [0.4, 1.11, -0.008], 0.04 + r, 0.042 + r), k);
  return U(d, cone(q, [0.4, 1.11, -0.008], [0.494, 0.977, 0], 0.042 + r, 0.028 + r), k);
};
const torso = (p, r) => {
  const q = sym(p);
  let d = ell(p, [0, 1.31, -0.012], [0.163 + r, 0.17 + r, 0.108 + r]);
  d = U(d, ell(q, [0.07, 1.345, 0.035], [0.085 + r, 0.07 + r, 0.07 + r]), 0.05);
  d = U(d, ell(q, [0.12, 1.41, -0.015], [0.085 + r, 0.052 + r, 0.066 + r]), 0.06);
  d = U(d, cone(q, [0.03, 1.462, -0.022], [0.15, 1.435, -0.015], 0.03 + r, 0.038 + r), 0.05);
  d = U(d, ell(p, [0, 1.1, 0], [0.13 + r, 0.13 + r, 0.093 + r]), 0.09);
  return U(d, ell(p, [0, 0.96, -0.008], [0.15 + r, 0.1 + r, 0.1 + r]), 0.08);
};
function manBody(p) {
  const q = sym(p);
  let d = torso(p, 0);
  d = U(d, ell(q, [0.068, 0.925, -0.06], [0.078, 0.082, 0.075]), 0.04); // glúteos
  d = U(d, ell(p, [0.01, 0.895, 0.05], [0.035, 0.045, 0.04]), 0.05);
  let l = cone(q, [0.092, 0.9, 0], [0.1, 0.54, 0.008], 0.086, 0.054);
  l = U(l, ell(q, [0.104, 0.74, 0.03], [0.062, 0.17, 0.05]), 0.05);
  l = U(l, ell(q, [0.1, 0.5, 0.018], [0.049, 0.055, 0.047]), 0.03);
  l = U(l, cone(q, [0.1, 0.49, 0.005], [0.1, 0.13, -0.018], 0.046, 0.031), 0.03);
  l = U(l, ell(q, [0.103, 0.36, -0.028], [0.047, 0.105, 0.046]), 0.03); // gemelo
  d = U(d, l, 0.025);
  d = U(d, cone(p, [0, 1.42, -0.018], [0, 1.488, -0.016], 0.06, 0.057), 0.02); // cuello camisa
  // machos (borlas) bajo la rodilla
  d = U(d, ell(q, [0.15, 0.45, 0.012], [0.01, 0.03, 0.01]), 0.008);
  d = U(d, ell(q, [0.147, 0.485, 0.012], [0.012, 0.012, 0.012]), 0.008);
  // zapatillas
  let f = cone(q, [0.1, 0.045, -0.035], [0.103, 0.032, 0.115], 0.037, 0.03);
  f = U(f, ell(q, [0.104, 0.028, 0.09], [0.043, 0.028, 0.075]), 0.03);
  f = U(f, cone(q, [0.1, 0.13, -0.018], [0.1, 0.06, -0.025], 0.031, 0.035), 0.02);
  f = U(f, ell(q, [0.1, 0.072, 0.075], [0.026, 0.01, 0.016]), 0.006);
  d = U(d, f, 0.015);
  return max(d, 0.004 - p[1]);
}
function jacket(p) {
  const q = sym(p);
  let d = torso(p, 0.02);
  d = max(d, 1.115 + 0.03 * clamp(p[2] * 8, -1, 1) - p[1], p[1] - 1.478);
  // abertura delantera con caída curva
  const open = 0.052 + max(0, 1.3 - p[1]) * 0.36 + max(0, p[1] - 1.42) * 0.05;
  if (p[2] > 0) d = max(d, open - abs(p[0]));
  d = max(d, -(torso(p, 0.004)));
  d = U(d, arm(q, 0.009), 0.014);
  // hombreras
  d = U(d, ell(q, [0.195, 1.452, -0.01], [0.058, 0.02, 0.06]), 0.018);
  d = U(d, ell(q, [0.232, 1.418, -0.01], [0.024, 0.036, 0.054]), 0.02);
  for (const z of [-0.055, -0.01, 0.035]) d = U(d, ell(q, [0.254, 1.385, z], [0.009, 0.024, 0.009]), 0.008);
  // bocamangas
  d = U(d, cone(q, [0.47, 1.012, 0], [0.49, 0.985, 0], 0.041, 0.043), 0.01);
  // alamares al borde
  if (p[2] > 0) for (const y of [1.2, 1.26, 1.32, 1.38]) {
    const o = 0.062 + max(0, 1.3 - y) * 0.36;
    d = U(d, ell(q, [o + 0.012, y, 0.128 - (o * o) * 2.6 - max(0, 1.3 - y) * 0.09 - max(0, y - 1.35) * 0.4], [0.017, 0.009, 0.012]), 0.006);
  }
  return d;
}
function head(p) {
  const q = sym(p);
  let d = ell(p, [0, 1.655, -0.008], [0.076, 0.087, 0.096]);
  d = U(d, ell(p, [0, 1.588, 0.034], [0.052, 0.08, 0.066]), 0.04);
  d = U(d, cone(q, [0.047, 1.572, 0.0], [0.014, 1.521, 0.068], 0.013, 0.015), 0.03); // mandíbula
  d = U(d, ell(p, [0, 1.522, 0.075], [0.02, 0.016, 0.018]), 0.02);
  d = U(d, ell(q, [0.043, 1.6, 0.062], [0.021, 0.016, 0.02]), 0.03); // pómulos
  d = U(d, ell(q, [0.03, 1.649, 0.079], [0.026, 0.009, 0.014]), 0.018); // arco superciliar
  d = S(d, ell(q, [0.031, 1.628, 0.103], [0.018, 0.012, 0.016]), 0.014);
  // párpados
  let e = hypot(q[0] - 0.031, q[1] - 1.627, q[2] - 0.08) - 0.0148;
  e = max(e, -(ell(q, [0.031, 1.6262, 0.096], [0.0138, 0.0059, 0.014])));
  d = U(d, e, 0.005);
  // nariz
  let n = cone(p, [0, 1.636, 0.09], [0, 1.597, 0.112], 0.0075, 0.0105);
  n = U(n, ell(q, [0.0105, 1.591, 0.1025], [0.0075, 0.0068, 0.0095]), 0.007);
  n = S(n, ell(q, [0.006, 1.5835, 0.106], [0.003, 0.004, 0.005]), 0.003);
  d = U(d, n, 0.014);
  // labios
  d = U(d, ell(p, [0, 1.555, 0.088], [0.028, 0.018, 0.014]), 0.02);
  d = U(d, ell(q, [0.007, 1.5595, 0.1], [0.014, 0.0045, 0.006]), 0.005);
  d = U(d, ell(p, [0, 1.549, 0.0985], [0.017, 0.0055, 0.007]), 0.005);
  d = S(d, ell(p, [0, 1.5545, 0.106], [0.023, 0.0012, 0.008]), 0.002);
  // orejas
  let o = ell(q, [0.078, 1.617, -0.008], [0.009, 0.031, 0.019]);
  o = S(o, ell(q, [0.086, 1.619, -0.004], [0.005, 0.019, 0.01]), 0.005);
  d = U(d, o, 0.008);
  d = U(d, cone(p, [0, 1.42, -0.018], [0, 1.56, -0.016], 0.053, 0.05), 0.03);
  d = U(d, cone(q, [0.018, 1.47, 0.032], [0.05, 1.56, -0.02], 0.011, 0.014), 0.02);
  return max(d, 1.43 - p[1]);
}
function hair(p) {
  const q = sym(p);
  let d = ell(p, [0, 1.662, -0.014], [0.083, 0.09, 0.1]);
  const line = 1.7 - clamp((0.075 - p[2]) / 0.17) * 0.13 + clamp((q[0] - 0.045) / 0.03) * -0.018;
  d = max(d, line - p[1]);
  d = S(d, ell(q, [0.09, 1.612, 0.0], [0.03, 0.032, 0.028]), 0.01);
  d = U(d, ell(q, [0.068, 1.622, 0.026], [0.007, 0.034, 0.011]), 0.012); // patillas
  d += Math.sin(p[0] * 210 + p[1] * 40) * 0.0009 + Math.sin(p[0] * 90 + p[2] * 60) * 0.0012;
  d = U(d, ell(p, [0, 1.615, -0.118], [0.02, 0.026, 0.017]), 0.012); // añadido
  return d;
}
function montera(p) {
  const q = sym(p);
  let d = ell(p, [0, 1.71, -0.012], [0.094, 0.064, 0.105]);
  d = max(d, 1.688 - p[1] - 0.12 * q[0]);
  d = U(d, box(p, [0, 1.742, -0.012], [0.07, 0.024, 0.076], 0.018), 0.02);
  d = U(d, ell(q, [0.103, 1.702, -0.012], [0.03, 0.031, 0.045]), 0.022);
  return d + Math.sin(p[0] * 330) * Math.sin(p[1] * 330) * Math.sin(p[2] * 330) * 0.0016;
}
function castoreno(p) {
  const r = hypot(p[0], p[2] + 0.01);
  let d = max(r - 0.2 , abs(p[1] - 1.715 - r * r * 0.25) - 0.006);
  d = U(d, ell(p, [0, 1.73, -0.01], [0.09, 0.075, 0.1]), 0.02);
  return d;
}
function hands(p) {
  const q = sym(p);
  const W = [0.499, 0.969, 0], dir = [0.46, -0.888, 0], n = [0.888, 0.46, 0];
  const at = (a, b, c) => [W[0] + dir[0] * a + n[0] * b, W[1] + dir[1] * a + n[1] * b, W[2] + c];
  let d = cone(q, at(-0.02, 0, 0), at(0.02, 0, 0), 0.025, 0.027);
  d = U(d, cone(q, at(0.035, 0, -0.02), at(0.07, 0, -0.022), 0.02, 0.018), 0.02);
  d = U(d, cone(q, at(0.035, 0, 0.018), at(0.07, 0, 0.018), 0.02, 0.018), 0.02);
  for (let i = 0; i < 4; i++) {
    const z = -0.031 + i * 0.0205, l = [0.9, 1, 1.04, 0.95][i];
    d = U(d, cone(q, at(0.078, 0.004, z), at(0.078 + 0.026 * l, -0.018, z), 0.0098, 0.0092), 0.006);
    d = U(d, cone(q, at(0.078 + 0.026 * l, -0.018, z), at(0.078 + 0.012 * l, -0.045, z), 0.0092, 0.0085), 0.004);
  }
  d = U(d, cone(q, at(0.03, -0.012, 0.03), at(0.066, -0.032, 0.042), 0.0125, 0.0105), 0.012);
  d = U(d, cone(q, at(0.066, -0.032, 0.042), at(0.088, -0.045, 0.028), 0.0102, 0.009), 0.004);
  return d;
}

// ---------- Poligonización ----------
function polygonize(f, lo, hi, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const [nx, ny, nz] = n, g = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  // Salto por bloques: lejos de la superficie no hace falta muestrear cada celda
  const B = 6; g.fill(1);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f([lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h]);
    const far = abs(c) > h * B * 2.6;
    for (let c2 = k; c2 < min(k + B, nz); c2++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++)
      g[id(a, b, c2)] = far ? c : f([lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h]);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [];
  const E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = []; let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = g[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let s = [0, 0, 0], cnt = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      for (let q = 0; q < 3; q++) { const A = (a >> q) & 1, Bq = (b >> q) & 1; s[q] += A + (Bq - A) * t; } cnt++;
    }
    vid[id(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + s[0] / cnt) * h, lo[1] + (j + s[1] / cnt) * h, lo[2] + (k + s[2] / cnt) * h);
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? tri.push(a, c, b, a, d, c) : tri.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== g[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
    if (s !== g[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
    if (s !== g[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
  }
  const P = new Float32Array(pos), N = new Float32Array(pos.length), e = h * 0.25;
  const grad = (p) => { const r = [0, 1, 2].map((q) => { const a = [...p], b = [...p]; a[q] += e; b[q] -= e; return f(a) - f(b); }); const l = hypot(...r) || 1; return [r.map((x) => x / l), l / (2 * e)]; };
  for (let i = 0; i < P.length; i += 3) {
    let p = [P[i], P[i + 1], P[i + 2]];
    for (let s = 0; s < 2; s++) { const [q, l] = grad(p); const d = clamp(f(p) / max(l, 0.4), -h * 0.4, h * 0.4); p = p.map((x, a) => x - q[a] * d); }
    const [q] = grad(p); P.set(p, i); N.set(q, i);
  }
  return { P, N, I: tri };
}
function weights(m, bones, allow, smooth = 3) {
  const n = m.P.length / 3, nb = bones.length; let W = new Float32Array(n * nb);
  for (let i = 0; i < n; i++) {
    const p = [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]]; let sum = 0;
    for (let b = 0; b < nb; b++) {
      const [name, , a, c, r] = bones[b]; if (!allow(name, p)) continue;
      const w = 1 / (max(cone(p, a, c, r), 0) + 0.012) ** 3.2; W[i * nb + b] = w; sum += w;
    }
    for (let b = 0; b < nb; b++) W[i * nb + b] /= sum;
  }
  const adj = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < m.I.length; t += 3) for (let e = 0; e < 3; e++) { const a = m.I[t + e], b = m.I[t + (e + 1) % 3]; adj[a].add(b); adj[b].add(a); }
  for (let s = 0; s < smooth; s++) {
    const V = new Float32Array(W);
    for (let i = 0; i < n; i++) { const A = adj[i]; if (!A.size) continue; for (let b = 0; b < nb; b++) { let x = 0; for (const j of A) x += W[j * nb + b]; V[i * nb + b] = W[i * nb + b] * 0.4 + (x / A.size) * 0.6; } }
    W = V;
  }
  const J = new Uint8Array(n * 4), K = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const o = [...Array(nb).keys()].sort((a, b) => W[i * nb + b] - W[i * nb + a]).slice(0, 4);
    const s = o.reduce((a, b) => a + W[i * nb + b], 0); let left = 255;
    o.forEach((b, q) => { const w = q === 3 ? left : min(left, Math.round((W[i * nb + b] / s) * 255)); J[i * 4 + q] = b; K[i * 4 + q] = w; left -= w; });
    if (left > 0) K[i * 4] += left;
  }
  return { J, K };
}
function pack(file, parts) {
  // cabecera JSON + buffers: posición int16 normalizada, normal int8, huesos, pesos, índices
  const head = [], bufs = []; let off = 0;
  const add = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - (b.length % 4)) % 4; bufs.push(b, Buffer.alloc(pad)); const o = off; off += b.length + pad; return o; };
  for (const { name, m, w } of parts) {
    const n = m.P.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < m.P.length; i++) { lo[i % 3] = min(lo[i % 3], m.P[i]); hi[i % 3] = max(hi[i % 3], m.P[i]); }
    const Q = new Uint16Array(n * 3), M = new Int8Array(n * 4);
    for (let i = 0; i < n * 3; i++) Q[i] = Math.round(((m.P[i] - lo[i % 3]) / (hi[i % 3] - lo[i % 3])) * 65535);
    for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) M[i * 4 + q] = Math.round(m.N[i * 3 + q] * 127);
    if (n > 65535) throw new Error(name + ' demasiados vértices');
    head.push({ name, n, t: m.I.length, lo, hi, p: add(Q), nr: add(M), ...(w ? { j: add(w.J), w: add(w.K) } : {}), i: add(new Uint16Array(m.I)) });
    console.log(name.padEnd(10), n, 'vértices', m.I.length / 3, 'triángulos');
  }
  let H = Buffer.from(JSON.stringify(head)); H = Buffer.concat([H, Buffer.alloc((4 - (H.length % 4)) % 4, 32)]);
  const L = Buffer.alloc(4); L.writeUInt32LE(H.length);
  writeFileSync(new URL('../public/models/' + file, import.meta.url), Buffer.concat([L, H, ...bufs]));
}
const side = (name, p, dz = 0.01) => (/L$/.test(name) ? p[0] > -dz : /R$/.test(name) ? p[0] < dz : true);
const bw = (name, p) => {
  if (!side(name, p)) return false;
  if (name.startsWith('tail')) return p[2] < -1.05 && p[1] < 1.3;
  if (/^(forearm|cannon|hoof)/.test(name)) return p[1] < 0.8 && (name.includes('H') ? p[2] < 0 : p[2] > 0);
  if (/^(shin)/.test(name)) return p[1] < 0.85 && p[2] < 0;
  if (name === 'head') return p[2] > 1.05;
  if (/^neck/.test(name)) return p[2] > 0.5;
  return !(p[2] < -1.13 && p[1] < 1.15);
};
const armsOnly = (name, p) => side(name, p, 0.0);
const mw = (name, p) => side(name, p, 0.004) && !/^(arm|fore|hand)/.test(name) && !(name === 'head') && !(/^(leg|calf|foot)/.test(name) && p[1] > 1.02);
const jw = (name, p) => side(name, p, 0) && !/^(leg|calf|foot|head|hips)/.test(name) && (!/^(fore|hand)/.test(name) || abs(p[0]) > 0.24);

console.time('esculpir');
const B = polygonize(bullBody, [-0.45, -0.05, -1.32], [0.45, 1.66, 1.66], 0.0215);
pack('bull.bin', [{ name: 'body', m: B, w: weights(B, BULL, bw, 4) }]);
const parts = [
  ['body', manBody, [-0.25, -0.02, -0.2], [0.25, 1.54, 0.2], 0.0115, mw],
  ['jacket', jacket, [-0.58, 0.94, -0.18], [0.58, 1.54, 0.2], 0.0095, jw],
  ['head', head, [-0.12, 1.42, -0.13], [0.12, 1.76, 0.15], 0.0046, (n) => /^(neck|head)$/.test(n)],
  ['hair', hair, [-0.12, 1.54, -0.16], [0.12, 1.77, 0.12], 0.0072, (n) => n === 'head'],
  ['montera', montera, [-0.16, 1.62, -0.15], [0.16, 1.8, 0.13], 0.0068, (n) => n === 'head'],
  ['castoreno', castoreno, [-0.24, 1.64, -0.25], [0.24, 1.83, 0.23], 0.0095, (n) => n === 'head'],
  ['hands', hands, [-0.62, 0.82, -0.08], [0.62, 1.02, 0.08], 0.0052, (n, p) => side(n, p) && /^(fore|hand)/.test(n)],
].map(([name, f, a, b, h, al]) => { const m = polygonize(f, a, b, h); return { name, m, w: weights(m, MAN, al, name === 'head' ? 4 : 3) }; });
pack('man.bin', parts);
const h1 = polygonize(horse, [-0.5, -0.05, -1.3], [0.5, 2.2, 1.7], 0.034), h2 = polygonize(peto, [-0.75, 0.3, -1.3], [0.75, 1.9, 1.2], 0.034);
pack('horse.bin', [{ name: 'horse', m: h1 }, { name: 'peto', m: h2 }]);
console.timeEnd('esculpir');
