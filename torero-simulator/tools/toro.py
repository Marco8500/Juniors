"""Toro de lidia: parte de una malla anatómica CC0 (tools/fuentes/toro_cc0.glb, mint.gg, CC0 1.0) y la adapta al esqueleto del juego."""
import json, subprocess, os, numpy as np
from malla import *
from scipy.sparse.csgraph import dijkstra
R = os.path.dirname(os.path.abspath(__file__)); H = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import {BULL} from './src/skeletons.js';console.log(JSON.stringify(BULL))"], cwd=R + '/..'))
P, I = glb(R + '/fuentes/toro_cc0.glb'); P[:, 1] -= P[:, 1].min(); P[:, 2] = P[:, 2] * 1.1 + 0.25; P, I = soldar(P, I)
# astas: pieza aparte (cambian con la encornadura); el resto queda con la cepa cerrada
asta = lambda Q: (np.abs(Q[:, 0]) > 0.133) & (Q[:, 1] > 1.352) & (Q[:, 2] > 0.86)
ha = asta(P)[I].all(1); HP, HI = compactar(P, I[ha]); BP, BI = compactar(P, I[~ha])
def cepas(P, I, tapa):
    """Iguala el borde cortado del nacimiento del asta y, en la cabeza, lo cierra con un rodete de piel."""
    E = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); S = {tuple(e) for e in E}; nxt = {a: b for a, b in S if (b, a) not in S and np.abs(P[a, 0]) > .1 and P[a, 1] > 1.3 and P[a, 2] > .84}; P = P.copy(); I = [I]; extra = []
    while nxt:
        a0 = next(iter(nxt)); L = [a0]; b = nxt.pop(a0)
        while b != a0 and b in nxt: L.append(b); b = nxt.pop(b)
        if len(L) < 6: continue
        L = np.array(L); s = np.sign(P[L, 0].mean()); Q = P[L]; c = Q.mean(0); eje = np.array([s * .93, .30, .05]); eje /= np.linalg.norm(eje); D = Q - c; D -= (D @ eje)[:, None] * eje; r = np.linalg.norm(D, axis=1); u = np.array([0, 0, 1.]) - eje[2] * eje; u /= np.linalg.norm(u); w = np.cross(eje, u); g = np.arctan2(D @ w, D @ u); g = np.unwrap(g); g = g[0] + np.linspace(0, 1, len(L), endpoint=False) * np.sign(g[-1] - g[0]) * 2 * np.pi; R0 = np.median(r); print('cepa', len(L), 'radio', R0.round(3), c.round(3))
        P[L] = c + (np.cos(g)[:, None] * u * 1.05 + np.sin(g)[:, None] * w) * R0
        if tapa:
            for k, (e, h) in enumerate(((.86, .014), (.55, .016))):
                n0 = len(P); P = np.vstack([P, c + (P[L] - c) * e + eje * h]); M = np.arange(n0, n0 + len(L)); prev = L if k == 0 else prev; sg = np.roll(np.arange(len(L)), -1); I.append(np.c_[prev[sg], prev, M]); I.append(np.c_[prev[sg], M, M[sg]]); prev = M
            P = np.vstack([P, c + eje * .016]); I.append(np.c_[prev[sg], prev, np.full(len(L), len(P) - 1)])
    return P, np.vstack(I)
