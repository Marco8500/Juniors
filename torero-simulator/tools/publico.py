"""Público de los tendidos: personas sentadas (datos humanos CC0) con ropa y pelo variados, reducidas a dos niveles de detalle."""
from humano import *
from malla import *
from PIL import Image
import fast_simplification as fs
AQ = os.path.dirname(os.path.abspath(__file__)); RG = BA['regions']; mt = 'macrodetails/'
def cuerpo(sexo, edad, peso, raza='caucasian', extra={}):
    s = 'male' if sexo == 'h' else 'female'; d = {}
    for e, k in ((('young', 1 - edad), ('old', edad)) if edad else (('young', 1),)):
        d[f'{mt}{raza}-{s}-{e}'] = k; d[f'{mt}universal-{s}-{e}-averagemuscle-{"max" if peso > 0 else "min"}weight'] = abs(peso) * k; d[f'{mt}universal-{s}-{e}-averagemuscle-averageweight'] = (1 - abs(peso)) * k
    d.update(extra); return P0 + suma({k: v for k, v in d.items() if k in TM['targets']})
BN = {b['name']: b for b in BM['bones']}
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def fk(P, rot):
    G = {}
    def g(n):
        if n in G: return G[n]
        b = BN[n]; p = np.eye(4) if not b.get('parent') or b['parent'] not in BN else g(b['parent']); o = nudo(P, n); X = np.eye(4)
        if n in rot: X[:3, :3] = rot[n]; X[:3, 3] = o - rot[n] @ o
        G[n] = p @ X; return G[n]
    return np.stack([g(n) for n in JN])
def posar(Q, w, G): X = np.einsum('vb,bij->vij', w, G); return np.einsum('vij,vj->vi', X[:, :3, :3], Q) + X[:, :3, 3]
def sentado(v, palmas=False, alto=False):
    r = {}; rn = np.random.default_rng(v); le = .10 + .16 * rn.random()
    r['spine04'] = rx(le * .5); r['spine02'] = rx(le * .6); r['neck01'] = rx(-.12); r['head'] = ry((rn.random() - .5) * .3) @ rx(-.05)
    for s, k in (('L', 1), ('R', -1)):
        ab = .06 + .12 * rn.random(); r['upperleg01.' + s] = ry(k * ab) @ rx(-1.47); r['lowerleg01.' + s] = rx(1.42 + .25 * rn.random())
        if palmas: r['upperarm01.' + s] = ry(-k * .35) @ rx(-.42) @ rz(-k * .5); r['lowerarm01.' + s] = ry(-k * .95) @ rx(-.55)
        else: a = .55 + .25 * rn.random(); r['upperarm01.' + s] = rx(-.05 - .25 * rn.random()) @ rz(-k * a); r['lowerarm01.' + s] = ry(-k * (.55 + .45 * rn.random())) @ rx(.10 + .15 * rn.random())
    if alto: r['upperarm01.L'] = rx(-.35) @ rz(1.75); r['lowerarm01.L'] = ry(-.35) @ rz(.35)
    return r
