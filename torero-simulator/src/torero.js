import * as THREE from 'three';
import { Rig, damp, lerp, clamp, smooth, wrapPi } from './rig.js';
import { MAN } from './skeletons.js';
import { newSuit, skinMaterial, hairMaterial, monteraMaterial, eyeTexture } from './materials.js';
import { embroidery } from './textures.js';
import { Cloth } from './cloth.js';
const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z), TAU = Math.PI * 2;
const DOWN = v(0, -1, 0), FWD = v(0, 0, 1), GRIP = { L: v(0.548, 0.878, 0.008), R: v(-0.548, 0.878, 0.008) };
export const SKINS = ['#c99a7a', '#b98062', '#a06a4c', '#845238', '#5e3a28'];
export const HAIRS = { negro: '#0f0a08', castaño: '#2e1b10', claro: '#5a3a20', canoso: '#6d6a66' };
const base = () => ({ drop: 0, hx: 0, hz: 0, lean: 0, side: 0, hip: 0, sp: 0, hy: 0, hp: 0, spin: 0, fLx: 0.1, fLz: 0.02, fLy: 0, fLr: 0.12, fRx: -0.1, fRz: -0.02, fRy: 0, fRr: -0.12, Lx: 0.3, Ly: 0.86, Lz: 0.06, Rx: -0.3, Ry: 0.86, Rz: 0.06, tilt: 0 });
const KEYS = Object.keys(base());