BP, BI = cepas(BP, BI, True); HP, HI = cepas(HP, HI, False)
# pecho: se borra el surco central del escaneo; rabo: caña fina y borlón de cerdas en la punta
mk = np.exp(-(BP[:, 0] / .055) ** 2) * (BP[:, 2] > .28) * np.clip((1.02 - BP[:, 1]) / .1, 0, 1) * (BP[:, 1] > .4); BP = suaviza(BP, BI, 26, .5, None, mk)
esr = lambda p: (np.abs(p[:, 0]) < .06) & (p[:, 2] < -.69) & (p[:, 1] < .97)
q = esr(BP); y = BP[q, 1]; act = np.interp(y, [.25, .32, .4, .48, .56, .64, .72, .9], [.010, .018, .028, .038, .040, .022, .022, .030]); obj = np.interp(y, [.25, .30, .38, .46, .54, .64, .8, .9], [.012, .022, .026, .019, .0145, .0155, .021, .030]); k = np.minimum(obj / act, 1.05); BP[q, 0] *= k; BP[q, 2] = -.748 + (BP[q, 2] + .748) * k
rn = np.random.default_rng(5); CP, CI = [], []; o = len(BP)
for m in range(46):
    a, R0 = rn.uniform(0, 2 * np.pi), .021 * rn.uniform(.2, 1) ** .5; y0, y1 = rn.uniform(.36, .5), rn.uniform(.13, .23); w0 = rn.uniform(.0035, .006); on = rn.uniform(-.012, .012, 2)
    for e, t in enumerate((0, .35, .7, 1)):
        ab = R0 * (.75 + .65 * np.sin(np.pi * min(t, .85))); c = np.array([np.cos(a) * ab, y0 + (y1 - y0) * t, -.748 + np.sin(a) * ab]) + np.array([on[0], 0, on[1]]) * t * t; w = w0 * (1 - t) ** .6 + .0004
        for j in range(3): CP.append(c + w * np.array([np.cos(j * 2.094 + a), 0, np.sin(j * 2.094 + a)]))
    for e in range(3):
        for j in range(3): A, B = o + m * 12 + e * 3 + j, o + m * 12 + e * 3 + (j + 1) % 3; CI += [[A, B, A + 3], [B, B + 3, A + 3]]
BP = np.vstack([BP, CP]); BI = np.vstack([BI, CI])
B1, J1 = loop(BP, BI); B1 = suaviza(B1, J1, 1, 0.35)
HP2, HI2 = loop(HP, HI)
def recorrido(P, I):
    A = vecinos(len(P), I).tocoo(); G = sparse.csr_matrix((np.linalg.norm(P[A.row] - P[A.col], axis=1), (A.row, A.col)), shape=A.shape); u = np.zeros(len(P))
    for s in (1, -1):
        m = P[:, 0] * s > 0; d = dijkstra(G, indices=np.where(m & (np.abs(P[:, 0]) < np.abs(P[m, 0]).min() + 0.02))[0], min_only=True); u[m] = d[m] / d[m][np.isfinite(d[m])].max()
    return np.clip(np.nan_to_num(u), 0, 1)
def permite(n, p):
    x, y, z = p.T; lado = x > -0.012 if n.endswith('L') else x < 0.012 if n.endswith('R') else np.ones(len(p), bool)
    rabo = ((z < -0.712 - np.clip(0.98 - y, 0, 0.06) * 0.2) & (np.abs(x) < 0.075) & (y < 1.0)) | ((y < 0.62) & (np.abs(x) < 0.08) & (z < -0.6))
    if n.startswith('tail'): return rabo | ((y > 0.9) & (y < 1.04) & (z < -0.66) & (np.abs(x) < 0.05))
    r = lado & ~rabo
    if n.startswith('ear'): return r & (np.abs(x) > 0.135) & (y < 1.36) & (y > 1.24) & (z < 0.96) & (z > 0.82)
    if n == 'head': return r & (z > 0.84)
    if n.startswith('neck'): return r & (z > 0.42) & (y > 0.62)
    if n[:-1] in ('forearm', 'cannonF', 'hoofF'): return r & (y < 0.64) & (z > 0) & (np.abs(x) > 0.09)
    if n[:-1] in ('shin', 'cannonH', 'hoofH'): return r & (y < 0.66) & (z < 0) & (np.abs(x) > 0.07)
    return r & (y > 0.3)
def parte(name, P, I, s): W = pesos(P, I, H, permite, 3.4, s); return dict(name=name, P=P, I=I, W=W, ao=oclusion(P, I))
empaqueta(R + '/../public/models/bull.bin', [parte('body', B1, J1, 9), parte('bodyLo', BP, BI, 5), dict(name='horns', P=HP2, I=HI2, ao=recorrido(HP2, HI2))])
