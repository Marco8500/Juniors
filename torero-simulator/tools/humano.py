"""Lectura de los datos humanos CC0 de MakeHuman (malla base, formas, pesos y accesorios). Los .pack solo hacen falta para regenerar los modelos:
paquete npm ara3d-data 1.4.0 (CC0-1.0), carpeta package/assets; su ruta se indica en la variable DATOS_HUMANOS."""
import gzip, json, os, struct, numpy as np
from scipy import sparse
A = os.environ.get('DATOS_HUMANOS', '/tmp/claude-0/s/806987337649/scratchpad/dl/ara3d-data/package/assets') + '/'
T = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint16Array': '<u2', 'Uint8Array': 'u1'}
def pack(f):
    b = open(A + f, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n
    return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
BM, BA = pack('base.pack'); TM, TA = pack('targets.pack'); N = BM['vertexCount']; P0 = BA['positions'].reshape(-1, 3).astype(float)
def tri(V, UV):
    V, UV = V.reshape(-1, 4), UV.reshape(-1, 4); a, b = np.vstack([V[:, [0, 1, 2]], V[:, [0, 2, 3]]]), np.vstack([UV[:, [0, 1, 2]], UV[:, [0, 2, 3]]]); k = (a[:, 0] != a[:, 1]) & (a[:, 1] != a[:, 2]) & (a[:, 0] != a[:, 2]); return a[k].astype(int), b[k].astype(int)
FV, FU = tri(BA['faceVerts'], BA['faceUVs']); UV = BA['uvs'].reshape(-1, 2)
def objetivo(n):
    s, c, k = TM['targets'][n]; i = np.cumsum(TA['idx'][s:s + c].astype(np.int64)); D = np.zeros((N, 3))
    for a, x in enumerate('xyz'): D[i, a] = (TA[x + 'lo'][s:s + c].astype(np.uint16) | (TA[x + 'hi'][s:s + c].astype(np.uint16) << 8)).cumsum(dtype=np.uint16).astype(np.int16) * k  # índices y valores van en diferencias
    return D
def suma(d): return sum((objetivo(k) * w for k, w in d.items()), np.zeros((N, 3)))
JN = [b['name'] for b in BM['bones']]; W = np.zeros((N, len(JN)))
_r = np.repeat(np.arange(N), np.diff(BA['wOff'])); np.add.at(W, (_r, BA['wBone']), BA['wVal'])
def nudo(P, n, e='head'): return P[BM['joints'][f'{n}____{e}']].mean(0)
class Pieza:
    """Malla accesoria (pelo, cejas, ropa…) ajustada a la malla base por combinación lineal de vértices"""
    def __init__(s, f):
        m, a = pack(f'proxies/{f}.pack'); s.n = m['vertexCount']; s.sc = m['scale']; r = a['refs'].astype(int); s.M = sparse.csr_matrix((a['weights'], (np.repeat(np.arange(s.n), 3), r)), shape=(s.n, N)); s.off = a['offsets'].reshape(-1, 3).astype(float); s.I, s.FU = tri(a['faceVerts'], a['faceUVs']); s.uv = a['uvs'].reshape(-1, 2); s.meta = m
    def pos(s, P): k = np.array([abs(P[a, i] - P[b, i]) / d for i, (a, b, d) in enumerate(s.sc)]); return s.M @ P + s.off * k
    def pesos(s): return s.M @ W
def partir(I, FU, *attrs):
    """Duplica vértices en costuras UV. Devuelve índices a vértice original, a uv, y triángulos"""
    k = I.astype(np.int64) * 10_000_000 + FU; u, inv = np.unique(k, return_inverse=True); return (u // 10_000_000).astype(int), (u % 10_000_000).astype(int), inv.reshape(I.shape)
