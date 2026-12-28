// Entrada unificada: teclado configurable, ratón y táctil. Todo acaba en sim.input y dir.accion().
import { SUERTES } from './data.js';
export class Entrada {
  constructor(app) {
    this.app = app; this.k = new Set(); this.joy = { x: 0, y: 0 }; this.hold = false; this.raton = false; this.arriba = 0; this.correr = false; this.tactil = matchMedia('(pointer:coarse)').matches; this.pt = new Map(); const c = app.engine.r.domElement;
    addEventListener('keydown', (e) => { if (this.captura) { e.preventDefault(); this.captura(e.code); return; } if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if (!app.dir) return app.ui.tecla(e); this.uso(false); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.k.add(e.code); this.pulsa(e.code); });
    addEventListener('keyup', (e) => this.k.delete(e.code)); addEventListener('blur', () => this.suelta());
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => { this.pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { c.setPointerCapture(e.pointerId); } catch { /* puntero ya liberado */ } if (e.pointerType === 'mouse') { this.uso(false); if (e.button === 0 && app.dir) { this.raton = true; app.dir.accion('citar', true); } } else this.uso(true); });
    const fin = (e) => { this.pt.delete(e.pointerId); if (e.pointerType === 'mouse') this.raton = false; }; c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin);
    c.addEventListener('pointermove', (e) => { const p = this.pt.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (app.dir && e.pointerType === 'mouse' && !(e.buttons & 2)) return; app.gira(dx, dy); });
  }
  uso(t) { if (this.tactil !== t) { this.tactil = t; this.app.ui.modoTactil(t); } }
  suelta() { this.k.clear(); this.hold = this.raton = this.correr = false; this.joy.x = this.joy.y = 0; this.arriba = 0; }
  get T() { return this.app.save.ajustes.teclas; }
  pulsa(code) {
    const T = this.T, D = this.app.dir; if (code === T.pausa) return this.app.pausa(); if (this.app.pausado) return; if (code === T.camara) return this.app.camara(); if (code === T.repeticion) return D.fase === 'fin' ? D.verMejor() : D.verRep(8, 0); if (code === T.tercio) return D.tercio(); if (code === T.burladero) return D.burladero(); if (code === T.citar) return D.accion('citar', true); const s = Object.keys(SUERTES).find((x) => T[x] === code && SUERTES[x].t === D.sim.tool); if (s) D.accion(s, true);
  }
  aplica(D) {
    const S = D.sim, I = S.input, T = this.T, k = (a, b) => this.k.has(T[a]) || (b && this.k.has(b)); if (D.auto) return; let x = (k('derecha', 'ArrowRight') ? 1 : 0) - (k('izquierda', 'ArrowLeft') ? 1 : 0) + this.joy.x, y = (k('arriba', 'ArrowUp') ? 1 : 0) - (k('abajo', 'ArrowDown') ? 1 : 0) + this.joy.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const E = this.app.engine; let fx = E.camAt.x - E.camPos.x, fz = E.camAt.z - E.camPos.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl; I.mx = -fz * x + fx * y; I.mz = fx * x + fz * y; const a = S.T.act, ks = a && this.k.has(T[a]); I.hold = k('citar') || this.hold || this.raton || !!ks; I.run = k('correr') || this.correr || k('correr', 'ShiftRight'); this.arriba = Math.max(0, this.arriba - 1 / 60); I.up = y > 0.55 || this.arriba > 0;
    I.side = Math.abs(x) > 0.4 ? Math.sign((-fz * Math.cos(S.T.h) - fx * Math.sin(S.T.h)) * x) || 0 : 0; I.sigue = I.hold ? a : null;
  }
}
