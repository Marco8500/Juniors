# Banda de música: lee una partitura en texto (tools/fuentes/*.txt), la reparte entre los instrumentos de una banda y la graba.
#   python3 tools/pasodoble.py suspiros salida.wav   (necesita fluidsynth, ffmpeg, numpy, scipy y el SoundFont MuseScore_General, licencia MIT)
# La armonía se comprobó contra otra edición de la obra: 91 % de coincidencia compás a compás (al azar, 52 %).
import re, sys, os, struct, subprocess, random, tempfile
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
AQUI = os.path.dirname(os.path.abspath(__file__)); SF = '/usr/share/sounds/sf3/MuseScore_General_Full.sf3'; Q = 480; SR = 44100
DUR = dict(h=24, d=18, q=12, z=9, e=6, s=3, t=2, k=2.4, T=8, g=0); NOTA = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
VEL = dict(pp=58, p=68, mf=84, f=100, ff=114)
def nota(s): m = re.match(r'^([A-G])([#b]?)(\d)$', s); assert m, s; return NOTA[m[1]] + (m[2] == '#') - (m[2] == 'b') + 12 * (int(m[3]) + 1)
def voz(s, n):
    """[(inicio, duración, [notas], ligada, acento, picado, apoyaturas)] en doceavos de negra"""
    o, t, ap = [], 0.0, []
    for x in s.split():
        m = re.match(r'^(~?)([^:]+):([a-zA-Z])([.>]*)$', x); assert m, (n, x); d = DUR[m[3]]
        if m[3] == 'g': ap.append(nota(m[2])); continue
        if m[2] != '-': o.append([t, d, sorted(nota(q) for q in m[2].split('+')), bool(m[1]), '>' in m[4], '.' in m[4], ap]); ap = []
        t += d
    assert not o and t == 0 or abs(t - 24) < 1e-6, f'compás {n}: suma {t}'
    return o
def lee(f):
    B, din, C = {}, {}, []; d = 'mf'
    for l in open(f):
        l = l.split('#', 1)[0].strip() if l.startswith('#') else l.strip()
        if not l: continue
        if l.startswith('@din'): d = l.split()[1]
        elif l.startswith('@repite') or l.startswith('@copia'): a, b = map(int, l.split()[1:]); C += [(k, din[k]) for k in range(a, b + 1)]
        else: n, r = l.split(':', 1); n = int(n); v = r.split('|'); assert len(v) == 3, l; B[n] = [voz(x, n) for x in v]; din[n] = d; C.append((n, d))
    return B, C
def liga(ev):
    """une ligaduras: [(inicio, dur, nota, acento, picado, apoy, ultima_dinamica)]"""
    o, act = [], {}
    for t, d, ns, lig, ac, st, ap, vel in ev:
        nue = {}
        for k in ns:
            if lig and k in act and abs(act[k][0] + act[k][1] - t) < 1e-3: act[k][1] += d; nue[k] = act[k]
            else: x = [t, d, k, ac, st, ap if k == max(ns) else [], vel, len(ns)]; o.append(x); nue[k] = x
        act = nue
    return o
class Pista:
    def __init__(s, prog, pan=64, vol=100, cents=0, retraso=0.0, banco=0): s.p, s.pan, s.vol, s.c, s.r, s.b, s.ev, s.cc = prog, pan, vol, cents, retraso, banco, [], []
    def pon(s, t, d, k, v, ap=()):
        g = 1.25
        for i, a in enumerate(ap): s.ev.append((t + i * g, g * 1.02, a, v * 0.9))
        q = len(ap) * g; s.ev.append((t + q, max(d - q, 1), k, v))
def _v(n):
    b = [n & 127]; n >>= 7
    while n: b.append((n & 127) | 128); n >>= 7
    return bytes(reversed(b))
