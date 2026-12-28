import * as THREE from 'three';
// Palillo de la muleta y los dos estoques: el de ayuda (vara redonda de madera) y el de matar (acero curvado en la punta)
const M = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const pon = (g, geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; g.add(m); return m; };
const torno = (L, n = 14) => new THREE.LatheGeometry(L.map(([r, y]) => new THREE.Vector2(r, y)), n);
let mat; const mats = () => mat ||= { madera: M('#8a5a2e', 0.5), clara: M('#c79a62', 0.55), acero: M('#dfe4ea', 0.17, 1), laton: M('#c79a45', 0.32, 0.9), rojo: M('#8e1220', 0.85) };
export const LP = 0.6; // largo del palillo
export function palillo() {
  const g = new THREE.Group(), m = mats(), h = LP / 2; pon(g, torno([[0.0001, -h - 0.035], [0.0105, -h - 0.03], [0.0135, -h - 0.018], [0.0112, -h - 0.004], [0.0128, -h + 0.03], [0.0128, -h + 0.075], [0.0098, -h + 0.09], [0.0118, -h + 0.098], [0.0088, -h + 0.108], [0.0082, h - 0.02], [0.0075, h + 0.004], [0.0001, h + 0.006]]), m.madera);
  pon(g, torno([[0.0104, 0], [0.0128, 0.003], [0.0128, 0.013], [0.0104, 0.016]]), m.laton, -h + 0.106); for (const s of [1, -1]) { const a = pon(g, new THREE.SphereGeometry(0.0085, 10, 8), m.laton, -h + 0.115); a.scale.set(0.9, 1, 0.35); a.position.x = s * 0.0185; } // palomilla que aprieta la tela
  pon(g, new THREE.ConeGeometry(0.0036, 0.034, 8), m.acero, h + 0.02); const t = new THREE.MeshStandardMaterial({ color: '#b01018', roughness: 0.7 }); g.userData.funda = t; pon(g, torno([[0.0088, -h + 0.124], [0.0138, -h + 0.128], [0.0131, -0.05], [0.0141, 0.07], [0.0132, h - 0.02], [0.009, h - 0.012]], 12), t); return g;
}
const puño = (g, m) => { pon(g, torno([[0.0001, -0.098], [0.0105, -0.095], [0.0172, -0.086], [0.019, -0.077], [0.0168, -0.066], [0.0102, -0.058], [0.0098, -0.05], [0.0122, -0.03], [0.0126, -0.008], [0.0104, 0.018], [0.0104, 0.03]], 18), m.rojo); // la bola y la empuñadura, forradas de rojo
  for (let i = 0; i < 6; i++) { const a = pon(g, new THREE.TorusGeometry(0.0122, 0.0013, 5, 16), m.rojo, -0.046 + i * 0.0125); a.rotation.set(Math.PI / 2, 0.12, 0); } const c = pon(g, new THREE.CapsuleGeometry(0.0055, 0.088, 4, 10), m.acero, 0.036); c.rotation.z = Math.PI / 2; const o = pon(g, new THREE.TorusGeometry(0.021, 0.0035, 6, 16, Math.PI * 1.15), m.acero, 0.03); o.position.x = 0.024; o.rotation.z = -Math.PI * 0.55; pon(g, new THREE.CylinderGeometry(0.0085, 0.0115, 0.022, 12), m.acero, 0.046); };
export function estoques() {
  const g = new THREE.Group(), m = mats(), ay = new THREE.Group(), ma = new THREE.Group(); puño(ay, m); puño(ma, m); pon(ay, torno([[0.0068, 0.05], [0.0066, 0.4], [0.0056, 0.86], [0.004, 0.868], [0.0001, 0.87]], 12), m.clara);
  const b = new THREE.CylinderGeometry(1, 1, 0.86, 8, 30), P = b.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getY(i) / 0.86 + 0.5, q = Math.min(1, (1 - u) * 14), k = Math.max(0, (u - 0.62) / 0.38), x = P.getX(i), z = P.getZ(i); P.setXYZ(i, x * (0.0098 - 0.0048 * u) * q, 0.05 + u * 0.86 - k * k * 0.012, z * (0.0031 - 0.0012 * u) * (Math.abs(x) < 0.3 ? 0.55 : 1) * q - 0.052 * k * k); } b.computeVertexNormals(); pon(ma, b, m.acero); // hoja con canal y muerte (la curva de la punta)
  g.add(ay, ma); g.matar = (x) => { ma.visible = x; ay.visible = !x; g.kill = x; }; g.matar(false); return g;
}
