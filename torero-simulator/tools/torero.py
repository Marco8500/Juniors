"""Torero, cuadrilla y picador: anatomía humana CC0 (MakeHuman) + traje de luces cortado sobre el cuerpo. Genera man.bin, src/man.js y texturas."""
from humano import *
from malla import *
from scipy.sparse.csgraph import dijkstra
from PIL import Image
AQ = os.path.dirname(os.path.abspath(__file__)); u = 'macrodetails/universal-male-young-'; hh = 'macrodetails/height/male-young-'; pp = 'macrodetails/proportions/male-young-'; RG = BA['regions']
LR = lambda n, w: {n.replace('*', s): w for s in 'lr'}
CUERPO = {'macrodetails/caucasian-male-young': 1, u + 'averagemuscle-averageweight': .5, u + 'averagemuscle-minweight': .28, u + 'maxmuscle-averageweight': .22, hh + 'averagemuscle-averageweight-maxheight': .3, pp + 'averagemuscle-averageweight-idealproportions': .75}
ROSTRO = {'head/head-oval': .12, 'head/head-square': .28, 'chin/chin-bones-incr': .35, 'eyebrows/eyebrows-trans-forward': .35, 'mouth/mouth-upperlip-volume-decr': .5, 'mouth/mouth-lowerlip-volume-decr': .35, 'mouth/mouth-scale-horiz-incr': .2, 'neck/neck-scale-depth-incr': .15, 'chin/chin-width-incr': .3, 'nose/nose-hump-incr': .18, 'hip/hip-scale-horiz-decr': .5, 'chin/chin-prominent-incr': .15, 'forehead/forehead-nubian-incr': .2, 'nose/nose-scale-depth-incr': .2, 'nose/nose-width2-decr': .2, 'eyebrows/eyebrows-trans-down': .2, 'eyebrows/eyebrows-angle-down': .25, 'neck/neck-scale-horiz-decr': .15, **LR('cheek/*-cheek-volume-decr', .35), **LR('cheek/*-cheek-bones-incr', .25), **LR('armslegs/*-hand-fingers-diameter-incr', .15)}
B0 = P0 + suma(CUERPO) + suma(ROSTRO)
TOC = ((1.0, 1.0, 1.06, .003), 1.6435, (1.0, 1.0, 1.03, .003), 1.6455)
usados = np.unique(FV[RG[FV].max(1) < 10]); suelo = B0[usados, 1].min(); K = 1.76 / (B0[usados, 1].max() - suelo)
esc = lambda P: np.c_[P[:, 0] * K, (P[:, 1] - suelo) * K, P[:, 2] * K]
dz = nudo(B0, 'upperleg01.L')[2] * K; B = esc(B0) - [0, 0, dz]
def delta(d, k=1): return suma(d) * K * k
G = {'fuerte': delta({u + 'averagemuscle-averageweight': -.5, u + 'averagemuscle-minweight': -.28, u + 'maxmuscle-averageweight': .2, u + 'averagemuscle-maxweight': .3, u + 'maxmuscle-maxweight': .28})}
G['fuerte'][:, 1] -= (G['fuerte'][usados, 1][B[usados, 1] < .03]).mean()
# ---- esqueleto: articulaciones reales de esta anatomía ----
J = lambda n, e='head': nudo(B, n, e); tb = lambda *n: np.isin(JN, [m for m in n])
def hueso(n, p, a, b, r): return [n, p, [round(float(x), 4) for x in a], [round(float(x), 4) for x in b], r]
C = lambda p: np.array([0, p[1], p[2]]); MAN = [hueso('hips', '', C(J('upperleg01.L')) + [0, .03, 0], C(J('upperleg01.L')), .12), hueso('spine', 'hips', C(J('spine04')), C(J('spine03')), .1), hueso('chest', 'spine', C(J('spine02')), C(J('neck01')), .13), hueso('neck', 'chest', C(J('neck01')), C(J('head')), .05), hueso('head', 'neck', C(J('head')), C(J('head', 'tail')), .08)]
for s in 'LR': MAN += [hueso('clav' + s, 'chest', J('clavicle.' + s), J('shoulder01.' + s), .03), hueso('arm' + s, 'clav' + s, J('upperarm01.' + s), J('lowerarm01.' + s), .05), hueso('fore' + s, 'arm' + s, J('lowerarm01.' + s), J('wrist.' + s), .04), hueso('hand' + s, 'fore' + s, J('wrist.' + s), J('finger3-1.' + s), .03), hueso('leg' + s, 'hips', J('upperleg01.' + s), J('lowerleg01.' + s), .07), hueso('calf' + s, 'leg' + s, J('lowerleg01.' + s), J('foot.' + s), .05), hueso('foot' + s, 'calf' + s, J('foot.' + s), J('toe1-1.' + s), .04)]
def destino(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''; q = n.split('.')[0]
    if q in ('root', 'pelvis'): return 'hips'
    if q in ('spine05', 'spine04'): return 'hips' if q == 'spine05' else 'spine'
    if q == 'spine03': return 'spine'
    if q in ('spine02', 'spine01', 'breast'): return 'chest'
    if q.startswith('neck'): return 'neck'
    if q in ('clavicle', 'shoulder01'): return 'clav' + s
    if q.startswith('upperarm'): return 'arm' + s
    if q.startswith('lowerarm'): return 'fore' + s
    if q.startswith('wrist') or q.startswith('metacarpal') or q.startswith('finger'): return 'hand' + s
    if q.startswith('upperleg'): return 'leg' + s
    if q.startswith('lowerleg'): return 'calf' + s
    if q.startswith('foot') or q.startswith('toe'): return 'foot' + s
    return 'head'
hn = [h[0] for h in MAN]; R = np.zeros((len(JN), len(hn)))
for i, n in enumerate(JN): R[i, hn.index(destino(n))] = 1
WB = W @ R; WB[WB.sum(1) == 0, hn.index('head')] = 1; WB /= WB.sum(1, keepdims=True); hb = {h: np.array(MAN[i][2]) for i, h in enumerate(hn)}
# ---- operaciones de sastre: toda malla es combinación lineal de la base (así valen para cualquier constitución) ----
class Tela:
    def __init__(s, I, M=None):
        if M is None: v, inv = np.unique(I, return_inverse=True); I = inv.reshape(I.shape); M = sparse.csr_matrix((np.ones(len(v)), (np.arange(len(v)), v)), shape=(len(v), N))
        s.I, s.M = I, M
    @property
    def Q(s): return s.M @ B
    def corta(s, f):
        """Conserva f>0 cortando los triángulos por la curva f=0"""
        f = np.where(np.abs(f) < 1e-7, 1e-7, f); I = s.I; n = len(f); ed = {}; ra, rb, rw = [], [], []; out = []
        def m(a, b):
            k = (a, b) if a < b else (b, a)
            if k not in ed: ed[k] = n + len(ra); t = f[k[0]] / (f[k[0]] - f[k[1]]); ra.append(k[0]); rb.append(k[1]); rw.append(t)
            return ed[k]
        g = f[I] > 0; c = g.sum(1); out.append(I[c == 3])
        for t in np.where((c == 1) | (c == 2))[0]:
            a, b, d = I[t]; q = g[t]; r = 0
            while not (q[r] and not q[(r + 2) % 3]) if c[t] == 2 else not q[r]: r += 1
            a, b, d = np.roll(I[t], -r)
            if c[t] == 1: out.append([[a, m(a, b), m(a, d)]])
            else: x, y = m(b, d), m(a, d); out.append([[a, b, x], [a, x, y]])
        I = np.vstack(out).astype(int); k = np.arange(len(ra)); rw = np.array(rw); E = sparse.vstack([sparse.identity(n), sparse.csr_matrix((np.r_[1 - rw, rw], (np.r_[k, k], np.r_[ra, rb])), shape=(len(ra), n))]).tocsr()
        v, inv = np.unique(I, return_inverse=True); s.I, s.M = inv.reshape(I.shape), (E @ s.M)[v]; return s
    def sub(s):
        n = s.M.shape[0]; I = s.I; e = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); op = np.concatenate([I[:, 2], I[:, 0], I[:, 1]]); q = np.sort(e, 1); x, inv, c = np.unique(q, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1); m = len(x); r = np.arange(m); ok = c == 2; w = np.where(ok, 3 / 8, .5)
        E = sparse.csr_matrix((np.r_[w, w], (np.r_[r, r], np.r_[x[:, 0], x[:, 1]])), shape=(m, n)) + sparse.csr_matrix((np.where(ok[inv], 1 / 8, 0), (inv, op)), shape=(m, n))
        A = vecinos(n, I); d = np.asarray(A.sum(1)).ravel(); b = np.where(d == 3, 3 / 16, 3 / (8 * np.maximum(d, 1))); bd = np.zeros(n, bool); bd[x[~ok].ravel()] = True; Ab = sparse.csr_matrix((np.ones(2 * (~ok).sum()), (np.r_[x[~ok, 0], x[~ok, 1]], np.r_[x[~ok, 1], x[~ok, 0]])), shape=(n, n)); db = np.maximum(np.asarray(Ab.sum(1)).ravel(), 1)
        S = sparse.diags(np.where(bd, .75, 1 - d * b)) + sparse.diags(np.where(bd, 0, b)) @ A + sparse.diags(np.where(bd, .25 / db, 0)) @ Ab
        k = [n + inv[j * len(I):(j + 1) * len(I)] for j in range(3)]; i0, i1, i2 = I.T; s.I = np.vstack([np.c_[i0, k[0], k[2]], np.c_[k[0], i1, k[1]], np.c_[k[2], k[1], i2], np.c_[k[0], k[1], k[2]]]); s.M = (sparse.vstack([S, E]) @ s.M).tocsr(); return s
    def lisa(s, n, mask=None, k=.5, mu=-.52, borde=False):
        nv = s.M.shape[0]; L = media(vecinos(nv, s.I)) - sparse.identity(nv); m = np.ones(nv) if mask is None else mask.astype(float); m = m.copy()
        if not borde: m[s.borde()] = 0
        D = sparse.diags(m)
        for _ in range(n):
            s.M = s.M + k * (D @ (L @ s.M))
            if mu: s.M = s.M + mu * (D @ (L @ s.M))
            s.M.data[np.abs(s.M.data) < 1e-4] = 0; s.M.eliminate_zeros()
        return s
    def aristas_borde(s):
        e = np.vstack([s.I[:, [0, 1]], s.I[:, [1, 2]], s.I[:, [2, 0]]]); q = np.sort(e, 1); _, inv, c = np.unique(q, axis=0, return_inverse=True, return_counts=True); return e[c[inv.reshape(-1)] == 1]
    def borde(s): return np.unique(s.aristas_borde())
    def dist(s, sel=None):
        Q = s.Q; A = vecinos(len(Q), s.I).tocoo(); g = sparse.csr_matrix((np.linalg.norm(Q[A.row] - Q[A.col], axis=1), (A.row, A.col)), shape=A.shape); b = s.borde(); b = b if sel is None else b[sel(Q[b])]
        return np.minimum(dijkstra(g, indices=b, min_only=True), 9) if len(b) else np.full(len(Q), 9.)
