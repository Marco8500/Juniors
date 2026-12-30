// Contacto sólido entre toro, torero y cuadrilla, y secuencia de la cogida. Sin gráficos: se prueba en Node.
// El toro se representa con cápsulas medidas sobre su malla (cuerpo, cuello, testuz y las dos astas) y nadie puede ocuparlas.
const { sin, cos, hypot, atan2, max, min, abs, exp, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, suave = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const G = 9.8, SUELO = 0.17, TALLA = 0.99; // altura de la cadera tendido y de pie
export const R_TORERO = 0.23;

// Punto más cercano entre un punto y un segmento, en planta
function cerca(px, pz, s) { const ex = s[2] - s[0], ez = s[3] - s[1], L = ex * ex + ez * ez || 1e-9, t = clamp(((px - s[0]) * ex + (pz - s[1]) * ez) / L); return [s[0] + ex * t, s[1] + ez * t]; }

export const Contacto = {
  // Volúmenes del toro en planta: [ax, az, bx, bz, radio, tipo, lado]
  volumenes() {
    const B = this.B, k = B.esc, s = sin(B.h), c = cos(B.h), P = (x, z) => [B.x + (s * z + c * x) * k, B.z + (c * z - s * x) * k], low = clamp(B.low), gi = B.gi || 0, g1 = gi * 0.19, y = clamp(B.yaw, -0.9, 0.9) + gi * 0.05, cg = cos(g1), sg = sin(g1), D = (x, z) => P(x * cg + z * sg, z * cg - x * sg); // al revolverse, el tercio delantero se dobla hacia dentro igual que en el modelo
    const giro = (x, z) => { const a = y, dz = z - 0.72; return D(x * cos(a) + dz * sin(a), 0.72 + dz * cos(a) - x * sin(a)); }, cap = (a, b, r, tipo, lado = 0) => [...a, ...b, r * k, tipo, lado], punta = lerp(1.36, 1.24, low), hocico = lerp(1.27, 1.06, low);
    if (B.down) return [cap(P(0, -0.7), P(0, 0.9), 0.78, 'cuerpo')];
    if (!B.m) return [cap(P(0, -0.5), P(0, 0.42), 0.37, 'cuerpo'), cap(D(0, 0.42), giro(0, 0.86), 0.29, 'cuerpo'), cap(giro(0, 0.86), giro(0, hocico - 0.12), 0.15, 'cabeza'), cap(giro(0.16, 1.0), giro(0.4, punta), 0.05, 'asta', 1), cap(giro(-0.16, 1.0), giro(-0.4, punta), 0.05, 'asta', -1)];
    // Con la lámina del toro: ancho de la caja, largo del cuello y hasta dónde llegan sus pitones (medido sobre el modelo con la cara a cada altura)
    const m = B.m, l2 = low * low, nk = 0.86 + m.cu * 0.7, zb = 1 + m.cu * 0.9 - 0.12 * l2, zx = m.zx + 0.1 - 0.21 * l2 + m.sx * low * 0.5, zt = m.az + 0.13 - 0.22 * l2 + max(0, m.sz - 0.2) * (0.5 + low), o = [cap(P(0, -0.5 - m.la), P(0, 0.42), 0.37 * m.an, 'cuerpo'), cap(D(0, 0.42), giro(0, nk), 0.28, 'cuerpo'), cap(giro(0, nk), giro(0, 1.12 + m.n - 0.42 * l2), 0.15, 'cabeza')];
    for (const s of [1, -1]) { o.push(cap(giro(0.16 * s, zb), giro(m.ax * s, zx), 0.045, 'asta', s)); if (zt > zx + 0.03) o.push(cap(giro(m.ax * s, zx), giro(m.xz * s, zt), 0.03, 'asta', s)); } return o;
  },
  // Contacto más profundo de un círculo con el toro; d<0 es solape y (nx,nz) la salida
  contacto(o, r = R_TORERO) {
    let m = null; if (this.B.st === 'fuera') return m; for (const v of this.volumenes()) { const [qx, qz] = cerca(o.x, o.z, v), dx = o.x - qx, dz = o.z - qz, l = hypot(dx, dz), d = l - v[4] - r; if (!m || d < m.d) { let nx = dx / l, nz = dz / l; if (l < 1e-4) { const s = v[6] || 1; nx = cos(this.B.h) * s; nz = -sin(this.B.h) * s; } m = { d, nx, nz, tipo: v[5], lado: v[6] || ((dx * cos(this.B.h) - dz * sin(this.B.h)) > 0 ? 1 : -1), qx, qz }; } } return m;
  },
  // Saca del toro a cualquiera: primero se aparta la persona y, si la barrera no la deja, cede el toro
  aparta(o, r = R_TORERO, margen = 0) { for (let i = 0; i < 4; i++) { const c = this.contacto(o, r); if (!c || c.d >= margen) return i > 0; const e = margen - c.d + 0.002; o.x += c.nx * e; o.z += c.nz * e; if (this.inside(o, 0.42)) { const q = this.contacto(o, r); if (q && q.d < margen) { this.B.x -= q.nx * (margen - q.d); this.B.z -= q.nz * (margen - q.d); } } } return true; },
  // Cuerpo tendido: el toro no puede pisarlo, así que es el toro quien se detiene
  respeta(r = 0.24) { const T = this.T, B = this.B; for (let i = 0; i < 3; i++) { let m = null; for (const a of [-0.8, -0.4, 0, 0.4, 0.75]) { const c = this.contacto({ x: T.x + sin(T.h) * a, z: T.z + cos(T.h) * a }, r); if (c && (!m || c.d < m.d)) m = c; } if (!m || m.d >= 0) return m; B.x += m.nx * (m.d - 0.002); B.z += m.nz * (m.d - 0.002); if (this.inside(B, 1.15)) { T.x -= m.nx * (m.d - 0.002); T.z -= m.nz * (m.d - 0.002); this.inside(T, 0.6); } } return null; },

  colision(dt) {
    const T = this.T, B = this.B; if (B.st === 'fuera' || T.st === 'burladero') return; if (T.st === 'caido') { if (T.f !== 'prendido' && T.f !== 'vuelo') this.respeta(); return; }
    const c = this.contacto(T); if (!c) return; const lidia = !['fuera', 'muerto', 'quieto', 'guiado', 'sigue', 'sujeto', 'quite', 'entra'].includes(B.st) && !['matar', 'fijo'].includes(T.st);
    if (c.d >= 0) { // el toro bien toreado pasa ceñido pero se ajusta al hueco
      if (this.P && c.d < 0.1 && B.vicio !== 'cuela') { const e = min(0.1 - c.d, (0.55 + 0.6 * B.nobleza) * clamp(1.05 - max(0, -this.P.x - 0.1) * 1.7 - this.P.enganche * 0.45 - (this.P.tarde ? 0.5 : 0)) * dt); B.x -= c.nx * e; B.z -= c.nz * e; } return; }
    const vx = sin(B.h) * B.v + cos(B.h) * B.turn * 0.6, vz = cos(B.h) * B.v - sin(B.h) * B.turn * 0.6, golpe = vx * c.nx + vz * c.nz;
    if (lidia && T.inv <= 0) {
      if (c.tipo !== 'cuerpo' && golpe > 0.55 && T.st !== 'susto') { const g = clamp((golpe - 0.5) / 4.6 * (0.62 + 0.55 * B.fuerza0) * (0.72 + 0.28 * this.dif.peligro) + (B.cuerpo ? 0.16 : 0) + (B.vicio ? 0.08 : 0)); if (g > 0.5) return this.cogida(c, g); this.susto(c, g); }
      else if (c.tipo === 'cuerpo' && T.st !== 'susto' && (golpe > 1.1 || c.d < -0.05)) this.susto(c, 0.05);
    }
    this.aparta(T);
  },

  // Roce del pitón o empujón: se rompe el pase, salta atrás y pierde el sitio
  susto(c, g) {
    const T = this.T, B = this.B, asta = c.tipo !== 'cuerpo'; this.sustos = (this.sustos || 0) + 1; if (this.P) { this.P.enganche += asta ? 1 : 0.5; this.finPase(true); } T.st = 'susto'; T.act = 'susto'; T.tS = 0; T.p = 0; T.dur = asta ? 0.95 : 0.7; const lat = cos(B.h) * c.lado, laz = -sin(B.h) * c.lado, l = hypot(c.nx + lat * 0.8, c.nz + laz * 0.8) || 1; T.kx = (c.nx + lat * 0.8) / l; T.kz = (c.nz + laz * 0.8) / l; T.kv = asta ? 3.1 + g * 1.6 : 2;
    const dn = asta ? 2 + g * 12 * this.dif.peligro : 0; T.salud = max(1, T.salud - dn); this.emocion = clamp(this.emocion + 1.5, 0, 100); this.quieto = 0; if (B.st !== 'sale') this.sale(); this.emit('susto', { asta, dn, salud: T.salud });
  },
  pasoSusto(dt) { const T = this.T, k = exp(-2.6 * T.tS), v = T.kv * k; T.x += T.kx * v * dt; T.z += T.kz * v * dt; T.p = clamp(T.tS / T.dur); T.v = v * 0.8; const a = atan2(this.B.x - T.x, this.B.z - T.z); T.h = wrap(T.h + wrap(a - T.h) * (1 - exp(-7 * dt))); if (T.tS > T.dur) { T.st = 'libre'; T.act = null; T.p = 0; T.inv = 0.9; T.back = false; } },

  // Cogida: prende con el pitón, levanta, voltea y el torero queda a merced hasta que llega la cuadrilla
  cogida(c, g) {
    const T = this.T, B = this.B; this.cogidas++; const dn = (9 + 20 * g * (0.6 + this.r() * 0.8)) * (this.dif.peligro * 0.5 + 0.5); T.salud = max(0, T.salud - dn); if (this.P) { this.P = null; } this.serie = []; this.avisado = false; this.cola = null;
    T.st = 'caido'; T.act = 'aire'; T.f = 'prendido'; T.fT = 0; T.g = g; T.v = 0; T.tS = 0; T.lado = c.lado; T.dur = 0.5 + 0.35 * g; T.vs = cos(wrap(T.h - B.h)) < 0.2 ? 1 : -1; T.alto = TALLA; T.vuelco = 0; T.rueda = 0; T.x0 = T.x; T.z0 = T.z; T.suelta = false; B.st = 'prende'; B.tS = 0; this.golpes = 0; this.tGolpe = 0; this.emocion = clamp(this.emocion + 4, 0, 100); this.emit('cogida', { dn, salud: T.salud, g });
  },
  pasoCaido(dt) {
    const T = this.T, B = this.B, k = B.esc; T.fT += dt; T.v = 0; const paso = (f) => { T.f = f; T.fT = 0; };
    if (T.f === 'prendido') { const u = clamp(T.fT / T.dur), e = suave(0, 1, u), sube = suave(0.15, 1, u), a = B.h + B.yaw * 0.5, z = lerp(1.42, 1.2, sube) * k, x = T.lado * 0.2 * k * (1 - 0.6 * sube), px = B.x + sin(a) * z + cos(a) * x, pz = B.z + cos(a) * z - sin(a) * x, m = clamp(T.fT / 0.14); T.x = lerp(T.x0, px, m); T.z = lerp(T.z0, pz, m); if (this.inside(T, 0.6)) { B.v = 0; } T.alto = lerp(TALLA, (1.5 + 0.55 * T.g) * k, sube); T.vuelco = T.vs * 1.25 * e; if (T.fT > 0.12) T.suelta = true; if (u >= 1) { const w = 0.8 + 1.4 * T.g; T.vy = 1.5 + 2.5 * T.g; T.kx = sin(B.h) * (1.5 + T.g) + cos(B.h) * T.lado * w; T.kz = cos(B.h) * (1.5 + T.g) - sin(B.h) * T.lado * w; const tf = (T.vy + Math.sqrt(T.vy * T.vy + 2 * G * (T.alto - SUELO))) / G; T.a0 = T.vuelco; T.a1 = T.vs * (PI / 2 + (T.g > 0.72 ? 2 * PI : 0)); T.tf = tf; paso('vuelo'); B.st = 'sale'; B.tS = 0; B.hS = wrap(B.h - T.lado * 0.7); B.largo = 0.35; this.emit('voltea', { g: T.g }); } }
    else if (T.f === 'vuelo') { T.vy -= G * dt; T.alto += T.vy * dt; T.x += T.kx * dt; T.z += T.kz * dt; if (this.inside(T, 0.95)) { T.kx *= 0.2; T.kz *= 0.2; } T.vuelco = lerp(T.a0, T.a1, clamp(T.fT / T.tf)); if (T.alto <= SUELO) { T.alto = SUELO; if (T.vs < 0) { T.h = wrap(T.h + PI); T.rueda = PI; } T.vuelco = PI / 2; T.act = 'tendido'; paso('suelo'); this.emit('cae'); } }
    else if (T.f === 'suelo') { const v = exp(-5 * T.fT); T.x += T.kx * v * dt; T.z += T.kz * v * dt; this.inside(T, 0.95); if (T.rv) { T.rueda = wrap(T.rueda + T.rv * dt); T.rv *= exp(-4 * dt); if (abs(T.rv) < 0.4) T.rv = 0; } if (!this.cuadrillaOn && T.fT > 1.4) this.aLevantar(); }
    else if (T.f === 'arrastre') { const b = atan2(T.x - B.x, T.z - B.z), cen = atan2(-T.x, -T.z), e = hypot(T.x / this.ex, T.z) > this.R - 4 ? cen : b; T.h = wrap(T.h + clamp(wrap(e - T.h), -1.1 * dt, 1.1 * dt)); const v = 1.35 * suave(0, 0.4, T.fT); T.x += sin(T.h) * v * dt; T.z += cos(T.h) * v * dt; T.rueda = wrap(T.rueda) * exp(-3 * dt); if (this.inside(T, 1.2) || T.fT > 1.7) { if (T.salud > 0) this.aLevantar(); else { T.act = 'cargado'; paso('carga'); this.emit('carga'); } } }
    else if (T.f === 'carga') { const u = suave(0, 1, T.fT); T.alto = lerp(SUELO, 0.98, u); T.rueda = PI * u; const s = atan2(T.x, T.z); if (T.fT > 1) { T.h = wrap(T.h + clamp(wrap(s - T.h), -1.2 * dt, 1.2 * dt)); const v = 1.6 * suave(1, 1.6, T.fT); T.x += sin(T.h) * v * dt; T.z += cos(T.h) * v * dt; if (this.inside(T, 1.7)) T.llega = true; } }
  },
  aLevantar() { const T = this.T; T.st = 'levantar'; T.act = 'levantar'; T.f = 'arriba'; T.tS = 0; T.p = 0; T.fT = 0; T.rueda = 0; T.inv = 4; },
  pasoLevantar() { const T = this.T, u = T.p = clamp(T.tS / 1.9); T.vuelco = PI / 2 * (1 - suave(0.08, 0.55, u)); T.alto = lerp(lerp(SUELO, 0.56, suave(0.05, 0.5, u)), TALLA, suave(0.5, 0.95, u)); if (u >= 1) { T.st = 'libre'; T.act = null; T.f = null; T.vuelco = 0; T.alto = TALLA; T.suelta = false; T.y = 0; T.inv = 2.5; T.p = 0; if (this.B.st === 'cornea') this.B.st = 'mira'; } },

  // El toro con el torero a merced: vuelve, busca y tira derrotes hasta que un capote se lo lleva
  toroCogida(dt, B, T) {
    if (B.st === 'prende') { const u = clamp(B.tS / (T.dur || 0.7)); B.toss = suave(0.45, 1, u) * 1.1; return { tv: lerp(max(1.6, B.v * 0.5), 1.4, u), th: B.h, low: lerp(0.95, 0.05, suave(0.1, 0.9, u)), yaw: B.yaw, rate: 1 }; }
    const a = atan2(T.x - B.x, T.z - B.z), off = wrap(a - B.h), c = this.contacto(T, 0.24), d = c ? c.d : 9; this.tGolpe -= dt; const alc = d < 0.5 && abs(off) < 0.6;
    if (alc && this.tGolpe <= 0 && T.f === 'suelo' && T.fT > 0.5) { this.tGolpe = 1.05; if (this.golpes++ < 3) { B.toss = 0.9; T.salud = max(T.salud > 0 ? 1 : 0, T.salud - (1.5 + 2.5 * this.r()) * this.dif.peligro); T.kx = sin(B.h) * 1.7; T.kz = cos(B.h) * 1.7; T.fT = 0.05; T.rv = (this.r() < 0.5 ? -1 : 1) * (5 + 4 * this.r()); this.emit('derrote', { suelo: true }); } }
    return { tv: abs(off) > 0.9 ? 1.5 : alc ? 0.25 : clamp(d * 1.8, 0.4, 3.6), th: a, low: clamp(1.4 - d * 0.35, 0.3, 1), yaw: clamp(off, -0.7, 0.7), rate: 3 };
  },

  // ---- Cuadrilla: tres peones pendientes de la lidia ----
  ponCuadrilla() { this.cuadrillaOn = true; const T = this.T; this.ps = [0, 1, 2].map((i) => { const [x, z] = this.puesto(i); return { x, z, h: atan2(T.x - x, T.z - z), v: 0, act: null, p: 0, side: 1, theta: 0.9, back: false }; }); },
  puesto(i) { const T = this.T, B = this.B; if (hypot(T.x, T.z) > 3 || this.qa === undefined) this.qa = this.qa === undefined ? atan2(T.x, T.z) : this.qa + wrap(atan2(T.x, T.z) - this.qa) * 0.02; const a = this.qa + [0.42, -0.42, 0.85][i], r = this.R - (this.B.st === 'salida' || this.B.st === 'fuera' ? 1.45 : 1.7); let x = sin(a) * r * this.ex, z = cos(a) * r; const dx = x - T.x, dz = z - T.z, d = hypot(dx, dz); if (d > 13) { x = T.x + dx / d * 13; z = T.z + dz / d * 13; } const bx = x - B.x, bz = z - B.z, b = hypot(bx, bz) || 1; if (B.st !== 'fuera' && b < 6) { x += bx / b * (6 - b); z += bz / b * (6 - b); } const o = { x, z }; this.inside(o, 0.9); return [o.x, o.z]; },
  ve(p, x, z, vmax, dt, mira) { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz), v = min(vmax, d * 4); if (d > 0.02) { p.x += dx / d * min(d, v * dt); p.z += dz / d * min(d, v * dt); } p.v = v > 0.25 ? v : 0; const a = mira !== undefined && (d < 1.5 || p.back) ? mira : v > 0.25 ? atan2(dx, dz) : mira ?? p.h; p.h = wrap(p.h + wrap(a - p.h) * (1 - exp(-9 * dt))); return d; },
  // Camino que rodea al toro: si la línea recta pasa por su terreno, se va por el costado más corto que quede dentro del ruedo
  rodea(p, x, z, r = 3.5) {
    const B = this.B; if (B.st === 'fuera') return [x, z]; const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz) || 1e-3, ux = dx / d, uz = dz / d, bx = B.x - p.x, bz = B.z - p.z, t = bx * ux + bz * uz, b = hypot(bx, bz) || 1e-3; if (t < 0 || t > d + 1 || abs(bx * uz - bz * ux) > r) { p.rod = 0; return [x, z]; }
    const lado = (s) => { const lejos = b > r + 0.4, a = atan2(-bx, -bz) + s * (lejos ? Math.acos(r / b) : 0.6), k = lejos ? r + 0.3 : r * 1.26; return [B.x + sin(a) * k, B.z + cos(a) * k]; }, cabe = (q) => hypot(q[0] / this.ex, q[1]) < this.R - 1; let s = p.rod || (bx * uz - bz * ux > 0 ? -1 : 1), q = lado(s); if (!cabe(q) && cabe(lado(-s))) q = lado(s = -s); p.rod = s; return q;
  },
  cuadrilla(dt) {
    if (!this.ps || this.psFijo) return; const T = this.T, B = this.B, [q, a, b] = this.ps, aire = T.st === 'caido' || (T.st === 'levantar'), carga = T.f === 'carga', dBT = hypot(B.x - T.x, B.z - T.z); for (const p of this.ps) { p.act = null; p.back = false; }
    if (!aire) { if (B.st === 'quite') this.sueltaQuite(); for (const [i, p] of this.ps.entries()) { p.suelto = false; const [x, z] = this.puesto(i), d = hypot(x - p.x, z - p.z); p.va = d > (p.va ? 0.3 : 2.2); if (p.va) this.ve(p, ...this.rodea(p, x, z), d > 7 || p.rod ? 4.6 : 1.7, dt); else { p.v = 0; const m = atan2(B.x - p.x, B.z - p.z); p.h = wrap(p.h + wrap(m - p.h) * (1 - exp(-4 * dt))); } } }
    else {
      // el primero se lleva al toro embebido en el capote
      if (!['muerto', 'quieto', 'fuera'].includes(B.st)) { const s = atan2(q.x - T.x, q.z - T.z); if (B.st !== 'quite') { const h = atan2(q.x - B.x, q.z - B.z), g = this.ve(q, B.x + sin(h) * 2.6, B.z + cos(h) * 2.6, 6.8, dt, wrap(h + PI)); if (g < 0.8 && T.f !== 'prendido' && T.f !== 'vuelo' && (this.golpes > 0 || T.fT > 1.2 || T.f !== 'suelo')) { B.st = 'quite'; B.tS = 0; this.qh = dBT > 0.5 ? s : B.h; this.emit('quite'); } }
        else { q.act = 'quite'; q.back = true; const cen = atan2(-q.x, -q.z); if (hypot(q.x / this.ex, q.z) > this.R - 3.5) this.qh = wrap(this.qh + clamp(wrap(cen - this.qh), -2.2 * dt, 2.2 * dt)); const g = this.contacto(q, 0.23), v = clamp(3.4 - (g ? g.d - 0.75 : 0) * 2.6, 1.2, 5) * (dBT > 9 ? 0.12 : 1); q.x += sin(this.qh) * v * dt; q.z += cos(this.qh) * v * dt; q.v = v; q.h = wrap(q.h + wrap(atan2(B.x - q.x, B.z - q.z) - q.h) * (1 - exp(-8 * dt))); this.inside(q, 0.8); q.p = 0.35 + 0.1 * sin(B.tS * 3); } }
      // los otros dos van a por el compañero
      const libre = dBT > 3.4 || B.st === 'quite' && dBT > 2.6; let listo = 0; const sh = sin(T.h), ch = cos(T.h);
      for (const [p, s] of [[a, 1], [b, -1]]) {
        const L = T.f === 'carga' ? [s * 0.47, s > 0 ? 0.3 : -0.16, wrap(T.h - s * 1.05), 'lleva'] : T.f === 'arriba' ? [s * 0.56, 0.08, wrap(T.h - s * PI / 2), 'ayuda'] : [s * 0.46, 0.98, wrap(T.h + PI), 'arrastra'], tx = T.x + sh * L[1] + ch * L[0], tz = T.z + ch * L[1] - sh * L[0]; p.side = s;
        if (T.f === 'prendido' || T.f === 'vuelo' || (T.f === 'suelo' && !libre)) { const m = atan2(T.x - B.x, T.z - B.z) + s * 0.6; this.ve(p, T.x + sin(m) * 3.6, T.z + cos(m) * 3.6, 6.4, dt, atan2(T.x - p.x, T.z - p.z)); }
        else { const d = this.ve(p, tx, tz, 6.4, dt, L[2]); if (d < 0.5) { p.suelto = true; p.act = L[3]; p.p = T.f === 'suelo' ? clamp(T.fT) : 1; p.h = wrap(p.h + wrap(L[2] - p.h) * (1 - exp(-10 * dt))); if (T.f === 'arrastre') { p.back = true; p.v = 1.3; } listo++; } }
      }
      this.tListo = listo ? (this.tListo || 0) + dt : 0; if (T.f === 'suelo' && (listo === 2 && this.tListo > 0.35 || this.tListo > 1.6)) { T.f = 'arrastre'; T.act = 'arrastrado'; T.fT = 0; this.tListo = 0; this.emit('auxilio'); }
      if (carga && T.fT < 0.1) this.tListo = 0;
    }
    // nadie atraviesa a nadie
    for (let i = 0; i < 3; i++) { const p = this.ps[i]; if (!(p.act && p.act !== 'quite')) this.aparta(p, 0.23, B.st === 'quite' && i === 0 ? 0.25 : 0.05); for (let j = i + 1; j < 3; j++) { const o = this.ps[j], dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz) || 1e-3; if (d < 0.62) { const e = (0.62 - d) / 2; p.x += dx / d * e; p.z += dz / d * e; o.x -= dx / d * e; o.z -= dz / d * e; } } { const m = !aire ? 0.7 : T.f === 'vuelo' || T.f === 'prendido' ? 1.5 : 0; if (m) { const dx = p.x - T.x, dz = p.z - T.z, d = hypot(dx, dz) || 1e-3; if (d < m) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); } } } this.inside(p, 0.5); }
  },
  sueltaQuite() { const B = this.B; B.st = 'mira'; B.tS = 0; this.golpes = 0; },
  toroQuite(B) { const q = this.ps[0], x = q.x + sin(q.h) * 0.75, z = q.z + cos(q.h) * 0.75, a = atan2(x - B.x, z - B.z), c = this.contacto(q, 0.23), d = c ? c.d : 3; return { tv: clamp(1.2 + (d - 0.45) * 3.2, 0.3, 4.6), th: a, low: 0.75, yaw: clamp(wrap(a - B.h), -0.7, 0.7), rate: 3.4 }; },
};