export class ToreroModel {
  constructor(models, scene, { cloths = true, montera = 'montera' } = {}) {
    const r = this.rig = new Rig(MAN); this.group = r.group; this.suit = newSuit(); this.skin = skinMaterial(); this.hairM = hairMaterial();
    r.mesh(models.body, this.suit.body); r.mesh(models.jacket, this.suit.jacket); r.mesh(models.head, this.skin); r.mesh(models.hands, this.skin); r.mesh(models.hair, this.hairM); this.montera = r.mesh(models[montera], monteraMaterial()); if (montera === 'castoreno') this.montera.material.color.set('#8c7a5c');
    const em = new THREE.MeshStandardMaterial({ map: eyeTexture(), roughness: 0.08 }); this.eyes = [1, -1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0132, 20, 14), em); e.position.set(s * 0.031, 1.6262, 0.0802); e.rotation.y = -Math.PI / 2; const g = new THREE.Group(); g.add(e); return r.attach('head', e); });
    this.sword = new THREE.Group(); const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.82, 0.004), new THREE.MeshStandardMaterial({ color: '#dfe4ea', metalness: 1, roughness: 0.16 })); blade.position.y = 0.45; const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), new THREE.MeshStandardMaterial({ color: '#8a1420', roughness: 0.7 })); const gd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14), blade.material); gd.rotation.x = Math.PI / 2; gd.position.y = 0.045; this.sword.add(blade, hilt, gd); this.sword.traverse((o) => { o.castShadow = true; }); this.sword.visible = false;
    this.stick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 8), new THREE.MeshStandardMaterial({ color: '#5b3a20', roughness: 0.6 })); this.stick.castShadow = true; this.stick.visible = false;
    if (scene) scene.add(this.group, this.sword, this.stick); if (cloths && scene) { this.capote = new Cloth('capote', scene); this.muleta = new Cloth('muleta', scene); this.capote.group.visible = this.muleta.group.visible = false; }
    this.p = base(); this.ph = 0; this.v = 0; this.t = 0; this.yaw = null; this.tool = 'none'; this.gL = v(0, 0, 0); this.gR = v(0, 0, 0); this.A = v(0, 0, 0); this.B = v(0, 0, 0); this.up = 1;
  }
  dress(o) {
    const u = this.suit.u; u.mainC.value.set(o.traje); u.gold.value.set(o.bordado); u.sock.value.set(o.medias || '#d9718f'); u.sash.value.set(o.faja || '#101010'); u.emb.value = embroidery(o.estilo || 'clasico'); u.emg.value = u.emb.value.userData.grad; u.dens.value = o.estilo === 'minimal' ? 0.85 : 1;
    this.skin.color.set(SKINS[o.piel ?? 1]); const hc = HAIRS[o.pelo] || HAIRS.negro; this.hairM.color.set(hc); this.skin.userData.u.hairC.value.set(hc); this.skin.userData.u.beard.value = o.barba ?? 0.35;
    const c = { delgado: [-0.007, 1.0], atletico: [0, 1.0], fuerte: [0.011, 1.0] }[o.constitucion || 'atletico']; u.fat.value = c[0]; this.skin.userData.u.fat.value = c[0]; this.group.scale.setScalar(clamp(o.altura || 1.76, 1.6, 1.95) / 1.76); this.monteraOn = o.montera !== false; this.montera.visible = this.monteraOn;
    this.capote?.colors(o.capote || '#c2185b', o.capoteVuelta || '#e2b01c'); this.muleta?.colors(o.muleta || '#b01018', '#' + new THREE.Color(o.muleta || '#b01018').lerp(new THREE.Color('#5a0a12'), 0.45).getHexString());
  }
  setTool(t) { if (t === this.tool) return; this.tool = t; if (this.capote) { this.capote.group.visible = t === 'capote'; this.muleta.group.visible = t === 'muleta'; this.capote.first = this.muleta.first = true; } this.stick.visible = t === 'muleta'; this.sword.visible = t === 'muleta' || t === 'estoque'; }
  target(st) {
    const P = base(), sd = st.side || 1, th = st.theta ?? 0.6, p = st.p || 0, S = Math.sin(th) * sd, C = Math.cos(th), low = st.handY ?? 0.92; let hands = null; P.hy = clamp(st.look || 0, -1.2, 1.2);
    const hold = (hand, rad, y) => { const X = S * rad, Z = C * rad; if (hand === 'L') { P.Lx = X; P.Ly = y; P.Lz = Z; } else { P.Rx = X; P.Ry = y; P.Rz = Z; } };
    const arc = (k = 1) => { const a = sd * (th - 0.6); P.hip = a * 0.3 * k + sd * 0.12; P.sp = a * 0.42 * k; P.side = -sd * 0.05; P.lean = 0.05 + 0.05 * Math.sin(clamp(p) * Math.PI); P.hx = S * 0.05; P.hz = 0.02 + C * 0.05; P.hy = clamp(sd * (th - 0.1) * 0.55, -1, 1); P.hp = 0.22; };
    const compas = (o = 0.17) => { P.fLx = 0.09; P.fRx = -0.09; if (sd > 0) { P.fLz = o; P.fRz = -o * 0.7; } else { P.fRz = o; P.fLz = -o * 0.7; } P.fLr = 0.3; P.fRr = -0.3; };
    switch (st.act) {
      case 'veronica': case 'recibo': case 'media': case 'quite': { arc(); compas(st.act === 'recibo' ? 0.28 : 0.17); const inn = sd > 0 ? 'R' : 'L', out = sd > 0 ? 'L' : 'R'; let y = low; if (st.act === 'recibo') { P.drop = 0.1; y += 0.02; } hold(out, 0.72, y + 0.04); { hold(inn, 0.16, y + 0.06); if (inn === 'R') { P.Rx -= 0.05 * C; P.Rz += 0.17; } else { P.Lx += 0.05 * C; P.Lz += 0.17; } } if (st.act === 'media') { const g = smooth(0.45, 0.95, p); P.Lx = lerp(P.Lx, sd * 0.2, g); P.Lz = lerp(P.Lz, -0.05, g); P.Rx = lerp(P.Rx, sd * 0.12, g); P.Rz = lerp(P.Rz, 0.17, g); P.Ly = lerp(P.Ly, 0.98, g); P.Ry = lerp(P.Ry, 1.0, g); } break; }
      case 'chicuelina': { const g = smooth(0.25, 0.85, p); arc(1 - g); P.spin = -sd * g * TAU; hold(sd > 0 ? 'L' : 'R', lerp(0.6, 0.3, g), 1.02); hold(sd > 0 ? 'R' : 'L', 0.25, 1.05); if (g > 0.02) { P.Lx = lerp(P.Lx, 0.3, g); P.Lz = lerp(P.Lz, 0.2, g); P.Rx = lerp(P.Rx, -0.3, g); P.Rz = lerp(P.Rz, 0.2, g); } P.fLz = 0.03; P.fRz = -0.03; P.hy *= 1 - g; break; }
      case 'gaonera': { P.lean = -0.04; P.hy = sd * 0.7 * (0.4 + p); P.hp = 0.25; P.Lx = 0.56; P.Ly = 1.02 + (sd > 0 ? 0.25 * p : 0); P.Lz = -0.1; P.Rx = -0.56; P.Ry = 1.02 + (sd < 0 ? 0.25 * p : 0); P.Rz = -0.1; P.sp = -sd * (p - 0.5) * 0.7; P.fLx = 0.06; P.fRx = -0.06; break; }
      case 'revolera': { const g = smooth(0.1, 0.9, p); P.spin = sd * g * TAU; P.Lx = 0.42; P.Ly = 1.05 + 0.4 * Math.sin(g * Math.PI); P.Lz = 0.3; P.Rx = -0.42; P.Ry = 1.05 + 0.4 * Math.sin(g * Math.PI); P.Rz = 0.3; P.hy = 0; break; }
      case 'derechazo': case 'natural': case 'trincherazo': case 'redondo': { arc(); compas(st.act === 'trincherazo' ? 0.3 : 0.17); const h = sd > 0 ? 'L' : 'R', o = sd > 0 ? 'R' : 'L'; let y = low; if (st.act === 'trincherazo') { P.drop = 0.12 + 0.05 * p; y = 0.78; P.lean += 0.12; } hold(h, 0.62, y); if (o === 'R') { P.Rx = -0.24; P.Ry = 0.98; P.Rz = -0.12; } else { P.Lx = 0.25; P.Ly = 1.0; P.Lz = -0.06; } break; }
      case 'pecho': { arc(0.9); compas(0.12); const h = sd > 0 ? 'L' : 'R'; hold(h, lerp(0.62, 0.42, smooth(0.5, 1, p)), lerp(0.95, 1.85, smooth(0.35, 0.95, p))); P.lean = -0.06 * p; P.hp = lerp(0.2, -0.15, p); if (h === 'L') { P.Rx = -0.26; P.Ry = 0.95; P.Rz = -0.1; } else { P.Lx = 0.3; P.Ly = 0.95; P.Lz = -0.05; } break; }
      case 'cambio': { arc(); compas(0.14); const sw = p > 0.5, h = sw ? (sd > 0 ? 'R' : 'L') : (sd > 0 ? 'L' : 'R'); const k = Math.abs(p - 0.5) * 2; hold(h, lerp(0.36, 0.62, k), low + 0.04); break; }
      case 'molinete': { const g = smooth(0.2, 0.9, p); P.spin = -sd * g * TAU; const h = sd > 0 ? 'L' : 'R'; hold(h, 0.55, 0.98); if (g > 0) { const a = lerp(1, 0.3, g); P[h + 'x'] = (h === 'L' ? 1 : -1) * 0.5; P[h + 'z'] = 0.25 * a; } P.drop = 0.03; P.hy *= 1 - g; break; }
      case 'manoletina': { P.lean = -0.03; P.hy = sd * lerp(0.5, 0.9, p); P.hp = 0.2; P.Rx = -0.34; P.Ry = 1.0; P.Rz = -0.2; P.Lx = 0.3; P.Ly = 0.98; P.Lz = -0.22; if (sd > 0) { P.Lx = 0.52; P.Ly = lerp(1.0, 1.5, smooth(0.4, 1, p)); P.Lz = -0.1; } else { P.Rx = -0.52; P.Ry = lerp(1.0, 1.5, smooth(0.4, 1, p)); P.Rz = -0.1; } P.spin = sd * smooth(0.65, 1, p) * 1.2; P.fLx = 0.055; P.fRx = -0.055; break; }
      case 'desplante': { const g = smooth(0, 0.3, p) * smooth(1, 0.85, p); P.drop = 0.43 * g; P.fRz = -0.42 * g; P.fRr = 0; P.fLz = 0.24 * g; P.fRy = 0.05 * g; P.lean = -0.1 * g; P.hp = -0.18 * g; P.Lx = lerp(0.3, 0.62, g); P.Ly = lerp(0.86, 1.18, g); P.Lz = 0.12; P.Rx = lerp(-0.3, -0.6, g); P.Ry = lerp(0.86, 1.1, g); P.Rz = 0.05; break; }
      case 'perfilar': { P.hip = -0.7; P.sp = -0.25; P.hy = 0.9; P.Rx = -0.1; P.Ry = 1.5; P.Rz = 0.26; P.Lx = 0.24; P.Ly = 0.88; P.Lz = 0.36; P.fLz = 0.14; P.fRz = -0.12; P.lean = 0.03; break; }
      case 'volapie': { P.hip = -0.3; P.lean = 0.3; P.Rx = -0.12; P.Ry = 1.38; P.Rz = 0.55; P.Lx = -0.1; P.Ly = 0.72; P.Lz = 0.45; P.drop = 0.05; break; }
      case 'brindis': { P.Rx = -0.34; P.Ry = 1.78 + Math.sin(this.t * 1.4) * 0.02; P.Rz = 0.26; P.hp = -0.22; P.lean = -0.04; break; }
      case 'saludo': { const w = Math.sin(this.t * 2.2) * 0.1; P.Rx = -0.42 + w; P.Ry = 1.72; P.Rz = 0.2; P.Lx = 0.42 + w; P.Ly = st.trofeo ? 1.72 : 0.95; P.Lz = 0.18; P.hp = -0.2; break; }
      case 'banderillas': { const g = smooth(0.4, 0.75, p) * smooth(1, 0.9, p); P.Lx = 0.13; P.Rx = -0.13; P.Ly = P.Ry = lerp(1.55, 1.85, smooth(0, 0.4, p)) - g * 0.5; P.Lz = P.Rz = 0.34 + g * 0.25; P.lean = g * 0.3; P.fLy = P.fRy = g * 0.12; break; }
      case 'caido': { P.drop = 0.82; P.tilt = 1.45; P.Lx = 0.45; P.Ly = 1.3; P.Lz = 0.1; P.Rx = -0.45; P.Ry = 1.2; P.Rz = 0.1; P.fLz = 0.25; P.fRz = -0.05; break; }
      case 'montado': { P.fLx = 0.34; P.fRx = -0.34; P.fLy = P.fRy = 0.28; P.fLz = P.fRz = 0.16; P.Rx = -0.42; P.Ry = 1.18; P.Rz = 0.18; P.Lx = 0.16; P.Ly = 1.08; P.Lz = 0.34; P.lean = 0.12 + (st.p || 0) * 0.16; P.side = 0.12 + (st.p || 0) * 0.1; break; }
      case 'hombros': { P.fLx = 0.15; P.fRx = -0.15; P.fLy = P.fRy = 0.34; P.fLz = P.fRz = 0.3; const w = Math.sin(this.t * 2.2) * 0.08; P.Rx = -0.46 + w; P.Ry = 1.74; P.Rz = 0.18; P.Lx = 0.46 + w; P.Ly = 1.7; P.Lz = 0.18; P.hp = -0.12; P.lean = -0.03; break; }
      case 'posado': { P.fLx = 0.07; P.fLz = 0.1; P.fRz = -0.04; P.fLr = 0.35; P.Lx = 0.21; P.Ly = 1.0; P.Lz = 0.05; P.Rx = -0.27; P.Ry = 0.88; P.Rz = 0.05; P.hip = -0.12; P.hp = -0.05; P.lean = -0.02; P.hy = Math.sin(this.t * 0.4) * 0.12; break; }
      default: { // desplazamiento libre con el engaño recogido
        const m = Math.sin(this.ph * TAU), run = smooth(2.2, 4.2, this.v), w = smooth(0.1, 0.8, this.v); P.lean = run * 0.16 + w * 0.02; if (this.tool === 'capote') { P.Lx = 0.27; P.Rx = -0.27; P.Ly = P.Ry = 1.0; P.Lz = P.Rz = 0.3; } else if (this.tool === 'muleta') { P.Rx = -0.3; P.Ry = 0.92; P.Rz = 0.14 + m * 0.04 * w; P.Lx = 0.3; P.Ly = 0.87 + run * 0.18; P.Lz = 0.04 - m * lerp(0.14, 0.28, run) * w; } else { P.Rz = 0.04 + m * lerp(0.14, 0.28, run) * w; P.Lz = 0.04 - m * lerp(0.14, 0.28, run) * w; P.Ly = P.Ry = 0.87 + run * 0.18; } P.hp = 0.04;
      }
    }
    return P;
  }
  // st: {x,z,h,v,act,p,side,theta,handY,look,rad,vaul}
  update(st, dt, bodies = [], wind = 0.4) {
    this.t += dt; const r = this.rig, b = r.b, p = this.p, sc = this.group.scale.x; this.v = damp(this.v, st.v || 0, 10, dt); if (this.yaw === null) this.yaw = st.h; const dy = wrapPi(st.h - this.yaw); const k = 1 - Math.exp(-9 * dt); this.yaw += dy * k; const yr = Math.abs(dy * 9); this.yr = damp(this.yr || 0, yr, 8, dt);
    const T = this.target(st), rate = ['volapie', 'banderillas', 'caido'].includes(st.act) ? 11 : st.act && st.p > 0 ? 15 : 7; for (const q of KEYS) p[q] = q === 'spin' ? (Math.abs(T.spin) > 0.01 ? T.spin : 0) : damp(p[q], T[q], rate, dt);
    const loco = Math.max(smooth(0.08, 0.7, this.v), smooth(0.7, 2, this.yr) * 0.6) * (st.act === 'montado' ? 0 : 1), run = smooth(2.2, 4.2, this.v), f = loco < 0.02 ? 0 : lerp(0.85 + this.v * 0.28, 1.35 + this.v * 0.12, run); this.ph = (this.ph + f * dt) % 1; const duty = lerp(0.6, 0.36, run), S = f ? Math.min(this.v / f * duty, 0.85) : 0, dir = st.back ? -1 : 1;
    this.group.position.set(st.x, st.y || 0, st.z); this.group.rotation.set(0, this.yaw + p.spin, 0); const m = this.ph * TAU;
    const br = Math.sin(this.t * 1.7) * 0.005; r.rootOff.set(p.hx, -p.drop - 0.012 - S * S * 0.09 + Math.abs(Math.sin(m)) * 0.035 * run + Math.cos(m * 2) * 0.012 * loco * (1 - run), p.hz);
    r.fk(b.hips, p.tilt + p.lean * 0.25, p.hip + Math.sin(m) * 0.1 * loco * (1 - run * 0.4), Math.cos(m) * 0.03 * loco); r.fk(b.spine, p.lean * 0.5 + br, p.sp * 0.5 - Math.sin(m) * 0.09 * loco, p.side * 0.5); r.fk(b.chest, p.lean * 0.4 - br - 0.05, p.sp * 0.5 - Math.sin(m) * 0.07 * loco, p.side * 0.5);
    const hy = clamp(p.hy - p.hip * 0.9 - p.sp * 0.9, -1.15, 1.15); r.fk(b.neck, p.hp * 0.4 + p.lean * -0.3, hy * 0.42, 0); r.fk(b.head, p.hp * 0.6 - p.lean * 0.3 + 0.03, hy * 0.58, 0);
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, A = b['leg' + s], B = b['calf' + s], F = b['foot' + s], u = (this.ph + (s === 'L' ? 0 : 0.5)) % 1; let z, y = 0, sw = 0; if (u < duty) z = S * (0.5 - u / duty); else { sw = (u - duty) / (1 - duty); z = S * (sw * sw * (3 - 2 * sw) - 0.5); y = Math.sin(sw * Math.PI) * lerp(0.07, 0.24, run) * loco; }
      const bx = lerp(p['f' + s + 'x'], sg * 0.075, loco), bz = lerp(p['f' + s + 'z'], z * dir, loco); _a.set(bx, 0.085 + y + p['f' + s + 'y'], bz - 0.02); if (p.tilt > 0.1) { _a.y += p.tilt * 0.08; _a.z += p.tilt * 0.62; _a.y = lerp(_a.y, 0.14, clamp(p.tilt)); }
      _c.set(sg * 0.12, 0, 1); r.ik(A, B, F.rest, _a, FWD, _c); const pit = sw ? Math.sin(sw * Math.PI) * lerp(0.35, 0.95, run) * loco : 0; _e.set(pit + (p['f' + s + 'y'] > 0.02 && p.drop > 0.2 ? 0.9 : 0), p['f' + s + 'r'] * (1 - loco) + p.hip * 0.2, 0, 'YXZ'); F.mq.setFromEuler(_e); if (p.tilt > 0.5) F.mq.copy(B.mq); F.q.copy(B.mq).invert().multiply(F.mq); r.up(F);
      // brazo
      const U = b['arm' + s], Fo = b['fore' + s], H = b['hand' + s]; _a.set(p[s + 'x'], p[s + 'y'] - p.drop * 0.7, p[s + 'z']); _c.set(sg * 0.55, -0.25, -0.85); r.ik(U, Fo, H.rest, _a, BK, _c); _d.copy(_a).sub(Fo.mp).normalize().lerp(DOWN, 0.35); r.aim(H, _v.subVectors(GRIP[s], H.rest), FWD, _d, FWD);
    }
    r.commit(); this.group.updateMatrixWorld(true);
    for (const s of ['L', 'R']) { r.modelPoint(b['hand' + s], GRIP[s], this['g' + s]); this.group.localToWorld(this['g' + s]); }
    this.cloth(st, dt, bodies, wind);
  }
  cloth(st, dt, bodies, wind) {
    if (this.tool === 'none') { return; } const y = this.yaw + this.p.spin, c0 = _b1; c0.a.copy(this.group.position).setY(0.25); c0.b.copy(this.group.position).setY(1.35); c0.r = 0.17 * this.group.scale.x; const bd = [c0, ...bodies];
    if (this.tool === 'capote') { this.capote.update(dt, this.gR, this.gL, bd, wind, this.t); this.sword.visible = false; return; }
    if (this.tool === 'estoque') { this.pose(this.sword, this.gR, _v.set(Math.sin(y) , -0.12, Math.cos(y))); return; }
    const act = st.act, sd = st.side || 1, th = st.theta ?? 0.6, th2 = act === 'molinete' ? 1.2 : th; const inL = act ? (act === 'cambio' ? (st.p > 0.5 ? sd < 0 : sd > 0) : act === 'perfilar' || act === 'volapie' || act === 'desplante' || (['derechazo', 'natural', 'trincherazo', 'redondo', 'pecho', 'molinete', 'manoletina'].includes(act) && sd > 0)) : false;
    if (this.inL !== undefined && this.inL !== inL) this.muleta.first = false; this.inL = inL; const g = inL ? this.gL : this.gR;
    if (act === 'manoletina') { this.A.copy(this.gR); this.B.copy(this.gL); const L = this.A.distanceTo(this.B); if (L > 0.75) this.B.lerpVectors(this.A, this.B, 0.75 / L); }
    else { // el palillo prolonga la mano hacia fuera, perpendicular al viaje del toro
      const a = y + (act ? sd * th2 : (inL ? 0.9 : -0.9)); let dy = act ? -0.06 : -0.55; if (act === 'pecho') dy = -0.1 + 0.15 * st.p; if (act === 'perfilar' || act === 'volapie') dy = -0.25; _d.set(Math.sin(a), dy, Math.cos(a)).normalize(); this.dirS = this.dirS || _d.clone(); this.dirS.lerp(_d, 1 - Math.exp(-14 * dt)).normalize(); this.A.copy(g).addScaledVector(this.dirS, -0.05); this.B.copy(g).addScaledVector(this.dirS, 0.55);
    }
    { const s = act === 'manoletina' ? 1 : act ? sd : inL ? 1 : -1; s > 0 ? this.muleta.update(dt, this.A, this.B, bd, wind, this.t) : this.muleta.update(dt, this.B, this.A, bd, wind, this.t); } this.pose(this.stick, _v2.lerpVectors(this.A, this.B, 0.5), _d.subVectors(this.B, this.A)); this.stick.scale.set(1, this.A.distanceTo(this.B), 1);
    if (act === 'perfilar' || act === 'volapie') _d.set(Math.sin(y), -0.22 - (act === 'volapie' ? 0.25 : 0), Math.cos(y)); else if (!inL && act !== 'manoletina') _d.copy(this.B).sub(this.A); else _d.set(Math.sin(y + 2.4) * 0.5, -0.8, Math.cos(y + 2.4) * 0.5); this.sword.visible = !st.noSword; this.pose(this.sword, this.gR, _d);
  }
  pose(o, pos, dir) { o.position.copy(pos); o.quaternion.setFromUnitVectors(UP, _v3.copy(dir).normalize()); }
  show(x) { this.group.visible = x; if (this.capote) { this.capote.group.visible = x && this.tool === 'capote'; this.muleta.group.visible = x && this.tool === 'muleta'; } this.stick.visible = x && this.tool === 'muleta'; this.sword.visible = x && (this.tool === 'muleta' || this.tool === 'estoque'); }
}
const _a = v(0, 0, 0), _c = v(0, 0, 0), _d = v(0, 0, 0), _v = v(0, 0, 0), _v2 = v(0, 0, 0), _v3 = v(0, 0, 0), _e = new THREE.Euler(), UP = v(0, 1, 0), BK = v(0, 0, -1), _b1 = { a: v(0, 0, 0), b: v(0, 0, 0), r: 0.17 };
