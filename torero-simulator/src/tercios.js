// Tercios en los que manda el jugador: poner el toro en suerte, mover al picador, banderillear, cambiar de espada y recoger los trofeos.
// Se mezcla en DireccionLidia (lidia.js).
import * as THREE from 'three';
import { BURLADEROS } from './salida.js';
import { clamp, lerp, damp, smooth } from './rig.js';
import { SUERTES } from './data.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, atan2, hypot, PI, abs, min, max } = Math;
const _f = v3(0, 0, 0);
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const LEJOS = 8.6; // metros del caballo al sitio donde se deja el toro, más allá de la segunda raya
const PICA = 1.86; // del eje del caballo al centro del toro cuando este llega al peto
const RELEVO = [0.7, 1.6, 2.6, 4.2]; // se arrima a la barrera, entrega la ayuda, toma el acero, se vuelve hacia el toro
const LANCE = [4.4, 0.3], REMATE = [2.4, -0.5]; // metros que se va el toro por detrás del torero, y hacia el lado por el que pasa (medido en la simulación): el lance gana terreno, el remate lo deja corto
const CAPA = 2.85; // del centro del toro al peón que lo lleva en el capote

export const Tercios = {
  // ================= VARAS =================
  iniVaras() { const S = this.sim, an = -1.6, r = S.R - 2.6; this.cab = { x: sin(an) * r * S.ex, z: cos(an) * r, an, h: atan2(-cos(an), sin(an)), v: 0, w: 0, ph: 0, giro: 0 }; this.app.caballo(this.cab); this.puya = null; this.preVara(); },
  // El toro va suelto y embiste de verdad: hay que llevarlo a lances, con la suerte que se quiera, y conseguir que se pare dentro del círculo
  preVara() {
    const c = this.cab, S = this.sim, T = S.T, B = S.B, n = this.nV = [-sin(c.an), -cos(c.an)], q = this.spot = { x: c.x + n[0] * LEJOS, z: c.z + n[1] * LEJOS }; this.puya = { t: 0, on: false, c: 0, cita: 0, en: 0, n0: S.pases.length }; c.va = undefined; this.sub = 'colocar'; this.rS = 2.1 + 0.5 * S.dif.ayuda; this.ayudan = 0; this.nota0 = null;
    const m = (B.x - q.x) * n[0] + (B.z - q.z) * n[1], d = hypot(B.x - q.x, B.z - q.z); if (this.puyazos.length || m < 8 || d > 18) { const l = S.r() < 0.5 ? 1 : -1, k = 2 + S.r() * 5, f = 12.5 + S.r() * 2.5; B.x = q.x + n[0] * f - n[1] * k * l; B.z = q.z + n[1] * f + n[0] * k * l; S.inside(B, 3); }
    const u = atan2(q.x - B.x, q.z - B.z), l = S.r() < 0.5 ? 1.6 : -1.6; T.x = B.x + sin(u) * 4.8 + cos(u) * l; T.z = B.z + cos(u) * 4.8 - sin(u) * l; S.inside(T, 2); T.h = atan2(B.x - T.x, B.z - T.z); Object.assign(T, { st: 'libre', act: null, p: 0, paseo: 0, v: 0, theta: 0.12 }); Object.assign(B, { st: 'mira', tS: 0, h: T.h + PI, v: 0, sig: null, cuerpo: false, vicio: null, cita: 0, yaw: 0 }); S.P = null; S.cola = null; S.ligar = 0; S.psFijo = false; S.lidiando = S.llevar = true; S.calma = S.t + 4; S.sueltaT = this.auto ? 6 : 7 - 2.7 * (1 - S.dif.ayuda);
    this.corte = true; this.ui('varas', { espera: true }); this.ui('modo', { gordo: 'Citar<br>Templar', ter: 'Que lo pare la cuadrilla', guia: ' ', lances: true }); this.di('Llévalo al caballo toreando y déjalo en el círculo', 'oro');
  },
  // Dónde se pararía el toro si se le diera un lance desde aquí
  cae([f, l]) { const S = this.sim, T = S.T, B = S.B, q = this.spot, a = atan2(T.x - B.x, T.z - B.z), k = T.st === 'cite' ? l * T.side : 0; return hypot(T.x + sin(a) * f + cos(a) * k - q.x, T.z + cos(a) * f - sin(a) * k - q.z) < this.rS * 0.9; },
  // El torero se quita de en medio, a un lado y lejos del caballo
  apartado() { const S = this.sim, T = S.T, q = this.spot, n = this.nV, l = (T.x - q.x) * -n[1] + (T.z - q.z) * n[0] > 0 ? 1 : -1; this.sitio = { x: q.x - n[1] * l * 5.6 + n[0], z: q.z + n[0] * l * 5.6 + n[1] }; S.inside(this.sitio, 1.4); Object.assign(T, { st: 'fijo', act: null, p: 0, q: 0 }); S.P = null; S.cola = null; S.serieFin(); S.lidiando = S.llevar = false; this.app.marca(null); this.ui('flecha', null); },
  // Parado dentro del círculo, el torero se va y el toro se queda mirando al caballo
  dejar(rem) {
    const S = this.sim, B = S.B, c = this.cab, p = this.puya; if (this.sub !== 'colocar') return; const n = S.pases.length - p.n0; p.colo = clamp(1.15 - hypot(B.x - this.spot.x, B.z - this.spot.z) / this.rS); this.apartado(); this.sub = 'salir'; p.t = 0; p.cita = 0.3 * p.colo; const a = atan2(c.x - B.x, c.z - B.z); this.guiar(B.x + sin(a) * 0.9, B.z + cos(a) * 0.9, 1.5, a); this.a.tela(); this.ui('modo', { guia: '', lances: false }); S.emocion = clamp(S.emocion + 2 + 4 * p.colo, 0, 100); this.ap = 0.25 + 0.35 * p.colo; this.di(p.colo > 0.75 ? 'Perfecto: en su sitio, delante del caballo' : rem ? 'Lo remata y lo deja en suerte' : n > 0 ? 'El toro queda en suerte' : 'Se ha parado él solo en suerte', 'oro');
  },
  // Mal colocado y cerca del peto, un toro bravo se arranca por su cuenta
  seVa() { const S = this.sim, B = S.B, p = this.puya; this.apartado(); this.sub = 'viene'; p.t = 0; p.mal = true; p.colo = 0; Object.assign(B, { st: 'guiado', gx: this.cab.x, gz: this.cab.z, gh: B.h, gv: 6.6, lleg: false, glow: 0.7 }); this.corte = true; this.a.bufido(); this.a.uy(); S.emocion = max(0, S.emocion - 4); this.di('¡Se va suelto al caballo! No quedó en suerte', 'mal'); this.ui('modo', { gordo: 'Citar<br>Picar', ter: null, lances: false, guia: 'Aguanta el caballo de costado. Mantén para picar cuando llegue' }); },
  citarVaras() {
    const S = this.sim, B = S.B, T = S.T, p = this.puya; if (this.sub === 'colocar') { if (this.ayudan) return; if (['cite', 'pase'].includes(T.st)) S.suerte(T.act); else if (p.en > 0) this.dejar(); else if (T.st === 'libre') S.suerte(this.uCapa || 'veronica'); }
    else if (this.sub === 'cita' && p.t - (p.uc || -1) > 0.45) { p.uc = p.t; this.a.voz(); const d = hypot(B.x - this.cab.x, B.z - this.cab.z); p.cita += 0.3 + B.bravura * 0.28 + clamp((LEJOS - d) * 0.09, -0.15, 0.3); this.cab.ofr = 1; if (p.cita < 1) this.di('El toro duda: insiste o acércale el caballo'); }
  },
  tercioVaras() { const S = this.sim; if (this.sub === 'colocar' && !this.ayudan) { if (S.P || S.T.f || S.B.st === 'embiste') return; const n = this.nV; this.apartado(); this.ayudan = 1; this.sub = 'brega'; this.sB = { ...this.spot }; this.nB = [-n[0], -n[1]]; this.br = 0; this.tS = 0; this.tT = 0; S.psFijo = true; Object.assign(S.B, { st: 'sujeto', gh: S.B.h, gyaw: 0, glow: 0.2 }); this.ui('modo', { gordo: '', ter: '', guia: '', lances: false }); this.di('Un peón lo para y lo pone en suerte'); } else if (this.sub === 'elige') this.ir('banderillas'); },
  varas(dt) {
    const S = this.sim, B = S.B, T = S.T, c = this.cab, p = this.puya, I = S.input, s = this.sub; if (this.auto && s !== 'colocar') I.mx = I.mz = 0; p.t += dt; c.ofr = max(0, (c.ofr || 0) - dt * 0.6); if (['brega', 'salir', 'cita', 'viene', 'puya'].includes(s) && this.sitio) { this.fueraCab(this.sitio, 1.4); S.inside(this.sitio, 1.4); const q = this.salida(this.sitio); S.ve(T, q.x, q.z, 3.2, dt, atan2(B.x - T.x, B.z - T.z)); }
    if (s !== 'colocar') for (const o of [T, ...(S.ps || [])]) { this.fueraCab(o, 0.35); S.inside(o, 0.9); }
    if (s === 'colocar') this.colocar(dt, B, T, c, p, I);
    else if (s === 'brega') { if (this.lleva(dt)) { S.psFijo = false; this.sub = 'salir'; p.t = 1.4; p.colo = 0.4; p.cita = 0; B.gh = atan2(c.x - B.x, c.z - B.z); } }
    else if (s === 'salir') { if (p.t > 2.2 && (abs(wrap(B.gh - B.h)) < 0.3 || p.t > 4.5)) { this.sub = 'cita'; p.t = 0; p.uc = -1; this.corte = true; B.st = 'sujeto'; B.glow = 0.12; this.ui('modo', { gordo: 'Citar<br>Picar', ter: null, guia: 'Mueve el caballo, preséntale el peto y cita al toro' }); this.di('Ahora mandas en el picador', 'oro'); } }
    else if (s === 'cita') {
      this.mueveCab(dt, I); B.gh = atan2(c.x - B.x, c.z - B.z); B.gyaw = 0.12 * sin(p.t * 0.9); const d = hypot(B.x - c.x, B.z - c.z); p.cita = max(0, p.cita - dt * 0.05); if (this.auto && p.t > 1.2) this.citarVaras(); if (p.cita >= 1 || d < 5.6 || p.t > 16) { this.sub = 'viene'; p.t = 0; Object.assign(B, { st: 'guiado', gv: 6.6, lleg: false, glow: 0.7 }); this.a.bufido(); this.di('¡Se arranca al caballo!', 'oro'); this.ui('modo', { guia: 'Aguanta el caballo de costado. Mantén para picar cuando llegue' }); }
    }
    else if (s === 'viene') {
      this.mueveCab(dt, I, 0.45); const h = c.h, rx = -cos(h), rz = sin(h), fx = sin(h), fz = cos(h), f = clamp((B.x - c.x) * fx + (B.z - c.z) * fz, -0.45, 0.4), lado = (B.x - c.x) * rx + (B.z - c.z) * rz > 0 ? 1 : -1; B.gx = c.x + rx * PICA * lado + fx * f; B.gz = c.z + rz * PICA * lado + fz * f; B.gh = atan2(-rx * lado, -rz * lado); c.ofr = 1;
      const g = hypot(B.gx - B.x, B.gz - B.z), o = abs(wrap(B.gh - B.h)); if ((g < 0.5 && o < 0.7) || p.t > 5) { const dx = c.x - B.x, dz = c.z - B.z, l = hypot(dx, dz); p.al = max(0, (-rx * dx - rz * dz) * lado / l); p.f = f; p.lado = lado; p.sg = S.r() < 0.5 ? 1 : -1; p.hB = B.h; p.xB = B.x; p.zB = B.z; this.sub = 'puya'; p.t = 0; B.st = 'quieto'; B.glow = 0.95; B.v = 0; this.a.golpe(); this.e.shake = 1; this.e.puff(B.x, B.z, 1.4, 14); this.ui('varas', { activo: true }); this.ui('modo', { gordo: 'Picar', guia: 'Mantén para picar. Mueve el caballo para tapar la salida' }); this.ap = 0.25; }
    }
    else if (s === 'puya') this.picaStep(dt, B, c, p, I);
    else if (s === 'elige' && p.t > 0.6 && this.auto) { this.puyazos.length < 2 && B.fuerza0 > 0.72 ? this.preVara() : this.ir('banderillas'); }
  },
  colocar(dt, B, T, c, p, I) {
    const S = this.sim, q = this.spot, dq = hypot(B.x - q.x, B.z - q.z), d = S.dist, uz = S.pases.at(-1), quieto = ['mira', 'parado'].includes(B.st) && B.v < 1 && !S.P; if (this.auto) this.pilotoVaras(dt, B, T, I, dq, quieto);
    if (uz && uz !== p.uz) { p.uz = uz; if (S.pases.length > p.n0) S.calma = S.t + S.sueltaT; if (!SUERTES[uz.id].remate) this.uCapa = uz.id; }
    for (const [o, r] of [[T, 0.35], [B, 0.95], ...(S.ps || []).map((x) => [x, 0.35])]) this.fueraCab(o, r); // nadie atraviesa el caballo
    if (T.f || T.st === 'caido' || T.st === 'levantar') { p.en = 0; return; }
    const dc = hypot(B.x - c.x, B.z - c.z), ac = abs(wrap(atan2(c.x - B.x, c.z - B.z) - B.h)); if (!S.P && dc < 5.7 && ['mira', 'parado', 'sale'].includes(B.st) && ac < 1.1) return this.seVa();
    const puesto = dq < this.rS && quieto, dentro = puesto && d < 7, rem = uz && S.pases.length > p.n0 && SUERTES[uz.id].remate && S.t - uz.tm < 5; if (dentro) { p.en += dt; if (p.en === dt) { this.a.clic(); this.ui('gordo', 'Dejarlo'); } if (rem && p.en > 0.4) return this.dejar(true); } else if (p.en) { p.en = 0; this.ui('gordo', 'Citar<br>Templar'); }
    const v = !dentro && ['cite', 'libre'].includes(T.st) && d < 13, re = T.st === 'cite' ? !!SUERTES[T.act].remate : null; p.linea = v && re !== false && this.cae(REMATE) ? 2 : v && !re && this.cae(LANCE) ? 1 : 0; if (p.t > 40 && !p.av) { p.av = true; this.di('Si se resiste, que lo pare la cuadrilla'); }
    if ((p.tG = (p.tG || 0) - dt) <= 0) { p.tG = 0.2; const u = [q.x - B.x, q.z - B.z], pas = (T.x - B.x) * u[0] + (T.z - B.z) * u[1] > 0; this.ui('guia', S.P || T.st === 'recupera' ? '' : B.st === 'embiste' && T.st === 'libre' ? '¡Se te arranca! Dale un lance ya' : dentro ? 'Ahí está en suerte: déjalo antes de que se arranque' : puesto ? 'Está en el círculo: acércate para dejarlo' : T.st === 'cite' ? (B.st === 'embiste' ? '' : p.linea ? 'Desde aquí se parará en el círculo' : d > 10 ? 'Está lejos: insiste con la voz' : '') : p.linea === 2 ? 'Desde aquí un remate (media, revolera) lo deja en el círculo' : p.linea ? 'Desde aquí un lance lo deja en el círculo' : dq < 5 ? 'Se te ha quedado corto: sácalo con un lance y vuelve a traerlo' : pas ? 'El lance lo lleva hacia donde estás tú; el remate lo para. Llévalo al círculo' : 'Ponte entre el toro y el círculo y cítalo'); }
  },
  // El piloto busca el sitio desde el que el lance deja al toro en el círculo y va hasta él rodeándolo
  pilotoVaras(dt, B, T, I, dq, quieto) {
    const S = this.sim, A = this.auto, p = this.puya, q = this.spot, n = this.nV; if (S.P || T.st !== 'libre' || B.st === 'embiste') { A.step(dt, [this.capa[0], this.capa[1], this.capa[2]]); return; }
    I.mx = I.mz = 0; I.run = false; I.hold = false; if (p.en > 0.7) return this.dejar(); if (p.en || !quieto) return; if (p.t > 45) return this.tercioVaras();
    const lejos = dq > 10.5, fin = !lejos && dq > 5, m = lejos || fin ? q : { x: q.x + n[0] * 10, z: q.z + n[1] * 10 }, u = atan2(m.x - B.x, m.z - B.z), R = lejos ? clamp(dq - 11.4, 2.8, 5) : fin ? dq - 2.4 : 3, a = atan2(T.x - B.x, T.z - B.z), o = wrap(u - a), b = a + clamp(o, -0.5, 0.5), rr = max(R, abs(o) > 0.5 ? 3.8 : 0), ex = B.x + sin(b) * rr - T.x, ez = B.z + cos(b) * rr - T.z, e = hypot(ex, ez); if (abs(o) < 0.12 && e < 0.35) { if (A.t <= 0) { A.t = 0.5; S.suerte(fin ? (this.nR = (this.nR || 0) + 1) % 2 ? 'media' : 'revolera' : this.capa[S.pases.length % 3]); } A.t -= dt; } else { I.mx = ex / e * min(1, e * 1.4); I.mz = ez / e * min(1, e * 1.4); }
  },
  // De la cara del toro se sale hacia delante y de costado: en línea recta se quedaría enganchado en la cuna, entre los pitones
  salida(q) { const { B, T } = this.sim, f = sin(B.h), g = cos(B.h), dx = T.x - B.x, dz = T.z - B.z, av = dx * f + dz * g, l = dx * g - dz * f, s = (q.x - B.x) * g - (q.z - B.z) * f >= 0 ? 1 : -1; if (av < 0.3 || av > 4 || l * s > 1.3) return q; const a = l * s < 0.7 ? max(av + 1, 2.5) : max(av, 2.3), b = 2.2 * s; return { x: B.x + f * a + g * b, z: B.z + g * a - f * b }; },
  fueraCab(o, r) { const c = this.cab, fx = sin(c.h), fz = cos(c.h), t = clamp((o.x - c.x) * fx + (o.z - c.z) * fz, -0.95, 1.15), dx = o.x - c.x - fx * t, dz = o.z - c.z - fz * t, l = hypot(dx, dz) || 1e-3, m = r + 0.46; if (l < m) { o.x += dx / l * (m - l); o.z += dz / l * (m - l); } },
  // El caballo anda hacia donde se le manda y, parado, da el costado del peto al toro
  mueveCab(dt, I, k = 1) {
    const c = this.cab, S = this.sim, B = S.B, m = min(1, hypot(I.mx, I.mz)); let v = 0, w = 0; if (m > 0.15) { const o = wrap(atan2(I.mx, I.mz) - c.h), atras = abs(o) > 2.05, e = atras ? wrap(o + PI) : o; w = clamp(e * 2.2, -1.15, 1.15) * k; v = (atras ? -0.95 : 1.75) * m * max(0, cos(e)) * k; }
    else { const dx = B.x - c.x, dz = B.z - c.z, e = wrap(atan2(dz, -dx) - c.h); w = clamp(e * 1.6, -0.8, 0.8); if (abs(e) < 0.03) w = 0; } // atan2(dz,-dx): rumbo con el que el costado derecho mira al toro
    c.v = damp(c.v, v, 3.5, dt); c.gw = damp(c.gw || 0, w, 5, dt); c.h = wrap(c.h + c.gw * dt); c.x += sin(c.h) * c.v * dt; c.z += cos(c.h) * c.v * dt; this.limitaCab(); this.pasoCab(dt);
  },
  limitaCab() { const c = this.cab, S = this.sim; for (let i = 0; i < 2; i++) for (const [z, mg] of [[1.3, 0.45], [-1.05, 0.4], [0, 1.75]]) { const x0 = c.x + sin(c.h) * z, z0 = c.z + cos(c.h) * z, o = { x: x0, z: z0 }; S.inside(o, mg); c.x += o.x - x0; c.z += o.z - z0; } const e = hypot(c.x / S.ex, c.z), L = S.R - 7.6; if (e < L) { c.x *= L / e; c.z *= L / e; } c.an = atan2(cos(c.h), -sin(c.h)); },
  pasoCab(dt) { const c = this.cab, u = max(abs(c.v), abs(c.gw || 0) * 0.55), dir = c.v < -0.1 ? -1 : 1; c.w = damp(c.w || 0, smooth(0.05, 0.7, u), 6, dt); c.ph = ((c.ph || 0) + dir * dt * (0.35 * smooth(0.05, 0.3, u) + u * 0.62)) % 1; if (c.ph < 0) c.ph += 1; const q = Math.floor(c.ph * 4); if (q !== c.pq && c.w > 0.4) { c.pq = q; this.a.casco(0.5, 'caballo'); } },
  // Con el toro en el peto: mantener pica, mover el caballo tapa la salida
  picaStep(dt, B, c, p, I) {
    const S = this.sim, auto = this.auto, hold = auto ? p.c < (0.25 + B.fuerza0 * 0.5) * (this.puyazos.length ? 0.34 : 0.6) : I.hold; if (hold) { p.on = true; p.c = min(1, p.c + dt * 0.34); } this.ui('puya', p.c); const fx = sin(c.h), fz = cos(c.h), av = auto ? 0 : I.mx * fx + I.mz * fz;
    if (!auto) { const w = p.sg * (0.1 + 0.13 * B.fuerza0) + av * 0.42; c.h = wrap(c.h + w * dt); c.giro = (c.giro || 0) + w * dt; c.gw = w; } const em = 0.16 * B.fuerza0 * (hold ? 0.5 : 1); c.x += sin(c.an) * em * dt; c.z += cos(c.an) * em * dt; c.v = 0; this.limitaCab(); this.pasoCab(dt);
    c.emp = damp(c.emp || 0, 0.12 * sin(p.t * 3) + 0.1, 3, dt); const L = p.lado, rx = -cos(c.h) * L, rz = sin(c.h) * L, k = smooth(0, 0.25, p.t), e = c.emp; B.x = lerp(p.xB, c.x + rx * PICA + sin(c.h) * p.f - rx * e, k); B.z = lerp(p.zB, c.z + rz * PICA + cos(c.h) * p.f - rz * e, k); B.h = wrap(p.hB + wrap(atan2(-rx, -rz) - p.hB) * k); B.v = 0; B.turn = sin(p.t * 6) * 0.5; B.toss = 0.3 + 0.3 * sin(p.t * 7);
    if (Math.random() < dt * 9) this.e.puff(B.x - rx, B.z - rz, 0.8, 1); if (abs(c.giro || 0) > 0.55) { p.suelto = true; this.finPuya(); } else if ((p.on && !hold) || p.t > 6 || p.c >= 1) this.finPuya();
  },
  finPuya() {
    const S = this.sim, B = S.B, p = this.puya, c = this.cab; this.sub = 'elige'; p.t = 0; c.giro = 0; c.gw = 0; const tot = this.puyazos.reduce((a, b) => a + b, 0) + p.c, opt = 0.25 + B.fuerza0 * 0.5; this.puyazos.push(p.c); B.energia = clamp(B.energia - p.c * 0.13); B.castigo = tot > opt + 0.25 ? 0.7 : tot > opt ? 0.25 : 0; B.sentido = clamp(B.sentido * (1 - p.c * 0.25), 0, 1.3); B.nobleza = clamp(B.nobleza + p.c * 0.05, 0, 0.99); const d = tot - opt; let m, mal = false;
    if (d > 0.25) { m = 'Castigo excesivo: el toro acusa las fuerzas'; mal = true; this.a.pitos(); S.emocion = max(0, S.emocion - 5); } else if (p.suelto) { m = 'Se va suelto del caballo: tapa la salida moviéndolo'; } else if (d > -0.18) { m = p.al > 0.8 ? 'Vara medida, con el caballo bien puesto' : 'Vara medida: toro ahormado'; S.emocion = clamp(S.emocion + 5 + (p.al > 0.8 ? 2 : 0), 0, 100); this.ap = 0.5; } else m = p.c < 0.02 ? 'Sin picar: el toro conserva todo su poder' : 'Puyazo corto: conserva mucho poder';
    this.di(m, mal ? 'mal' : 'oro'); this.guiar(c.x - sin(c.an) * 9.5, c.z - cos(c.an) * 9.5, 3.5, c.an + PI); S.inside(B, 1.2); this.ui('modo', { guia: '' }); this.ui('varas', { elegir: true, n: this.puyazos.length, m });
  },
  visVaras(d, morro) { const c = this.cab, B = this.sim.B, A = this.app, s = this.sub; c.va = atan2(c.x - B.x, c.z - B.z); if (['colocar', 'salir', 'elige'].includes(s)) { c.v = 0; c.gw = 0; this.pasoCab(d); c.va = c.an; } A.picar(c, s === 'puya' ? 1 : 0, morro, d); if (s === 'colocar') { A.marca(this.spot.x, this.spot.z, this.rS, this.puya.en > 0 || !!this.puya.linea, this.t); this.flechaVaras(); } else A.marca(null); },
  // Si el círculo no se ve en pantalla, una flecha dice hacia dónde queda
  flechaVaras() { const E = this.e, q = this.spot, v = _f.set(q.x, 0.1, q.z).applyMatrix4(E.cam.matrixWorldInverse), z = -v.z, k = Math.tan(E.cam.fov * 0.00873), x = v.x / (abs(z) * k * E.cam.aspect), y = v.y / (abs(z) * k); this.ui('flecha', z > 0 && abs(x) < 0.92 && abs(y) < 0.95 ? null : atan2(v.x, z), this.puya.linea); },
  camVaras(o) {
    const S = this.sim, T = S.T, B = S.B, c = this.cab, port = innerWidth < innerHeight, s = this.sub; o.modo = 'libre';
    if (s === 'colocar' || s === 'salir') { const q = this.spot, n = this.nV = [-(c.x - q.x) / LEJOS, -(c.z - q.z) / LEJOS], g = min(0.2, 1.6 / (hypot(T.x - q.x, T.z - q.z) + 1)), ax = lerp((T.x + B.x) / 2, q.x, g), az = lerp((T.z + B.z) / 2, q.z, g), D = (port ? 11 : 6.6) + min(3, S.dist * 0.4); o.pos = v3(ax + n[0] * D + n[1] * D * 0.34, 1.5 + D * 0.13, az + n[1] * D - n[0] * D * 0.34); o.at = v3(ax - n[0] * 1.6, 0.9, az - n[1] * 1.6); o.fov = port ? 66 : 46; o.k = 2.4; return; }
    if (s === 'cita' || s === 'viene') { const dx = B.x - c.x, dz = B.z - c.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; const D = port ? 5.6 : 4.4, l = port ? 1.5 : 2.7; o.pos = v3(c.x - ux * D + uz * l, port ? 3.9 : 3.35, c.z - uz * D - ux * l); o.at = v3(c.x + dx * 0.42, 1.05, c.z + dz * 0.42); o.fov = port ? 66 : 50; o.k = 3; return; }
    const a = c.an + 0.85; if (this.cV !== s) { this.cV = s; if (s === 'puya') o.corte = true; } o.pos = v3(c.x - sin(a) * 8.6, 2.4, c.z - cos(a) * 8.6); o.at = v3(c.x - sin(c.an) * 1.5, 1.2, c.z - cos(c.an) * 1.5); o.fov = port ? 62 : 42;
  },

  // ================= BANDERILLAS =================
  // Un solo peón, el lidiador, lleva al toro en el capote hasta el tercio y lo fija mirando a los medios. El banderillero viene desde los medios,
  // lo llama, se encuentran al cuarteo y sale hacia tablas, donde otro peón le hace el quite. Nadie encierra al toro.
  iniBanderillas() {
    const S = this.sim, A = this.app, B = S.B, T = S.T; this.a.clarines(); A.ocultarExtras(); this.psOn = false; T.act = null; T.p = 0; T.paseo = 0; T.st = 'libre'; T.ruta = null; S.lidiando = false; S.psFijo = true; S.P = null; this.nPar = 0; this.par = null; this.tS = 0; this.elige = !this.auto; this.quien = this.auto ? 'cuadrilla' : null;
    if (hypot(B.x / S.ex, B.z) > S.R - 5) S.inside(B, 5); this.abrega(); const n = this.nB; T.x = this.sB.x + n[0] * 12 - n[1] * 4; T.z = this.sB.z + n[1] * 12 + n[0] * 4; S.inside(T, 4); T.h = atan2(B.x - T.x, B.z - T.z); A.tor.yaw = null; S.ps.forEach((p, i) => { const [x, z] = this.puestoBand(i); p.x = x; p.z = z; p.act = null; p.palos = false; p.suelto = false; }); { const p = S.ps[0]; p.x = B.x + sin(B.h) * 5; p.z = B.z + cos(B.h) * 5; S.inside(p, 1); }
    this.corte = true; A.tor.setTool('capote'); if (this.elige) this.ui('banderillas');
  },
  // Siguiente sitio de la brega: en el tercio, a unos ocho metros de tablas, cada par en un terreno distinto
  abrega() {
    const S = this.sim, B = S.B, e = hypot(B.x / S.ex, B.z), a0 = atan2(B.x / S.ex, B.z); this.ab = wrap(this.nPar ? (e > 5 ? a0 : this.ab) + (this.nPar % 2 ? 0.5 : -0.5) : a0); const r = S.R - 8.2; this.sB = { x: sin(this.ab) * r * S.ex, z: cos(this.ab) * r }; this.nB = [-sin(this.ab), -cos(this.ab)]; this.sal = this.nPar % 2 ? 1 : -1; this.sub = 'brega'; this.br = 0; this.tS = 0; this.at = 0; this.ib = this.quien === 'yo' ? -1 : 1 + (this.nPar % 2); B.st = 'sujeto'; B.gh = B.h; B.gyaw = 0; B.glow = 0.2;
  },
  // Punto respecto al sitio de la brega: f metros hacia los medios, l hacia el lado de salida del banderillero
  deBrega(f, l, m = 0.9) { const S = this.sim, n = this.nB, k = l * this.sal, o = { x: this.sB.x + n[0] * f + n[1] * k, z: this.sB.z + n[1] * f - n[0] * k }; S.inside(o, m); S.tablas(o, 0.4); return [o.x, o.z]; },
  puestoBand(i) { return i === 0 ? this.deBrega(0.5, -7) : i === this.ib ? this.deBrega(15, 1.5) : this.ib < 0 && i === 2 ? this.deBrega(9.5, -8.5) : this.deBrega(-6, 6.5, 1.3); },
  ponerPar(q) { this.quien = q; this.elige = false; this.ui('banderillas', { fuera: true }); this.ib = q === 'yo' ? -1 : 1 + (this.nPar % 2); this.at = 0; this.armaBand(); if (q === 'yo') this.di(this.sub === 'brega' ? 'El lidiador te lo pone en suerte' : 'Ya lo tienes en suerte: llámalo desde los medios', 'oro'); },
  armaBand() { const T = this.sim.T, yo = this.quien === 'yo'; this.app.tor.setTool(yo ? 'none' : 'capote'); T.st = yo ? 'libre' : 'fijo'; T.act = yo ? 'banderillas' : null; T.p = 0; T.v = 0; this.ui('modo', yo ? { gordo: 'Llamarlo', ter: 'Que sigan ellos', guia: 'Espera en los medios a que el lidiador fije al toro' } : { gordo: '', ter: '', guia: '' }); if (!yo) this.ui('atencion', null); },
  tercioBand() { if (this.quien === 'yo' && !this.par) { this.di('Sigue la cuadrilla'); this.ponerPar('cuadrilla'); } },
  llamar() { if (this.quien !== 'yo' || this.par || this.tS - (this.uL ?? -1) < 0.55) return; this.uL = this.tS; this.a.voz(); this.llamaT = 0.9; if (this.sub === 'cita') { const d = this.sim.dist; this.at = clamp((this.at || 0) + (d < 17 ? 0.17 : 0.05)); } },
  // El lidiador va a la cara, engancha al toro en el capote y anda hacia atrás hasta dejarlo en el tercio
  bregar(dt) { if (!this.lleva(dt)) return; const S = this.sim, B = S.B; this.sub = 'cita'; this.tS = 0; B.st = 'sujeto'; B.gh = B.h; B.gyaw = 0; this.sB = { x: B.x, z: B.z }; if (this.quien === 'yo') { this.ui('atencion', 0); this.ui('modo', { guia: 'El toro está en suerte. Llámalo de lejos y deja que se arranque' }); } },
  lleva(dt) { // cierto cuando el toro queda fijado en this.sB mirando hacia this.nB
    const S = this.sim, B = S.B, p = S.ps[0], cara = atan2(p.x - B.x, p.z - B.z); this.tS += dt; p.p = 0.4 + 0.22 * sin(this.t * 3.4); p.side = 1; p.back = false; p.act = null;
    if (!this.br) { // llega a la cara del toro sin cruzarse por encima de él
      const o = wrap(cara - B.h), a = B.h + (abs(o) > 0.5 ? Math.sign(o) * max(0.2, abs(o) - 0.7) : 0), tx = B.x + sin(a) * CAPA, tz = B.z + cos(a) * CAPA, d = S.ve(p, tx, tz, 6.2, dt, cara + PI), q = hypot(p.x - B.x, p.z - B.z); if (B.st === 'sujeto') { B.gh = q < 9 ? cara : B.h; B.gyaw = clamp(o, -0.6, 0.6); } if (q < 4.5) p.act = 'quite'; if ((d < 0.7 && abs(o) < 0.7) || this.tS > 6) { this.br = 1; this.bA = cara; B.st = 'sigue'; B.sig = p; B.tS = 0; B.llama = 9; this.a.tela(); } }
    else { // primero lo trae al tercio y después le da la vuelta, hasta que mira a los medios
      const dS = hypot(B.x - this.sB.x, B.z - this.sB.z); if (this.br === 1 && dS < 1.4) this.br = 2; const w = this.br === 1 ? atan2(this.sB.x - B.x, this.sB.z - B.z) : atan2(this.nB[0], this.nB[1]), e = wrap(w - this.bA); this.bA = wrap(this.bA + clamp(e, -1.7 * dt, 1.7 * dt)); const r = this.br === 1 && abs(e) < 0.5 ? CAPA + min(2, dS * 0.6) : CAPA + 0.15; B.llama = 2; p.back = true; p.act = 'quite'; S.ve(p, B.x + sin(this.bA) * r, B.z + cos(this.bA) * r, 5, dt, cara + PI); this.tT = this.br === 2 && abs(e) < 0.12 && B.v < 0.7 && abs(wrap(B.h - w)) < 0.3 ? (this.tT || 0) + dt : 0; if (this.tT > 0.5 || this.tS > 16) { this.tT = 0; B.st = 'sujeto'; B.sig = null; return true; } }
    S.aparta(p, 0.23, 0.05); S.inside(p, 0.6); return false;
  },
  // Los demás ocupan su sitio; tras el par, el más cercano a la salida mete el capote y se lleva al toro
  puestosBand(dt) {
    const S = this.sim, B = S.B, T = S.T, P = this.par; for (const [i, p] of S.ps.entries()) {
      p.palos = i === this.ib && (P ? !P.puesto : true); p.suelto = i === this.ib; if (P?.w === p || (this.sub === 'brega' && i === 0)) continue; p.act = null; p.back = false; const mira = atan2(B.x - p.x, B.z - p.z);
      if (P && P.cubre === i) { const a = atan2(P.w.x - B.x, P.w.z - B.z), d = S.ve(p, B.x + sin(a) * CAPA, B.z + cos(a) * CAPA, 6.6, dt, mira); if (hypot(p.x - B.x, p.z - B.z) < 5) { p.act = 'quite'; p.side = 1; p.p = 0.4 + 0.3 * sin(this.t * 4); } if (d < 1.1 && P.t / P.D > 0.7) { B.st = 'sigue'; B.sig = p; B.llama = 2; } }
      else { const [x, z] = this.puestoBand(i), l = i === 0 && this.sub === 'cita' && this.tS < 0.7; if (l) { p.act = 'quite'; p.side = 1; p.p = 0.5 + 0.4 * sin(this.t * 9); S.ve(p, p.x, p.z, 0, dt, mira); } else { p.back = i === 0 && hypot(p.x - B.x, p.z - B.z) < 7 && this.sub === 'cita'; S.ve(p, x, z, this.sub === 'cita' && i === 0 ? 2.6 : hypot(x - p.x, z - p.z) > 6 ? 4.4 : 1.8, dt, mira); if (i === this.ib && this.sub === 'cita') { p.act = 'banderillas'; p.p = 0; p.back = false; } } }
      S.aparta(p, 0.23, 0.05); for (const o of [T, ...S.ps]) if (o !== p) { const x0 = p.x - o.x, z0 = p.z - o.z, e = hypot(x0, z0) || 1; if (e < 0.9) { p.x += x0 / e * (0.9 - e); p.z += z0 / e * (0.9 - e); } } S.inside(p, 0.5);
    }
  },
  // Toro fijado: hay que llamarlo desde los medios hasta que se arranca
  citaBand(dt) {
    const S = this.sim, B = S.B, yo = this.quien === 'yo', w = yo ? S.T : S.ps[this.ib]; this.tS += dt; if (!w || this.elige) { B.gyaw = 0.35 * sin(this.t * 1.1); return; }
    const d = hypot(w.x - B.x, w.z - B.z), a = atan2(w.x - B.x, w.z - B.z), base = atan2(this.nB[0], this.nB[1]), o = wrap(a - base), ve = d < 18 ? (cos(o) > 0.25 ? 1 : 0.2) : 0; if (yo) this.at = clamp(this.at + ve * (w.v > 0.6 ? 0.25 * (1.4 - d / 26) : -0.05) * dt - (ve ? 0 : 0.08 * dt)); else { const [x, z] = this.deBrega(12.5, 0); S.ve(w, x, z, 2.4, dt, a + PI); w.act = 'banderillas'; w.p = 0; if (this.tS > 0.9) this.at = clamp(this.at + dt * 0.62); if (this.at > 0.35 && !this.vz) { this.vz = true; this.a.voz(); this.llamaT = 1.1; } }
    const k = smooth(0.2, 0.9, this.at); B.gh = wrap(base + clamp(o, -1.2, 1.2) * k); B.gyaw = lerp(0.4 * sin(this.t * 1.5), clamp(wrap(a - B.h), -0.5, 0.5), k); B.glow = lerp(0.3, 0.1, k); if (yo) this.ui('atencion', this.at);
    if (this.at < 1 || this.tS < 1) return; if (yo && d < 7) { this.at = 0.96; if (!(this.avB > this.t)) { this.avB = this.t + 2.5; this.di('Muy cerca: sepárate para que tenga recorrido'); } } else if (yo && d > 17) { this.at = 0.96; if (!(this.avB > this.t)) { this.avB = this.t + 2.5; this.di('Muy lejos: acércate'); } } else if (abs(wrap(a - B.h)) < 0.35) this.iniPar(w, d);
  },
  iniPar(w, d) { // el toro se arranca de largo: carrera en curva, reunión en la cara y salida hacia tablas
    const S = this.sim, B = S.B, yo = w === S.T, a = atan2(w.x - B.x, w.z - B.z), I = S.input, lat = yo ? I.mx * cos(a) - I.mz * sin(a) : 0, lado = Math.sign(this.nB[1] * this.sal * cos(a) + this.nB[0] * this.sal * sin(a)) || 1, s = abs(lat) > 0.3 ? Math.sign(lat) : lado, D = 2.7, M = clamp(d * 0.5, 3.6, 6.2), v = 4.6, ac = 5 + B.mov * 5, s0 = M - 0.35 - 1.42 * B.esc, ta = s0 < v * v / (2 * ac) ? Math.sqrt(2 * max(0.1, s0) / ac) : v / (2 * ac) + s0 / v;
    this.par = { w, t: 0, s, a, x0: B.x, z0: B.z, q: yo ? null : 0.62 + S.r() * 0.3, yo, d, M, u0: max(0.02, 0.5 - ta / D), D }; w.act = 'banderillas'; w.suelto = !yo; if (yo) { w.st = 'fijo'; this.ui('atencion', null); this.ui('modo', { gordo: 'Clavar', ter: null, guia: '' }); this.ui('par', { on: true }); } this.a.voz(); this.di('¡Se arranca!', 'oro');
  },
  arcoPar(p, u) {
    let f, l; if (u < 0.5) { const q = u * 2; f = lerp(p.d, p.M, q); l = 0.98 * smooth(0, 1, q) + 2.3 * sin(PI * q) ** 1.3 * (1 - 0.35 * q); } else { const q = u * 2 - 1; f = p.M - 6.6 * q; l = 0.98 + 3.4 * q * q; }
    const o = { x: p.x0 + sin(p.a) * f + cos(p.a) * p.s * l, z: p.z0 + cos(p.a) * f - sin(p.a) * p.s * l }; this.sim.inside(o, 0.7); return [o.x, o.z];
  },
  parStep(dt) {
    const S = this.sim, B = S.B, p = this.par, w = p.w; p.t += dt; const u = clamp(p.t / p.D), [x, z] = this.arcoPar(p, u), [x2, z2] = this.arcoPar(p, min(1, u + 0.02)); w.v = u < 0.98 ? hypot(x2 - x, z2 - z) / 0.02 / p.D : w.v; const rum = u < 0.98 ? atan2(x2 - x, z2 - z) : w.h; w.x = x; w.z = z; w.h = u < 0.42 ? rum : u < 0.56 ? atan2(B.x - x, B.z - z) : rum; w.p = clamp(u / 0.62); w.back = false; if (u > 0.62) { w.act = null; w.p = 0; }
    if (u > p.u0 && !p.arr) { p.arr = true; Object.assign(B, { st: 'guiado', gx: p.x0 + sin(p.a) * 12, gz: p.z0 + cos(p.a) * 12, gv: 4.6, gh: undefined, lleg: false, glow: 0.7 }); this.a.bufido(); } if (p.yo) this.ui('par', { u });
    if (u > 0.46 && p.cubre === undefined) { const [ex, ez] = this.arcoPar(p, 0.85); let m = 99; S.ps.forEach((q, i) => { const d = hypot(q.x - ex, q.z - ez); if (q !== w && d < m) { m = d; p.cubre = i; } }); }
    if (u > 0.5 && !p.puesto && (p.q !== null || u > 0.56)) { p.puesto = true; const q = p.q ?? 0.1; this.pares.push(q); if (q > 0.3) { this.app.bull.setSticks((this.nPar + 1) * 2); B.toss = 0.8; this.e.puff(B.x, B.z, 0.8, 4); this.ap = q; if (q > 0.55) this.a.ole(q * 0.8); } else this.a.uy(); S.emocion = clamp(S.emocion + (q - 0.45) * (p.yo ? 15 : 6), 0, 100); this.di(q > 0.85 ? '¡Par en todo lo alto!' : q > 0.55 ? 'Par bien puesto' : q > 0.3 ? 'Par desigual' : 'Se cae el par', q > 0.55 ? 'oro' : ''); if (p.yo) { this.ui('par', { on: false }); } }
    if (u > 0.57 && B.st === 'guiado') { B.gx = w.x; B.gz = w.z; B.gv = 3.4; B.glow = 0.4; } // sale persiguiendo al banderillero hasta que le meten el capote
    if (u >= 1) { this.nPar++; this.par = null; this.tF = 0; this.vz = false; w.act = null; w.p = 0; if (p.yo) w.st = 'libre'; else w.palos = w.suelto = false; B.v *= 0.6; if (this.nPar < 3) { this.abrega(); if (p.yo) { w.act = 'banderillas'; this.ui('modo', { gordo: 'Llamarlo', ter: 'Que sigan ellos', guia: `Par ${this.nPar} de 3. Vuelve a los medios mientras lo fijan` }); } } else { this.sub = 'quite'; this.tS = 0; this.ib = -1; if (p.yo) this.ui('modo', { gordo: '', ter: '', guia: '' }); if (B.st !== 'sigue') { B.st = 'sujeto'; B.gh = B.h; } } }
  },
  banderillas(dt) {
    const S = this.sim, B = S.B, T = S.T; this.llamaT = max(0, (this.llamaT || 0) - dt); this.llama = damp(this.llama || 0, this.llamaT > 0 && !this.par ? 1 : 0, 9, dt);
    if (this.nPar >= 3) { this.tS += dt; const p = S.ps[p3(S.ps, B)]; if (B.st !== 'sigue') { B.st = 'sigue'; B.sig = p; } B.llama = 1; p.act = 'quite'; p.side = 1; p.p = 0.4 + 0.3 * sin(this.t * 3.5); S.ve(p, B.x + sin(B.h) * CAPA, B.z + cos(B.h) * CAPA, 4, dt, atan2(B.x - p.x, B.z - p.z)); S.aparta(p, 0.23, 0.05); if (this.tS > 2.4) this.ir('brindis'); return; }
    if (this.quien !== 'yo') { const [x, z] = this.deBrega(8.5, -9); if (T.st === 'fijo' || this.elige) { T.st = 'fijo'; S.ve(T, x, z, 3, dt, atan2(B.x - T.x, B.z - T.z)); T.act = null; } } else if (!this.par) { T.act = 'banderillas'; T.p = 0; }
    if (this.par) this.parStep(dt); else if (this.sub === 'brega') this.bregar(dt); else if (this.sub === 'cita') this.citaBand(dt); this.puestosBand(dt);
  },
  clavar() { const p = this.par; if (!p || !p.yo || p.q !== null) return; const u = p.t / p.D; if (u < 0.2) return; p.q = clamp(1.1 - abs(u - 0.5) / 0.13); },
  // Quién lleva los palos en la mano ahora mismo
  conPalos() { if (this.fase !== 'banderillas' || this.nPar >= 3) return null; const A = this.app, P = this.par; if (P) return P.puesto ? null : P.yo ? A.tor : A.peones[this.ib]; return this.quien === 'yo' ? A.tor : this.quien ? A.peones[this.ib] : null; },
  camBand(o) {
    const S = this.sim, B = S.B, P = this.par, port = innerWidth < innerHeight; if (!P && this.quien === 'yo') { this.cBa = null; return; } o.modo = 'libre';
    if (P) { const w = P.w, m = P.t / P.D, a = P.a + 1.02 * this.sal, x = lerp(P.x0, P.x0 + sin(P.a) * P.d, 0.42), z = lerp(P.z0, P.z0 + cos(P.a) * P.d, 0.42), D = (port ? 12.5 : 10.5) - 3 * smooth(0.1, 0.5, m); o.pos = v3(x + sin(a) * D, 1.9, z + cos(a) * D); S.inside(o.pos, 0.6); o.at = v3((w.x * 0.55 + B.x * 0.45), 1.05, (w.z * 0.55 + B.z * 0.45)); o.fov = port ? 62 : lerp(50, 38, smooth(0.05, 0.45, m)); o.k = 4; if (this.cBa !== P) { this.cBa = P; o.corte = P.yo; } return; }
    const n = this.nB, k = -this.sal, p = S.ps[max(0, this.ib)], c = this.sub === 'cita' && this.quien ? 0.45 : 0.18, D = port ? 15 : 11.5; o.pos = v3(this.sB.x + n[0] * 8 + n[1] * k * D, 3.2, this.sB.z + n[1] * 8 - n[0] * k * D); S.inside(o.pos, 1); o.at = v3(lerp(B.x, p.x, c), 0.9, lerp(B.z, p.z, c)); o.fov = port ? 62 : 46; o.k = 1.8; if (this.cBa !== this.nPar) { o.corte = this.cBa === undefined; this.cBa = this.nPar; }
  },

  // ================= CAMBIO DE ESPADA =================
  // El toro queda solo en los medios. El torero anda hasta tablas, el mozo de espadas le cambia desde el callejón la ayuda por el acero
  // y vuelve a la cara: todavía faltan los últimos muletazos antes de cuadrarlo.
  iniEstoque() {
    const S = this.sim, T = S.T, B = S.B, A = this.app; S.serieFin(); S.lidiando = false; S.setTool('muleta'); A.tor.setTool('muleta'); this.musicaOff(); S.psFijo = false; Object.assign(B, { st: 'sujeto', gh: B.h, gyaw: 0, glow: 0.22 }); const a0 = atan2(T.x / S.ex, T.z); let a = null; for (let i = 0; i < 60 && a === null; i++) { const q = wrap(a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.1), x = sin(q) * S.R * S.ex, z = cos(q) * S.R; if (![...BURLADEROS, PI, 0, PI / 2].some((b) => abs(wrap(b - q)) * S.R < 3.2) && hypot(B.x - x, B.z - z) > 8) a = q; }
    a ??= a0; const r = S.R - 1.35; this.es = { a, t: 0, ir: true, x: sin(a) * r * S.ex, z: cos(a) * r }; T.st = 'libre'; T.act = null; T.p = 0; T.paseo = 0; this.quietoT = 0; this.aceroOn = false; A.tor.swordOff = false; this.silencio = 0; this.ap = 0.25; this.ui('modo', { gordo: 'Ir directo', ter: '', guia: 'Ve andando a tablas: el mozo de espadas espera en el callejón' }); this.di('A por la espada de matar', 'oro'); this.mozo = A.mozoEspadas(); this.mozo.show(true); this.mozo.yaw = null;
  },
  saltaEstoque() { const e = this.es, S = this.sim, T = S.T; if (!e) return; if (e.ir) { const r = S.R - 4.2; if (hypot(T.x - e.x, T.z - e.z) > 5) { T.x = sin(e.a) * r * S.ex; T.z = cos(e.a) * r; T.h = e.a; this.app.tor.yaw = null; this.corte = true; } this.quietoT = 9; } else if (e.t > 0.6) e.t = max(e.t, RELEVO[2] + 0.9); },
  cambioEstoque(dt) {
    const S = this.sim, T = S.T, B = S.B, A = this.app, e = this.es, a = e.a, I = S.input, [t1, t2, t3, t4] = RELEVO; B.gyaw = clamp(wrap(atan2(T.x - B.x, T.z - B.z) - B.h), -0.7, 0.7) * 0.7;
    if (e.ir) { // camino de tablas, con la muleta en la izquierda y la ayuda en la derecha
      const dx = e.x - T.x, dz = e.z - T.z, l = hypot(dx, dz), m = hypot(I.mx, I.mz); this.quietoT = m > 0.15 && !this.auto ? 0 : this.quietoT + dt; T.st = 'libre'; if (this.auto || this.quietoT > 2.2) { I.mx = dx / l * 0.8; I.mz = dz / l * 0.8; I.run = false; } T.look = 0; A.marca(e.x, e.z, 0.85, l < 3, this.t); if (l < 0.75 || this.tF > 45) { I.mx = I.mz = 0; e.ir = false; e.t = 0; e.x0 = T.x; e.z0 = T.z; T.st = 'fijo'; A.marca(null); this.ui('modo', { gordo: 'Seguir', guia: '' }); } return;
    }
    e.t += dt; const t = e.t, k = smooth(0, t1, t), q = smooth(t3 + 0.5, t3 + 1.5, t), r = S.R - lerp(0.62, 1.5, q); if (t < t3 + 0.5) { T.x = lerp(e.x0, sin(a) * r * S.ex, k); T.z = lerp(e.z0, cos(a) * r, k); T.v = k < 0.95 ? 1 : 0; T.h = a; } else { T.x = sin(a) * r * S.ex; T.z = cos(a) * r; T.v = q > 0.03 && q < 0.97 ? 0.8 : 0; const h = atan2(B.x - T.x, B.z - T.z); T.h = a + wrap(h - a) * smooth(t3 + 0.6, t3 + 1.5, t); }
    T.act = t < t1 - 0.25 ? null : t < t3 + 0.2 ? 'espada' : t < t3 + 1.1 ? 'mira-espada' : null; T.p = t < t3 + 0.2 ? smooth(t1 - 0.25, t1 + 0.45, t) : smooth(t3 + 0.2, t3 + 0.8, t); A.tor.swordOff = t > t2 && t < t3; this.aceroOn = t >= t3; if (t > t2 && !e.d) { e.d = true; this.a.clic(); this.di('Le da al mozo la ayuda, que es de madera'); } if (t > t3 && !e.c) { e.c = true; this.a.filo(); this.di('Toma el estoque de acero', 'oro'); this.ap = 0.35; }
    if (t > t4) { this.mozo.show(false); if (this.o.tutorial) { S.B.x = T.x - sin(a) * 6 * S.ex; S.B.z = T.z - cos(a) * 6; S.B.h = a; this.ir('matar'); } else { this.ultima = S.series.length; this.vuelve = true; this.ir('muleta'); } }
  },
  visEstoque(d) {
    const S = this.sim, A = this.app, e = this.es, m = this.mozo, a = e.a, [t1, t2, t3] = RELEVO, r = S.R + 0.62, t = e.ir ? 0 : e.t, p = smooth(t1 - 0.4, t1 + 0.3, t) * (1 - smooth(t3 + 0.1, t3 + 0.7, t)); m.mira = null; m.update({ x: sin(a) * r * S.ex, z: cos(a) * r, h: a + PI, v: 0, act: 'ofrece', p }, d);
    const u = [sin(a), cos(a)]; if (t < t3) A.acero(m.gL, _v.set(u[1] * -0.55, 0.85, u[0] * 0.55), true); else A.acero(null); if (t > t2) { A.ayudaMano(m.gR, _w.set(u[1] * 0.5, 0.9, -u[0] * 0.5)); } else A.ayudaMano(null);
  },
  camEstoque(o) { const S = this.sim, T = S.T, e = this.es, a = e.a, port = innerWidth < innerHeight, [, , t3] = RELEVO; o.modo = 'libre'; if (e.ir) { const l = hypot(e.x - T.x, e.z - T.z) || 1, ux = (e.x - T.x) / l, uz = (e.z - T.z) / l; o.pos = v3(T.x - ux * 4.4 + uz * 1.4, 2, T.z - uz * 4.4 - ux * 1.4); o.at = v3(T.x + ux * min(3, l * 0.6), 1.15, T.z + uz * min(3, l * 0.6)); o.fov = port ? 60 : 46; o.k = 3; return; } const q = smooth(t3 + 0.4, t3 + 1.5, e.t), R = S.R, x = sin(a) * R * S.ex, z = cos(a) * R; o.pos = v3(x - sin(a) * lerp(0.75, 1.4, q) + cos(a) * 2.25, 1.55, z - cos(a) * lerp(0.75, 1.4, q) - sin(a) * 2.25); o.at = v3(lerp(x, T.x, q), lerp(1.32, 1.45, q), lerp(z, T.z, q)); o.fov = port ? 58 : 42; o.k = 3; if (!e.cc) { e.cc = true; o.corte = true; } },

  // ================= PAÑUELOS, PALCO Y TROFEOS =================
  presi() { return this.e.plaza.userData.presi; },
  finPalco() { for (const m of this.presi()?.pan || []) { m.visible = false; m.scale.y = 0.001; } this.panNaranja(false); this.app.ayudaMano(null); this.aceroOn = false; },
  acto_(a) { this.acto = a; this.tA = 0; this.corteF = true; },
  saltaActo() { if (this.tA < 0.7) return; if (this.acto === 'arrastre') this.finArrastre(); else if (this.acto === 'panuelos') this.iniPalco(); else if (this.acto === 'palco') this.iniEntrega(); else if (this.acto === 'entrega' && !this.dado) this.solo = true; },
  iniPalco() { this.acto_('palco'); const n = this.res.orejas + (this.res.rabo ? 1 : 0); this.app.bull.group.visible = false; this.nPan = n; this.di(this.res.indulto ? 'El premio al torero…' : n ? 'La presidencia decide…' : 'La presidencia no concede la oreja', n ? 'oro' : 'mal'); if (!n) this.a.pitos(); },
  iniEntrega() {
    if (!this.res.orejas) return this.iniVuelta(); this.acto_('entrega'); const S = this.sim, T = S.T, A = this.app, a = PI / 2 - 0.42; this.dado = 0; this.solo = !!this.auto; this.quietoT = 0; this.alg = { x: sin(a) * (S.R - 3.4) * S.ex, z: cos(a) * (S.R - 3.4), h: a + PI }; T.x = sin(a) * (S.R - 12.5) * S.ex; T.z = cos(a) * (S.R - 12.5); T.h = a; T.v = 0; T.st = 'libre'; T.act = null; T.p = 0; T.paseo = 0; S.B.st = 'fuera'; S.psFijo = true; A.tor.yaw = null; const m = this.mozo = A.alguacil(); m.setTool('none'); m.show(true); m.yaw = null; this.panV = 0.25; this.ap = 0.9;
    this.ui('modo', { gordo: 'Que vaya solo', guia: this.res.indulto ? 'El toro vive: acércate, que la entrega es simbólica' : 'Acércate a recoger los trofeos' }); this.di(this.res.indulto ? this.res.res : this.res.rabo ? '¡Dos orejas y rabo!' : this.res.orejas > 1 ? '¡Dos orejas!' : '¡Una oreja!', 'oro');
  },
  iniVuelta() { this.acto_('vuelta'); this.panV = this.res.orejas ? 0.3 : 0.2; if (this.res.orejas) this.a.musica(true); const T = this.sim.T; T.st = 'fijo'; T.act = 'saludo'; T.trofeo = this.res.orejas > 0 && !this.res.indulto; this.ui('modo', { guia: '' }); this.ui('finVer'); this.app.marca(null); },
  ceremonia(d) {
    const S = this.sim, T = S.T, A = this.app; this.tA += d; if (this.acto === 'arrastre') { this.arrastreStep(d); return; }
    if (this.acto === 'panuelos') { if (this.tA > 4.4) this.iniPalco(); return; }
    if (this.acto === 'palco') { const P = this.presi()?.pan || [], n = this.nPan; P.forEach((m, i) => { const t = this.tA - 1.1 - i * 0.75; if (i < n && t > 0) { if (!m.visible) { m.visible = true; this.a.ole(0.6 + i * 0.2); this.ap = 1; this.di(['¡Una oreja!', '¡Dos orejas!', '¡Y el rabo!'][i], 'oro'); } m.scale.y = max(0.001, smooth(0, 0.35, t)); } }); if (this.tA > (n ? 3 + n * 0.75 : 3)) this.iniEntrega(); return; }
    if (this.acto === 'entrega') {
      const g = this.alg, I = S.input, dx = g.x - T.x, dz = g.z - T.z, l = hypot(dx, dz); if (!this.dado) { const m = hypot(I.mx, I.mz); this.quietoT = m > 0.15 ? 0 : this.quietoT + d; if (this.solo || (!this.auto && this.quietoT > 5)) { I.mx = dx / l * 0.75; I.mz = dz / l * 0.75; I.run = false; } S.torero(d); T.look = 0; A.marca(g.x + sin(g.h) * 1.05, g.z + cos(g.h) * 1.05, 0.8, true, this.t); if (l < 1.35) { this.dado = 0.001; T.st = 'fijo'; T.v = 0; A.marca(null); this.ui('modo', { guia: '' }); } }
      else { this.dado += d; T.st = 'fijo'; T.v = 0; const f = [g.x + sin(g.h) * 1.12, g.z + cos(g.h) * 1.12], k = 1 - Math.exp(-6 * d); T.x += (f[0] - T.x) * k; T.z += (f[1] - T.z) * k; T.h = g.h + PI; T.act = 'recoge'; T.p = smooth(0.1, 0.7, this.dado) * (1 - smooth(1.7, 2.2, this.dado)); if (this.dado > 1.1 && !this.yaDado) { this.yaDado = true; T.trofeo = !this.res.indulto; this.a.ole(1); this.ap = 1; } if (this.dado > 2.3) this.iniVuelta(); }
      return;
    }
    this.pasear(d);
  },
  pasear(d) {
    const S = this.sim, T = S.T, B = S.B; if (this.res.herido) { T.st = 'caido'; if (!T.llega) S.step(d); return; } const r = S.R - 4.5; if (!(this.res.orejas || this.res.peticion || this.res.n.total > 5.2)) return; if (!this.pa) { this.pa = atan2(T.x / S.ex, T.z); this.pr = hypot(T.x / S.ex, T.z); if (B.st === 'muerto') this.app.bull.group.visible = this.tF < 2.5; }
    const giro = this.res.orejas || this.res.peticion; this.pr = damp(this.pr, r, 0.7, d); if (giro) this.pa += d * 1.35 / r; const x = sin(this.pa) * this.pr * S.ex, z = cos(this.pa) * this.pr, vv = hypot(x - T.x, z - T.z) / max(d, 0.001); if (vv > 0.2 && vv < 20) T.h = giro ? atan2(x - T.x, z - T.z) : T.h; T.x = x; T.z = z; T.v = min(vv, 2); if (this.tF > 3) this.app.bull.group.visible = false;
    if (this.res.orejas && !this.hombro && this.o.hombros?.(this.res)) { this.hombro = true; this.app.peon.show(true); this.app.peon.setTool('none'); }
  },
  visFin(d) {
    const A = this.app, S = this.sim, g = this.alg, m = this.mozo; if (!this.res) return; if (this.acto === 'arrastre') { this.visArrastre(d); return; } const n = this.res.orejas, rb = this.res.rabo; if (this.acto === 'entrega') { if (!m.group.visible) m.show(true); m.mira = null; m.update({ x: g.x, z: g.z, h: g.h, v: 0, act: 'ofrece', p: this.dado ? 1 : 0.35, trofeo: !this.res.indulto }, d); if (!this.res.indulto) A.premio(S.T.trofeo ? A.tor : m, n, rb); } else if (this.acto === 'vuelta' && n) { if (this.tA < 6) { const r = this.tA < 2.4 ? 1.3 : 0; g.x -= sin(g.h) * r * d; g.z -= cos(g.h) * r * d; } if (this.tA < 6) m.update({ x: g.x, z: g.z, h: g.h, v: this.tA < 2.4 ? 1.3 : 0, back: true, act: null, p: 0 }, d); else if (this.tA < 6.2) m.show(false); if (!this.res.indulto) A.premio(A.tor, n, rb); }
  },
  camFin(o) {
    const S = this.sim, T = S.T, t = this.tA, R = S.R, port = innerWidth < innerHeight; o.modo = 'libre'; if (this.corteF) { this.corteF = false; o.corte = true; }
    if (this.acto === 'arrastre') { this.camArrastre(o); return; }
    if (this.acto === 'panuelos') { const a = 0.35 + t * 0.15; o.pos = v3(0, 4, 0); o.at = v3(sin(a) * R, 6.5, cos(a) * R); o.fov = port ? 54 : 42; if (!this.c4) { this.c4 = true; o.corte = true; } return; }
    if (this.acto === 'palco') { const p = this.presi(), D = lerp(13, 7.5, smooth(0, 2.6, t)) * (port ? 1.35 : 1), n = [-sin(p.rot), -cos(p.rot)]; o.pos = v3(p.x + n[0] * D + n[1] * 1.6, p.y + 1.5 - D * 0.1, p.z + n[1] * D - n[0] * 1.6); o.at = v3(p.x, p.y + 1.55, p.z); o.fov = 38; o.k = 6; return; }
    if (this.acto === 'entrega') { const g = this.alg, l = hypot(g.x - T.x, g.z - T.z) || 1, ux = sin(g.h), uz = cos(g.h); if (this.dado) { if (!this.c6) { this.c6 = true; o.corte = true; } o.pos = v3(g.x + ux * 0.9 + uz * 3.2, 1.55, g.z + uz * 0.9 - ux * 3.2); o.at = v3(g.x + ux * 0.5, 1.2, g.z + uz * 0.5); o.fov = port ? 58 : 40; } else { o.pos = v3(T.x + ux * 5 + uz * 1.3, 2.1, T.z + uz * 5 - ux * 1.3); o.at = v3(lerp(T.x, g.x, min(0.5, 2.5 / l)), 1.15, lerp(T.z, g.z, min(0.5, 2.5 / l))); o.fov = port ? 58 : 44; o.k = 4; } return; }
    const a = T.h + 0.75; o.pos = v3(T.x + sin(a) * 4.4, 1.5 + (this.hombro ? 0.6 : 0), T.z + cos(a) * 4.4); const w = port ? 0 : 1.25; o.pos.x -= cos(a) * w; o.pos.z += sin(a) * w; o.at = v3(T.x - cos(a) * w, (this.hombro ? 1.7 : 1.15) - (w ? 0 : 1), T.z + sin(a) * w); o.fov = w ? 42 : 58; o.k = 5; if (!this.c5) { this.c5 = true; o.corte = true; }
  },
};
const _v = v3(0, 0, 0), _w = v3(0, 0, 0);
const p3 = (ps, B) => { let m = 99, k = 0; ps.forEach((p, i) => { const d = hypot(p.x - B.x, p.z - B.z); if (d < m) { m = d; k = i; } }); return k; }; // el peón más cercano al toro
