"""Toro de lidia: parte de una malla anatómica CC0 (tools/fuentes/toro_cc0.glb, mint.gg, CC0 1.0) y la adapta al esqueleto del juego."""
import json, subprocess, os, numpy as np
from malla import *
from scipy.sparse.csgraph import dijkstra
R = os.path.dirname(os.path.abspath(__file__)); H = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import {BULL} from './src/skeletons.js';console.log(JSON.stringify(BULL))"], cwd=R + '/..'))
P, I = glb(R + '/fuentes/toro_cc0.glb'); P[:, 1] -= P[:, 1].min(); P[:, 2] = P[:, 2] * 1.1 + 0.25; P, I = soldar(P, I)
# astas: pieza aparte (cambian con la encornadura); el resto queda con la cepa cerrada
asta = lambda Q: (np.abs(Q[:, 0]) > 0.133) & (Q[:, 1] > 1.352) & (Q[:, 2] > 0.86)
ha = asta(P)[I].all(1); HP, HI = compactar(P, I[ha]); BP, BI = compactar(P, I[~ha])
B1, J1 = loop(BP, BI); B1 = suaviza(B1, J1, 1, 0.35)
HP2, HI2 = loop(HP, HI)
def recorrido(P, I):
    A = vecinos(len(P), I).tocoo(); G = sparse.csr_matrix((np.linalg.norm(P[A.row] - P[A.col], axis=1), (A.row, A.col)), shape=A.shape); u = np.zeros(len(P))
    for s in (1, -1):
        m = P[:, 0] * s > 0; d = dijkstra(G, indices=np.where(m & (np.abs(P[:, 0]) < 0.142))[0], min_only=True); u[m] = d[m] / d[m][np.isfinite(d[m])].max()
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