piezas = []
def cose(tela, zona, off, uv, vuelta=0.0, dist=None, selb=None, extra=None):
    """Da grosor (off: función o número), remata los bordes (vuelta) y registra la prenda con zona, distancia al borde y uv en metros"""
    Q = tela.Q; o = off(Q) if callable(off) else np.full(len(Q), off); d = tela.dist(selb) if dist is None else dist; M, I = tela.M, tela.I; UVm = uv(Q); w = M @ WB; w = np.maximum(w, 0); w /= w.sum(1, keepdims=True)
    def arma(b): q = M @ b; return q + normales(q, I) * o[:, None]
    p = arma(B); mor = {k: arma(B + D) - p for k, D in G.items()}; n0 = normales(p, I); ex = np.zeros(len(p)) if extra is None else extra
    J2 = I; z = np.full(len(p), zona)
    if vuelta:
        e = tela.aristas_borde(); bv, inv = np.unique(e, return_inverse=True); inv = inv.reshape(e.shape); a = len(p); nb = len(bv); q = p[bv]; r = q - n0[bv] * vuelta
        J2 = np.vstack([I, np.c_[a + inv[:, 1], a + inv[:, 0], a + nb + inv[:, 0]], np.c_[a + inv[:, 1], a + nb + inv[:, 0], a + nb + inv[:, 1]]])
        ac = lambda x, y=None: np.concatenate([x, x[bv], x[bv] if y is None else y]); p = np.vstack([p, q, r]); mor = {k: np.vstack([D, D[bv], D[bv]]) for k, D in mor.items()}; w, d, UVm, z, ex = ac(w), ac(d), ac(UVm), ac(z), ac(ex)
    for q in 'LR': i, j = hn.index('hand' + q), hn.index('fore' + q); w[:, j] += w[:, i]; w[:, i] = 0 # la bocamanga va con el antebrazo, no con la mano
    piezas.append(dict(P=p, I=J2, W=w, z=z, d=d, uv=UVm, m=mor, e=ex)); return tela
def pega(P, I, zona, tela=None, w=None, uv=None):
    P = np.asarray(P, float); I = np.asarray(I)
    """Adorno rígido: hereda pesos y constitución del punto más cercano de lo ya cosido"""
    if w is None:
        base = np.vstack([q['P'] for q in piezas[:NB]]); ww = np.vstack([q['W'] for q in piezas[:NB]]); c = P.mean(0); i = cKDTree(base).query(c)[1]; w = np.repeat(ww[i][None], len(P), 0); mor = {k: np.repeat(np.vstack([q['m'][k] for q in piezas[:NB]])[i][None], len(P), 0) for k in G}
    else: mor = {k: np.zeros_like(P) for k in G}
    piezas.append(dict(P=P, I=I, W=w, z=np.full(len(P), zona), d=np.full(len(P), .1), uv=np.zeros((len(P), 2)) if uv is None else uv, m=mor, e=np.zeros(len(P))))
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
cara = lambda *r: FV[np.isin(RG[FV], r).all(1) | (np.isin(RG[FV], r).any(1) & (RG[FV].max(1) < 10))]
yc, yw, yk, ya, yn = hb['hips'][1], J('spine03')[1], hb['calfL'][1], hb['footL'][1], hb['neck'][1]
def eje(Q, a, b):  # coordenadas alrededor de un miembro: ángulo desde fuera (0) hacia dentro (pi), t a lo largo, metros
    d = b - a; L = np.linalg.norm(d); d = d / L; s = np.sign(a[0]); f = np.array([s, 0, 0.]); f = f - d * (f @ d); f /= np.linalg.norm(f); g = np.cross(d, f); r = Q - a; x, y = r @ f, r @ g; return np.abs(np.arctan2(y, x)), r @ d, np.hypot(x, y), L
def uvpierna(Q): s = Q[:, 0] > 0; o = np.zeros((len(Q), 2)); r = [eje(Q, hb['leg' + c] + [0, .1, 0], hb['foot' + c]) for c in 'LR']; a = np.where(s, r[0][0], r[1][0]); return np.c_[a * .075, Q[:, 1]]
def uvtorso(Q): return np.c_[np.abs(np.arctan2(Q[:, 0], -(Q[:, 2] - .0))) * .15, Q[:, 1]]
def brazoT(Q):
    r = []
    for c in 'LR':
        a1 = eje(Q, hb['arm' + c], hb['fore' + c]); a2 = eje(Q, hb['fore' + c], hb['hand' + c]); en = a1[1] > a1[3]; r.append((np.where(en, a2[0], a1[0]), np.where(en, a1[3] + np.maximum(a2[1], 0), a1[1]), a1[3] + a2[3]))
    s = Q[:, 0] > 0; return np.where(s, r[0][0], r[1][0]), np.where(s, r[0][1], r[1][1]), r[0][2]
