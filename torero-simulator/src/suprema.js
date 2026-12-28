// La suerte suprema: cuadrar al toro, perfilarse en corto, entrar a matar a cámara lenta y esperar a que doble.
// Se mezcla en DireccionLidia (lidia.js).
import * as THREE from 'three';
import { clamp, lerp, damp, smooth } from './rig.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, atan2, hypot, PI, abs, min, max, sign } = Math;
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const D0 = 2.75; // del centro del toro al torero perfilado: poco más de un metro del hocico
const VUELO = 1.15, CRUCE = 0.36, HIERE = 0.5; // segundos que dura el viaje, y cuándo se vacía al toro y llega la espada
const LENTO = 0.2; // velocidad del tiempo durante la entrada
const CRUZ = v3(-0.03, 1.29, 0.3), HOJA = v3(0.04, -0.52, -0.85); // la cruz, y por dónde va la hoja, medidas sobre la malla del toro
export const VISTAS = { tercera: 'Tercera persona', primera: 'Primera persona' };

export const Suprema = {
  iniMatar(otra) {
    const S = this.sim, T = S.T, B = S.B, A = this.app; if (!otra) { S.serieFin(); S.setTool('muleta'); this.musicaOff(); this.kq = null; } A.tor.setTool('muleta'); A.tor.swordOff = false; A.marca(null); this.aceroOn = true; this.silencio = 1; this.lento = 1; S.psFijo = false; S.lidiando = false; S.P = null; this.clavada = null; A.acero(null);
    Object.assign(T, { st: 'matar', act: 'igualar', side: 1, p: 1, paseo: 0, back: false, look: 0, theta: 0.6 }); Object.assign(B, { st: 'sujeto', gh: B.h, gyaw: 0, glow: 0.4, pies: 0, tamb: 0 }); if (S.inside(B, 3.6)) this.corte = true; if (S.dist > 12) { T.x = B.x + sin(B.h) * 5; T.z = B.z + cos(B.h) * 5; A.tor.yaw = null; this.corte = true; }
    const c = (S.r() < 0.5 ? -1 : 1) * (0.65 + 0.45 * S.r()); this.k = { paso: 0, t: 0, c, m: c, uT: -9, n: 0, mal: 0, val: [], ax: 0.3, ay: 0.2, px: 0, py: 0, cr: 0, f1: S.r() * 6, f2: S.r() * 6, late: 0 }; this.cam = null; this.ui('matar', this.k); this.ui('modo', { gordo: 'Tocar', ter: '', guia: '', pulso: false }); if (!otra) this.di('Cuádralo: que junte las manos', 'oro');
  },
  // Una sola orden para toda la suerte; cada momento le da su sentido
  estoque() { const k = this.k; if (!k) return; if (k.paso === 0) this.tocar(); else if (k.paso === 1) this.entrar(); else if (k.paso === 2) this.cruzar(); else if (k.paso === 3 && k.t > 1.2) k.t = max(k.t, k.T1 + 2.2); },
  cambiaVista() { const j = this.app.save.ajustes; j.vistaMatar = j.vistaMatar === 'primera' ? 'tercera' : 'primera'; this.app.guarda(); if (this.k && this.k.paso < 3) this.corte = true; this.ui('msg', VISTAS[j.vistaMatar], ''); this.ui('modo', { ter: this.k?.paso ? this.otraVista() : '' }); },
  otraVista() { return this.app.save.ajustes.vistaMatar === 'primera' ? 'Ver en tercera' : 'Ver en primera'; },
  // Toque de muleta: el toro adelanta la mano retrasada. Si se le toca antes de que asiente, se descompone
  tocar() { const k = this.k, S = this.sim; if (!k.cerca) return; const dt = k.t - k.uT; k.uT = k.t; k.n++; this.a.tela(); if (dt < 0.6) { k.mal++; k.m = clamp(k.c + (sign(k.c) || 1) * 0.4, -1.1, 1.1); this.di('Despacio: déjalo asentarse'); return; } const s = sign(k.m) || 1; k.m -= s * (0.55 + 0.35 * S.r()); if (abs(k.m) < 0.2) k.m = 0; },
  perfilar() { const k = this.k; k.paso = 1; k.t = 0; k.val[0] = clamp(1.05 - max(0, k.n - 2) * 0.07 - k.mal * 0.12, 0.45, 1.05); this.ui('matar', k); this.ui('modo', { gordo: 'Entrar', ter: this.otraVista(), pulso: true }); this.di('Cuadrado. Perfílate', 'oro'); },
  entrar() {
    const k = this.k; if (k.t < 0.7) return; const e = hypot(k.ax, k.ay); k.val[1] = clamp(1.1 - e / 0.27) * (k.t < 1.4 ? 0.85 : 1); this.intentos++; k.paso = 2; k.t = 0; this.ui('matar', k); this.ui('modo', { gordo: 'Cruzar', ter: '', pulso: false });
  },
  cruzar() { const k = this.k, u = k.t / VUELO; if (k.cp !== undefined || u < 0.1 || u > HIERE) return; k.cp = u; k.val[2] = clamp(1.1 - abs(u - CRUCE) / (0.17 * (0.7 + 0.3 * this.sim.dif.banda))); this.a.tela(); this.ui('cruce', k.val[2]); },
  cruz(out) { return this.app.bull.point('chest', CRUZ, out); },
  hoja(out) { const g = this.app.bull.rig.b.chest; return out.copy(HOJA).applyQuaternion(g.mq).applyQuaternion(this.app.bull.group.quaternion).normalize(); },
  matarStep(d) {
    const S = this.sim, B = S.B, T = S.T, k = this.k, I = S.input; k.t += d;
    if (T.f || ['caido', 'levantar', 'susto'].includes(T.st)) { this.lento = 1; k.paso = 9; T.y = 0; return; } if (k.paso === 9) { if (T.st === 'libre' && !['prende', 'cornea', 'quite'].includes(B.st)) this.iniMatar(true); return; }
    this.lento = damp(this.lento, k.paso === 2 ? (k.t / VUELO < 0.6 ? LENTO : k.t / VUELO < 0.85 ? 0.45 : 1) : 1, k.paso === 2 ? 30 : 6, d); if (k.paso === 1 || k.paso === 2) { k.late -= d; if (k.late <= 0) { k.late = k.paso === 2 ? 0.17 : 0.86 - min(0.2, k.t * 0.03); this.a.latido(k.paso === 2 ? 1 : 0.6); } }
    if (k.paso === 0) return this.igualar(d, k, B, T, S); if (k.paso === 1) return this.apunta(d, k, B, T, S, I); if (k.paso === 2) return this.volapie(d, k, B, T, S); if (k.paso === 3) return this.dobla(d, k, B, T, S);
    if (k.paso === 4) { const a = B.h; S.ve(T, B.x + sin(a) * 3.4 - cos(a) * 2.6, B.z + cos(a) * 3.4 + sin(a) * 2.6, 3, d, atan2(B.x - T.x, B.z - T.z)); T.act = 'igualar'; T.p = 1; B.gyaw = damp(B.gyaw, 0, 3, d); B.glow = 0.4; if (k.t > 1.6) { if (this.intentos >= 5) { this.di('Suenan los avisos', 'mal'); this.estoc = 1; this.ir('fin'); return; } this.di('Vuelve a cuadrarlo'); this.iniMatar(true); } }
  },
  igualar(d, k, B, T, S) {
    const a = atan2(T.x - B.x, T.z - B.z), L = D0 + 0.35, l = S.ve(T, B.x + sin(a) * L, B.z + cos(a) * L, 2, d, a + PI), o = wrap(a - B.h); if (abs(o) > 0.12) B.gh = a; k.cerca = l < 0.35 && abs(o) < 0.5; T.act = l < 0.6 ? 'igualar' : null; T.p = clamp((k.t - k.uT) / 0.55); T.look = 0; k.c = damp(k.c, k.m, 5, d); B.pies = k.c; B.gyaw = 0.25 * sin(k.t * 0.8) * (T.p < 1 ? 0 : 1); B.glow = 0.4 + 0.25 * (1 - T.p);
    if (this.auto && k.cerca && k.t - k.uT > 1) this.tocar(); this.ui('matarM', k); if (k.cerca && k.m === 0 && abs(k.c) < 0.06 && k.t - k.uT > 0.6) this.perfilar();
  },
  apunta(d, k, B, T, S, I) { // en silencio, con la espada montada: el pulso se asienta y, si se tarda, se va
    const a = B.h, x = B.x + sin(a) * D0 - cos(a) * 0.2, z = B.z + cos(a) * D0 + sin(a) * 0.2; S.ve(T, x, z, 1.1, d, atan2(B.x - T.x, B.z - T.z)); T.act = 'perfilar'; T.p = smooth(0, 1.6, k.t); T.look = 0; B.gh = B.h; B.pies = damp(B.pies, 0, 4, d); B.glow = 0.5; B.gyaw = 0.05 * sin(k.t * 0.9);
    const mx = this.auto ? 0 : I.mx, mz = this.auto ? 0 : I.mz, amp = (this.auto ? 0.13 : 0.27) * (this.o.dificultad === 'figura' ? 1.25 : this.o.dificultad === 'novillero' ? 0.72 : 1) * (1.45 - S.st.valor / 200) * (lerp(1, 0.4, smooth(0.2, 2.6, k.t)) + 0.7 * smooth(5, 9, k.t)), t = k.t, w = (f, p) => (sin(t * f + p) + 0.5 * sin(t * f * 1.73 + p * 2)) / 1.3, fx = sin(T.h), fz = cos(T.h); k.px = clamp((k.px + (-mx * fz + mz * fx) * 0.55 * d) * (1 - 0.35 * d), -0.4, 0.4); k.py = clamp((k.py + (mx * fx + mz * fz) * 0.55 * d) * (1 - 0.35 * d), -0.4, 0.4); k.ax = amp * w(1.35, k.f1) + k.px; k.ay = amp * 0.8 * w(1.05, k.f2) + k.py;
    if (this.auto && k.t > 1.9 && hypot(k.ax, k.ay) < 0.08 + 0.25 * (1 - (this.o.hab ?? 0.85))) this.entrar(); if (k.t > 11) { this.di('Tardas y el toro se descuadra', 'mal'); const c = S.r() < 0.5 ? -0.6 : 0.6; Object.assign(k, { paso: 0, t: 0, m: c, c: 0, uT: -9, val: [], n: 0 }); this.ui('matar', k); this.ui('modo', { gordo: 'Tocar', ter: '', pulso: false }); }
  },
  volapie(d, k, B, T, S) { // la izquierda vacía al toro por la derecha del torero y el cuerpo pasa por encima del pitón derecho
    const u = clamp(k.t / VUELO), a = B.h, f = u < HIERE ? lerp(D0, 1.12, (u / HIERE) ** 1.3) : lerp(1.12, -1.5, ((u - HIERE) / (1 - HIERE)) ** 1.12), l = -(lerp(0.2, 0.52, smooth(0.08, 0.42, u)) + 0.55 * smooth(0.5, 0.85, u)), x = B.x + sin(a) * f + cos(a) * l, z = B.z + cos(a) * f - sin(a) * l; if (this.auto && u > CRUCE - 0.02 + (k.f1 - 3) * 0.02 * (1 - (this.o.hab ?? 0.85))) this.cruzar();
    T.v = hypot(x - T.x, z - T.z) / max(d, 1e-4); T.v = min(T.v, 5); T.x = x; T.z = z; T.h = wrap(a + PI + 0.25 * smooth(0.2, 0.5, u) * (1 - smooth(0.6, 0.9, u))); T.act = 'volapie'; T.p = u; k.cr = damp(k.cr, k.cp !== undefined && u < 0.72 ? 1 : 0, u < 0.72 ? 15 : 7, d); k.ax *= 1 - 3 * d; k.ay *= 1 - 3 * d; B.glow = lerp(0.5, 1, max(k.cr, smooth(0.2, 0.5, u) * 0.5)); B.gyaw = 0.62 * k.cr * (1 - smooth(0.8, 1, u) * 0.4); this.ui('cruza', u, CRUCE); if (u >= HIERE && !k.hit) this.hiere(k, B, T, S); if (k.paso === 2 && u >= 1) { k.paso = k.q >= 3.6 ? 3 : 4; k.t = 0; k.h0 = B.h; T.act = null; this.ui('matar', k); this.ui('modo', { gordo: k.paso === 3 ? 'Seguir' : '' }); }
  },
  hiere(k, B, T, S) {
    k.hit = true; const v = [k.val[0], k.val[1], k.val[2] ?? 0], m = v[0] * 0.2 + v[1] * 0.45 + v[2] * 0.35, mn = min(...v); let q = clamp((m * 0.7 + mn * 0.3) * 9.2 + (S.st.valor - 80) * 0.03 + (S.dominio() - 0.6) * 0.8, 0, 10); const sin_ = v[2] < 0.12; if (sin_) q = min(q, 3.2); k.q = this.kq = q; this.e.shake = 0.25; this.ui('cruza', null);
    if (sin_ && S.r() < 0.55 * S.dif.peligro) { this.di('No vacías al toro y te prende', 'mal'); this.lento = 1; T.st = 'libre'; T.act = null; const c = S.contacto(T) || { nx: 0, nz: 1, lado: -1, tipo: 'asta' }; S.cogida({ ...c, lado: -1 }, 0.55 + 0.25 * S.r()); return; }
    if (q >= 3.6) { this.a.acero(); this.app.tor.swordOff = true; this.clavada = q > 8 ? 0.09 : q > 6 ? 0.14 : 0.44; this.a.ole(clamp(q / 10)); this.di(q > 8.2 ? '¡Estocada en todo lo alto!' : q > 6 ? 'Estocada entera' : 'Media estocada', q > 6 ? 'oro' : ''); } else { this.a.filo(); this.a.uy(); this.di('Pinchazo en hueso', 'mal'); }
  },
  // Sale por el costillar, levanta la mano y los peones acuden con los capotes hasta que el toro dobla
  dobla(d, k, B, T, S) {
    if (!k.T1) { k.T1 = k.q > 8.2 ? 3 : k.q > 6 ? 4.4 : 6.4; S.psFijo = true; k.xm = B.x; k.zm = B.z; k.l0 = [T.x, T.z]; } const t = k.t, a = B.h, P = S.ps || [], cae = t > k.T1; { const a2 = k.h0, x = k.xm + sin(a2) * 0.9 - cos(a2) * 3.4, z = k.zm + cos(a2) * 0.9 + sin(a2) * 3.4, l = S.ve(T, x, z, 2.6, d, atan2(B.x - T.x, B.z - T.z)); if (l < 1.2 || t > 1.4) { T.act = 'brazo'; T.p = smooth(1, 1.7, t) * (1 - 0.0 * t); } }
    if (!cae) { // anda dos pasos tras los capotes, se para y se tambalea
      const w = t > 0.5 && t < 0.5 + min(1.8, k.T1 * 0.4); if (w) Object.assign(B, { st: 'guiado', gx: k.xm + sin(k.h0) * 1.3, gz: k.zm + cos(k.h0) * 1.3, gv: 0.95, gh: undefined }); else { B.st = 'sujeto'; B.gh = k.h0 + 0.3 * sin(t * 0.9); } B.gyaw = 0.55 * sin(t * 2); B.glow = 0.35 + 0.3 * smooth(0, k.T1, t); B.tamb = smooth(0.8, k.T1, t) * 1.2; this.ap = 0.1; }
    B.kneel = clamp((t - k.T1) / 0.8); if (t > k.T1 + 0.55) { if (B.st !== 'muerto') { B.st = 'muerto'; B.v = 0; this.a.golpe(); this.e.puff(B.x, B.z, 1.6, 18); this.ap = 1; } B.tamb = 0; } if (cae) this.ap = max(this.ap, 0.85);
    for (const [i, p] of P.entries()) { p.suelto = false; const m = atan2(B.x - p.x, B.z - p.z); p.act = null; p.back = false; p.side = i ? -1 : 1; let x, z, v = 5.6; if (i < 2) { const b = a + (i ? -0.8 : 0.8), r = cae ? 3.6 : 3; x = B.x + sin(b) * r; z = B.z + cos(b) * r; } else { const cerca = t > k.T1 + 1.5, b = a + (cerca ? 0.32 : 1.5), r = cerca ? 1.85 : 6; x = B.x + sin(b) * r; z = B.z + cos(b) * r; v = cerca ? 2.6 : 4; p.suelto = cerca; } // el tercero es el puntillero
      const l = S.ve(p, x, z, v, d, m); if (i < 2 && !cae && l < 1.6) { p.act = 'quite'; p.p = 0.45 + 0.45 * sin(t * 5.5 + i * PI); } if (i === 2 && p.suelto && l < 0.3) { k.pun = (k.pun || 0) + d; p.act = 'arrastra'; p.p = smooth(0, 0.5, k.pun) * (1 - smooth(1, 1.5, k.pun)); } S.aparta(p, 0.23, 0.05); const e = hypot(p.x - T.x, p.z - T.z) || 1; if (e < 1) { p.x += (p.x - T.x) / e * (1 - e); p.z += (p.z - T.z) / e * (1 - e); } }
    if (t > k.T1 + 4.6) { this.estoc = clamp(k.q - (this.intentos - 1) * 2.2, 0, 10); this.ir('fin'); }
  },
  // Lo que la espada y los ojos necesitan saber del toro antes de dibujar al torero
  datosMatar() {
    const k = this.k; if (this.fase !== 'matar' || !k || k.paso < 1 || k.paso > 2) return null; const c = this.cruz(_c), h = this.sim.T.h, o = this.oM = this.oM || { apunta: v3(0, 0, 0), mano: v3(0, 0, 0), cruza: 0 }; o.apunta.copy(c); o.apunta.x -= cos(h) * k.ax; o.apunta.z += sin(h) * k.ax; o.apunta.y += k.ay; const u = k.paso === 2 ? k.t / VUELO : 0; if (u > 0) o.apunta.addScaledVector(this.hoja(_h), 0.75 * smooth(0.2, HIERE, u)); this.hoja(_h); o.mano.copy(c).addScaledVector(_h, k.q !== undefined && k.q < 3.6 ? -0.8 : -0.12); o.cruza = k.cr; return k.paso === 2 ? o : { apunta: o.apunta };
  },
  visMatar() { if (this.clavada === null || this.clavada === undefined) return; const A = this.app; if (!A.bull.group.visible) { A.acero(null); return; } this.cruz(_c); this.hoja(_h); A.acero(_c.addScaledVector(_h, -this.clavada), _h, true); },
  camMatar(o) {
    const S = this.sim, T = S.T, B = S.B, k = this.k, port = innerWidth < innerHeight, A = this.app; if (!k || k.paso === 0 || k.paso === 9) { this.cM = null; return; } o.modo = 'libre'; const pri = A.save.ajustes.vistaMatar === 'primera' && !this.auto, y = this.e.orbit;
    if (k.paso < 3) {
      const h = B.h + PI, fx = sin(h), fz = cos(h), u = k.paso === 2 ? k.t / VUELO : 0, c = this.cruz(_c); if (this.cM === null) o.k = 2.6;
      if (pri) { const e = A.tor.rig.modelPoint(A.tor.rig.b.head, _o.set(0, 1.7, 0.03), _p); A.tor.group.localToWorld(e); const g = smooth(0.5, 0.95, u); o.pos = v3(e.x, e.y, e.z); o.at = v3(lerp(c.x, B.x - sin(B.h) * 2.4, g), lerp(c.y - 0.05 - 0.4 * smooth(0.12, 0.34, u), 1.05, g), lerp(c.z, B.z - cos(B.h) * 2.4, g)); o.fov = port ? 76 : 58 + 8 * smooth(0, 0.3, u); o.k = 40; if (this.cM !== 'p') { this.cM = 'p'; o.corte = true; } return; }
      if (u < 0.3 || !this.cT) this.cT = [T.x, T.z]; const [x, z] = this.cT, D = port ? 2.35 : 1.75, l = port ? 0.55 : 0.8, a = y.yaw, cx = cos(a), sx = sin(a), bx = -fx * D - fz * l, bz = -fz * D + fx * l; o.pos = v3(x + bx * cx + bz * sx, 1.8 + y.pitch + 0.2 * u, z + bz * cx - bx * sx); const g = smooth(0.35, 0.9, u); o.at = v3(lerp(c.x, B.x, g), lerp(1.3, 1.05, g), lerp(c.z, B.z, g)); o.fov = port ? 64 : 46; if (this.cM === 'p') o.corte = true; o.k = this.cM === null || k.t < 1.2 && k.paso === 1 ? 3.4 : 7; this.cM = 't'; return;
    }
    if (this.cM !== 'f') { this.cM = 'f'; o.corte = true; k.aC = B.h - 0.95; } if (k.paso === 3 && k.t > k.T1 + 2.6) { const a = T.h - 0.5; o.pos = v3(T.x + sin(a) * 2.9, 1.6, T.z + cos(a) * 2.9); o.at = v3(T.x, 1.45, T.z); o.fov = port ? 48 : 38; if (!k.cc) { k.cc = true; o.corte = true; } return; }
    const a = k.aC - k.t * 0.05, D = port ? 8.4 : 6.8, p = { x: B.x + sin(a) * D, z: B.z + cos(a) * D }; S.inside(p, 0.6); o.pos = v3(p.x, 1.75, p.z); o.at = v3(lerp(B.x, T.x, 0.35), 0.95, lerp(B.z, T.z, 0.35)); o.fov = port ? 60 : 44; o.k = 4;
  },
  // Dónde caen en pantalla la cruz y la punta de la espada
  miraMatar() { const k = this.k, E = this.e; if (this.fase !== 'matar' || k?.paso !== 1 || this.auto) return; const c = this.cruz(_c).clone(), h = this.sim.T.h, r = _p.copy(c); r.x -= cos(h) * 0.27; r.z += sin(h) * 0.27; const w = innerWidth, H = innerHeight, q = (v) => { v.project(E.cam); return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * H]; }, R = q(r), t = _o.copy(c); t.x -= cos(h) * k.ax; t.z += sin(h) * k.ax; t.y += k.ay; const P = q(t), C = q(c); this.ui('mira', C[0], C[1], max(18, hypot(R[0] - C[0], R[1] - C[1])), P[0], P[1], hypot(k.ax, k.ay) < 0.08); },
};
const _c = v3(0, 0, 0), _h = v3(0, 0, 0), _o = v3(0, 0, 0), _p = v3(0, 0, 0);
