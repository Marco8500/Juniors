// Festejos y modo Carrera: lógica pura, sin interfaz.
import { TOREROS, PLAZAS, GANADERIAS, FERIAS, ETAPAS, by, crearToro } from './data.js';
import { semilla, simularActuacion, clamp } from './sim.js';
const pick = (r, a) => a[Math.floor(r() * a.length)], MES = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export { MES };
export const NOVILLEROS = ['Curro Valdés', 'Álvaro Montoro', 'Niño de la Encina', 'Rafael Cantos', 'Pepe Lucena', 'Diego Arroyo', 'Manolo Sanlúcar II', 'Jesús Benamejí', 'Javier Olmedo', 'Luis Carmona Hijo', 'El Zagal', 'Martín Aranda', 'Iker Salvatierra', 'Tomás Peñaflor', 'Hugo Bracamonte', 'Santi Cazorla del Valle'].map((n, i) => { const r = semilla(900 + i), k = () => Math.round(56 + r() * 20); return { id: 'nov' + i, nombre: n, pais: 'España', ficticio: true, estilo: 'Novillero', esp: 'natural', st: { tecnica: k(), temple: k(), valor: k() + 6, mando: k(), colocacion: k(), popularidad: Math.round(20 + r() * 30), arte: k() }, look: { traje: pick(r, ['#7d1f2b', '#23508f', '#0f5b3c', '#c9a15a', '#5a1230', '#e8e2d2']), bordado: pick(r, ['#c9ccd2', '#d9a441']), estilo: 'clasico', piel: 1, barba: 0, constitucion: 'delgado', altura: 1.75 } }; });

// ---- Festejo: 3 matadores y 6 toros, por orden de antigüedad ----
export function crearFestejo({ cartel, plaza, gan, yo = 0, tipo = 'Corrida de toros', fecha = '', feria = null, hora, seed = Date.now() % 1e9, novillo = 0, dif = 1, toros, mano = false }) {
  const r = semilla(seed); if (!toros) { const vistos = new Set(); toros = Array.from({ length: mano ? 6 : 6 }, () => { let t; do t = crearToro(gan, r, { novillo, dif }); while (vistos.has(t.nombre)); vistos.add(t.nombre); return t; }); }
  return { cartel, plaza, gan, yo, tipo, fecha, feria, hora, seed, toros, i: 0, res: [] };
}
// En las novilladas sin caballos no hay tercio de varas: del capote se pasa a banderillas
export const sinPicar = (tipo = '') => /sin picadores/i.test(tipo);
export const reses = (tipo = '') => (sinPicar(tipo) ? 'erales' : tipo.startsWith('Novillada') ? 'novillos' : 'toros');
export const turno = (f, i = f.i) => i % f.cartel.length;
export function simularTurno(f, i = f.i) { const r = semilla(f.seed + 977 * (i + 1)); return simularActuacion(f.cartel[turno(f, i)], f.toros[i], by(PLAZAS, f.plaza), r); }
export const orejasDe = (f, k) => f.res.reduce((a, x, i) => a + (turno(f, i) === k ? x.orejas + (x.rabo ? 1 : 0) : 0), 0);
export const paraPuerta = (id) => (id === 'sevilla' ? 3 : 2);
export const nombrePuerta = (id) => ({ ventas: 'Puerta Grande de Las Ventas', sevilla: 'Puerta del Príncipe' }[id] || 'Puerta Grande');
export const sueltaPuerta = (f, k = f.yo) => orejasDe(f, k) >= paraPuerta(f.plaza);