def midi(pistas, tempos, f, perc=False):
    trk = []
    def cierra(ev):
        ev.sort(key=lambda e: (e[0], e[1])); o, t = b'', 0
        for a, _, m in ev: o += _v(max(0, a - t)) + m; t = max(t, a)
        return b'MTrk' + struct.pack('>I', len(o) + 4) + o + b'\0\xff\x2f\0'
    trk.append(cierra([(int(t * Q / 12), 0, b'\xff\x51\x03' + struct.pack('>I', int(6e7 / b))[1:]) for t, b in tempos]))
    for i, p in enumerate(pistas):
        c = 9 if perc else (i if i < 9 else i + 1); E = [(0, 0, bytes([0xB0 | c, 0, p.b if not perc else 0])), (0, 1, bytes([0xC0 | c, p.p])), (0, 1, bytes([0xB0 | c, 10, p.pan])), (0, 1, bytes([0xB0 | c, 7, p.vol])), (0, 1, bytes([0xB0 | c, 91, 0])), (0, 1, bytes([0xB0 | c, 93, 0]))]
        ft = 8192 + int(p.c / 100 * 8192); E += [(0, 2, bytes([0xB0 | c, 101, 0])), (0, 3, bytes([0xB0 | c, 100, 1])), (0, 4, bytes([0xB0 | c, 6, ft >> 7])), (0, 5, bytes([0xB0 | c, 38, ft & 127]))]
        for t, v in p.cc: E.append((max(0, int((t + p.r) * Q / 12)), 6, bytes([0xB0 | c, 11, int(min(127, max(1, v)))])))
        for t, d, k, v in p.ev:
            a = max(0, int((t + p.r + random.gauss(0, 0.09)) * Q / 12)); b = a + max(30, int(d * Q / 12)); v = int(min(127, max(1, v + random.gauss(0, 2.5)))); E += [(a, 9, bytes([0x90 | c, k, v])), (b, 8, bytes([0x80 | c, k, 0]))]
        trk.append(cierra(E))
    open(f, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 1, len(trk), Q) + b''.join(trk))
def toca(pistas, tempos, dur, perc=False, gan=0.5):
    with tempfile.TemporaryDirectory() as d:
        m, w = d + '/a.mid', d + '/a.wav'; midi(pistas, tempos, m, perc); subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', str(gan), '-r', str(SR), '-O', 's16', '-o', 'synth.polyphony=512', '-F', w, SF, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); x = wavfile.read(w)[1].astype(np.float32) / 32768
    n = int((dur + 3) * SR); y = np.zeros((n, 2), np.float32); y[:min(n, len(x))] = x[:n]; return y
