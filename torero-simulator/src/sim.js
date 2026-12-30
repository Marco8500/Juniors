// Núcleo de la lidia: física y comportamiento del toro, suertes, temple y valoración.
// Sin dependencias gráficas para poder probarlo en Node.
import { SUERTES, deBandera } from './data.js';
import { Contacto, R_TORERO } from './contacto.js';
import { Salida } from './salida.js';
import { medidas } from './lamina.js';
import { giroDe } from './vuelos.js';
const { sin, cos, hypot, atan2, max, min, abs, exp, PI } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const lerp = (a, b, t) => a + (b - a) * t, smoothstep = (x) => { const t = min(1, max(0, x)); return t * t * (3 - 2 * t); };
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
export const semilla = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const DIFICULTAD = { novillero: { n: 'Novillero', ayuda: 0.88, banda: 1.45, peligro: 0.55 }, matador: { n: 'Matador', ayuda: 0.55, banda: 1.0, peligro: 1 }, figura: { n: 'Figura', ayuda: 0.12, banda: 0.75, peligro: 1.35 } };
export const NOSE = 1.42; // del centro del toro al hocico
const LARGO = 0.5; // cuánto se alarga el viaje del engaño por delante y por detrás
const TH0 = 0.6, TH1 = 2.75, GAP = 0.6;
const CATS = ['temple', 'mando', 'colocacion', 'distancia', 'profundidad', 'limpieza', 'estetica', 'continuidad'];

export class Lidia {
  constructor({ toro, torero, plaza, dificultad = 'matador', seed = 1 }) {
    this.toroD = toro; this.st = torero.st; this.plaza = plaza; this.dif = DIFICULTAD[dificultad]; this.r = semilla(seed); this.R = plaza.r; this.ex = plaza.ex || 1; this.ev = []; this.t = 0;
    const a = toro, n = (k) => a[k] / 100;
    this.B = { x: 0, z: -(this.R - 2.5), h: 0, v: 0, turn: 0, st: 'fuera', tS: 0, low: 0.1, yaw: 0, toss: 0, energia: 1, fuerza0: n('fuerza'), bravura: n('bravura'), nobleza: n('nobleza'), mov: n('movilidad'), sentido: n('sentido') * this.dif.peligro, fijeza: 0.4, castigo: 0, aprendido: 0, esc: 1, mole: 0, puj: 1, tT: 0 }; this.B.m = medidas(toro); // hocico, cuello y astas de este toro
    this.T = { x: 3, z: 3, h: PI, v: 0, act: null, p: 0, side: 1, theta: TH0, handY: 0.92, st: 'libre', tS: 0, look: 0, rad: 1.15, inv: 0, salud: 100, f: null, alto: 0.99, vuelco: 0, rueda: 0, rv: 0, q: 0, vg: 0 }; this.rT = R_TORERO; this.sustos = 0;
    this.P = null; this.tool = 'capote'; this.pases = []; this.serie = []; this.series = []; this.tUlt = -99; this.emocion = 8; this.cogidas = 0; this.quieto = 0; this.input = { mx: 0, mz: 0, run: false, hold: false, up: false, side: 0 }; this.ligar = 0;
  }
  emit(t, d = {}) { this.ev.push({ t, ...d }); }
  take() { const e = this.ev; this.ev = []; return e; }
  get dist() { return hypot(this.B.x - this.T.x, this.B.z - this.T.z); }
  nose() { const B = this.B, a = B.h + B.yaw * 0.55, k = (NOSE + (B.m ? (B.m.n - 0.07) * 0.6 : 0)) * B.esc; return [B.x + sin(B.h) * k * 0.62 + sin(a) * k * 0.38, B.z + cos(B.h) * k * 0.62 + cos(a) * k * 0.38]; }
  lure() { const T = this.T, a = T.h + T.side * T.theta, r = T.rad * (1 + LARGO * cos(T.theta) ** 2); return [T.x + sin(a) * r, T.z + cos(a) * r]; }
  // Metros que recorre el engaño por radián de brazo: permite mandar en m/s y no en ángulo
  porRad() { const T = this.T, c = cos(T.theta); return T.rad * hypot(1 + LARGO * c * c, LARGO * sin(2 * T.theta)); }
  inside(o, m) { const e = hypot(o.x / this.ex, o.z), L = this.R - m; if (e > L) { o.x *= L / e; o.z *= L / e; return true; } return false; }
  setTool(t) { this.tool = t; this.serieFin(); this.T.act = null; if (this.T.st === 'cite') this.T.st = 'libre'; }

