import * as THREE from 'three';
import { Rig, damp, lerp, clamp, smooth } from './rig.js';
import { BULL } from './skeletons.js';
import { bullMaterial, COATS, eyeTexture } from './materials.js';
import { hash, rng } from './textures.js';
const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z);
const TAU = Math.PI * 2;
const LEGS = [['FL', 'shoulderL', 'forearmL', 'cannonFL', 'hoofFL'], ['FR', 'shoulderR', 'forearmR', 'cannonFR', 'hoofFR'], ['HL', 'thighL', 'shinL', 'cannonHL', 'hoofHL'], ['HR', 'thighR', 'shinR', 'cannonHR', 'hoofHR']];
// desfases de cada pata: paso, trote, galope
const OFF = { FL: [0.25, 0.5, 0.42], FR: [0.75, 0, 0.55], HL: [0, 0, 0], HR: [0.5, 0.5, 0.13] };

function hornGeo(side, type, len) {
  // type: abierto, veleto, cornidelantero, gacho, astifino
  const o = { abierto: [0.34, 0.12, 0.13], veleto: [0.24, 0.1, 0.34], cornidelantero: [0.2, 0.3, 0.14], gacho: [0.27, 0.2, -0.03], astifino: [0.27, 0.17, 0.22] }[type] || [0.27, 0.17, 0.2];
  const c = new THREE.CatmullRomCurve3([v(0.085, 1.385, 1.185), v(0.17, 1.405, 1.18), v(0.1 + o[0] * 0.7 * len, 1.4 + o[2] * 0.16, 1.2 + o[1] * 0.42 * len), v(0.1 + o[0] * len, 1.4 + o[2] * 0.52 * len, 1.21 + o[1] * 0.92 * len), v(0.1 + o[0] * 0.93 * len, 1.4 + o[2] * len, 1.22 + o[1] * 1.22 * len)]);
  const N = 26, M = 12, P = [], col = [], I = [], f = c.computeFrenetFrames(N); const a = new THREE.Color('#8f8468'), b = new THREE.Color('#d8ccb0'), k = new THREE.Color('#15110e'), t = new THREE.Color();
  for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPointAt(u), r = 0.036 * Math.pow(1 - u, 0.62) + 0.0015 + (u < 0.2 ? Math.sin(u * 160) * 0.0012 : 0); t.copy(a).lerp(b, smooth(0, 0.25, u)).lerp(k, smooth(0.62, 0.95, u)); for (let j = 0; j < M; j++) { const q = (j / M) * TAU, d = f.normals[i].clone().multiplyScalar(Math.cos(q) * r).addScaledVector(f.binormals[i], Math.sin(q) * r); P.push((p.x + d.x) * side, p.y + d.y, p.z + d.z); col.push(t.r, t.g, t.b); if (i < N) { const A = i * M + j, B = i * M + (j + 1) % M; side > 0 ? I.push(A, B, A + M, B, B + M, A + M) : I.push(A, A + M, B, B, A + M, B + M); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export class BullModel {
  constructor(models, scene) {
    this.rig = new Rig(BULL); this.group = this.rig.group; this.mat = bullMaterial(); this.mesh = this.rig.mesh(models.body, this.mat);
    this.hornMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }); this.horns = [];
    const em = new THREE.MeshStandardMaterial({ color: '#0a0605', roughness: 0.06 }); for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 12), em); e.position.set(s * 0.111, 1.283, 1.297); this.rig.attach('head', e); }
    this.steps = []; this.sticks = []; this.stickGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.68, 6); const r = rng(4), pal = ['#e8e4da', '#c9202c', '#e6b32a', '#2a7a3c', '#2c55a8', '#e8e4da'];
    for (let i = 0; i < 6; i++) { const s = new THREE.Group(), m = new THREE.Mesh(this.stickGeo, new THREE.MeshStandardMaterial({ color: pal[i >> 1], roughness: 0.9 })); m.position.y = 0.34; m.castShadow = true; const n = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ color: pal[(i >> 1) + 1], roughness: 1, side: 2 }), 46); const M = new THREE.Matrix4(); for (let q = 0; q < 46; q++) { M.makeRotationFromEuler(new THREE.Euler(r(), r() * 6, r())); M.setPosition((r() - 0.5) * 0.03, 0.06 + q * 0.0125, (r() - 0.5) * 0.03); n.setMatrixAt(q, M); } s.add(m, n); s.position.set((i % 2 ? 1 : -1) * (0.05 + (i >> 1) * 0.02), 1.5, 0.52 - (i >> 1) * 0.06); s.rotation.set(-0.7, 0, (i % 2 ? -1 : 1) * 0.55); s.visible = false; this.rig.attach('chest', s); this.sticks.push(s); }
    this.s = { ph: 0, v: 0, low: 0, yaw: 0, turn: 0, toss: 0, down: 0, breath: 0, t: 0, w: [1, 0, 0], tail: 0, tailV: 0 };
    if (scene) scene.add(this.group);
  }
  setLook(b) {
    const u = this.mat.userData.u, c = COATS[b.pelaje] || COATS.negro; u.cA.value.set(c[0]); u.cB.value.set(c[1]); u.pat.value = c[2]; u.seed.value = (hash(b.nombre) % 97) * 0.137; u.dust.value = 0.15;
    const w = clamp((b.peso - 420) / 220), tr = b.trapio / 100, mu = b.musculatura / 100; this.scale = lerp(0.9, 1.05, w * 0.6 + tr * 0.4); this.group.scale.setScalar(this.scale); u.fat.value = lerp(-0.022, 0.028, w); u.hump.value = lerp(-0.02, 0.07, mu);
    for (const h of this.horns) { h.parent.remove(h); h.geometry.dispose(); } this.horns = [1, -1].map((s) => { const m = new THREE.Mesh(hornGeo(s, b.encornadura, lerp(0.85, 1.2, tr)), this.hornMat); m.castShadow = true; this.rig.attach('head', m); return m; }); this.setSticks(0);
  }
  setSticks(n) { this.sticks.forEach((s, i) => { s.visible = i < n; }); }
  // st: {x,z,h,v,turn,low,yaw,toss,down,lie}
  update(st, dt) {
    this.steps.length = 0; const s = this.s, r = this.rig, b = r.b; s.t += dt;
    s.v = damp(s.v, st.v, 9, dt); s.low = damp(s.low, st.low, 7, dt); s.yaw = damp(s.yaw, clamp(st.yaw || 0, -0.9, 0.9), 8, dt); s.turn = damp(s.turn, clamp(st.turn || 0, -2.2, 2.2), 5, dt); s.toss = damp(s.toss, st.toss || 0, 12, dt); s.down = damp(s.down, st.down || 0, 2.4, dt); s.kneel = damp(s.kneel || 0, st.kneel || 0, 5, dt);
    const V0 = s.v / this.scale, f = V0 < 0.05 ? 0 : clamp(0.72 + 0.27 * V0, 0.7, 2.25), g = smooth(3.6, 5.2, V0), tr = smooth(1.8, 2.8, V0) * (1 - g), wk = 1 - g - tr; s.ph = (s.ph + f * dt) % 1;
    const mv = smooth(0.05, 0.6, V0), duty = lerp(lerp(0.62, 0.5, tr), 0.33, g), S = f ? Math.min((V0 / f) * duty, lerp(0.72, 0.86, g)) : 0;
    this.group.position.set(st.x, 0, st.z); this.group.rotation.set(0, st.h, 0);
    const ph = s.ph * TAU, idle = 1 - mv, br = Math.sin(s.t * lerp(2.2, 5, st.tired || 0)) * 0.008;
    const pitch = Math.sin(ph + 0.6) * 0.075 * g + Math.sin(ph * 2) * 0.012 * wk * mv, bob = (Math.sin(ph) * 0.045 * g + Math.abs(Math.sin(ph)) * 0.03 * tr) - s.low * 0.05 - S * S * 0.12 - s.kneel * 0.22; const D = s.down;
    r.rootOff.set(0, bob + br * 0.3 - D * 0.68, 0);
    const lean = clamp(-s.turn * V0 * 0.022, -0.16, 0.16);
    r.fk(b.root, pitch * 0.8 + s.kneel * 0.1, 0, lean + D * 1.25); r.fk(b.spine, -pitch * 0.9 + s.low * 0.03 + br, s.turn * 0.09, 0); r.fk(b.chest, -pitch * 0.5 + s.low * 0.05, s.turn * 0.1, 0);
    const nod = Math.sin(ph + 2.4) * 0.09 * g + Math.sin(ph * 2 + 1) * 0.035 * wk * mv, L = s.low, hy = s.yaw;
    r.fk(b.neck, -0.12 + L * 0.62 - s.toss * 0.5 + nod + D * 0.1, hy * 0.3 + s.turn * 0.05, 0); r.fk(b.neck2, -0.1 + L * 0.5 - s.toss * 0.4 + nod * 0.4, hy * 0.35, hy * 0.1); r.fk(b.head, 0.08 - L * 0.32 - s.toss * 0.5 + Math.sin(s.t * 0.8) * 0.03 * idle, hy * 0.3 + Math.sin(s.t * 0.37) * 0.08 * idle * (1 - L), s.toss * 0.25);
    // rabo con inercia
    const want = -s.turn * 0.25 + Math.sin(s.t * 1.9) * 0.28 * (0.4 + 0.6 * idle); s.tailV += ((want - s.tail) * 40 - s.tailV * 5) * dt; s.tail += s.tailV * dt; const lift = g * 0.55 + tr * 0.15;
    r.fk(b.tail1, lift * 0.7 + 0.03, 0, s.tail * 0.5); r.fk(b.tail2, lift * 0.45 + Math.sin(ph) * 0.12 * g, 0, s.tail * 0.8); r.fk(b.tail3, lift * 0.2 + Math.sin(ph - 1) * 0.15 * g, 0, s.tail); r.fk(b.tail4, Math.sin(ph - 2) * 0.2 * g, 0, s.tail * 1.1);
    for (const [k, up, mid, low, hoof] of LEGS) {
      const F = k[0] === 'F', U = b[up], M = b[mid], C = b[low], H = b[hoof], o = OFF[k], off = o[0] * wk + o[1] * tr + o[2] * g, u = (s.ph + off + 1) % 1; let z, y = 0, sw = 0; if (u < (s['u' + k] ?? 0) - 0.4 && mv > 0.3) this.steps.push(k); s['u' + k] = u;
      if (u < duty) z = S * (0.5 - u / duty); else { sw = (u - duty) / (1 - duty); const e = sw * sw * (3 - 2 * sw); z = S * (e - 0.5); y = Math.sin(sw * Math.PI) * lerp(0.11, 0.24, g) * mv; }
      if (idle > 0.5 && st.paw && k === 'FR') { const q = (s.t * 1.1) % 1; z = Math.sin(q * TAU) * -0.16; y = Math.max(0, Math.cos(q * TAU)) * 0.13; }
      const bias = F ? 0.03 + g * 0.1 : g * 0.12; const tgt = _t.copy(H.rest); tgt.z += z + bias * mv; tgt.y += y; tgt.x += Math.sin(s.turn * 0.3) * 0.05; if (s.kneel > 0.05 && F) { tgt.z -= 0.25 * s.kneel; }
      const swing = clamp(z * (F ? 0.85 : 0.75), -0.45, 0.45); r.fk(U, -swing - (F ? s.low * 0.08 : 0) - y * (F ? 0.8 : 0.5) - s.kneel * (F ? 0.5 : 0) - pitch * 0.4, 0, 0);
      if (D > 0.01) { const c = lerp(0, 0.75, D) * (F ? 1 : 0.7); r.fk(M, F ? c : c * 0.8, 0, 0); r.fk(C, F ? -c * 0.9 : -c, 0, 0); r.fk(H, 0, 0, 0); if (D > 0.02) { _q.copy(M.q); } }
      if (D <= 0.6) { const qm = _q1.copy(M.q), qc = _q2.copy(C.q); r.up(U); r.ik(M, C, H.rest, tgt, F ? FWD : BACK, F ? FWD : BACK); if (D > 0.01) { M.q.slerp(qm, D / 0.6); C.q.slerp(qc, D / 0.6); r.up(M); r.up(C); } }
      const pit = clamp(-z * 0.4 + (sw ? Math.sin(sw * Math.PI) * 0.9 : 0), -0.5, 1); _q.setFromAxisAngle(X, pit); H.mq.copy(_q); H.q.copy(C.mq).invert().multiply(H.mq); if (D > 0.3) H.q.identity(); r.up(H);
    }
    r.commit();
  }
  nosePoint(out) { return this.point('head', _n.set(0, 1.0, 1.55), out); }
  point(bone, rest, out) { this.rig.modelPoint(this.rig.b[bone], rest, out); return this.group.localToWorld(out); }
}
const _t = v(0, 0, 0), _n = v(0, 0, 0), _q = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), X = v(1, 0, 0), FWD = v(0, 0, 1), BACK = v(0, 0, -1);
