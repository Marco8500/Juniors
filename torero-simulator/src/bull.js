import * as THREE from 'three';
import { Cuerpo } from './perfil.js';
import { Rig, damp, lerp, clamp, smooth } from './rig.js';
import { BULL } from './skeletons.js';
import { bullMaterial, astaMaterial, COATS, eyeTexture } from './materials.js';
import { hash, rng } from './textures.js';
import { Suelo, Caida, olvida } from './caida.js';
import { lamina } from './lamina.js';
const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z);
const TAU = Math.PI * 2;
const LEGS = [['FL', 'shoulderL', 'forearmL', 'cannonFL', 'hoofFL'], ['FR', 'shoulderR', 'forearmR', 'cannonFR', 'hoofFR'], ['HL', 'thighL', 'shinL', 'cannonHL', 'hoofHL'], ['HR', 'thighR', 'shinR', 'cannonHR', 'hoofHR']];
// desfases de cada pata: paso, trote, galope
const OFF = { FL: [0.25, 0.5, 0.42], FR: [0.75, 0, 0.55], HL: [0, 0, 0], HR: [0.5, 0.5, 0.13] };

// Astas: un tubo que sigue el eje de cada encornadura, grueso en la cepa y con el pitón afilado. ao guarda el recorrido (0 cepa, 1 pitón)
const HC = [['#665842', '#a3957a', '#17120f'], ['#5c5346', '#c3b89e', '#221b16'], ['#4c4133', '#6d5f4a', '#0f0c0a']].map((l) => l.map((c) => new THREE.Color(c))), _hc = new THREE.Color();
function hornGeo(astas, tono) {
  const N = 18, P = [], Q = [], C = [], A = [], I = [], hc = HC[tono] || HC[0], t = v(0, 0, 0), n = v(0, 0, 0), b = v(0, 0, 0), p = v(0, 0, 0);
  for (const E of astas) {
    const k0 = P.length / 3; n.set(0, 1, 0); E.forEach((q, i) => { const a = E[Math.max(0, i - 1)], c = E[Math.min(E.length - 1, i + 1)]; t.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(); n.addScaledVector(t, -n.dot(t)).normalize(); b.crossVectors(t, n); const u = q[4], dr = (E[Math.min(E.length - 1, i + 1)][3] - a[3]) / Math.max(1e-4, Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
      for (let s = 0; s <= N; s++) { const g = (s / N) * TAU, e = 1 + 0.07 * Math.cos(2 * g) * (1 - u), an = 1 + 0.02 * Math.sin(u * 150) * smooth(0.3, 0.05, u), x = Math.cos(g) * e, y = Math.sin(g); p.set(0, 0, 0).addScaledVector(n, x).addScaledVector(b, y); P.push(q[0] + p.x * q[3] * an, q[1] + p.y * q[3] * an, q[2] + p.z * q[3] * an); p.addScaledVector(t, -dr).normalize(); Q.push(p.x, p.y, p.z); _hc.copy(hc[0]).lerp(hc[1], smooth(0.05, 0.24, u)).lerp(hc[2], smooth(0.64, 0.9, u)); C.push(_hc.r, _hc.g, _hc.b); A.push(u); }
      if (i) for (let s = 0; s < N; s++) { const f = k0 + (i - 1) * (N + 1) + s, h = f + N + 1; I.push(f, f + 1, h, h, f + 1, h + 1); } });
    const z = E.at(-1), y = E.at(-2), f = P.length / 3, l = Math.hypot(z[0] - y[0], z[1] - y[1], z[2] - y[2]) || 1, m = z[3] * 2.4; P.push(z[0] + (z[0] - y[0]) / l * m, z[1] + (z[1] - y[1]) / l * m, z[2] + (z[2] - y[2]) / l * m); Q.push((z[0] - y[0]) / l, (z[1] - y[1]) / l, (z[2] - y[2]) / l); C.push(hc[2].r, hc[2].g, hc[2].b); A.push(1); for (let s = 0; s < N; s++) I.push(f - N - 1 + s, f - N + s, f);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); return g;
}
// Al humillar baja el cuello entero desde la cruz y la cara se queda a plomo: el hocico va por delante, no bajo el pecho
const HU = [1.15, 0.15, -0.75];
// Y se estira: la base del cuello baja y va hacia atrás y el resto se alarga, para que de la cruz a la nuca quede una línea tendida y no una bola
const DES = { neck: [0, -0.11, -0.05], neck2: [0, 0.02, 0.05] };
export class BullModel {
  constructor(models, scene) {
    this.rig = new Rig(BULL); this.group = this.rig.group; this.mat = bullMaterial(); this.mesh = this.rig.mesh(models.bodyLo, this.mat); this.geos = models; this.matP = bullMaterial(this.mat.userData.u);
    this.hornMat = astaMaterial(); this.horns = []; this.fijos = [];
    const em = new THREE.MeshStandardMaterial({ color: '#0a0605', roughness: 0.06 }); for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 14), em); e.position.set(s * 0.1055, 1.282, 1.083); this.rig.attach('head', e); this.fijos.push(e);
      for (const [r, y0, y1, up] of [[0.0272, 0, 1.12, 1], [0.0268, 0, 0.82, -1]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 10, 0, TAU, y0, y1), this.parp ||= new THREE.MeshStandardMaterial({ color: '#0c0a09', roughness: 0.6, side: 2 })); l.position.copy(e.position); l.quaternion.setFromUnitVectors(v(0, 1, 0), v(s * -0.12, up, -0.18).normalize()); this.rig.attach('head', l); this.fijos.push(l); } } // párpados: el globo queda dentro de la cuenca
    this.suelo = new Suelo(this.rig, models.bodyLo); this.steps = []; this.sticks = []; this.stickGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.68, 6); const r = rng(4), pal = ['#e8e4da', '#c9202c', '#e6b32a', '#2a7a3c', '#2c55a8', '#e8e4da'];
    for (let i = 0; i < 6; i++) { const s = new THREE.Group(), m = new THREE.Mesh(this.stickGeo, new THREE.MeshStandardMaterial({ color: pal[i >> 1], roughness: 0.9 })); m.position.y = 0.34; m.castShadow = true; const n = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ color: pal[(i >> 1) + 1], roughness: 1, side: 2 }), 46); const M = new THREE.Matrix4(); for (let q = 0; q < 46; q++) { M.makeRotationFromEuler(new THREE.Euler(r(), r() * 6, r())); M.setPosition((r() - 0.5) * 0.03, 0.06 + q * 0.0125, (r() - 0.5) * 0.03); n.setMatrixAt(q, M); } s.add(m, n); s.position.set((i % 2 ? 1 : -1) * (0.1 + (i >> 1) * 0.03), 1.366 - (i >> 1) * 0.014, 0.5 - (i >> 1) * 0.055); s.visible = false; s.userData.t = 9; this.rig.attach('chest', s); this.sticks.push(s); }
    this.s = { ph: 0, v: 0, low: 0, yaw: 0, turn: 0, toss: 0, down: 0, breath: 0, t: 0, w: [1, 0, 0], tail: 0, tailV: 0 };
    if (scene) scene.add(this.group);
  }
  // Pelo con volumen: capas finas sobre la piel, solo cuando la cámara está lo bastante cerca para verlo
  pelaje(n) {
    if (n === this.nPelo) return; this.nPelo = n; if (!n) { if (this.pelos) this.pelos.visible = false; return; }
    if (!this.pelos) { this.viste(this.geos.body); const b = this.geos.body, g = new THREE.InstancedBufferGeometry(); g.setIndex(b.index); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); this.pelos = this.rig.mesh(g, this.matP); this.pelos.castShadow = false; this.pelos.receiveShadow = true; }
    const g = this.pelos.geometry; g.setAttribute('capa', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (n - i) / n), 1)); g.instanceCount = n; this.pelos.visible = true;
  }
  detalle(alto) { const g = alto ? this.geos.body : this.geos.bodyLo; this.viste(g); this.mesh.geometry = g; }
  // Da a la malla la forma de este toro. Guarda la original (p0), que es la que siguen el pelo y las manchas
  viste(g) {
    const u = g.userData; if (!this.lam || u.lam === this.lam) return; u.lam = this.lam; const W = this.lam.W, pa = g.attributes.position, na = g.attributes.normal, P = pa.array, N = na.array; if (!u.p0) { u.p0 = P.slice(); u.n0 = N.slice(); g.setAttribute('p0', new THREE.BufferAttribute(u.p0, 3)); }
    const p0 = u.p0, n0 = u.n0, o = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], e = 2e-3; for (let i = 0; i < P.length; i += 3) {
      const x = p0[i], y = p0[i + 1], z = p0[i + 2], nx = n0[i], ny = n0[i + 1], nz = n0[i + 2]; W(x, y, z, o); P[i] = o[0]; P[i + 1] = o[1]; P[i + 2] = o[2]; W(x + e, y, z, a); W(x, y + e, z, b); W(x, y, z + e, c); for (let k = 0; k < 3; k++) { a[k] -= o[k]; b[k] -= o[k]; c[k] -= o[k]; }
      const X = (b[1] * c[2] - b[2] * c[1]) * nx + (c[1] * a[2] - c[2] * a[1]) * ny + (a[1] * b[2] - a[2] * b[1]) * nz, Y = (b[2] * c[0] - b[0] * c[2]) * nx + (c[2] * a[0] - c[0] * a[2]) * ny + (a[2] * b[0] - a[0] * b[2]) * nz, Z = (b[0] * c[1] - b[1] * c[0]) * nx + (c[0] * a[1] - c[1] * a[0]) * ny + (a[0] * b[1] - a[1] * b[0]) * nz, l = 127 / (Math.hypot(X, Y, Z) || 1); N[i] = Math.round(X * l); N[i + 1] = Math.round(Y * l); N[i + 2] = Math.round(Z * l);
    } pa.needsUpdate = na.needsUpdate = true;
  }
  // El esqueleto, los ojos y los arponcillos van al mismo sitio que la piel
  forma(b) {
    const L = this.lam = lamina(b), o = [0, 0, 0], W = (p, q = p) => { L.W(p.x, p.y, p.z, o); return q.set(o[0], o[1], o[2]); }; this.W = W; this.rig.remide(W); olvida(); this.viste(this.geos.bodyLo); if (this.mesh.geometry !== this.geos.bodyLo) this.viste(this.mesh.geometry); for (const s of [...this.fijos, ...this.sticks]) W(s.userData.p0 ||= s.position.clone(), s.position);
    this.cuerpo ||= new Cuerpo(this.rig, VOLUMEN); this.cuerpo.ajusta([{ g: this.geos.bodyLo }], W); this.porte = 0.07 + L.L.por; // cuánto baja la cara humillando: el hocico llega a la misma altura con cualquier cuello
    const r = this.rig; if (!r.des) { r.des = Object.entries(DES).map(([k, d]) => { r.b[k].desl = v(...d); return r.b[k]; }); r.corre = 0; } const y = (l) => { r.desliza(l); r.rootOff.set(0, -l * 0.05, 0); r.fk(r.b.root); r.fk(r.b.spine, l * 0.03); r.fk(r.b.chest, l * 0.05); r.fk(r.b.neck, 0.1 + this.porte + l * HU[0]); r.fk(r.b.neck2, 0.08 + l * HU[1]); r.fk(r.b.head, 0.05 + l * HU[2]); return Math.min(r.modelPoint(r.b.head, W(_n.set(0, 1.09, 1.25)), _t).y, r.modelPoint(r.b.head, W(_n.set(0, 1.08, 1.15)), _t).y); }; let a = 0.4, c = 1.5; for (let i = 0; i < 14; i++) { const m = (a + c) / 2; if (y(m) * this.scale > 0.17) a = m; else c = m; } this.baja = a;
  }
  setLook(b) {
    const u = this.mat.userData.u, c = COATS[b.pelaje] || COATS.negro; u.cA.value.set(c[0]); u.cB.value.set(c[1]); u.pat.value = c[2]; this.parp.color.set(c[2] === 2 || c[2] === 3 ? c[1] : c[0]).multiplyScalar(0.7); u.seed.value = (hash(b.nombre) % 97) * 0.137; u.dust.value = 0.15;
    const w = clamp((b.peso - 420) / 220), tr = b.trapio / 100; this.scale = lerp(0.9, 1.05, w * 0.6 + tr * 0.4); this.group.scale.setScalar(this.scale); this.forma(b);
    for (const h of this.horns) { h.parent.remove(h); h.geometry.dispose(); } { const m = new THREE.Mesh(hornGeo(this.lam.astas, this.lam.tono), this.hornMat); m.castShadow = true; this.rig.attach('head', m); this.horns = [m]; this.suelo.ajusta(this.lam.W, m.geometry); const c = this.W(_n.set(-0.03, 1.21, 0.18)), n = this.W(_t.set(0, 1.44, 0.835)); this.cruz = v(c.x, this.suelo.cima(c.x, c.z), c.z); this.nuca = v(0, this.suelo.cima(0, n.z), n.z); } this.setSticks(0);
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
    const nod0 = Math.sin(ph + 2.4) * 0.09 * g + Math.sin(ph * 2 + 1) * 0.035 * wk * mv, L = s.low * vivo * this.baja, hy = s.yaw * vivo - 0.62 * Vl * (1 - clamp(st.tira || 0)), nod = nod0 + D * vivo * (-0.16 + 0.05 * Math.sin(s.t * 1.7)) + est * 0.05 * Math.sin(s.t * 37);
    r.desliza(L); r.fk(b.neck, 0.1 + this.porte * (1 - D) + L * HU[0] - s.toss * 0.5 + nod, hy * 0.3 + s.turn * 0.05, 0); r.fk(b.neck2, 0.08 + L * HU[1] - s.toss * 0.4 + nod * 0.4, hy * 0.35, hy * 0.1 * vivo - 0.2 * Vl); { const e = this.oreja = (this.oreja || 0) * 0.96 + (Math.sin(s.t * 1.3) * Math.sin(s.t * 3.7) > 0.72 ? 0.04 : 0), al = 0.25 * mv + 0.3 * L; for (const k of [1, -1]) r.fk(b[k > 0 ? 'earL' : 'earR'], 0, k * (al + e * (k > 0 ? 0.5 : 0.2)), k * (-0.1 + e * 0.3)); } r.fk(b.head, 0.05 + L * HU[2] - s.toss * 0.5 + Math.sin(s.t * 0.8) * 0.03 * idle, hy * 0.3 + Math.sin(s.t * 0.37) * 0.08 * idle * (1 - L), s.toss * 0.25 - 0.25 * Vl);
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
  solidos() {
    const k = this.scale, L = this.lam, H = this.astS ||= Array.from({ length: 6 }, () => ({ a: v(0, 0, 0), b: v(0, 0, 0), r: 0 })), b = this.cuerpo.pon(k);
    L.astas.forEach((P, s) => [[3, 13], [13, 22], [22, 30]].forEach(([m, n], i) => { const c = H[s * 3 + i]; this.punto('head', _t.set(...P[m]), c.a); this.punto('head', _t.set(...P[n]), c.b); c.r = P[m][3] * k + 0.016; c.punta = H[s * 3 + 2].b; })); this.sol ||= [...b, ...H]; return this.sol;
  }
  nosePoint(out) { return this.point('head', _n.set(0, 1.14, 1.27), out); }
  point(bone, rest, out) { return this.punto(bone, this.W(rest, _w), out); } // rest: sitio en la malla base
  punto(bone, rest, out) { this.rig.modelPoint(this.rig.b[bone], rest, out); return this.group.localToWorld(out); } // rest: ya con la forma de este toro
}
Object.assign(BullModel.prototype, Caida);
// Volumen del toro para la tela: [hueso, punto, hueso, punto, huesos cuya piel mide, aire]
const VOLUMEN = [['root', v(0, 0.9, -0.58), 'root', v(0, 0.91, -0.22), ['root'], 0.014], ['spine', v(0, 0.91, -0.2), 'chest', v(0, 0.92, 0.16), ['spine'], 0.014, undefined, 0.035], ['chest', v(0, 0.92, 0.16), 'chest', v(0, 0.95, 0.5), ['chest'], 0.014], ['neck', v(0, 1.05, 0.5), 'neck2', v(0, 1.18, 0.72), ['neck'], 0.014], ['neck2', v(0, 1.18, 0.72), 'head', v(0, 1.27, 0.92), ['neck2'], 0.014], ['head', v(0, 1.25, 0.97), 'head', v(0, 1.12, 1.22), ['head'], 0.012],
  ['tail1', v(0, 0.97, -0.71), 'tail2', v(0, 0.79, -0.75), ['tail1'], 0.01], ['tail2', v(0, 0.79, -0.75), 'tail4', v(0, 0.47, -0.755), ['tail2', 'tail3'], 0.01], ...[1, -1].flatMap((s) => { const l = s > 0 ? 'L' : 'R', p = (x, y, z) => v(s * x, y, z); return [['ear' + l, p(0.15, 1.31, 0.9), 'ear' + l, p(0.26, 1.32, 0.9), ['ear' + l], 0.008],
    ['shoulder' + l, p(0.17, 0.86, 0.42), 'forearm' + l, p(0.2, 0.57, 0.375), ['shoulder' + l], 0.012], ['forearm' + l, p(0.2, 0.57, 0.375), 'cannonF' + l, p(0.2, 0.3, 0.41), ['forearm' + l], 0.012], ['cannonF' + l, p(0.2, 0.3, 0.41), 'hoofF' + l, p(0.2, 0.105, 0.4), ['cannonF' + l], 0.012], ['hoofF' + l, p(0.2, 0.09, 0.42), 'hoofF' + l, p(0.2, 0.03, 0.45), ['hoofF' + l], 0.012],
    ['thigh' + l, p(0.15, 0.88, -0.43), 'shin' + l, p(0.19, 0.6, -0.36), ['thigh' + l], 0.012], ['shin' + l, p(0.19, 0.6, -0.36), 'cannonH' + l, p(0.19, 0.4, -0.63), ['shin' + l], 0.012], ['cannonH' + l, p(0.19, 0.4, -0.63), 'hoofH' + l, p(0.19, 0.105, -0.615), ['cannonH' + l], 0.012], ['hoofH' + l, p(0.19, 0.09, -0.6), 'hoofH' + l, p(0.19, 0.03, -0.56), ['hoofH' + l], 0.012]]; })];
const ARRIBA = v(0, 1, 0), _w = v(0, 0, 0), _t = v(0, 0, 0), _n = v(0, 0, 0), _q = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), X = v(1, 0, 0), FWD = v(0, 0, 1), BACK = v(0, 0, -1);