  // ---- Órdenes del jugador ----
  suerte(id, side) {
    if (this.T.st === 'burladero') { this.emit('aviso', { m: 'Sal del burladero para torear' }); return false; } if (this.T.act === 'larga' && this.T.st === 'cite') { if (['embiste', 'pase'].includes(this.B.st) && this.llega()) this.toque(); return true; }
    const T = this.T, S = SUERTES[id]; if (!S || S.t !== this.tool || ['caido', 'matar', 'susto'].includes(T.st)) return false; if (this.T.st === 'levantar') return false;
    if (S.mec === 'adorno') return this.desplante();
    if (this.P) { // segunda acción dentro del pase
      if (id === 'cambio' && ['derechazo', 'natural'].includes(this.P.id) && !this.P.cambio) return this.cambioMano();
      if (this.P.id === id) { if (S.mec === 'toque') this.toque(); return true; } this.cola = { id, t: this.t }; return true; }
    if (id === 'cambio') { this.emit('aviso', { m: 'El cambio de mano se da durante un derechazo o un natural' }); return false; }
    const B = this.B, rel = wrap(atan2(B.x - T.x, B.z - T.z) - T.h);
    if (T.st === 'cite' && T.act === id) { if (S.mec === 'toque' && this.llega()) this.toque(); else this.toqueCite(); return true; }
    let sd = side || S.mano || 0; if (!sd) sd = S.mano ? S.mano : id === 'pecho' ? (this.ultMano || -1) * -1 : id === 'molinete' || id === 'manoletina' ? (this.ultLado || -1) * -1 : (this.ultLado || -1) * -1; if (['media', 'veronica', 'recibo', 'chicuelina', 'gaonera', 'revolera', 'farol', 'tafallera', 'cordobesa', 'pecho', 'molinete', 'manoletina', 'afarolado', 'estatuario', 'arrucina'].includes(id) && side) sd = side;
    T.side = sd; T.act = id; T.st = 'cite'; T.tS = 0; T.p = 0; T.theta = TH0; T.rad = S.radio; T.handY = id === 'recibo' ? 0.85 : 0.92; T.h += rel; this.toqueCite(); this.emit('cite', { id });
    if (B.st === 'embiste' && B.cuerpo && this.dist > lerp(2, 2.9, clamp(B.sentido)) * (0.8 + this.dif.peligro * 0.2)) B.cuerpo = false; // se arrancó sin que lo citaran: si se le echa el engaño a tiempo, lo toma
    return true;
  }
  llega() { const [nx, nz] = this.nose(), [lx, lz] = this.lure(); return hypot(nx - lx, nz - lz) < 2.6 && ['embiste', 'pase'].includes(this.B.st); }
  toqueCite() { const B = this.B; this.emit('voz'); if (['mira', 'anda', 'suelto', 'parado'].includes(B.st)) { const d = this.dist, al = 6 + B.bravura * 14 + this.emocion * 0.02, fr = this.frente(); B.fijeza = clamp(B.fijeza + 0.22 + 0.3 * (1 - d / 25)); const gana = B.energia * 0.5 + B.bravura * 0.5 - max(0, d - al) * 0.12 - (fr < 0 ? 0.25 : 0) - (d < 2.6 ? 0.1 : 0); B.cita = (B.cita || 0) + 0.38 + gana * 0.75; if (B.cita > 0.85) this.arranca(); else this.emit('duda'); } }
  frente() { const T = this.T, B = this.B; return cos(wrap(atan2(T.x - B.x, T.z - B.z) - B.h)); }
  soltarCite() { if (this.T.st === 'cite' && this.B.st !== 'embiste') { this.T.st = 'libre'; this.T.act = null; } }
  toque() { const P = this.P; if (P && P.mec === 'toque' && !P.tocado) this.valTiming(P); else if (!P && this.T.st === 'cite') { this.iniPase(); this.valTiming(this.P); } }
  valTiming(P) { const e = abs(P.gap0 - 1.0), W = (P.id === 'larga' ? 1.1 : 0.6) * this.dif.banda * (0.8 + this.st.tecnica / 400); P.tocado = true; P.timing = clamp(1.15 - e / W * 0.55);  if (P.id === 'larga' && P.timing < 0.35) this.B.vicio = 'cuela'; this.emit('toque', { q: P.timing }); }
  cambioMano() { const P = this.P, T = this.T; const e = abs(T.p - 0.5); if (e > 0.32) { this.emit('aviso', { m: 'Cambio de mano a destiempo' }); P.enganche += 0.4; return true; } P.cambio = true; P.idOrig = P.id; P.id = 'cambio'; T.act = 'cambio'; P.timing = clamp(1.1 - e * 2.2); P.val = SUERTES.cambio.val; P.dif = SUERTES.cambio.dif; this.emit('toque', { q: P.timing }); return true; }
  desplante() { const T = this.T, B = this.B; if (!['mira', 'parado', 'anda'].includes(B.st) || this.dist > 3.8) { this.emit('aviso', { m: 'El desplante pide un toro parado y muy cerca' }); return false; } const dom = this.dominio(); T.act = 'desplante'; T.st = 'adorno'; T.tS = 0; T.p = 0; T.h = atan2(B.x - T.x, B.z - T.z); T.side = 1; B.st = 'parado'; B.tS = 0; this.desp = { dom, pel: this.r() < clamp(B.sentido * 0.55 + (0.5 - dom) * 0.9 - 0.1, 0, 0.85) }; return true; }
  dominio() { return clamp(0.18 + this.pases.filter((p) => p.t === 'muleta').length * 0.035 + (1 - this.B.energia) * 0.45 - this.B.aprendido * 0.3); }

