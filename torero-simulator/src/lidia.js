// Dirección de la lidia: tercios, cuadrilla, cámaras, sonido y presentación de lo que calcula sim.js
import * as THREE from 'three';
import { Lidia, Piloto, trofeos } from './sim.js';
import { BURLADEROS, BSEP } from './salida.js';
import { SUERTES, RETOS, by, GANADERIAS } from './data.js';
import { clamp, lerp, damp, smooth } from './rig.js';
import { clearSand } from './plaza.js';
import { Tercios } from './tercios.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, atan2, hypot, PI } = Math;
export const TERCIOS = { presentacion: 'Salida del toro', capote: 'Primer tercio, capote', varas: 'Tercio de varas', banderillas: 'Tercio de banderillas', brindis: 'Brindis', muleta: 'Último tercio, muleta', estoque: 'Cambio de espada', matar: 'Suerte suprema', fin: 'Resultado' };
const LISTA = { capote: ['veronica', 'chicuelina', 'gaonera', 'media', 'revolera', 'recibo'], muleta: ['derechazo', 'natural', 'pecho', 'cambio', 'molinete', 'manoletina', 'trincherazo', 'desplante'] };
export const suertesDe = (t) => LISTA[t] || [];

export class DireccionLidia {
  constructor(app, o) {
    this.app = app; this.o = o; this.e = app.engine; this.a = app.audio; const S = this.sim = new Lidia({ toro: o.toro, torero: o.torero, plaza: o.plaza, dificultad: o.dificultad, seed: o.seed || 1 }); if (o.salud) S.T.salud = o.salud; this.fase = null; this.t = 0; this.tF = 0; this.ap = 0; this.pan = 0; this.panV = 0; this.lento = 1; this.msg = []; this.intentos = 0; this.puyazos = []; this.pares = []; this.fin = false; this.tUi = 0; this.oleT = 0; this.ej = {}; this.tiempo = 0; this.avisos = 0; this.pausado = false; this.auto = o.ver ? new Piloto(S, o.hab ?? 0.85) : null; this.silencio = 0;
    app.bull.setLook(o.toro); S.B.esc = app.bull.scale; app.tor.dress(o.torero.look); app.tor.montera.visible = true; app.replay.clear(); clearSand(this.e.plaza); app.ocultarExtras(); app.tor.show(true); app.tor.yaw = null; app.bull.group.visible = true; app.bull.s.down = 0; const pu = this.e.plaza.userData.crowd; pu.uPan.value = 0; pu.uClap.value = 0;
    this.peon = { x: 0, z: 0, h: 0, v: 0, on: false }; this.luzCam = null; if (o.reto) this.ir(o.reto.fase); else if (o.tutorial) this.ir('capote'); else this.ir('presentacion'); if (!o.tutorial) S.ponCuadrilla();
  }
  ui(k, ...a) { this.app.ui.lidia?.(k, ...a); }
  di(m, c = '') { this.ui('msg', m, c); }
  ir(f) {
    const S = this.sim, A = this.app; S.T.v = 0; this.fase = f; { const F = { varas: 0.25, banderillas: 0.5, muleta: 0.75, fin: 1 }[f]; if (F && !this.o.reto && !this.o.tutorial && this.e.q.level > 1) this.e.avanza(this.e.diaDe(this.o, F)); } this.tF = 0; this.sub = 0; S.lidiando = f === 'capote' || f === 'muleta'; this.ui('fase', f);
    if (f === 'presentacion') { S.B.st = 'fuera'; S.B.x = 0; S.B.z = -(S.R + 4); S.alBurladero(2); A.tor.setTool('none'); this.a.clarines(); this.ap = 0.25; this.espera = false; }
    if (f !== 'presentacion') this.ui('salida', null); if (f === 'capote') { if (S.T.act !== 'larga') S.setTool('capote'); if (S.T.st !== 'burladero') A.tor.setTool('capote'); this.tSal = 0; if (this.o.reto || this.o.tutorial) { S.T.x = 0; S.T.z = 0; Object.assign(S.B, { x: 0, z: -8, h: 0, st: 'mira', tS: 0, fijeza: 0.8 }); this.corte = true; } else { S.salir(); this.a.mugido(); } this.lista = LISTA.capote; }
    if (f === 'varas') { S.B.puj = 0.96; if (S.T.st === 'burladero') { S.T.st = 'libre'; S.T.ruta = null; } A.tor.setTool('capote'); this.a.clarines(); S.setTool('capote'); S.T.act = null; this.iniVaras(); }
    if (f === 'banderillas') this.iniBanderillas();
    if (f === 'brindis') { A.tor.setTool('none'); A.tor.montera.visible = false; S.psFijo = false; S.T.p = 0; S.T.x = 0; S.T.z = 2; S.T.act = 'brindis'; S.T.st = 'fijo'; this.guiar(sin(2.6) * (S.R - 4), cos(2.6) * (S.R - 4), 4); this.ap = 0.75; }
    if (f === 'muleta') { S.B.puj = 0.93; S.setTool('muleta'); A.tor.setTool('muleta'); S.T.act = null; S.T.st = 'libre'; this.tiempo = 0; this.lista = LISTA.muleta; S.tandas = !this.o.reto && !this.o.tutorial; if (this.o.reto) { S.T.x = S.T.z = 0; Object.assign(S.B, { x: 0, z: -8, h: 0, tS: 0, fijeza: 0.85 }); this.corte = true; } S.B.st = 'mira'; S.B.tS = 0; }
    if (f === 'estoque') this.iniEstoque();
    if (f === 'matar') { S.serieFin(); S.setTool('muleta'); S.T.st = 'matar'; S.T.act = 'perfilar'; S.B.st = 'quieto'; S.B.glow = 0.55; S.B.v = 0; this.k = { paso: 0, m: 0, val: [], t: 0 }; this.musicaOff(); this.silencio = 1; this.colocarMatar(); this.ui('matar', this.k); }
    if (f === 'fin') this.final();
  }
  guiar(x, z, v, h) { Object.assign(this.sim.B, { st: 'guiado', gx: x, gz: z, gv: v, gh: h, lleg: false, glow: 0.15 }); }
  musicaOn() { if (!this.mus && !this.o.sinMusica) { this.mus = true; this.a.musica(true); this.di('Suena la música en honor a tu faena', 'oro'); } }
  musicaOff() { this.mus = false; this.a.musica(false); }

