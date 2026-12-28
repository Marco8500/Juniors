import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion;

export async function loadModel(url) {
  let b = null; if (import.meta.env?.PROD && typeof DecompressionStream !== 'undefined') try { const z = await fetch(url + '.gz'); if (z.ok) { b = await z.arrayBuffer(); if (new Uint8Array(b, 0, 2)[0] === 0x1f) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); if (new DataView(b).getUint32(0, true) > 65535) b = null; } } catch { b = null; }
  if (!b) { const r = await fetch(url); if (!r.ok) throw new Error(`No se pudo cargar ${url} (${r.status})`); b = await r.arrayBuffer(); }
  const L = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))), o = 4 + L, out = {};
  for (const m of head) { let hecho = null; Object.defineProperty(out, m.name, { enumerable: true, get: () => hecho || (hecho = arma(m)) }); } // cada malla se prepara la primera vez que hace falta
  function arma(m) {
    const q = new Uint16Array(b, o + m.p, m.n * 3), p = new Float32Array(m.n * 3);
    for (let i = 0; i < p.length; i++) p[i] = m.lo[i % 3] + (q[i] / 65535) * (m.hi[i % 3] - m.lo[i % 3]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const n4 = new Int8Array(b, o + m.nr, m.n * 4), n3 = new Int8Array(m.n * 3); for (let i = 0; i < m.n; i++) { n3[i * 3] = n4[i * 4]; n3[i * 3 + 1] = n4[i * 4 + 1]; n3[i * 3 + 2] = n4[i * 4 + 2]; }
    g.setAttribute('normal', new THREE.BufferAttribute(n3, 3, true));
    const ao = new Uint8Array(m.n); for (let i = 0; i < m.n; i++) ao[i] = Math.max(0, n4[i * 4 + 3]) * 2; g.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true));
    if (m.uv !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, o + m.uv, m.n * 2), 2, true));
    if (m.c !== undefined) g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b, o + m.c, m.n * 4), 4, true));
    if (m.m) { g.morphTargetsRelative = true; g.morphAttributes.position = []; g.morphAttributes.normal = []; g.userData.morfos = m.m.map((x) => x.k); for (const x of m.m) { const ix = new Uint16Array(b, o + x.i, x.n), d = new Int16Array(b, o + x.d, x.n * 3), q = new Int8Array(b, o + x.q, x.n * 3), P = new Float32Array(m.n * 3), N = new Float32Array(m.n * 3); for (let i = 0; i < x.n; i++) for (let a = 0; a < 3; a++) { P[ix[i] * 3 + a] = (d[i * 3 + a] / 32767) * x.s; N[ix[i] * 3 + a] = (q[i * 3 + a] / 127) * 2; } g.morphAttributes.position.push(new THREE.Float32BufferAttribute(P, 3)); g.morphAttributes.normal.push(new THREE.Float32BufferAttribute(N, 3)); } }
    if (m.j !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, o + m.j, m.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b, o + m.w, m.n * 4), 4, true)); }
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o + m.i, m.t), 1)); return g;
  }
  return out;
}
const _q = new Q(), _q2 = new Q(), _m = new THREE.Matrix4(), _a = new V(), _b = new V(), _c = new V();
function basis(dir, pole, out) { // orienta Y según dir y Z hacia pole
  _a.copy(dir).normalize(); _b.copy(pole).addScaledVector(_a, -pole.dot(_a)); if (_b.lengthSq() < 1e-8) _b.set(0, 0, 1).addScaledVector(_a, -_a.z); _b.normalize(); _c.crossVectors(_a, _b);
  return out.setFromRotationMatrix(_m.makeBasis(_c, _a, _b));
}
export class Rig {
  constructor(def) {
    this.group = new THREE.Group(); this.b = {}; this.list = []; const inv = [];
    for (const [name, parent, head] of def) {
      const bone = new THREE.Bone(); bone.name = name; const p = this.b[parent], h = new V(...head), off = p ? h.clone().sub(p.rest) : h.clone();
      const e = { name, bone, parent: p, rest: h, off, q: new Q(), mq: new Q(), mp: new V() }; bone.position.copy(off); (p ? p.bone : this.group).add(bone); this.b[name] = e; this.list.push(e); inv.push(new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z));
    }
    this.skel = new THREE.Skeleton(this.list.map((e) => e.bone), inv); this.rootOff = new V();
  }
  mesh(geo, mat, shadow = true) { const m = new THREE.SkinnedMesh(geo, mat); m.bind(this.skel, new THREE.Matrix4()); m.boundingSphere = ESF; m.castShadow = shadow; m.receiveShadow = true; this.group.add(m); return m; }
  // Cinemática directa de un hueso. rot en espacio local.
  fk(e, x = 0, y = 0, z = 0) { e.q.setFromEuler(_e.set(x, y, z, 'YXZ')); return this.up(e); }
  up(e) { const p = e.parent; if (p) { e.mq.copy(p.mq).multiply(e.q); e.mp.copy(e.off); if (e.desl) e.mp.addScaledVector(e.desl, this.corre); e.mp.applyQuaternion(p.mq).add(p.mp); } else { e.mq.copy(e.q); e.mp.copy(e.off).add(this.rootOff); } return e; }
  // Articulaciones que además de girar se deslizan (el cuello del toro al humillar): v es cuánto del recorrido
  desliza(v) { if (!this.des) return; this.corre = v; for (const e of this.des) e.bone.position.copy(e.off).addScaledVector(e.desl, v); }
  // Orienta un hueso en espacio de modelo
  aim(e, restDir, restPole, dir, pole) { basis(restDir, restPole, _q); basis(dir, pole, _q2); e.mq.copy(_q2).multiply(_q.invert()); if (e.parent) { e.q.copy(e.parent.mq).invert().multiply(e.mq); e.mp.copy(e.off).applyQuaternion(e.parent.mq).add(e.parent.mp); } else e.q.copy(e.mq); return e; }
  // IK de dos huesos: a -> b -> objetivo
  ik(a, b, tipRest, target, restPole, pole) {
    this.up(a); const l1 = b.off.length(), tr = _t1.copy(tipRest).sub(b.rest), l2 = tr.length(), d = _t2.copy(target).sub(a.mp); let L = d.length(); L = Math.min(Math.max(L, Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.9995); d.normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c)); const pl = _t3.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    const up = _t4.copy(d).multiplyScalar(c).addScaledVector(pl, s); const k = _t5.copy(a.mp).addScaledVector(up, l1), tip = _t6.copy(a.mp).addScaledVector(d, L);
    this.aim(a, b.off, restPole, up, pole); this.aim(b, tr, restPole, _t7.copy(tip).sub(k), pole);
  }
  commit() { for (const e of this.list) e.bone.quaternion.copy(e.q); this.list[0].bone.position.copy(this.list[0].mp); }
  attach(name, obj) { const e = this.b[name]; const g = new THREE.Group(); g.position.copy(e.rest).negate(); g.add(obj); e.bone.add(g); (this.pegas ||= []).push([g, e]); return obj; }
  // Lleva las articulaciones a otras proporciones: W(punto original, destino)
  remide(W) { this.list.forEach((e, i) => { W(e.r0 ||= e.rest.clone(), e.rest); e.off.copy(e.rest); if (e.parent) e.off.sub(e.parent.rest); e.bone.position.copy(e.off); this.skel.boneInverses[i].makeTranslation(-e.rest.x, -e.rest.y, -e.rest.z); }); this.pegas = (this.pegas || []).filter(([g, e]) => g.children.length && g.position.copy(e.rest).negate()); }
  modelPoint(e, restPoint, out) { return out.copy(restPoint).sub(e.rest).applyQuaternion(e.mq).add(e.mp); }
  save(a, o) { const p = this.group.position; a[o++] = p.x; a[o++] = p.y; a[o++] = p.z; this.group.quaternion.toArray(a, o); o += 4; const r = this.list[0].bone.position; a[o++] = r.x; a[o++] = r.y; a[o++] = r.z; a[o++] = this.corre || 0; for (const e of this.list) { e.bone.quaternion.toArray(a, o); o += 4; } return o; }
  load(a, b, t, o) { const L = (i) => a[i] + (b[i] - a[i]) * t; this.group.position.set(L(o), L(o + 1), L(o + 2)); o += 3; const sq = (q) => { q.fromArray(a, o); _q.fromArray(b, o); q.slerp(_q, t); o += 4; }; sq(this.group.quaternion); this.list[0].bone.position.set(L(o), L(o + 1), L(o + 2)); o += 3; this.desliza(L(o)); o++; for (const e of this.list) sq(e.bone.quaternion); return o; }
  get size() { return 11 + this.list.length * 4; }
}
const ESF = new THREE.Sphere(new V(0, 0.95, 0.1), 2.1); // envolvente holgada: lo que queda fuera de cámara no se dibuja
const _e = new THREE.Euler(), _t1 = new V(), _t2 = new V(), _t3 = new V(), _t4 = new V(), _t5 = new V(), _t6 = new V(), _t7 = new V();
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrapPi = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