# medias y pie
t = Tela(cara(8, 9)); Q = t.Q; zt = Q[:, 2].max(); za = hb['footL'][2]; t.corta(np.minimum(yk + .03 - Q[:, 1], zt - .074 - Q[:, 2])); t.lisa(14, t.Q[:, 1] < .22); t.sub(); medias = t; cose(t, 1, .002, uvpierna)
def horma(s, ex, zona, corte, alto=1.0, v0=0.):
    """Zapatilla: secciones medidas del pie, cerradas en punta redonda y con suela plana"""
    q = B[usados]; q = q[(q[:, 1] < .13) & (q[:, 0] * s > 0)]; z0, z1 = q[:, 2].min(), q[:, 2].max(); nz, na = 64, 40; zs = z0 + (z1 - z0) * (1 - np.cos(np.linspace(0, np.pi, nz))) / 2; c, w, h = [], [], []
    for z_ in zs:
        r_ = np.abs(q[:, 2] - np.clip(z_, z0 + .012, z1 - .012)); k = q[r_ < max(.011, np.sort(r_)[24])]; b = k[k[:, 1] < .06]; b = b if len(b) > 2 else k; c.append((b[:, 0].min() + b[:, 0].max()) / 2); w.append((b[:, 0].max() - b[:, 0].min()) / 2); h.append(min(k[:, 1].max(), .088))
    f = lambda a: np.convolve(np.pad(a, 6, 'edge'), np.ones(13) / 13, 'valid'); c, w, h = f(f(c)), f(w), f(h); t_ = (zs - z0) / (z1 - z0); pu = np.sqrt(np.clip(1 - np.clip((t_ - .72) / .28, 0, 1) ** 2.4, 0, 1)) * np.sqrt(np.clip(1 - np.clip((.2 - t_) / .2, 0, 1) ** 2.4, 0, 1))
    P = []; th = np.linspace(-.5 * np.pi, 1.5 * np.pi, na, endpoint=False); sg = lambda x, p: np.sign(x) * np.abs(x) ** p
    for k in range(nz):
        a = 0 if k in (0, nz - 1) else w[k] * pu[k] + ex * min(1, 1.6 * pu[k]); fl = .35 if t_[k] > .5 else .80; H_ = h[k] * alto * (fl + (1 - fl) * pu[k]) + ex; P.append(np.c_[c[k] + a * sg(np.cos(th), .82), np.maximum(H_ * (.42 + .58 * sg(np.sin(th), .8)) - H_ * .16, 0), np.full(na, zs[k] + ex * (2 * t_[k] - 1))])
    P = np.vstack(P); I = []
    for k in range(nz - 1):
        for j_ in range(na): n = (j_ + 1) % na; I += [[k * na + j_, k * na + n, (k + 1) * na + j_], [(k + 1) * na + j_, k * na + n, (k + 1) * na + n]]
    I = np.array(I); T_ = Tela(I, sparse.identity(len(P), format='csr')); T_.corta(corte(P)); P, I = T_.M @ P, T_.I; w_ = np.zeros((len(P), len(hn))); m = hn.index('foot' + 'LR'[s < 0]); w_[:, m] = 1
    if np.einsum('ij,ij->i', np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), P[I].mean(1) - P.mean(0)).mean() < 0: I = I[:, ::-1]
    su = (P[I][:, :, 1] < .004).all(1) & (zona == 0)  # la suela es pieza aparte: canto limpio
    for J_, zz in ((I[~su], zona), (I[su], 10)):
        if len(J_): u_, j_ = np.unique(J_, return_inverse=True); pega(P[u_], j_.reshape(-1, 3), zz, w=w_[u_])
    if zona == 0: hormas.append((P, normales(P, I), s))
    if zona == 0:  # ribete de la boca, negro y fino
        nx = dict(T_.aristas_borde().tolist())
        while nx:  # solo la boca: los otros bordes son los cierres de punta y talón
            c = [next(iter(nx))]
            while c[-1] in nx: c.append(nx.pop(c[-1]))
            C = P[c]
            if np.ptp(C[:, 2]) > .06: ribetes.append((C[:-1], w_[0]))
    return P
emp = lambda g: .043 + .024 * sm(za + .02, za - .05, g[:, 2]) + .05 * np.maximum(0, (g[:, 2] - zt + .085) / .03) ** 1.5 - g[:, 1]
NB = 0; zap = []; ribetes = []; hormas = []
for s_ in (1, -1): zap.append(horma(s_, .0058, 0, emp)); horma(s_, .0008, 1, lambda g: g[:, 2] - (zt - .085))
# la media queda por dentro de la zapatilla, sin asomar por el cuero
mp = piezas[0]; Pm = mp['P']
for Pz, Nz, s_ in hormas:
    k = np.where((Pm[:, 0] * s_ > 0) & (emp(Pm) > -.004) & (Pm[:, 1] < .11))[0]
    for _ in range(4):
        dd, i = cKDTree(Pz).query(Pm[k], 4); sd = np.einsum('ijk,ijk->ij', Pm[k][:, None] - Pz[i], Nz[i]).max(1); n = Nz[i[:, 0]]; Pm[k] -= n * (np.maximum(0, sd + .0022) * sm(-.004, .002, emp(Pm[k])))[:, None]
    w0 = np.zeros(len(hn)); w0[hn.index('foot' + 'LR'[s_ < 0])] = 1; b = sm(-.004, .004, emp(Pm[k]))[:, None]; mp['W'][k] = mp['W'][k] * (1 - b) + w0 * b