  // --- Suerte suprema ---
  colocarMatar() { const S = this.sim, B = S.B, T = S.T; if (hypot(B.x, B.z) > S.R - 5) { B.x *= 0.8; B.z *= 0.8; } const d = 3.3; T.x = B.x + sin(B.h) * d + cos(B.h) * 0.35; T.z = B.z + cos(B.h) * d - sin(B.h) * 0.35; T.h = atan2(B.x - T.x, B.z - T.z); }
  matarStep(dt) {
    const S = this.sim, B = S.B, T = S.T, k = this.k; k.t += dt; const vel = [1.55, 1.9, 2.4][Math.min(k.paso, 2)] * (this.o.dificultad === 'figura' ? 1.35 : this.o.dificultad === 'novillero' ? 0.72 : 1);
    if (k.paso < 3) { k.m = k.paso === 2 ? 1 - ((k.t * vel * 0.36) % 1) * 1.25 : sin(k.t * vel); if (this.auto && k.t > 1 && Math.abs(k.m) < 0.12) this.estoque(); B.glow = 0.55 + (k.paso ? 0.25 : 0); this.ui('matarM', k); return; }
    if (k.paso === 3) { const u = clamp(k.t / 0.95); T.act = 'volapie'; T.p = u; const a = B.h, side = 1; if (!k.o) { k.o = { x: T.x, z: T.z }; } const f = lerp(3.3, -1.6, u), l = lerp(0.35, 0.95, smooth(0.1, 0.55, u)); T.x = B.x + sin(a) * f + cos(a) * l * side; T.z = B.z + cos(a) * f - sin(a) * l * side; T.v = 5; B.glow = 1; B.yaw = -0.5 * u; if (u > 0.55 && !k.hit) { k.hit = true; this.a.golpe(); const q = k.q; if (q >= 3.6) { this.a.ole(clamp(q / 10)); this.app.tor.swordOff = true; } else this.a.uy(); } if (u >= 1) { k.paso = 4; k.t = 0; T.act = null; T.v = 0; } }
    if (k.paso === 4) { T.h = atan2(B.x - T.x, B.z - T.z); if (k.q < 3.6) { if (k.t > 1.3) { this.di(this.intentos >= 5 ? 'Suenan los avisos' : 'Pinchazo. Vuelve a perfilarte', 'mal'); if (this.intentos >= 5) { this.estoc = 1; this.ir('fin'); return; } this.app.tor.swordOff = false; this.k = { paso: 0, m: 0, val: [], t: 0 }; T.act = 'perfilar'; this.colocarMatar(); this.ui('matar', this.k); } } else { B.st = 'quieto'; B.glow = 0.5; const T1 = k.q > 6.5 ? 1.6 : 3; B.kneel = clamp((k.t - T1) / 0.8); if (k.t > T1 + 0.6) { B.st = 'muerto'; } if (k.t > T1 + 2.6) { this.estoc = clamp(k.q - (this.intentos - 1) * 2.2, 0, 10); this.ir('fin'); } this.ap = k.t > T1 ? 0.8 : 0.1; } }
  }
  estoque() { const k = this.k; if (!k || k.paso > 2 || k.t < 0.25) return; k.val.push(clamp(1.08 - Math.abs(k.m) * 1.25)); k.t = 0; k.paso++; this.a.clic(); if (k.paso === 3) { this.intentos++; const S = this.sim, m = k.val.reduce((a, b) => a + b, 0) / 3, mn = Math.min(...k.val); k.q = clamp((m * 0.7 + mn * 0.3) * 9.2 + (S.st.valor - 80) * 0.03 + (S.dominio() - 0.6) * 0.8, 0, 10); this.di(k.q > 8.2 ? '¡Estocada en todo lo alto!' : k.q > 6 ? 'Estocada entera' : k.q >= 3.6 ? 'Media estocada' : 'Pinchazo', k.q > 6 ? 'oro' : ''); } this.ui('matar', k); }