  // ---- Toro ----
  arranca(cuerpo) { const B = this.B; B.cita = 0; B.st = 'embiste'; B.tS = 0; B.cuerpo = !!cuerpo; B.d0 = this.dist; B.pase = false; this.emit('arranca', { cuerpo: !!cuerpo }); // cada arrancada lleva su intención: el toro avisa con la cara antes de colarse
    const pel = B.sentido * 0.32 + B.aprendido * 0.22 + (1 - B.nobleza) * 0.16 - this.st.mando / 900; B.vicio = this.r() < pel ? (this.r() < 0.4 ? 'cuela' : this.r() < 0.55 ? 'corto' : 'derrote') : null; if (B.vicio) this.emit('vicio', { v: B.vicio }); }
  bull(dt) {
    const B = this.B, T = this.T, I = this.input; B.tS += dt; const vmax = (4.6 + B.mov * 2.6) * (0.62 + 0.38 * B.energia) * B.puj; if (B.puj > 1 && B.v > 3) B.puj = max(1, B.puj - dt * 0.009); let tv = 0, th = B.h, rate = 2.2; const toT = atan2(T.x - B.x, T.z - B.z), d = this.dist, inn = this.R - hypot(B.x / this.ex, B.z);
    B.fijeza = clamp(B.fijeza + (T.v > 1 && d < 14 ? 0.12 : -0.02) * dt); B.toss = max(0, B.toss - dt * 2.4); let low = 0.12, yaw = 0;
    if (B.tS < 0) { B.v = 0; return; } // la puerta se está abriendo
    switch (B.st) {
      case 'fuera': return;
      case 'salida': case 'remata': ({ tv, th, low, rate } = B.st === 'salida' ? this.corre(dt, vmax) : this.remata(dt, vmax)); break;
      case 'mira': case 'parado': { const off = wrap(toT - B.h); yaw = clamp(off, -0.8, 0.8); if (abs(off) > 0.5) { th = toT; tv = 0.7; rate = 1.5; } else th = B.h + off * 0.6; if (T.st === 'cite') low = 0.3; B.cita = max(0, (B.cita || 0) - dt * 0.28); B.paw = B.st === 'mira' && B.tS > 0.8 && B.bravura < 0.84 && d > 5; if (B.st === 'parado') { if (B.tS > 3) B.st = 'mira'; break; }
        const gana = B.bravura * (0.25 + B.energia * 0.75) + (T.v > 2.5 ? 0.35 : 0) + (T.st === 'cite' ? 0.55 : 0) + this.ligar * 0.9 + (B.puj - 1) * 1.1; const espera = lerp(5.2, 1.15, clamp(gana)); if (B.tS > espera * (d > 13 ? 0.4 : 1) && abs(off) < 0.7 && d < 70 && (this.t > (this.calma || 0) || T.st === 'cite') && this.lidiando !== false && T.st !== 'burladero') { if (T.st === 'cite') this.arranca(); else if (T.st === 'libre' && (this.r() < 0.55 || d > 7)) { d > 9 ? (this.llevar ? 0 : B.st = 'anda', B.tS = 0) : this.arranca(this.r() < 0.3 + B.sentido * 0.5); } else B.tS = 0; } break; }
      case 'anda': { th = toT; tv = d > 13 ? vmax * 0.6 : 1.5 + B.mov * 0.6; yaw = clamp(wrap(toT - B.h), -0.5, 0.5); if (d < 7.5 || B.tS > 5) { B.st = 'mira'; B.tS = 0; } break; }
      case 'embiste': case 'pase': {
        const P = this.P, usa = !B.cuerpo && (T.st === 'cite' || P); let [lx, lz] = usa ? this.lure() : [T.x, T.z]; const [nx, nz] = this.nose(); const gap = hypot(lx - nx, lz - nz); if (usa && !P) { // enfila el engaño dejando sitio al cuerpo
          const n = 0.55 + 0.45 * B.nobleza, a = T.h + T.side * PI / 2, o = clamp((gap - 0.5) * 0.09, 0, 0.3) * n; lx += sin(a) * o; lz += cos(a) * o; } if (B.vicio === 'cuela' && usa && gap < 4) { const w = P?.id === 'larga' ? 1 : P ? clamp(0.3 + 0.3 * B.sentido + 0.45 * max(0, abs(P.x) - 0.25) - (I.side === T.side ? 0.3 : 0), 0.1, 0.85) : 0.3; lx = lerp(lx, T.x, w); lz = lerp(lz, T.z, w); }
        const des = atan2(lx - B.x, lz - B.z); th = des; const off = wrap(des - B.h); yaw = clamp(off * 1.2, -0.85, 0.85); low = usa ? lerp(0.35, 0.95, clamp(1.5 - gap / 4)) * (0.55 + 0.45 * B.nobleza) : 0.55; rate = 2.1 + B.v * 0.28; tv = vmax * (usa && gap < 3 ? 0.8 : 1);
        if (P) { rate = 3 + B.nobleza * 1.8; tv = clamp(P.vl * (1 + 0.3 * clamp(P.x, -1, 1)) + (gap - 0.68) * 3.4, 1.3, vmax); if (B.vicio === 'corto' && T.p > 0.4) tv *= 0.7; if (B.vicio === 'derrote' && !P.derr && T.p > 0.4) { P.derr = true; B.toss = 1; this.emit('derrote'); if (gap < 0.85) this.enganchon(P, 0.8); P.banda *= 0.7; } }
        if (!P && usa && gap < 2.3) this.jurisdiccion(gap); if (!usa && T.st === 'burladero') { B.st = 'remata'; B.tS = 0; B.bu = T.bu; B.pega = 0; break; } if (!usa) { if (B.tS > 4.5 || (d > 4 && abs(off) > 2)) this.sale(); if (['caido'].includes(T.st)) this.sale(); } if (usa && !P && B.tS > 8) { B.st = 'mira'; B.tS = 0; } if (!P && usa && abs(off) > 1.9 && gap < 3) this.sale(); break; }
      case 'sale': { tv = vmax * lerp(0.72, this.t < (this.calma || 0) ? 0.62 : 0.42, clamp(B.tS / 1.3)); if (B.frena) tv *= lerp(1.12, 0.2, clamp(B.tS / 1.05)); th = B.hS; low = lerp(0.6, 0.2, clamp(B.tS / 0.6)); const L = (B.largo || 1) * (this.tool === 'muleta' ? 0.75 : 1); if (B.tS > 0.5 * L + 0.4) { th = toT; rate = 2.7 + B.bravura * 0.9 + this.ligar; tv = B.frena ? 0.3 : this.t < (this.calma || 0) ? 0.9 : 2.6; if (abs(wrap(toT - B.h)) < 0.35) { B.st = 'mira'; B.tS = this.ligar * 0.7; } } if (B.tS > 5) { B.st = 'mira'; B.tS = 0; } break; }
      case 'prende': case 'cornea': case 'quite': { const o = B.st === 'quite' ? this.toroQuite(B) : this.toroCogida(dt, B, T); ({ tv, th, low, yaw, rate } = o); break; }
      case 'guiado': { th = atan2(B.gx - B.x, B.gz - B.z); const g = hypot(B.gx - B.x, B.gz - B.z); tv = g > 0.4 ? min(B.gv || 3, g * 2 + 0.6) : 0; if (g <= 0.45) { th = B.gh ?? B.h; if (!B.lleg) { B.lleg = true; this.emit('llega'); } } low = B.glow || 0.1; rate = 3; break; }
      case 'entra': { th = atan2(-B.x, -(this.R + 7) - B.z); tv = B.z < -(this.R - 1) ? 3.6 : 3; low = 0.18; rate = 3; if (B.z < -(this.R + 3.2)) { B.st = 'fuera'; B.v = 0; } break; } // vuelve por la puerta de toriles
      case 'sigue': { // embebido en el capote: va detrás del vuelo y se para cuando se para la tela
        const q = B.sig || T, aq = atan2(q.x - B.x, q.z - B.z), dq = hypot(q.x - B.x, q.z - B.z); B.llama = max(0, (B.llama || 0) - dt); th = aq; const g = dq - (B.cerca || 2.75) - (B.m ? (0.06 + max(0, B.m.n - 0.05) + max(0, max(B.m.zx, B.m.az) - 1.25) * 0.5) * B.esc : 0); tv = dq > 11 && !B.llama ? 0 : g > 0.15 ? min(5.2, g * 1.9 + 0.3) : 0; low = lerp(0.75, 0.2, clamp((dq - 3) / 6)); yaw = clamp(wrap(aq - B.h), -0.7, 0.7); rate = 2.6; break; } // B.sig: el peón que lo lleva; si no, el matador; el de cuello largo o astas hacia delante se para más atrás
      case 'sujeto': { tv = 0; th = B.gh ?? B.h; yaw = B.gyaw || 0; low = B.glow ?? 0.25; rate = 0.9; break; }
      case 'quieto': { tv = 0; low = B.glow ?? 0.3; break; }
      case 'muerto': { tv = 0; B.down = 1; low = B.glow ?? 0.4; yaw = B.gyaw || 0; break; }
    }
    if (inn < 1.6 && !['guiado', 'quieto', 'sigue', 'sujeto', 'muerto', 'salida', 'remata', 'entra'].includes(B.st)) { const c = atan2(-B.x, -B.z), o = wrap(c - B.h); if (abs(o) > 1.2 && !this.P) { th = c; rate = 4; tv = min(tv, 2.5); } }
    const acc = tv > B.v ? 5 + B.mov * 5 : this.P ? 11 : 9; B.v += clamp(tv - B.v, -acc * dt, acc * dt); const tr = clamp(wrap(th - B.h) * 5, -rate, rate); B.turn = lerp(B.turn, tr, 1 - exp(-10 * dt)); B.gi = lerp(B.gi || 0, this.P ? 0 : clamp(B.turn, -2.2, 2.2), 1 - exp(-6 * dt)); if (B.st !== 'muerto') B.h = wrap(B.h + B.turn * dt); B.x += sin(B.h) * B.v * dt; B.z += cos(B.h) * B.v * dt; if (B.z > -(this.R - 1.2) || abs(B.x) > 1.4 || !['salida', 'embiste', 'entra'].includes(B.st)) this.inside(B, 1.15); B.low = low; B.yaw = lerp(B.yaw, yaw, 1 - exp(-9 * dt)); if (B.v > 3) B.energia = max(0, B.energia - dt * 0.0052 * (1.5 - B.fuerza0) * (1 + B.castigo)); else B.energia = min(1, B.energia + dt * 0.0012);
  }
  sale() { const B = this.B; B.st = 'sale'; B.tS = 0; B.hS = wrap(B.h + clamp(B.turn, -1.6, 1.6) * 0.18); B.largo = 0.6 + B.mov * 0.9; B.frena = !!(this.llevar && SUERTES[this.T.act]?.remate); if (B.frena) B.largo = 1.05; } // camino del caballo, el remate lo deja corto y parado
  jurisdiccion(gap) { const T = this.T, I = this.input, S = SUERTES[T.act]; if (T.st !== 'cite') return; if (!this.avisado) { this.avisado = true; this.emit('llegando', { mec: S.mec }); } if (S.mec === 'toque') { if (T.act === 'larga') { if (gap < 0.55) { this.B.cuerpo = true; this.B.vicio = null; this.emit('toque', { q: 0 }); } return; } if (gap < 0.55) { this.iniPase(); this.P.tocado = true; this.P.timing = 0.12; this.emit('toque', { q: 0 }); } return; } if (I.hold && gap < 2.0) { this.iniPase(); this.P.antic = max(0, gap - 1.5); } else if (gap < 0.4) { this.iniPase(); this.P.tarde = true; } }

