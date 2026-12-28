// Salida del toro: burladeros, puerta de toriles y porta gayola. Sin dependencias gráficas.
const { sin, cos, hypot, atan2, max, min, abs, exp, PI } = Math;
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
export const BURLADEROS = [0.6, 2.2, 3.95, 5.4], BANCHO = 1.05, BSEP = 0.8; // ángulo de cada uno, media anchura y separación de la barrera
export const GAYOLA = 10; // metros entre el torero arrodillado y la puerta de chiqueros

export const Salida = {
  // Punto junto al burladero i: t metros a lo largo de las tablas, r metros desde la barrera hacia dentro
  junto(i, t, r) { const a = BURLADEROS[i], q = this.R - r; return [(sin(a) * q + cos(a) * t) * this.ex, cos(a) * q - sin(a) * t]; },
  // Inversa: coordenadas de un punto respecto al burladero i
  respecto(i, x, z) { const a = BURLADEROS[i]; x /= this.ex; return [x * cos(a) - z * sin(a), this.R - (x * sin(a) + z * cos(a))]; },
  cerca(x, z) { let b = 0, m = 99; BURLADEROS.forEach((_, i) => { const [bx, bz] = this.junto(i, 0, BSEP), d = hypot(bx - x, bz - z); if (d < m) { m = d; b = i; } }); return [b, m]; },
  alBurladero(i) { const T = this.T; T.st = 'burladero'; T.bu = i; T.ruta = null; T.act = 'burladero'; T.v = 0; [T.x, T.z] = this.junto(i, -0.35, 0.34); T.h = wrap(BURLADEROS[i] + PI); },
  // Entra a refugiarse si hay uno a mano
  refugio() { const T = this.T, [i, d] = this.cerca(T.x, T.z); if (this.P || !['libre', 'cite'].includes(T.st) || d > 5) return false; const s = this.respecto(i, T.x, T.z)[0] < 0 ? -1 : 1; T.st = 'burladero'; T.bu = i; T.act = null; T.ruta = [this.junto(i, s * 1.55, 1.25), this.junto(i, s * 1.4, 0.4), this.junto(i, -0.35, 0.34)]; T.sale = false; return true; },
  salirBurladero(s, destino) {
    const T = this.T, B = this.B; if (T.st !== 'burladero' || T.ruta) return false; const i = T.bu; if (!s) { const b = this.respecto(i, B.x, B.z)[0]; s = destino ? (this.respecto(i, destino[0], destino[1])[0] < 0 ? -1 : 1) : B.st === 'fuera' ? 1 : b > 0 ? -1 : 1; }
    T.ruta = [this.junto(i, s * 1.4, 0.4), this.junto(i, s * 1.55, 1.7)]; if (destino) T.ruta.push(destino); T.sale = true; T.act = null; return true;
  },
  pasoBurladero(dt) {
    const T = this.T, B = this.B, I = this.input; if (!T.ruta) {
      const a = BURLADEROS[T.bu] + PI, m = B.st === 'fuera' ? a : atan2(B.x - T.x, B.z - T.z), o = max(-0.5, min(0.5, wrap(m - a))); T.h = wrap(T.h + wrap(a + o * 0.5 - T.h) * (1 - exp(-6 * dt))); T.look = o; T.v = 0; T.act = 'burladero';
      if (hypot(I.mx, I.mz) > 0.5 && T.tS > 0.4) this.salirBurladero(I.mx * cos(a - PI) - I.mz * sin(a - PI) < 0 ? -1 : 1); return;
    }
    const [x, z] = T.ruta[0], dx = x - T.x, dz = z - T.z, d = hypot(dx, dz), v = T.ruta.length === 1 && T.gayola ? min(5.2, d * 3 + 0.6) : 3; T.v = v; if (d <= v * dt + 0.02) { T.x = x; T.z = z; T.ruta.shift(); } else { T.x += dx / d * v * dt; T.z += dz / d * v * dt; T.h = wrap(T.h + wrap(atan2(dx, dz) - T.h) * (1 - exp(-12 * dt))); }
    if (!T.ruta.length) { T.ruta = null; T.tS = 0; if (T.sale) { T.st = 'libre'; T.act = null; if (T.gayola) this.arrodilla(); } }
  },
  // Las tablas del burladero son sólidas para quien anda por el ruedo
  tablas(o, m) { for (let i = 0; i < 4; i++) { const [t, r] = this.respecto(i, o.x, o.z); if (r < BSEP + m && abs(t) < BANCHO + m) { if (r > BSEP - 0.1 || abs(t) < BANCHO - 0.2) [o.x, o.z] = this.junto(i, t, BSEP + m); else [o.x, o.z] = this.junto(i, (t < 0 ? -1 : 1) * (BANCHO + m), r); } } },

  // ---- Porta gayola ----
  aPortaGayola() { const T = this.T, d = [0, -(this.R - GAYOLA)]; T.gayola = true; if (T.st === 'burladero') return this.salirBurladero(0, d); T.st = 'burladero'; T.bu = this.cerca(T.x, T.z)[0]; T.act = null; T.ruta = [d]; T.sale = true; return true; },
  arrodilla() { const T = this.T; T.gayola = false; T.x = 0; T.z = -(this.R - GAYOLA); T.h = PI; T.st = 'cite'; T.act = 'larga'; T.tS = 0; T.p = 0; T.theta = 0.6; T.rad = 1.2; T.handY = 0.92; T.side = this.r() < 0.5 ? 1 : -1; T.v = 0; this.emit('rodillas'); },

  // ---- El toro sale de chiqueros ----
  salir() {
    const B = this.B, T = this.T, g = T.st === 'cite' && T.act === 'larga'; T.gayola = false; B.x = 0; B.z = -(this.R + 0.9); B.h = 0; B.v = 0; B.tS = -0.55; B.tT = 0; B.energia = 1; B.puj = 1.32; B.remates = 0; B.vueltas = 1.3 + this.r() * 1.2 - B.bravura * 0.8; B.sentidoGiro = this.r() < 0.5 ? 1 : -1;
    if (g) { B.st = 'embiste'; B.cuerpo = false; B.d0 = GAYOLA; B.vicio = null; B.cita = 0; } else B.st = 'salida'; this.emit('salida', { gayola: g });
  },
  corre(dt, vmax) { // recorre el ruedo a toda velocidad, remata en los burladeros y se va templando
    const B = this.B, T = this.T, d = this.dist, r = this.R - hypot(B.x / this.ex, B.z), a = atan2(B.x / this.ex, B.z), k = B.sentidoGiro, tapado = T.st === 'burladero'; B.tT += dt; let tv = vmax * 0.96, th = B.tS < 0.9 ? 0 : a + k * (PI / 2 + max(-0.7, min(0.7, (r - 4) * -0.25))); if (B.tT > 13) tv *= max(0.42, 1 - (B.tT - 13) * 0.05); // se cansa de dar vueltas
    if (tapado && !T.ruta && B.tS > 2 && B.remates < 2 + (B.bravura > 0.8 ? 1 : 0)) { const g = BURLADEROS[T.bu], ad = wrap(g - a) * k; if (ad > 0.12 && ad < 0.75 && r < 9) { B.st = 'remata'; B.tS = 0; B.bu = T.bu; } }
    if (!tapado && B.tS > 0.9 && ((B.tT > 3.5 && d < 7 + B.bravura * 5 && this.frente() > 0.3) || B.tT > 7 + B.vueltas * 5)) { B.st = 'mira'; B.tS = 0; B.fijeza = 0.6; this.emit('fijado'); }
    return { tv, th, low: 0.06, rate: 2.6 };
  },
  remata(dt, vmax) { // va al burladero y pega con los pitones en las tablas
    const B = this.B, L = 1.33 * B.esc, [x, z] = this.junto(B.bu, 0, BSEP + 0.06 + L), d = hypot(x - B.x, z - B.z), a = BURLADEROS[B.bu]; if (!B.pega) { const [, r] = this.respecto(B.bu, B.x, B.z), v = d < 1.4 ? max(2, vmax * 0.6) : vmax * 0.9; if (r < BSEP + L + 0.1 || B.tS > 4) { B.pega = B.tS; B.v *= 0.15; B.toss = 1; this.emit('tablas'); } return { tv: v, th: atan2(x / this.ex - B.x / this.ex, z - B.z), low: 0.45, rate: 4 }; }
    const u = B.tS - B.pega; if (u > 0.55 && u < 0.6) B.toss = 0.8; if (u > 1) { B.st = 'salida'; B.tS = 1; B.remates++; B.pega = 0; B.sentidoGiro = -B.sentidoGiro; } return { tv: 0, th: a, low: 0.4, rate: 3 };
  },
};
