import './estilo.css';
import * as THREE from 'three';
import { Engine, Replay, detectQuality, mideHz, esMovil, QUALITY } from './engine.js';
import { caballoMaterials, texturasListas } from './materials.js';
import { setPublico } from './plaza.js';
import { loadModel, damp, clamp, smooth, lerp } from './rig.js';
import { BullModel } from './bull.js';
import { ToreroModel } from './torero.js';
import { Audio } from './audio.js';
import { DireccionLidia } from './lidia.js';
import { Entrada } from './input.js';
import { cargar, guardar } from './save.js';
import { PLAZAS, TOREROS, GANADERIAS, by, crearToro } from './data.js';
import { semilla } from './sim.js';
import { UI } from './ui.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), espera = (ms) => new Promise((r) => setTimeout(r, ms)), pinta = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const CAMS = ['tercera', 'lateral', 'tele', 'cercana', 'panoramica', 'primer', 'toro', 'cine'];

class App {
  constructor() { this.save = cargar(); this.audio = new Audio(); this.audio.setVol(this.save.ajustes.vol); this.dir = null; this.vit = { modo: 'menu', t: 0, yaw: 0, pitch: 0 }; this.cola = []; this.fotos = new Map(); this.pausado = false; }
  progreso(k, t) { const c = document.getElementById('carga'); if (!c) return; c.querySelector('i').style.transform = `scaleX(${k})`; if (t) c.querySelector('p').textContent = t; }
  async init() { if (document.querySelector('script[data-nf-variant]')) document.body.classList.add('insignia');
    const cv = document.getElementById('ruedo'); try { this.engine = new Engine(cv); } catch (e) { this.progreso(0, 'Este navegador no puede iniciar WebGL. Prueba con Chrome, Edge o Firefox actualizados.'); throw e; }
    const E = this.engine, A = this.save.ajustes; const qs = new URLSearchParams(location.search); let q = qs.has('calidad') ? clamp(+qs.get('calidad') | 0, 0, 3) : A.calidad; this.detectada = detectQuality(E.r.getContext()); const libre = q === null || q === undefined, R = A.ritmo; if (libre) q = Math.min(this.detectada, A.auto && R ? R.q : 9); E.hz = await mideHz(); E.setQuality(q); E.auto = A.auto; if (A.auto && R && R.q === q) E.escala(clamp(R.e | 0, 0, 5)); E.onRitmo = () => { A.ritmo = { q: E.q.level, e: E.esc }; this.guarda(); }; E.modo = A.camara;
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ui?.aviso('Se ha perdido el contexto gráfico. Recargando…'); guardar(this.save, true); setTimeout(() => location.reload(), 1500); });
    this.progreso(0.12, 'Abriendo la puerta de cuadrillas'); const m = {}; let n = 0; await Promise.all(['bull', 'man', 'horse', 'publico'].map(async (k) => { m[k] = await loadModel(`/models/${k}.bin`); this.progreso(0.12 + 0.36 * (++n / 4)); })); setPublico(m.publico); this.progreso(0.5, 'Vistiendo a los toreros'); await pinta();
    this.m = m; this.bull = new BullModel(m.bull, E.scene); this.tor = new ToreroModel(m.man, E.scene); this.peon = new ToreroModel(m.man, E.scene); this.peones = [this.peon, new ToreroModel(m.man, E.scene), new ToreroModel(m.man, E.scene)]; this.picador = new ToreroModel(m.man, E.scene, { cloths: false, montera: 'castoreno' }); E.onQ = (q) => { this.bull.detalle(q >= 2); this.tor.detalle(q >= 2); this.peones.forEach((x) => x.detalle(q >= 2, false)); this.picador.detalle(q >= 2, false); }; E.onQ(E.q.level); this.peon.dress({ traje: '#1f2f52', bordado: '#c9ccd2', barba: 0.5, rostro: 'recio', peinado: 'ondulado', piel: 2, capote: '#c2185b', capoteVuelta: '#d6a32a' }); this.peones[1].dress({ traje: '#5a1230', bordado: '#c9ccd2', barba: 0.2, rostro: 'afilado', piel: 1, altura: 1.78, constitucion: 'delgado', capote: '#c2185b', capoteVuelta: '#d6a32a' }); this.peones[2].dress({ traje: '#1f3d2c', bordado: '#1c1a1c', barba: 0.75, rostro: 'veterano', pelo: 'canoso', piel: 1, altura: 1.72, constitucion: 'fuerte', capote: '#c2185b', capoteVuelta: '#d6a32a' }); this.picador.dress({ traje: '#6b4a1e', bordado: '#d9a441', constitucion: 'fuerte', medias: '#c9bfa6', barba: 0.7, rostro: 'veterano', pelo: 'canoso' });
    this.montura(); this.ocultarExtras(); this.replay = new Replay(this.bull, this.tor); this.progreso(0.62, 'Regando el albero'); await pinta();
    this.toroMenu = crearToro('victorino', semilla(12)); this.bull.setLook(this.toroMenu); const u = this.save.ultimo; const p0 = by(PLAZAS, qs.get('plaza') || u.plaza) || by(PLAZAS, 'sevilla'); E.setPlaza(p0, E.q.level === 0 ? 'tarde' : 'ocaso'); this.progreso(0.85, 'Abriendo los tendidos'); await pinta();
    this.ui = new UI(this); this.entrada = new Entrada(this); this.ui.modoTactil(this.entrada.tactil); this.vitrina({ modo: 'menu', torero: this.miTorero() }); E.camera(0, { x: 0, z: 0 }, { x: 0, z: 5, h: 0 }, { ...this.camVit(0), corte: true }); await texturasListas(5000); E.r.compile(E.scene, E.cam); E.render(0.016, 0); this.progreso(1); await espera(120); const c = document.getElementById('carga'); c.classList.add('fuera'); setTimeout(() => c.remove(), 900); this.ui.go('inicio');
    addEventListener('visibilitychange', () => { if (document.hidden) { guardar(this.save, true); if (this.dir && !this.pausado && !this.dir.auto) this.pausa(true); this.audio.ctx?.suspend(); } else this.audio.ctx?.resume(); }); addEventListener('pagehide', () => guardar(this.save, true));
    let last = performance.now(); const bucle = (t) => { requestAnimationFrame(bucle); const real = Math.min(0.25, (t - last) / 1000); last = t; try { this.frame(real); } catch (e) { if (!this.err) { this.err = true; console.error(e); this.ui.aviso('Ha ocurrido un error y se ha parado la escena. Vuelve al menú para continuar.'); } } }; requestAnimationFrame(bucle);
  }
  miTorero() { const u = this.save.ultimo.torero; return this.todos().find((t) => t.id === u) || TOREROS[0]; }
  todos() { return [...TOREROS, ...this.save.creados]; }
  guarda(ya) { guardar(this.save, ya); }
  frame(real) {
    const dt = Math.min(real, 0.1), E = this.engine; this.fps = E.fps; if (this.cargando) return; this.contador(real); if (!this.dir && E.sobra && E.auto !== false && E.q.level > 0) { E.setQuality(E.q.level - 1); E.onRitmo(); } if (this.dir) { if (this.pausado) { if (this.repinta-- > 0) E.render(0, 0); return; } this.entrada.aplica(this.dir); this.dir.update(dt, real); this.ui.frame(this.dir); return; }
    if (this.cola.length && this.ui.quiereFotos) this.revela(); this.vitFrame(dt); E.render(dt, real);
  }
  // Contador opcional: fotogramas reales, frecuencia de la pantalla y resolución en uso
  contador(real) { const on = this.save.ajustes.fps; if (!on) { if (this.cF) { this.cF.remove(); this.cF = null; } return; } if (!this.cF) { this.cF = document.createElement('div'); this.cF.className = 'fps'; document.body.append(this.cF); this.cN = this.cT = 0; } this.cN++; this.cT += real; if (this.cT >= 0.5) { const E = this.engine; this.cF.textContent = `${Math.round(this.cN / this.cT)} fps de ${E.hz || 60} · ${E.q.name} ${Math.round(E.scaleDyn * 100)} %`; this.cN = this.cT = 0; } }
  // ---- Escaparate de menús ----
  vitrina(o) {
    const v = this.vit, mm = v.modo !== o.modo; Object.assign(v, { tool: 'none', act: 'posado', toro: null }, o); if (mm) { v.t = 0; v.yaw = 0; v.pitch = 0; this.tor.yaw = null; } const con = ['menu', 'torero', 'creador', 'fin'].includes(v.modo); this.tor.show(con); if (con) { this.tor.dress((o.torero || this.miTorero()).look); this.tor.setTool(v.modo === 'menu' ? 'capote' : v.tool); this.tor.show(true); } this.bull.group.visible = v.modo === 'toro'; if (v.toro) this.bull.setLook(v.toro); this.ocultarExtras(); if (o.plaza) this.pidePlaza(o.plaza, o.hora); }
  pidePlaza(id, hora, ya) { clearTimeout(this.tP); const d = by(PLAZAS, id); const E = this.engine; if (E.plazaD === d && E.hora === (hora || d.hora)) return; const f = () => { E.setPlaza(d, hora); this.ui.velo(false); }; if (ya) return f(); if (E.plazaD !== d) this.ui.velo(true); this.tP = setTimeout(f, 260); }
  gira(dx, dy) { if (this.dir) { const o = this.engine.orbit; o.yaw -= dx * 0.005; o.pitch = clamp(o.pitch + dy * 0.003, -0.25, 0.6); o.idle = 0; } else { const v = this.vit; v.yaw -= dx * 0.009; v.pitch = clamp(v.pitch + dy * 0.003, -0.3, 0.35); v.ult = v.t; } }
  camVit(dt) {
    const v = this.vit, p = innerWidth < innerHeight * 0.95, P = this.engine.plazaD, R = P.r; v.t += dt; let yaw = v.yaw; const des = (tg, D, h, off, fov, a) => { const cx = tg.x + Math.sin(a) * D, cz = tg.z + Math.cos(a) * D, rx = Math.cos(a), rz = -Math.sin(a); const k = p ? 0 : off, down = p ? 0.24 * D * Math.tan(fov * 0.0087) * 2 : 0; return { modo: 'libre', pos: v3(cx - rx * k, tg.y + h, cz - rz * k), at: v3(tg.x - rx * k, tg.y - down, tg.z - rz * k), fov, k: 3.2 }; };
    if (v.modo === 'plaza') { const a = v.t * 0.045 + 0.6 + yaw * 0.6; const h = 8.5 + v.pitch * 14; return { modo: 'libre', pos: v3(Math.sin(a) * (R - 1.5) * P.ex, h, Math.cos(a) * (R - 1.5)), at: v3(-Math.sin(a - (p ? 0 : 0.28)) * R * 0.75, p ? -5.5 : 2.6, -Math.cos(a - (p ? 0 : 0.28)) * R * 0.75), fov: p ? 72 : 56, k: 2 }; }
    if (v.modo === 'toro') return des(v3(0, 0.95, 0), p ? 6.6 : 5.6, 0.35 + v.pitch * 2.4, 0.25, p ? 46 : 36, 0.85 + Math.sin(v.t * 0.13) * 0.25 + yaw);
    if (v.modo === 'creador') { const c = v.foco === 'cara'; return des(v3(0, c ? 1.5 : 0.98, 0), c ? 1.9 : p ? 5.4 : 4.4, 0.12 + v.pitch * 2, c ? -0.36 : -0.85, p ? 38 : 32, 0.35 + yaw); }
    if (v.modo === 'torero') return des(v3(0, 1.08, 0), p ? 4.6 : 3.7, 0.1 + v.pitch * 2, 0, p ? 40 : 33, 0.4 + Math.sin(v.t * 0.2) * 0.1 + yaw);
    return des(v3(0, 1.02, 0), p ? 5 : 4.5, 0.06 + v.pitch * 2, 1.15, p ? 42 : 34, 2.62 + Math.sin(v.t * 0.12) * 0.16 + yaw);
  }
  vitFrame(dt) {
    const v = this.vit, E = this.engine; const c = this.camVit(dt); if (v.modo !== v.camU) { c.corte = true; v.camU = v.modo; } if (['menu', 'torero', 'creador', 'fin'].includes(v.modo)) { const s = v.act; this.tor.update({ x: 0, z: 0, h: ['menu', 'fin'].includes(v.modo) ? 2.35 : 0.1, v: 0, act: s, side: 1, theta: 1.5 + Math.sin(v.t * 0.7) * 0.5, p: 0.45, handY: 0.88 }, dt, [], 0.35); } if (v.modo === 'toro') this.bull.update({ x: 0, z: 0, h: 0, v: 0, turn: 0, low: 0.05 + 0.05 * Math.sin(v.t * 0.5), yaw: 0.5 * Math.sin(v.t * 0.31), toss: 0, paw: Math.sin(v.t * 0.4) > 0.6, tired: 0 }, dt); const C = E.plaza.userData.crowd; C.uEx.value = damp(C.uEx.value, 0.25, 2, dt); E.camera(dt, { x: 0, z: 0 }, { x: 0, z: 1, h: 0 }, c); this.audio.ambiente(6, 0, false);
  }
  // ---- Retratos ilustrativos generados con el propio modelo 3D ----
  foto(o, el) { const key = JSON.stringify(o.look || o); const f = this.fotos.get(key); if (f) { el.style.backgroundImage = `url(${f})`; el.classList.add('ok'); return; } this.cola.push({ o, key, el }); }
  revela() {
    let j; while ((j = this.cola.shift())) { if (j.el.isConnected) break; j = null; } if (!j) return; const ya = this.fotos.get(j.key); if (ya) { j.el.style.backgroundImage = `url(${ya})`; j.el.classList.add('ok'); return; }
    if (!this.est) { const S = new THREE.Scene(); S.background = new THREE.Color('#2a1512'); const k = new THREE.DirectionalLight('#ffe2bd', 3.4); k.position.set(-2, 3, 4); const r = new THREE.DirectionalLight('#ff8a5c', 2.6); r.position.set(3, 2, -3); S.add(k, r); this.est = { S, t: new ToreroModel(this.m.man, S, { cloths: false }), b: new BullModel(this.m.bull, S), c: new THREE.PerspectiveCamera(24, 0.8, 0.1, 30) }; }
    const { S, t, b, c } = this.est, R = this.engine.r, W = 240, H = 300, pr = R.getPixelRatio(), toro = !j.o.look; S.environment = this.engine.env.texture; S.environmentIntensity = 0.55; t.group.visible = !toro; b.group.visible = toro; if (toro) { b.setLook(j.o); for (let i = 0; i < 20; i++) b.update({ x: 0, z: 0, h: 0.62, v: 0, turn: 0, low: 0, yaw: 0 }, 0.05); c.fov = 34; c.position.set(0, 1.5, 6.4); c.lookAt(0, 0.95, 0); } else { t.dress(j.o.look); t.yaw = null; for (let i = 0; i < 24; i++) t.update({ x: 0, z: 0, h: -0.32, v: 0, act: 'posado', p: 0 }, 0.05); const k = t.group.scale.x; c.fov = 15; c.position.set(0, 1.52 * k, 3); c.lookAt(0, 1.47 * k, 0); } c.updateProjectionMatrix(); c.updateMatrixWorld();
    R.setRenderTarget(null); R.setScissorTest(true); const w = Math.min(W, R.domElement.width), h = Math.min(H, R.domElement.height); R.setViewport(0, 0, w / pr, h / pr); R.setScissor(0, 0, w / pr, h / pr); const sh = R.shadowMap.enabled; R.shadowMap.enabled = false; const ex = R.toneMappingExposure; R.toneMappingExposure = 0.95; R.render(S, c); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(R.domElement, 0, R.domElement.height - h, w, h, 0, 0, w, h); R.toneMappingExposure = ex; R.shadowMap.enabled = sh; R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); const url = cv.toDataURL('image/jpeg', 0.86); this.fotos.set(j.key, url); if (this.fotos.size > 160) this.fotos.delete(this.fotos.keys().next().value); j.el.style.backgroundImage = `url(${url})`; j.el.classList.add('ok');
  }
  // ---- Caballo de picar, vara y banderillas en la mano ----
  montura() {
    const S = this.engine.scene, g = this.cabG = new THREE.Group(), std = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), cm = caballoMaterials(), H = this.m.horse; this.cabU = cm.u;
    for (const [k, m] of [['horse', cm.caballo], ['peto', cm.peto], ['silla', cm.cuero]]) { const o = new THREE.Mesh(H[k], m); o.castShadow = o.receiveShadow = true; g.add(o); }
    S.add(g); const mg = this.m.man.montera.clone(); mg.deleteAttribute('skinIndex'); mg.deleteAttribute('skinWeight'); mg.computeBoundingBox(); const mc = mg.boundingBox.getCenter(new THREE.Vector3()); mg.translate(-mc.x, -mc.y, -mc.z); this.mont = new THREE.Mesh(mg, std('#0b0a0a', 0.95)); this.mont.castShadow = true; S.add(this.mont);
    this.vara = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 1, 8), std('#c8a36a', 0.7)); this.vara.castShadow = true; S.add(this.vara); this.pal = ['L', 'R'].map((s, i) => { const x = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.68, 6), std('#e8e4da', 0.9)); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.5, 7), std(i ? '#c9202c' : '#e6b32a', 1)); x.add(m, f); m.castShadow = true; S.add(x); return x; });
  }
  monteraMano(m, dt) { const o = this.mont; o.visible = !!m; if (!m) return; if (m === 'mano') { o.position.copy(this.tor.gR); o.position.y += 0.06; o.rotation.set(0.5, this.tor.yaw, 0.3); this.vyM = 1.2; } else if (o.position.y > 0.07) { this.vyM -= 9.8 * dt; o.position.y = Math.max(0.07, o.position.y + this.vyM * dt); o.position.x += Math.sin(this.tor.yaw) * dt; o.position.z += Math.cos(this.tor.yaw) * dt; o.rotation.x += dt * 5; } else o.rotation.set(0, 0.4, 0); }
  caballo(c) { this.cabG.visible = this.vara.visible = true; this.picador.show(true); this.picador.yaw = null; this.cabG.rotation.y = c.h; }
  picar(c, on, morro, dt) { this.cabU.uT.value += dt * (1 + on * 1.5); this.cabU.uOn.value = damp(this.cabU.uOn.value, on, 4, dt); const e = c.emp || 0, x = c.x + Math.sin(c.an) * e, z = c.z + Math.cos(c.an) * e; this.cabG.position.set(x, 0, z); this.cabG.rotation.z = -0.03 * on * Math.sin(e * 20); this.picador.update({ x: x - Math.sin(c.h) * 0.2, z: z - Math.cos(c.h) * 0.2, y: 0.82, h: c.h, v: 0, act: 'montado', p: on }, dt); const A = this.picador.gR, d = _d.set(-Math.sin(c.an), -0.35, -Math.cos(c.an)); if (on) d.copy(morro).sub(A); d.normalize(); this.vara.scale.y = 2.6; this.vara.position.copy(A).addScaledVector(d, on ? Math.max(0, A.distanceTo(morro) - 1.3) : 0.75); this.vara.quaternion.setFromUnitVectors(UP, d); }
  palos(m) { for (const [i, x] of this.pal.entries()) { x.visible = !!m; if (!m) continue; const g = i ? m.gR : m.gL, y = m.yaw, s = smooth(0.35, 0.78, m.pb || 0); _d.set(Math.sin(y), lerp(1.1, -1, s), Math.cos(y)).normalize(); x.position.copy(g).addScaledVector(_d, 0.24); x.quaternion.setFromUnitVectors(UP, _d); } }
  // Capote doblado sobre las tablas del burladero
  capoteTablas(p, a = 0, look = null) {
    if (!p) { if (this.capT) this.capT.visible = false; return; } if (!this.capT) { const nx = 28, ny = 26, g = new THREE.PlaneGeometry(1, 1, nx, ny), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, v = P.getY(i) + 0.5, s = v * 1.2 - 0.42, w = 0.62 + 0.14 * Math.max(0, s), c = Math.max(0, Math.abs(s) - 0.1), f = Math.sin(u * 19 + s * 1.5) * 0.02 * Math.min(1, c * 5) + 0.02 * Math.min(1, c * 5); P.setXYZ(i, (u - 0.5) * w, 1.385 - c - 0.03 * Math.cos(u * 6.28) * (c > 0.3 ? 1 : 0), Math.abs(s) < 0.1 ? s : Math.sign(s) * (0.125 + f)); } g.computeVertexNormals(); this.capT = new THREE.Group(); for (const side of [THREE.FrontSide, THREE.BackSide]) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ side, roughness: 0.75 })); m.castShadow = side === THREE.FrontSide; m.receiveShadow = true; this.capT.add(m); } this.engine.scene.add(this.capT); }
    this.capT.visible = true; this.capT.position.set(p[0], 0, p[1]); this.capT.rotation.y = a + Math.PI; this.capT.children[1].material.color.set(look?.capote || '#c2185b'); this.capT.children[0].material.color.set(look?.capoteVuelta || '#e2b01c');
  }
  ocultarExtras() { this.capoteTablas(null); this.peones.forEach((x) => x.show(false)); this.picador.show(false); this.cabG.visible = this.vara.visible = false; this.palos(null); this.mont.visible = false; this.tor.swordOff = false; }
  // ---- Partida ----
  async jugar(o) {
    this.ui.telon(true, o.titulo || by(PLAZAS, o.plaza).nombre, o.sub || by(GANADERIAS, o.toro.ganaderia).nombre); await espera(420); this.cargando = true; await pinta(); this.cerrar(); const E = this.engine, P = by(PLAZAS, o.plaza); clearTimeout(this.tP); this.ui.velo(false); if (E.sobra && E.auto !== false && E.q.level > 0) E.setQuality(E.q.level - 1); E.setPlaza(P, o.hora); E.modo = o.ver ? 'cine' : this.save.ajustes.camara; E.orbit.yaw = E.orbit.pitch = 0; E.aBase = undefined; await pinta();
    this.op = o; this.ui.go('ruedo', o); this.entrada.suelta(); this.dir = new DireccionLidia(this, { ...o, plaza: P, dificultad: o.dificultad || this.save.ajustes.dificultad }); this.dir.update(0.016, 0); this.cargando = false; this.pausado = false; await espera(60); this.ui.telon(false);
  }
  cerrar() { if (!this.dir) return; this.dir.destroy(); this.dir = null; this.pausado = false; this.audio.musica(false); }
  salir(a = 'menu', p) { this.cerrar(); this.vit.modo = ''; this.ui.go(a, p); }
  pausa(on = !this.pausado) { if (!this.dir) return; if (this.dir.res && on) return; this.pausado = on; this.entrada.suelta(); this.repinta = 2; this.ui.pausa(on); if (this.audio.ctx) on ? this.audio.ctx.suspend() : this.audio.ctx.resume(); }
  camara() { const E = this.engine, i = CAMS.indexOf(E.modo); E.modo = CAMS[(i + 1) % CAMS.length]; if (!this.dir.auto) { this.save.ajustes.camara = E.modo; this.guarda(); } this.ui.lidia('camara', E.modo); }
}
const _d = v3(0, 0, 0), UP = v3(0, 1, 0);
export { CAMS, QUALITY, esMovil };
const app = window.__torero = new App(); app.init().catch((e) => { console.error(e); app.progreso(0, e.message || 'No se pudo iniciar el juego'); });