def tex(f, uv, r=6):
    im = np.asarray(Image.open(A + 'textures/' + f).convert('RGBA').resize((512, 512), Image.LANCZOS)).astype(float); x = np.clip((uv[:, 0] % 1) * 511, 0, 511).astype(int); y = np.clip((1 - uv[:, 1] % 1) * 511, 0, 511).astype(int); return im[y, x] / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def persona(v, sexo, edad, peso, ropa, zap, pelo, piel, cpelo, sombrero=None):
    B = cuerpo(sexo, edad, peso); fuera = np.zeros(N, bool); piezas = []
    def pieza(f, parte, colf=None, tinte=None):
        p = Pieza(f); _, a = pack(f'proxies/{f}.pack'); q = p.pos(B); w = np.maximum(p.pesos(), 0); w[w.sum(1) < 1e-6, JN.index('head')] = 1; w /= w.sum(1, keepdims=True); vi, ui, I = partir(p.I, p.FU); c = tex(colf or p.meta['material']['diffuse'], p.uv[ui]); al = c[:, 3]
        if parte == 2: I = I[al[I].mean(1) > .35]; c = np.clip((c[:, :3] @ [.3, .6, .1])[:, None] * 1.6, .25, 1.2) * np.array(cpelo); c = np.c_[c, al]
        else: c = np.c_[lin(c[:, :3]), al]
        piezas.append((q[vi], I, w[vi], c[:, :3], np.full(len(vi), parte))); fuera[a['deleteVerts']] = True
    for r in ropa: pieza(r, 0)
    pieza(zap, 3); pieza(pelo, 2)
    if sombrero: pieza(sombrero, 6)
    m = (RG[FV].max(1) < 10) & ~fuera[FV].all(1); vi, ui, I = partir(FV[m], FU[m]); wb = np.maximum(W, 0); wb[wb.sum(1) == 0, JN.index('head')] = 1; wb /= wb.sum(1, keepdims=True); c = lin(tex(f'skin_{piel}.jpg', UV[ui])[:, :3])
    ey = Pieza('eyes_high-poly'); qe = ey.pos(B); ce = np.zeros((len(qe), 3)) + .55; d = qe[:, 2] - qe[:, 2].max(); ce[d > -.035] = .02; we = ey.pesos(); we = np.maximum(we, 0); we[we.sum(1) < 1e-6, JN.index('head')] = 1; we /= we.sum(1, keepdims=True)
    piezas.append((B[vi], I, wb[vi], c, np.full(len(vi), 1))); piezas.append((qe, ey.I, we, ce, np.full(len(qe), 1.))) if 0 else None
    G1, G2, G3 = fk(B, sentado(v)), fk(B, sentado(v, True)), fk(B, sentado(v, alto=True)); of = np.cumsum([0] + [len(p[0]) for p in piezas]); w = np.vstack([p[2] for p in piezas]); Q = np.vstack([p[0] for p in piezas]); P1, P2, P3 = posar(Q, w, G1), posar(Q, w, G2), posar(Q, w, G3); I = np.vstack([p[1] + o for p, o in zip(piezas, of)]); C = np.vstack([p[3] for p in piezas]); K = np.concatenate([p[4] for p in piezas])
    esc = .1 * (1.0 if sexo == 'h' else .97); hip = posar(nudo(B, 'upperleg01.L')[None] * [0, 1, 1], np.eye(len(JN))[JN.index('root')][None], G1)[0]; tr = P1[(np.abs(P1[:, 2] - hip[2]) < .8) & (np.abs(P1[:, 0]) < 1.6)][:, 1].min(); f = lambda P: (P - [0, tr, hip[2]]) * esc
    br = w[:, [JN.index(n) for n in JN if n.split('.')[0].rstrip('0123456789-') in ('lowerarm', 'wrist', 'metacarpal', 'finger')]].sum(1); lado = br * np.sign(Q[:, 0])
    pi = w[:, [JN.index(n) for n in JN if n.startswith(('upperleg', 'lowerleg', 'foot', 'toe'))]].sum(1) > .5; K[(K == 0) & pi] = 3
    return Q * .1, f(P1), f(P2), f(P3), I, C, K, lado
MAN = 'young_caucasian_male'; GENTE = [
    ('h', .0, .15, ['outfit_toigo_male_double-breasted_suit'], 'shoes01', 'short02', MAN, (.05, .03, .02), None), ('h', .7, .45, ['outfit_male_casualsuit02'], 'shoes02', 'short01', 'old_caucasian_male', (.42, .40, .38), 'fedora01'),
    ('m', .0, -.1, ['outfit_female_casualsuit01'], 'shoes01', 'long01', 'young_caucasian_female', (.10, .05, .025), None), ('m', .55, .4, ['outfit_female_casualsuit02'], 'shoes03', 'bob01', 'middleage_caucasian_female', (.30, .17, .08), None),
    ('h', .35, .5, ['outfit_male_casualsuit04'], 'shoes02', 'short04', 'middleage_caucasian_male', (.06, .045, .035), None), ('m', .0, .0, ['outfit_female_elegantsuit01'], 'shoes03', 'ponytail01', 'young_caucasian_female2', (.035, .02, .012), None),
    ('h', .0, -.1, ['outfit_male_casualsuit06'], 'shoes04', 'short03', 'young_caucasian_male2', (.16, .08, .04), None), ('h', .85, .2, ['outfit_toigo_suit_with_dinner_jacket'], 'shoes01', 'short02', 'old_caucasian_male', (.55, .53, .5), None)]
