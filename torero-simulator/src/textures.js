import * as THREE from 'three';
// Todas las texturas se generan en el navegador: no hay imágenes externas que puedan romperse.
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (str) => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

function tileNoise(n, cells, r) {
  const g = Float32Array.from({ length: cells * cells }, r), out = new Float32Array(n * n), sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / n) * cells, v = (y / n) * cells, i = u | 0, j = v | 0, a = sm(u - i), b = sm(v - j);
    const G = (p, q) => g[(p % cells) + cells * (q % cells)];
    out[y * n + x] = (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b;
  }
  return out;
}
export function fbm(n, base, oct, seed, gain = 0.5) {
  const r = rng(seed), o = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let k = 0; k < oct; k++) { const t = tileNoise(n, Math.min(n, base << k), r); for (let i = 0; i < o.length; i++) o[i] += t[i] * amp; tot += amp; amp *= gain; }
  for (let i = 0; i < o.length; i++) o[i] /= tot;
  return o;
}
function tex(data, n, aniso = 8, srgb = false) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

// Mapa RGBA de ruidos: R bajo, G medio, B fino, A grano
export const noiseTex = () => memo('noise', () => {
  const n = 512, a = fbm(n, 4, 4, 11), b = fbm(n, 16, 4, 12), c = fbm(n, 64, 3, 13, 0.7), d = new Uint8Array(n * n * 4), r = rng(5);
  for (let i = 0; i < n * n; i++) d.set([a[i] * 255, b[i] * 255, c[i] * 255, r() * 255], i * 4);
  return tex(d, n);
});
const grad = (h, n, k, d, c) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; d[i * 4 + c] = Math.max(0, Math.min(255, 127.5 + k * (h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)]))); d[i * 4 + c + 1] = Math.max(0, Math.min(255, 127.5 + k * (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]))); } };
// Gradientes: RG ruido fino, BA ruido medio
export const noiseGrad = () => memo('ngrad', () => { const n = 512, d = new Uint8Array(n * n * 4); grad(fbm(n, 64, 3, 13, 0.7), n, 420, d, 0); grad(fbm(n, 16, 4, 12), n, 700, d, 2); return tex(d, n); });
// Arena: normal en RGB + altura en A
export const sandTex = (n = 1024) => memo('sand' + n, () => {
  const f = fbm(n, 24, 6, 21, 0.72), g = fbm(n, 8, 3, 22), r = rng(9), h = new Float32Array(n * n);
  for (let i = 0; i < h.length; i++) h[i] = f[i] * 0.7 + g[i] * 0.5;
  for (let k = 0; k < n * 1.6; k++) { // chinas y huellas pequeñas
    const cx = r() * n, cy = r() * n, R = 1.5 + r() * 3.5, s = r() < 0.6 ? 0.09 : -0.11;
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const q = Math.hypot(x, y) / R; if (q < 1.3) h[(((cy + y) | 0) + n) % n * n + (((cx + x) | 0) + n) % n] += s * Math.max(0, 1 - q * q * 0.6); }
  }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    const k = 5.5, l = Math.hypot(dx * k, dy * k, 1);
    d.set([(-dx * k / l * 0.5 + 0.5) * 255, (-dy * k / l * 0.5 + 0.5) * 255, (1 / l) * 255, Math.min(255, Math.max(0, h[i] * 215))], i * 4);
  }
  return tex(d, n, 16);
});
// Tela trabajada: dobleces del planchado y de llevarla liada, arrugas quebradas y bolsas suaves en una losa. RG normal, B altura
export const arrugasTex = () => memo('arrugas', () => {
  const n = 1024, r = rng(77), h = new Float32Array(n * n), f = fbm(n, 5, 4, 71, 0.5), f2 = fbm(n, 14, 3, 72, 0.5), W = (v) => ((v % n) + n) % n;
  const raya = (x, y, a, L, w, k, q) => { for (let t = 0, m = Math.ceil(L / 1.5); t <= m; t++) { const u = t / m, e = Math.sin(u * Math.PI) ** 0.7, nx = -Math.sin(a), ny = Math.cos(a), R = Math.ceil(w * 4); for (let i = -R; i <= R; i++) { const d = Math.abs(i) / w, p = W(Math.round(y + ny * i)) * n + W(Math.round(x + nx * i)), v = k * e * Math.exp(-d) * (i > 0 ? 1 : 0.7); if (Math.abs(v) > Math.abs(h2[p])) h2[p] = v; } x += Math.cos(a) * 1.5; y += Math.sin(a) * 1.5; a += (r() - 0.5) * q; if (r() < 0.006) a += (r() - 0.5) * 1.1; } };
  let h2; const suma = () => { for (let i = 0; i < h.length; i++) h[i] += h2[i]; };
  for (let c = 0; c < 4; c++) { h2 = new Float32Array(n * n); for (let i = 0; i < 26; i++) { const s = r() < 0.5 ? -1 : 1; raya(r() * n, r() * n, r() * 6.283, n * (0.1 + 0.32 * r()), 4 + r() * 13, s * (0.25 + 0.5 * r()), 0.035); } suma(); }
  h2 = new Float32Array(n * n); for (let i = 0; i < 90; i++) raya(r() * n, r() * n, r() * 6.283, n * (0.03 + 0.09 * r()), 2 + r() * 4, (r() < 0.5 ? -1 : 1) * (0.1 + 0.14 * r()), 0.06); suma();
  for (let i = 0; i < h.length; i++) h[i] += (f[i] - 0.5) * 2.2 + (f2[i] - 0.5) * 0.7;
  let q = h; for (let k = 0; k < 6; k++) { const o = new Float32Array(n * n), e = k % 2 ? n : 1; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = e === 1 ? y * n + W(x + 1) : W(y + 1) * n + x, b = e === 1 ? y * n + W(x - 1) : W(y - 1) * n + x; o[y * n + x] = q[y * n + x] * 0.4 + (q[a] + q[b]) * 0.3; } q = o; } // sin escalones de trazo
  const d = new Uint8Array(n * n * 4), at = (x, y) => q[W(y) * n + W(x)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = (at(x + 1, y) - at(x - 1, y)) * 4.2, dy = (at(x, y + 1) - at(x, y - 1)) * 4.2, l = Math.hypot(dx, dy, 1); d.set([(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, Math.min(255, Math.max(0, 128 + q[i] * 70)), 255], i * 4); }
  return tex(d, n, 8);
});
// Albero pisado: pezuñas hendidas, zapatillas, arrastres y terrones en una losa de seis metros. RG normal, B hondura, A altura
export const pisadasTex = () => memo('pisadas', () => {
  const n = 1024, k = n / 6, r = rng(41), h = new Float32Array(n * n), f = fbm(n, 12, 5, 23, 0.6), f2 = fbm(n, 48, 4, 29, 0.62), w = (x, y, v) => { h[(((y | 0) % n) + n) % n * n + (((x | 0) % n) + n) % n] += v; };
  const huella = (cx, cy, a, L, A, hondo, forma) => { const c = Math.cos(a), s = Math.sin(a), R = Math.ceil(Math.max(L, A) * k * 1.9); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const u = (x * c + y * s) / (A * k), v = (-x * s + y * c) / (L * k), q = forma(u, v) + (f2[((((cy + y) | 0) % n + n) % n) * n + ((((cx + x) | 0) % n + n) % n)] - 0.5) * 1.5; if (q < 1.7) w(cx + x, cy + y, q < 0.85 ? -hondo : q < 1.05 ? -hondo * (1.05 - q) / 0.2 : hondo * 0.62 * Math.sin((q - 1.05) / 0.65 * Math.PI) * (v > 0 ? 1 : 0.55)); } };
  const elipse = (u, v) => Math.hypot(u, v), hendida = (u, v) => { const g = Math.abs(u) - 0.52; return Math.max(0, Math.hypot(g / 0.44, v * (1 + 0.25 * v)) + (Math.abs(u) < 0.1 ? 0.5 : 0)); }, suela = (u, v) => Math.hypot(u / (v > 0.1 ? 1 : v < -0.45 ? 0.82 : 0.62), v);
  for (let i = 0; i < 620; i++) { const x = r() * n, y = r() * n, a = r() * 6.283, t = r(), g = 0.35 + 0.65 * r(); if (t < 0.4) huella(x, y, a, 0.062, 0.05, 0.75 * g, hendida); else if (t < 0.52) huella(x, y, a, 0.125, 0.045, 0.45 * g, suela); else huella(x, y, a, 0.03 + r() * r() * 0.13, 0.022 + r() * 0.03, 0.8 * g, elipse); }
  for (let i = 0; i < 2600; i++) huella(r() * n, r() * n, r() * 6.283, 0.008 + r() * r() * 0.03, 0.007 + r() * r() * 0.02, -(0.2 + r() * 0.5), elipse); // terrones
  for (let i = 0; i < h.length; i++) h[i] += (f[i] - 0.5) * 1.1;
  const d = new Uint8Array(n * n * 4), at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = at(x + 1, y) - at(x - 1, y), dy = at(x, y + 1) - at(x, y - 1), q = 1.7, l = Math.hypot(dx * q, dy * q, 1); d.set([(-dx * q / l * 0.5 + 0.5) * 255, (-dy * q / l * 0.5 + 0.5) * 255, Math.min(255, Math.max(0, -h[i] * 230)), Math.min(255, Math.max(0, 128 + h[i] * 105))], i * 4); }
  return tex(d, n, 16);
});
// Bordados del traje: R = hilo metálico, G = altura, B = lentejuelas
export const embroidery = (style) => memo('emb' + style, () => {
  const n = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  const c = mk(), x = c.getContext('2d'), r = rng(hash(style)); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round';
  const wrap = (cx, cy, R, fn) => { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (cx + ox + R < 0 || cx + ox - R > n || cy + oy + R < 0 || cy + oy - R > n) continue; x.save(); x.translate(cx + ox, cy + oy); fn(); x.restore(); } };
  const spiral = (R, dir, w) => { x.lineWidth = w; x.beginPath(); for (let t = 0; t <= 1; t += 0.03) { const a = dir * t * 9, q = R * (1 - t * 0.86); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.stroke(); };
  const flower = (R, k) => { for (let i = 0; i < k; i++) { x.save(); x.rotate((i / k) * 6.283); x.beginPath(); x.ellipse(R * 0.58, 0, R * 0.42, R * 0.2, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#000'; x.beginPath(); x.arc(0, 0, R * 0.27, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, R * 0.17, 0, 7); x.fill(); };
  const leaf = (L) => { x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.5, -L * 0.34, L, 0); x.quadraticCurveTo(L * 0.5, L * 0.34, 0, 0); x.fill(); };
  const G = { clasico: 4, floral: 3, barroco: 5, goyesco: 4, minimal: 4 }[style] || 4, s = n / G;
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
    const cx = (i + (j % 2) * 0.5 + 0.5) * s, cy = (j + 0.5) * s, sg = (i + j) % 2 ? 1 : -1;
    wrap(cx, cy, s, () => {
      if (style === 'floral') { flower(s * 0.34, 7); for (let q = 0; q < 6; q++) { x.save(); x.rotate(q * 1.047 + 0.3); x.translate(s * 0.36, 0); leaf(s * 0.24); x.restore(); } }
      else if (style === 'goyesco') { x.lineWidth = 5; x.rotate(0.785); x.strokeRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6); flower(s * 0.2, 4); }
      else if (style === 'minimal') { x.lineWidth = 4; x.beginPath(); x.arc(0, 0, s * 0.22, 0, 7); x.stroke(); flower(s * 0.13, 5); }
      else { spiral(s * 0.33, sg, style === 'barroco' ? 9 : 7); for (let q = 0; q < (style === 'barroco' ? 6 : 4); q++) { x.save(); x.rotate(q * 1.4 + r()); x.translate(s * 0.34, 0); leaf(s * (0.16 + r() * 0.1)); x.restore(); } }
    });
  }
  const seq = Array.from({ length: 1500 }, () => [r() * n, r() * n]);
  const b = mk(), bx = b.getContext('2d'); bx.filter = 'blur(2.5px)'; bx.drawImage(c, 0, 0);
  const A = x.getImageData(0, 0, n, n).data, B = bx.getImageData(0, 0, n, n).data, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const xx = i % n, yy = (i / n) | 0, th = 0.72 + 0.28 * Math.sin((xx + yy) * 1.7); d.set([A[i * 4], B[i * 4] * th, 0, 255], i * 4); }
  for (const [u, v] of seq) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy < 6) d[((((v | 0) + dy + n) % n) * n + (((u | 0) + dx + n) % n)) * 4 + 2] = 255;
  const H = new Float32Array(n * n); for (let i = 0; i < n * n; i++) H[i] = B[i * 4] / 255; const gd = new Uint8Array(n * n * 4); grad(H, n, 260, gd, 0); const t = tex(d, n, 8); t.userData.grad = tex(gd, n, 8); return t;
});
export function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Pelo corto: gradiente (rg), altura (b) y variación por mechón (a). Los pelos corren a lo largo de v.
let _pelo; export function peloTex() {
  if (_pelo) return _pelo; const N = 512, H = new Float32Array(N * N), A = new Float32Array(N * N).fill(0.5); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 15000; k++) { let x = r() * N, y = r() * N; const L = 14 + r() * 26, a = (r() - 0.5) * 0.5, c = (r() - 0.5) * 0.03, h = 0.35 + 0.65 * r(), w = 0.7 + r() * 0.7, t = r(); let an = a; for (let i = 0; i < L; i++) { const f = h * Math.sin((i / L) * 2.7 + 0.35); for (let d = -1; d <= 1; d++) { const q = ((Math.round(x) + d + N) % N) + ((Math.round(y) + N) % N) * N, e = f * Math.max(0, 1 - Math.abs(d) / (w + 0.4)); if (e > H[q] * 0.9) { H[q] = Math.max(H[q], e); A[q] = t; } } x += Math.sin(an); y += Math.cos(an); an += c; } }
  const D = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, gx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)], gy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]; D[i * 4] = 127.5 + Math.max(-1, Math.min(1, gx)) * 127; D[i * 4 + 1] = 127.5 + Math.max(-1, Math.min(1, gy)) * 127; D[i * 4 + 2] = Math.min(1, H[i]) * 255; D[i * 4 + 3] = A[i] * 255; }
  _pelo = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); _pelo.wrapS = _pelo.wrapT = THREE.RepeatWrapping; _pelo.magFilter = THREE.LinearFilter; _pelo.minFilter = THREE.LinearMipmapLinearFilter; _pelo.generateMipmaps = true; _pelo.anisotropy = 8; _pelo.needsUpdate = true; return _pelo;
}
