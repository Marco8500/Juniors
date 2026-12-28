// Tercios en los que manda el jugador: poner el toro en suerte, mover al picador, banderillear, cambiar de espada y recoger los trofeos.
// Se mezcla en DireccionLidia (lidia.js).
import * as THREE from 'three';
import { BURLADEROS } from './salida.js';
import { clamp, lerp, damp, smooth } from './rig.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, atan2, hypot, PI, abs, min, max } = Math;
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const LEJOS = 8.6; // metros del caballo al sitio donde se deja el toro, más allá de la segunda raya
const PICA = 1.86; // del eje del caballo al centro del toro cuando este llega al peto
const RELEVO = [1.6, 2.6, 3.6, 5.6]; // llega a tablas, entrega la ayuda, toma el acero, vuelve

export const Tercios = {
  // ================= VARAS =================
  iniVaras() { const S = this.sim, an = -1.6, r = S.R - 2.6; this.cab = { x: sin(an) * r * S.ex, z: cos(an) * r, an, h: atan2(-cos(an), sin(an)), v: 0, w: 0, ph: 0, giro: 0 }; this.app.caballo(this.cab); this.puya = null; this.preVara(); },
  // El torero lleva al toro en el capote hasta dejarlo en suerte
  preVara() {
    const c = this.cab, S = this.sim, T = S.T, B = S.B, n = [-sin(c.an), -cos(c.an)]; this.puya = { t: 0, on: false, c: 0, cita: 0, en: 0 }; c.va = undefined; this.sub = 'colocar'; this.spot = { x: c.x + n[0] * LEJOS, z: c.z + n[1] * LEJOS }; S.lidiando = false;
    if (this.puyazos.length) { const l = S.r() < 0.5 ? 1 : -1; B.x = c.x + n[0] * 13 - n[1] * 7 * l; B.z = c.z + n[1] * 13 + n[0] * 7 * l; S.inside(B, 3); B.h = atan2(c.x - B.x, c.z - B.z); B.v = 0; }
    if (this.puyazos.length || hypot(T.x - this.spot.x, T.z - this.spot.z) > 16) { T.x = B.x - n[0] * 3.4 + n[1] * 1; T.z = B.z - n[1] * 3.4 - n[0] * 1; S.inside(T, 2); } T.st = 'libre'; T.act = null; T.p = 0; T.paseo = 0; B.st = 'sigue'; B.tS = 0; B.llama = 1.5; this.corte = true; this.ui('varas', { espera: true });
    this.ui('modo', { gordo: 'Llamar', ter: 'Que lo pare la cuadrilla', guia: 'Lleva al toro en el capote hasta el círculo, delante del caballo' }); this.di('Coloca tú al toro en suerte', 'oro');
  },
  dejar() { // queda fijado delante del caballo y el torero se aparta
    const S = this.sim, B = S.B, T = S.T, c = this.cab; if (this.sub !== 'colocar') return; this.sub = 'salir'; this.puya.t = 0; const L = 0.75; this.guiar(lerp(B.x, this.spot.x, L), lerp(B.z, this.spot.z, L), 1.6, atan2(c.x - this.spot.x, c.z - this.spot.z)); T.st = 'fijo'; T.act = null; const n = [-sin(c.an), -cos(c.an)], l = (T.x - this.spot.x) * -n[1] + (T.z - this.spot.z) * n[0] > 0 ? 1 : -1; this.sitio = { x: this.spot.x - n[1] * l * 5.6 + n[0], z: this.spot.z + n[0] * l * 5.6 + n[1] }; S.inside(this.sitio, 1.4); this.app.marca(null); this.ui('modo', { guia: '' }); this.di('El toro queda en suerte', 'oro'); this.ap = 0.3;
  },
  citarVaras() {
    const S = this.sim, B = S.B, p = this.puya; if (this.sub === 'colocar') { this.a.voz(); if (p.en > 0) this.dejar(); else { B.llama = 2.4; if (B.st !== 'sigue') { B.st = 'sigue'; B.tS = 0; } } }
    else if (this.sub === 'cita' && p.t - (p.uc || -1) > 0.45) { p.uc = p.t; this.a.voz(); const d = hypot(B.x - this.cab.x, B.z - this.cab.z); p.cita += 0.3 + B.bravura * 0.28 + clamp((LEJOS - d) * 0.09, -0.15, 0.3); this.cab.ofr = 1; if (p.cita < 1) this.di('El toro duda: insiste o acércale el caballo'); }
  },
  tercioVaras() { if (this.sub === 'colocar' && !this.ayudan) { this.ayudan = true; this.guiar(this.spot.x, this.spot.z, 4.6, atan2(this.cab.x - this.spot.x, this.cab.z - this.spot.z)); this.di('La cuadrilla pone el toro en suerte'); } else if (this.sub === 'elige') this.ir('banderillas'); },
  varas(dt) {
    const S = this.sim, B = S.B, T = S.T, c = this.cab, p = this.puya, I = S.input, s = this.sub; p.t += dt; c.ofr = max(0, (c.ofr || 0) - dt * 0.6); if (['salir', 'cita', 'viene', 'puya'].includes(s) && this.sitio) S.ve(T, this.sitio.x, this.sitio.z, 3.2, dt, atan2(B.x - T.x, B.z - T.z));
    if (s === 'colocar') this.colocar(dt, B, T, c, p, I);
    else if (s === 'salir') { if (p.t > 1.7) { this.sub = 'cita'; p.t = 0; p.uc = -1; this.corte = true; B.st = 'sujeto'; B.glow = 0.12; this.ui('modo', { gordo: 'Citar<br>Picar', ter: null, guia: 'Mueve el caballo, preséntale el peto y cita al toro' }); this.di('Ahora mandas en el picador', 'oro'); } }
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
    const S = this.sim, q = this.spot, dq = hypot(B.x - q.x, B.z - q.z), d = S.dist;
    if (this.auto) { // el piloto se pone más allá del sitio, en línea con el toro
      const l = max(0.5, dq), k = dq > 2 ? 1 : 0, gx = q.x + (q.x - B.x) / l * 2.6 * k, gz = q.z + (q.z - B.z) / l * 2.6 * k, ex = gx - T.x, ez = gz - T.z, e = hypot(ex, ez), v = d > 6 ? 0.25 : 1; I.run = false; I.mx = e > 0.3 && k ? ex / e * v : 0; I.mz = e > 0.3 && k ? ez / e * v : 0; if (d > 10) B.llama = 1; if (p.t > 16) this.tercioVaras();
    }
    if (T.st === 'libre') T.act = B.st === 'sigue' && d < 8.5 ? 'quite' : null; T.theta = 0.55 + 0.4 * sin(p.t * 2.1); T.handY = 0.8; T.rad = 1.1;
    for (const [o, r] of [[T, 0.35], [B, 0.95]]) this.fueraCab(o, r); // nadie atraviesa el caballo
    if (this.ayudan) { T.act = null; p.t2 = (p.t2 || 0) + dt; if (B.lleg || p.t2 > 9) { this.ayudan = false; p.t2 = 0; this.dejar(); } return; }
    if (dq < 2.3) { p.en += dt; if (p.en - dt === 0) { this.a.clic(); this.ui('modo', { gordo: 'Dejarlo', guia: 'Ahí está bien: párate o déjalo en suerte' }); } if (p.en > (this.auto ? 0.5 : 1.4) && T.v < 0.3 && B.v < 0.6) this.dejar(); } else if (p.en) { p.en = 0; this.ui('modo', { gordo: 'Llamar', guia: 'Llévalo hasta el círculo, delante del caballo' }); }
    if (d > 11 && !p.av) { p.av = true; this.di('Se te ha quedado atrás: llámalo'); } if (d < 8) p.av = false;
  },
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
  visVaras(d, morro) { const c = this.cab, B = this.sim.B, A = this.app, s = this.sub; c.va = atan2(c.x - B.x, c.z - B.z); if (['colocar', 'salir', 'elige'].includes(s)) { c.v = 0; c.gw = 0; this.pasoCab(d); c.va = c.an; } A.picar(c, s === 'puya' ? 1 : 0, morro, d); if (s === 'colocar') A.marca(this.spot.x, this.spot.z, 2.1, this.puya.en > 0, this.t); else A.marca(null); },
  camVaras(o) {
    const S = this.sim, T = S.T, B = S.B, c = this.cab, port = innerWidth < innerHeight, s = this.sub; o.modo = 'libre';
    if (s === 'colocar' || s === 'salir') { const q = this.spot, n = this.nV = [-(c.x - q.x) / LEJOS, -(c.z - q.z) / LEJOS], ax = (T.x + B.x) * 0.36 + q.x * 0.28, az = (T.z + B.z) * 0.36 + q.z * 0.28, w = max(hypot(T.x - q.x, T.z - q.z), hypot(B.x - q.x, B.z - q.z)), D = (port ? 11 : 7.5) + min(10, w * 0.6); o.pos = v3(ax + n[0] * D + n[1] * D * 0.28, 3.1 + D * 0.12, az + n[1] * D - n[0] * D * 0.28); o.at = v3(ax - n[0] * 1.6, 0.9, az - n[1] * 1.6); o.fov = port ? 62 : 46; o.k = 2.4; return; }
    if (s === 'cita' || s === 'viene') { const dx = B.x - c.x, dz = B.z - c.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; const D = port ? 5.6 : 4.4, l = port ? 1.5 : 2.7; o.pos = v3(c.x - ux * D + uz * l, port ? 3.9 : 3.35, c.z - uz * D - ux * l); o.at = v3(c.x + dx * 0.42, 1.05, c.z + dz * 0.42); o.fov = port ? 66 : 50; o.k = 3; return; }
    const a = c.an + 0.85; if (this.cV !== s) { this.cV = s; if (s === 'puya') o.corte = true; } o.pos = v3(c.x - sin(a) * 8.6, 2.4, c.z - cos(a) * 8.6); o.at = v3(c.x - sin(c.an) * 1.5, 1.2, c.z - cos(c.an) * 1.5); o.fov = port ? 62 : 42;
  },

  // ================= BANDERILLAS =================
  iniBanderillas() { const S = this.sim, A = this.app; this.a.clarines(); A.ocultarExtras(); this.guiar(0, -2, 5); S.T.act = null; S.T.p = 0; S.T.st = 'libre'; S.T.x = sin(2.3) * (S.R - 3.5) * S.ex; S.T.z = cos(2.3) * (S.R - 3.5); this.corte = true; this.nPar = 0; this.par = null; this.elige = true; this.sub = null; if (this.auto) { this.quien = 'cuadrilla'; this.elige = false; } else this.ui('banderillas'); },
  ponerPar(q) { this.quien = q; this.elige = false; this.par = null; this.tF = 0; this.ui('banderillas', { fuera: true }); if (q === 'yo') { this.app.tor.setTool('none'); this.sujeta(); } else { this.sub = null; this.sim.psFijo = false; this.guiar(0, -2, 4); this.ui('modo', { gordo: '', ter: '', guia: '' }); } },
  tercioBand() { if (this.sub === 'sujeta' && !this.par) { const T = this.sim.T; T.act = null; this.di('Sigue la cuadrilla'); this.ui('atencion', null); this.ponerPar('cuadrilla'); } },
  // La cuadrilla arrincona al toro contra las tablas con los capotes y lo sujeta
  sujeta() {
    const S = this.sim, B = S.B, T = S.T, a0 = atan2(B.x / S.ex, B.z), L = [0.12, 1.42, 3.05, 4.68]; let ab = L[0]; for (const a of L) if (abs(wrap(a - a0)) < abs(wrap(ab - a0))) ab = a; if (this.nPar) ab = L[(L.indexOf(ab) + 1) % 4]; this.ab = wrap(ab); const r = S.R - 3.6; this.guiar(sin(ab) * r * S.ex, cos(ab) * r, 5.2, wrap(ab + PI)); S.psFijo = true; this.sub = 'sujeta'; this.at = 0; this.tS = 0; T.st = 'libre'; T.act = 'banderillas'; T.p = 0; T.paseo = 0;
    if (!this.nPar) { T.x = sin(ab) * (S.R - 17) * S.ex; T.z = cos(ab) * (S.R - 17); B.x = sin(ab) * (r - 5) * S.ex; B.z = cos(ab) * (r - 5); this.corte = true; this.app.tor.yaw = null; for (const [i, p] of S.ps.entries()) [p.x, p.z] = this.puestoBand(i, 0); } this.ui('atencion', 0); this.ui('modo', { gordo: 'Llamarlo', ter: 'Que sigan ellos', guia: 'La cuadrilla lo sujeta. Muévete delante de él y llámalo' }); if (!this.nPar) this.di('La cuadrilla arrincona al toro', 'oro');
  },
  puestoBand(i, k) { const S = this.sim, a = this.ab, r = S.R - 3.6, l = [lerp(2.15, 8.4, k), -lerp(2.15, 8.4, k), 11.5][i], f = [lerp(2.5, 0.2, k), lerp(2.5, 0.2, k), -1.6][i], x = sin(a) * (r - f) + cos(a) * l, z = cos(a) * (r - f) - sin(a) * l, o = { x: x * S.ex, z }; S.inside(o, 0.9); S.tablas(o, 0.4); return [o.x, o.z]; },
  llamar() { if (this.sub !== 'sujeta' || this.par || this.tS - (this.uL ?? -1) < 0.55) return; this.uL = this.tS; this.a.voz(); const d = this.sim.dist; this.at = clamp((this.at || 0) + (d < 15 ? 0.17 : 0.05)); },
  peonesBand(dt, k) { const S = this.sim, B = S.B, T = S.T; for (const [i, p] of S.ps.entries()) { const [x, z] = this.puestoBand(i, k); p.suelto = false; p.side = i ? -1 : 1; p.back = k > 0.3; const d = S.ve(p, x, z, i === 2 ? 2 : 3.4, dt, atan2(B.x - p.x, B.z - p.z)); p.act = i < 2 && d < 1.2 && k < 0.6 ? 'quite' : null; p.p = 0.35 + 0.12 * sin(this.t * 3 + i * 2); S.aparta(p, 0.23, 0.05); const x0 = p.x - T.x, z0 = p.z - T.z, e = hypot(x0, z0) || 1; if (e < 1.3) { p.x += x0 / e * (1.3 - e); p.z += z0 / e * (1.3 - e); S.inside(p, 0.5); } } },
  sujetaStep(dt) {
    const S = this.sim, B = S.B, T = S.T; this.tS += dt; const listo = B.lleg || this.tS > 7; if (listo && B.st !== 'sujeto') { B.st = 'sujeto'; B.gh = B.h; } const base = wrap(this.ab + PI), d = S.dist, toT = atan2(T.x - B.x, T.z - B.z), o = wrap(toT - base), fr = cos(o); this.peonesBand(dt, smooth(0.45, 0.95, this.at)); if (!listo) return;
    const ve = d < 16 ? (fr > 0.35 ? 1 : 0.2) : 0; this.at = clamp(this.at + ve * (T.v > 0.6 ? 0.25 * (1.45 - d / 22) : -0.05) * dt - (ve ? 0 : 0.08 * dt)); const k = smooth(0.2, 0.9, this.at); B.gh = base + clamp(o, -1, 1) * k; B.gyaw = lerp(0.55 * sin(this.t * 1.7), clamp(wrap(toT - B.h), -0.5, 0.5), k); B.glow = lerp(0.35, 0.12, k); this.ui('atencion', this.at);
    if (this.at >= 1) { if (d < 6.2) { this.at = 0.96; if (!(this.avB > this.t)) { this.avB = this.t + 2.5; this.di('Muy cerca: sepárate para que tenga recorrido'); } } else if (d > 14) { this.at = 0.96; if (!(this.avB > this.t)) { this.avB = this.t + 2.5; this.di('Muy lejos: acércate'); } } else if (abs(wrap(toT - B.h)) < 0.35) this.iniPar(d); }
  },
  iniPar(d) { // el toro se arranca de largo: carrera al cuarteo, reunión y salida
    const S = this.sim, B = S.B, T = S.T, a = atan2(T.x - B.x, T.z - B.z), I = S.input, lat = I.mx * cos(a) - I.mz * sin(a), s = abs(lat) > 0.3 ? Math.sign(lat) : this.nPar % 2 ? 1 : -1, D = 2.7, M = clamp(d * 0.5, 3.4, 6), v = 4.6, ac = 5 + B.mov * 5, s0 = M - 0.35 - 1.42 * B.esc, ta = s0 < v * v / (2 * ac) ? Math.sqrt(2 * max(0.1, s0) / ac) : v / (2 * ac) + s0 / v; this.par = { t: 0, s, a, x0: B.x, z0: B.z, q: null, yo: true, d, M, u0: max(0.02, 0.5 - ta / D), D }; T.st = 'fijo'; T.act = 'banderillas'; this.sub = 'par'; this.ui('atencion', null); this.ui('modo', { gordo: 'Clavar', ter: null, guia: '' }); this.ui('par', { on: true }); this.a.voz(); this.di('¡Se arranca!', 'oro');
  },
  arcoPar(p, u) {
    let f, l; if (!p.yo) { const g = lerp(12, -4.5, u); f = g * 0.75 + 3; l = 4.4 * (1 - u * 2) ** 2 * (u < 0.5 ? 1 : 0.9) + 0.98; } else if (u < 0.5) { const q = u * 2; f = lerp(p.d, p.M, q); l = 0.98 * smooth(0, 1, q) + 2.3 * sin(PI * q) ** 1.3 * (1 - 0.35 * q); } else { const q = u * 2 - 1; f = p.M - 6.2 * q; l = 0.98 + 3.2 * q * q; }
    const o = { x: p.x0 + sin(p.a) * f + cos(p.a) * p.s * l, z: p.z0 + cos(p.a) * f - sin(p.a) * p.s * l }; if (p.yo) this.sim.inside(o, 0.7); return [o.x, o.z];
  },
  banderillas(dt) {
    const S = this.sim, B = S.B, T = S.T, A = this.app; if (this.elige) { T.h = atan2(B.x - T.x, B.z - T.z); if (this.tF > 1.5 && !this.par) T.st = 'libre'; return; } if (this.sub === 'sujeta' && !this.par) return this.sujetaStep(dt);
    if (!this.par) { if (this.tF < 1.6 && !(B.lleg)) return; if (this.nPar >= 3) { this.ir('brindis'); return; } if (this.quien === 'yo') { this.sujeta(); return; } const s = this.nPar % 2 ? 1 : -1; this.par = { t: 0, s, a: B.h, x0: B.x, z0: B.z, q: 0.62 + S.r() * 0.3, yo: false, u0: 0.16, D: 2.7 }; const w = this.peon; w.on = true; w.act = 'banderillas'; A.peon.show(true); A.peon.setTool('none'); T.st = 'libre'; T.act = null; this.a.voz(); }
    const p = this.par, w = p.yo ? T : this.peon; if (p.yo) this.peonesBand(dt, 1); p.t += dt; const u = clamp(p.t / p.D), [x, z] = this.arcoPar(p, u), [x2, z2] = this.arcoPar(p, min(1, u + 0.02)); w.v = u < 0.98 ? hypot(x2 - x, z2 - z) / 0.02 / p.D : w.v; const rum = u < 0.98 ? atan2(x2 - x, z2 - z) : w.h; w.x = x; w.z = z; w.h = u < 0.42 ? rum : u < 0.56 ? atan2(B.x - x, B.z - z) : rum; w.p = clamp(u / 0.62);
    if (u > p.u0 && !p.arr) { p.arr = true; Object.assign(B, { st: 'guiado', gx: p.x0 + sin(p.a) * 12, gz: p.z0 + cos(p.a) * 12, gv: 4.6, gh: undefined, lleg: false, glow: 0.7 }); this.a.bufido(); } if (p.yo) this.ui('par', { u });
    if (u > 0.5 && !p.puesto && (p.q !== null || u > 0.56)) { p.puesto = true; const q = p.q ?? 0.1; this.pares.push(q); if (q > 0.3) { A.bull.setSticks((this.nPar + 1) * 2); B.toss = 0.8; this.e.puff(B.x, B.z, 0.8, 4); this.ap = q; if (q > 0.55) this.a.ole(q * 0.8); } else this.a.uy(); S.emocion = clamp(S.emocion + (q - 0.45) * (p.yo ? 15 : 6), 0, 100); this.di(q > 0.85 ? '¡Par en todo lo alto!' : q > 0.55 ? 'Par bien puesto' : q > 0.3 ? 'Par desigual' : 'Se cae el par', q > 0.55 ? 'oro' : ''); }
    if (u >= 1) { this.nPar++; this.par = null; this.tF = 0; this.guiar(this.nPar % 2 ? 3 : -3, this.nPar % 2 ? 3 : -4, 4); if (p.yo) { T.act = null; T.p = 0; T.st = 'libre'; this.sub = null; this.ui('par', { on: false }); this.ui('modo', { guia: this.nPar < 3 ? `Par ${this.nPar} de 3` : '' }); } else { w.act = null; w.v = 0; if (this.nPar >= 3) setTimeout(() => { if (this.fase !== 'banderillas') A.peon.show(false); }, 500); } }
  },
  clavar() { const p = this.par; if (!p || !p.yo || p.q !== null) return; const u = p.t / p.D; if (u < 0.2) return; p.q = clamp(1.1 - abs(u - 0.5) / 0.13); },

  // ================= CAMBIO DE ESPADA =================
  // El toro queda parado, el torero va a tablas, deja la ayuda y toma el estoque de matar
  iniEstoque() {
    const S = this.sim, T = S.T, B = S.B, A = this.app; S.serieFin(); S.lidiando = false; S.setTool('muleta'); A.tor.setTool('muleta'); this.musicaOff(); this.a.clarines(); B.st = 'quieto'; B.glow = 0.3; B.v = 0; if (S.inside(B, 5)) B.turn = 0; const a0 = atan2(T.x / S.ex, T.z); let a = null; for (let i = 0; i < 40 && a === null; i++) { const q = wrap(a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.12), x = sin(q) * S.R * S.ex, z = cos(q) * S.R; if (![...BURLADEROS, PI, 0, PI / 2].some((b) => abs(wrap(b - q)) * S.R < 3.2) && hypot(B.x - x, B.z - z) > 6) a = q; }
    a ??= a0; this.es = { a, t: 0 }; T.st = 'fijo'; T.act = null; T.p = 0; T.paseo = 0; const r = S.R - 4.4; T.x = sin(a) * r * S.ex; T.z = cos(a) * r; T.h = a; T.v = 1.6; A.tor.yaw = null; this.aceroOn = false; A.tor.swordOff = false; this.corte = true; this.silencio = 0; this.ap = 0.2; this.ui('modo', { gordo: 'Seguir', guia: '' }); this.di('Va a por el estoque de matar', 'oro');
    this.mozo = A.peones[1]; this.mozo.setTool('none'); this.mozo.show(true); this.mozo.yaw = null;
  },
  saltaEstoque() { if (this.es?.t > 0.8) this.ir('matar'); },
  cambioEstoque(dt) {
    const S = this.sim, T = S.T, A = this.app, e = this.es, [t1, t2, t3, t4] = RELEVO; e.t += dt; const t = e.t, a = e.a, k = clamp(t / t1), r = S.R - lerp(4.4, 0.62, k * (2 - k) * 0.35 + k * 0.65); if (t < t1 + 0.1) { T.x = sin(a) * r * S.ex; T.z = cos(a) * r; T.v = 2.3 * (1 - smooth(0.8, 1, k)); T.h = a; } else T.v = 0;
    T.act = t < t1 - 0.35 ? null : t < t3 + 0.25 ? 'espada' : 'mira-espada'; T.p = t < t3 + 0.25 ? smooth(t1 - 0.35, t1 + 0.35, t) : smooth(t3 + 0.25, t3 + 1, t); if (t > t3 + 0.9) T.h = a + 1.25 * smooth(t3 + 0.9, t3 + 1.7, t);
    if (t > t3 + 0.6) { const q = smooth(t3 + 0.6, t3 + 1.6, t), r2 = S.R - lerp(0.62, 1.25, q); T.x = sin(a) * r2 * S.ex; T.z = cos(a) * r2; T.v = q > 0.02 && q < 0.98 ? 0.7 : 0; } A.tor.swordOff = t > t2 && t < t3; this.aceroOn = t >= t3; if (t > t2 && !e.d) { e.d = true; this.a.clic(); this.di('Deja la espada de ayuda, de madera'); } if (t > t3 && !e.c) { e.c = true; this.a.golpe(); this.di('Toma el estoque de matar, de acero', 'oro'); this.ap = 0.35; } if (t > t4) this.ir('matar');
  },
  visEstoque(d) {
    const S = this.sim, A = this.app, e = this.es, m = this.mozo, a = e.a, [t1, t2, t3] = RELEVO; if (!m.group.visible) m.show(true); const r = S.R + 0.62, p = smooth(t1 - 0.4, t1 + 0.3, e.t) * (1 - smooth(t3 + 0.1, t3 + 0.7, e.t)); m.mira = null; m.update({ x: sin(a) * r * S.ex, z: cos(a) * r, h: a + PI, v: 0, act: 'ofrece', p }, d);
    const u = [sin(a), cos(a)]; if (e.t < t3) A.acero(m.gL, _v.set(u[1] * -0.55, 0.85, u[0] * 0.55), true); else A.acero(null); if (e.t > t2) { A.ayudaMano(m.gR, _w.set(u[1] * 0.5, 0.9, -u[0] * 0.5)); } else A.ayudaMano(null);
  },
  camEstoque(o) { const S = this.sim, T = S.T, e = this.es, a = e.a, port = innerWidth < innerHeight, [t1, , t3] = RELEVO; o.modo = 'libre'; if (e.t < t1 * 0.75) { o.pos = v3(T.x - sin(a) * 1.2 + cos(a) * 3.6, 1.5, T.z - cos(a) * 1.2 - sin(a) * 3.6); o.at = v3(T.x + sin(a) * 0.6, 1.2, T.z + cos(a) * 0.6); o.fov = port ? 60 : 44; } else { const q = smooth(t3 + 0.4, t3 + 1.5, e.t), R = S.R, x = sin(a) * R * S.ex, z = cos(a) * R; o.pos = v3(x - sin(a) * lerp(0.75, 1.3, q) + cos(a) * 2.25, 1.55, z - cos(a) * lerp(0.75, 1.3, q) - sin(a) * 2.25); o.at = v3(lerp(x, T.x, q), lerp(1.32, 1.5, q), lerp(z, T.z, q)); o.fov = port ? 58 : 42; o.k = 3; if (!e.cc) { e.cc = true; o.corte = true; } } },

  // ================= PAÑUELOS, PALCO Y TROFEOS =================
  presi() { return this.e.plaza.userData.presi; },
  finPalco() { for (const m of this.presi()?.pan || []) { m.visible = false; m.scale.y = 0.001; } this.app.ayudaMano(null); this.aceroOn = false; },
  acto_(a) { this.acto = a; this.tA = 0; this.corteF = true; },
  saltaActo() { if (this.tA < 0.7) return; if (this.acto === 'panuelos') this.iniPalco(); else if (this.acto === 'palco') this.iniEntrega(); else if (this.acto === 'entrega' && !this.dado) this.solo = true; },
  iniPalco() { this.acto_('palco'); const n = this.res.orejas + (this.res.rabo ? 1 : 0); this.app.bull.group.visible = false; this.nPan = n; this.di(n ? 'La presidencia decide…' : 'La presidencia no concede la oreja', n ? 'oro' : 'mal'); if (!n) this.a.pitos(); },
  iniEntrega() {
    if (!this.res.orejas) return this.iniVuelta(); this.acto_('entrega'); const S = this.sim, T = S.T, A = this.app, a = PI / 2 - 0.42; this.dado = 0; this.solo = !!this.auto; this.quietoT = 0; this.alg = { x: sin(a) * (S.R - 3.4) * S.ex, z: cos(a) * (S.R - 3.4), h: a + PI }; T.x = sin(a) * (S.R - 12.5) * S.ex; T.z = cos(a) * (S.R - 12.5); T.h = a; T.v = 0; T.st = 'libre'; T.act = null; T.p = 0; T.paseo = 0; S.B.st = 'fuera'; S.psFijo = true; A.tor.yaw = null; const m = this.mozo = A.peones[1]; m.setTool('none'); m.show(true); m.yaw = null; this.panV = 0.25; this.ap = 0.9;
    this.ui('modo', { gordo: 'Que vaya solo', guia: 'Acércate a recoger los trofeos' }); this.di(this.res.rabo ? '¡Dos orejas y rabo!' : this.res.orejas > 1 ? '¡Dos orejas!' : '¡Una oreja!', 'oro');
  },
  iniVuelta() { this.acto_('vuelta'); this.panV = this.res.orejas ? 0.3 : 0.2; if (this.res.orejas) this.a.musica(true); const T = this.sim.T; T.st = 'fijo'; T.act = 'saludo'; T.trofeo = this.res.orejas > 0; this.ui('modo', { guia: '' }); this.ui('finVer'); this.app.marca(null); },
  ceremonia(d) {
    const S = this.sim, T = S.T, A = this.app; this.tA += d;
    if (this.acto === 'panuelos') { if (this.tA > 4.4) this.iniPalco(); return; }
    if (this.acto === 'palco') { const P = this.presi()?.pan || [], n = this.nPan; P.forEach((m, i) => { const t = this.tA - 1.1 - i * 0.75; if (i < n && t > 0) { if (!m.visible) { m.visible = true; this.a.ole(0.6 + i * 0.2); this.ap = 1; this.di(['¡Una oreja!', '¡Dos orejas!', '¡Y el rabo!'][i], 'oro'); } m.scale.y = max(0.001, smooth(0, 0.35, t)); } }); if (this.tA > (n ? 3 + n * 0.75 : 3)) this.iniEntrega(); return; }
    if (this.acto === 'entrega') {
      const g = this.alg, I = S.input, dx = g.x - T.x, dz = g.z - T.z, l = hypot(dx, dz); if (!this.dado) { const m = hypot(I.mx, I.mz); this.quietoT = m > 0.15 ? 0 : this.quietoT + d; if (this.solo || (!this.auto && this.quietoT > 5)) { I.mx = dx / l * 0.75; I.mz = dz / l * 0.75; I.run = false; } S.torero(d); T.look = 0; A.marca(g.x + sin(g.h) * 1.05, g.z + cos(g.h) * 1.05, 0.8, true, this.t); if (l < 1.35) { this.dado = 0.001; T.st = 'fijo'; T.v = 0; A.marca(null); this.ui('modo', { guia: '' }); } }
      else { this.dado += d; T.st = 'fijo'; T.v = 0; const f = [g.x + sin(g.h) * 1.12, g.z + cos(g.h) * 1.12], k = 1 - Math.exp(-6 * d); T.x += (f[0] - T.x) * k; T.z += (f[1] - T.z) * k; T.h = g.h + PI; T.act = 'recoge'; T.p = smooth(0.1, 0.7, this.dado) * (1 - smooth(1.7, 2.2, this.dado)); if (this.dado > 1.1 && !T.trofeo) { T.trofeo = true; this.a.ole(1); this.ap = 1; } if (this.dado > 2.3) this.iniVuelta(); }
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
    const A = this.app, S = this.sim, g = this.alg, m = this.mozo; if (!this.res) return; const n = this.res.orejas, rb = this.res.rabo; if (this.acto === 'entrega') { if (!m.group.visible) m.show(true); m.mira = null; m.update({ x: g.x, z: g.z, h: g.h, v: 0, act: 'ofrece', p: this.dado ? 1 : 0.35, trofeo: true }, d); A.premio(S.T.trofeo ? A.tor : m, n, rb); } else if (this.acto === 'vuelta' && n) { if (this.tA < 6) m.update({ x: g.x, z: g.z, h: g.h, v: 0, act: null, p: 0 }, d); else if (this.tA < 6.2) m.show(false); A.premio(A.tor, n, rb); }
  },
  camFin(o) {
    const S = this.sim, T = S.T, t = this.tA, R = S.R, port = innerWidth < innerHeight; o.modo = 'libre'; if (this.corteF) { this.corteF = false; o.corte = true; }
    if (this.acto === 'panuelos') { const a = 0.35 + t * 0.15; o.pos = v3(0, 4, 0); o.at = v3(sin(a) * R, 6.5, cos(a) * R); o.fov = port ? 54 : 42; if (!this.c4) { this.c4 = true; o.corte = true; } return; }
    if (this.acto === 'palco') { const p = this.presi(), D = lerp(13, 7.5, smooth(0, 2.6, t)) * (port ? 1.35 : 1), n = [-sin(p.rot), -cos(p.rot)]; o.pos = v3(p.x + n[0] * D + n[1] * 1.6, p.y + 1.5 - D * 0.1, p.z + n[1] * D - n[0] * 1.6); o.at = v3(p.x, p.y + 1.55, p.z); o.fov = 38; o.k = 6; return; }
    if (this.acto === 'entrega') { const g = this.alg, l = hypot(g.x - T.x, g.z - T.z) || 1, ux = sin(g.h), uz = cos(g.h); if (this.dado) { if (!this.c6) { this.c6 = true; o.corte = true; } o.pos = v3(g.x + ux * 0.9 + uz * 3.2, 1.55, g.z + uz * 0.9 - ux * 3.2); o.at = v3(g.x + ux * 0.5, 1.2, g.z + uz * 0.5); o.fov = port ? 58 : 40; } else { o.pos = v3(T.x + ux * 5 + uz * 1.3, 2.1, T.z + uz * 5 - ux * 1.3); o.at = v3(lerp(T.x, g.x, min(0.5, 2.5 / l)), 1.15, lerp(T.z, g.z, min(0.5, 2.5 / l))); o.fov = port ? 58 : 44; o.k = 4; } return; }
    const a = T.h + 0.75; o.pos = v3(T.x + sin(a) * 4.4, 1.5 + (this.hombro ? 0.6 : 0), T.z + cos(a) * 4.4); const w = port ? 0 : 1.25; o.pos.x -= cos(a) * w; o.pos.z += sin(a) * w; o.at = v3(T.x - cos(a) * w, (this.hombro ? 1.7 : 1.15) - (w ? 0 : 1), T.z + sin(a) * w); o.fov = w ? 42 : 58; o.k = 5; if (!this.c5) { this.c5 = true; o.corte = true; }
  },
};
const _v = v3(0, 0, 0), _w = v3(0, 0, 0);
