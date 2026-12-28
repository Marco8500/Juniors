// Guardado automático en localStorage, con copia en memoria si el navegador lo bloquea.
import { TECLAS } from './data.js';
const K = 'torero-simulator:v1';
export const nuevo = () => ({ v: 1, creados: [], ajustes: { calidad: null, auto: true, vol: { general: 0.8, musica: 0.55, publico: 0.75, efectos: 0.85 }, teclas: { ...TECLAS }, repAuto: true, dificultad: 'matador', camara: 'tercera', vistaMatar: 'tercera', guia: true, vibra: true, barrido: true, zurdo: false }, carrera: null, feria: null, stats: { faenas: 0, orejas: 0, rabos: 0, puertas: 0, cogidas: 0, pases: 0, corridas: 0, ferias: 0, notaMedia: 0, porSuerte: {} }, records: { faena: null, serie: null, emocion: null }, retos: {}, plazas: {}, trofeos: [], tutorial: false, ultimo: {} });
const mezcla = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') mezcla(a[k], b[k]); else if (b[k] !== undefined) a[k] = b[k]; return a; };
export function cargar(st = globalThis.localStorage) { const d = nuevo(); try { const s = st?.getItem(K); if (s) { const j = JSON.parse(s); if (j && j.v === 1) mezcla(d, j); } } catch { /* datos ilegibles: se empieza de cero */ } return d; }
let tm = 0; export function guardar(d, ya, st = globalThis.localStorage) { const f = () => { try { st?.setItem(K, JSON.stringify(d)); return true; } catch { return false; } }; if (ya) { clearTimeout(tm); return f(); } clearTimeout(tm); tm = setTimeout(f, 150); return true; }
export function borrar(st = globalThis.localStorage) { try { st?.removeItem(K); } catch { /* sin almacenamiento */ } }
// Registra una faena del jugador: estadísticas, récords, plazas y trofeos
export function registrar(d, { res, torero, toro, plaza, puerta }) {
  const s = d.stats, n = res.n, ps = res.pases, nuevos = []; s.notaMedia = (s.notaMedia * s.faenas + n.total) / (s.faenas + 1); s.faenas++; s.orejas += res.orejas; s.rabos += res.rabo ? 1 : 0; s.cogidas += res.cogidas; s.pases += ps.length; if (puerta) s.puertas++;
  for (const p of ps) { const q = (s.porSuerte[p.id] ||= { n: 0, mejor: 0 }); q.n++; q.mejor = Math.max(q.mejor, +p.q.toFixed(1)); }
  const R = d.records, reg = (k, v, x) => { if (v > (R[k]?.v || 0)) { R[k] = { v: +v.toFixed(1), torero: torero.nombre, plaza: plaza.nombre, toro: toro.nombre, ...x }; nuevos.push(k); } }; reg('faena', n.total); reg('emocion', res.emocion); const m = res.series.reduce((a, x) => (x.n > (a?.n || 0) ? x : a), null); if (m) reg('serie', m.n, { q: +m.q.toFixed(1) });
  const p = (d.plazas[plaza.id] ||= { n: 0, orejas: 0, mejor: 0 }); p.n++; p.orejas += res.orejas; p.mejor = Math.max(p.mejor, +n.total.toFixed(1)); if (res.orejas) { d.trofeos.unshift({ or: res.orejas, rabo: res.rabo, plaza: plaza.id, torero: torero.nombre, toro: toro.nombre, nota: +n.total.toFixed(1) }); d.trofeos.length = Math.min(d.trofeos.length, 40); } return nuevos;
}
