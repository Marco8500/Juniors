"""Utilidades de malla compartidas: lectura GLB, soldado, subdivisión, pesos, oclusión y empaquetado .bin"""
import json, struct, numpy as np
from scipy import sparse
from scipy.spatial import cKDTree

def glb(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; T = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(B, T, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    p = j['meshes'][0]['primitives'][0]; return acc(p['attributes']['POSITION']).astype(float), acc(p['indices']).reshape(-1, 3).astype(int)

def soldar(P, I, eps=1e-5):
    _, idx, inv = np.unique(np.round(P / eps).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); I = inv[I]
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; return P[idx], I

def compactar(P, I, *extra):
    u, inv = np.unique(I, return_inverse=True); return (P[u], inv.reshape(I.shape), *[e[u] for e in extra])

def normales(P, I):
    N = np.zeros_like(P); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    for k in range(3): np.add.at(N, I[:, k], f)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-12)

def vecinos(n, I):
    e = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]])
    A = sparse.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)); A.data[:] = 1; return A

def media(A):
    d = np.asarray(A.sum(1)).ravel(); d[d == 0] = 1; return sparse.diags(1 / d) @ A

def suaviza(P, I, n=1, k=0.5, mu=None, mask=None):
    M = media(vecinos(len(P), I))
    for _ in range(n):
        for f in ([k] if mu is None else [k, mu]):
            D = (M @ P - P) * f; P = P + (D if mask is None else D * mask[:, None])
    return P

def loop(P, I):
    """Subdivisión de Loop"""
    n = len(P); e = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); op = np.concatenate([I[:, 2], I[:, 0], I[:, 1]]); s = np.sort(e, 1)
    u, inv, cnt = np.unique(s, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1); m = len(u); E = (P[u[:, 0]] + P[u[:, 1]]) / 2
    so = np.zeros((m, 3)); np.add.at(so, inv, P[op]); ok = cnt == 2; E[ok] = (P[u[ok, 0]] + P[u[ok, 1]]) * 3 / 8 + so[ok] / 8
    A = vecinos(n, I); d = np.asarray(A.sum(1)).ravel(); b = np.where(d == 3, 3 / 16, 3 / (8 * np.maximum(d, 1))); Q = P * (1 - d * b)[:, None] + (A @ P) * b[:, None]
    bd = np.zeros(n, bool); bd[u[~ok].ravel()] = True; Q[bd] = P[bd]
    a, bb, c = [n + inv[k * len(I):(k + 1) * len(I)] for k in range(3)]; i0, i1, i2 = I.T
    return np.vstack([Q, E]), np.vstack([np.c_[i0, a, c], np.c_[a, i1, bb], np.c_[c, bb, i2], np.c_[a, bb, c]])

def oclusion(P, I, radios=((0.03, 1.0), (0.09, 0.8)), n=48):
    """Concavidad a varias escalas: 1 = expuesto, 0 = pliegue"""
    N = normales(P, I); T = cKDTree(P); o = np.zeros(len(P))
    for r, w in radios:
        L = T.query(P, k=n, distance_upper_bound=r); d, ix = L; ok = np.isfinite(d) & (d > 0); ix = np.where(ok, ix, 0); v = P[ix] - P[:, None]; h = (v * N[:, None]).sum(2) / np.maximum(d, 1e-9); h = np.where(ok, h, 0); o += w * np.maximum(h, 0).sum(1) / np.maximum(ok.sum(1), 1) * 2.2
    o = media(vecinos(len(P), I)) @ o; return np.clip(1 - o, 0, 1)

def seg(P, a, b):
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1)

def cuatro(W):
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w = w / w.sum(1, keepdims=True); K = np.floor(w * 255 + 0.5).astype(int); K[:, 0] += 255 - K.sum(1); return o.astype(np.uint8), K.astype(np.uint8)

def pesos(P, I, H, permite, k=3.2, suave=4, eps=0.012):
    W = np.zeros((len(P), len(H)))
    for b, (nm, _, a, c, r) in enumerate(H): W[:, b] = np.where(permite(nm, P), 1 / (np.maximum(seg(P, a, c) - r, 0) + eps) ** k, 0)
    z = W.sum(1) == 0
    if z.any(): W[z] = W[np.where(~z)[0][cKDTree(P[~z]).query(P[z])[1]]]
    W /= W.sum(1, keepdims=True); M = media(vecinos(len(P), I))
    for _ in range(suave): W = W * 0.4 + (M @ W) * 0.6
    return W

def cuantiza(P):
    lo, hi = P.min(0), P.max(0); return np.round((P - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2'), lo, hi

def empaqueta(f, partes):
    """partes: dict(name,P,I,[N],[W],[uv],[ao],[morfos={nombre:delta}])"""
    head, bufs, off = [], [], 0
    def add(a):
        nonlocal off
        b = a.tobytes(); b += b'\0' * (-len(b) % 4); bufs.append(b); o = off; off += len(b); return o
    for p in partes:
        P, I = p['P'], p['I']; n = len(P); assert n < 65536, (p['name'], n); N = p.get('N'); N = normales(P, I) if N is None else N; Q, lo, hi = cuantiza(P)
        M = np.zeros((n, 4), np.int8); M[:, :3] = np.round(N * 127); M[:, 3] = np.round(p.get('ao', np.ones(n)) * 127)
        h = dict(name=p['name'], n=n, t=int(I.size), lo=lo.round(6).tolist(), hi=hi.round(6).tolist(), p=add(Q), nr=add(M))
        if 'W' in p: J, K = cuatro(p['W']); h['j'], h['w'] = add(J), add(K)
        if 'uv' in p: h['uv'] = add(np.round(np.clip(p['uv'], 0, 1) * 65535).astype('<u2'))
        if 'col' in p: h['c'] = add(np.round(np.clip(p['col'] if p['col'].shape[1] == 4 else np.c_[p['col'], np.ones(n)], 0, 1) * 255).astype(np.uint8))
        if 'morfos' in p:
            h['m'] = []
            for k, D in p['morfos'].items():
                s = float(np.abs(D).max()) or 1; dN = normales(P + D, I) - normales(P, I); ix = np.where((np.abs(D).max(1) > 2e-5))[0]
                h['m'].append(dict(k=k, s=s, n=len(ix), i=add(ix.astype('<u2')), d=add(np.round(D[ix] / s * 32767).astype('<i2')), q=add(np.round(np.clip(dN[ix] / 2, -1, 1) * 127).astype(np.int8))))
        h['i'] = add(I.astype('<u2')); head.append(h); print(f"{p['name']:<12}{n:>7} vértices {len(I):>7} triángulos")
    H = json.dumps(head, separators=(',', ':')).encode(); H += b' ' * (-len(H) % 4); d = struct.pack('<I', len(H)) + H + b''.join(bufs); open(f, 'wb').write(d); print(f, len(d) // 1024, 'KB')