if __name__ == '__main__':
    fic = set(os.listdir(A + 'proxies')); out = []
    def nom(x, pre): c = [f[:-5] for f in fic if f == x + '.pack' or f == pre + '_' + x + '.pack' or f == 'hats_' + x + '.pack']; assert c, x; return c[0]
    for v, (sx, ed, pe, ro, za, pl, pi, cp, so) in enumerate(GENTE):
        Q0, P, P2, P3, I, C, K, L = persona(v, sx, ed, pe, [nom(r, 'outfit') for r in ro], nom(za, 'shoes'), nom(pl, 'hair'), pi, cp, so and nom(so, 'hat')); T_ = cKDTree(Q0); N0 = normales(P, I); NQ = normales(Q0, I)
        cab = (np.isin(K[I], (1, 2, 6))).all(1) & (P[I][:, :, 1].min(1) > .5) & (np.abs(L[I]).max(1) < .1)
        for niv, (nc, nr) in dict(c=(440, 640), l=(60, 140)).items():
            sub = []
            for m, n in ((cab, nc), (~cab, nr)):
                q, j = compactar(Q0, I[m]); q, j = soldar(q, j, 1e-4); a, b = fs.simplify(q.astype(np.float32), j.astype(np.int32), min(.995, max(0, 1 - n / len(j))), agg=4.0 if niv == 'c' else 6.0); sub.append((a.astype(float), b.astype(int)))
            R = np.vstack([sub[0][0], sub[1][0]]); J_ = np.vstack([sub[0][1], sub[1][1] + len(sub[0][0])]); ix = T_.query(R)[1]
            fn = np.cross(R[J_[:, 1]] - R[J_[:, 0]], R[J_[:, 2]] - R[J_[:, 0]]); g_ = (fn * NQ[ix[J_]].sum(1)).sum(1) < 0; J_[g_] = J_[g_][:, ::-1]
            k3 = T_.query(R, k=6 if niv == 'c' else 24)[1]; col = np.array([C[a][K[a] == K[b]].mean(0) for a, b in zip(k3, ix)]); par = K[ix].astype(float); n_ = normales(P[ix], J_); b_ = (n_ * N0[ix]).sum(1) < .2; n_[b_] = N0[ix][b_]; PP, A2, A3, l_ = P[ix], P2[ix] - P[ix], P3[ix] - P[ix], L[ix]
            # pañuelo: cuelga de la mano izquierda en alto; el sombreador lo esconde si no se pide
            mano = P3[L > .99]; h = mano[mano[:, 1].argmax()]; m_ = 5 if niv == 'c' else 3; u, w_ = np.meshgrid(np.linspace(0, 1, m_), np.linspace(0, 1, m_)); pq = h + np.c_[(u.ravel() - .15) * .27, .02 - w_.ravel() * .27, .03 * np.sin(u.ravel() * 5)]; o0 = len(PP); t_ = np.array([(a * m_ + b, a * m_ + b + 1, (a + 1) * m_ + b) for a in range(m_ - 1) for b in range(m_ - 1)] + [(a * m_ + b + 1, (a + 1) * m_ + b + 1, (a + 1) * m_ + b) for a in range(m_ - 1) for b in range(m_ - 1)])
            z = np.zeros((len(pq), 3)); ap = P[L > .99].mean(0); out.append(dict(name=f'{niv}{v}', P=np.vstack([PP, z + ap]), I=np.vstack([J_, t_ + o0]), N=np.vstack([n_, z + [0, 0, 1]]), col=np.vstack([np.c_[np.sqrt(np.clip(col, 0, 1)), par / 8], np.c_[z + 1, z[:, :1] + 5 / 8]]), uv=np.c_[np.r_[(l_ + 1) / 2, u.ravel()], np.r_[l_ * 0, w_.ravel()]], morfos={'palmas': np.vstack([A2, z]), 'alto': np.vstack([A3, pq - ap])}))
    empaqueta(AQ + '/../public/models/publico.bin', out)
