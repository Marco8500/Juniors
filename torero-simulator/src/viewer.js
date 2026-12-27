import * as THREE from 'three';
import { loadModel } from './rig.js'; import { BullModel } from './bull.js'; import { ToreroModel } from './torero.js'; import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
const q = new URLSearchParams(location.search), R = new THREE.WebGLRenderer({ antialias: true }); R.setSize(innerWidth, innerHeight); document.body.append(R.domElement); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true;
const S = new THREE.Scene(); S.background = new THREE.Color('#9aa3ad'); S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture; S.environmentIntensity = 0.5; const L = new THREE.DirectionalLight('#fff2dd', 3); L.position.set(4, 6, 5); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0005; L.shadow.normalBias = 0.02; S.add(L);
const G = new THREE.Mesh(new THREE.CircleGeometry(20, 40), new THREE.MeshStandardMaterial({ color: '#b98a50' })); G.rotation.x = -Math.PI / 2; G.receiveShadow = true; S.add(G);
const C = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 100), bm = await loadModel('/models/bull.bin'), mm = await loadModel('/models/man.bin');
window.shot = (o) => {
  S.clear(); S.add(L, G); if (o.bull) { const b = new BullModel(bm, S); b.setLook({ nombre: 'Prueba', pelaje: 'negro', peso: 540, trapio: 80, musculatura: 70, encornadura: 'astifino', ...o.bull }); for (let i = 0; i < 90; i++) b.update({ x: 0, z: 0, h: 0, v: 0, turn: 0, low: 0, yaw: 0, ...o.bs }, 1 / 60); if (o.bx) b.group.position.set(...o.bx); }
  if (o.man) { const t = new ToreroModel(mm, S); t.dress({ traje: '#7a1420', bordado: '#d9a441', ...o.man }); t.setTool(o.tool || 'none'); for (let i = 0; i < 100; i++) t.update({ x: 0, z: 0, h: 0, v: 0, ...o.ms }, 1 / 60); }
  C.position.set(...o.cam); C.lookAt(...(o.at || [0, 1, 0])); C.fov = o.fov || 30; C.updateProjectionMatrix(); R.render(S, C); return R.info.programs.length;
}; window.ready = 1;
