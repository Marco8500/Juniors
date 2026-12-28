// Lo que pasa después de la espada: el toro dobla o hay que descabellar, el puntillero lo atrona y la sangre va marcando cada herida.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth } from './rig.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, atan2, hypot, PI, abs, min, max, random } = Math;
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const FRENTE = 2.05, _n = v3(0, 0, 0), _d = v3(0, 0, 0), _g = v3(0, 0, 0), T1 = 0.62, T2 = 0.74, T3 = 1.55; // golpe de puntilla: arma, clava, recoge
export const BASTA = 6; // por debajo de esta nota la espada no es suficiente y hay que descabellar

export const Remate = {
  nuca(out) { return this.app.bull.punto('neck2', this.app.bull.nuca, out); },
  // ---- Espera con la espada dentro: anda dos pasos tras los capotes, se para y se tambalea
  dobla(d, k, B, T, S) {
    if (!k.T1) { k.T1 = k.q > 8.2 ? 2.6 : k.q > BASTA ? 4 : 5.2; S.psFijo = true; k.xm = B.x; k.zm = B.z; k.nd ??= 0; } const t = k.t, P = S.ps || [], cae = k.tc !== undefined; if (!cae && t > k.T1) { if (k.q >= BASTA) { k.tc = 0; k.T0 = 1.25; } else return this.iniDescabello(k); } if (k.tc !== undefined) k.tc += d;
    { const a2 = k.h0, x = k.xm + sin(a2) * 0.9 - cos(a2) * 3.4, z = k.zm + cos(a2) * 0.9 + sin(a2) * 3.4; if (k.rap) { T.act = k.tc < 1.6 ? 'descabello' : null; T.p = max(0, T.p - d * 1.6); T.v = 0; T.h = wrap(T.h + wrap(atan2(B.x - T.x, B.z - T.z) - T.h) * (1 - Math.exp(-6 * d))); if (k.tc > 1) S.ve(T, B.x + sin(B.h) * 0.4 - cos(B.h) * 3.3, B.z + cos(B.h) * 0.4 + sin(B.h) * 3.3, 2.2, d, atan2(B.x - T.x, B.z - T.z)); } else { const l = S.ve(T, x, z, 2.6, d, atan2(B.x - T.x, B.z - T.z)); if (l < 1.2 || t > 1.4) { T.act = 'brazo'; T.p = smooth(1, 1.7, t) * (1 - smooth(1.6, 2.4, k.tc || 0)); } } }
    if (!cae) {
      const w = t > 0.5 && t < 0.5 + min(1.8, k.T1 * 0.4); if (w) Object.assign(B, { st: 'guiado', gx: k.xm + sin(k.h0) * 1.3, gz: k.zm + cos(k.h0) * 1.3, gv: 0.95, gh: undefined }); else { B.st = 'sujeto'; B.gh = k.h0 + 0.3 * sin(t * 0.9); } B.gyaw = 0.55 * sin(t * 2); B.glow = 0.35 + 0.3 * smooth(0, k.T1, t); B.tamb = smooth(0.8, k.T1, t) * (k.q >= BASTA ? 1.3 : 0.7); this.ap = 0.1;
    } else if (this.enTierra(d, k, B, T, S)) return;
    for (const [i, p] of P.entries()) {
      p.act = null; p.back = false; p.side = i ? -1 : 1; p.suelto = !!k.rap && i === 0; let x, z, v = 5.6, m = atan2(B.x - p.x, B.z - p.z); const a = B.h, r = cae ? 4.4 : 3.1; if (i < 2) { const b = a + (cae ? (k.rap ? (i ? -1.9 : 2.2) : i ? -2.3 : -1.5) : i ? -0.85 : 0.3); x = B.x + sin(b) * r; z = B.z + cos(b) * r;  } else { [x, z, v, m] = this.puntillero(k, p, B, d); }
      const l = S.ve(p, x, z, v, d, m); if (i < 2 && !cae && l < 1.6) { p.act = 'quite'; p.p = 0.45 + 0.45 * sin(t * 5.5 + i * PI); } if (i < 2 || !(cae && k.tc > k.T0 + 0.35)) S.aparta(p, 0.23, i === 2 ? 0 : 0.05); if (i === 2) { p.suelto = cae; if (cae && k.tc > k.T0 + 0.35 && l < 0.12) k.sitio = true; }
      const e = hypot(p.x - T.x, p.z - T.z) || 1; if (e < 1 && !(i === 2 && k.sitio)) { p.x += (p.x - T.x) / e * (1 - e); p.z += (p.z - T.z) / e * (1 - e); }
    }
  },
  // ---- Cae: dobla las manos, se echa y, cuando lo atronan, rueda de costado
  enTierra(d, k, B, T, S) {
    const u = clamp(k.tc / k.T0), P = S.ps; B.echa = k.rap ? u ** 1.6 : smooth(0, 1, u) * 0.35 + u ** 2 * 0.65; B.tamb = damp(B.tamb, 0, 4, d); B.st = u > 0.25 ? 'muerto' : 'sujeto'; B.v = 0; if (B.st === 'sujeto') B.gh = B.h; B.gyaw = k.tl ? 0 : 0.22 * sin(k.tc * 0.9) * smooth(1, 2, k.tc);
    if (u > 0.72 && !k.toca) { k.toca = true; this.a.golpe(); this.e.puff(B.x, B.z, 1.6, 16); this.e.tira(B.x, B.z, sin(B.h), cos(B.h), 0.8, 14); this.e.shake = 0.35; this.ap = 0.85; if (!k.rap) this.di('¡Dobla el toro!', 'oro'); const h = this.herida(_g); this.e.sangre.mancha(h.x - cos(B.h) * 0.3, h.z + sin(B.h) * 0.3, 0.05, 0.42, 9); }
    B.glow = k.pg >= 0 && !k.tl ? 0.62 : 0.3; // la cabeza se vence cuando el puntillero se arrima
    if (!P) { if (k.tc > k.T0 + 1.2 && !k.tl) this.atrona(k, B); } else if (k.sitio && !k.tl) { // el tercero de la cuadrilla, por detrás del testuz, puntilla en mano
      if (k.pg === undefined || k.pg < 0) { k.pg = 0; k.ng = 0; k.fin = 1 + (S.r() < 0.38) + (S.r() < 0.1); } k.pg += d; if (k.pg > T2 && !k.da) { k.da = true; k.ng++; this.a.puntilla?.(); this.nuca(_n); this.e.sangre.chorro(_n, -cos(B.h), sin(B.h), 5, 0.5); if (k.ng >= k.fin) this.atrona(k, B); else { B.toss = 0.7; this.di('Marra la puntilla', 'mal'); this.a.uy(); } } if (k.pg > T3 && !k.tl) { k.pg = 0; k.da = false; }
    }
    if (k.tl) { k.tl += d; if (k.pg >= 0) k.pg += d; const l = clamp(k.tl / 0.72); B.lado = l * l * (1.6 - 0.6 * l); B.tiembla = smooth(0, 0.1, k.tl) * (1 - smooth(0.9, 2.1, k.tl)); if (l > 0.8 && !k.cae2) { k.cae2 = true; this.a.golpe(); this.e.puff(B.x, B.z, 1.2, 10); this.e.shake = 0.18; const h = this.herida(_g); this.e.sangre.mancha(h.x, h.z, 0.12, 0.5, 7); } if (k.tl > 3.1 || k.salta) { this.estoc = clamp(k.q - (this.intentos - 1) * 2.2 - (k.nd ? 0.4 + 0.5 * (k.nd - 1) : 0), 0, 10); B.echa = B.lado = 1; B.tiembla = 0; this.ir('fin'); return true; } }
    return false;
  },
  atrona(k, B) { k.tl = 0.001; B.toss = 0; this.di(!k.ng ? 'Muere el toro' : k.ng === 1 ? 'El puntillero lo atrona a la primera' : 'El puntillero lo atrona', 'oro'); this.a.ole(0.7); this.ap = 1; },
  puntillero(k, p, B, d) {
    const a = B.h, kE = B.esc, listo = k.tc > k.T0 + 0.35; if (k.tc === undefined || !listo) return [B.x + sin(a + 1.6) * -5.2, B.z + cos(a + 1.6) * -5.2, 4, atan2(B.x - p.x, B.z - p.z)]; // aguarda por el lado del lomo
    const at = (x, z) => [B.x + sin(a) * z * kE + cos(a) * x * kE, B.z + cos(a) * z * kE - sin(a) * x * kE]; if (k.tl > 1.1) { const [x, z] = at(-1.75, 0.3); p.back = true; return [x, z, 1.5, atan2(B.x - p.x, B.z - p.z)]; }
    this.nuca(_n); if (!k.sitio) { if (!k.wp) { const [x, z] = at(-1.9, 0.6); if (hypot(p.x - x, p.z - z) < 0.5) k.wp = true; return [x, z, 3.4, atan2(x - p.x, z - p.z)]; } const [x, z] = at(-0.74, 0.6); if (hypot(p.x - x, p.z - z) > 0.9) return [x, z, 3, atan2(_n.x - p.x, _n.z - p.z)]; return [x, z, 1.3, atan2(_n.x - p.x, _n.z - p.z)]; }
    if (k.pg >= 0) { const g = k.pg; p.act = 'puntilla'; p.p = g < T1 ? 0 : g < T2 ? (g - T1) / (T2 - T1) : k.tl ? 1 - smooth(0.25, 0.9, k.tl) : 1 - smooth(T2 + 0.3, T3, g); p.arma = smooth(0, T1, g) * (k.tl ? 1 - smooth(0.7, 1.2, k.tl) : 1); p.mano = (p.mano || v3(0, 0, 0)).copy(_n); p.mano.y += 0.115; }
    return [p.x, p.z, 0.4, atan2(_n.x - p.x, _n.z - p.z)];
  },
  // ---- Descabello: la muleta abajo para que humille y descubra la nuca; el golpe, seco y en su sitio
  iniDescabello(k) {
    const B = this.sim.B; Object.assign(k, { paso: 5, sub: 'trae', t: 0, f1: this.sim.r() * 6, f2: this.sim.r() * 6, px: 0, py: 0, ax: 0.2, ay: 0.2, hu: 0 }); B.st = 'sujeto'; B.gh = B.h; B.tamb = 0.3; this.ui('matar', k); this.ui('modo', { gordo: '', ter: '', pulso: false }); this.di('No dobla: hay que descabellar', 'mal'); this.a.uy(); this.verdugo = 'peon';
  },
  descabella(d, k, B, T, S, I) {
    const a = B.h, P = S.ps || [], x = B.x + sin(a) * FRENTE - cos(a) * 0.1, z = B.z + cos(a) * FRENTE + sin(a) * 0.1, l = S.ve(T, x, z, 2.2, d, atan2(B.x - T.x, B.z - T.z)); B.st = 'sujeto'; B.gh = B.h; T.look = 0; this.ap = 0.05;
    P.forEach((p, i) => { p.act = null; p.back = false; p.suelto = i !== 1; const da = i === 0 && this.verdugo === 'peon', b = a + [1.5, -1.9, -1.54][i], r = [4.6, 4.4, 5.2][i], h = T.h, e = S.ve(p, da ? T.x - cos(h) * 0.95 - sin(h) * 0.1 : B.x + sin(b) * r, da ? T.z + sin(h) * 0.95 - cos(h) * 0.1 : B.z + cos(b) * r, 4.5, d, da ? atan2(T.x - p.x, T.z - p.z) : atan2(B.x - p.x, B.z - p.z)); S.aparta(p, 0.23, 0.05); if (da) { k.lp = e; if (e < 0.6) { p.act = 'espada'; p.p = damp(p.p || 0, 1, 7, d); } } });
    if (k.sub === 'trae') { // un peón le trae el verduguillo que ha dado el mozo de espadas
      T.act = l < 0.5 ? 'espada' : null; const cerca = !P[0] || k.lp < 0.4; k.tr = cerca && l < 0.4 ? (k.tr || 0) + d : 0; T.p = smooth(0, 0.5, k.tr); this.app.tor.swordOff = this.verdugo === 'peon'; B.glow = 0.35; B.gyaw = 0.1 * sin(k.t); if ((k.tr > 0.75 || k.t > 9) && this.verdugo === 'peon') { this.verdugo = 'mano'; this.app.tor.swordOff = false; this.a.filo(); }
      if (this.verdugo === 'mano' && (k.tr > 1.15 || k.t > 9.5)) { k.sub = 'apunta'; k.t = 0; this.ui('matar', k); this.ui('modo', { gordo: 'Descabellar', ter: this.otraVista(), pulso: true }); this.di('Muleta abajo: cuando humille, a la nuca', 'oro'); } return;
    }
    const c = (k.t * 0.36 + 0.02) % 1, hum = k.sub === 'golpe' ? k.hu : smooth(0.12, 0.42, c) * (1 - smooth(0.8, 0.98, c)); k.hu = hum; B.glow = lerp(0.42, 1, hum); B.gyaw = 0.05 * sin(k.t * 0.9) * (1 - hum); this.nuca(_n);
    if (k.sub === 'apunta') {
      T.act = 'descabello'; T.p = 0; this.pulso(d, k, T, S, I, 0.9); this.ui('humilla', hum); if (this.auto && k.t > 1.2 && hum > 0.85 && hypot(k.ax, k.ay) < 0.09 + 0.2 * (1 - (this.o.hab ?? 0.85))) this.golpeDesc(); if (k.t > 24) k.t = 1; return;
    }
    if (k.sub === 'golpe') {
      T.act = 'descabello'; T.p = smooth(0, 0.17, k.t); if (k.t > 0.16 && !k.dio) {
        k.dio = true; k.nd++; this.e.shake = 0.2; if (k.vd > 0.5) { this.a.puntilla?.(); this.a.acero(); this.e.sangre.chorro(_n, sin(a), cos(a), 6, 0.5); this.di(k.nd === 1 ? '¡Descabella al primer golpe!' : 'Acierta con el descabello', 'oro'); this.a.ole(0.8); this.ui('matar', { paso: 9 }); this.ui('modo', { gordo: 'Seguir', ter: '', pulso: false }); Object.assign(k, { paso: 3, t: 9, tc: 0, T0: 0.5, rap: true, T1: 1, h0: B.h, xm: B.x, zm: B.z }); return; }
        B.toss = 1; this.a.filo(); this.a.uy(); this.ui('modo', { gordo: '' }); this.di('Marra el descabello', 'mal'); const av = { 4: 1, 7: 2, 10: 3 }[k.nd]; if (av > this.avisos) { this.avisos = av; this.a.clarines(); this.di(['Primer aviso', 'Segundo aviso', 'Tercer aviso'][av - 1], 'mal'); if (av > 2) { this.estoc = 0.5; this.ir('fin'); return; } }
      } if (k.t > 0.3) T.p = 1 - smooth(0.3, 0.8, k.t); if (k.t > 1.3) { k.sub = 'apunta'; k.t = 0; k.dio = false; this.ui('matar', k); this.ui('modo', { gordo: 'Descabellar', ter: this.otraVista(), pulso: true }); }
    }
  },
  golpeDesc() { const k = this.k; if (k.sub !== 'apunta' || k.t < 0.5) return; k.vd = clamp(1.12 - hypot(k.ax, k.ay) / 0.3) * smooth(0.3, 0.75, k.hu); k.sub = 'golpe'; k.t = 0; this.ui('modo', { gordo: '', pulso: false }); this.ui('mira', null); },
  saltaRemate(k) { if (k.tl) { if (k.tl > 0.8) k.salta = true; } else if (k.tc === undefined) { if (k.t > 1.2) k.T1 = min(k.T1, k.t); } else if (k.tc > k.T0 + 0.4 && !k.sitio) { const p = this.sim.ps?.[2]; if (p) { const B = this.sim.B, a = B.h, e = B.esc; p.x = B.x + sin(a) * 0.6 * e - cos(a) * 0.74 * e; p.z = B.z + cos(a) * 0.6 * e + sin(a) * 0.74 * e; k.sitio = true; } } },
  datosDescabello(o) { const k = this.k, h = this.sim.T.h, tor = this.app.tor; this.nuca(_n); o.apunta.copy(_n); if (k.sub === 'apunta' || k.vd < 0.5) { o.apunta.x -= cos(h) * k.ax * 0.8; o.apunta.z += sin(h) * k.ax * 0.8; o.apunta.y += k.ay * 0.8; } if (k.sub === 'golpe' && k.t < 0.02) k.dh = _d.subVectors(o.apunta, tor.gR).normalize().clone(); o.mano.copy(o.apunta); if (k.dh) o.mano.addScaledVector(k.dh, -0.8); o.mW = k.sub === 'golpe' ? smooth(0.02, 0.15, k.t) * (1 - smooth(0.28, 0.6, k.t)) : 0; o.cruza = 0; return o; },
  // Ángulo desde el que nadie tapa al toro
  hueco(D) { const S = this.sim, B = S.B, G = [S.T, ...(S.ps || [])]; let m = -1, r = B.h - 0.95; for (const q of [1.2, 0.8, 1.6, 0.4, 2.1, -1, -1.6]) { const a = B.h + q, c = { x: B.x + sin(a) * D, z: B.z + cos(a) * D }; S.inside(c, 0.6); const dx = c.x - B.x, dz = c.z - B.z, l2 = dx * dx + dz * dz; let n = min(1.6, Math.sqrt(l2) * 0.3); for (const p of G) { const u = clamp(((p.x - B.x) * dx + (p.z - B.z) * dz) / l2, 0.12, 1.1); n = min(n, hypot(p.x - B.x - dx * u, p.z - B.z - dz * u)); } if (n > m + 0.15) { m = n; r = a; } } return r; },
  camRemate(o, k) {
    const S = this.sim, B = S.B, T = S.T, port = innerWidth < innerHeight, a = B.h, r = (x, y, z) => v3(B.x + sin(a) * z + cos(a) * x, y, B.z + cos(a) * z - sin(a) * x);
    if (k.sub === 'trae' && k.paso === 5) { const D = port ? 1.4 : 1; o.pos = r(0.5, 1.8, 2.05 + 2.75 * D); S.inside(o.pos, 0.5); o.at = r(0.3, 1.12, 1.6); o.fov = port ? 60 : 44; o.k = 4; if (this.cM !== 'v') { this.cM = 'v'; o.corte = true; } return; } // por detrás, para ver cómo se lo entregan
    if (k.paso === 5 || (k.rap && k.tc < 1.3)) {
      const pri = this.app.save.ajustes.vistaMatar === 'primera' && !this.auto; this.nuca(_n); if (pri) { const A = this.app, e = A.tor.rig.modelPoint(A.tor.rig.b.head, v3(0, 1.7, 0.03), _g); A.tor.group.localToWorld(e); o.pos = v3(e.x, e.y, e.z); o.at = v3(_n.x, _n.y - 0.05, _n.z); o.fov = port ? 72 : 56; o.k = 40; if (this.cM !== 'p') { this.cM = 'p'; o.corte = true; } return; }
      const D = port ? 1.3 : 1; o.pos = r(1.6 * D, 1.8, 1.3 + 2.35 * D); S.inside(o.pos, 0.5); o.at = r(-0.04, 1.12, 1.4); o.fov = port ? 58 : 40; o.k = 4; if (this.cM !== 'd') { this.cM = 'd'; o.corte = true; } return;
    }
    if (k.sitio || (!k.rap && k.tc > k.T0 + 0.9 && S.ps)) { const g = smooth(0, 1.4, k.tl || 0); if (!k.cp) { k.cp = true; o.corte = true; } const D = port ? 1.45 : 1; o.pos = r(lerp(1.75, 3.3, g) * D, lerp(1.25, 1.7, g), lerp(2.75, 2.6, g) * D); S.inside(o.pos, 0.5); o.at = r(lerp(-0.22, 0, g), lerp(0.82, 0.45, g), lerp(0.72, 0.15, g)); o.fov = port ? 60 : 40; o.k = 3; return; } // la puntilla, de cerca y desde el otro lado del toro
    const b = (k.aC ??= a - 0.95) - k.t * 0.05, D = port ? 8.4 : 6.4, p = { x: B.x + sin(b) * D, z: B.z + cos(b) * D }; S.inside(p, 0.6); o.pos = v3(p.x, 1.75, p.z); o.at = v3(lerp(B.x, T.x, 0.35), 0.95, lerp(B.z, T.z, 0.35)); o.fov = port ? 60 : 44; o.k = 4;
  },
  // ---- Sangre: cada herida mana a su ritmo; en la arena quedan las gotas
  herida(out) { return this.app.bull.point('chest', v3(-0.16, 1.1, 0.34), out); },
  vSangre(d) {
    const A = this.app, S = this.sim, B = S.B, u = A.bull.mat.userData.u.san.value, g = this.sg = this.sg || { x: 0, y: 0, z: 0, w: 0 }, E = this.e, le = max(0.2, this.lento || 1), va = (k, q, v) => { g[k] += clamp(q - g[k], -v * d, v * d); }; if (!A.bull.group.visible) { u.set(g.x, g.y, g.z, g.w); return; }
    const pu = this.puyazos.reduce((a, b) => a + b, 0) + (this.sub === 'puya' && this.puya?.on ? this.puya.c : 0); va('x', pu ? clamp(0.3 + pu * 0.75) : 0, 0.07); let n = 0; for (const s of A.bull.sticks) if (s.visible) n++; if (this.fase !== 'fin') va('y', n / 6 * 0.85, 0.05); const esp = this.clavada ? (this.ind?.simula ? 0.12 : 1) : this.pinchazo ? 0.35 : g.z; va('z', esp, 0.16 / le); va('w', this.ind?.simula ? 0 : this.clavada && this.kq < 7.4 ? 0.85 : this.clavada ? 0.35 : g.w, 0.07); u.set(g.x, g.y, g.z, g.w);
    const f = (g.x * 0.9 + g.z * 5 * (1 - (B.lado || 0))) * (B.echa ? 0.4 : 1); if (random() < d * f && this.fase !== 'fin') { const l = random() < 0.5 ? 1 : -1; A.bull.point('chest', v3(l * (0.2 + 0.08 * random()), 0.6 + 0.12 * random(), 0.32 + 0.2 * random()), _g); if (_g.y > 0.1) E.sangre.gota(_g, sin(B.h) * B.v * 0.8, 0, cos(B.h) * B.v * 0.8); } if (g.w > 0.3 && this.fase !== 'fin' && random() < d * g.w * 5) { A.bull.point('head', v3((random() - 0.5) * 0.06, 1.09, 1.25), _g); if (_g.y > 0.05) E.sangre.gota(_g, sin(B.h) * B.v, -0.2, cos(B.h) * B.v); }
    if (this.sub === 'puya' && this.puya?.on && random() < d * 7) { A.bull.point('chest', v3(0, 1.4, 0.4), _g); E.sangre.chorro(_g, sin(this.t * 9) * 0.5, cos(this.t * 9) * 0.5, 1, 0.5); }
  },
};
