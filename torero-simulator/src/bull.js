import * as THREE from 'three';
import { Rig, damp, lerp, clamp, smooth } from './rig.js';
import { BULL } from './skeletons.js';
import { bullMaterial, astaMaterial, COATS, eyeTexture } from './materials.js';
import { hash, rng } from './textures.js';
import { Suelo, Caida } from './caida.js';
const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z);
const TAU = Math.PI * 2;
const LEGS = [['FL', 'shoulderL', 'forearmL', 'cannonFL', 'hoofFL'], ['FR', 'shoulderR', 'forearmR', 'cannonFR', 'hoofFR'], ['HL', 'thighL', 'shinL', 'cannonHL', 'hoofHL'], ['HR', 'thighR', 'shinR', 'cannonHR', 'hoofHR']];
// desfases de cada pata: paso, trote, galope
const OFF = { FL: [0.25, 0.5, 0.42], FR: [0.75, 0, 0.55], HL: [0, 0, 0], HR: [0.5, 0.5, 0.13] };

// Encornaduras: se deforma el asta base a lo largo de su recorrido (u: 0 cepa, 1 pitón)
const ASTAS = { abierto: [0.11, -0.05, 0.0, 1], veleto: [-0.01, 0.07, -0.05, 1], cornidelantero: [-0.05, -0.08, 0.08, 0.95], gacho: [0.03, -0.27, 0.07, 1], astifino: [0.02, -0.03, 0.04, 0.8] };
const HC = ['#665842', '#9d8f74', '#17120f'].map((c) => new THREE.Color(c)), _hc = new THREE.Color();
function hornGeo(base, type, len, seed) {
  const g = new THREE.BufferGeometry(), P = base.attributes.position.array.slice(), u = base.attributes.ao.array, o = ASTAS[type] || ASTAS.astifino, col = new Float32Array(P.length), B = 16, C = [new Float32Array(B * 3), new Float32Array(B * 3)], n = [new Float32Array(B), new Float32Array(B)]; const k = u.length;
  for (let i = 0; i < k; i++) { const s = P[i * 3] > 0 ? 0 : 1, b = Math.min(B - 1, Math.floor((u[i] / 254) * B)); n[s][b]++; for (let a = 0; a < 3; a++) C[s][b * 3 + a] += P[i * 3 + a]; }
  for (let s = 0; s < 2; s++) for (let b = 0; b < B; b++) for (let a = 0; a < 3; a++) C[s][b * 3 + a] /= n[s][b] || 1;
  // de media asta en adelante la malla se cierra hacia dentro como un gancho: el pitón sigue hacia delante y arriba
  const C0 = C.map((c) => c.slice()); for (let s = 0; s < 2; s++) for (let b = 8, q = [0, 0, 0]; b < B; b++) { const sg = s ? -1 : 1, t = (b - 7) / (B - 8), D = [lerp(0.35, -0.42, t) * sg, lerp(0.5, 0.86, t), lerp(0.84, 0.36, t)], l = Math.hypot(...D), L = Math.hypot(C0[s][b * 3] - C0[s][b * 3 - 3], C0[s][b * 3 + 1] - C0[s][b * 3 - 2], C0[s][b * 3 + 2] - C0[s][b * 3 - 1]); for (let a = 0; a < 3; a++) { q[a] += (D[a] / l) * L; C[s][b * 3 + a] = lerp(C0[s][b * 3 + a], C0[s][21 + a] + q[a], 0.75); } }
  for (let i = 0; i < k; i++) {
    const s = P[i * 3] > 0 ? 0 : 1, sg = s ? -1 : 1, t = u[i] / 254, f = clamp(t * B - 0.5, 0, B - 1.001), b = Math.floor(f), w = Math.pow(t, 1.5), r = lerp(0.84, o[3] * 0.92, smooth(0, 0.4, t)), as = 1 + (s ? -1 : 1) * ((seed % 7) - 3) * 0.012;
    let dl = 0; for (let a = 0; a < 3; a++) dl += (P[i * 3 + a] - lerp(C0[s][b * 3 + a], C0[s][(b + 1) * 3 + a], f - b)) ** 2; dl = Math.sqrt(dl); const lim = t < 0.3 && dl > 0.05 ? 0.05 / dl : 1; // cepa sin esquirlas
    for (let a = 0; a < 3; a++) { const c = lerp(C[s][b * 3 + a], C[s][(b + 1) * 3 + a], f - b), c0 = C[s][a], d = (P[i * 3 + a] - lerp(C0[s][b * 3 + a], C0[s][(b + 1) * 3 + a], f - b)) * lim, L = lerp(1, len * as, smooth(0, 0.25, t)); P[i * 3 + a] = c0 + (c - c0) * L + d * r + o[a] * w * (a ? 1 : sg) - (a ? 0 : sg * 0.022 * (1 - smooth(0, 0.1, t))); }
    _hc.copy(HC[0]).lerp(HC[1], smooth(0.02, 0.2, t)).lerp(HC[2], smooth(0.62, 0.9, t)); const v2 = 1; col[i * 3] = _hc.r * v2; col[i * 3 + 1] = _hc.g * v2; col[i * 3 + 2] = _hc.b * v2;
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('ao', base.attributes.ao); g.setIndex(base.index); g.computeVertexNormals(); return g;
}
export class BullModel {
  constructor(models, scene) {
    this.rig = new Rig(BULL); this.group = this.rig.group; this.mat = bullMaterial(); this.mesh = this.rig.mesh(models.bodyLo, this.mat); this.geos = models; this.matP = bullMaterial(this.mat.userData.u);
    this.hornMat = astaMaterial(); this.horns = [];
    const em = new THREE.MeshStandardMaterial({ color: '#0a0605', roughness: 0.06 }); for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 14), em); e.position.set(s * 0.1055, 1.282, 1.083); this.rig.attach('head', e);
      for (const [r, y0, y1, up] of [[0.0272, 0, 1.12, 1], [0.0268, 0, 0.82, -1]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 10, 0, TAU, y0, y1), this.parp ||= new THREE.MeshStandardMaterial({ color: '#0c0a09', roughness: 0.6, side: 2 })); l.position.copy(e.position); l.quaternion.setFromUnitVectors(v(0, 1, 0), v(s * -0.12, up, -0.18).normalize()); this.rig.attach('head', l); } } // párpados: el globo queda dentro de la cuenca
    this.suelo = new Suelo(this.rig, models.bodyLo); this.steps = []; this.sticks = []; this.stickGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.68, 6); const r = rng(4), pal = ['#e8e4da', '#c9202c', '#e6b32a', '#2a7a3c', '#2c55a8', '#e8e4da'];
    for (let i = 0; i < 6; i++) { const s = new THREE.Group(), m = new THREE.Mesh(this.stickGeo, new THREE.MeshStandardMaterial({ color: pal[i >> 1], roughness: 0.9 })); m.position.y = 0.34; m.castShadow = true; const n = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ color: pal[(i >> 1) + 1], roughness: 1, side: 2 }), 46); const M = new THREE.Matrix4(); for (let q = 0; q < 46; q++) { M.makeRotationFromEuler(new THREE.Euler(r(), r() * 6, r())); M.setPosition((r() - 0.5) * 0.03, 0.06 + q * 0.0125, (r() - 0.5) * 0.03); n.setMatrixAt(q, M); } s.add(m, n); s.position.set((i % 2 ? 1 : -1) * (0.1 + (i >> 1) * 0.03), 1.366 - (i >> 1) * 0.014, 0.5 - (i >> 1) * 0.055); s.visible = false; s.userData.t = 9; this.rig.attach('chest', s); this.sticks.push(s); }
    this.s = { ph: 0, v: 0, low: 0, yaw: 0, turn: 0, toss: 0, down: 0, breath: 0, t: 0, w: [1, 0, 0], tail: 0, tailV: 0 };
    if (scene) scene.add(this.group);
  }
  // Pelo con volumen: capas finas sobre la piel, solo cuando la cámara está lo bastante cerca para verlo
  pelaje(n) {
    if (n === this.nPelo) return; this.nPelo = n; if (!n) { if (this.pelos) this.pelos.visible = false; return; }
    if (!this.pelos) { const b = this.geos.body, g = new THREE.InstancedBufferGeometry(); g.setIndex(b.index); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); this.pelos = this.rig.mesh(g, this.matP); this.pelos.castShadow = false; this.pelos.receiveShadow = true; }
    const g = this.pelos.geometry; g.setAttribute('capa', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (n - i) / n), 1)); g.instanceCount = n; this.pelos.visible = true;
  }
  detalle(alto) { this.mesh.geometry = alto ? this.geos.body : this.geos.bodyLo; }
  setLook(b) {
    const u = this.mat.userData.u, c = COATS[b.pelaje] || COATS.negro; u.cA.value.set(c[0]); u.cB.value.set(c[1]); u.pat.value = c[2]; this.parp.color.set(c[2] === 2 || c[2] === 3 ? c[1] : c[0]).multiplyScalar(0.7); u.seed.value = (hash(b.nombre) % 97) * 0.137; u.dust.value = 0.15;
    const w = clamp((b.peso - 420) / 220), tr = b.trapio / 100, mu = b.musculatura / 100; this.scale = lerp(0.9, 1.05, w * 0.6 + tr * 0.4); this.group.scale.setScalar(this.scale); u.fat.value = lerp(-0.022, 0.028, w); u.hump.value = lerp(-0.02, 0.05, mu); u.largo.value = lerp(-0.04, 0.05, (hash(b.nombre + 'l') % 100) / 100); u.ancho.value = lerp(-0.06, 0.09, w * 0.6 + mu * 0.4);
    for (const h of this.horns) { h.parent.remove(h); h.geometry.dispose(); } { const m = new THREE.Mesh(hornGeo(this.geos.horns, b.encornadura, lerp(0.74, 1.0, tr), hash(b.nombre)), this.hornMat); m.castShadow = true; this.rig.attach('head', m); this.horns = [m]; this.suelo.ajusta(u, m.geometry); this.cruz = v(-0.03, this.suelo.cima(u, -0.03, 0.18), 0.18); this.nuca = v(0, this.suelo.cima(u, 0, 0.835), 0.835); } this.setSticks(0);
  }
  setSticks(n) { this.sticks.forEach((s, i) => { if (i < n && !s.visible) s.userData.t = 0; s.visible = i < n; }); }
  // Recién clavadas quedan de pie; el arpón se articula y caen a los costados, donde se mecen con el trote
  cuelgan(dt, g, mv, ph) { for (let i = 0; i < 6; i++) { const s = this.sticks[i]; if (!s.visible) break; const k = i % 2 ? 1 : -1, u = s.userData, c = smooth(0.12, 0.7, u.t += dt), w = Math.sin(ph * (1 + g) + i * 1.3) * (0.05 * mv + 0.09 * g), r = 0.3 * g + 0.06 * mv + 0.22 * Math.sin(Math.min(1, u.t * 0.8) * Math.PI) * c; _t.set(k * lerp(0.28, 0.6 + r * 0.6 + w, c), lerp(0.88, -0.78 + r, c), lerp(0.3, -0.1 - 0.35 * g + w, c)).normalize(); s.quaternion.setFromUnitVectors(ARRIBA, _t); } }
  // st: {x,z,h,v,turn,low,yaw,toss,down,lie}
  update(st, dt) {
    this.steps.length = 0; const s = this.s, r = this.rig, b = r.b; s.t += dt;
    s.v = damp(s.v, st.v, 9, dt); s.low = damp(s.low, st.low, 7, dt); s.yaw = damp(s.yaw, clamp(st.yaw || 0, -0.9, 0.9), 8, dt); s.turn = damp(s.turn, clamp(st.turn || 0, -2.2, 2.2), 5, dt); s.toss = damp(s.toss, st.toss || 0, 12, dt); s.down = clamp(st.down || 0); s.lado = clamp(st.lado || 0); s.kneel = damp(s.kneel || 0, st.kneel || 0, 5, dt);
    const V0 = s.v / this.scale, f = V0 < 0.05 ? 0 : clamp(0.72 + 0.27 * V0, 0.7, 2.6), g = smooth(2.1, 3.3, V0), tr = smooth(1.2, 1.9, V0) * (1 - g), wk = 1 - g - tr; s.ph = (s.ph + f * dt) % 1;
    const mv = smooth(0.05, 0.6, V0), duty = lerp(lerp(0.62, 0.5, tr), lerp(0.33, 0.2, smooth(5, 10, V0)), g), S = f ? Math.min((V0 / f) * duty, lerp(0.72, 0.86, g)) : 0;
    this.group.position.set(st.x, 0, st.z); this.group.rotation.set(0, st.h, 0);
    const ph = s.ph * TAU, idle = 1 - mv, br = Math.sin(s.t * lerp(2.2, 5, st.tired || 0)) * 0.008;
    const pitch = Math.sin(ph + 0.6) * 0.075 * g + Math.sin(ph * 2) * 0.012 * wk * mv, bob = (Math.sin(ph) * 0.045 * g + Math.abs(Math.sin(ph)) * 0.03 * tr) - s.low * 0.05 - S * S * 0.12 - s.kneel * 0.22; const D = s.down, Vl = s.lado, vivo = 1 - Vl, est = st.tiembla || 0;
    s.tamb = damp(s.tamb || 0, st.tamb || 0, 3, dt); s.pies = st.pies || 0; { const m = Math.abs(s.pies - (s.pies0 ?? s.pies)) / Math.max(dt, 1e-4); s.pies0 = s.pies; s.pisa = damp(s.pisa || 0, clamp(m * 0.5), 14, dt); } this.cuelgan(dt, g, mv, ph); r.rootOff.set(0, bob + br * 0.3 - s.tamb * 0.05, 0);
    const lean = clamp(-s.turn * V0 * 0.022, -0.16, 0.16) + s.tamb * 0.07 * Math.sin(s.t * 2.3) * (1 - D);
    r.fk(b.root, pitch * 0.8 + s.kneel * 0.1 + 0.2 * Math.sin(Math.PI * D) * vivo, 0, lean + lerp(0.13 * D, 1.5, Vl) + est * 0.03 * Math.sin(s.t * 29)); r.fk(b.spine, -pitch * 0.9 + s.low * 0.03 + br, s.turn * 0.09, 0); r.fk(b.chest, -pitch * 0.5 + s.low * 0.05 + br * 2 * D * vivo, s.turn * 0.1, 0); this.posa(D, Vl);
    const nod0 = Math.sin(ph + 2.4) * 0.09 * g + Math.sin(ph * 2 + 1) * 0.035 * wk * mv, L = s.low * vivo, hy = s.yaw * vivo - 0.62 * Vl * (1 - clamp(st.tira || 0)), nod = nod0 + D * vivo * (-0.16 + 0.05 * Math.sin(s.t * 1.7)) + est * 0.05 * Math.sin(s.t * 37);
    r.fk(b.neck, 0.1 + L * 0.5 - s.toss * 0.5 + nod, hy * 0.3 + s.turn * 0.05, 0); r.fk(b.neck2, 0.08 + L * 0.5 - s.toss * 0.4 + nod * 0.4, hy * 0.35, hy * 0.1 * vivo - 0.2 * Vl); { const e = this.oreja = (this.oreja || 0) * 0.96 + (Math.sin(s.t * 1.3) * Math.sin(s.t * 3.7) > 0.72 ? 0.04 : 0), al = 0.25 * mv + 0.3 * L; for (const k of [1, -1]) r.fk(b[k > 0 ? 'earL' : 'earR'], 0, k * (al + e * (k > 0 ? 0.5 : 0.2)), k * (-0.1 + e * 0.3)); } r.fk(b.head, 0.05 + L * 0.12 - s.toss * 0.5 + Math.sin(s.t * 0.8) * 0.03 * idle, hy * 0.3 + Math.sin(s.t * 0.37) * 0.08 * idle * (1 - L), s.toss * 0.25 - 0.25 * Vl);
    // rabo con inercia
    const want = -s.turn * 0.25 + Math.sin(s.t * 1.9) * 0.28 * (0.4 + 0.6 * idle); s.tailV += ((want - s.tail) * 40 - s.tailV * 5) * dt; s.tail += s.tailV * dt; const lift = g * 0.55 + tr * 0.15;
    r.fk(b.tail1, lift * 0.7 + 0.03, 0, s.tail * 0.5); r.fk(b.tail2, lift * 0.45 + Math.sin(ph) * 0.12 * g, 0, s.tail * 0.8); r.fk(b.tail3, lift * 0.2 + Math.sin(ph - 1) * 0.15 * g, 0, s.tail); r.fk(b.tail4, Math.sin(ph - 2) * 0.2 * g, 0, s.tail * 1.1);
    for (const [k, up, mid, low, hoof] of LEGS) {
      const F = k[0] === 'F', U = b[up], M = b[mid], C = b[low], H = b[hoof], o = OFF[k], off = o[0] * wk + o[1] * tr + o[2] * g, u = (s.ph + off + 1) % 1; let z, q = 0, y = 0, sw = 0; if (u < (s['u' + k] ?? 0) - 0.4 && mv > 0.3) this.steps.push(k); s['u' + k] = u;
      if (u < duty) q = 0.5 - u / duty; else { sw = (u - duty) / (1 - duty); const e = sw * sw * (3 - 2 * sw); q = e - 0.5; y = Math.sin(sw * Math.PI) * lerp(0.11, 0.24, g) * mv; }
      z = S * q; const gx = f ? clamp(s.turn * H.rest.z * (duty / f) * q, -0.16, 0.16) : 0, gz = f ? clamp(-s.turn * H.rest.x * (duty / f) * q, -0.1, 0.1) : 0; // al girar, cada pata deshace el giro mientras pisa
      if (idle > 0.5 && st.paw && k === 'FR') { const q = (s.t * 1.1) % 1; z = Math.sin(q * TAU) * -0.16; y = Math.max(0, Math.cos(q * TAU)) * 0.13; }
      const bias = F ? 0.03 + g * 0.1 : g * 0.12; const tgt = _t.copy(H.rest); tgt.z += z + gz + bias * mv; tgt.y += y; tgt.x += gx + s.tamb * 0.06 * (k[1] === 'L' ? 1 : -1); if (idle > 0.05 && s.pies) { const e = (k[1] === 'L' ? 1 : -1) * (F ? 1 : -0.45) * s.pies; tgt.z += e * 0.15 * idle; if (F && (s.pies > 0) !== (k[1] === 'L')) tgt.y += s.pisa * 0.07 * idle; } if (s.kneel > 0.05 && F) { tgt.z -= 0.25 * s.kneel; }
      const swing = clamp(z * (F ? 0.85 : 0.75), -0.45, 0.45); r.fk(U, -swing - (F ? s.low * 0.08 : 0) - y * (F ? 0.8 : 0.5) - s.kneel * (F ? 0.5 : 0) - pitch * 0.4, 0, 0);
      if (D < 0.96) { r.up(U); r.ik(M, C, H.rest, tgt, F ? FWD : BACK, F ? FWD : BACK); }
      const pit = clamp(-z * 0.4 + (sw ? Math.sin(sw * Math.PI) * 0.9 : 0), -0.5, 1); _q.setFromAxisAngle(X, pit); H.mq.copy(_q); H.q.copy(C.mq).invert().multiply(H.mq); r.up(H); if (D > 0) this.dobla(k, D, Vl, s.t, est);
    }
    if (D > 0) { this.asienta(D); this.palosTierra(D, Vl); } r.commit();
  }
  // Cápsulas del toro en el mundo para que ninguna tela lo atraviese
  solidos() { const k = this.scale, b = this.sol = this.sol || Array.from({ length: 8 }, () => ({ a: v(0, 0, 0), b: v(0, 0, 0), r: 0 })), S = [['chest', [0, 0.93, 0.46], 'root', [0, 0.88, -0.38], 0.36], ['chest', [0, 0.78, 0.4], 'root', [0, 0.72, -0.3], 0.3], ['neck2', [0, 1.2, 0.78], 'chest', [0, 1.0, 0.45], 0.27], ['head', [0, 1.06, 1.2], 'head', [0, 1.26, 0.95], 0.14], ['head', [0.1, 1.33, 0.97], 'head', [0.33, 1.36, 1.1], 0.06], ['head', [-0.1, 1.33, 0.97], 'head', [-0.33, 1.36, 1.1], 0.06], ['head', [0.33, 1.36, 1.1], 'head', [0.41, 1.36, 1.3], 0.05], ['head', [-0.33, 1.36, 1.1], 'head', [-0.4, 1.36, 1.32], 0.05]]; S.forEach(([p, x, q, y, r], i) => { this.point(p, _t.set(...x), b[i].a); this.point(q, _t.set(...y), b[i].b); b[i].r = r * k + (i < 3 ? 0.024 : 0.01); }); return b; }
  nosePoint(out) { return this.point('head', _n.set(0, 1.14, 1.27), out); }
  point(bone, rest, out) { this.rig.modelPoint(this.rig.b[bone], rest, out); return this.group.localToWorld(out); }
}
Object.assign(BullModel.prototype, Caida);
const ARRIBA = v(0, 1, 0), _t = v(0, 0, 0), _n = v(0, 0, 0), _q = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), X = v(1, 0, 0), FWD = v(0, 0, 1), BACK = v(0, 0, -1);
