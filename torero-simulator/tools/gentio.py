"""Público de los tendidos: personas completas (datos humanos CC0: cuerpo, piel fotográfica, pelo, ropa y zapatos) sentadas y reveladas con Blender/Cycles
en cinco posturas (sentado, palmas cerradas, palmas abiertas, olé, pañuelo) y tres ángulos. Con ellas se monta el atlas que usa src/gentio.js.
  python -I tools/gentio.py revela <carpeta> [desde] [hasta]      → <carpeta>/pXX_vY_zZ.npz   (hace falta el módulo bpy)
  python -I tools/gentio.py monta  <carpeta> public/tex           → gentio.webp, gentio_n.webp y sus versiones de móvil"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from humano import *
from PIL import Image
from scipy import ndimage
CW, CH, X0, Y0, ANC, ALT, COLS, POS, VIS, ADEL = 160, 296, -.5, -.5, 1., 1.85, 25, 5, (0, 40, 80), .17 # ADEL: la lámina se centra algo por delante del asiento
mt = 'macrodetails/'; BN = {b['name']: b for b in BM['bones']}; RG = BA['regions']
rx = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); ry = lambda a: np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); rz = lambda a: np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
RAZA = {'c': 'caucasian', 'a': 'african', 's': 'asian'}
def cuerpo(sexo, edad, peso, raza, cara, gesto):
    s = 'male' if sexo == 'h' else 'female'; d = {}
    for e, k in ((('young', 1 - edad), ('old', edad)) if edad else (('young', 1),)):
        d[f'{mt}{RAZA[raza]}-{s}-{e}'] = k; d[f'{mt}universal-{s}-{e}-averagemuscle-{"max" if peso > 0 else "min"}weight'] = abs(peso) * k; d[f'{mt}universal-{s}-{e}-averagemuscle-averageweight'] = (1 - abs(peso)) * k
    r = np.random.default_rng(cara); fam = [t for t in TM['targets'] if t.split('/')[0] in ('nose', 'mouth', 'chin', 'cheek', 'forehead', 'head', 'eyes', 'ears') and 'rotate' not in t and 'age' not in t and not t.startswith('head/head-back')]
    for t in r.choice(fam, 16, replace=False): d[t] = float(r.uniform(.12, .42))
    u = f'expression/units/{RAZA[raza]}/'; d.update({u + k: v for k, v in gesto.items()}); return P0 + suma({k: v for k, v in d.items() if k in TM['targets']})
SERIO = {}; SONRIE = {'mouth-corner-puller': .7, 'mouth-parling': .25, 'eye-left-slit': .3, 'eye-right-slit': .3}; OLE = {'mouth-open': .75, 'mouth-corner-puller': .35, 'eyebrows-left-up': .6, 'eyebrows-right-up': .6}
def fk(P, rot):
    G = {}
    def g(n):
        if n in G: return G[n]
        b = BN[n]; p = np.eye(4) if not b.get('parent') or b['parent'] not in BN else g(b['parent']); o = nudo(P, n); X = np.eye(4)
        if n in rot: X[:3, :3] = rot[n]; X[:3, 3] = o - rot[n] @ o
        G[n] = p @ X; return G[n]
    return np.stack([g(n) for n in JN])
def posar(Q, w, G): X = np.einsum('vb,bij->vij', w, G); return np.einsum('vij,vj->vi', X[:, :3, :3], Q) + X[:, :3, 3]
def eje(a, b): # giro mínimo que lleva a en b
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def sentado(P, v, pose, falda=False):
    """Sentado en la grada: piernas al frente y brazos resueltos por cinemática inversa hasta donde va cada mano"""
    r = {}; rn = np.random.default_rng(v * 7 + 1); le = .06 + .2 * rn.random() - (.08 if pose == 3 else 0); r['spine04'] = rx(le * .5); r['spine02'] = rx(le * .6); r['neck01'] = rx(-.1 - (.08 if pose == 3 else 0)); r['head'] = ry((rn.random() - .5) * .25) @ rx(-.05)
    for s, k in (('L', 1), ('R', -1)): ab = (.05 + .16 * rn.random()) * (0 if falda else 1) - (.07 if falda else 0); r['upperleg01.' + s] = ry(k * ab) @ rx(-1.47); r['lowerleg01.' + s] = rx(1.38 + .28 * rn.random())
    G = {n: m for n, m in zip(JN, fk(P, r))}; en = lambda n, q: (G[n] @ np.r_[q, 1])[:3]; pecho = en('spine01', nudo(P, 'spine01')); cad = en('root', nudo(P, 'upperleg01.L')); juntas = rn.random() < .4
    for s, k in (('L', 1), ('R', -1)):
        h, c, m = (nudo(P, 'upperarm01.' + s), nudo(P, 'lowerarm01.' + s), nudo(P, 'wrist.' + s)); pad = BN['upperarm01.' + s]['parent']; Gp = G[pad]; H = en(pad, h); L1, L2 = np.linalg.norm(c - h), np.linalg.norm(m - c)
        rod = en('upperleg01.' + s, nudo(P, 'lowerleg01.' + s))
        T = {0: np.array([k * .45, cad[1] + 1.75, cad[2] + 2.0]) if juntas else rod + [-k * (.1 + .3 * rn.random()), 1.25, -1.5 - .8 * rn.random()], 1: np.array([k * .38, H[1] - .9, H[2] + 3.0]), 2: np.array([k * 1.55, H[1] - .75, H[2] + 2.75]), 3: np.array([H[0] + k * (.9 + .5 * rn.random()), H[1] + 3.6 + .6 * rn.random(), H[2] + 1.6]), 4: (np.array([H[0] + k * .7, H[1] + 4.1, H[2] + 1.3]) if k > 0 else rod + [.25, 1.25, -1.7])}[pose]
        D = T - H; d = np.linalg.norm(D); d = min(d, (L1 + L2) * .985); D = D / np.linalg.norm(D); T = H + D * d; a = np.arccos(np.clip((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)); polo = np.array([k * (1.0 if pose in (3, 4) else .75), -.8 if pose != 3 else -.2, -.35]); polo = polo - D * (polo @ D); polo /= np.linalg.norm(polo); C = H + (D * np.cos(a) + polo * np.sin(a)) * L1
        R1 = eje(Gp[:3, :3] @ (c - h), C - H); r['upperarm01.' + s] = Gp[:3, :3].T @ R1 @ Gp[:3, :3]; A = R1 @ Gp[:3, :3]; R2 = eje(A @ (m - c), T - C); gi = k * {0: .9, 1: 1.2, 2: 1.2, 3: -.2, 4: .2}[pose]; e = (T - C) / np.linalg.norm(T - C); Kx = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]]); Rt = np.eye(3) + np.sin(gi) * Kx + (1 - np.cos(gi)) * Kx @ Kx
        r['lowerarm01.' + s] = A.T @ (eje(np.array([1., 0, 0]), np.array([1., 0, 0])) @ R2) @ A; r['lowerarm02.' + s] = (R2 @ A).T @ Rt @ (R2 @ A)
        if pose in (1, 2): B_ = Rt @ R2 @ A; dd = nudo(P, 'finger3-1.' + s) - m; r['wrist.' + s] = B_.T @ eje(B_ @ dd, np.array([-k * .12, .62, .75])) @ B_
        for f in range(1, 6): cu = {0: .45, 1: .1, 2: .1, 3: .15, 4: .9}[pose] if f > 1 else .15; ax = np.cross(nudo(P, f'finger{min(f + 1, 5)}-1.' + s) - nudo(P, f'finger{max(f - 1, 2)}-1.' + s), nudo(P, 'finger3-2.' + s) - nudo(P, 'finger3-1.' + s)) ; ax = nudo(P, 'finger5-1.' + s) - nudo(P, 'finger2-1.' + s); ax /= np.linalg.norm(ax); Kf = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); Rf = np.eye(3) + np.sin(-k * cu) * Kf + (1 - np.cos(cu)) * Kf @ Kf; [r.__setitem__(f'finger{f}-{j}.{s}', Rf) for j in (1, 2, 3) if f > 1 and f'finger{f}-{j}.{s}' in BN]
    return r
# Veinte personas. sup/inf: tela de arriba y de abajo → 'o' original, 's' lisa, 'r' con su dibujo en gris; con color fijo o, si es None, el que ponga el juego
CAST, NEGRO, GRIS, RUBIO, CANA = (.115, .058, .03), (.032, .022, .017), (.26, .24, .225), (.46, .28, .12), (.6, .58, .55); BEIS, MARINO, CARBON, MARRON, CAQUI = (.52, .43, .31), (.05, .07, .13), (.055, .055, .06), (.17, .11, .075), (.3, .27, .19)
H = lambda piel, ropa, pelo, **k: dict(s='h', piel=piel + '_male', ropa=ropa, pelo=pelo, **k); M = lambda piel, ropa, pelo, **k: dict(s='m', piel=piel + '_female', ropa=ropa, pelo=pelo, **k); Y, MA, OL = 'young_caucasian', 'middleage_caucasian', 'old_caucasian'
GENTE = [
    H(Y, 'male_casualsuit04', 'short02', sup='s', inf='o', zap='shoes04', cpelo=NEGRO, peso=.1), H(MA, 'male_casualsuit03', 'short01', edad=.4, peso=.35, sup='r', inf='r', ci=BEIS, zap='shoes02', cpelo=CAST),
    H(OL, 'male_casualsuit03', 'short02', edad=.85, peso=.2, sup='s', inf='r', ci=CARBON, zap='shoes01', cpelo=CANA, gorro='fedora01', cgorro=(.9, .82, .66)), H(MA, 'toigo_male_double-breasted_suit', 'short02', edad=.35, peso=.3, sup='o', inf='o', zap='shoes02', cpelo=NEGRO),
    H(Y, 'male_casualsuit05', 'short03', edad=.1, sup='o', inf='o', zap='shoes04', cpelo=CAST), H(MA, 'male_casualsuit06', 'short04', edad=.45, peso=.65, sup='s', inf='r', ci=MARINO, zap='shoes02', cpelo=NEGRO),
    H(OL, 'male_elegantsuit01', 'short01', edad=.7, peso=.15, sup='o', inf='o', zap='shoes01', cpelo=GRIS), H(OL, 'male_casualsuit03', 'short02', edad=.9, peso=-.2, sup='r', inf='r', ci=CAQUI, zap='shoes02', cpelo=CANA, gorro='fedora_cocked', cgorro=(.32, .3, .28)),
    H('young_african', 'male_casualsuit02', 'short03', raza='a', sup='s', inf='o', zap='shoes04', cpelo=(.012, .01, .009)), H(MA, 'male_casualsuit04', 'short02', edad=.55, peso=.8, sup='s', inf='r', ci=BEIS, zap='shoes04', cpelo=GRIS),
    H(MA, 'male_elegantsuit01', 'short02', edad=.3, sup='r', inf='r', cs=(.42, .4, .37), ci=(.36, .345, .32), zap='shoes02', cpelo=NEGRO), M(Y, 'female_casualsuit01', 'long01', sup='s', inf='o', zap='shoes03', cpelo=CAST),
    M(MA, 'female_elegantsuit01', 'long01', edad=.4, peso=.25, sup='s', inf='s', ci=CARBON, zap='shoes03', cpelo=CAST), M(Y, 'toigo_dress_with_tiered_skirt', 'rehmanpolanski_hair_bun_brown', sup='o', inf='o', zap='shoes03', cpelo=NEGRO, talla=.97),
    M(OL, 'female_casualsuit01', 'toigo_curled_under_bob', edad=.75, peso=.35, sup='s', inf='r', ci=CARBON, zap='shoes03', cpelo=CANA), M(Y, 'toigo_halter_dress_midi', 'braid01', edad=.1, sup='o', inf='o', zap='shoes03', cpelo=CAST),
    M(MA, 'female_elegantsuit01', 'toigo_blunt_bob', edad=.35, sup='r', inf='s', ci=MARINO, zap='shoes03', cpelo=(.16, .075, .035)), M(MA, 'toigo_female_double-breasted_suit', 'toigo_curled_under_bob', edad=.5, peso=.2, sup='o', inf='o', zap='shoes03', cpelo=RUBIO),
    M(Y, 'female_casualsuit01', 'ponytail01', cpiel=(.78, .68, .6), sup='s', inf='r', ci=BEIS, zap='shoes04', cpelo=NEGRO), M(OL, 'female_casualsuit01', 'toigo_inverted_bob', edad=.6, peso=.7, sup='s', inf='r', ci=MARINO, zap='shoes02', cpelo=RUBIO)]
fic = set(os.listdir(A + 'proxies'))
def nom(x): c = [p + x for p in ('', 'outfit_', 'shoes_', 'hair_', 'hat_', 'hats_', 'eyebrows_', 'eyelashes_') if p + x + '.pack' in fic]; assert c, x; return c[0]
class Estudio:
    def __init__(s, cw=CW, ch=CH, spp=48):
        import bpy, mathutils; s.b, s.mu = bpy, mathutils; bpy.ops.wm.read_factory_settings(use_empty=True); S = s.S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = spp; S.cycles.use_denoising = True; S.cycles.transparent_max_bounces = 24; S.cycles.max_bounces = 5; S.render.film_transparent = True; S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = cw, ch, 100
        S.view_settings.view_transform = 'Raw'; S.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; S.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth = '16'; S.render.threads_mode = 'FIXED'; S.render.threads = int(os.environ.get('HILOS', 4))
        L = S.view_layers[0]; L.use_pass_normal = True; L.use_pass_object_index = True; L.cycles.denoising_store_passes = False
        w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; bg = n['Background']; g = n.new('ShaderNodeTexGradient'); m = n.new('ShaderNodeMapping'); t = n.new('ShaderNodeTexCoord'); r = n.new('ShaderNodeValToRGB'); m.inputs['Rotation'].default_value = (0, np.pi / 2, 0); l.new(t.outputs['Generated'], m.inputs['Vector']); sp = n.new('ShaderNodeSeparateXYZ'); l.new(t.outputs['Generated'], sp.inputs[0]); mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; l.new(sp.outputs['Z'], mr.inputs['Value']); r.color_ramp.elements[0].color = (.5, .47, .42, 1); r.color_ramp.elements[1].color = (1.12, 1.12, 1.12, 1); l.new(mr.outputs['Result'], r.inputs['Fac']); l.new(r.outputs['Color'], bg.inputs['Color'])
        c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = ALT; c.sensor_fit = 'VERTICAL'; s.cam = bpy.data.objects.new('c', c); S.collection.objects.link(s.cam); S.camera = s.cam; s.im, s.ob = {}, []
    def imagen(s, f, color=True):
        k = (f, color)
        if k not in s.im: i = s.im[k] = s.b.data.images.load(A + 'textures/' + f, check_existing=False); i.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        return s.im[k]
    def material(s, dif, nor=None, rug=.8, alfa=False, tinte=None, gris=None, sss=0, brillo=.3, aclara=1, spec=.35):
        m = s.b.data.materials.new('m'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; p.inputs['Roughness'].default_value = rug; p.inputs['Specular IOR Level'].default_value = spec
        if dif: t = n.new('ShaderNodeTexImage'); t.image = s.imagen(dif); o = t.outputs['Color']
        else: o = None
        if gris is not None: # prenda clara: se queda con el dibujo de la tela y el juego le pone el color
            h = n.new('ShaderNodeRGBToBW'); l.new(o, h.inputs[0]); mm = n.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = gris; mm.use_clamp = True; l.new(h.outputs[0], mm.inputs[0]); c = n.new('ShaderNodeCombineColor'); [l.new(mm.outputs[0], c.inputs[i]) for i in range(3)]; o = c.outputs[0]
        if tinte: x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; l.new(o, x.inputs['A']); x.inputs['B'].default_value = (*tinte, 1); o = x.outputs['Result']
        if o: l.new(o, p.inputs['Base Color'])
        elif tinte is None: p.inputs['Base Color'].default_value = (.72, .72, .72, 1) if rug < .9 else (.92, .92, .9, 1)
        if alfa and dif: l.new(t.outputs['Alpha'], p.inputs['Alpha'])
        if nor: tn = n.new('ShaderNodeTexImage'); tn.image = s.imagen(nor, False); nm = n.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .8; l.new(tn.outputs['Color'], nm.inputs['Color']); l.new(nm.outputs['Normal'], p.inputs['Normal'])
        if sss: p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Radius'].default_value = (1, .35, .2); p.inputs['Subsurface Scale'].default_value = .012
        return m
    def malla(s, V, I, FUv, uv, mat, idx=0, suave=True):
        me = s.b.data.meshes.new('m'); V = np.asarray(V); me.vertices.add(len(V)); me.vertices.foreach_set('co', (V[:, [0, 2, 1]] * [1, -1, 1]).ravel()); me.loops.add(len(I) * 3); me.loops.foreach_set('vertex_index', I.ravel()); me.polygons.add(len(I)); me.polygons.foreach_set('loop_start', np.arange(len(I)) * 3); me.polygons.foreach_set('loop_total', np.full(len(I), 3))
        if uv is not None: u = me.uv_layers.new(name='u'); u.data.foreach_set('uv', uv[FUv.ravel()].ravel().astype(np.float32))
        me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(I), suave)); me.materials.append(mat); o = s.b.data.objects.new('o', me); o.pass_index = idx; s.S.collection.objects.link(o); s.ob.append(o); return o
    def limpia(s):
        for o in s.ob: me = o.data; s.b.data.objects.remove(o); s.b.data.meshes.remove(me)
        s.ob = []; [s.b.data.materials.remove(m) for m in list(s.b.data.materials)]
        [s.b.data.images.remove(i) for i in s.im.values()]; s.im = {}
    def mira(s, grados, centro=(0, 0), baja=.1, escala=None):
        a = np.radians(grados); d = np.array([np.sin(a) * np.cos(baja), -np.cos(a) * np.cos(baja), np.sin(baja)]); c = np.array([0, -ADEL, Y0 + ALT / 2]); s.cam.location = c + d * 6; s.cam.rotation_euler = s.mu.Vector(-d).to_track_quat('-Z', 'Y').to_euler()
    def foto(s, ruta):
        S = s.S; S.render.filepath = ruta + '.exr'; s.b.ops.render.render(write_still=True); import OpenEXR; f = OpenEXR.File(ruta + '.exr', separate_channels=True); X = {}; [X.update({k: c.pixels.astype(np.float32) for k, c in p.channels.items()}) for p in f.parts]; os.remove(ruta + '.exr'); g = lambda *n: np.stack([X[next(c for c in X if c.endswith(k))] for k in n], -1); return g('Combined.R', 'Combined.G', 'Combined.B', 'Combined.A'), g('Normal.X', 'Normal.Y', 'Normal.Z'), X[next(c for c in X if 'Index' in c)]
def normaliza(w): w = np.maximum(w, 0); w[w.sum(1) < 1e-6, JN.index('head')] = 1; return w / w.sum(1, keepdims=True)
def viste(E, g, pose, v):
    """Monta en el estudio a la persona g en una postura; pies y asiento quedan donde los espera la grada (y=0 es la tabla)"""
    gesto = {0: g.get('gesto', SERIO), 1: SONRIE, 2: SONRIE, 3: OLE, 4: SONRIE}[pose]; B = cuerpo(g['s'], g.get('edad', 0), g.get('peso', 0), g.get('raza', 'c'), v + 11, gesto); G = fk(B, sentado(B, v, pose, any(t in g['ropa'] for t in ('dress', 'female_elegant')))); fuera = np.zeros(N, bool); pend = []
    def pieza(f, idx, **k):
        p = Pieza(nom(f)); _, a = pack(f'proxies/{nom(f)}.pack'); m = p.meta['material']; r0 = p.pos(B); q = posar(r0, normaliza(p.pesos()), G); c = k.pop('corta', None); y0 = p.pos(P0)[:, 1]; ok = np.ones(len(p.I), bool) if c is None else y0[p.I].max(1) < c; dv = a['deleteVerts'].astype(int); fuera[dv if c is None else dv[P0[dv, 1] < -7.45]] = True; pend.append((q, p.I[ok], p.FU[ok], p.uv, dict(dif=k.pop('dif', None) or m['diffuse'], nor=m.get('normal'), alfa=m.get('alpha') != 'opaque', **k), idx))
    ropa = Pieza(nom(g['ropa'])); gr, FI = ropa.meta['material']['diffuse'], ropa.I; from scipy.sparse.csgraph import connected_components as cc; e = np.vstack([FI[:, :2], FI[:, 1:]]); lab = cc(sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (ropa.n, ropa.n)), False)[1]; q0 = ropa.pos(B); bajo = np.zeros(ropa.n, bool)
    for k in np.unique(lab): m = lab == k; a_, b_ = q0[m, 1].min(), q0[m, 1].max(); bajo[m] = a_ < -2.5 and b_ < 3 or b_ < 2 and a_ < -.8
    fuera[pack(f"proxies/{nom(g['ropa'])}.pack")[1]['deleteVerts']] = True; qr = posar(q0, normaliza(ropa.pesos()), G); largo = q0[:, 1].min() < -6
    for t, modo, col, sel in (('sup', g['sup'], g.get('cs'), ~bajo[FI[:, 0]]), ('inf', g['inf'], g.get('ci'), bajo[FI[:, 0]])):
        if not sel.any(): continue
        b_, x_ = os.path.splitext(gr); juego = t == 'sup' and modo != 'o' and col is None; pend.append((qr, FI[sel], ropa.FU[sel], ropa.uv, dict(dif=gr if modo == 'o' else None if modo == 's' and juego else f"{b_}_{'solid' if modo == 's' else 'dye'}{x_}", nor=ropa.meta['material'].get('normal'), rug=.88, spec=.15, tinte=col), 1 if juego else 0))
    if largo: fuera |= (W[:, [JN.index(n) for n in JN if n.startswith(('upperleg', 'lowerleg'))]].sum(1) > .75) & (P0[:, 1] > -7)
    pieza(g.get('zap', 'shoes01'), 0, rug=.5, corta=-7.02)
    if g.get('pelo'): pieza(g['pelo'], 0, rug=.5, tinte=g.get('cpelo'), dif=f'{nom(g["pelo"])}_dye.png')
    if g.get('gorro'): pieza(g['gorro'], 0, rug=.75, tinte=g.get('cgorro'))
    pieza(f'eyebrow{v % 12 + 1:03d}', 0, tinte=g.get('ccejas', (.5, .5, .5))); pieza('eyelashes01', 0)
    ey = Pieza('eyes_high-poly'); pend.append((posar(ey.pos(B), normaliza(ey.pesos()), G), ey.I, ey.FU, ey.uv, dict(dif=f'eyes_{g.get("ojos", "brown")}.png', rug=.1, spec=.5), 0))
    m = (RG[FV].max(1) < 10) & ~fuera[FV].all(1); q = posar(B, normaliza(W.copy()), G); pend.append((q, FV[m], FU[m], UV, dict(dif=f'skin_{g["piel"]}_bare.jpg', rug=.55, sss=.25, tinte=g.get('cpiel')), 0))
    hip = posar(nudo(B, 'upperleg01.L')[None] * [0, 1, 1], np.eye(len(JN))[JN.index('root')][None], G)[0]; T = np.vstack([p[0][np.unique(p[1])] for p in pend]); tr = T[(np.abs(T[:, 2] - hip[2]) < .8) & (np.abs(T[:, 0]) < 1.6)][:, 1].min(); esc = .1 * g.get('talla', 1.); f = lambda P: (P - [0, tr, hip[2]]) * esc
    for q, I, FUu, uv, k, idx in pend: E.malla(f(q), I, FUu, uv, E.material(**k), idx)
    if pose == 4: # pañuelo blanco colgado de la mano
        i = JN.index('finger3-1.L'); h = f((G[i] @ np.r_[nudo(B, 'finger3-2.L'), 1])[None, :3])[0]; n = 12; u, w = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); r = np.random.default_rng(v); fr = r.uniform(0, 6); x = (u - .3) * .3 * (.45 + .55 * w ** .5); y = .03 - w * .27 + .04 * np.abs(u - .3); z = .035 * np.sin(u * 11 + fr) * (.3 + w) + .03 * np.sin(w * 5 + fr); J = np.array([(a * n + b, a * n + b + 1, (a + 1) * n + b) for a in range(n - 1) for b in range(n - 1)] + [(a * n + b + 1, (a + 1) * n + b + 1, (a + 1) * n + b) for a in range(n - 1) for b in range(n - 1)]); E.malla(h + np.c_[x.ravel(), y.ravel(), z.ravel()], J, None, None, E.material(None, rug=.9), 0)
def dilata(a, m, n=6): # rellena alrededor de la figura para que los mipmaps no traigan bordes negros
    i = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(i)]
def revela(dest, d, h):
    E = Estudio(CW * 2, CH * 2, 28); os.makedirs(dest, exist_ok=True)
    for v in range(d, min(h, len(GENTE))):
        for pose in range(POS):
            fs = [f'{dest}/p{v:02d}_v{k}_z{pose}.npz' for k in range(len(VIS))]
            if all(map(os.path.exists, fs)): continue
            viste(E, GENTE[v], pose, v)
            for k, a in enumerate(VIS):
                E.mira(a); C, Nn, X = E.foto(f'{dest}/t{v}'); r = np.radians(a); D, U, F = np.array([np.cos(r), np.sin(r), 0]), np.array([0, 0, 1]), np.array([np.sin(r), -np.cos(r), 0]); n = np.stack([Nn @ D, Nn @ U, Nn @ F], -1); q = lambda x: x.reshape(CH, 2, CW, 2, -1).mean((1, 3)); al = C[..., 3:]; np.savez_compressed(fs[k], c=q(C[..., :3]).astype(np.float16), a=q(al).astype(np.float16), n=q(n).astype(np.float16), m=q((np.abs(X - 1) < .5)[..., None] * al).astype(np.float16))
            E.limpia()
        print('persona', v, flush=True)
def monta(orig, dest):
    n = len(GENTE) * len(VIS) * POS; fi = -(-n // COLS); C, Nn = np.zeros((fi * CH, COLS * CW, 4)), np.zeros((fi * CH, COLS * CW, 3)) + [.5, .5, 0]
    for i in range(n):
        v, k, z = i // (len(VIS) * POS), i // POS % len(VIS), i % POS; d = np.load(f'{orig}/p{v:02d}_v{k}_z{z}.npz'); a = np.clip(d['a'].astype(float), 0, 1); m = a[..., 0] > .3; c = d['c'].astype(float) / np.maximum(a, .02); y, x = i // COLS * CH, i % COLS * CW; c = dilata(np.clip(c, 0, 1), m); nn = d['n'].astype(float) / np.maximum(a, .02); nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-3); nn = dilata(nn, m); ms = dilata(np.clip(d['m'].astype(float) / np.maximum(a, .02), 0, 1), m)
        a[[0, -1]] = 0; a[:, [0, -1]] = 0; C[y:y + CH, x:x + CW] = np.concatenate([np.sqrt(c), a], -1); Nn[y:y + CH, x:x + CW] = np.concatenate([nn[..., :2] * .5 + .5, ms], -1)
    im = lambda a, m: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), m); W_, H_ = COLS * CW, fi * CH; c, n_ = im(C, 'RGBA'), im(Nn, 'RGB'); red = lambda i, k: i.resize((W_ // k, H_ // k), Image.BOX)
    c.save(f'{dest}/gentio.webp', quality=88, method=6, exact=True); red(n_, 2).save(f'{dest}/gentio_n.webp', quality=86, method=6); red(c, 2).save(f'{dest}/gentio_m.webp', quality=86, method=6, exact=True); red(n_, 4).save(f'{dest}/gentio_nm.webp', quality=84, method=6); print(W_, H_, [os.path.getsize(f'{dest}/{f}.webp') // 1024 for f in ('gentio', 'gentio_n', 'gentio_m', 'gentio_nm')])
if __name__ == '__main__': revela(sys.argv[2], int((sys.argv + [0, 0])[3]), int((sys.argv + [0] * 4)[4] or 99)) if sys.argv[1] == 'revela' else monta(sys.argv[2], sys.argv[3])
