"""Bordado de los trajes: genera teselas de 10 cm con el relieve real del hilo (hoja de realce, cordoncillo, rosetas y lentejuelas).
Cada imagen lleva tres paneles en gris: pendiente x, pendiente y, y tono del oro (0 = se ve el raso)."""
import numpy as np, os, sys
from PIL import Image
from scipy.spatial import cKDTree
AQ = os.path.dirname(os.path.abspath(__file__)); n = 1024; MM = 100 / n  # mm por píxel
TAU = 2 * np.pi
class Lienzo:
    def __init__(s, sem): s.H = np.zeros((n, n)); s.S = np.zeros((n, n)); s.r = np.random.default_rng(sem)
    def _v(s, c, R): i = np.arange(int(np.floor((c[0] - R) / MM)), int(np.ceil((c[0] + R) / MM)) + 1); j = np.arange(int(np.floor((c[1] - R) / MM)), int(np.ceil((c[1] + R) / MM)) + 1); X, Y = np.meshgrid(i * MM, j * MM); return X, Y, np.ix_(j % n, i % n)
    def pon(s, W, h, t): a = s.H[W]; m = h > a; a[m] = h[m]; s.H[W] = a; b = s.S[W]; b[m] = np.broadcast_to(t, h.shape)[m]; s.S[W] = b
    def hoja(s, p, a, L, w, c=0., alto=1.15, vena=True):
        X, Y, W = s._v(np.array(p) + np.array([np.cos(a), np.sin(a)]) * L / 2, L * .75 + 1); dx, dy = X - p[0], Y - p[1]; u = (dx * np.cos(a) + dy * np.sin(a)) / L; v = -dx * np.sin(a) + dy * np.cos(a) - c * L * u ** 2; q = np.clip(u, 0, 1); wu = w * 1.55 * q ** .55 * (1 - q) ** .75 + 1e-6; k = np.abs(v) / wu; d = (u > 0) & (u < 1) & (k < 1)
        pun = .07 * np.sin(TAU * (u * L + np.abs(v) * .8) / .62); h = np.where(d, alto * np.sqrt(np.clip(1 - k ** 2, 0, 1)) * (.35 + .65 * np.sin(np.pi * np.clip(q, 0, 1)) ** .5) + pun * (1 - k), 0)
        if vena: h -= np.where(d, .34 * np.exp(-(v / .28) ** 2) * (q < .85), 0)
        s.pon(W, h, .78 + .1 * np.sin(TAU * (u * L + np.abs(v) * .8) / .62)); th = np.linspace(0, 1, 40); q = th; ww = w * 1.55 * q ** .55 * (1 - q) ** .75
        for sg in (1, -1): vv = sg * ww + c * L * q ** 2; s.cordon(np.c_[p[0] + q * L * np.cos(a) - vv * np.sin(a), p[1] + q * L * np.sin(a) + vv * np.cos(a)], .42, .75)
    def cordon(s, P, r, alto=1.):
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.arange(0, d[-1], MM * .6); Q = np.c_[np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])]; T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; c = (Q.min(0) + Q.max(0)) / 2; X, Y, W = s._v(c, max(np.ptp(Q, axis=0)) / 2 + r + .3); dd, i = cKDTree(Q).query(np.c_[X.ravel(), Y.ravel()], distance_upper_bound=r * 1.05); ok = np.isfinite(dd); h = np.zeros(X.size); e = i[ok]; rel = np.c_[X.ravel(), Y.ravel()][ok] - Q[e]; v = rel[:, 0] * -T[e, 1] + rel[:, 1] * T[e, 0]
        tw = np.sin(TAU * (t[e] + v * .9) / (r * 1.7)); h[ok] = alto * np.sqrt(np.clip(1 - (dd[ok] / r) ** 2, 0, 1)) * (.8 + .2 * tw); to = np.zeros(X.size); to[ok] = .86 + .14 * tw; s.pon(W, h.reshape(X.shape), to.reshape(X.shape))
    def lente(s, p, r=1.35, base=.35):
        X, Y, W = s._v(p, r + .3); a, k = s.r.uniform(0, TAU), s.r.uniform(.05, .2); dx, dy = X - p[0], Y - p[1]; d = np.hypot(dx, dy); h = np.where(d < r, base + k * (dx * np.cos(a) + dy * np.sin(a)) + .12 * (d / r) ** 4, 0); h = np.where(d < .42, base + .55 * np.sqrt(np.clip(1 - (d / .42) ** 2, 0, 1)) + .2, h); s.pon(W, h, np.where(d < .42, .7, 1.))
    def roseta(s, p, R):
        X, Y, W = s._v(p, R + .5); dx, dy = X - p[0], Y - p[1]; d = np.hypot(dx, dy); a = np.arctan2(dy, dx); m = max(8, int(R * 2.2)); pt = np.abs(np.cos(a * m / 2)); h = np.where(d < R, (.55 + .9 * pt ** .5) * np.sqrt(np.clip(1 - ((d - R * .68) / (R * .34)) ** 2, 0, 1)), 0); s.pon(W, h + .05 * np.sin(TAU * d / .55) * (h > 0), .85)
        c = np.linspace(0, TAU, 80); s.cordon(np.c_[p[0] + R * .4 * np.cos(c), p[1] + R * .4 * np.sin(c)], .5, 1.35); h = np.where(d < R * .3, .9 + 1.2 * np.sqrt(np.clip(1 - (d / (R * .3)) ** 2, 0, 1)), 0); s.pon(W, h, .95)
    def voluta(s, p, a, R, giro=1, v=1.35, hojas=7, wl=3.1):
        t = np.linspace(0, 1, 120); r = R * (1 - t) ** .8 + .5; th = a + giro * v * TAU * t; c = np.array(p) - np.array([np.cos(a), np.sin(a)]) * R; P = np.c_[c[0] + (r + R * 0) * np.cos(th), c[1] + r * np.sin(th)]
        for k in range(hojas): i = int(6 + 70 * k / hojas); T = P[i + 1] - P[i]; b = np.arctan2(T[1], T[0]); s.hoja(P[i], b - giro * .75, 12.5 - k * 1.05, wl - k * .2, giro * -.2)
        for k in range(3): i = int(14 + 40 * k / 3); T = P[i + 1] - P[i]; b = np.arctan2(T[1], T[0]); s.hoja(P[i], b + giro * .8, 8.5 - k, 2.2, giro * .2, .9)
        s.cordon(P, .85, 1.5); s.roseta(P[-1], 2.6)
    def relleno(s, paso, r=1.35, tope=.05, prob=1.):
        g = np.arange(0, 100, paso)
        for j, y in enumerate(np.arange(0, 100, paso * .866)):
            for x in g + (j % 2) * paso / 2:
                q = np.array([x, y]) + s.r.uniform(-.25, .25, 2); i = (q / MM).astype(int) % n
                if s.H[i[1], i[0]] <= tope and s.r.random() < prob: s.lente(q, r * s.r.uniform(.85, 1.1))
    def guarda(s, f):
        H = s.H; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * MM); gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * MM); from_ = lambda g: np.clip(127.5 + g / 2.2 * 127, 0, 255)
        from scipy.ndimage import gaussian_filter as G; hueco = np.clip((H - G(H, 14, mode='wrap')) / 1.1, -.5, .5); T = np.where(H > .06, np.clip(s.S * (.74 + .5 * hueco), .28, 1), 0) * 255
        Image.fromarray(np.vstack([from_(gx), from_(gy), T]).astype(np.uint8)).save(AQ + f'/../public/tex/{f}.webp', quality=int(os.environ.get('Q', 72)), method=6); print(f, os.path.getsize(AQ + f'/../public/tex/{f}.webp') // 1024, 'KB', 'oro', (H > .06).mean().round(2))
def acanto():
    s = Lienzo(3)
    for x, y, a, g in ((25, 25, .4, 1), (75, 25, 2.6, -1), (25, 75, 3.6, -1), (75, 75, 5.8, 1)): s.voluta((x + 14 * np.cos(a), y + 14 * np.sin(a)), a, 14, g); s.voluta((x + 25, y + 25 * (1 if y < 50 else -1) + 6), a + 2, 7, -g, 1.1, 3, 1.7)
    for x, y in ((50, 0), (0, 50)): s.roseta((x, y), 6)
    for x, y in ((50, 50), (0, 0)):
        for k in range(8): s.hoja((x, y), k * TAU / 8, 9.5, 2.1)
        s.roseta((x, y), 4)
    s.relleno(2.75); s.guarda('bordado1')
def flores():
    s = Lienzo(8)
    for x, y, e in ((25, 25, 1), (75, 75, 1), (75, 25, .72), (25, 75, .72)):
        for k in range(6): s.hoja((x, y), k * TAU / 6 + .3, 15 * e, 4.6 * e, 0, 1.35)
        for k in range(6): s.hoja((x, y), k * TAU / 6 + .82, 11 * e, 2 * e, 0, .9)
        s.roseta((x, y), 5 * e)
    for j in range(2):
        t = np.linspace(0, 100, 260); y = 50 * j + 5 * np.sin(TAU * t / 50 + j * np.pi); s.cordon(np.c_[t, y], .8, 1.4)
        for i in range(0, 250, 14): b = np.arctan2(y[i + 1] - y[i], t[1]); sg = 1 if (i // 14) % 2 else -1; s.hoja((t[i], y[i]), b + sg * .85, 9, 2.2, -sg * .25)
    s.relleno(3.1, prob=.85); s.guarda('bordado2')
def ramos():
    s = Lienzo(21)
    for x, y, a in ((25, 25, .9), (75, 75, 4.0)):
        P = np.array([[x + 13 * np.cos(a) * u + 5 * np.sin(u * 3) * -np.sin(a), y + 13 * np.sin(a) * u + 5 * np.sin(u * 3) * np.cos(a)] for u in np.linspace(-1, 1, 60)]); s.cordon(P, .7, 1.2)
        for i in range(4, 56, 9): T = P[i + 1] - P[i]; b = np.arctan2(T[1], T[0]); s.hoja(P[i], b + .8, 7.5, 1.9, -.2); s.hoja(P[i], b - .8, 7.5, 1.9, .2)
        s.roseta(P[-1], 4.4); s.roseta(P[0], 3)
    for x, y in ((75, 25), (25, 75)):
        for k in range(6): s.hoja((x, y), k * TAU / 6, 7, 1.9)
        s.roseta((x, y), 3.2)
    s.relleno(7.2, 1.25); s.guarda('ramos')
if __name__ == '__main__': [f() for f in (acanto, flores, ramos)]
