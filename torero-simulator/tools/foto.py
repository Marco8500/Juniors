"""Materiales y cielos fotografiados de Poly Haven (CC0 1.0) empaquetados para el juego.
Uso: python3 tools/foto.py carpeta_con_descargas   (los nombres de origen están en MUROS, ARENA y CIELOS)
- muros-c-*.webp: seis losas apiladas con el color dividido por su media (el tono lo pone cada plaza)
- muros-n-*.webp y arena-*.webp: normales y altura en gris, un canal por columna, para que la compresión no mezcle canales
- cielo-*.webp: media esfera superior"""
import sys, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; O = sys.argv[1] + '/'; D = __file__.rsplit('/', 2)[0] + '/public/foto/'
MUROS = ['beige_wall_002', 'large_red_bricks', 'clay_roof_tiles_02', 'distressed_painted_planks', 'large_sandstone_blocks_01', 'brushed_concrete']
ARENA = 'dense_sand'
CIELOS = {'manana': 'kloofendal_43d_clear_puresky', 'tarde': 'kloofendal_48d_partly_cloudy_puresky', 'ocaso': 'qwantani_late_afternoon_puresky', 'nublado': 'kloofendal_overcast_puresky'}
abre = lambda n, s: np.asarray(Image.open(O + n).convert('RGB').resize((s, s), Image.LANCZOS)).astype(float) / 255
g8 = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
for s, q in ((1024, 78), (512, 74)):
    C, N = [], []
    for m in MUROS:
        c = abre(f'{m}-Diffuse.jpg', s) ** 2.2; c = c / c.mean((0, 1)) * .32; C.append(np.clip(c, 0, 1) ** (1 / 2.2)); n = abre(f'{m}-nor_gl.jpg', s); N.append(np.c_[n[..., 0], n[..., 1]])
    g8(np.vstack(C)).save(D + f'muros-c-{s}.webp', quality=q, method=6); g8(np.vstack(N)).save(D + f'muros-n-{s}.webp', quality=q, method=6)
    c = (abre(f'{ARENA}-Diffuse.jpg', s) ** 2.2).mean(2); c = c / c.mean() * .5; n = abre(f'{ARENA}-nor_gl.jpg', s); g8(np.c_[n[..., 0], n[..., 1], c]).save(D + f'arena-{s}.webp', quality=q + 6, method=6)
for k, n in CIELOS.items():
    im = Image.open(O + n + '.jpg').convert('RGB'); W, H = im.size; im = im.crop((0, 0, W, H // 2))
    for w, q in ((4096, 82), (2048, 78)): im.resize((w, w // 4), Image.LANCZOS).save(D + f'cielo-{k}-{w}.webp', quality=q, method=6)