// ---- Carrera ----
const SEM = 32; // semanas de temporada: de marzo a octubre
export const mesDe = (s) => 3 + Math.floor((s - 1) / 4);
export function nuevaCarrera(torero, seed = Date.now() % 1e9) {
  const st = {}; for (const k in torero.st) st[k] = Math.min(72, Math.round(48 + (torero.st[k] - 70) * 0.55)); st.popularidad = 12; const c = { torero: { ...torero, st }, seed, n: 0, etapa: 0, temporada: 1, semana: 1, dinero: 1500, prestigio: 4, popularidad: 12, forma: 80, salud: 100, lesion: 0, contratos: [], ofertas: [], historial: [], palmares: [], evento: null, tot: { festejos: 0, orejas: 0, rabos: 0, puertas: 0, cogidas: 0 }, temp: { festejos: 0, orejas: 0, rabos: 0, puertas: 0 }, esc: [], fin: false, noticias: ['Empieza tu camino: novilladas sin picadores en plazas de tercera.'] };
  escalafonNuevo(c); ofertas(c); return c;
}
const rnd = (c) => { const r = semilla(c.seed + 7919 * ++c.n); r(); return r; };
export const etapa = (c) => ETAPAS[c.etapa];
export const plazaAbierta = (c, p) => c.prestigio + 14 >= (p.prestigio - 62) * 2 || c.etapa >= 4;
function escalafonNuevo(c) { const L = c.etapa < 2 ? NOVILLEROS : TOREROS; c.esc = L.map((t) => ({ id: t.id, n: t.nombre, f: 0, o: 0, r: 0 })); }
export function clasificacion(c) { return [...c.esc, { id: 'yo', n: c.torero.nombre, f: c.temp.festejos, o: c.temp.orejas, r: c.temp.rabos, yo: true }].sort((a, b) => b.o + b.r * 0.5 - (a.o + a.r * 0.5) || b.f - a.f); }
export function ofertas(c) {
  const r = rnd(c), E = etapa(c), n = clamp(1 + Math.floor(r() * 2 + c.popularidad / 45), 1, 4), F = c.etapa >= 2 ? FERIAS.filter((f) => f.mes === mesDe(c.semana + 1)) : []; c.ofertas = c.ofertas.filter((o) => o.sem > c.semana && o.clave); const pl = PLAZAS.filter((p) => plazaAbierta(c, p)); if (c.semana >= SEM - 1) return;
  if (c.etapa === 2 && !c.ofertas.some((o) => o.clave) && !c.contratos.some((o) => o.clave)) { const p = pick(r, PLAZAS.filter((q) => q.prestigio >= 70 && q.prestigio <= 90 && q.pais === 'España')), pad = pick(r, ['morante', 'rocarey', 'talavante', 'manzanares', 'perera', 'dejusto']), tes = pick(r, ['ortega', 'aguado', 'borja', 'gines', 'rufo', 'marcoperez']); c.ofertas.push({ id: 'a' + c.n, sem: c.semana + 2, plaza: p.id, gan: pick(r, ['garcigrande', 'jpdomecq', 'cuvillo']), tipo: 'Corrida de alternativa', cache: 9000, clave: true, cartel: [pad, tes, 'yo'], padrino: pad }); }
  for (let i = 0; i < n; i++) { if (c.etapa === 2) break; const f = F.length && r() < 0.25 + c.popularidad / 160 ? pick(r, F) : null, p = f ? by(PLAZAS, f.plaza) : pick(r, c.etapa < 2 && c.prestigio < 20 ? pl.filter((q) => q.prestigio < 78) : pl); if (f && !plazaAbierta(c, p)) continue; const g = f ? pick(r, f.ganaderias) : pick(r, GANADERIAS).id, duro = ['miura', 'victorino', 'fuenteymbro'].includes(g) ? 1.25 : 1; const L = c.etapa < 2 ? NOVILLEROS : TOREROS.filter((t) => c.popularidad > 60 || t.st.popularidad < 88), a = pick(r, L); let b; do b = pick(r, L); while (b === a); const cache = Math.round(E.cache * (0.6 + p.prestigio / 160 + c.popularidad / 90) * duro * (f ? 1.35 : 1) / 50) * 50; c.ofertas.push({ id: 'o' + c.n + '-' + i, sem: c.semana + 1 + Math.floor(r() * 3), plaza: p.id, gan: g, tipo: E.tipo, cache, feria: f?.nombre || null, cartel: c.etapa < 2 ? [a.id, b.id, 'yo'] : r() < 0.5 ? [a.id, 'yo', b.id] : [a.id, b.id, 'yo'] }); }
  c.ofertas = c.ofertas.filter((o, i, A) => o.clave || A.findIndex((x) => x.sem === o.sem && x.plaza === o.plaza) === i).slice(-5);
}
export function aceptar(c, id) { const o = c.ofertas.find((x) => x.id === id); if (!o || c.contratos.some((x) => x.sem === o.sem)) return false; c.contratos.push(o); c.contratos.sort((a, b) => a.sem - b.sem); c.ofertas = c.ofertas.filter((x) => x !== o && x.sem !== o.sem); return true; }
export const hoy = (c) => c.contratos.find((x) => x.sem === c.semana && !x.hecho);
export function festejoDe(c, o) { const L = [...NOVILLEROS, ...TOREROS], yo = o.cartel.indexOf('yo'); return crearFestejo({ cartel: o.cartel.map((id) => (id === 'yo' ? { ...c.torero, st: stActual(c) } : by(L, id))), plaza: o.plaza, gan: o.gan, yo, tipo: o.tipo, fecha: `semana ${c.semana}, ${MES[mesDe(c.semana)]}`, feria: o.feria, seed: c.seed + c.semana * 31 + c.temporada * 1777, novillo: etapa(c).peso, dif: [0.45, 0.7, 0.9, 1, 1.08][c.etapa] }); }
export function stActual(c) { const k = 0.88 + 0.12 * (c.forma / 100), o = {}; for (const q in c.torero.st) o[q] = Math.round(c.torero.st[q] * (q === 'popularidad' ? 1 : k)); o.popularidad = Math.round(c.popularidad); return o; }
// Cierra un festejo y reparte consecuencias. f.res tiene los 6 resultados.
export function cerrarFestejo(c, o, f) {
  const r = rnd(c), mias = f.res.filter((_, i) => turno(f, i) === f.yo), P = by(PLAZAS, f.plaza), or = mias.reduce((a, x) => a + x.orejas, 0), rab = mias.reduce((a, x) => a + (x.rabo ? 1 : 0), 0), cog = mias.reduce((a, x) => a + (x.cogidas || 0), 0), nota = mias.reduce((a, x) => a + (x.total ?? x.n?.total ?? 0), 0) / Math.max(1, mias.length), puerta = or + rab >= paraPuerta(f.plaza), ind = f.toros.filter((_, i) => turno(f, i) === f.yo && f.res[i]?.indulto), k = 0.35 + (P.prestigio / 100) ** 3;
  const dP = clamp((nota - 5) * 0.9 * k + or * 1.7 * k + (puerta ? 2.4 * k : 0) + ind.length * 2, -3, 12) * (c.prestigio > 70 ? 0.3 : c.prestigio > 30 ? 0.42 : 0.62), dF = clamp((nota - 4.6) * 1.1 + or * 2.2 * k + (puerta ? 3 : 0) + cog * 0.4, -3, 12) * (c.popularidad > 75 ? 0.3 : 0.6), gastos = Math.round(o.cache * 0.42), neto = o.cache - gastos; c.prestigio = clamp(c.prestigio + dP, 0, 100); c.popularidad = clamp(c.popularidad + dF, 0, 100); c.dinero += neto; c.forma = clamp(c.forma - 9, 20, 100); o.hecho = true; c.contratos = c.contratos.filter((x) => x !== o);
  for (const t of [c.tot, c.temp]) { t.festejos++; t.orejas += or; t.rabos += rab; if (puerta) t.puertas++; } c.tot.cogidas += cog; const sal = Math.min(...mias.map((x) => x.salud ?? 100)); let les = 0; if (sal < 62) { les = sal <= 0 ? 5 + Math.floor(r() * 4) : sal < 30 ? 3 : 1; c.lesion = les; c.contratos = c.contratos.filter((x) => x.sem > c.semana + les || x.clave); for (const x of c.contratos) if (x.clave && x.sem <= c.semana + les) x.sem = c.semana + les + 1; }
  const h = { t: c.temporada, s: c.semana, plaza: P.nombre, gan: o.gan, or, rab, nota: +nota.toFixed(1), puerta, tipo: o.tipo, feria: o.feria }; c.historial.unshift(h); c.historial.length = Math.min(60, c.historial.length); if (puerta) c.palmares.unshift(`${nombrePuerta(f.plaza)} · ${P.ciudad} (T${c.temporada})`); const out = { or, rab, nota, puerta, ind: ind.length, dP, dF, neto, gastos, les, ascenso: null };
  for (const t of ind) { c.palmares.unshift(`Indulto de «${t.nombre}», de ${by(GANADERIAS, t.ganaderia).nombre}, en ${P.ciudad} (T${c.temporada})`); c.noticias.unshift(`«${t.nombre}» vuelve al campo: indultado en ${P.ciudad}.`); }
  for (const q of ['tecnica', 'colocacion', 'valor']) if (c.torero.st[q] < 99 && r() < 0.35) c.torero.st[q]++; // la experiencia también enseña
  c.temp.et = (c.temp.et || 0) + 1; if (o.clave) { c.etapa = 3; c.prestigio = Math.max(c.prestigio, 32); c.palmares.unshift(`Alternativa en ${P.ciudad} de manos de ${by(TOREROS, o.padrino).nombre}`); out.ascenso = 'Matador de toros'; escalafonNuevo(c); c.enEtapa = 0; c.ofertas = []; } else { c.enEtapa = (c.enEtapa || 0) + 1; const sig = ETAPAS[c.etapa + 1]; if (c.etapa !== 2 && sig && c.prestigio >= sig.prest && c.enEtapa >= [4, 7, 0, 18][c.etapa]) { c.etapa++; c.enEtapa = 0; c.ofertas = []; if (c.etapa === 2) c.contratos = []; escalafonNuevo(c); out.ascenso = sig.n; c.noticias.unshift(c.etapa === 2 ? 'Tu apoderado negocia la alternativa. Elige bien la tarde.' : `Nueva etapa: ${sig.n}.`); } } if (les) c.noticias.unshift(`Parte médico: ${les} ${les > 1 ? 'semanas' : 'semana'} de baja.`); c.salud = Math.max(20, sal); return out;
}
export const ACCIONES = {
  entrenar: { n: 'Tentadero y entrenamiento', d: 'Mejora la cualidad que elijas. Cansa.', coste: (c) => [80, 250, 500, 900, 2500][c.etapa] },
  descansar: { n: 'Descanso y físico', d: 'Recupera forma y salud.', coste: () => 0 },
  prensa: { n: 'Prensa y promoción', d: 'Sube tu popularidad y atrae ofertas.', coste: (c) => [120, 400, 900, 1800, 5000][c.etapa] },
};
export function avanzar(c, acc = 'descansar', stat = 'temple') {
  const r = rnd(c); let msg = ''; c.popularidad = Math.max(0, c.popularidad * 0.9965); if (c.lesion > 0) { c.lesion--; c.salud = Math.min(100, c.salud + 25); c.forma = clamp(c.forma + 3, 0, 90); msg = c.lesion ? `Recuperación: quedan ${c.lesion} semanas.` : 'Alta médica: vuelves a los ruedos.'; }
  else { const A = ACCIONES[acc], co = A.coste(c); if (co > c.dinero) { acc = 'descansar'; msg = 'No llega el dinero: semana de descanso. '; } else c.dinero -= co; if (acc === 'entrenar') { const v = c.torero.st[stat], g = v < 70 ? 2 + (r() < 0.5) : v < 85 ? 1 + (r() < 0.4) : r() < 0.55 ? 1 : 0; c.torero.st[stat] = Math.min(99, v + g); c.forma = clamp(c.forma - 6, 20, 100); msg += g ? `+${g} en ${NOM[stat]}.` : 'Trabajo de afinado, sin mejora visible.'; } if (acc === 'descansar') { c.forma = clamp(c.forma + 16, 0, 100); c.salud = Math.min(100, c.salud + 20); msg += 'Llegas fresco a la próxima cita.'; } if (acc === 'prensa') { const g = 1.5 + r() * 2.5; c.popularidad = clamp(c.popularidad + g * (c.popularidad > 70 ? 0.4 : 1), 0, 100); msg += `+${g.toFixed(1)} de popularidad.`; } }
  for (const e of c.esc) { const t = by(c.etapa < 2 ? NOVILLEROS : TOREROS, e.id); if (t && r() < 0.28 + t.st.popularidad / 260) { e.f++; const h = (t.st.temple + t.st.tecnica + t.st.valor) / 300, x = r() * h; e.o += x > 0.74 ? 2 : x > 0.42 ? 1 : 0; if (x > 0.89) e.r++; } }
  c.contratos = c.contratos.filter((x) => x.sem > c.semana); c.semana++; if (c.semana > SEM) { cierreTemporada(c); return { msg, fin: true }; } ofertas(c); if (!c.evento && r() < 0.24 && !hoy(c)) c.evento = pick(r, EVENTOS.filter((e) => !e.si || e.si(c))).id; return { msg };
}
export const NOM = { tecnica: 'técnica', temple: 'temple', valor: 'valor', mando: 'mando', colocacion: 'colocación', arte: 'arte', popularidad: 'popularidad' };
function cierreTemporada(c) { const L = clasificacion(c), p = L.findIndex((x) => x.yo) + 1; c.resumen = { t: c.temporada, puesto: p, ...c.temp, dinero: c.dinero }; if (p <= 3 && c.temp.festejos > 3) { c.palmares.unshift(`${p}.º del escalafón, temporada ${c.temporada}`); c.prestigio = clamp(c.prestigio + 5 - p, 0, 100); } c.temporada++; c.semana = 1; c.temp = { festejos: 0, orejas: 0, rabos: 0, puertas: 0 }; c.forma = 90; c.salud = 100; c.lesion = 0; c.contratos = []; c.ofertas = []; c.evento = null; escalafonNuevo(c); ofertas(c); c.noticias.unshift(`Comienza la temporada ${c.temporada}.`); }
const add = (c, o) => { for (const k in o) { if (k in c.torero.st && k !== 'popularidad') c.torero.st[k] = clamp(c.torero.st[k] + o[k], 20, 99); else if (k === 'dinero') c.dinero = Math.max(0, c.dinero + o[k] * [1, 3, 5, 8, 20][c.etapa]); else c[k] = clamp(c[k] + o[k], 0, 100); } };
export const EVENTOS = [
  { id: 'maestro', t: 'El maestro retirado', d: 'Un torero retirado te ofrece una semana en su finca. Exige silencio y paciencia.', op: [['Aceptar y escuchar', { temple: 2, arte: 1, dinero: -150 }], ['Agradecerlo y seguir tu camino', { valor: 1, popularidad: 1 }]] },
  { id: 'tele', t: 'Una entrevista en directo', d: 'Quieren que opines sobre los compañeros de cartel.', op: [['Ser prudente', { prestigio: 1 }], ['Responder con descaro', { popularidad: 4, prestigio: -1 }]] },
  { id: 'gemelo', t: 'Molestias en el gemelo', d: 'El fisio recomienda parar. Tu apoderado insiste en seguir entrenando.', op: [['Parar y tratarlo', { forma: 14, dinero: -100 }], ['Apretar los dientes', { valor: 2, forma: -18 }]] },
  { id: 'festival', t: 'Festival benéfico', d: 'El hospital de tu pueblo te pide que actúes gratis.', op: [['Torear gratis', { popularidad: 3, prestigio: 1, forma: -8 }], ['Enviar un donativo', { popularidad: 1, dinero: -200 }]] },
  { id: 'traje', t: 'El sastre', d: 'Un vestido nuevo bordado a mano, o seguir con el de siempre.', op: [['Encargar el vestido', { arte: 2, dinero: -350 }], ['Ahorrar', { dinero: 60 }]] },
  { id: 'dura', t: 'Un tentadero con vacas duras', d: 'Una ganadería de encaste exigente abre sus puertas.', op: [['Ir a por ello', { mando: 2, colocacion: 1, forma: -10 }], ['Elegir vacas nobles', { temple: 1, forma: -4 }]] },
  { id: 'cuadrilla', t: 'Tu cuadrilla pide aumento', d: 'Te han salvado más de una tarde.', op: [['Subirles el sueldo', { colocacion: 1, dinero: -250, prestigio: 1 }], ['Negociar para fin de temporada', { popularidad: -1 }]] },
  { id: 'critica', t: 'Una crítica durísima', d: '«Mucho valor y poco temple», escribe un crítico respetado.', op: [['Recortarla y entrenar', { temple: 2, forma: -8 }], ['Contestar en el ruedo', { valor: 2 }]] },
];
export function decidir(c, i) { const e = EVENTOS.find((x) => x.id === c.evento); if (!e) return; add(c, e.op[i][1]); c.evento = null; }