  final() {
    const S = this.sim, o = this.o; this.silencio = 0; S.B.st = S.B.down ? 'muerto' : 'quieto'; S.avisos = this.avisos; const herido = S.T.salud <= 0; const n = S.nota(herido ? 0 : this.estoc ?? 0); let tr = herido ? { orejas: 0, rabo: false, peticion: false, res: 'A la enfermería' } : trofeos(n, o.plaza, Math.max(1, this.intentos)); this.acto = 0; this.tA = 0; if (this.avisos >= 3) tr = { orejas: 0, rabo: false, peticion: false, res: 'Tres avisos' }; const reto = o.reto ? this.evalReto(n) : null; this.res = { n, ...tr, herido, cogidas: S.cogidas, salud: S.T.salud, avisos: this.avisos, intentos: this.intentos, reto, puyazos: this.puyazos.length, pases: S.pases, series: S.series, emocion: S.emocion }; if (this.auto) this.res.auto = true;
    this.panV = tr.peticion ? clamp(0.35 + tr.orejas * 0.25 + (tr.rabo ? 0.2 : 0)) : 0; this.ap = n.total > 5 ? 0.9 : n.total > 3.8 ? 0.4 : 0; if (n.total < 2.6 && !herido && !o.reto) this.a.pitos();  if (!herido) S.T.st = 'fijo'; if (!herido) { S.T.act = 'saludo'; this.app.tor.setTool('none'); this.app.tor.montera.visible = tr.orejas > 0 && this.app.tor.monteraOn; S.T.trofeo = false; } if (tr.peticion && !herido && !reto) { this.acto = 'panuelos'; this.res.ceremonia = true; this.ui('modo', { gordo: 'Seguir' }); this.di('El tendido se llena de pañuelos', 'oro'); } this.ui('fin', this.res);
  }
  // Retos y tutorial
  progresoReto() { const r = this.o.reto, S = this.sim, ps = S.pases, out = []; if (r.meta) for (const [id, n] of Object.entries(r.meta)) { const c = ps.filter((p) => p.id === id && p.q >= 4 && (!r.limpio || p.lim) && (!r.ajuste || p.minC <= r.ajuste)); out.push([SUERTES[id].n, Math.min(n, c.length), n]); } if (r.serie) out.push(['Serie más larga rematada', Math.min(r.serie, S.series.filter((s) => s.rem).reduce((a, s) => Math.max(a, s.n), 0)), r.serie]); if (r.distintas) out.push(['Suertes distintas', Math.min(r.distintas, new Set(ps.filter((p) => p.q >= 4).map((p) => p.id)).size), r.distintas]); if (r.pases) out.push(['Pases', Math.min(r.pases, ps.filter((p) => p.q >= 4).length), r.pases]); if (r.emocion) out.push(['Emoción', Math.min(r.emocion, Math.round(S.emocion)), r.emocion]); return out; }
  evalReto() { const r = this.o.reto, S = this.sim, p = this.progresoReto(), ps = S.pases; let ok = p.every(([, a, b]) => a >= b); const m = ps.length ? ps.reduce((a, x) => a + x.q, 0) / ps.length : 0; if (r.notaMin && m < r.notaMin) ok = false; if (r.sinCogida && S.cogidas) ok = false; return { ok, id: r.id, estrellas: ok ? (m > 8 ? 3 : m > 6.6 ? 2 : 1) : 0, media: m, p }; }

  // Antes de salir el toro: el torero espera tras el burladero, sale al ruedo o se va a porta gayola
  esperaToro() {
    const S = this.sim, T = S.T; if (this.tF < 2.4) return; if (!this.espera) { this.espera = true; this.tE = this.tF; this.ui('salida', { espera: true }); } const t = this.tF - this.tE;
    if (this.auto && t > 0.8 && !T.gayola && T.act !== 'larga') { if (this.gay === undefined) this.gay = Math.random() < 0.3; if (this.gay) this.portaGayola(); else if (t > 2) this.sueltaToro(); }
    if (T.act === 'larga' && T.tS > 1.5) this.sueltaToro(); else if (t > 25 && !T.gayola) this.sueltaToro();
  }
  sueltaToro() { if (this.fase === 'presentacion' && this.tF > 1.5 && !(this.sim.T.gayola)) this.ir('capote'); }
  portaGayola() { if (this.fase !== 'presentacion' || this.sim.T.gayola || this.sim.T.act === 'larga') return; this.sim.aPortaGayola(); this.ui('salida', { gayola: true }); this.di('A porta gayola', 'oro'); this.ap = 0.6; }
  burladero() { const S = this.sim, T = S.T; if (this.auto || this.rep || !['presentacion', 'capote'].includes(this.fase)) return; if (T.gayola) return; if (T.st === 'burladero') S.salirBurladero(); else S.refugio(); }
  accion(id, abajo) { // llega de teclado o pantalla
    const S = this.sim; if (!abajo) return; if (this.rep) { this.finRep(); return; } if (this.auto) return; if (this.fase === 'presentacion') { if (id === 'citar') this.sueltaToro(); return; } if (id === 'citar') { if (this.fase === 'matar') this.estoque(); else if (this.fase === 'varas') this.citarVaras(); else if (this.fase === 'estoque') this.saltaEstoque(); else if (this.fase === 'fin') this.saltaActo(); else if (this.par?.yo) this.clavar(); else if (this.fase === 'banderillas') this.llamar(); else if (['cite', 'pase'].includes(S.T.st)) S.suerte(S.T.act); else if (S.B.st === 'anda' || S.B.st === 'mira') { S.B.fijeza = clamp(S.B.fijeza + 0.15); this.a.voz(); } return; } if (SUERTES[id] && (this.fase === 'capote' || this.fase === 'muleta')) S.suerte(id);
  }
  tercio() { const S = this.sim; if (this.auto || this.rep || this.o.reto) return; if (S.P || S.T.f) return; if (this.fase === 'capote' && this.o.tutorial) return; if (this.fase === 'capote') this.tF > 6 && !['salida', 'remata'].includes(S.B.st) ? this.ir('varas') : this.di('Espera a fijar al toro'); else if (this.fase === 'varas') this.tercioVaras(); else if (this.fase === 'banderillas') this.tercioBand(); else if (this.fase === 'muleta') { if (S.B.st === 'embiste') return; this.ir('estoque'); } }
  verRep(s0, s1) { const R = this.app.replay; if (this.rep || R.len < 1.5) return; const t1 = Math.max(0, R.len - s1), t0 = Math.max(0, R.len - s0); this.rep = { t: t0, t1, c: 0, n: 0, tool: this.app.tor.tool }; this.ui('rep', true); }
  verMejor() { if (!this.clip || this.rep) return false; const R = this.app.replay; R.fr = this.clip.slice(); this.rep = { t: 0, t1: R.len - 0.2, c: 0, n: 0, tool: this.app.tor.tool }; this.ui('rep', true); return true; }
  finRep() { const t = this.rep?.tool; this.rep = null; this.corte = true; this.app.replay.fr = []; this.app.bull.group.visible = !this.rep; this.app.tor.setTool(t || this.app.tor.tool); this.ui('rep', false); }

