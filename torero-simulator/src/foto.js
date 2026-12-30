// Materiales y cielos fotografiados (Poly Haven, CC0). Cada mapa nace con su valor medio: si la red tarda, la plaza se ve lisa pero con su color
import * as THREE from 'three';
const px = (n, w = 0, h = 0, i = 0) => new Promise((si, no) => { const m = new Image(); m.onload = () => { const c = document.createElement('canvas'); c.width = w || m.width; c.height = h || m.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0, c.width, c.height); si(g.getImageData(0, 0, c.width, c.height)); }; m.onerror = () => (i > 3 ? no(new Error(n)) : setTimeout(() => px(n, w, h, i + 1).then(si, no), 700 * 2 ** i)); m.src = `/foto/${n}`; });
const L = 6, llega = [];
const losa = (d, n, f, cs) => Object.assign(new THREE.DataArrayTexture(d, n, n, L), { format: f, colorSpace: cs, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, unpackAlignment: 1, needsUpdate: true });
const liso = (v) => { const d = new Uint8Array(L * v.length); for (let i = 0; i < L; i++) d.set(v, i * v.length); return d; };
export const MUROS = { c: { value: losa(liso([153, 153, 153, 255]), 1, THREE.RGBAFormat, THREE.SRGBColorSpace) }, n: { value: losa(liso([128, 128]), 1, THREE.RGFormat, THREE.NoColorSpace) } };
let hecho = 0;
// Color (y relieve, si la calidad lo usa) de las seis losas: enfoscado, ladrillo, teja, madera, sillería y hormigón
export function traeMuros(fino) {
  const n = fino ? 1024 : 512; if (hecho >= n) return; hecho = n; const pon = (k, t) => { const v = MUROS[k].value; MUROS[k].value = t; v.dispose(); };
  llega.push(px(`muros-c-${n}.webp`).then((m) => { if (hecho === n) pon('c', losa(new Uint8Array(m.data.buffer), n, THREE.RGBAFormat, THREE.SRGBColorSpace)); }).catch(() => 0));
  if (fino) llega.push(px(`muros-n-${n}.webp`).then((m) => { const d = new Uint8Array(n * n * L * 2); for (let y = 0, o = 0; y < n * L; y++) for (let x = 0; x < n; x++) { const i = (y * n * 2 + x) * 4; d[o++] = m.data[i]; d[o++] = m.data[i + n * 4]; } if (hecho === n) pon('n', losa(d, n, THREE.RGFormat, THREE.NoColorSpace)); }).catch(() => 0));
}
// Arena fotografiada con el reparto de sandTex: normal en RGB y altura en A. Sustituye a la calculada en cuanto llega
export function traeArena(t, n) {
  if (t.userData.foto >= n) return; t.userData.foto = n;
  llega.push(px(`arena-${n}.webp`).then((m) => { const d = new Uint8Array(n * n * 4); for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) { const i = (y * n * 3 + x) * 4, a = m.data[i], b = 255 - m.data[i + n * 4], u = a / 127.5 - 1, v = b / 127.5 - 1; d[o] = a; d[o + 1] = b; d[o + 2] = Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 255; d[o + 3] = Math.min(255, m.data[i + n * 8] * 0.72); } t.dispose(); t.image = { data: d, width: n, height: n }; t.needsUpdate = true; }).catch(() => 0));
}
// Cielos: [posición del sol en la foto: vuelta (0–1) y altura en radianes]
const SOL = { manana: [0.6, 0.75], tarde: [0.594, 0.838], ocaso: [0.6, 0.332], nublado: [0.58, 0.4] }, cielos = {};
export function cielo(k, fino) {
  if (!SOL[k]) return null; const w = fino ? 4096 : 2048, c = cielos[k]; if (c && c.w >= w) return c; const o = cielos[k] = { w, sol: SOL[k], hay: 0, t: null };
  const m = new Image(); o.lista = new Promise((si) => { m.onload = () => { o.t = Object.assign(new THREE.Texture(m), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, generateMipmaps: false, flipY: false, needsUpdate: true }); o.hay = 1; si(o); }; m.onerror = () => si(o); }); m.src = `/foto/cielo-${k}-${w}.webp`; llega.push(o.lista); return o;
}
export const pendiente = (p) => llega.push(p);
export const fotosListas = (ms) => Promise.race([Promise.all(llega), new Promise((s) => setTimeout(s, ms))]);