  // ---- Pase ----
  iniPase() {
    const T = this.T, B = this.B, S = SUERTES[T.act], [nx, nz] = this.nose(), [lx, lz] = this.lure(), al = abs(wrap(atan2(T.x - B.x, T.z - B.z) - B.h)), dc = B.d0 || 5; this.avisado = false; const ideal = 3.5 + B.bravura * 5.5 * B.energia, enS = this.t - this.tUlt < 5;
    this.P = { id: T.act, mec: S.mec, dif: S.dif, val: S.val, t: 0, u: 0, x: clamp((hypot(nx - lx, nz - lz) - 1.15) * 0.55, -0.55, 0.6), vp: clamp((S.t === 'capote' ? 2.75 : 2.5) + B.mov * 0.7 - (1 - B.energia) * 0.6 - (this.st.temple - 85) * 0.012 + (B.puj - 1) * 1.4, 2, 3.7), vl: 0, brio: 0.45 + 1.1 * (1 - B.nobleza) + 0.35 * B.bravura, vL: 1, vB0: 0.25 + 0.5 * (1 - B.nobleza) + 0.2 * B.bravura, fase: this.r() * 6.28, gap0: hypot(nx - lx, nz - lz), banda: 0, n: 0, lentoN: 0, minC: 9, enganche: 0, antic: 0, timing: null, seg: 0, arr: 0, baja: 0, coloc: clamp(1.08 - al * 0.8 - (enS ? abs(dc - 3) * 0.04 : abs(dc - ideal) * 0.07), 0.15, 1), mov: this.quieto, sube: false, quite: 0, dc }; this.P.vl = clamp(B.v, this.P.vp, 4.6); T.st = 'pase'; T.tS = 0; T.p = 0; B.st = 'pase'; this.emit('pase', { id: T.act });
  }
  enganchon(P, k = 1) { P.enganche += k; this.emit('enganchon'); this.B.aprendido = clamp(this.B.aprendido + 0.02); }
  pase(dt) {
    const P = this.P, T = this.T, B = this.B, I = this.input, S = SUERTES[P.id], as = this.dif.ayuda; P.t += dt; const [nx, nz] = this.nose(), [lx, lz] = this.lure(), gap = hypot(nx - lx, nz - lz); P.gap = gap;
    // Temple: x es la tensión entre engaño y toro. 0 = embebido, + = se va la tela, - = la alcanza.
    // Mantener acelera la mano y soltar la frena; el toro empuja a tirones según su brío.
    const man = S.mec !== 'toque'; if (man) { P.u = clamp(P.u + (I.hold ? 5.2 : -5.2) * dt, -1.1, as > 0.8 && P.x > 0.15 ? 0.45 : 1.15); P.x += (P.u * 1.9 + P.brio * sin(P.t * 4.2 + P.fase)) * dt - P.x * as * 1.5 * dt; } else P.x += ((1 - (P.timing ?? 0.3)) * (P.gap0 > 1 ? 0.9 : -0.9)) * dt;
    const g2 = I.side && man ? I.side * T.side : 0; T.rad = clamp(T.rad + g2 * 0.7 * dt, 0.92, 1.5); T.handY = lerp(T.handY, P.mec === 'temple' ? 0.78 : 0.88, 1 - exp(-3 * dt));
    P.vl = lerp(P.vl, P.vp, 1 - exp(-3.2 * dt)); const w0 = P.vl / this.porRad() * (B.vicio === 'corto' && T.p > 0.4 ? 0.68 : 1); T.theta += w0 * (1 + 0.42 * clamp(P.x, -1.4, 1.6)) * dt; T.p = clamp((T.theta - TH0) / (TH1 - TH0)); const W = 0.3 * this.dif.banda * (0.72 + this.st.temple / 320); P.W = W;
    if (P.t > 0.1) { P.n += dt; P.banda += clamp(1.55 - abs(P.x) / W * 0.75) * dt; P.lentoN += clamp((4.6 - B.v) / 2) * dt; const f = cos(wrap(atan2(lx - B.x, lz - B.z) - B.h)); if (f > 0.35 && gap < 2) P.seg = T.p; }
    if ((P.x < -0.85 || (gap < 0.05 && P.t > 0.35)) && P.t > 0.2 && !(P.eT > this.t)) { this.enganchon(P, 0.5); P.eT = this.t + 0.4; }
    const c = this.holgura(); P.minC = min(P.minC, c);
    if (S.mec === 'subir' && (I.up || (as > 0.7 && T.p > 0.6)) && T.p > 0.35 && !P.sube) { P.sube = true; P.timing = clamp(1.1 - abs(T.p - 0.6) * 2.2); this.emit('toque', { q: P.timing }); }
    if (S.mec === 'soltar' && P.timing === null && !I.hold && P.t > 0.15) { P.timing = clamp(1.12 - abs(T.p - 0.72) * 2.8); this.emit('toque', { q: P.timing }); }
    if ((gap > 2.6 || P.x > 1.55) && P.t > 0.25) return this.finPase(true); if (T.p >= 1) return this.finPase(false); if (P.t > 5.5) return this.finPase(true);
  }
  holgura() { const T = this.T, B = this.B, k = B.esc, s = clamp((T.x - B.x) * sin(B.h) + (T.z - B.z) * cos(B.h), -1.25 * k, 0.9 * k); const [nx, nz] = this.nose(); return min(hypot(T.x - B.x - sin(B.h) * s, T.z - B.z - cos(B.h) * s) - 0.36 * k, hypot(T.x - nx, T.z - nz) - 0.3) - 0.2; }
  finPase(roto) {
    const P = this.P, T = this.T, B = this.B, S = SUERTES[P.id], st = this.st, n = (k) => st[k] / 100; this.P = null; const f = P.n > 0.05 ? P.banda / P.n : 0, ln = P.n > 0.05 ? P.lentoN / P.n : 0, tm = P.timing ?? (S.mec === 'temple' ? null : 0.25);
    const v = {}, C = clamp; let base = tm === null ? f : S.mec === 'toque' ? tm : f * 0.6 + tm * 0.4; if (P.tarde) base *= 0.55; v.temple = 10 * C(base * (0.8 + 0.08 * ln) + 0.12 * n('temple') * base); v.mando = 10 * C((P.seg * (roto ? 0.55 : 0.82) + 0.12 * n('mando') * P.seg) * (0.55 + 0.45 * base)); v.colocacion = 10 * C(P.coloc * 0.82 + 0.14 * n('colocacion')); const mc = P.minC; v.distancia = 10 * C(mc < 0.02 ? 0.6 : mc < 0.42 ? 1 : 1 - (mc - 0.42) * 1.05, 0.1); v.profundidad = 10 * C((P.seg * 0.5 + ln * 0.22 + (S.mec === 'temple' ? 0.1 : 0) + 0.1 * n('arte')) * (roto ? 0.6 : 1)); v.limpieza = 10 * C(1 - P.enganche * 0.42 - (P.tarde ? 0.15 : 0)); v.estetica = 10 * C(0.52 * base + 0.32 * n('arte') + 0.16 * C(this.quieto / 2) - P.enganche * 0.12); const gapT = this.t - this.tUlt; const enS = gapT < 6.5 && this.serie.length > 0; v.continuidad = 10 * C(enS ? 1 - max(0, gapT - 3.4) * 0.16 : 0.45); let q = v.temple * 0.38 + v.mando * 0.14 + v.colocacion * 0.07 + v.distancia * 0.1 + v.profundidad * 0.1 + v.limpieza * 0.1 + v.estetica * 0.07 + v.continuidad * 0.04;
    const rep = this.pases.slice(-7).filter((p) => p.id === P.id).length; if (S.remate) q *= this.serie.length >= 2 ? 1.05 : 0.86; else if (rep > 5) q *= 0.94; if (roto && P.seg < 0.35) q *= 0.5; q = C(q * (0.93 + S.dif * 0.12), 0, 10);
    const bueno = q >= 4; const pz = { id: P.id, n: S.n, t: S.t, q, v, minC: mc, tm: this.t, lim: P.enganche === 0 }; this.pases.push(pz); this.tUlt = this.t; this.ultLado = T.side; if (S.mano || ['pecho', 'cambio'].includes(P.id)) this.ultMano = P.id === 'cambio' ? -T.side : T.side; this.serie.push(pz); const peso = S.val * (q - 4.4) * (enS ? 1.18 : 0.9) * (S.remate && this.serie.length > 3 ? 1.45 : 1) * (0.85 + st.popularidad / 600); this.emocion = C(this.emocion + peso * (peso > 0 ? 0.5 * max(0.12, 1.15 - this.emocion / 95) : 1.1), 0, 100); this.emit('valor', { pz, serie: this.serie.length, ole: bueno });
    this.ligar = C(q / 10 * 0.8 + B.bravura * 0.3 - 0.2); const nT = this.serie.length, aire = this.tandas && S.t === 'muleta' && ((S.remate && nT >= 3) || nT >= 8); if (S.remate || aire) { this.serieFin(!!S.remate); this.ligar = 0; } B.aprendido = C(B.aprendido + (q < 4 ? 0.035 : 0.004) * B.sentido * 2); B.energia = max(0, B.energia - 0.021 * (1.45 - B.fuerza0) * (1 + B.castigo * 0.8)); if (roto && P.x > 1.5 && P.seg < 0.75 && this.r() < 0.35 + B.sentido * 0.5) { B.st = 'mira'; this.arranca(true); B.tS = 0.2; } else this.sale(); { const g = giroDe(P.id, T.side, T.p); T.vg += g; T.h = wrap(T.h + g); } T.st = 'recupera'; T.tS = 0; T.q = 0; if (aire && B.st === 'sale') this.respiro(nT, !!S.remate);
  }
  // Entre tanda y tanda se separan: el toro sale largo y toma aire y el torero se va andando, hasta que vuelve a su cara
  respiro(n, rem) { const B = this.B, T = this.T; this.calma = this.t + 7; B.largo = 4.2; B.energia = min(1, B.energia + 0.03); T.paseo = 3.2; this.cola = null; this.emit('respiro', { n, rem }); }
  serieFin(rem) { if (this.serie.length >= 2) { const m = this.serie.reduce((a, p) => a + p.q, 0) / this.serie.length, s = { n: this.serie.length, q: m, rem: !!rem, t0: this.serie[0].tm, t1: this.t }; this.series.push(s); this.emit('serie', s); if (m > 5.5 && s.n >= 3) this.emocion = clamp(this.emocion + s.n * (m - 4.5) * (rem ? 0.42 : 0.18) * max(0.1, 1.1 - this.emocion / 100), 0, 100); } this.serie = []; }

