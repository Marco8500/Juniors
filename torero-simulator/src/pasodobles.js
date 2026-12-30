// Pasodobles de la faena: el que trae el juego y los archivos que ponga cada cual, que se guardan solo en su navegador.
export const PASODOBLES = [
  { id: 'suspiros', n: 'Suspiros de España', de: 'Antonio Álvarez Alonso', src: '/musica/suspiros.mp3' },
  { id: 'concha', n: 'La Concha Flamenca', de: 'Perfecto Artola' },
  { id: 'espana', n: 'España Cañí', de: 'Pascual Marquina' },
  { id: 'puerta', n: 'Puerta Grande', de: 'Elvira Checa' },
  { id: 'albero', n: 'Albero y Oro', de: 'Original del juego', sint: true },
];
const MAX = 40e6;
export const hay = (p, mios) => !!(p.src || p.sint || mios?.has(p.id));
// Los que pueden sonar: con música disponible y sin desmarcar en Ajustes
export const disponibles = (elec, mios) => PASODOBLES.filter((p) => hay(p, mios) && elec?.[p.id] !== false);
export const siguiente = (L, ult) => (L.length ? L[(L.findIndex((p) => p.id === ult) + 1) % L.length] : null);
// La banda arranca al empezar la segunda tanda de muleta (ser0: tandas que ya había al coger la muleta, que las del capote no cuentan)
export const segundaTanda = (S, ser0 = 0) => !!S.tandas && S.series.length - ser0 >= 1 && (!!S.P || S.serie.length > 0);
const tx = async (modo, f) => {
  const d = await new Promise((ok, no) => { const r = indexedDB.open('torero-simulator', 1); r.onupgradeneeded = () => r.result.createObjectStore('musica'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
  try { return await new Promise((ok, no) => { const t = d.transaction('musica', modo), q = f(t.objectStore('musica')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
};
const abre = (x) => ({ nombre: x.nombre, url: URL.createObjectURL(new Blob([x.datos], { type: x.tipo })) });
export async function carga(mios) { try { for (const p of PASODOBLES) { const x = await tx('readonly', (s) => s.get(p.id)); if (x) mios.set(p.id, abre(x)); } } catch { /* sin almacén: solo los que trae el juego */ } return mios; }
const suena = (url) => new Promise((ok) => { const a = document.createElement('audio'), f = (v) => { clearTimeout(t); a.removeAttribute('src'); ok(v); }, t = setTimeout(() => f(false), 8000); a.preload = 'metadata'; a.onloadedmetadata = () => f(a.duration > 1); a.onerror = () => f(false); a.src = url; });
export async function pon(mios, id, f) {
  if (f.size > MAX) return { mal: 'Ese archivo pasa de 40 MB' }; const x = { nombre: f.name, tipo: f.type || 'audio/mpeg', datos: await f.arrayBuffer() }, m = abre(x);
  if (!(await suena(m.url))) { URL.revokeObjectURL(m.url); return { mal: 'El navegador no puede reproducir ese archivo' }; } if (mios.has(id)) URL.revokeObjectURL(mios.get(id).url); mios.set(id, m);
  try { await tx('readwrite', (s) => s.put(x, id)); return {}; } catch { return { mal: 'Sonará hoy, pero el navegador no deja guardarlo' }; }
}
export async function quita(mios, id) { const m = mios.get(id); mios.delete(id); if (m) URL.revokeObjectURL(m.url); try { await tx('readwrite', (s) => s.delete(id)); } catch { /* no estaba guardado */ } }
export const vacia = () => new Promise((ok) => { try { const r = indexedDB.deleteDatabase('torero-simulator'); r.onsuccess = r.onerror = r.onblocked = () => ok(); } catch { ok(); } });
