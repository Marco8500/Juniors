"""Caballo de picar: malla CC0 (tools/fuentes/caballo_cc0.glb, mint.gg, CC0 1.0), peto acolchado y silla hechos a su medida."""
import io, json, os, struct, numpy as np
from PIL import Image
from malla import *
from scipy.spatial import cKDTree
R = os.path.dirname(os.path.abspath(__file__)); F = R + '/fuentes/caballo_cc0.glb'
P, I = glb(F); b = open(F, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; pr = j['meshes'][0]['primitives'][0]; a = j['accessors'][pr['attributes']['TEXCOORD_0']]; v = j['bufferViews'][a['bufferView']]
UV = np.frombuffer(B, '<f4', a['count'] * 2, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, 2)
m = j['materials'][pr['material']]; ti = m['pbrMetallicRoughness']['baseColorTexture']['index']; im = j['images'][j['textures'][ti].get('source', j['textures'][ti].get('extensions', {}).get('EXT_texture_webp', {}).get('source'))]; v = j['bufferViews'][im['bufferView']]
img = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB'); print(img.size, UV.min(0), UV.max(0)); img.resize((1024, 1024), Image.LANCZOS).save(R + '/../public/tex/caballo.jpg', quality=86)
P[:, 1] -= P[:, 1].min(); print('orig', P.min(0), P.max(0))
if P[P[:, 1] > .9 * P[:, 1].max(), 2].mean() < 0: P = P * [-1, 1, -1]
cr = P[(np.abs(P[:, 0]) < .03) & (np.abs(P[:, 2] - P[:, 2].mean()) < .1 * np.ptp(P[:, 2]))][:, 1].max(); P *= 1.5 / cr; P[:, 2] -= (P[P[:, 1] < .1][:, 2].min() + P[P[:, 1] < .1][:, 2].max()) / 2 + .05; print('caballo', P.min(0).round(2), P.max(0).round(2))
Q, J = soldar(P, I); N = normales(Q, J); N = N[cKDTree(Q).query(P)[1]]; ao = oclusion(Q, J)[cKDTree(Q).query(P)[1]]
# contorno del tronco en planta, para el peto
t = P[(P[:, 1] > .85) & (P[:, 1] < 1.42) & (P[:, 2] < .74) & (P[:, 2] > -.95) & (np.abs(P[:, 0]) < .5)]; zc = -.1; nf, nh = 168, 18; ph = np.arange(nf + 1) / nf * 2 * np.pi; D = np.c_[np.sin(ph), np.cos(ph)]; q = t[:, [0, 2]] - [0, zc]
ap = np.array([(q @ d).max() for d in D]) + .055  # función soporte: envolvente convexa
r = np.array([np.min(ap / np.maximum(D @ d, 1e-3)) for d in D]); k = np.ones(9) / 9; r = np.convolve(np.r_[r[-9:-1], r, r[1:9]], k, 'same')[8:-8]
V, T, U = [], [], []; arco = np.r_[0, np.cumsum(np.linalg.norm(np.diff(D * r[:, None], axis=0), axis=1))]
for h in range(nh + 1):
    f = h / nh; y = .50 + .92 * f; fuera = 1 + .05 * (1 - f) ** 1.5; boca = max(0, (f - .82) / .18); rr = r * fuera - .10 * boca ** 2; y -= .02 * boca ** 2
    onda = .012 * np.sin(ph * 9) * (1 - f) + .008 * np.sin(ph * 23 + 1) * (1 - f)
    alto = y + (.10 * np.abs(np.cos(ph)) ** 6 * -f)  # algo más bajo delante y detrás
    V.append(np.c_[D[:, 0] * (rr + onda), alto, zc + D[:, 1] * (rr + onda)]); U.append(np.c_[arco / arco[-1], np.full(nf + 1, f)])
V, U = np.vstack(V), np.vstack(U); g = np.arange((nh + 1) * (nf + 1)).reshape(nh + 1, nf + 1); a, b_, c, d = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(); T = np.vstack([np.c_[a, b_, c], np.c_[b_, d, c]]); np_ = normales(V, T); s = g[:, 0]; e = g[:, -1]; mm = np_[s] + np_[e]; mm /= np.linalg.norm(mm, axis=1)[:, None]; np_[s] = np_[e] = mm
if (np_[:, 0] * V[:, 0]).sum() < 0: T = T[:, ::-1]; np_ = -np_
# silla: apoyada en el lomo, con perilla y borrén trasero altos
nx, nz = 28, 40; X, Z = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(-1, 1, nz)); ancho = .30 - .05 * Z ** 2; xs = X * ancho; zs = -.12 + Z * .36; top = P[P[:, 1] > 1.0]; kt = cKDTree(top[:, [0, 2]]); lomo = np.array([top[i, 1].max() for i in kt.query(np.c_[xs.ravel(), zs.ravel()], k=7)[1]]).reshape(xs.shape)
for _ in range(6): lomo[1:-1, 1:-1] = (lomo[1:-1, 1:-1] * 2 + lomo[:-2, 1:-1] + lomo[2:, 1:-1] + lomo[1:-1, :-2] + lomo[1:-1, 2:]) / 6
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); cz = sm(1, .45, np.abs(X)); ys = lomo + .035 + cz * (.17 * sm(-.55, -.95, Z) + .11 * sm(.6, .95, Z)) - .03 * sm(.8, 1, np.abs(X)) + .02 * cz
S_ = np.c_[xs.ravel(), ys.ravel(), zs.ravel()]; g = np.arange(nx * nz).reshape(nz, nx); a, b_, c, d = g[:-1, :-1].ravel(), g[:-1, 1:].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(); TS = np.vstack([np.c_[a, c, b_], np.c_[b_, c, d]]); borde = np.r_[g[0], g[:, -1], g[-1, ::-1], g[::-1, 0]]; f0 = len(S_); S_ = np.vstack([S_, S_[borde] - [0, .05, 0]]); w = np.arange(len(borde)) + f0; TS = np.vstack([TS, np.c_[borde[:-1], borde[1:], w[:-1]], np.c_[borde[1:], w[1:], w[:-1]]])
print('lomo', lomo[nz // 2, nx // 2].round(3)); empaqueta(R + '/../public/models/horse.bin', [dict(name='horse', P=P, I=I, N=N, uv=UV, ao=ao), dict(name='peto', P=V, I=T, N=np_, uv=U), dict(name='silla', P=S_, I=TS)])
