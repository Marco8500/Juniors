// El indulto, como manda el artículo 83 del Reglamento (RD 145/1996): solo en plazas de primera y segunda, con un toro
// excepcional en todos los tercios, a petición del público, del torero y con el visto bueno del ganadero. El presidente
// saca el pañuelo naranja, el matador simula la suerte con una banderilla y el toro vuelve vivo a los corrales.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth } from './rig.js';
import { deBandera } from './data.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, atan2, hypot, PI, min, max } = Math;
export const PALO = 0.62; // de la mano a la punta del arpón
// Lo que pide el público y lo que exige el palco
export const pideTendido = (L) => L.emocion >= 78 && L.pases.filter((p) => p.t === 'muleta' && p.q >= 6).length >= 16 && L.series.filter((s) => s.n >= 3 && s.q >= 6).length >= 3;
export const exigePalco = (plaza) => 80 + (plaza.exig - 60) * 0.12;

export const Indulto = {
  // Un toro así solo se puede perdonar si ha cumplido en varas y nadie ha entrado todavía a matar
  indultable() { const o = this.o; return !o.reto && !o.tutorial && !o.sinPicar && o.plaza.cat <= 2 && deBandera(o.toro) && this.puyazos.length > 0 && !this.intentos && !this.sim.T.f && this.avisos < 2; },
  peticion(d) {
    const S = this.sim, q = this.ind ||= { on: false, t: 0, n: 0, s: 0 }; if (!this.indultable()) { if (q.on) this.callaPeticion(); return; }
    if (!q.on) { if (!q.no && S.series.length >= q.s && pideTendido(S)) { q.on = true; q.t = 0; this.ui('indulto', this.o.toro.nombre); this.di(q.n ? 'Vuelven a pedir el indulto' : `¡El público pide el indulto de ${this.o.toro.nombre}!`, 'oro'); this.a.ole(1); this.ap = 1; } return; }
    q.t += d; this.panV = lerp(0.35, 0.95, smooth(0, 6, q.t)); this.ap = max(this.ap, 0.35); if (this.auto && q.t > 3.5) this.pideIndulto();
  },
  callaPeticion() { if (!this.ind?.on) return; this.ind.on = false; this.panV = 0; this.ui('indulto', null); },
  noIndulto() { if (!this.ind?.on) return false; if (this.sim.P || ['embiste', 'pase', 'sale'].includes(this.sim.B.st)) { this.di('Termina la tanda antes de irte a por la espada'); return false; } this.ind.no = true; this.callaPeticion(); this.tercio(); return true; },
  // El torero mira al palco y lo pide. Si la faena todavía no llega, el presidente aguanta y hay que seguir
  pideIndulto() {
    const S = this.sim, q = this.ind; if (!q?.on || this.rep) return; if (S.P || S.T.f || ['embiste', 'pase', 'sale'].includes(S.B.st)) { if (!this.auto) this.di('Termina la tanda y pídelo'); return; }
    if (S.emocion < exigePalco(this.o.plaza)) { q.n++; q.s = S.series.length + 1; this.callaPeticion(); this.di('El palco aguanta: quiere ver otra tanda', 'mal'); this.a.pitos(); return; }
    this.ui('indulto', null); q.on = false; this.ir('indulto');
  },
  panNaranja(on) { const P = this.presi(); if (!P) return null; if (!P.nar) { if (!on) return null; const m = P.nar = P.pan[0].clone(); m.material = P.pan[0].material.clone(); m.material.color.set('#f07a12'); m.material.emissive.set('#7a3204'); P.pan[0].parent.add(m); } P.nar.visible = on; if (!on) P.nar.scale.y = 0.001; return P.nar; },
  iniIndulto() {
    const S = this.sim, T = S.T, B = S.B, q = this.ind; S.lidiando = false; this.tA = 0; this.corteF = true;
    if (!q.simula) { S.serieFin(); S.P = null; q.f = 'palco'; this.panV = 1; Object.assign(B, { st: 'sujeto', gh: B.h, gyaw: 0, glow: 0.2 }); T.st = 'fijo'; T.act = 'saludo'; T.p = 0; T.h = atan2(1 * S.R - T.x, -T.z); this.ui('modo', { gordo: 'Seguir', ter: '', guia: '' }); this.di('El ganadero da su conformidad. Decide el presidente…', 'oro'); return; }
    // vuelta a los corrales: el toro se va vivo detrás de los capotes
    q.f = 'corrales'; q.p = 0; S.psFijo = true; T.st = 'fijo'; T.act = 'brazo'; T.p = 0; T.trofeo = false; T.v = 0; B.pies = 0; B.tamb = 0; B.st = 'sujeto'; B.gh = B.h; this.panV = 0.8; this.lento = 1; this.silencio = 0; this.a.musica(true); this.mus = true; this.ui('modo', { gordo: 'Seguir', ter: '', guia: '' }); this.di(`${this.o.toro.nombre} vuelve vivo a los corrales`, 'oro');
  },
  saltaIndulto() { const q = this.ind; if (this.tA < 0.8) return; if (q.f === 'palco') { if (this.tA > 2) this.simulaMuerte(); } else this.finIndulto(); },
  simulaMuerte() { const q = this.ind; q.simula = true; this.ir('matar'); this.panV = 0.3; this.di('Le dan una banderilla: simula la suerte', 'oro'); },
  indultoStep(d) {
    const S = this.sim, T = S.T, B = S.B, q = this.ind; this.tA += d; this.ap = max(this.ap, 0.7);
    if (q.f === 'palco') { const t = this.tA - 1.7; if (t > 0) { const m = this.panNaranja(true); if (m) m.scale.y = max(0.001, smooth(0, 0.35, t)); if (!q.ole) { q.ole = true; this.a.ole(1); this.ap = 1; this.di('¡Pañuelo naranja: indultado!', 'oro'); } } if (this.tA > 5) this.simulaMuerte(); return; }
    // dos capotes lo llevan hasta la puerta de toriles y el tercero cierra por detrás
    const P = S.ps || [], zB = -(S.R - 5.2), l = hypot(B.x, B.z - zB), cara = q.p ? atan2(-B.x, -(S.R + 4) - B.z) : atan2(-B.x, zB - B.z);
    if (!q.p) { if (this.tA > 0.9 && B.st === 'sujeto') Object.assign(B, { st: 'guiado', gx: 0, gz: zB, gv: 3.4, gh: PI, lleg: false, glow: 0.3 }); if (l < 0.8 || this.tA > 22) { q.p = 1; q.t0 = this.tA; B.st = 'entra'; B.tS = 0; this.a.voz(); } }
    P.forEach((p, i) => { p.suelto = false; p.act = null; p.back = false; let x, z; if (i === 2) { x = B.x - sin(cara) * 5.5 + cos(cara) * 1.5; z = B.z - cos(cara) * 5.5 - sin(cara) * 1.5; } else { const s = i ? -1 : 1, f = q.p ? 1.2 : 2.6, w = q.p ? 3.1 : 1.15; x = B.x + sin(cara) * f + cos(cara) * s * w; z = B.z + cos(cara) * f - sin(cara) * s * w; if (z < -(S.R - 3)) z = -(S.R - 3); p.act = 'quite'; p.p = 0.45 + 0.45 * sin(this.t * 4.5 + i * PI); p.side = s; p.back = !q.p; } S.ve(p, x, z, 5, d, atan2(B.x - p.x, B.z - p.z)); S.aparta(p, 0.25, 0.05); S.inside(p, 0.9); }); T.p = smooth(0.4, 1.2, this.tA) * (1 - smooth(5, 6, this.tA)); this.app.tor.swordOff = true;
    { const a = atan2(B.x - T.x, B.z - T.z); T.h += Math.atan2(sin(a - T.h), cos(a - T.h)) * (1 - Math.exp(-5 * d)); } if (hypot(T.x - B.x, T.z - B.z) < 3.2) { const a = atan2(T.x - B.x, T.z - B.z); T.x += sin(a) * 1.4 * d; T.z += cos(a) * 1.4 * d; S.inside(T, 1); }
    if (B.st === 'fuera' && !q.fue) { q.fue = this.tA; this.app.bull.group.visible = false; this.clavada = null; this.app.acero(null); this.ap = 1; this.a.ole(1); } if (q.fue && this.tA > q.fue + 1.8) this.finIndulto();
  },
  finIndulto() { if (this.fase !== 'indulto') return; const S = this.sim; S.B.st = 'fuera'; this.app.bull.group.visible = false; this.clavada = null; this.app.acero(null); this.panNaranja(false); this.ind.dado = true; this.ir('fin'); },
  // Trofeos: se conceden igual, pero su entrega es simbólica porque el toro vive
  trofeosIndulto(n) { const rabo = n.faena >= 8.5; return { orejas: 2, rabo, peticion: true, indulto: true, res: rabo ? 'Dos orejas y rabo simbólicos' : 'Dos orejas simbólicas' }; },
  camIndulto(o) {
    const S = this.sim, B = S.B, q = this.ind, t = this.tA, port = innerWidth < innerHeight; o.modo = 'libre'; if (this.corteF) { this.corteF = false; o.corte = true; }
    if (q.f === 'palco') { const p = this.presi(), D = lerp(12, 7, smooth(0, 3, t)) * (port ? 1.35 : 1), n = [-sin(p.rot), -cos(p.rot)]; o.pos = v3(p.x + n[0] * D + n[1] * 1.6, p.y + 1.5 - D * 0.1, p.z + n[1] * D - n[0] * 1.6); o.at = v3(p.x, p.y + 1.55, p.z); o.fov = 38; o.k = 6; return; }
    const D = port ? 9.5 : 7.2, s = q.lc ||= B.x >= 0 ? -1 : 1, k = smooth(2, 6, t); if (!q.p) { const c = { x: B.x + s * D * 0.72, z: B.z + D * 0.7 }; S.inside(c, 0.8); o.pos = v3(c.x, 1.9, c.z); o.at = v3(B.x * (1 - 0.2 * k), 0.95, B.z - 1.6 * k); } else { q.c ||= [clamp(B.x + s * 4.2, -5, 5), -(S.R - 5.2) + D * 0.95]; o.pos = v3(q.c[0], 1.8, q.c[1]); o.at = v3(0, 1.05, max(B.z, -(S.R + 1)) - 0.4); } o.fov = port ? 60 : 42; o.k = 3.5;
  },
};