  // ---- Torero ----
  torero(dt) {
    const T = this.T, B = this.B, I = this.input; T.tS += dt; T.inv = max(0, T.inv - dt); const toB = atan2(B.x - T.x, B.z - T.z), d = this.dist, m = min(1, hypot(I.mx, I.mz)); T.back = false; let tv = 0;
    if (T.st === 'pase') { this.pase(dt); this.quieto += dt; T.v = 0; T.look = 0; return; }
    if (T.st === 'recupera') { const F = SUERTES[T.act]?.fin || 0; if (F) T.q = clamp(T.tS / F); if (T.tS < F) { if (B.st !== 'embiste') T.h = wrap(T.h + wrap(toB - T.h) * (1 - exp(-(F > 0.6 ? 1.6 : 4.5) * smoothstep(T.tS / 0.3) * dt))); T.v = 0; this.inside(T, 0.55); return; } T.q = 0; if (T.tS > 0.28) { T.p = 0; const k = 1 - exp(-6 * dt); T.h = wrap(T.h + wrap(toB - T.h) * k); } if (T.tS > 0.55) { T.st = 'libre'; const c = this.cola; this.cola = null; const id = c && this.t - c.t < 2 ? c.id : null; const prev = T.act; T.act = null; T.theta = TH0; if (id) this.suerte(id); else if (I.sigue === prev && SUERTES[prev]?.mec === 'temple' && !T.paseo) this.suerte(prev); } if (m > 0.3 && T.tS > 0.35) { T.st = 'libre'; T.act = null; T.theta = TH0; } }
    if (T.st === 'cite') { const k = 1 - exp(-5 * dt); T.h = wrap(T.h + wrap(toB - T.h) * (d > 2.6 || B.st !== 'embiste' ? k : 0)); T.v = 0; if (m > 0.15) { const s = 0.95; tv = T.act === 'larga' ? 0 : s * m; T.x += I.mx * tv * dt; T.z += I.mz * tv * dt; T.v = tv; this.quieto = 0; if (I.run && T.act !== 'larga') { T.st = 'libre'; T.act = null; } } else this.quieto += dt; }
    else if (T.st === 'libre') { const vm = I.run ? 6 : B.st === 'embiste' || this.llevar ? 2.8 : 2.1; tv = vm * m; T.v += clamp(tv - T.v, -20 * dt, 18 * dt); if (m > 0.1) { const a = atan2(I.mx, I.mz); T.x += I.mx / max(m, 0.001) * T.v * dt; T.z += I.mz / max(m, 0.001) * T.v * dt; const near = d < 9 && !I.run, back = near && cos(wrap(a - toB)) < -0.2; T.back = back; const f = near ? toB + clamp(wrap(a - toB), -0.6, 0.6) * (back ? 0 : 1) : a; T.h = wrap(T.h + wrap(f - T.h) * (1 - exp(-10 * dt))); this.quieto = 0; T.paseo = 0; } else if (T.paseo > 0 && B.st !== 'embiste') { T.paseo -= dt; const cen = atan2(-T.x, -T.z), a = hypot(T.x / this.ex, T.z) > this.R - 6 ? cen : wrap(toB + PI); T.v = lerp(T.v, 1.4, 1 - exp(-4 * dt)); T.h = wrap(T.h + wrap(a - T.h) * (1 - exp(-3.5 * dt))); T.x += sin(T.h) * T.v * dt; T.z += cos(T.h) * T.v * dt; } else { T.v = max(0, T.v - 14 * dt); if (d < 16) T.h = wrap(T.h + wrap(toB - T.h) * (1 - exp(-4 * dt))); this.quieto += dt; } T.look = clamp(wrap(toB - T.h), -1, 1); }
    else if (T.st === 'adorno') { T.p = clamp(T.tS / 3); T.v = 0; if (this.desp.pel && T.tS > 1.5) { this.desp.pel = false; this.arranca(true); T.st = 'libre'; T.act = null; this.emit('aviso', { m: '¡Se arranca!' }); } else if (T.tS >= 3) { T.st = 'libre'; T.act = null; T.p = 0; const q = clamp(4.2 + this.desp.dom * 5 + this.st.valor / 100 - (this.pases.filter((p) => p.id === 'desplante').length) * 2.2, 1, 9.5), z = {}; for (const c of CATS) z[c] = q; const pz = { id: 'desplante', n: 'Desplante', t: 'muleta', q, v: z, minC: 1, tm: this.t, lim: true }; this.pases.push(pz); this.emocion = clamp(this.emocion + (q - 4) * 2, 0, 100); this.emit('valor', { pz, serie: 0, ole: q > 5 }); } }
    else if (T.st === 'burladero') return this.pasoBurladero(dt); else if (T.st === 'susto') this.pasoSusto(dt); else if (T.st === 'caido') this.pasoCaido(dt); else if (T.st === 'levantar') this.pasoLevantar();
    this.inside(T, 0.55); this.tablas(T, 0.24);
  }
  step(dt) {
    this.t += dt; const sub = Math.ceil(dt / 0.0125), h = dt / sub; for (let i = 0; i < sub; i++) { this.bull(h); this.torero(h); if (['caido', 'levantar'].includes(this.T.st) && ['embiste', 'pase', 'mira', 'anda', 'parado'].includes(this.B.st)) { this.B.st = 'cornea'; this.B.tS = 0; } this.colision(h); this.cuadrilla(h); this.colision(h); }
    this.emocion = max(0, this.emocion - dt * (this.t - this.tUlt > 9 ? 0.5 : 0.12)); if (this.serie.length && this.t - this.tUlt > 7) this.serieFin();
  }
  // ---- Nota de la faena: siempre la misma para la misma actuación ----
  nota(estocada = null) {
    const ps = this.pases, m = {}, w = (p) => SUERTES[p.id].val * (p.t === 'muleta' ? 1.25 : 0.75); const W = ps.reduce((a, p) => a + w(p), 0) || 1; for (const c of CATS) m[c] = ps.reduce((a, p) => a + p.v[c] * w(p), 0) / W; const dis = new Set(ps.filter((p) => p.q > 4).map((p) => p.id)).size; m.variedad = 10 * clamp(dis / 9); m.conexion = clamp(this.emocion / 9.2, 0, 10); const q = ps.reduce((a, p) => a + p.q * w(p), 0) / W, vol = clamp(ps.filter((p) => p.q > 4).length / 20), lig = clamp(this.series.filter((s) => s.n >= 3 && s.q > 5).length / 4);
    let nota = ps.length ? (q * 0.6 + m.conexion * 0.2 + m.variedad * 0.09 + lig * 10 * 0.11) * (0.42 + 0.58 * vol) - this.cogidas * 0.25 - min(0.4, this.sustos * 0.05) - (this.avisos || 0) * 0.35 : 0; nota = clamp(nota, 0, 10); const total = estocada === null ? nota : clamp(nota * 0.76 + estocada * 0.24, 0, 10); return { cats: m, faena: nota, total, estocada, pases: ps.length, series: this.series.length, mejor: ps.reduce((a, p) => (p.q > (a?.q || 0) ? p : a), null) };
  }
}
Object.assign(Lidia.prototype, Contacto, Salida);
// Trofeos deterministas en función de la nota, la espada y la exigencia de la plaza
export function trofeos(n, plaza, intentos = 1) {
  const u = (plaza.exig - 60) / 100, t = n.total, e = n.estocada ?? 0; let or = 0, rabo = false, pet = false; if (e >= 3.5 && intentos <= 2) { if (t >= 6.2 + u) pet = true; if (t >= 6.5 + u) or = 1; if (t >= 7.7 + u && intentos === 1) or = 2; if (t >= 8.9 + u * 0.6 && e >= 7.5 && intentos === 1) { or = 2; rabo = true; } } const res = rabo ? 'Dos orejas y rabo' : or === 2 ? 'Dos orejas' : or === 1 ? 'Una oreja' : pet ? 'Vuelta al ruedo tras petición' : t >= 5.2 ? 'Ovación con saludos' : t >= 4 ? 'Palmas' : t >= 2.6 ? 'Silencio' : 'Pitos'; return { orejas: or, rabo, peticion: pet || or > 0, res };
}
// Resultado simulado (determinista por semilla) de un compañero de cartel
export function simularActuacion(torero, toro, plaza, r) { // un toro de bandera en buenas manos se indulta también en el turno de otro
  const s = torero.st, hab = (s.tecnica * 0.2 + s.temple * 0.24 + s.valor * 0.14 + s.mando * 0.18 + s.colocacion * 0.1 + s.arte * 0.14) / 10, mat = toro ? (toro.nobleza * 0.45 + toro.bravura * 0.35 + toro.movilidad * 0.2 - toro.sentido * 0.12) / 100 : 0.7; const faena = clamp(hab * (0.42 + 0.58 * mat) + (r() + r() - 1) * 1.7, 0.5, 9.9), est = clamp(4.5 + (r() + r()) * 2.9 - 0.4, 0, 10); const total = clamp(faena * 0.76 + est * 0.24, 0, 10), n = { faena, total, estocada: est }; if (toro && plaza.cat <= 2 && deBandera(toro) && faena >= 8.2) return { ...n, total: Math.max(total, faena), orejas: 2, rabo: faena >= 8.5, peticion: true, indulto: true, res: 'Indulto, dos orejas y rabo simbólicos'.replace(faena >= 8.5 ? '' : ' y rabo', '') }; return { ...n, ...trofeos(n, plaza, est < 4 ? 2 : 1) };
}
// Piloto automático: se usa en «Presenciar» y en las pruebas
export class Piloto {
  constructor(L, hab = 0.85) { this.L = L; this.hab = hab; this.t = 0; this.n = 0; this.r = semilla(77); }
  // Si el toro se le arranca de largo sin citar, lo recibe con la primera suerte de la lista
  step(dt, lista) {
    const L = this.L, I = L.input, T = L.T, B = L.B; this.t -= dt; I.mx = I.mz = 0; I.run = false; I.up = false; I.side = 0; if (T.st === 'burladero') { if (!T.ruta && B.st === 'salida' && B.tT > 9 && (this.t < 0)) L.salirBurladero(); return; }
    if (L.P) { const P = L.P, S = SUERTES[P.id], g = P.gap ?? 1; if (P !== this.uP) { this.uP = P; this.e = (this.r() - 0.5) * 2 * (1 - this.hab); } if (S.mec === 'soltar') I.hold = T.p < 0.7 + (this.e || 0) * 0.4; else I.hold = this.fijo || P.x + P.u * 0.32 < this.e * 1.1 + 0.02; if (B.vicio === 'cuela' && this.hab > 0.4) I.side = T.side; if (S.mec === 'subir') { I.up = T.p > 0.58; } if (S.mec === 'toque' && !P.tocado && g < 1.05) L.toque(); return; } I.hold = !!this.fijo; if (T.paseo > 0 && T.st === 'libre') return;
    if (T.st === 'cite') { const [nx, nz] = L.nose(), [lx, lz] = L.lure(), g = hypot(nx - lx, nz - lz), S = SUERTES[T.act]; if (B.st === 'embiste' && !B.cuerpo) { if (S.mec === 'toque') { if (g < 1.08 + (this.e || 0)) L.toque(); } else I.hold = this.fijo || g < 1.35 + (this.e || 0) * 0.8; } else if (this.t <= 0 && ['mira', 'parado', 'anda'].includes(B.st)) { this.t = 1.1; L.toqueCite(); if (L.dist > 9) { L.soltarCite(); } } return; }
    if (T.st !== 'libre' || ['cornea', 'prende', 'quite'].includes(B.st)) return; const d = L.dist, a = atan2(B.x - T.x, B.z - T.z); if (B.st === 'embiste' && B.cuerpo) { L.suerte(lista[0]); B.cuerpo = this.r() > 0.75; return; } if (B.st === 'embiste' && d < 7.5 && this.r() < this.hab + 0.05) { L.suerte(lista[0]); return; } if (['salida', 'fuera', 'remata'].includes(B.st)) { const q = hypot(T.x, T.z); if (B.st === 'salida' && q > L.R * 0.62) { I.mx = -T.x / q; I.mz = -T.z / q; } return; } const opt = L.serie.length ? 3.2 : 5.5; if (d > opt + 1.5) { I.mx = sin(a) * 0.9; I.mz = cos(a) * 0.9; } else if (d < 2) { I.mx = -sin(a); I.mz = -cos(a); } else if (['mira', 'parado', 'anda', 'sale'].includes(B.st) && this.t <= 0) { const s = L.serie.length; const id = s >= 5 ? lista[lista.length - 1] : lista[Math.floor(this.n / 6) % (lista.length - 1)]; this.n++; this.t = 0.5; L.suerte(id); }
  }
}
