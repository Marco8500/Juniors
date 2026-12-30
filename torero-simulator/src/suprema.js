// La suerte suprema: cuadrar al toro, perfilarse en corto, entrar a matar a cámara lenta y esperar a que doble.
// Se mezcla en DireccionLidia (lidia.js).
import * as THREE from 'three';
import { clamp, lerp, damp, smooth } from './rig.js';
import { BASTA } from './remate.js';
import { PALO } from './indulto.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, atan2, hypot, PI, abs, min, max, sign } = Math;
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const D0 = 2.75; // del centro del toro al torero perfilado: poco más de un metro del hocico
const VUELO = 1.15, CRUCE = 0.36, TOCA = 0.42, HIERE = 0.5, HONDO = 0.61; // segundos que dura el viaje; cuándo se vacía al toro, toca la punta, pasa el hueso y llega la mano al pelo
const LENTO = 0.3, HUNDE = 0.1, LARGO = 0.89; // velocidad del tiempo al entrar y mientras la hoja se va hundiendo
const HOJA = v3(0.05, -0.78, -0.62); // por dónde va la hoja respecto al toro
export const VISTAS = { tercera: 'Tercera persona', primera: 'Primera persona' };

export const Suprema = {
  iniMatar(otra) {
    const S = this.sim, T = S.T, B = S.B, A = this.app; if (!otra) { S.serieFin(); S.setTool('muleta'); this.musicaOff(); this.kq = null; } A.tor.setTool('muleta'); A.tor.swordOff = false; A.marca(null); this.aceroOn = this.ind?.simula ? 3 : true; this.silencio = 1; this.lento = 1; S.psFijo = false; S.lidiando = false; S.P = null; this.clavada = null; this.verdugo = null; this.pinchazo = false; A.acero(null); A.prepara();
    Object.assign(T, { st: 'matar', act: 'igualar', side: 1, p: 1, paseo: 0, back: false, look: 0, theta: 0.6 }); Object.assign(B, { st: 'sujeto', gh: B.h, gyaw: 0, glow: 0.4, pies: 0, tamb: 0 }); if (S.inside(B, 3.6)) this.corte = true; if (S.dist > 12) { T.x = B.x + sin(B.h) * 5; T.z = B.z + cos(B.h) * 5; A.tor.yaw = null; this.corte = true; }
    const c = (S.r() < 0.5 ? -1 : 1) * (0.65 + 0.45 * S.r()); this.k = { paso: 0, t: 0, c, m: c, uT: -9, n: 0, mal: 0, val: [], ax: 0.3, ay: 0.2, px: 0, py: 0, cr: 0, f1: S.r() * 6, f2: S.r() * 6, late: 0 }; this.cam = null; this.ui('matar', this.k); this.ui('modo', { gordo: 'Tocar', ter: '', guia: this.ind?.simula ? 'Es un simulacro: la suerte entera, pero con una banderilla' : '', pulso: false }); if (!otra) this.di('Cuádralo: que junte las manos', 'oro');
  },
  // Una sola orden para toda la suerte; cada momento le da su sentido
  estoque() { const k = this.k; if (!k) return; if (k.paso === 0) this.tocar(); else if (k.paso === 1) this.entrar(); else if (k.paso === 2) this.cruzar(); else if (k.paso === 3) this.saltaRemate(k); else if (k.paso === 5) this.golpeDesc(); },
  // Quien torea en primera persona también entra a matar en primera; si torea en tercera, manda el ajuste «Al entrar a matar»
  pri() { return this.vM ?? (this.e.modo === 'primera' || (!this.auto && this.app.save.ajustes.vistaMatar === 'primera')); },
  cambiaVista() { const j = this.app.save.ajustes, v = this.vM = !this.pri(); if (this.e.modo !== 'primera') { j.vistaMatar = v ? 'primera' : 'tercera'; this.app.guarda(); } if (this.k && (this.k.paso < 3 || this.k.paso === 5)) this.corte = true; this.ui('msg', VISTAS[v ? 'primera' : 'tercera'], ''); this.ui('modo', { ter: this.k?.paso ? this.otraVista() : '' }); },
  otraVista() { return this.pri() ? 'Ver en tercera' : 'Ver en primera'; },
  // Toque de muleta: el toro adelanta la mano retrasada. Si se le toca antes de que asiente, se descompone
  tocar() { const k = this.k, S = this.sim; if (!k.cerca) return; const dt = k.t - k.uT; k.uT = k.t; k.n++; this.a.tela(); if (dt < 0.6) { k.mal++; k.m = clamp(k.c + (sign(k.c) || 1) * 0.4, -1.1, 1.1); this.di('Despacio: déjalo asentarse'); return; } const s = sign(k.m) || 1; k.m -= s * (0.55 + 0.35 * S.r()); if (abs(k.m) < 0.2) k.m = 0; },
  perfilar() { const k = this.k; k.paso = 1; k.t = 0; k.val[0] = clamp(1.05 - max(0, k.n - 2) * 0.07 - k.mal * 0.12, 0.45, 1.05); this.ui('matar', k); this.ui('modo', { gordo: 'Entrar', ter: this.otraVista(), pulso: true }); this.di('Cuadrado. Perfílate', 'oro'); },
  entrar() {
    const k = this.k; if (k.t < 0.7) return; const e = hypot(k.ax, k.ay); k.val[1] = clamp(1.1 - e / 0.27) * (k.t < 1.4 ? 0.85 : 1); this.intentos++; k.paso = 2; k.t = 0; this.ui('matar', k); this.ui('modo', { gordo: 'Cruzar', ter: '', pulso: false });
  },
  cruzar() { const k = this.k, u = k.t / VUELO; if (k.cp !== undefined || u < 0.1 || u > HIERE) return; k.cp = u; k.val[2] = clamp(1.1 - abs(u - CRUCE) / (0.17 * (0.7 + 0.3 * this.sim.dif.banda))); this.a.tela(); this.ui('cruce', k.val[2]); this.ui('modo', { gordo: '' }); },
  cruz(out) { return this.app.bull.punto('chest', this.app.bull.cruz, out); },
  hoja(out) { const g = this.app.bull.rig.b.chest; return out.copy(HOJA).applyQuaternion(g.mq).applyQuaternion(this.app.bull.group.quaternion).normalize(); },
  matarStep(d) {
    const S = this.sim, B = S.B, T = S.T, k = this.k, I = S.input; k.t += d;
    if (T.f || ['caido', 'levantar', 'susto'].includes(T.st)) { this.lento = 1; k.paso = 9; T.y = 0; return; } if (k.paso === 9) { if (T.st === 'libre' && !['prende', 'cornea', 'quite'].includes(B.st)) this.iniMatar(true); return; }
    this.lento = damp(this.lento, k.paso === 2 ? (k.t / VUELO < TOCA - 0.03 ? LENTO : k.t / VUELO < HONDO + 0.02 ? HUNDE : k.t / VUELO < 0.85 ? 0.4 : 1) : k.sub === 'golpe' ? 0.4 : 1, k.paso === 2 || k.sub === 'golpe' ? 30 : 6, d); if (k.paso === 1 || k.paso === 2) { k.late -= d; if (k.late <= 0) { k.late = k.paso === 2 ? 0.17 : 0.86 - min(0.2, k.t * 0.03); this.a.latido(k.paso === 2 ? 1 : 0.6); } }
    if (k.paso === 0) return this.igualar(d, k, B, T, S); if (k.paso === 1) return this.apunta(d, k, B, T, S, I); if (k.paso === 2) return this.volapie(d, k, B, T, S); if (k.paso === 3) return this.dobla(d, k, B, T, S); if (k.paso === 5) return this.descabella(d, k, B, T, S, I);
    if (k.paso === 4) { const a = B.h; S.ve(T, B.x + sin(a) * 3.4 - cos(a) * 2.6, B.z + cos(a) * 3.4 + sin(a) * 2.6, 3, d, atan2(B.x - T.x, B.z - T.z)); T.act = 'igualar'; T.p = 1; B.gyaw = damp(B.gyaw, 0, 3, d); B.glow = 0.4; if (k.t > 1.6) { if (this.intentos >= 5) { this.di('Suenan los avisos', 'mal'); this.estoc = 1; this.ir('fin'); return; } this.di('Vuelve a cuadrarlo'); this.iniMatar(true); } }
  },
  igualar(d, k, B, T, S) {
    const a = atan2(T.x - B.x, T.z - B.z), L = D0 + 0.35, l = S.ve(T, B.x + sin(a) * L, B.z + cos(a) * L, 2, d, a + PI), o = wrap(a - B.h); if (abs(o) > 0.12) B.gh = a; k.cerca = l < 0.35 && abs(o) < 0.5; T.act = l < 0.6 ? 'igualar' : null; T.p = clamp((k.t - k.uT) / 0.55); T.look = 0; k.c = damp(k.c, k.m, 5, d); B.pies = k.c; B.gyaw = 0.25 * sin(k.t * 0.8) * (T.p < 1 ? 0 : 1); B.glow = 0.4 + 0.25 * (1 - T.p);
    if (this.auto && k.cerca && k.t - k.uT > 1) this.tocar(); this.ui('matarM', k); if (k.cerca && k.m === 0 && abs(k.c) < 0.06 && k.t - k.uT > 0.6) this.perfilar();
  },
  apunta(d, k, B, T, S, I) { // en silencio, con la espada montada: el pulso se asienta y, si se tarda, se va
    this.aparte(d); const a = B.h, x = B.x + sin(a) * D0 - cos(a) * 0.2, z = B.z + cos(a) * D0 + sin(a) * 0.2; S.ve(T, x, z, 1.1, d, atan2(B.x - T.x, B.z - T.z)); T.act = 'perfilar'; T.p = smooth(0, 1.6, k.t); T.look = 0; B.gh = B.h; B.pies = damp(B.pies, 0, 4, d); B.glow = 0.5; B.gyaw = 0.05 * sin(k.t * 0.9);
    this.pulso(d, k, T, S, I, 1);
    if (this.auto && k.t > 1.9 && hypot(k.ax, k.ay) < 0.08 + 0.25 * (1 - (this.o.hab ?? 0.85))) this.entrar(); if (k.t > 11) { this.di('Tardas y el toro se descuadra', 'mal'); const c = S.r() < 0.5 ? -0.6 : 0.6; Object.assign(k, { paso: 0, t: 0, m: c, c: 0, uT: -9, val: [], n: 0 }); this.ui('matar', k); this.ui('modo', { gordo: 'Tocar', ter: '', pulso: false }); }
  },
  // Pulso de la mano: oscila, se asienta y, si se tarda, se va. Con las direcciones se corrige
  pulso(d, k, T, S, I, f) {
    const mx = this.auto ? 0 : I.mx, mz = this.auto ? 0 : I.mz, amp = f * (this.auto ? 0.13 : 0.27) * (this.o.dificultad === 'figura' ? 1.25 : this.o.dificultad === 'novillero' ? 0.72 : 1) * (1.45 - S.st.valor / 200) * (lerp(1, 0.4, smooth(0.2, 2.6, k.t)) + 0.7 * smooth(5, 9, k.t)), t = k.t, w = (f, p) => (sin(t * f + p) + 0.5 * sin(t * f * 1.73 + p * 2)) / 1.3, E = this.e, cx = E.camAt.x - E.camPos.x, cz = E.camAt.z - E.camPos.z, cl = hypot(cx, cz) || 1, fx = cx / cl, fz = cz / cl; k.px = clamp((k.px + (-mx * fz + mz * fx) * 0.55 * d) * (1 - 0.35 * d), -0.4, 0.4); k.py = clamp((k.py + (mx * fx + mz * fz) * 0.55 * d) * (1 - 0.35 * d), -0.4, 0.4); k.ax = amp * w(1.35, k.f1) + k.px; k.ay = amp * 0.8 * w(1.05, k.f2) + k.py;
  },
  volapie(d, k, B, T, S) { // la izquierda vacía al toro por la derecha del torero y el cuerpo pasa por encima del pitón derecho
    this.aparte(d); const u = clamp(k.t / VUELO), a = B.h, f = u < HIERE ? lerp(D0, 1.22, (u / HIERE) ** 1.25) : lerp(1.22, -1.5, ((u - HIERE) / (1 - HIERE)) ** 1.25), l = -(lerp(0.2, 0.52, smooth(0.08, 0.42, u)) + 0.55 * smooth(0.5, 0.85, u)), x = B.x + sin(a) * f + cos(a) * l, z = B.z + cos(a) * f - sin(a) * l; if (this.auto && u > CRUCE - 0.02 + (k.f1 - 3) * 0.02 * (1 - (this.o.hab ?? 0.85))) this.cruzar();
    T.v = hypot(x - T.x, z - T.z) / max(d, 1e-4); T.v = min(T.v, 5); T.x = x; T.z = z; T.h = wrap(a + PI + 0.25 * smooth(0.2, 0.5, u) * (1 - smooth(0.6, 0.9, u))); T.act = 'volapie'; T.p = u; k.cr = damp(k.cr, k.cp !== undefined && u < 0.72 ? 1 : 0, u < 0.72 ? 15 : 7, d); k.ax *= 1 - 3 * d; k.ay *= 1 - 3 * d; B.glow = lerp(0.5, 1, max(k.cr, smooth(0.2, 0.5, u) * 0.5)); B.gyaw = 0.62 * k.cr * (1 - smooth(0.8, 1, u) * 0.4); this.ui('cruza', u, CRUCE); if (u >= HIERE && !k.hit) this.hiere(k, B, T, S); if (k.paso === 2 && u >= 1 && this.ind?.simula) { this.estoc = k.q; T.act = null; this.ui('matar', { paso: 9 }); this.ir('indulto'); return; } if (k.hit && !k.den && k.q >= 3.6 && u >= HONDO) this.dentro(k); if (k.den) B.gyaw += 0.12 * sin(k.t * 40) * (1 - smooth(HONDO, HONDO + 0.2, u)); if (k.paso === 2 && u >= 1) { k.paso = k.q >= 3.6 ? 3 : 4; k.t = 0; k.h0 = B.h; T.act = null; this.ui('matar', k); this.ui('modo', { gordo: k.paso === 3 ? 'Seguir' : '' }); }
  },
  // Al entrar a matar la cuadrilla se queda lejos y por detrás: nadie se mueve en la cara del toro
  aparte(d) { const S = this.sim, B = S.B; S.psFijo = true; (S.ps || []).forEach((p, i) => { p.act = null; p.back = false; p.suelto = false; const b = B.h + [1.75, 2.35, -2.75][i], r = 7 + i * 0.6; S.ve(p, ...S.rodea(p, B.x + sin(b) * r, B.z + cos(b) * r), 2.2, d, atan2(B.x - p.x, B.z - p.z)); }); },
  hiere(k, B, T, S) {
    if (this.ind?.simula) { k.hit = true; k.q = clamp((k.val[0] * 0.2 + k.val[1] * 0.45 + (k.val[2] ?? 0) * 0.35) * 9.2, 5, 10); k.fondo = PALO - 0.05; this.a.filo(); this.e.shake = 0.15; return; }
    k.hit = true; const v = [k.val[0], k.val[1], k.val[2] ?? 0], m = v[0] * 0.2 + v[1] * 0.45 + v[2] * 0.35, mn = min(...v); let q = clamp((m * 0.7 + mn * 0.3) * 9.2 + (S.st.valor - 80) * 0.03 + (S.dominio() - 0.6) * 0.8, 0, 10); const sin_ = v[2] < 0.12; if (sin_) q = min(q, 3.2); else if (q < 3.6 && this.intentos > 1) q = 3.7; k.q = this.kq = q; this.pinchazo = true; this.e.shake = 0.25; this.ui('cruza', null);
    if (sin_ && S.r() < 0.55 * S.dif.peligro) { this.di('No vacías al toro y te prende', 'mal'); this.lento = 1; T.st = 'libre'; T.act = null; const c = S.contacto(T) || { nx: 0, nz: 1, lado: -1, tipo: 'asta' }; S.cogida({ ...c, lado: -1 }, 0.55 + 0.25 * S.r()); return; }
    k.fondo = q > 8 ? 0.12 : q >= BASTA ? 0.17 : 0.46; if (q >= 3.6) this.a.acero(); else { this.a.filo(); this.a.uy(); this.di('Pinchazo en hueso', 'mal'); this.e.sangre.chorro(this.cruz(_c), -sin(B.h), -cos(B.h), 3, 0.4); }
  },
  // La mano llega al pelo: la espada se queda en el toro
  dentro(k) {
    const q = k.q, B = this.sim.B; k.den = true; this.app.tor.swordOff = true; this.clavada = k.fondo; if (this.ind?.simula) { this.a.ole(1); this.ap = 1; this.di('¡Suerte simulada! El toro vive', 'oro'); return; } this.a.acero(); this.e.shake = 0.3; this.a.ole(clamp(q / 10)); this.e.sangre.chorro(this.cruz(_c), -sin(B.h) - cos(B.h) * 0.6, -cos(B.h) + sin(B.h) * 0.6, q >= BASTA ? 8 : 5, 0.55); this.di(q > 8.2 ? '¡Estocada en todo lo alto!' : q >= BASTA ? 'Estocada entera' : q > 3.75 ? 'Media estocada' : 'Estocada defectuosa', q >= BASTA ? 'oro' : '');
  },
  // Lo que la espada y los ojos necesitan saber del toro antes de dibujar al torero
  datosMatar() {
    const k = this.k; if (this.fase !== 'matar' || !k || k.paso < 1) return null; const o = this.oM = this.oM || { apunta: v3(0, 0, 0), mano: v3(0, 0, 0), cruza: 0, mW: 0 }; if (k.paso === 5) return k.sub === 'trae' ? null : this.datosDescabello(o); if (k.paso > 2) return null;
    const c = this.cruz(_c), h = this.sim.T.h, u = k.paso === 2 ? k.t / VUELO : 0, g = this.app.tor.gR, e = 1 - smooth(0, TOCA, u); o.apunta.copy(c); o.apunta.x -= cos(h) * k.ax * e; o.apunta.z += sin(h) * k.ax * e; o.apunta.y += k.ay * e; if (k.paso === 1) return { apunta: o.apunta };
    if (u < TOCA || !k.dir) { k.dir = (k.dir || v3(0, 0, 0)).subVectors(c, g).setY(0).normalize(); k.dir.y = -0.4; k.dir.normalize(); } // por donde viene la hoja; al hundirse toma la inclinación del morrillo
    const d = _p.copy(k.dir).lerp(this.hoja(_h), smooth(TOCA - 0.02, HONDO, u)).normalize(), pin = k.q !== undefined && k.q < 3.6, l = this.ind?.simula ? PALO - 0.05 * smooth(TOCA, HIERE, u) : u < HIERE ? lerp(LARGO, LARGO - 0.06, smooth(TOCA, HIERE, u)) : pin ? lerp(LARGO - 0.06, LARGO + 0.12, smooth(HIERE, HIERE + 0.07, u)) : lerp(LARGO - 0.06, k.fondo ?? 0.1, smooth(HIERE, HONDO, u) ** 0.8);
    o.mano.copy(c).addScaledVector(d, -l); o.mW = smooth(0.26, TOCA - 0.02, u) * (1 - smooth(HONDO + 0.02, HONDO + 0.15, u)) * (pin ? 1 - smooth(HIERE + 0.05, HIERE + 0.15, u) : 1); if (u > 0.3) o.apunta.addScaledVector(d, 0.8 * smooth(0.3, TOCA, u)); if (pin && u > HIERE + 0.05) o.apunta.lerp(_o.copy(g).add(_o2.set(sin(h) * 0.4, 0.9, cos(h) * 0.4)), smooth(HIERE + 0.05, HIERE + 0.2, u)); o.cruza = k.cr; return o;
  },
  visMatar() {
    const A = this.app, k = this.k; A.ayudaMano(null); if (this.verdugo === 'peon' && this.fase === 'matar' && A.peones[0].group.visible) { const m = A.peones[0]; A.ayudaMano(m.gR, _h.set(sin(m.yaw + 1.2) * 0.35, 1, cos(m.yaw + 1.2) * 0.35), 2); }
    A.puntilla(this.fase === 'matar' && k?.tc !== undefined ? this.sim.ps?.[2] : null); if (this.clavada === null || this.clavada === undefined) return; if (!A.bull.group.visible) { A.acero(null); return; } this.cruz(_c); this.hoja(_h); A.acero(_c.addScaledVector(_h, -this.clavada), _h, this.ind?.simula ? 3 : true);
  },
  camMatar(o) {
    const S = this.sim, T = S.T, B = S.B, k = this.k, port = innerWidth < innerHeight, A = this.app; if (!k || k.paso === 0 || k.paso === 9) { this.cM = null; return; } o.modo = 'libre'; const pri = this.pri(), y = this.e.orbit;
    if (k.paso < 3) {
      const h = B.h + PI, fx = sin(h), fz = cos(h), u = k.paso === 2 ? k.t / VUELO : 0, c = this.cruz(_c); if (this.cM === null) o.k = 2.6;
      if (pri) { const e = A.tor.rig.modelPoint(A.tor.rig.b.head, _o.set(0, 1.7, 0.03), _p); A.tor.group.localToWorld(e); const g = smooth(0.66, 0.95, u); o.pos = v3(e.x, e.y, e.z); o.at = v3(lerp(c.x, B.x - sin(B.h) * 2.4, g), lerp(c.y - 0.05 - 0.3 * smooth(0.1, 0.24, u) * (1 - smooth(0.3, 0.41, u)), 1.05, g), lerp(c.z, B.z - cos(B.h) * 2.4, g)); o.fov = port ? 76 : 58 + 6 * smooth(0, 0.3, u) - 12 * smooth(0.34, 0.46, u) * (1 - g); o.k = 40; this.ojo = 'tor'; if (this.cM !== 'p') { this.cM = 'p'; o.corte = true; } return; }
      if (u < 0.05 || !this.cT) this.cT = [T.x, T.z]; const [x, z] = this.cT, D = port ? 2.35 : 1.75, l = port ? 0.55 : 0.8, a = y.yaw, cx = cos(a), sx = sin(a), bx = -fx * D - fz * l, bz = -fz * D + fx * l; o.pos = v3(x + bx * cx + bz * sx, 1.8 + y.pitch, z + bz * cx - bx * sx); o.at = v3(c.x, 1.3, c.z); o.fov = port ? 64 : 46;
      { // sin cortar, la cámara rodea el pitón izquierdo y se arrima a la cruz: se ve la punta en el pelo y la hoja entrar entera. Después se abre
        const m = smooth(0.08, 0.43, u), s = smooth(0.7, 1, u), L = (X, Y, Z) => v3(B.x + sin(B.h) * Z + cos(B.h) * X, Y, B.z + cos(B.h) * Z - sin(B.h) * X), q = port ? 1.3 : 1; o.pos.lerp(L(1.7 * q, 2.15, 1.95), smooth(0, 0.6, m)).lerp(L(1.2 * q, c.y + 0.92 * q, 0.3), smooth(0.4, 1, m)).lerp(L(3.6, 1.9, 1.6), s); if (u > 0.05) o.at.set(c.x, c.y, c.z).lerp(L(-0.1, c.y + 0.02, 0.56), m).lerp(L(0, 1.05, -0.3), s); const z = smooth(0.42, 0.5, u) * (1 - smooth(HONDO + 0.03, 0.78, u)); o.at.lerp(L(-0.07, c.y + 0.09, 0.36), z); o.fov = lerp(lerp(o.fov, port ? 50 : 38, m * (1 - s)), port ? 40 : 29, z); if (u > 0.05) o.k = 14; }
      if (this.cM === 'p') o.corte = true; if (u <= 0.05) o.k = this.cM === null || (k.t < 1.2 && k.paso === 1) ? 3.4 : 7; this.cM = 't'; return;
    }
    if (k.paso !== 5 && this.cM !== 'f' && !(k.rap && k.tc < 1.3)) { this.cM = 'f'; o.corte = true; k.aC = this.hueco(port ? 8.4 : 6.4); } this.camRemate(o, k);
  },
  // Dónde caen en pantalla la cruz y la punta de la espada
  miraMatar() { const k = this.k, E = this.e; const des = k?.paso === 5 && k.sub === 'apunta'; if (this.fase !== 'matar' || !(k?.paso === 1 || des) || this.auto) return; const c = (des ? this.nuca(_c) : this.cruz(_c)).clone(), F = des ? 0.8 : 1, h = this.sim.T.h, r = _p.copy(c); r.x -= cos(h) * (des ? 0.17 : 0.27); r.z += sin(h) * (des ? 0.17 : 0.27); const w = innerWidth, H = innerHeight, q = (v) => { v.project(E.cam); return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * H]; }, R = q(r), t = _o.copy(c); t.x -= cos(h) * k.ax * F; t.z += sin(h) * k.ax * F; t.y += k.ay * F; const P = q(t), C = q(c); this.ui('mira', C[0], C[1], max(18, hypot(R[0] - C[0], R[1] - C[1])), P[0], P[1], hypot(k.ax, k.ay) < 0.08 && (!des || k.hu > 0.75)); },
};
const _c = v3(0, 0, 0), _h = v3(0, 0, 0), _o = v3(0, 0, 0), _p = v3(0, 0, 0), _o2 = v3(0, 0, 0);