# taleguilla: tirante, muy alta de talle, hasta debajo de la rodilla
t = Tela(cara(2, 3, 7, 8)); Q = t.Q; t.corta(np.minimum(Q[:, 1] - (yk - .045), yw + .045 - Q[:, 1])); t.lisa(16); t.lisa(10, t.Q[:, 1] > yc - .1, .5, -.4); t.sub(); cose(t, 2, lambda Q: .0045 + .004 * sm(yk + .1, yk - .04, Q[:, 1]) + .006 * sm(yc - .12, yc - .02, Q[:, 1]) * (Q[:, 2] > .05) * np.exp(-(Q[:, 0] / .06) ** 2), uvpierna, .004, selb=lambda q: q[:, 1] < yk + .1); tale = t; TALE = piezas[-1]
# camisa, faja y cuello
t = Tela(cara(1, 2, 4)); Q = t.Q; t.corta(np.minimum(np.minimum(Q[:, 1] - (yw + .03), .235 - np.abs(Q[:, 0])), yn + .022 + .25 * np.maximum(0, -(Q[:, 2])) - Q[:, 1])); t.lisa(14); t.sub(); Q = t.Q; t.corta(np.where(Q[:, 1] > yn - .05, .105 - np.hypot(Q[:, 0], Q[:, 2] - J('neck01')[2]), np.where(Q[:, 2] > .0, .09 - np.abs(Q[:, 0]) + .3 * np.maximum(0, yw + .16 - Q[:, 1]), -1))); camb = t; cose(t, 4, .0035, lambda Q: np.c_[np.abs(Q[:, 0]), Q[:, 1]], 0); camisa = t; CAMI = len(piezas) - 1
def ccuello(Q): return Q[:, 1] - yn - .2 * (-Q[:, 2])
# chaleco: abierto en pico sobre la camisa, asoma entre los delanteros de la chaquetilla
t = Tela(camisa.I.copy(), camisa.M.copy()); Q = t.Q; t.corta(np.where(Q[:, 2] > 0, np.minimum(np.abs(Q[:, 0]) - .024 - .046 * sm(yw + .09, yn - .06, Q[:, 1]), yn - .03 - Q[:, 1]), -1)); cose(t, 13, .0062, uvtorso, .003); piezas[-1]['chal'] = True
t = Tela(cara(2, 3)); Q = t.Q; t.corta(np.minimum(Q[:, 1] - (yw - .005), yw + .110 - Q[:, 1])); t.lisa(20); t.sub(); t.corta(np.minimum(t.Q[:, 1] - (yw + .02), yw + .088 - t.Q[:, 1])); cose(t, 3, lambda Q: .0145 - .0100 * sm(yw + .050, yw + .072, Q[:, 1]), uvtorso, .008)
# chaquetilla: cuerpo y mangas de una pieza, abierta delante
ab = lambda Q: .062 + .30 * np.maximum(0, yw + .16 - Q[:, 1]) + .10 * np.maximum(0, Q[:, 1] - (yn - .08))
def fcuello(Q): return np.hypot(Q[:, 0] * .92, Q[:, 2] - J('neck01')[2]) - .066 + 3 * np.maximum(0, yn - .03 - .05 * sm(0, .06, Q[:, 2] - J('neck01')[2]) - Q[:, 1])
def fchaq(Q): _, l, L = brazoT(Q); enb = np.abs(Q[:, 0]) > .2; return np.where(enb, (L - .012 - l), np.minimum(np.minimum(np.where(Q[:, 2] > .02, np.abs(Q[:, 0]) - ab(Q), 9), fcuello(Q)), np.where(np.abs(Q[:, 0]) < .2, Q[:, 1] - (yw + .062 + .02 * (Q[:, 2] > 0) * 0), 9)))
t = Tela(cara(1, 2, 4, 5, 6)); Q = t.Q; t.corta(np.where(np.abs(Q[:, 0]) > .2, 1, np.minimum(Q[:, 1] - (yw + .03), yn + .06 - Q[:, 1]))); _, l_, L_ = brazoT(t.Q); br = np.abs(t.Q[:, 0]) > .2; t.lisa(16, np.where(br, .5 * sm(L_ - .02, L_ - .11, l_), 1)); t.lisa(8, np.abs(t.Q[:, 0]) < .24, .5, -.35); t.sub(); t.corta(fchaq(t.Q)); 
def uvchaq(Q): a, l, L = brazoT(Q); b = np.abs(Q[:, 0]) > .205; c = uvtorso(Q); return np.where(b[:, None], np.c_[a * .055, .9 + l], c)
def ochaq(Q): _, l, L = brazoT(Q); b = np.abs(Q[:, 0]); mg = .009 + .004 * sm(L - .08, L, l); return mg + (.017 - mg) * sm(.25, .16, b)
Q = t.Q; zj = np.where(np.abs(Q[:, 0]) > .205, 7, 6); chaq = t; cose(t, 6, ochaq, uvchaq, .008, extra=sm(.19, .215, np.abs(Q[:, 0]))); NB = len(piezas)
# hombreras: plancha rígida y abombada que vuela sobre el hombro
CH, DH, NH = hb['armL'] + [.030, .014, 0], np.array([.62, -.78, 0]), np.array([.78, .62, 0])
def fhom(Q): r = np.c_[np.abs(Q[:, 0]), Q[:, 1:]] - CH; return np.minimum(.097 - (np.abs(r @ DH * .93) ** 2.6 + np.abs(r[:, 2] * 1.08) ** 2.6) ** (1 / 2.6), r @ NH + .02)
t = Tela(chaq.I.copy(), chaq.M.copy()); t.corta(fhom(t.Q)); t.lisa(20, None, .5, -.45); hombre = t
def uvh(Q): r = np.c_[np.abs(Q[:, 0]), Q[:, 1:]] - CH; return np.c_[r[:, 2] + .15, .2 + r @ DH]
d = t.dist(); cose(t, 8, lambda Q: .023 + .021 * sm(0, .055, d), uvh, .015, dist=d); hom = piezas[-1]
# ---- pasamanería: morilla (borlitas de seda), cazoletas, alamares y machos ----
def torno(perfil, n=6, petalo=0):  # perfil [(r,y)]; uv: vuelta y recorrido
    a = np.arange(n + 1) / n * TAU; m = 1 + petalo * np.abs(np.cos(a * n / 4)); f = np.array(perfil, float); l = np.r_[0, np.cumsum(np.hypot(*np.diff(f, axis=0).T))]; P = np.vstack([np.c_[np.cos(a) * r * m, np.full(n + 1, y), np.sin(a) * r * m] for r, y in f]); uv = np.vstack([np.c_[a / TAU * .5, np.full(n + 1, .1 + q)] for q in l]); I = []
    for k in range(len(f) - 1):
        for i in range(n): q = k * (n + 1); I += [[q + i, q + n + 1 + i, q + i + 1], [q + i + 1, q + n + 1 + i, q + n + 2 + i]]
    I = np.array(I); return P, I[:, ::-1] if f[0][1] < f[-1][1] else I, uv