  update(dt, real) {
    const S = this.sim, A = this.app, E = this.e, B = S.B, T = S.T; const cr = E.plaza.userData.crowd; if (this.rep) { this.updRep(dt); E.render(dt * 0.45, real); return; }
    const d = dt; // el tiempo corre siempre a velocidad real: el temple lo pone el engaño, no la cámara lenta
    this.t += d; this.tF += d; if (this.auto && ['capote', 'muleta'].includes(this.fase)) this.auto.step(d, this.fase === 'capote' ? ['veronica', 'chicuelina', 'media'] : ['derechazo', 'natural', 'molinete', 'pecho']);
    const f = this.fase; if (f === 'presentacion') { this.esperaToro(d); }
    else if (f === 'varas') this.varas(d); else if (f === 'banderillas') this.banderillas(d); else if (f === 'matar') this.matarStep(d); else if (f === 'estoque') this.cambioEstoque(d); else if (f === 'brindis') { T.h = atan2(1, 0); if (this.tF > 3.4) this.ir('muleta'); }
    if (f === 'fin') this.ceremonia(d); else { S.step(d); if (['varas', 'banderillas', 'brindis', 'estoque', 'matar'].includes(f)) { T.y = 0; S.tUlt = Math.max(S.tUlt, S.t - 8); } } this.eventos(S.take());
    if (f === 'capote' && !this.o.reto && !this.o.tutorial && ((this.auto && (S.pases.length > 6 || this.tF > 55)) || this.tF > 130)) { if (!S.P && !S.T.f) this.ir('varas'); }
    if (f === 'muleta' && !this.o.reto) { this.tiempo += d; const L = [190, 235, 270]; if (this.avisos < 3 && !T.f && this.tiempo > L[this.avisos]) { this.avisos++; this.a.clarines(); this.di(['Primer aviso', 'Segundo aviso', 'Tercer aviso'][this.avisos - 1], 'mal'); if (this.avisos >= 3 && !T.f) this.ir('fin'); } if (!this.mus && S.emocion > 62 && S.series.length >= 2) this.musicaOn(); if (this.auto && (this.tiempo > (this.o.tVer || 75) || B.energia < 0.08) && !S.P && !T.f && ['mira', 'parado'].includes(B.st)) this.ir('estoque'); }
    if (this.o.reto && f !== 'fin') { this.tiempo += d; const ok = this.evalReto().ok; if (ok || this.tiempo > this.o.reto.tiempo) { if (!S.P) { this.estoc = 8; this.ir('fin'); } } this.ui('reto', this.progresoReto(), this.o.reto.tiempo - this.tiempo); }
    if (T.salud <= 0 && f !== 'fin' && ((T.f === 'carga' && T.fT > 3) || (!S.ps && T.st === 'levantar'))) { this.musicaOff(); this.ir('fin'); }
    this.visual(d, dt); // ambiente
    this.ap = damp(this.ap, 0, 0.35, dt); this.oleT = Math.max(0, this.oleT - dt * 1.4); this.pan = damp(this.pan, this.panV, 1.2, dt); cr.uClap.value = damp(cr.uClap.value, this.ap, 4, dt); cr.uOle.value = damp(cr.uOle.value, this.oleT, 9, dt); cr.uPan.value = this.pan; cr.uEx.value = S.emocion / 100; this.a.ambiente(S.emocion, this.ap, this.silencio > 0 || (T.st === 'cite' && this.o.plaza.exig > 80));
    this.camara(dt); if (!this.o.sinRep) A.replay.rec(d, null); this.tUi += dt; if (this.tUi > 0.05) { this.tUi = 0; this.ui('hud', this); } E.render(d, real);
  }
  eventos(ev) {
    const S = this.sim, A = this.a, E = this.e; for (const e of ev) { this.o.onEv?.(e, this); switch (e.t) {
      case 'voz': A.voz(); break; case 'arranca': if (Math.random() < 0.6) A.bufido(); if (e.cuerpo) this.di('¡Se arranca al cuerpo! Cítalo o apártate', 'mal'); break; case 'vicio': this.ui('vicio', e.v); break;
      case 'salida': this.di(`${this.o.toro.nombre}, número ${this.o.toro.numero}, ${this.o.toro.peso} kilos, de ${by(GANADERIAS, this.o.toro.ganaderia).nombre}`, 'oro'); break; case 'tablas': A.golpe(); A.tablas(1.1); E.shake = 1.1; E.puff(S.B.x, S.B.z, 1.2, 12); this.a.uy(); break; case 'rodillas': this.di('De rodillas. Un toque justo cuando llegue', 'oro'); this.ap = 0.5; break; case 'fijado': this.di('El toro se ha fijado en ti'); break; case 'pase': A.tela(); this.ui('pase', S.P); break; case 'toque': this.ui('toque', e.q); break;
      case 'enganchon': A.engancha(); this.ui('flash', 'Enganchón'); break; case 'derrote': if (e.suelo) { A.golpe(); E.puff(S.T.x, S.T.z, 1, 8); } else this.ui('flash', 'Derrote'); break; case 'aviso': this.di(e.m); break; case 'duda': this.di('El toro duda: acórtale distancia o insiste'); break;
      case 'valor': { const q = e.pz.q; this.ui('valor', e.pz, e.serie); if (q >= 5.2) { A.ole(clamp((q - 3.5) / 6)); this.oleT = clamp((q - 4) / 5); } if (e.serie >= 3 || q > 8.4) this.ap = Math.max(this.ap, 0.35); if (e.pz.id === 'desplante' && q > 6) this.ap = 0.8; break; }
      case 'serie': if (e.n >= 3 && e.q > (this.mejorQ || 4)) { this.mejorQ = e.q; this.clip = this.app.replay.fr.slice(-Math.round((S.t - e.t0 + 2) * 30)); } this.ui('serie', e); if (e.n >= 3 && e.q > 5.5) { this.ap = clamp(0.4 + (e.q - 5) * 0.14 + (e.rem ? 0.2 : 0)); if (e.q > 7.1 && e.rem && e.n >= 4 && this.app.save.ajustes.repAuto && !this.auto && !this.o.tutorial && !this.o.reto && this.t - (this.tRep || -60) > 45) { this.tRep = this.t; this.pend = { s0: Math.min(9, S.t - e.t0 + 2), t: 1.1 }; } } break;
      case 'respiro': this.di(e.rem ? `Tanda de ${e.n} rematada` : 'Tanda larga: el toro pide aire', 'oro'); break;
      case 'cogida': A.golpe(); A.uy(); E.shake = 1.6; E.puff(S.T.x, S.T.z, 1.5, 16); this.ui('cogida', e); this.musicaOff(); break; case 'susto': A.uy(); if (e.asta) A.golpe(); E.shake = e.asta ? 0.7 : 0.35; this.ui('flash', e.asta ? '¡Le ha tocado el pitón!' : 'Empujón'); break; case 'voltea': A.uy(); break; case 'cae': A.golpe(); E.shake = 1; E.puff(S.T.x, S.T.z, 1.3, 14); break; case 'quite': this.di('¡La cuadrilla al quite!', 'oro'); A.voz(); break; case 'carga': this.di('Lo llevan a la enfermería', 'mal'); break; } }
    if (this.pend) { this.pend.t -= 1 / 60; if (this.pend.t <= 0) { const p = this.pend; this.pend = null; if (!S.P && this.fase === 'muleta') this.verRep(p.s0, 0.6); } }
  }
  visual(d, dt) {
    const S = this.sim, B = S.B, T = S.T, A = this.app, E = this.e; if (d <= 0) return; A.bull.update({ x: B.x, z: B.z, h: B.h, v: B.v, turn: B.turn, low: B.low, yaw: B.yaw, toss: B.toss, down: B.down || 0, kneel: B.kneel || 0, paw: B.paw && B.st === 'mira', tired: 1 - B.energia }, d); const bx = B.x, bz = B.z, k = B.esc;
    for (const l of A.bull.steps) { const f = l[0] === 'F' ? 0.46 : -0.56, s = l[1] === 'L' ? 0.2 : -0.2, x = bx + sin(B.h) * f * k + cos(B.h) * s, z = bz + cos(B.h) * f * k - sin(B.h) * s; if (B.v > 1.2) { const gi = Math.min(1, Math.abs(B.turn || 0) * 0.5), at = l[0] === 'F' ? 0.35 : -1; if (B.v > 2.4) E.tira(x, z, sin(B.h) * at - cos(B.h) * gi * (B.turn > 0 ? 1 : -1), cos(B.h) * at + sin(B.h) * gi * (B.turn > 0 ? 1 : -1), clamp(B.v / 7, 0.35, 1.1), B.v > 4 ? 6 : 3); E.puff(x, z, clamp(B.v / 6), B.v > 3 ? 3 : 1); this.a.casco(clamp(B.v / 6, 0.15, 1)); } E.stamp(x, z, 0.065, true, B.h, 1.3); }
    this.sonido(d, B, T);
    let bodies = []; if (A.bull.group.visible) { A.bull.group.updateMatrixWorld(); A.bull.nosePoint(_n); A.bull.point('neck2', _r1.set(0, 1.2, 0.78), _p1); bodies = A.bull.solidos(); } else _p1.y = -5;
    { const mi = this.mirada = this.mirada || new THREE.Vector3(); if (A.bull.group.visible && !['fin', 'brindis'].includes(this.fase)) { mi.copy(_n); A.tor.mira = A.peon.mira = A.picador.mira = mi; } else A.tor.mira = A.peon.mira = A.picador.mira = null; }
    if (this.fase === 'fin' && this.hombro) { const P = A.peon; P.update({ x: T.x, z: T.z, h: T.h, v: T.v, act: null }, d); A.tor.update({ ...T, x: T.x - sin(T.h) * 0.1, z: T.z - cos(T.h) * 0.1, y: 0.58, act: 'hombros', v: 0 }, d, []); }
    else A.tor.update({ x: T.x, z: T.z, y: T.y || 0, h: T.h, v: T.v, act: T.act, p: T.p, side: T.side, theta: T.theta + (T.st === 'pase' || T.st === 'recupera' ? 0.34 * smooth(0, 0.35, T.p) : 0), handY: T.handY, look: T.look, // la mano va por delante para que la tela, que llega tarde, quede justo ante el hocico
      back: T.back, trofeo: T.trofeo, noSword: A.tor.swordOff, acero: this.aceroOn, ...(T.f ? { alto: T.alto, vuelco: T.vuelco, rueda: T.rueda, suelta: T.suelta } : null) }, d, bodies, 0.35 + (E.h.cloud || 0) * 0.3);
    if (T.v > 1.5 && Math.random() < d * T.v * 1.1) E.stamp(T.x + (Math.random() - 0.5) * 0.2, T.z + (Math.random() - 0.5) * 0.2, 0.045, true, T.h, 2); if (T.v > 3.5 && Math.random() < d * 8) E.puff(T.x, T.z, 0.4, 1);
    // peón: banderillas y quites
    const P = this.peon; if (this.fase === 'banderillas' && this.quien === 'cuadrilla') { A.peon.pb = P.p; A.peon.update({ x: P.x, z: P.z, h: P.h, v: P.v, act: P.act, p: P.p }, d, bodies); A.palos(this.par && !this.par.puesto ? A.peon : null); } else if (this.fase === 'banderillas') A.tor.pb = T.p, A.palos((this.par ? this.par.yo && !this.par.puesto : this.sub === 'sujeta') ? A.tor : null); else A.palos(null);
    this.cuadrillaVis(d, bodies); this.salidaVis(d);
    A.monteraMano(this.fase === 'brindis' ? (this.tF < 2.5 ? 'mano' : 'suelo') : ['muleta', 'estoque', 'matar'].includes(this.fase) && this.c2 ? 'suelo' : null, d); if (this.fase === 'varas') this.visVaras(d, _p1); else if (this.fase === 'estoque') this.visEstoque(d); else if (this.fase === 'fin') this.visFin(d);
  }
  // Los tres peones siguen la lidia desde el tercio y acuden cuando el toro coge al torero
  cuadrillaVis(d, bodies) {
    const S = this.sim, A = this.app, on = S.ps && (['capote', 'muleta'].includes(this.fase) || (this.fase === 'banderillas' && S.psFijo) || (this.fase === 'fin' && this.res?.herido)); if (!on) { if (this.psOn) { this.psOn = false; A.peones.forEach((m, i) => { if (i || this.fase !== 'banderillas' || this.quien === 'yo') m.show(false); }); } return; }
    for (const [i, m] of A.peones.entries()) { const p = S.ps[i]; if (!this.psOn) { m.show(true); m.setTool('capote'); m.yaw = null; } const t = p.suelto ? 'none' : 'capote'; if (m.tool !== t) { m.setTool(t); m.show(true); } { const c = this.e.camPos; m.lejano(Math.hypot(p.x - c.x, p.z - c.z) * Math.min(1, this.e.fov / 46) > 8); } m.mira = A.tor.mira || (this.miT = (this.miT || new THREE.Vector3()).set(S.T.x, 0.8, S.T.z)); m.update({ x: p.x, z: p.z, h: p.h, v: p.v, act: p.act, side: p.side, theta: p.act === 'quite' ? 0.35 + 0.35 * sin(this.t * 2.4) : 0.9, p: p.p, back: p.back, handY: 0.8, sube: S.T.f === 'carga' ? Math.min(1, Math.max(0, (S.T.alto - 0.15) / 0.8)) : 1, lejos: !p.act && Math.hypot(p.x - S.T.x, p.z - S.T.z) > 6 }, d, i === 0 || p.act ? bodies : []); }
    if (!this.psOn) A.peones.forEach((m, i) => { m.acu = i / 90; }); this.psOn = true;
  }
  // Hojas de la puerta de toriles y capote apoyado en el burladero mientras el torero espera detrás
  // Sonido y arena de lo que pisa, roza o frena, sincronizado con la animación
  sonido(d, B, T) {
    const A = this.app, E = this.e, a = this.a, t = A.tor, m = (t.ph * 2) | 0; if (m !== this.pie) { this.pie = m; if (T.v > 0.35 && t.group.visible && !T.y) { const f = clamp(T.v / 4, 0.25, 1); a.paso(f); if (T.v > 1) E.puff(T.x - sin(T.h) * 0.1, T.z - cos(T.h) * 0.1, 0.18 + f * 0.25, 1); if (T.v > 3) E.tira(T.x, T.z, -sin(T.h) * 0.7, -cos(T.h) * 0.7, 0.4, 2); } }
    const fr = Math.max(0, ((this.vB ?? B.v) - B.v) / d); this.vB = B.v; this.fre = damp(this.fre || 0, fr > 4 && B.v > 0.8 ? 1 : 0, 9, d); if (this.fre > 0.45 && Math.random() < d * 14) { E.puff(B.x, B.z, 0.8, 1); E.tira(B.x + sin(B.h) * 0.45, B.z + cos(B.h) * 0.45, sin(B.h), cos(B.h), 0.7, 3); }
    if (B.paw && B.st === 'mira' && Math.random() < d * 5) { E.tira(B.x + sin(B.h) * 0.4, B.z + cos(B.h) * 0.4, -sin(B.h), -cos(B.h), 0.8, 4); E.puff(B.x + sin(B.h) * 0.4, B.z + cos(B.h) * 0.4, 0.5, 1); }
    const c = t.tool === 'capote' ? t.capote : t.tool === 'muleta' ? t.muleta : null; let v = 0; if (c) { const p = c.p, k = ((p.length / 3) >> 1) * 3, q = this.cP; if (q && q.c === c) v = Math.hypot(p[k] - q.x, p[k + 1] - q.y, p[k + 2] - q.z) / d; this.cP = { c, x: p[k], y: p[k + 1], z: p[k + 2] }; }
    a.oye(E.cam, { toro: { x: B.x, z: B.z }, torero: { x: T.x, z: T.z, y: 1 }, puerta: { x: 0, z: -this.sim.R }, caballo: this.cab ? { x: this.cab.x, z: this.cab.z } : null }, { trapo: Math.min(v, 8), viento: E.viento, frena: this.fre });
  }
  salidaVis(d) {
    const S = this.sim, T = S.T, A = this.app, P = this.e.plaza.userData.toril, pre = this.fase === 'presentacion' || this.fase === 'capote'; if (P) { const ab = this.fase === 'capote' && !this.o.reto && !this.o.tutorial && this.tF < 4.5 ? 1 : 0; this.kP = damp(this.kP || 0, ab, ab ? 7 : 3, d); P.gira(this.kP); if (ab !== this.pA) { if (ab) this.a.puerta(); this.pA = ab; } }
    const en = pre && T.st === 'burladero' && (!T.ruta || (T.sale && T.ruta.length > (T.gayola ? 2 : 1))); if (en !== this.enB) { this.enB = en; A.capoteTablas(en ? S.junto(T.bu, 0.52, BSEP) : null, en ? BURLADEROS[T.bu] : 0, this.o.torero.look); if (pre) { A.tor.setTool(en || (T.st === 'burladero' && !T.sale) ? 'none' : 'capote'); A.tor.show(true); } }
    if (pre && T.st === 'burladero' && T.ruta && !T.sale && A.tor.tool !== 'none') { A.tor.setTool('none'); A.tor.show(true); } if (this.fase === 'capote' && !this.o.reto && !this.o.tutorial) { const c = T.act === 'larga' ? 'gayola' : T.st === 'burladero' ? 'dentro' : T.st === 'libre' && S.cerca(T.x, T.z)[1] < 4 ? 'cerca' : null; if (c !== this.uB) { this.uB = c; this.ui('salida', c ? { [c]: true } : null); } }
  }
  camara(dt) {
    const S = this.sim, T = S.T, B = S.B, E = this.e, f = this.fase; const o = { corte: this.corte }; this.corte = false; if (f === 'presentacion') { const t = this.tF; if (t < 2.4) { o.modo = 'libre'; o.pos = v3(sin(t * 0.15 + 2.2) * (S.R + 12), 13 - t * 1.2, cos(t * 0.15 + 2.2) * (S.R + 12)); o.at = v3(0, 1, 0); o.fov = 50; o.corte = t < 0.05; } else if (T.st === 'burladero' && !T.ruta) this.camBurladero(o); else if (T.act === 'larga') this.camGayola(o); }
    else if (f === 'capote' && T.st === 'burladero' && !T.ruta) this.camBurladero(o); else if (f === 'capote' && T.act === 'larga') this.camGayola(o);
    else if (f === 'varas') this.camVaras(o); else if (f === 'estoque') this.camEstoque(o);
    else if (f === 'banderillas' && this.par) { const w = this.par.yo ? T : this.peon; o.modo = 'libre'; const a = this.par.a + 1.5 * -this.par.s; o.pos = v3((w.x + B.x) / 2 + sin(a) * 9, 2.3, (w.z + B.z) / 2 + cos(a) * 9); o.at = v3((w.x + B.x) / 2, 1.05, (w.z + B.z) / 2); o.fov = 44; }
    else if (f === 'brindis') { o.modo = 'libre'; o.pos = v3(T.x + 3.4, 1.25, T.z + 1.4); o.at = v3(T.x, 1.45, T.z); o.fov = 40; if (!this.c2) { this.c2 = true; o.corte = true; } }
    else if (f === 'matar') { const k = this.k; o.modo = 'libre'; if (k.paso >= 4 && k.q >= 3.6 && k.t > 0.7) { o.pos = v3(T.x + sin(T.h + 0.4) * 2.6, 1.55, T.z + cos(T.h + 0.4) * 2.6); o.at = v3(T.x, 1.42, T.z); o.fov = 36; if (!this.c3) { this.c3 = true; o.corte = true; } } else { const a = B.h + 1.25; o.pos = v3((T.x + B.x) / 2 + sin(a) * 5.6, 1.55, (T.z + B.z) / 2 + cos(a) * 5.6); o.at = v3((T.x + B.x) / 2, 1.1, (T.z + B.z) / 2); o.fov = innerWidth < innerHeight ? 60 : 42; } }
    else if (f === 'fin') this.camFin(o);
    else if (E.modo === 'cine') { const c = this.cineM; this.cineT = (this.cineT || 0) + dt; if (!c || (this.cineT > 7 && !S.P)) { this.cineT = 0; const L = ['tele', 'pase', 'cercana', 'tele', 'frontal', 'cabeza', 'lateral', 'tele', 'primer', 'tercera']; this.cineI = ((this.cineI ?? -1) + 1) % L.length; this.cineM = L[this.cineI]; o.corte = !!c; } o.modo = this.cineM; }
    if (this.cB === 1 && o.modo !== 'libre') { this.cB = 0; if (['lateral', 'tele', 'panoramica', 'toro', 'frontal', 'cabeza', 'pase'].includes(o.modo || E.modo)) o.corte = true; } // del callejón al ruedo, corte de realización y no un barrido
    o.quieto = !!S.P; o.frente = this.app.tor.yaw ?? T.h; E.camera(dt, T, B, o);
  }
  camBurladero(o) { const S = this.sim, T = S.T, B = S.B, a = BURLADEROS[T.bu], R = S.R + 1.45, l = innerWidth < innerHeight ? -0.72 : -1.15, ve = B.st !== 'fuera', y = this.e.orbit; o.modo = 'libre'; o.pos = v3((sin(a) * R + cos(a) * l) * S.ex, 2.2, cos(a) * R - sin(a) * l); const k = ve ? 0.55 : 0; o.at = v3(lerp(T.x * 0.3, B.x, k), 0.9, lerp(T.z * 0.3, B.z, k)); if (y.yaw) { const dx = o.at.x - o.pos.x, dz = o.at.z - o.pos.z, c = cos(y.yaw), s = sin(y.yaw); o.at.x = o.pos.x + dx * c + dz * s; o.at.z = o.pos.z + dz * c - dx * s; } o.fov = innerWidth < innerHeight ? 66 : 50; o.k = 5; if (this.cB !== 1) { this.cB = 1; o.corte = true; } }
  camGayola(o) { const T = this.sim.T; o.modo = 'libre'; o.pos = v3(T.x - T.side * 1.5, 1.5, T.z + 4.2); o.at = v3(T.x + T.side * 0.3, 0.95, T.z - 3); o.fov = innerWidth < innerHeight ? 58 : 44; o.k = 4; this.cB = 2; }
  updRep(dt) { const r = this.rep, R = this.app.replay, E = this.e; r.t += dt * 0.45; R.show(r.t); const T = this.app.tor.group.position, B = this.app.bull.group.position; r.c += dt; const L = [[2.0, 1.2, 4.6, 0.95, 40], [-2.3, 0.7, 3.6, 1.0, 46], [0.4, 3.4, 6.2, 0.8, 40]]; const i = Math.floor(r.c / 3.6) % 3, c = L[i], cut = i !== r.n || r.c <= dt * 1.5; r.n = i; if (cut) r.a = atan2(B.x - T.x, B.z - T.z); const a = r.a + c[0] + r.c * 0.05; E.camera(dt, { x: T.x, z: T.z }, { x: B.x, z: B.z, h: 0 }, { modo: 'libre', pos: v3(T.x + sin(a) * c[2], c[1], T.z + cos(a) * c[2]), at: v3(T.x * 0.7 + B.x * 0.3, c[3], T.z * 0.7 + B.z * 0.3), fov: c[4], corte: cut, k: 5 }); if (r.t >= r.t1 || r.t > R.len - 0.1) this.finRep(); }
  destroy() { this.a.calla(); this.finPalco(); this.app.capoteTablas(null); this.e.plaza.userData.toril?.gira(0); this.musicaOff(); this.app.tor.swordOff = false; this.app.ocultarExtras(); const cr = this.e.plaza.userData.crowd; cr.uPan.value = cr.uClap.value = cr.uOle.value = 0; }
}
const _n = v3(0, 0, 0), _p1 = v3(0, 0, 0), _p2 = v3(0, 0, 0), _p3 = v3(0, 0, 0), _r1 = v3(0, 0, 0);
Object.assign(DireccionLidia.prototype, Tercios);
export { RETOS };