def banda(B, C, tempos, plan):
    """plan(compás original, índice) -> dict con lo que toca cada familia"""
    random.seed(7); nb = len(C); mel, inn, bajo, aco = [], [], [], []
    for i, (n, d) in enumerate(C):
        t0 = i * 24; v = VEL[d]
        for t, du, ns, lg, ac, st, ap in B[n][0]: mel.append((t0 + t, du, ns, lg, ac, st, ap, v))
        for t, du, ns, lg, ac, st, ap in B[n][1]: inn.append((t0 + t, du, ns, lg, ac, st, ap, v))
        for t, du, ns, lg, ac, st, ap in B[n][2]:
            octava = len(ns) == 2 and ns[1] - ns[0] == 12; (bajo if len(ns) == 1 or octava else aco).append((t0 + t, du, ns, lg, ac, st, ap, v))
    CL = [Pista(71, 30, 100, -7, .10), Pista(71, 44, 96, 6, .32), Pista(71, 22, 92, 3, .5)]; FL = Pista(73, 56, 88, 4, .15); PI = Pista(72, 60, 60, 8, .2)
    SA = [Pista(65, 74, 88, -5, .15), Pista(65, 84, 80, 7, .42)]; ST = Pista(66, 80, 78, 3, .3); TP = [Pista(56, 88, 96, -4, .0), Pista(56, 98, 88, 6, .28)]
    TR = [Pista(57, 104, 90, 5, .1), Pista(57, 96, 82, -6, .36)]; TA = [Pista(60, 40, 92, -3, .2), Pista(60, 32, 84, 5, .45)]; BO = Pista(57, 70, 84, 2, .1); TU = [Pista(58, 64, 112, -3, .0), Pista(58, 58, 100, 5, .3)]; FA = Pista(70, 52, 90, 0, .2)
    leg = lambda d, st, sig=1.0: d * (0.5 if st else sig)
    for t, d, k, ac, st, ap, v, ne in liga(mel):
        n = C[int(t // 24)][0]; P = plan(n); v += 9 if ac else 0; acorde = P.get('acorde')
        arriba = k; largo = d >= 20; D = leg(d, st, .97)
        # la nota de arriba y su octava baja
        es_top = any(abs(e[0] - t) < 1e-3 and max(e[2]) == k for e in mel if e[0] <= t < e[0] + e[1] + 1e-3 and abs(e[0] - t) < 1e-3)
        if acorde: # frases de metal: todo el acorde
            for i, p in enumerate(TP): p.pon(t, D, k, v - 4 * i, ap)
            for p in CL[:2]: p.pon(t, D, k + 12, v - 6, ap)
            if k < 65:
                for p in TA: p.pon(t, D, k, v - 4)
            SA[0].pon(t, D, k, v - 8); continue
        if es_top:
            for i, p in enumerate(CL): p.pon(t, D, k, v - 3 * i, ap)
            FL.pon(t, D, k, v - 6, ap)
            if P.get('flautin') and k <= 86: PI.pon(t, D, k + 12, v - 14, ap)
            tiene8 = any(abs(e[0] - t) < 1e-3 and (k - 12) in e[2] for e in mel)
            if not tiene8 and P.get('dobla', True):
                for i, p in enumerate(SA): p.pon(t, D, k - 12, v - 8 - 4 * i, [a - 12 for a in ap])
                if P.get('trompeta'): TP[0].pon(t, D, k - 12, v - 6, [a - 12 for a in ap])
        else:
            for i, p in enumerate(SA): p.pon(t, D, k, v - 6 - 3 * i)
            if P.get('trompeta'):
                for i, p in enumerate(TP): p.pon(t, D, k, v - 3 - 5 * i)
            if P.get('trombon'): BO.pon(t, D, k - 12, v - 8)
            ST.pon(t, D, k - 12 if k > 74 else k, v - 14)
    for t, d, k, ac, st, ap, v, ne in liga(inn):
        P = plan(C[int(t // 24)][0]); D = leg(d, st, .9)
        if P.get('clarin'):
            for i, p in enumerate(TP): p.pon(t, D, k, v + 4 - 6 * i)
            BO.pon(t, D, k - 12, v - 12)
        elif ne == 1:
            ST.pon(t, D, k, v - 2); FA.pon(t, D, k - 12, v - 4); TA[0].pon(t, D, k, v - 20)
        else:
            for i, p in enumerate(TA): p.pon(t, D, k, v - 8 - 4 * i)
            if P.get('metal'):
                for p in TR: p.pon(t, D, k, v + 2)
            else: TR[0].pon(t, D, k, v - 16)
    for t, d, k, ac, st, ap, v, ne in liga(aco):
        P = plan(C[int(t // 24)][0]); D = d * (.62 if d < 12 else .8)
        for i, p in enumerate(TA): p.pon(t, D, k, v - 12 - 4 * i + (6 if ac else 0))
        TR[1].pon(t, D, k, v - 22 + (6 if ac else 0)); ST.pon(t, D, k, v - 24)
    for t, d, ns, lg, ac, st, ap, v in bajo:
        k = min(ns); a = max(ns); D = d * (.55 if st else .86); k = k - 12 if len(ns) == 1 and k - 12 >= 29 else k; v += 6 if ac else 0
        for i, p in enumerate(TU): p.pon(t, D, k, v - 2 - 4 * i)
        FA.pon(t, D, a, v - 6); BO.pon(t, D, a, v - 16)
    # expresión: las notas largas respiran (crecen y se recogen) y las frases tienen forma
    for p in CL + SA + [FL, ST] + TP + TR + TA + [BO, FA]:
        p.cc.append((0, 104))
        for t, d, k, v in list(p.ev):
            if d >= 20:
                for j in range(9): u = j / 8; p.cc.append((t + u * d, 96 + 24 * np.sin(np.pi * min(1, u * 1.15)) - 14 * u * u))
                p.cc.append((t + d + .1, 104))
    # percusión: bombo y platos a tiempo, caja a contratiempo; donde la partitura pide ♪♬♫, la caja lo marca
    K = Pista(48, 64, 118)
    for i, (n, d) in enumerate(C):
        t0 = i * 24; v = VEL[d]; P = plan(n); r = P.get('caja', 'contra')
        if P.get('bombo', True): K.ev.append((t0, 8, 36, v - 4)); (d in ('f', 'ff')) and K.ev.append((t0 + 12, 8, 36, v - 18))
        if P.get('plato'): K.ev.append((t0, 14, 59, v - 26)); P['plato'] == 2 and K.ev.append((t0 + 12, 10, 59, v - 40))
        if P.get('golpe') is not None: g = P['golpe']; K.ev += [(t0 + g, 20, 57, v - 6), (t0 + g, 8, 36, v + 8), (t0 + g, 4, 38, v)]
        R = dict(contra=[(6, 0), (18, 0)], pasillo=[(6, 0), (9, -10), (12, -4), (18, 0)], marcha=[(0, 2), (6, -8), (9, -12), (12, 0), (15, -14), (18, -4), (21, -12)], nada=[], redoble=[(j * .75, -34 + j * .75) for j in range(32)])[r]
        for t, a in R: K.ev.append((t0 + t, 3, 38, max(20, v - 26 + a)))
    dur = 0; T = tempos + [(nb * 24, tempos[-1][1])]
    for (a, b), (c, _) in zip(T, T[1:]): dur += (c - a) / 12 * 60 / b
    mad = toca(CL + SA + [FL, PI, ST, FA], tempos, dur); met = toca(TP + TR + TA + [BO] + TU, tempos, dur); per = toca([K], tempos, dur, True)
    return mad, met, per, dur
def sala(x, dur, semilla=3):
    """tendido de plaza: primeras vueltas de la barrera y una cola corta, sin techo"""
    r = np.random.default_rng(semilla); n = int(1.5 * SR); ir = r.normal(0, 1, (n, 2)) * np.exp(-np.arange(n) / SR * 5.2)[:, None]; ir[:int(.028 * SR)] = 0
    sos = butter(2, [220, 4200], 'band', fs=SR, output='sos'); ir = sosfilt(sos, ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
    for ms, g in ((31, .5), (47, .4), (71, .3), (103, .2)): k = int(ms * SR / 1000); ir[k, 0] += g; ir[k + 190, 1] += g
    return np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)
def mezcla(mad, met, per, dur, mp3, lufs=-17, kb='96k'):
    x = mad * 1.0 + met * 1.05 + per * .8; x = x + .33 * sala(mad + met * 1.1 + per * .6, dur); x = sosfilt(butter(2, 45, 'high', fs=SR, output='sos'), x, axis=0)
    e = int(.4 * SR); n = min(len(x), int((dur + 1.6) * SR)); x = x[:n]; x[-e:] *= np.linspace(1, 0, e)[:, None]; x /= np.abs(x).max() * 1.05
    with tempfile.TemporaryDirectory() as d:
        wavfile.write(d + '/a.wav', SR, (x * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', d + '/a.wav', '-af', f'acompressor=threshold=-20dB:ratio=2:attack=12:release=180,loudnorm=I={lufs}:TP=-1.5:LRA=9', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', kb, '-map_metadata', '-1', mp3], check=True)
def planSuspiros(n):
    if n <= 6: return dict(acorde=1, caja='nada', bombo=n in (1, 3, 5))
    if n <= 10: return dict(acorde=1, caja='nada', bombo=False)
    if n <= 14: return dict(acorde=1, caja='pasillo' if n % 2 else 'contra', plato=1)
    if n <= 36: return dict(trompeta=23 <= n <= 26, caja='nada' if n in (31, 32) else 'contra')
    if n <= 48: return dict(trompeta=n < 45, caja='contra', plato=n in (41, 42, 43))
    if n <= 78: return dict(trompeta=n not in range(73, 77), flautin=49 <= n <= 72, caja='marcha' if n in (49, 50, 53, 54, 57, 65, 66, 69, 70) else 'contra', plato=1 if n <= 72 or n >= 77 else 0)
    if n <= 86: return dict(acorde=n <= 82, caja='nada', bombo=n in (79, 81, 83), dobla=False)
    if n <= 119: return dict(trompeta=n >= 109, caja='contra', plato=n in (113, 114))
    if n == 120: return dict(trompeta=1, caja='nada', golpe=12)
    if n <= 124: return dict(acorde=1, metal=1, caja='pasillo' if n in (121, 123) else 'contra', plato=1)
    if n in range(133, 139): return dict(caja='contra')
    if n in (139, 140): return dict(caja='contra' if n == 139 else 'redoble', bombo=n == 139)
    if n <= 132: return dict(trompeta=1, trombon=1, caja='pasillo' if n % 4 != 0 else 'contra', plato=1)
    if n <= 152: return dict(trompeta=1, trombon=1, flautin=1, caja='pasillo' if n % 4 != 0 else 'contra', plato=2)
    if n <= 164: return dict(trompeta=n in (157, 158), caja='pasillo' if n < 156 else 'nada' if n == 164 else 'contra', bombo=n not in (164,))
    if n in (165, 169, 181, 185): return dict(clarin=1, caja='pasillo', plato=1)
    if n in (166, 170, 182, 186): return dict(clarin=1)
    if n == 195: return dict(caja='contra', trompeta=1)
    if n == 196: return dict(caja='nada', golpe=12, trompeta=1, bombo=True)
    return dict(caja='contra', trompeta=n >= 187, plato=n in (189, 193))
PIEZAS = dict(suspiros=(planSuspiros, lambda C: tempo(C, 101, {7: 97, 11: 101, 41: 104, 79: 98, 84: 92, 86: 86, 87: 101, 118: 96, 120: 88, 121: 100, 140: 94, 141: 98, 153: 94, 157: 98, 163: 92, 165: 99, 193: 95, 195: 88})))
def tempo(C, b0, cambios):
    o = [(0, b0)]; vis = set()
    for i, (n, _) in enumerate(C):
        if n in cambios and n not in vis and i >= n: vis.add(n); o.append((i * 24, cambios[n]))
    return sorted(set(o))
if __name__ == '__main__':
    k, sal = sys.argv[1:3]; B, C = lee(f'{AQUI}/fuentes/{k}.txt'); plan, tp = PIEZAS[k]; T = tp(C); print(len(B), 'compases escritos,', len(C), 'tocados'); m = banda(B, C, T, plan); print('dura %.1f s' % m[3]); mezcla(*m, sal)
