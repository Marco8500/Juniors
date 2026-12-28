import * as THREE from 'three';
import { Rig, damp, lerp, clamp, smooth, wrapPi } from './rig.js';
import { MAN, OJOS, AGARRE } from './man.js';
import { newSuit, puntoDe, skinMaterial, hairMaterial, puntasMaterial, browMaterial, lashMaterial, monteraMaterial, eyeTexture } from './materials.js';
import { palillo, estoques, LP } from './trastos.js';
import { Cloth } from './cloth.js';
const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z), TAU = Math.PI * 2;
const DOWN = v(0, -1, 0), FWD = v(0, 0, 1), GRIP = { L: v(...AGARRE), R: v(-AGARRE[0], AGARRE[1], AGARRE[2]) };
export const SKINS = ['#dcb498', '#d2a283', '#b98264', '#8f5d42', '#5e3a28'];
export const HAIRS = { negro: '#0f0a08', castaño: '#3a2214', claro: '#5a3a20', canoso: '#6d6a66' };
export const ROSTROS = [['clasico', 'Clásico'], ['afilado', 'Afilado'], ['recio', 'Recio'], ['aguileno', 'Aguileño'], ['veterano', 'Veterano']];
const CARAS = { clasico: {}, afilado: { v_fino: 0.95 }, recio: { v_ancho: 0.95 }, aguileno: { v_nariz: 1, v_fino: 0.35 }, veterano: { v_edad: 1, v_ancho: 0.25 } };
export const PEINADOS = [['corto', 'Peinado atrás'], ['ondulado', 'Flequillo'], ['rapado', 'Corto'], ['tupe', 'Tupé ondulado']], OJOS_C = [['oscuro', 'Oscuros'], ['miel', 'Miel'], ['verde', 'Verdes'], ['azul', 'Azules']];
const IRIS = { oscuro: '#3d2413', miel: '#75481f', verde: '#5d6a3c', azul: '#54708a' }, iris = {}, irisDe = (c) => { c = IRIS[c] ? c : 'oscuro'; return iris[c] ||= eyeTexture(IRIS[c]); };
const base = () => ({ drop: 0, hx: 0, hz: 0, lean: 0, side: 0, hip: 0, sp: 0, hy: 0, hp: 0, spin: 0, fLx: 0.1, fLz: 0.02, fLy: 0, fLr: 0.12, fRx: -0.1, fRz: -0.02, fRy: 0, fRr: -0.12, Lx: 0.3, Ly: 0.86, Lz: 0.06, Rx: -0.3, Ry: 0.86, Rz: 0.06, tilt: 0 });
const KEYS = Object.keys(base()), SOLO = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export class ToreroModel {
  constructor(models, scene, { cloths = true, montera = 'montera' } = {}) {
    const r = this.rig = new Rig(MAN); this.group = r.group; this.suit = newSuit(); this.skin = skinMaterial(); this.brow = browMaterial(); this.hairs = [1, 2, 3, 4].map(hairMaterial); this.mm = [];
    const pon = this.pon = (n, m, sh) => { const o = r.mesh(models[n], m, sh); if (o.morphTargetInfluences) this.mm.push([o.morphTargetInfluences, models[n].userData.morfos]); return o; };
    this.mTraje = pon('trajeLo', this.suit.mat); this.gT = models; this.mCab = pon('head', this.skin); this.tipoM = montera; this.mMano = pon('hands', this.skin); this.finos = [pon('cejas', this.brow, false), pon('pestanas', lashMaterial(), false)]; this.finos[0].renderOrder = 2; this.finos[1].renderOrder = 3; this.pelos = this.hairs.map((h, i) => pon('pelo' + (i + 1), h)); this.puntas = this.pelos.map((m, i) => { const o = pon('pelo' + (i + 1), puntasMaterial(this.hairs[i]), false); o.renderOrder = 4; return o; }); // las puntas translúcidas deshacen el borde del pelo
    this.montera = r.mesh(models[montera], monteraMaterial()); if (montera === 'castoreno') this.montera.material.color.set('#8c7a5c');
    const em = this.ojo = new THREE.MeshStandardMaterial({ map: irisDe(), roughness: 0.06, envMapIntensity: 1.3 }); this.eyes = [1, -1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(OJOS.r, 28, 20), em); e.rotation.y = -Math.PI / 2; const g = new THREE.Group(); g.add(e); g.position.set(s * OJOS.c[0], OJOS.c[1], OJOS.c[2]); r.attach('head', g); return g; });
    this.g = { parpado: 0, entorna: 0, ceno: 0, alza: 0, abre: 0, aprieta: 0, sonrie: 0, esfuerzo: 0, punoL: 0.2, punoR: 0.2 }; this.fijo = {}; this.pTmp = 2.4; this.mir = [0, 0]; this.sac = [0, 0, 0];
    this.sword = estoques(); this.sword.visible = false; this.stick = palillo(); this.stick.visible = false;
    if (scene) scene.add(this.group, this.sword, this.stick); if (cloths && scene) { this.capote = new Cloth('capote', scene); this.muleta = new Cloth('muleta', scene); this.capote.group.visible = this.muleta.group.visible = false; }
    this.p = base(); this.ph = 0; this.v = 0; this.t = 0; this.yaw = null; this.tool = 'none'; this.gL = v(0, 0, 0); this.gR = v(0, 0, 0); this.A = v(0, 0, 0); this.B = v(0, 0, 0); this.up = 1;
  }
  // Las facciones desplazan los párpados: el globo ocular los acompaña (media del desplazamiento alrededor de cada ojo)
  asientaOjos() {
    if (!this.dOjo) { const g = this.gT.head, P = g.attributes.position, N = g.userData.morfos; this.dOjo = {}; N.forEach((n, k) => { if (n[0] !== 'v' && n !== 'fuerte') return; const M = g.morphAttributes.position[k], s = [0, 0, 0]; let c = 0; for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i) - OJOS.c[0], P.getY(i) - OJOS.c[1], P.getZ(i) - OJOS.c[2]); if (d > OJOS.r * 1.35) continue; s[0] += M.getX(i); s[1] += M.getY(i); s[2] += M.getZ(i); c++; } this.dOjo[n] = s.map((x) => x / Math.max(1, c)); }); }
    const o = [0, 0, 0]; for (const n in this.dOjo) { const w = this.fijo[n] || 0; if (w) for (let a = 0; a < 3; a++) o[a] += this.dOjo[n][a] * w; } this.eyes.forEach((e, i) => e.position.set((i ? -1 : 1) * (OJOS.c[0] + o[0]), OJOS.c[1] + o[1], OJOS.c[2] + o[2]));
  }
  // De lejos no se distinguen cejas, pestañas ni ojos: no se dibujan
  lejano(x) { if (this.lej === x) return; this.lej = x; for (const m of this.finos) m.visible = !x; for (const e of this.eyes) e.visible = !x; }
  // puntas: protagonista o figura de cerca; sin ellas (cuadrilla, picador) las mallas son mucho más ligeras
  detalle(alto, puntas = true) {
    this.sinPuntas = !puntas; if (!puntas) for (const m of this.puntas) m.visible = false; const G = this.gT, min = !puntas && !alto; this.mTraje.geometry = alto && puntas ? G.traje : puntas || alto ? G.trajeLo : G.trajeMin; this.mMano.geometry = puntas ? (alto ? G.hands : G.handsLo) : min ? G.handsMin : G.handsLo; this.montera.geometry = min ? G[this.tipoM + 'Min'] : G[this.tipoM]; this.mCab.geometry = min ? G.headMin : G.head; this.dOjo = null;
    // en equipos modestos la sombra del protagonista la dan las mallas ligeras: mismo contorno, cuatro veces menos vértices
    const lig = puntas && !alto; if (lig && !this.somb) this.somb = [['trajeMin', this.mTraje], ['headMin', this.mCab], ['handsMin', this.mMano], [this.tipoM + 'Min', this.montera]].map(([n, o]) => { const m = this.pon(n, SOLO, true); m.onBeforeShadow = () => { m.geometry.drawRange.count = o.visible ? Infinity : 0; }; m.onAfterShadow = () => { m.geometry.drawRange.count = Infinity; }; m.onBeforeRender = () => { m.geometry.drawRange.count = 0; }; m.onAfterRender = () => { m.geometry.drawRange.count = Infinity; }; return m; });
    for (const o of [this.mTraje, this.mCab, this.mMano, this.montera]) o.castShadow = !lig; if (this.somb) for (const m of this.somb) m.visible = lig;
  }
  dress(o) {
    const u = this.suit.u; u.mainC.value.set(o.traje); u.gold.value.set(o.bordado); u.sock.value.set(o.medias || '#d9718f'); u.sash.value.set(o.faja || '#101010'); u.emb.value = puntoDe(o.estilo); { const l = u.gold.value; u.mori.value.set(o.morilla || (l.r + l.g + l.b < 0.15 ? '#1d1b1d' : '#efe9dc')); u.joya.value.set(o.joya || '#a30f1c'); } u.dens.value = o.estilo === 'minimal' ? 0.85 : 1;
    this.skin.color.set(SKINS[o.piel ?? 1]); const hc = HAIRS[o.pelo] || HAIRS.negro, hs = new THREE.Color(hc).multiplyScalar(2.1); for (const m of this.hairs) m.color.copy(hs); this.brow.color.copy(hs).multiplyScalar(0.7); const pi = Math.max(0, PEINADOS.findIndex((x) => x[0] === o.peinado)); this.ojo.map = irisDe(o.ojos); for (const L of [this.pelos, this.puntas]) L.forEach((m, i) => { m.visible = i === pi && !(L === this.puntas && this.sinPuntas); }); this.puntas[pi].material.color.copy(hs); this.skin.userData.u.patilla.value = o.patilla ?? 0.35 + (o.barba ?? 0.35) * 0.5; this.skin.userData.u.hairC.value.set(hc); this.skin.userData.u.beard.value = o.barba ?? 0.35;
    this.fijo = { ...(o.cara || CARAS[o.rostro] || CARAS.clasico), fuerte: { delgado: -0.45, atletico: 0, fuerte: 0.75 }[o.constitucion || 'atletico'] }; this.skin.userData.u.edad.value = o.cara ? (o.cara.v_edad || 0) : o.rostro === 'veterano' ? 1 : 0; this.asientaOjos(); this.gesto(null, 0);
    this.group.scale.setScalar(clamp(o.altura || 1.76, 1.6, 1.95) / 1.76); this.monteraOn = o.montera !== false; this.montera.visible = this.monteraOn;
    this.stick.userData.funda.color.set(o.muleta || '#b01018'); this.capote?.colors(o.capote || '#c2185b', o.capoteVuelta || '#e2b01c'); this.muleta?.colors(o.muleta || '#b01018', '#' + new THREE.Color(o.muleta || '#b01018').lerp(new THREE.Color('#5a0a12'), 0.45).getHexString());
  }
  setTool(t) { if (t === this.tool) return; this.tool = t; if (this.capote) { this.capote.group.visible = t === 'capote'; this.muleta.group.visible = t === 'muleta'; this.capote.first = this.muleta.first = true; } this.stick.visible = t === 'muleta'; this.sword.visible = t === 'muleta' || t === 'estoque'; }
  target(st) {
    const P = base(), sd = st.side || 1, th = st.theta ?? 0.6, p = st.p || 0, S = Math.sin(th) * sd, C = Math.cos(th), low = st.handY ?? 0.92; let hands = null; P.hy = clamp(st.look || 0, -1.2, 1.2);
    const hold = (hand, rad, y) => { const X = S * rad, Z = C * rad; if (hand === 'L') { P.Lx = X; P.Ly = y; P.Lz = Z; } else { P.Rx = X; P.Ry = y; P.Rz = Z; } };
    const arc = (k = 1) => { const a = sd * (th - 0.6); P.hip = a * 0.3 * k + sd * 0.12; P.sp = a * 0.42 * k; P.side = -sd * 0.05; P.lean = 0.05 + 0.05 * Math.sin(clamp(p) * Math.PI); P.hx = S * 0.05; P.hz = 0.02 + C * 0.05; P.hy = clamp(sd * (th - 0.1) * 0.55, -1, 1); P.hp = 0.22; };
    const compas = (o = 0.17) => { P.fLx = 0.09; P.fRx = -0.09; if (sd > 0) { P.fLz = o; P.fRz = -o * 0.7; } else { P.fRz = o; P.fLz = -o * 0.7; } P.fLr = 0.3; P.fRr = -0.3; };
    switch (st.act) {
      case 'veronica': case 'recibo': case 'media': case 'quite': { arc(); compas(st.act === 'recibo' ? 0.28 : 0.17); const inn = sd > 0 ? 'R' : 'L', out = sd > 0 ? 'L' : 'R'; let y = low; if (st.act === 'recibo') { P.drop = 0.1; y += 0.02; } hold(out, 0.72, y + 0.04); { hold(inn, 0.16, y + 0.06); if (inn === 'R') { P.Rx -= 0.05 * C; P.Rz += 0.17; } else { P.Lx += 0.05 * C; P.Lz += 0.17; } } if (st.act === 'media') { const g = smooth(0.45, 0.95, p); { const o = sd > 0 ? 'L' : 'R', n = sd > 0 ? 'R' : 'L'; P[o + 'x'] = lerp(P[o + 'x'], sd * 0.34, g); P[o + 'z'] = lerp(P[o + 'z'], 0.02, g); P[n + 'x'] = lerp(P[n + 'x'], sd * 0.04, g); P[n + 'z'] = lerp(P[n + 'z'], 0.26, g); } P.Ly = lerp(P.Ly, 0.98, g); P.Ry = lerp(P.Ry, 1.0, g); } break; }
      case 'chicuelina': { const g = smooth(0.25, 0.85, p); arc(1 - g); P.spin = -sd * g * TAU; hold(sd > 0 ? 'L' : 'R', lerp(0.6, 0.3, g), 1.02); hold(sd > 0 ? 'R' : 'L', 0.25, 1.05); if (g > 0.02) { P.Lx = lerp(P.Lx, 0.3, g); P.Lz = lerp(P.Lz, 0.2, g); P.Rx = lerp(P.Rx, -0.3, g); P.Rz = lerp(P.Rz, 0.2, g); } P.fLz = 0.03; P.fRz = -0.03; P.hy *= 1 - g; break; }
      case 'larga': { // de rodillas a porta gayola: el capote espera tendido y pasa por encima de la cabeza
        const o = sd > 0 ? 'L' : 'R', n = sd > 0 ? 'R' : 'L', g = smooth(0.38, 0.72, p), w = smooth(0.72, 1, p); P.drop = 0.47; P.fLx = 0.12; P.fRx = -0.12; P.fLz = P.fRz = -0.42; P.fLy = P.fRy = 0.05; P.fLr = P.fRr = 0; P.hz = 0.05; P.lean = 0.14 - 0.2 * g; P.hy = clamp(sd * (th - 0.3) * 0.5, -0.9, 0.9); P.hp = 0.1; P.sp = sd * (th - 0.6) * 0.3;
        hold(o, 0.66, lerp(1.0, 1.85, g)); P[n + 'x'] = lerp(sd * 0.02, -sd * 0.22, g); P[n + 'z'] = lerp(0.4, 0.2, g); P[n + 'y'] = lerp(1.02, 1.8, g); if (w) { P[o + 'x'] = lerp(P[o + 'x'], sd * 0.4, w); P[o + 'z'] = lerp(P[o + 'z'], 0.12, w); P[o + 'y'] = lerp(P[o + 'y'], 1.6, w); } break; }
      case 'burladero': { P.Lx = 0.27; P.Rx = -0.27; P.Ly = P.Ry = 1.36; P.Lz = P.Rz = 0.37; P.lean = 0.05; P.hy = clamp(st.look || 0, -1, 1); P.hp = 0.08; P.fLx = 0.1; P.fRx = -0.1; P.fRz = -0.06; break; }
      case 'gaonera': { P.lean = -0.04; P.hy = sd * 0.7 * (0.4 + p); P.hp = 0.25; P.Lx = 0.56; P.Ly = 1.02 + (sd > 0 ? 0.25 * p : 0); P.Lz = -0.1; P.Rx = -0.56; P.Ry = 1.02 + (sd < 0 ? 0.25 * p : 0); P.Rz = -0.1; P.sp = -sd * (p - 0.5) * 0.7; P.fLx = 0.06; P.fRx = -0.06; break; }
      case 'revolera': { const g = smooth(0.1, 0.9, p); P.spin = sd * g * TAU; P.Lx = 0.42; P.Ly = 1.05 + 0.4 * Math.sin(g * Math.PI); P.Lz = 0.3; P.Rx = -0.42; P.Ry = 1.05 + 0.4 * Math.sin(g * Math.PI); P.Rz = 0.3; P.hy = 0; break; }
      case 'derechazo': case 'natural': case 'trincherazo': case 'redondo': { arc(); compas(st.act === 'trincherazo' ? 0.3 : 0.17); const h = sd > 0 ? 'L' : 'R', o = sd > 0 ? 'R' : 'L'; let y = low; if (st.act === 'trincherazo') { P.drop = 0.12 + 0.05 * p; y = 0.78; P.lean += 0.12; } hold(h, 0.62, y); if (o === 'R') { P.Rx = -0.24; P.Ry = 0.98; P.Rz = -0.12; } else { P.Lx = 0.25; P.Ly = 1.0; P.Lz = -0.06; } break; }
      case 'pecho': { arc(0.9); compas(0.12); const h = sd > 0 ? 'L' : 'R'; hold(h, lerp(0.62, 0.42, smooth(0.5, 1, p)), lerp(0.95, 1.85, smooth(0.35, 0.95, p))); P.lean = -0.06 * p; P.hp = lerp(0.2, -0.15, p); if (h === 'L') { P.Rx = -0.26; P.Ry = 0.95; P.Rz = -0.1; } else { P.Lx = 0.3; P.Ly = 0.95; P.Lz = -0.05; } break; }
      case 'cambio': { arc(); compas(0.14); const sw = p > 0.5, h = sw ? (sd > 0 ? 'R' : 'L') : (sd > 0 ? 'L' : 'R'); const k = Math.abs(p - 0.5) * 2; hold(h, lerp(0.36, 0.62, k), low + 0.04); break; }
      case 'molinete': { const g = smooth(0.2, 0.9, p); P.spin = -sd * g * TAU; const h = sd > 0 ? 'L' : 'R'; hold(h, 0.55, 0.98); if (g > 0) { const a = lerp(1, 0.3, g), k = smooth(0, 0.3, g); P[h + 'x'] = lerp(P[h + 'x'], (h === 'L' ? 1 : -1) * 0.36, k); P[h + 'z'] = lerp(P[h + 'z'], 0.25 * a, k); } P.drop = 0.03; P.hy *= 1 - g; break; }
      case 'manoletina': { P.lean = -0.03; P.hy = sd * lerp(0.5, 0.9, p); P.hp = 0.2; P.Rx = -0.34; P.Ry = 1.0; P.Rz = -0.2; P.Lx = 0.3; P.Ly = 0.98; P.Lz = -0.22; if (sd > 0) { P.Lx = 0.52; P.Ly = lerp(1.0, 1.5, smooth(0.4, 1, p)); P.Lz = -0.1; } else { P.Rx = -0.52; P.Ry = lerp(1.0, 1.5, smooth(0.4, 1, p)); P.Rz = -0.1; } P.spin = sd * smooth(0.65, 1, p) * 1.2; P.fLx = 0.055; P.fRx = -0.055; break; }
      case 'desplante': { const g = smooth(0, 0.3, p) * smooth(1, 0.85, p); P.drop = 0.43 * g; P.fRz = -0.42 * g; P.fRr = 0; P.fLz = 0.24 * g; P.fRy = 0.05 * g; P.lean = -0.1 * g; P.hp = -0.18 * g; P.Lx = lerp(0.3, 0.62, g); P.Ly = lerp(0.86, 1.18, g); P.Lz = 0.12; P.Rx = lerp(-0.3, -0.6, g); P.Ry = lerp(0.86, 1.1, g); P.Rz = 0.05; break; }
      case 'perfilar': { P.hip = -0.7; P.sp = -0.25; P.hy = 0.9; P.Rx = -0.1; P.Ry = 1.5; P.Rz = 0.26; P.Lx = 0.24; P.Ly = 0.88; P.Lz = 0.36; P.fLz = 0.14; P.fRz = -0.12; P.lean = 0.03; break; }
      case 'volapie': { P.hip = -0.3; P.lean = 0.3; P.Rx = -0.12; P.Ry = 1.38; P.Rz = 0.55; P.Lx = -0.1; P.Ly = 0.72; P.Lz = 0.45; P.drop = 0.05; break; }
      case 'brindis': { P.Rx = -0.34; P.Ry = 1.78 + Math.sin(this.t * 1.4) * 0.02; P.Rz = 0.26; P.hp = -0.22; P.lean = -0.04; break; }
      case 'saludo': { const w = Math.sin(this.t * 2.2) * 0.1; P.Rx = -0.42 + w; P.Ry = 1.72; P.Rz = 0.2; P.Lx = 0.42 + w; P.Ly = st.trofeo ? 1.72 : 0.95; P.Lz = 0.18; P.hp = -0.2; break; }
      case 'banderillas': { const g = smooth(0.4, 0.75, p) * smooth(1, 0.9, p); P.Lx = 0.13; P.Rx = -0.13; P.Ly = P.Ry = lerp(1.55, 1.85, smooth(0, 0.4, p)) - g * 0.5; P.Lz = P.Rz = 0.34 + g * 0.25; P.lean = g * 0.3; P.fLy = P.fRy = g * 0.12; break; }
      case 'caido': { P.drop = 0.79; P.tilt = 1.5; P.Lx = 0.4; P.Ly = 0.66; P.Lz = 0.72; P.Rx = -0.42; P.Ry = 0.64; P.Rz = 0.5; P.sp = 0.25; P.hy = 0.7; P.fLz = 0.25; P.fRz = -0.05; break; }
      case 'susto': { const g = Math.sin(Math.min(1, p * 1.25) * Math.PI) ** 0.7, w = Math.sin(this.t * 17) * 0.05 * g; P.lean = -0.2 * g; P.drop = 0.12 * g; P.Lx = lerp(0.32, 0.62, g); P.Ly = lerp(0.95, 1.3, g) + w; P.Lz = 0.22 * g; P.Rx = -lerp(0.32, 0.56, g); P.Ry = lerp(0.95, 1.22, g) - w; P.Rz = 0.25 * g; P.fLx = 0.13; P.fRx = -0.13; P.fLz = 0.24 * g; P.fRz = -0.22 * g; P.fRy = 0.05 * g; P.hp = 0.18 * g; break; }
      case 'aire': { const w = this.t * 9, k = 0.8; P.Lx = 0.5 + 0.14 * Math.sin(w); P.Ly = 1.55 + 0.2 * Math.cos(w * 0.8); P.Lz = 0.3 + 0.15 * Math.sin(w * 0.7); P.Rx = -0.55 + 0.12 * Math.cos(w); P.Ry = 1.4 + 0.22 * Math.sin(w * 0.9); P.Rz = 0.25 + 0.15 * Math.cos(w * 0.6); P.lean = 0.28; P.side = 0.18 * Math.sin(w * 0.5); P.hp = 0.25; P.fLy = 0.22 + 0.16 * Math.sin(w * k); P.fRy = 0.22 - 0.16 * Math.sin(w * k); P.fLz = 0.18 + 0.22 * Math.sin(w * k); P.fRz = 0.1 - 0.22 * Math.sin(w * k); P.fLx = 0.16; P.fRx = -0.18; break; }
      case 'tendido': { const m = Math.sin(this.t * 1.6) * 0.012; P.Lx = 0.3; P.Ly = 1.78 + m; P.Lz = 0.03; P.Rx = -0.32; P.Ry = 1.66; P.Rz = 0.03; P.hy = 0.85; P.lean = -0.04; P.side = 0.07; P.fLx = 0.2; P.fRx = -0.13; P.fLy = 0.16; P.fLz = 0.02; break; }
      case 'arrastrado': { P.Lx = 0.34; P.Ly = 1.6; P.Lz = 0.1; P.Rx = -0.34; P.Ry = 1.6; P.Rz = 0.1; P.hy = 0.4; P.hp = -0.2; P.lean = -0.1; P.fLx = 0.11; P.fRx = -0.12; break; }
      case 'cargado': { P.Lx = 0.13; P.Ly = 1.12; P.Lz = 0.24; P.Rx = -0.13; P.Ry = 1.08; P.Rz = 0.25; P.hp = -0.2; P.hy = 0.35; P.lean = 0.16; P.fLz = 0.24; P.fRz = 0.16; P.fLy = 0.12; P.fRy = 0.08; P.fLx = 0.08; P.fRx = -0.08; break; }
      case 'levantar': { const g = smooth(0, 0.35, p) * smooth(1, 0.6, p), u = smooth(0.1, 0.55, p); P.fLz = 0.34 * g; P.fRz = -0.4 * g; P.fLy = 0.12 * g * (1 - u); P.fRy = 0.06 * g; P.fRr = 0; P.Lx = lerp(0.3, 0.2, g); P.Ly = lerp(lerp(1.5, 0.92, u), 0.86, smooth(0.6, 1, p)); P.Lz = lerp(0.3, 0.06, u); P.Rx = -0.42; P.Ry = lerp(1.45, 0.98, u); P.Rz = 0.18; P.lean = 0.3 * smooth(1, 0.5, p); P.hp = 0.25 * (1 - p); break; }
      case 'arrastra': { const g = clamp(p), w = Math.sin(this.t * 7) * 0.02; P.lean = 1.0 * g; P.drop = 0.2 * g; P.hz = -0.16 * g; P.hp = -0.45 * g; P.Lx = 0.2; P.Rx = -0.2; P.Ly = P.Ry = lerp(0.9, 0.34, g) + w; P.Lz = P.Rz = 0.44; P.fLz = 0.16; P.fRz = -0.24; P.fLx = 0.16; P.fRx = -0.16; break; }
      case 'ayuda': { P.lean = 0.24; P.Lx = 0.16; P.Rx = -0.16; P.Ly = 1.05; P.Ry = 1.18; P.Lz = P.Rz = 0.36; P.fLz = 0.12; P.fRz = -0.14; P.hp = 0.1; break; }
      case 'lleva': { const g = clamp(1 - (st.sube ?? 1)); P.lean = 0.02 + 0.75 * g; P.hz = -0.1 * g; P.drop = 0.22 * g; P.hy = sd * 0.75; P.hp = 0.3; P.Lx = 0.2; P.Rx = -0.2; P.Ly = P.Ry = lerp(0.9, 0.3, g); P.Lz = P.Rz = 0.5; P.fLz = 0.1 + 0.08 * g; P.fRz = -0.1 - 0.1 * g; break; }
      case 'montado': { P.fLx = 0.29; P.fRx = -0.29; P.fLy = P.fRy = 0.28; P.fLz = P.fRz = 0.16; P.Rx = -0.42; P.Ry = 1.18; P.Rz = 0.18; P.Lx = 0.16; P.Ly = 1.08; P.Lz = 0.34; P.lean = 0.12 + (st.p || 0) * 0.16; P.side = 0.12 + (st.p || 0) * 0.1; break; }
      case 'hombros': { P.fLx = 0.15; P.fRx = -0.15; P.fLy = P.fRy = 0.34; P.fLz = P.fRz = 0.3; const w = Math.sin(this.t * 2.2) * 0.08; P.Rx = -0.46 + w; P.Ry = 1.74; P.Rz = 0.18; P.Lx = 0.46 + w; P.Ly = 1.7; P.Lz = 0.18; P.hp = -0.12; P.lean = -0.03; break; }
      case 'posado': { P.fLx = 0.07; P.fLz = 0.1; P.fRz = -0.04; P.fLr = 0.35; if (this.tool === 'capote') { P.Lx = 0.24; P.Ly = 1.0; P.Lz = 0.3; P.Rx = -0.28; P.Ry = 0.96; P.Rz = 0.27; } else { P.Lx = 0.21; P.Ly = 1.0; P.Lz = 0.05; P.Rx = -0.27; P.Ry = 0.88; P.Rz = 0.05; } P.hip = -0.12; P.hp = -0.05; P.lean = -0.02; P.hy = Math.sin(this.t * 0.4) * 0.12; break; }
      default: { // desplazamiento libre con el engaño recogido
        const m = Math.sin(this.ph * TAU), run = smooth(2.2, 4.2, this.v), w = smooth(0.1, 0.8, this.v); P.lean = run * 0.16 + w * 0.02; if (this.tool === 'capote') { P.Lx = 0.27; P.Rx = -0.27; P.Ly = P.Ry = 1.0; P.Lz = P.Rz = 0.3; } else if (this.tool === 'muleta') { P.Rx = -0.3; P.Ry = 0.92; P.Rz = 0.14 + m * 0.04 * w; P.Lx = 0.3; P.Ly = 0.87 + run * 0.18; P.Lz = 0.04 - m * lerp(0.14, 0.28, run) * w; } else { P.Rz = 0.04 + m * lerp(0.14, 0.28, run) * w; P.Lz = 0.04 - m * lerp(0.14, 0.28, run) * w; P.Ly = P.Ry = 0.87 + run * 0.18; } P.hp = 0.04;
      }
    }
    return P;
  }
  // Cuerpo derribado: gira alrededor de la cadera, que está a la altura «alto»
  tumba(st, sc) { const g = this.group; g.quaternion.multiply(_q.setFromAxisAngle(EX, st.vuelco || 0)); if (st.rueda) g.quaternion.multiply(_q.setFromAxisAngle(UP, st.rueda)); _v.set(0, 0.99 * sc, 0).applyQuaternion(g.quaternion); g.position.set(st.x - _v.x, st.alto * (st.vuelco ? 1 : sc) - _v.y, st.z - _v.z); }
  // Rostro vivo: parpadeo, mirada al toro y tensión según lo que ocurre; las manos cierran sobre los trastos
  gesto(st, dt) {
    const g = this.g, T = { parpado: 0, entorna: 0.12, ceno: 0.12, alza: 0, abre: 0, aprieta: 0.12, sonrie: 0, esfuerzo: 0, punoL: 0.22, punoR: 0.22 };
    if (st) {
      const a = st.act, p = st.p || 0, q = this.tool;
      if (q === 'capote') T.punoL = T.punoR = 1; else if (q === 'muleta') { T.punoR = 1; T.punoL = this.inL || a === 'manoletina' ? 1 : 0.3; } else if (q === 'estoque') T.punoR = 1;
      if (a === 'banderillas' || a === 'montado') T.punoL = T.punoR = 0.9; if (a === 'brindis') T.punoR = 0.75; if (a === 'saludo' || a === 'hombros') T.punoL = st.trofeo ? 0.8 : 0.1, T.punoR = 0.1;
      if (a === 'saludo' || a === 'hombros') { T.sonrie = 0.85; T.alza = 0.35; T.ceno = 0; T.aprieta = 0; T.abre = 0.12; }
      else if (a === 'brindis') { T.alza = 0.3; T.ceno = 0; T.aprieta = 0.2; }
      else if (a === 'posado') { T.ceno = 0.2; T.sonrie = 0.12; }
      else if (['caido', 'tendido', 'arrastrado', 'cargado', 'levantar'].includes(a)) { T.esfuerzo = 1; T.entorna = 0.9; T.ceno = 0.8; }
      else if (a === 'susto') { T.alza = 0.9 * (1 - p * 0.6); T.abre = 0.75 * (1 - p * 0.7); T.entorna = 0; T.ceno = 0.15; T.aprieta = 0; }
      else if (a === 'aire') { T.abre = 0.95; T.esfuerzo = 0.7; T.alza = 0.6; T.entorna = 0.3; T.punoL = T.punoR = 0.35; }
      else if (a === 'arrastra' || a === 'lleva' || a === 'ayuda') { T.esfuerzo = 0.55; T.ceno = 0.6; T.punoL = T.punoR = 0.7; }
      else if (a === 'desplante') { T.ceno = 0.7; T.esfuerzo = 0.45; T.alza = 0.2; }
      else if (a === 'volapie' || a === 'banderillas') { T.esfuerzo = smooth(0.2, 0.7, p) * 0.9; T.ceno = 0.8; T.abre = 0.25 * p; }
      else if (a) { const k = Math.sin(clamp(p) * Math.PI); T.ceno = 0.4 + 0.45 * k; T.aprieta = 0.35 + 0.5 * k; T.entorna = 0.25 + 0.25 * k; if (a === 'pecho') T.esfuerzo = 0.5 * p; }
      else if (this.v > 3) { T.abre = 0.35; T.ceno = 0.35; }
      if (st.cansado) T.abre = Math.max(T.abre, st.cansado * 0.3);
    }
    for (const k in g) if (k !== 'parpado') g[k] = dt ? damp(g[k], T[k], k[0] === 'p' ? 9 : 6, dt) : T[k];
    this.pTmp -= dt; if (this.pTmp < -0.16) this.pTmp = 1.6 + ((this.t * 7.31) % 1) * 3.4; g.parpado = this.pTmp < 0 ? Math.sin((-this.pTmp / 0.16) * Math.PI) : 0;
    for (const [inf, names] of this.mm) for (let i = 0; i < names.length; i++) inf[i] = g[names[i]] ?? this.fijo[names[i]] ?? 0;
    // mirada: hacia el toro si está al alcance de los ojos, con pequeños movimientos sacádicos
    const s = this.sac; s[2] -= dt; if (s[2] < 0) { s[2] = 0.5 + ((this.t * 3.77) % 1) * 1.6; s[0] = (((this.t * 11.3) % 1) - 0.5) * 0.1; s[1] = (((this.t * 5.9) % 1) - 0.5) * 0.05; }
    let ty = 0, tx = 0.03; if (st && this.mira) { const e = this.rig.b.head; _v.copy(this.mira); this.group.worldToLocal(_v).sub(e.mp).applyQuaternion(_q.copy(e.mq).invert()); _v.y -= 0.04; ty = clamp(Math.atan2(_v.x, _v.z), -0.55, 0.55); tx = clamp(-Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.3, 0.38); if (_v.z < -0.5) ty *= 0.3; }
    this.mir[0] = dt ? damp(this.mir[0], ty, 16, dt) : ty; this.mir[1] = dt ? damp(this.mir[1], tx, 16, dt) : tx; for (const e of this.eyes) e.rotation.set(this.mir[1] + s[1], this.mir[0] + s[0], 0, 'YXZ'); if (this.mir[1] > 0.12) for (const [inf, names] of this.mm) { const i = names.indexOf('parpado'); if (i >= 0) inf[i] = Math.max(inf[i], (this.mir[1] - 0.12) * 1.3); }
  }
  // st: {x,z,h,v,act,p,side,theta,handY,look,rad,vaul}
  update(st, dt, bodies = [], wind = 0.4) {
    this.t += dt; const r = this.rig, b = r.b, p = this.p, sc = this.group.scale.x; this.v = damp(this.v, st.v || 0, 10, dt); const nuevo = this.yaw === null; if (nuevo || (st.alto !== undefined && st.vuelco)) this.yaw = st.h; if (nuevo && this.capote) this.capote.first = this.muleta.first = true; const dy = wrapPi(st.h - this.yaw); const k = 1 - Math.exp(-9 * dt); this.yaw += dy * k; const yr = Math.abs(dy * 9); this.yr = damp(this.yr || 0, yr, 8, dt);
    const T = this.target(st), rate = ['volapie', 'banderillas', 'caido', 'susto', 'aire', 'levantar'].includes(st.act) ? 11 : st.act && st.p > 0 ? 15 : 7; for (const q of KEYS) p[q] = q === 'spin' ? (Math.abs(T.spin) > 0.01 ? T.spin : 0) : nuevo ? T[q] : damp(p[q], T[q], rate, dt);
    const loco = Math.max(smooth(0.08, 0.7, this.v), smooth(0.7, 2, this.yr) * 0.6) * (st.act === 'montado' || st.vuelco ? 0 : 1), run = smooth(2.2, 4.2, this.v), f = loco < 0.02 ? 0 : lerp(0.85 + this.v * 0.28, 1.35 + this.v * 0.12, run); this.ph = (this.ph + f * dt) % 1; const duty = lerp(0.6, 0.36, run), S = f ? Math.min(this.v / f * duty, 0.85) : 0, dir = st.back ? -1 : 1;
    this.group.position.set(st.x, st.y || 0, st.z); this.group.rotation.set(0, this.yaw + p.spin, 0); if (st.vuelco || (st.alto !== undefined && st.alto < 0.985)) this.tumba(st, sc); const m = this.ph * TAU;
    const br = Math.sin(this.t * 1.7) * 0.005; r.rootOff.set(p.hx, -p.drop - 0.012 - S * S * 0.09 + Math.abs(Math.sin(m)) * 0.035 * run + Math.cos(m * 2) * 0.012 * loco * (1 - run), p.hz);
    r.fk(b.hips, p.tilt + p.lean * 0.25, p.hip + Math.sin(m) * 0.1 * loco * (1 - run * 0.4), Math.cos(m) * 0.03 * loco); r.fk(b.spine, p.lean * 0.5 + br, p.sp * 0.5 - Math.sin(m) * 0.09 * loco, p.side * 0.5); r.fk(b.chest, p.lean * 0.4 - br - 0.05, p.sp * 0.5 - Math.sin(m) * 0.07 * loco, p.side * 0.5);
    const hy = clamp(p.hy - p.hip * 0.9 - p.sp * 0.9, -1.15, 1.15); r.fk(b.neck, p.hp * 0.4 + p.lean * -0.3, hy * 0.42, 0); r.fk(b.head, p.hp * 0.6 - p.lean * 0.3 + 0.03, hy * 0.58, 0);
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, A = b['leg' + s], B = b['calf' + s], F = b['foot' + s], u = (this.ph + (s === 'L' ? 0 : 0.5)) % 1; let z, y = 0, sw = 0; if (u < duty) z = S * (0.5 - u / duty); else { sw = (u - duty) / (1 - duty); z = S * (sw * sw * (3 - 2 * sw) - 0.5); y = Math.sin(sw * Math.PI) * lerp(0.07, 0.24, run) * loco; }
      const bx = lerp(p['f' + s + 'x'], sg * 0.075, loco), bz = lerp(p['f' + s + 'z'], z * dir, loco); _a.set(bx, F.rest.y + y + p['f' + s + 'y'], bz - 0.02); if (p.tilt > 0.1) { _a.y += p.tilt * 0.08; _a.z -= p.tilt * (s === 'L' ? 0.56 : 0.46); _a.y = lerp(_a.y, 0.13, clamp(p.tilt)); }
      _c.set(sg * (0.12 + clamp(p.tilt) * 0.9), -clamp(p.tilt) * 0.12, 1 - clamp(p.tilt)); r.ik(A, B, F.rest, _a, FWD, _c); const pit = sw ? Math.sin(sw * Math.PI) * lerp(0.35, 0.95, run) * loco : 0; _e.set(pit + (p['f' + s + 'y'] > 0.02 && p.drop > 0.2 ? 0.9 : 0), p['f' + s + 'r'] * (1 - loco) + p.hip * 0.2, 0, 'YXZ'); F.mq.setFromEuler(_e); if (p.tilt > 0.5) F.mq.copy(B.mq); F.q.copy(B.mq).invert().multiply(F.mq); r.up(F);
      // brazo
      { const e = clamp((p[s + 'y'] - 1.15) / 0.6, -0.15, 1), f = clamp((p[s + 'z'] - 0.2) / 0.5, -0.3, 1); r.fk(b['clav' + s], 0, -sg * f * 0.22, sg * (e * 0.34 - 0.04)); } const U = b['arm' + s], Fo = b['fore' + s], H = b['hand' + s]; _a.set(p[s + 'x'], p[s + 'y'] - p.drop * 0.7, p[s + 'z']); if (bodies.length && !st.vuelco) { this.group.updateMatrixWorld(); this.group.localToWorld(_a); fuera(_a, bodies, 0.075); this.group.worldToLocal(_a); } _c.set(sg * 0.55, -0.25, -0.85); r.ik(U, Fo, H.rest, _a, BK, _c); _d.copy(_a).sub(Fo.mp).normalize().lerp(DOWN, 0.35); r.aim(H, _v.subVectors(GRIP[s], H.rest), FWD, _d, FWD);
      { // el antebrazo acompaña el giro de la mano (pronación), así no se retuerce la muñeca
        _ax.subVectors(H.rest, Fo.rest).normalize(); _q.copy(Fo.mq).invert().multiply(H.mq); let g = wrapPi(2 * Math.atan2(_q.x * _ax.x + _q.y * _ax.y + _q.z * _ax.z, _q.w)); const lim = clamp(g, -1.9, 1.9); if (lim !== g) { H.mq.copy(Fo.mq).multiply(_q.premultiply(_q3.setFromAxisAngle(_ax, lim - g))); g = lim; } Fo.mq.multiply(_q3.setFromAxisAngle(_ax, g * 0.72)); Fo.q.copy(U.mq).invert().multiply(Fo.mq); H.q.copy(Fo.mq).invert().multiply(H.mq); }
    }
    r.commit(); this.gesto(st, dt); this.group.updateMatrixWorld(true);
    for (const s of ['L', 'R']) { r.modelPoint(b['hand' + s], GRIP[s], this['g' + s]); this.group.localToWorld(this['g' + s]); }
    if (st.lejos) { this.acu = (this.acu || 0) + dt; if (this.acu < (Cloth.ahorro ? 1 / 20 : 1 / 30)) return; dt = this.acu; this.acu = 0; } if (this.capote) this.capote.lejos = !!st.lejos; this.cloth(st, dt, bodies, wind);
  }
  cloth(st, dt, bodies, wind) {
    if (this.tool === 'none') { return; } if (st.suelta) { const c = this.tool === 'capote' ? this.capote : this.tool === 'muleta' ? this.muleta : null; if (c) { c.suelta(dt, bodies, wind, this.t); if (c === this.muleta) { c.borde(this.A, this.B); this.pose(this.stick, _v2.lerpVectors(this.A, this.B, 0.5), _d.subVectors(this.B, this.A)); } } const w = this.sword; if (w.visible) { this.caeE = (this.caeE || 0) + dt; w.position.y = Math.max(0.02, w.position.y - this.caeE * 9 * dt); if (w.position.y <= 0.03) { _d.set(0, 1, 0).applyQuaternion(w.quaternion).setY(0.01).normalize(); this.pose(w, w.position, _d); } } this.suelto = true; return; } if (this.suelto) { this.suelto = false; this.caeE = 0; if (this.capote) this.capote.first = this.muleta.first = true; } const y = this.yaw + this.p.spin, bd = this.cuerpo(); for (const b of bodies) bd.push(b);
    { // al llevar la tela a la espalda (gaonera, manoletina) o devolverla al frente, se recoloca a ese lado: nunca cruza el cuerpo
      const t = this.p.Lz + this.p.Rz < -0.06 && this.tool !== 'estoque'; if (t !== !!this.tras) { this.tras = t; const c = this.tool === 'capote' ? this.capote : this.muleta; c.first = true; } }
    if (this.tool === 'capote') { this.capote.update(dt, this.gR, this.gL, bd, wind, this.t); this.sword.visible = false; return; }
    if (this.tool === 'estoque') { this.sword.matar(true); this.pose(this.sword, this.gR, _v.set(Math.sin(y) , -0.12, Math.cos(y))); return; }
    const act = st.act, sd = st.side || 1, th = st.theta ?? 0.6, th2 = act === 'molinete' ? lerp(1.2, 2.5, smooth(0.1, 0.45, st.p || 0)) : th; const inL = act ? (act === 'cambio' ? (st.p > 0.5 ? sd < 0 : sd > 0) : act === 'perfilar' || act === 'volapie' || act === 'desplante' || (['derechazo', 'natural', 'trincherazo', 'redondo', 'pecho', 'molinete', 'manoletina'].includes(act) && sd > 0)) : false;
    if (this.inL !== undefined && this.inL !== inL) this.muleta.first = false; this.inL = inL; const g = inL ? this.gL : this.gR;
    if (act === 'manoletina') { this.A.copy(this.gR); this.B.copy(this.gL); const L = this.A.distanceTo(this.B); if (L > 0.75) this.B.lerpVectors(this.A, this.B, 0.75 / L); }
    else { // el palillo prolonga la mano hacia fuera, perpendicular al viaje del toro
      const a = y + (act ? sd * th2 : (inL ? 0.9 : -0.9)); let dy = act ? -0.06 : -0.55; if (act === 'pecho') dy = -0.1 + 0.15 * st.p; if (act === 'perfilar' || act === 'volapie') dy = -0.25; _d.set(Math.sin(a), dy, Math.cos(a)).normalize(); this.dirS = this.dirS || _d.clone(); this.dirS.lerp(_d, 1 - Math.exp(-14 * dt)).normalize(); this.A.copy(g).addScaledVector(this.dirS, -0.05); this.B.copy(g).addScaledVector(this.dirS, 0.55);
    }
    if (bodies.length) { fuera(this.A, bodies, 0.03); fuera(this.B, bodies, 0.03); }
    { const s = act === 'manoletina' ? 1 : act ? sd : inL ? 1 : -1; if (this.cara && this.cara !== s && !this.muleta.first) this.muleta.voltea(); this.cara = s; s > 0 ? this.muleta.update(dt, this.A, this.B, bd, wind, this.t) : this.muleta.update(dt, this.B, this.A, bd, wind, this.t); } this.pose(this.stick, _v2.lerpVectors(this.A, this.B, 0.5), _d.subVectors(this.B, this.A)); this.stick.scale.set(1, this.A.distanceTo(this.B) / LP, 1); this.sword.matar(act === 'perfilar' || act === 'volapie');
    if (act === 'perfilar' || act === 'volapie') _d.set(Math.sin(y), -0.22 - (act === 'volapie' ? 0.25 : 0), Math.cos(y)); else if (!inL && act !== 'manoletina') _d.copy(this.B).sub(this.A); else _d.set(Math.sin(y + 2.4) * 0.5, -0.8, Math.cos(y + 2.4) * 0.5); this.sword.visible = !st.noSword; this.pose(this.sword, this.gR, _d);
  }
  // Volumen real del cuerpo para que la tela lo rodee: grosores medidos sobre el traje (percentil 95) más un dedo de aire
  cuerpo() {
    const r = this.rig, b = r.b, S = this.group.scale.x, k = 1 + 0.12 * (this.fijo.fuerte || 0); if (!this.caps) { this.caps = CAPS.map(() => ({ a: v(0, 0, 0), b: v(0, 0, 0), r: 0, r2: 0 })); this.bd = []; this.bd.centro = v(0, 0, 0); }
    CAPS.forEach(([h, a, h2, c, r1, r2], i) => { const q = this.caps[i]; this.group.localToWorld(r.modelPoint(b[h], a, q.a)); this.group.localToWorld(r.modelPoint(b[h2], c, q.b)); q.r = (r1 * k + 0.014) * S; q.r2 = (r2 * k + 0.014) * S; });
    const K = this.caps, [p, m] = this.entre = this.entre || [{ a: v(0, 0, 0), b: v(0, 0, 0), r: 0, r2: 0 }, { a: v(0, 0, 0), b: v(0, 0, 0), r: 0, r2: 0 }]; { const y = this.yaw + this.p.spin, s = this.tras ? -1 : 1; this.lado = (this.lado || v(0, 0, 0)).set(Math.sin(y) * s, 0, Math.cos(y) * s); } // pelvis y hueco entre los muslos: la tela no se cuela entre las piernas
    p.a.lerpVectors(K[0].a, K[0].b, 0.14); p.b.lerpVectors(K[6].a, K[6].b, 0.14); p.r = p.r2 = 0.13 * S; m.a.addVectors(p.a, p.b).multiplyScalar(0.5); m.b.addVectors(K[0].b, K[6].b).multiplyScalar(0.5); m.r = 0.125 * S; m.r2 = 0.05 * S;
    this.bd.length = 0; for (const q of K) { q.f = this.lado; this.bd.push(q); } p.f = m.f = this.lado; this.bd.push(p, m); this.bd.centro.copy(this.group.position); this.bd.giro = this.yaw + this.p.spin; return this.bd;
  }
  pose(o, pos, dir) { o.position.copy(pos); o.quaternion.setFromUnitVectors(UP, _v3.copy(dir).normalize()); }
  show(x) { this.group.visible = x; if (this.capote) { this.capote.group.visible = x && this.tool === 'capote'; this.muleta.group.visible = x && this.tool === 'muleta'; } this.stick.visible = x && this.tool === 'muleta'; this.sword.visible = x && (this.tool === 'muleta' || this.tool === 'estoque'); }
}
// Saca un punto del volumen del toro por el camino más corto en horizontal
function fuera(p, bodies, m) { for (let v = 0; v < 2; v++) for (const b of bodies) { _f.subVectors(b.b, b.a); const s = clamp(_f2.subVectors(p, b.a).dot(_f) / (_f.lengthSq() || 1)), r = b.r + ((b.r2 ?? b.r) - b.r) * s + m; _f.multiplyScalar(s).add(b.a); _f2.subVectors(p, _f); const h = Math.abs(_f2.y); if (h >= r) continue; const R = Math.sqrt(r * r - h * h), d = Math.hypot(_f2.x, _f2.z); if (d < R) { const k = d > 1e-4 ? R / d : 0; if (k) { p.x = _f.x + _f2.x * k; p.z = _f.z + _f2.z * k; } } } return p; }
const _f = v(0, 0, 0), _f2 = v(0, 0, 0), _q = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _ax = v(0, 0, 0), _a = v(0, 0, 0), _c = v(0, 0, 0), _d = v(0, 0, 0), _v = v(0, 0, 0), _v2 = v(0, 0, 0), _v3 = v(0, 0, 0), _e = new THREE.Euler(), UP = v(0, 1, 0), EX = v(1, 0, 0), BK = v(0, 0, -1);
// [hueso, punto, hueso, punto, radio, radio] en postura de reposo
const CAPS = [1, -1].flatMap((s) => { const l = s > 0 ? 'L' : 'R', J = (n) => MAN.find((x) => x[0] === n + l)[2], le = J('leg'), ca = J('calf'), fo = J('foot'), ar = J('arm'), fa = J('fore'), ma = J('hand');
  return [['leg' + l, v(le[0], le[1] - 0.03, le[2]), 'calf' + l, v(...ca), 0.112, 0.08], ['calf' + l, v(...ca), 'foot' + l, v(fo[0], fo[1] + 0.02, fo[2]), 0.085, 0.052], ['foot' + l, v(...fo), 'foot' + l, v(fo[0], 0.045, fo[2] + 0.15), 0.05, 0.04], ['hips', v(s * 0.045, 0.99, 0), 'chest', v(s * 0.06, 1.38, 0), 0.125, 0.13], ['arm' + l, v(...ar), 'fore' + l, v(...fa), 0.085, 0.06], ['fore' + l, v(...fa), 'fore' + l, v(...ma.map((x, i) => fa[i] + (x - fa[i]) * 0.72)), 0.055, 0.044]]; });
