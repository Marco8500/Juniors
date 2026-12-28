// Suertes en las que el torero gira o el engaño vuela alrededor de él. Solo números: la simulación usa el giro del
// cuerpo y el dibujo, además, el recorrido de las manos y de la tela. Todo se escribe para el pase por la izquierda;
// «sd» lo refleja. p: avance del pase (0..1) · q: avance del remate, ya pasado el toro (0..1) · rec: pasado el toro.
const { PI, sin } = Math, TAU = PI * 2;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t, S = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const herm = (t, m0, m1) => (3 - 2 * t) * t * t + ((t - 2) * t + 1) * t * m0 + (t - 1) * t * t * m1;
export const PICO = 0.644; // ángulo, desde el centro del capote, al que está cada agarre

// Giro del cuerpo respecto a como citó. En la chicuelina y el molinete, contrario al viaje; en los remates, con el toro
const GIROS = {
  chicuelina: (p) => -0.7 * PI * S(0.24, 1, p), galleo: (p) => -TAU * S(0.25, 0.85, p), molinete: (p) => -TAU * S(0.2, 0.9, p), manoletina: (p) => S(0.65, 1, p) * 1.2,
  revolera: (p) => PI * S(0.25, 1, p), farol: (p) => PI * S(0.3, 1, p), afarolado: (p) => PI * S(0.35, 1, p), cordobesa: (p) => 1.9 * S(0.4, 1, p),
};
export const giroDe = (id, sd, p) => (GIROS[id] ? sd * GIROS[id](p) : 0);

// Centro del capote alrededor del torero, medido desde su frente: sale con el toro y da la vuelta entera
function rueda(p, q, rec, id) { return rec ? 3.6 - PI + (TAU - 3.6 + PI) * herm(q, 0.75, 0.22) : 0.45 + 2 * p + 1.15 * p * p - GIROS[id](p); }
// o: mano del lado por el que pasa el toro · n: la otra. Cada una {a: ángulo, r: radio, y: altura}
// ang: centro del capote · k: cuánto lo abre el aire · y, cae: altura y caída del vuelo · suj: [punta delantera, punta trasera] agarradas · e: quién lleva la delantera (0 o, 1 n)
export function vuelo(id, p, q, rec) {
  if (id === 'revolera') { // suelta una mano: el capote da la vuelta a la cintura y cambia de mano por la espalda
    const al = rueda(p, q, rec, id), la = al + PICO, tr = al - PICO, e = S(2.8, 3.02, la) * (1 - S(5.8, 6.02, la)), su = rec ? 1 : S(0.2, 0.3, p);
    const ao = la < 2.95 ? la : la > 5.7 ? la - TAU : mez(2.95, 0.15, S(0, 1, (la - 2.95) / 1.7)), an = la < 2.75 ? mez(tr, -3.25, S(1.35, 2.6, la)) : la < 5.95 ? la - TAU : mez(la - TAU, tr - TAU, S(5.95, 6.35, la));
    const rad = (a) => mez(0.47, 0.33, S(1.9, 2.9, Math.abs(a))), ya = 1.04 + 0.05 * sin(la);
    return { ang: al, y: 1.08, cae: mez(1.25, 0.24, S(0.3, 1, rec ? 1 : p)) + 0.75 * S(0.82, 1, q), k: rec ? 16 * (1 - S(0.86, 1, q)) : 16 * S(0.3, 0.95, p), suj: [1, su < 0.5 || la > 6.3 ? 1 : 0], e, o: { a: ao, r: rad(ao), y: ya }, n: { a: an, r: rad(an), y: ya }, aire: 0.6 };
  }
  if (id === 'farol') { // empieza como la verónica y, al sacarlo de la cara, el capote da una vuelta por encima de la cabeza
    const al = rueda(p, q, rec, id), m = rec ? 1 - S(0.62, 0.98, q) : S(0.26, 0.72, p), r = mez(0.44, 0.25, m), y = mez(rec ? 1.02 : 0.9, 1.9, m);
    return { ang: al, y: y + 0.07, cae: mez(1.3, 0.2, m), k: rec ? 15 * (1 - S(0.8, 1, q)) : 15 * S(0.3, 0.7, p), suj: [1, 1], e: 0, alto: m, o: { a: al + PICO, r, y }, n: { a: al - PICO, r, y }, aire: 0.5 };
  }
  return null;
}