TAU = 2 * np.pi
MACHO = [(.0004, .0125), (.0042, .0110), (.0062, .0060), (.0050, .0010), (.0032, -.0010), (.0060, -.0035), (.0078, -.0085), (.0066, -.0130), (.0048, -.0145), (.0074, -.0190), (.0092, -.0360), (.0088, -.0420), (.0006, -.0425)]
def cazo(R, h): return [(.0003, h), (R * .22, h * .97), (R * .33, h * .62), (R * .46, h * .86), (R * .60, h * .72), (R * .70, h * .40), (R * .84, h * .52), (R, 0)]
_o = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1.]]); _i = np.array([[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]); _e = np.sort(np.vstack([_i[:, [0, 1]], _i[:, [1, 2]], _i[:, [2, 0]]]), 1); _u, _k = np.unique(_e, axis=0, return_inverse=True); _k = _k.reshape(-1) + 6
BOLA = np.vstack([_o, (_o[_u[:, 0]] + _o[_u[:, 1]]) / np.sqrt(2)]); IBOLA = np.vstack([np.c_[_i[:, 0], _k[:8], _k[16:]], np.c_[_k[:8], _i[:, 1], _k[8:16]], np.c_[_k[16:], _k[8:16], _i[:, 2]], np.c_[_k[:8], _k[8:16], _k[16:]]])
def orienta(P, abajo, fuera): y = -np.asarray(abajo, float); y /= np.linalg.norm(y); z_ = fuera - y * (fuera @ y); z_ /= np.linalg.norm(z_); x = np.cross(y, z_); return P @ np.vstack([x, y, z_])
def linea(P, paso):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; m = max(2, int(round(d[-1] / paso))); s = (np.arange(m) + .5) * d[-1] / m; return np.c_[[np.interp(s, d, P[:, k]) for k in range(3)]].T
def cadena(tela, Q, sel):
    e = tela.aristas_borde(); e = e[sel(Q[e].mean(1))]; nx = dict(e.tolist()); st = set(nx) - set(nx.values()); out = []
    while nx:
        a = next(iter(st)) if st else next(iter(nx)); st.discard(a); c = [a]
        while c[-1] in nx: c.append(nx.pop(c[-1]))
        out.append(Q[c])
    return [c for c in out if len(c) > 4]
def bola(p, r, zona=11): pega(BOLA * r + p, IBOLA, zona)
def cuelga(p, k, abajo, fuera, pompon=True):
    a = np.asarray(abajo, float); a /= np.linalg.norm(a); P, I, uv = torno(MACHO, 8); pega(orienta(P * k, a, fuera) + p + a * .0125 * k, I, 9, uv=uv)
    if pompon: bola(p + a * .0265 * k, .0066 * k)
def cazoleta(p, n, R, h, joya=True):
    P, I, uv = torno(cazo(R, h), 16, .07); pega(orienta(P, -n, np.array([.1, 1, .2])) + p, I, 9, uv=uv)
    if joya: P, I, uv = torno([(.0002, R * .26), (R * .15, R * .20), (R * .24, 0)], 8); pega(orienta(P, -n, np.array([.1, 1, .2])) + p + n * h * .93, I, 12, uv=uv)
def tubo(C, r, zona=9, n=6):
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; up = np.array([.13, .3, .94]); A_ = np.cross(T, up); A_ /= np.linalg.norm(A_, axis=1)[:, None]; B_ = np.cross(T, A_); a = np.arange(n) / n * TAU; P = (C[:, None] + r * (np.cos(a)[None, :, None] * A_[:, None] + np.sin(a)[None, :, None] * B_[:, None])).reshape(-1, 3); I = []
    for k in range(len(C) - 1):
        for i in range(n): j = (i + 1) % n; q = k * n; I += [[q + i, q + j, q + n + i], [q + j, q + n + j, q + n + i]]
    return P, np.array(I)
class Sobre:  # punto y normal de una prenda cosida, para apoyar adornos encima
    def __init__(s, pz, m, I): s.P = pz['P'][:m]; s.N = normales(s.P, I); s.t = cKDTree(s.P)
    def __call__(s, p, k=6): d, i = s.t.query(p, k); w = 1 / (d + 1e-4); w /= w.sum(); n = (s.N[i] * w[:, None]).sum(0); return (s.P[i] * w[:, None]).sum(0), n / np.linalg.norm(n)
SH = Sobre(hom, len(hombre.Q), hombre.I); lh = lambda P: (np.c_[np.abs(P[:, 0]), P[:, 1:]] - CH) @ DH
for ch in cadena(hombre, SH.P, lambda m: m[:, 0] == m[:, 0]):
    for q in linea(ch, .0092): bola(q + SH(q)[1] * .002, .0056)
    ml = linea(ch, .0165); s = np.sign(ch[:, 0].mean()); bajo = lh(ml) > .045
    for q in ml[bajo]: n = SH(q)[1]; cuelga(q + n * .001, .86, np.array([s * .28, -.96, 0]), n)
for s in (1, -1):
    for l_, z_, R_ in ((.0, .0, .0215), (.046, -.040, .0165), (.046, .040, .0165), (-.042, -.036, .0145), (-.042, .036, .0145), (.058, .0, .0135)):
        k = (SH.P[:, 0] * s > 0); r = np.c_[np.abs(SH.P[:, 0]), SH.P[:, 1:]] - CH; i = np.where(k)[0][np.argmin(((r @ DH - l_) ** 2 + (r[:, 2] - z_) ** 2)[k])]; p, n = SH(SH.P[i]); cazoleta(p, n, R_, R_ * .52)
# delanteros: morilla en el canto y dos calles de alamares con sus borlas
SC = Sobre(piezas[NB - 1], len(chaq.Q), chaq.I); Qc = SC.P
for ch in cadena(chaq, Qc, lambda m: (m[:, 2] > .02) & (np.abs(m[:, 0]) < .19) & (m[:, 1] > yw + .066) & (m[:, 1] < yn - .02) & (np.abs(np.abs(m[:, 0]) - ab(m)) < .03)):
    for q in linea(ch, .0098): bola(q + SC(q)[1] * .002, .0054)
    s = np.sign(ch[:, 0].mean()); cu = ch[(ch[:, 1] < yn - .085) & (ch[:, 1] > yw + .10)]
    for q in linea(cu, .042):
        pts = []
        for dx, R_ in ((.020, .0118), (.047, .0138)): p, n = SC(q + [s * dx, .004, 0]); cazoleta(p, n, R_, R_ * .5, dx > .03); cuelga(p + n * .004 + [0, -R_ * .7, 0], .62, np.array([0, -1, .04]), n); pts.append(p + n * .002)
        C = np.linspace(q, pts[1], 9); C = np.array([SC(c)[0] + SC(c)[1] * .0022 for c in C])
        for e in (-.0035, .0035): P, I = tubo(C + [0, e, 0], .0018); pega(P, I, 9)
# taleguilla: golpes en lo alto del muslo, cordón y machos bajo la rodilla
ST = Sobre(TALE, len(tale.Q), tale.I)
for s in (1, -1):
    for x, y in ((.088, .005), (.094, -.045), (.100, -.095)):
        k = np.where((ST.P[:, 0] * s > 0) & (ST.N[:, 2] > .2))[0]; i = k[np.argmin((np.abs(ST.P[k, 0]) - x) ** 2 + (ST.P[k, 1] - yc - y) ** 2)]; p, n = ST(ST.P[i]); cazoleta(p, n, .0138, .0068); cuelga(p + n * .004 - [0, .010, 0], .66, np.array([0, -1, .02]), n)
    for ch in cadena(tale, ST.P, lambda m: (m[:, 1] < yk + .1) & (m[:, 0] * s > 0)):
        C = np.vstack([ch, ch[:2]]); C = C + (C - ch.mean(0)) * [1, 0, 1] / np.linalg.norm((C - ch.mean(0)) * [1, 0, 1], axis=1)[:, None] * .0018
        for e in (.010, .0165): P, I = tubo(C + [0, e, 0], .0027); pega(P, I, 9)
        for da, k_ in ((.55, 1.45), (.95, 1.45)):  # por fuera y algo adelantados
            v = np.array([s * np.cos(da - .35), 0, np.sin(da - .35)]); i = np.argmax((ch - ch.mean(0)) @ v); p = ch[i] + v * .008 + [0, .008, 0]; bola(p + v * .001, .0085, 9); cuelga(p - [0, .004, 0], k_, np.array([0, -1, 0]) + v * .10, v, True)
# cuello de camisa: tirilla, doblez y dos picos
CUE = B[np.isin(np.arange(N), np.unique(cara(1, 2)))]; ejn = J('neck01'); 
def radio(phi, f):  # radio del cuello en el ángulo phi (0 = frente) a la altura f sobre el plano inclinado del cuello
    q = CUE[np.abs(CUE[:, 1] - yn - .2 * -CUE[:, 2] - f) < .011]; a = np.arctan2(q[:, 0], q[:, 2] - ejn[2]); r = np.hypot(q[:, 0], q[:, 2] - ejn[2]); w = np.exp(-(np.abs(np.arctan2(np.sin(a - phi), np.cos(a - phi))) / .2) ** 2) + 1e-9; return (r * w).sum() / w.sum()
ph = np.linspace(.085, TAU - .085, 72); P, uv = [], []; fila = []
for a in ph:
    af = min(a, TAU - a); pico = np.exp(-((af - .30) / .24) ** 2) if af > .30 else 1 - .25 * (.30 - af) / .215; baja = .041 + .025 * pico; r0, r1 = radio(a, .012), radio(a, .036); alto = .043; col_ = []
    for f, r in ((.004, r0 + .0045), (.024, (r0 + r1) / 2 + .0045), (alto - .003, r1 + .0055), (alto, r1 + .0078), (alto - .004, r1 + .0105), (alto - baja * .5, r1 + .0125 + .006 * pico), (alto - baja, max(r1 + .015, r0 + .010) + .016 * pico)):
        z = ejn[2] + r * np.cos(a); col_.append([r * np.sin(a), yn + f - .2 * z, z])
    P += col_; uv += [[.3, .1 + .01 * k] for k in range(7)]
P = np.array(P); I = []
for k in range(71):
    for j_ in range(6): q = k * 7 + j_; I += [[q, q + 1, q + 7], [q + 7, q + 1, q + 8]]
I = np.array(I); I = I if np.einsum('ij,ij->i', normales(P, I)[5::7], (P[5::7] - [0, 0, ejn[2]]) * [1, 0, 1]).mean() > 0 else I[:, ::-1]
_b = cKDTree(B[usados]); _d, _q = _b.query(P, 6); w = WB[usados][_q].mean(1); pega(P, I, 4, w=w, uv=np.array(uv)); piezas[-1]['m'] = {k: D[usados][_q].mean(1) for k, D in G.items()}
# corbatín: nudo de verdad y pala sobre la pechera
Qs = piezas[CAMI]['P']; fr = Qs[(np.abs(Qs[:, 0]) < .03) & (Qs[:, 2] > 0)]; m_ = 30; ys = np.linspace(yn - .006, yw + .062, m_); zs = np.array([fr[np.argsort(np.abs(fr[:, 1] - y))[:14], 2].max() for y in ys]); zs = np.convolve(np.pad(zs, 3, 'edge'), np.ones(7) / 7, 'valid') + .004; an = .0085 + .0070 * sm(0, .55, np.linspace(0, 1, m_)); P = []; c_ = np.linspace(-1, 1, 7)
for y, z, a in zip(ys, zs, an): P += [[a * c, y, z + .0045 * (1 - c * c) - .0015 * abs(c)] for c in c_]
P = np.array(P); I = np.array([t_ for k in range(m_ - 1) for j_ in range(6) for t_ in ([k * 7 + j_, (k + 1) * 7 + j_, k * 7 + j_ + 1], [k * 7 + j_ + 1, (k + 1) * 7 + j_, (k + 1) * 7 + j_ + 1])]); w = np.zeros((len(P), len(hn))); w[:, hn.index('chest')] = 1; h = sm(hb['chest'][1] + .02, hb['chest'][1] - .06, P[:, 1]); w[:, hn.index('chest')] -= h; w[:, hn.index('spine')] = h; pega(P, I, 5, w=w)
nP, nI, _ = torno([(.0095, .0005), (.0152, -.0015), (.0148, -.0065), (.0118, -.0165), (.0092, -.0215), (.0080, -.0225)], 14); nP[:, 2] *= .52; zf = radio(0, .02) + ejn[2]; pega(nP + [0, yn + .030 - .2 * zf, zf + .013], nI, 5)
# zapatilla: ribete de la boca y lazada negra sobre el empeine
for C, w_ in ribetes:
    m = len(C); C = np.array([C[np.arange(k - 3, k + 4) % m].mean(0) for k in range(m)]); C = np.vstack([C, C[:1]]); P, I = tubo(C, .0018, 0, 6); pega(P, I, 0, w=np.repeat(w_[None], len(P), 0))
    s = np.sign(C[:, 0].mean()); q = C[np.argmax(C[:, 2])] + [0, .002, .002]; x, y_, z_ = q
    for a in (-1, 1):
        lp, li, _ = torno([(.0006, 0), (.0042, -.004), (.0078, -.013), (.0070, -.021), (.0010, -.0245)], 10); lp[:, 0] *= .42; lp = orienta(lp, np.array([a, .06, .10]), np.array([0, 1., .5])) + q + [0, .003, 0]; pega(lp, li, 0, w=np.repeat(w_[None], len(lp), 0))
        u = np.linspace(0, 1, 8)[:, None]; ct = q + u * np.array([a * .017, -.006, .024]) + np.sin(u * np.pi) * [0, .002, 0]; P, I = tubo(ct, .0016, 0, 5); pega(P, I, 0, w=np.repeat(w_[None], len(P), 0))
    P = BOLA * [.0048, .0042, .0048] + q + [0, .0032, 0]; pega(P, IBOLA, 0, w=np.repeat(w_[None], len(P), 0))
# castañeta: moña negra prendida en la nuca, bajo la montera
hw = np.zeros(len(hn)); hw[hn.index('head')] = 1; cn = B[np.isin(np.arange(N), np.unique(FV))]; cn = cn[(np.abs(cn[:, 0]) < .02) & (np.abs(cn[:, 1] - (yn + .175)) < .012)]; zc = cn[:, 2].min(); c0 = np.array([0, yn + .175, zc - .021])
P, I, uv = torno([(.0004, .010), (.008, .0098), (.0145, .0065), (.0170, 0), (.0150, -.006), (.004, -.010)], 14, .05); P = orienta(P, np.array([0, .12, 1.]), np.array([0, 1., 0])) * [1, 1, .62] + c0 + [0, 0, .010]; pega(P, I, 5, w=np.repeat(hw[None], len(P), 0)); print('castañeta', c0.round(3))
# ---- une el traje ----
of = np.cumsum([0] + [len(p['P']) for p in piezas]); cat = lambda k: np.concatenate([p[k] for p in piezas]); TP = cat('P'); TI = np.vstack([p['I'] + o for p, o in zip(piezas, of)]); d = cat('d')
traje = dict(name='traje', P=TP, I=TI, W=cat('W'), uv=np.clip(cat('uv'), 0, 1.999) / 2, col=np.c_[cat('z') / 16, np.clip(d / .1, 0, 1), cat('e')], ao=oclusion(TP, TI, ((.02, .9), (.06, .6))), morfos={k: np.vstack([p['m'][k] for p in piezas]) for k in G}); N1 = normales(TP, TI); traje['N'] = N1
# bocamanga: ningún vértice del dobladillo sobresale del contorno
_, l_, L_ = brazoT(TP); m_ = (np.abs(TP[:, 0]) > .3) & (l_ > L_ - .03)
for c in 'LR':
    o_ = m_ & ((TP[:, 0] > 0) == (c == 'L')); A_ = hb['fore' + c]; d_ = hb['hand' + c] - A_; d_ /= np.linalg.norm(d_); r_ = TP[o_] - A_; ax_ = r_ @ d_; q_ = r_ - ax_[:, None] * d_; h_ = np.linalg.norm(q_, axis=1); TP[o_] = A_ + ax_[:, None] * d_ + q_ * np.minimum(1, .0365 / h_)[:, None]
traje['P'] = TP; traje['N'] = normales(TP, TI)
# ---- carne: cabeza y manos ----
E = lambda n, w=1: {'expression/units/caucasian/' + n: w}
GF = {'parpado': {**E('eye-left-closure'), **E('eye-right-closure')}, 'entorna': {**E('eye-left-slit', .7), **E('eye-right-slit', .7)}, 'ceno': {**E('eyebrows-left-down'), **E('eyebrows-right-down')}, 'alza': {**E('eyebrows-left-inner-up', .7), **E('eyebrows-right-inner-up', .7), **E('eyebrows-left-up', .5), **E('eyebrows-right-up', .5)}, 'abre': E('mouth-open', .75), 'aprieta': {**E('mouth-compression', .8), **E('mouth-depression', .25)}, 'sonrie': {**E('mouth-corner-puller', .9), **E('mouth-parling', .3)}, 'esfuerzo': {**E('mouth-retraction', .8), **E('mouth-open', .25), **E('nose-compression', .5)},
  'v_nariz': {'nose/nose-hump-incr': .55, 'nose/nose-scale-depth-incr': .5, 'nose/nose-scale-vert-incr': .3, 'nose/nose-point-down': .4}, 'v_ancho': {'chin/chin-width-incr': .7, 'head/head-square': .6, 'chin/chin-prominent-incr': .4, 'nose/nose-width3-incr': .4, **LR('cheek/*-cheek-volume-incr', .3)}, 'v_fino': {'head/head-triangular': 0, 'head/head-invertedtriangular': .5, 'chin/chin-width-decr': .5, 'chin/chin-height-incr': .35, 'nose/nose-width2-decr': .5, 'mouth/mouth-scale-horiz-decr': .3}, 'v_edad': {'macrodetails/caucasian-male-young': -.55, 'macrodetails/caucasian-male-old': .55, 'mouth/mouth-laugh-lines-in': .5}}
H = {k: delta(v) for k, v in GF.items()}
def aisla(D, vivo):  # deja quietos cuello bajo y ojos
    return D * (sm(yn + .02, yn + .07, B[:, 1]) * vivo)[:, None]
H = {k: aisla(D, 1) for k, D in H.items()}; H['fuerte'] = G['fuerte']
def carne(name, FVs, FUs, morfos, mapuv):
    vi, ui, I = partir(FVs, FUs, None); P = B[vi]; Ib = FVs; NB_ = normales(B, FV[RG[FV].max(1) < 11]); return dict(name=name, P=P, I=I, W=WB[vi], uv=mapuv(UV[ui]), N=NB_[vi], ao=oclusion(B, FV[RG[FV].max(1) < 11], ((.012, .9), (.035, .7)))[vi], morfos={k: D[vi] for k, D in morfos.items()}, vi=vi)
# atlas de piel: cabeza a la izquierda, manos a la derecha
CA, MA = (1256, 340, 2048, 1764), (672, 1610, 1580, 2048)  # recortes en px de 2048
MANO = (980, 1800, 1040, 1840)  # dorso de la mano: tono de la muñeca
AW, AH = (CA[2] - CA[0]) + (MA[3] - MA[1]), CA[3] - CA[1]
uvc = lambda q: np.c_[(q[:, 0] * 2048 - CA[0]) / AW, ((1 - q[:, 1]) * 2048 - CA[1]) / AH]
def uvm(q): x, y = q[:, 0] * 2048 - MA[0], (1 - q[:, 1]) * 2048 - MA[1]; return np.c_[(CA[2] - CA[0] + (MA[3] - MA[1]) - y) / AW, x / AH]
os.makedirs(AQ + '/../public/tex', exist_ok=True)
for src, dst in (('young_caucasian_male', 'piel1'), ('middleage_caucasian_male', 'piel2')):
    im = Image.open(A + f'textures/skin_{src}.jpg').convert('RGB'); h = np.asarray(im.crop(MANO)).reshape(-1, 3); fondo = tuple(int(x) for x in np.median(h, 0)); a = Image.new('RGB', (AW, AH), fondo); a.paste(im.crop(CA), (0, 0)); a.paste(im.crop(MA).rotate(-90, expand=True), (CA[2] - CA[0], 0)); a.save(AQ + f'/../public/tex/{dst}.jpg', quality=84); print(dst, a.size)
m = np.isin(RG[FV], [0, 1]).any(1) & (RG[FV].max(1) < 10) & (ccuello(B[FV].reshape(-1, 3)).reshape(-1, 3).min(1) > .004); cab = carne('head', FV[m], FU[m], H, uvc)
NITIDO, VALLE = 2.2, .0016; BULTO = ((.0052, .0085, .0075), (.0042, .0052, .0062), (.0018, .005, .0055))  # alto y radios del hueso en cada articulación
POSE_R, POSE_P = ((.2, .34, .18), (0, .1, .1), .15), ((1.25, 1.5, .75), (.2, .6, .8), .75)
# manos: posición relajada y puño. Cada falange es recta y el giro se concentra en su articulación
def rota(ax, a): K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
uni = lambda v: v / np.linalg.norm(v)
DEDOS = {(s, f, k): JN.index(f'finger{f}-{k + 1}.{s}') for s in 'LR' for f in range(1, 6) for k in range(3)}
WS = W.copy(); _c = [i for (s, f, k), i in DEDOS.items() if f > 1]; _t = WS.sum(1, keepdims=True); _m = WS[:, _c].sum(1) > .02; WS[_m] = WS[_m] ** NITIDO; WS *= _t / np.maximum(WS.sum(1, keepdims=True), 1e-9)
def esqueleto(ang, pulgar, opone=0):
    T_, nud = {}, []
    for s in 'LR':
        sg = 1 if s == 'L' else -1; pl = J('wrist.' + s); dd = uni(J('finger3-1.' + s) - pl); lat = J('finger2-1.' + s) - J('finger5-1.' + s); lat = uni(lat - dd * (lat @ dd)); palma = np.cross(lat, dd) * -sg
        for f in range(1, 6):
            Mt = np.eye(4)
            for k in range(3):
                n = f'finger{f}-{k + 1}.{s}'; o = J(n); dr = uni(J(n, 'tail') - o); ax = uni(np.cross(dr, palma) if f > 1 else np.cross(dr, palma * .55 - lat * .8)); a = ang[k] * (1, 1, 1, .98, .9)[f - 1] if f > 1 else pulgar[k]; r = rota(ax, a)
                if k == 0 and f == 1 and opone: r = rota(dd, opone * sg) @ r  # el pulgar cruza la palma y monta sobre los dedos cerrados
                if k == 0 and f > 1: r = rota(palma, (f - 3) * .07 * sg) @ r  # reúne los dedos
                sal = Mt[:3, :3] @ rota(ax, a / 2) @ uni(np.cross(ax, dr)) * -1  # hacia dónde asoma el hueso: bisectriz del codo que forma la articulación
                nud.append((s, f, k, Mt[:3, :3] @ o + Mt[:3, 3], sal, Mt[:3, :3] @ ax, a)); X = np.eye(4); X[:3, :3] = r; X[:3, 3] = o - r @ o; Mt = Mt @ X; T_[DEDOS[s, f, k]] = Mt.copy()
    return T_, nud
def dobla(P, E):
    Q = P.copy()
    for i, X in E[0].items(): Q += WS[:, i][:, None] * ((P @ X[:3, :3].T + X[:3, 3]) - P)
    return Q
# relieve del hueso: nudillo de la mano, nudillo medio y el de la punta; entre nudillo y nudillo la piel se hunde
def huesos(Q, N, Wq, E):
    D = np.zeros_like(Q)
    for s, f, k, o, sal, ax, a in E[1]:
        if f == 1 and k == 0: continue
        propio = Wq[:, [DEDOS[s, f, j] for j in range(3)]].sum(1); ajeno = sum(Wq[:, DEDOS[s, g, j]] for g in range(1, 6) if g != f for j in range(3)); v = Q - o; lado = (Q[:, 0] > 0) == (s == 'L'); u = np.clip(a / 1.3, 0, 1)
        t = v @ ax; al = v @ uni(np.cross(sal, ax)); dorso = np.clip((N @ sal + .15) / .8, 0, 1) * (v @ sal > -.002) * lado; peso = np.clip(1 - 2 * ajeno, 0, 1) * (1 if k == 0 else np.clip(propio * 1.5, 0, 1)); alto, rl, rt = BULTO[k]; tam = (.9, .95, 1.06, 1, .82)[f - 1]
        D += (sal * ((alto * (.22 + .78 * u) * tam * np.exp(-(al / rl) ** 2 - (t / rt) ** 2)) * dorso * peso)[:, None])
        if k == 0: D -= sal * ((VALLE * (.3 + .7 * u) * np.exp(-(al / .011) ** 2) * (np.exp(-((np.abs(t) - .0105) / .0035) ** 2))) * dorso)[:, None]
    return Q + D
# subdivide redondeando cada arista según las normales de sus extremos
def refina(I, n):
    e = np.sort(np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); a, b, c = (n + inv.reshape(-1)).reshape(3, -1); return u, np.vstack([np.c_[I[:, 0], a, c], np.c_[a, I[:, 1], b], np.c_[c, b, I[:, 2]], np.c_[a, b, c]])
def medio(P, N, u): A, B_, na, nb = P[u[:, 0]], P[u[:, 1]], N[u[:, 0]], N[u[:, 1]]; m = (A + B_) / 2; return np.vstack([P, m + .5 * ((A - m) * na).sum(1, keepdims=True) * na * .8 + .5 * ((B_ - m) * nb).sum(1, keepdims=True) * nb * .8])
def suelda(P, I): _, a, b = np.unique(np.round(P, 6), axis=0, return_index=True, return_inverse=True); return b.reshape(-1)[I], b.reshape(-1), a
def nsold(P, I, sol): i, b, a = sol; return normales(P[a], i)[b]
Er, Ep = esqueleto(*POSE_R), esqueleto(*POSE_P); rel, pun = dobla(B, Er), dobla(B, Ep); FT = FV[RG[FV].max(1) < 11]
_, l, L = brazoT(B); m = np.isin(RG[FV], [5, 6]).all(1) & (l[FV].min(1) > L - .06); mano = carne('hands', FV[m], FU[m], {'fuerte': G['fuerte']}, uvm); vi = mano['vi']; I0 = mano['I']; u, I2 = refina(I0, len(vi)); mix = lambda A: np.vstack([A, (A[u[:, 0]] + A[u[:, 1]]) / 2])
Wq = mix(WS[vi]); reposo = medio(B[vi], normales(B, FT)[vi], u); sol = suelda(reposo, I2); posa = {}
for n_, Q_, E_ in (('r', rel, Er), ('p', pun, Ep)): q = medio(Q_[vi], normales(Q_, FT)[vi], u); posa[n_] = huesos(q, nsold(q, I2, sol), Wq, E_)
ocl = lambda P: oclusion(P, I2, ((.006, .8), (.02, .75))); d_ = posa['p'] - posa['r']; iz = reposo[:, :1] > 0
mano = dict(name='hands', P=posa['r'], I=I2, W=mix(mano['W']), uv=mix(mano['uv']), N=nsold(posa['r'], I2, sol), ao=mix(mano['ao'][:, None])[:, 0] * (.35 * ocl(posa['r']) + .65 * ocl(posa['p'])), morfos={'punoL': d_ * iz, 'punoR': d_ * ~iz, 'fuerte': mix(mano['morfos']['fuerte'])}); print('mano', len(reposo), len(I2))
fuera_ = (mano['uv'] < .002).any(1) | (mano['uv'] > .998).any(1); lisos = mano['I'][fuera_[mano['I']].any(1)]
for _ in range(30): fuera_[lisos] = True; lisos = mano['I'][fuera_[mano['I']].any(1)]  # toda la isla de la muñeca
print('muñeca lisa', fuera_.sum(), 'de', len(fuera_)); mano['uv'][fuera_] = [.83, .82]
manoLo = {k: v[:len(vi)] for k, v in mano.items() if k not in ('name', 'I', 'morfos')} | dict(name='handsLo', I=I0, morfos={k: d[:len(vi)] for k, d in mano['morfos'].items()})  # la misma mano sin subdividir, para verla de lejos
agarre = (pun[W[:, JN.index('finger3-1.L')] > .5].mean(0) + pun[W[:, JN.index('finger3-3.L')] > .5].mean(0)) / 2
# ---- cejas, pestañas, pelo y ojos ----
def acces(name, f, quien, extra=None):
    p = Pieza(f); vi, ui, I = partir(p.I, p.FU); q = p.pos(B0); q = esc(q) - [0, 0, dz]; w = p.pesos() @ R; w[w.sum(1) < 1e-6, hn.index('head')] = 1; w /= w.sum(1, keepdims=True); Pq = q if extra is None else extra(q); uv = p.uv[ui]
    return dict(name=name, P=Pq[vi], I=I, W=w[vi], uv=np.c_[uv[:, 0], 1 - uv[:, 1]], N=normales(Pq, p.I)[vi], morfos={k: np.asarray(p.M @ H[k])[vi] for k in quien})
gest = ['parpado', 'entorna', 'ceno', 'alza', 'esfuerzo', 'v_nariz', 'v_ancho', 'v_fino', 'v_edad', 'fuerte']; pelo = ['v_ancho', 'v_fino', 'v_edad', 'v_nariz', 'fuerte']
cejas = acces('cejas', 'eyebrows_eyebrow009', gest); pest = acces('pestanas', 'eyelashes_eyelashes01', gest); p1 = acces('pelo1', 'hair_short04', pelo, lambda q: np.c_[q[:, 0], np.where(q[:, 1] < 1.615, 1.615 - (1.615 - q[:, 1]) * .5, q[:, 1]), q[:, 2] + .35 * np.maximum(0, 1.615 - q[:, 1]) * .5]); p2 = acces('pelo2', 'hair_short02', pelo); p3 = acces('pelo3', 'hair_short01', pelo); p4 = acces('pelo4', 'hair_culturalibre_hair_02', pelo)
ey = esc(Pieza('eyes_high-poly').pos(B0)) - [0, 0, dz]; el = ey[ey[:, 0] > 0]; lo, hi = el.min(0), el.max(0); er = (hi - lo)[:2].mean() / 2; ec = [float((lo[0] + hi[0]) / 2), float((lo[1] + hi[1]) / 2), float(hi[2] - er)]
for n in ('eyebrows_eyebrow009', 'eyelashes_eyelashes01', 'hair_short04', 'hair_short02', 'hair_short01', 'hair_culturalibre_hair_02'):
    im = Image.open(A + f'textures/{n}.png').convert('RGBA'); im = im.resize((1024, 1024) if 'hair' in n else (512, 256) if 0 else (512, 512), Image.LANCZOS); a = np.asarray(im).astype(float); lum = a[..., :3] @ [.3, .59, .11]; al = a[..., 3]; g = 255 * np.clip(lum / max(np.percentile(lum[al > 128], 98), 1), 0, 1) ** (1.5 if 'hair' in n else 1) * .95; Image.fromarray(np.dstack([g, g, g, al]).astype(np.uint8)).quantize(128, method=2).save(AQ + '/../public/tex/' + {'eyebrows_eyebrow009': 'cejas', 'eyelashes_eyelashes01': 'pestanas', 'hair_short04': 'pelo1', 'hair_short02': 'pelo2', 'hair_short01': 'pelo3', 'hair_culturalibre_hair_02': 'pelo4'}[n] + '.png', optimize=True)
hc = B[(RG == 0) & (B[:, 1] > ec[1] + .03)]; bc = B[BM['joints']['oris05____head']].mean(0); men = J('jaw', 'tail'); cr = dict(boca=float(bc[1]), bocaz=float(bc[2]), menton=float(men[1]), top=float(hc[:, 1].max()), x=float(hc[:, 0].max()), z0=float(hc[:, 2].min()), z1=float(hc[:, 2].max()))
# montera y castoreño: se ajustan al cráneo
tk = np.load(AQ + '/fuentes/tocados.npz'); cz = (cr['z0'] + cr['z1']) / 2; toc = []
for n, a, sc, dy in (('montera', 'm', TOC[0], TOC[1]), ('castoreno', 'c', TOC[2], TOC[3])):
    P = tk[a + 'P'].astype(float); P = (P - [0, 1.62, -.01]) * [sc[0], sc[1], sc[2]] + [0, dy, cz + sc[3]]; w = np.zeros((len(P), len(hn))); w[:, hn.index('head')] = 1; toc.append(dict(name=n, P=P, I=tk[a + 'I'].astype(int), W=w))
import fast_simplification as fs
def aligera(p, nombre, n):  # pieza lisa sin zonas: menos triángulos con los mismos pesos y gestos
    u = np.unique(p['I']); q, j = compactar(p['P'], p['I']); q, j = soldar(q, j, 1e-5); a, b = fs.simplify(q.astype(np.float32), j.astype(np.int32), max(0, 1 - n / len(p['I'])), agg=2.0); a = a.astype(float); N = p['N'] if 'N' in p else normales(p['P'], p['I']); N1 = normales(a, b); ix = cKDTree(np.c_[p['P'], N * .01]).query(np.c_[a, N1 * .01])[1]
    r = dict(name=nombre, P=a, I=b.astype(int), N=N1, W=p['W'][ix], **{k: p[k][ix] for k in ('uv', 'ao', 'col') if k in p})
    if p.get('morfos'): r['morfos'] = {k: d[ix] for k, d in p['morfos'].items()}
    return r
def ligero(p, nombre, n, adornos=True):
    zv = np.round(p['col'][:, 0] * 16); fijo = (zv[p['I'][:, 0]] >= 9) & (zv[p['I'][:, 0]] != 10) & (zv[p['I'][:, 0]] != 13); I_ad = p['I'][fijo] if adornos else p['I'][:0]; todo = p; p = {**p, 'I': p['I'][~fijo] if adornos else p['I']}
    # prenda a prenda, para que ningún color salte de una a otra
    zo = np.c_[np.round(p['col'][:, 0] * 16), p['col'][:, 2] > .5] @ [2, 1]; zt = zo[p['I']].astype(int); Ps, Is, ix, o = [], [], [], 0
    for z in np.unique(zt[:, 0]):
        ti = p['I'][zt[:, 0] == z]; u = np.unique(ti); q, j = compactar(p['P'], ti); q, j = soldar(q, j, 1e-5); a, b = fs.simplify(q.astype(np.float32), j.astype(np.int32), max(0, 1 - n / len(p['I'])), agg=3.0); a = a.astype(float); N1 = normales(a, b)
        ix.append(u[cKDTree(np.c_[p['P'][u], p['N'][u] * .01]).query(np.c_[a, N1 * .01])[1]]); Ps.append(a); Is.append(b + o); o += len(a)
    p = todo
    if len(I_ad): # la pasamanería se aligera aparte, pieza a pieza de color
        for z in np.unique(zv[I_ad[:, 0]]):
            ti = I_ad[zv[I_ad[:, 0]] == z]; u = np.unique(ti); q, j = compactar(p['P'], ti); a, b = fs.simplify(q.astype(np.float32), j.astype(np.int32), .48 if z == 9 else 0., agg=4.0); a = a.astype(float); ix.append(u[cKDTree(p['P'][u]).query(a)[1]]); Ps.append(a); Is.append(b + o); o += len(a)
    ix = np.concatenate(ix); return dict(name=nombre, P=np.vstack(Ps), I=np.vstack(Is).astype(int), N=p['N'][ix], W=p['W'][ix], **{k: p[k][ix] for k in ('uv', 'ao', 'col') if k in p}, morfos={k: d[ix] for k, d in p.get('morfos', {}).items()})
empaqueta(AQ + '/../public/models/man.bin', [ligero(traje, 'trajeMin', 6500, False), aligera(cab, 'headMin', 2600), aligera(toc[0], 'monteraMin', 1400), aligera(toc[1], 'castorenoMin', 1400), aligera(manoLo, 'handsMin', 2000), ligero(traje, 'trajeLo', 14000), traje, cab, manoLo, mano, cejas, pest, p1, p2, p3, p4] + toc)
open(AQ + '/../src/man.js', 'w').write('// Generado por tools/torero.py: articulaciones medidas sobre la anatomía\nexport const MAN = ' + json.dumps(MAN) + ';\nexport const OJOS = ' + json.dumps(dict(c=[round(x, 4) for x in ec], r=round(float(er), 4))) + ', AGARRE = ' + json.dumps([round(float(x), 4) for x in agarre]) + ', CRANEO = ' + json.dumps({k: round(v, 4) for k, v in cr.items()}) + ';\n')
np.savez(os.environ.get('TMPD', '/tmp') + '/torero.npz', B=B); print('suelo', B[usados].min(0), 'altura caderas', yc); print(open(AQ + '/../src/man.js').read()[-400:])
