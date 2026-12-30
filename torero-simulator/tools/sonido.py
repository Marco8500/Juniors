# Sonidos de la plaza: recorta, limpia y empalma grabaciones reales con licencia CC0 de Freesound.
#   python3 tools/sonido.py carpeta_con_los_originales public/sonido        (necesita ffmpeg, numpy y scipy)
# Originales (freesound.org/s/<número>): ole 438434, plaza 438435, silbidos 480690 y galope 675420 (craigsmith), aplausos 26807 (thedapperdan),
# pasos en arena 705743 (felix.blume), uy 763876 (ShangusBurger), mugido 827111 (TheKingOfGeeks360), resoplido 397236 (black_trillium).
import sys, os, subprocess, tempfile, json
import numpy as np
from scipy.signal import butter, sosfiltfilt, resample
from scipy.io import wavfile
ORI, SAL = sys.argv[1], sys.argv[2]; SR = 44100; os.makedirs(SAL, exist_ok=True); rng = np.random.default_rng(7)
def lee(n): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{ORI}/{n}.mp3', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
def banda(x, lo=None, hi=None):
    if lo: x = sosfiltfilt(butter(2, lo, 'high', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfiltfilt(butter(2, hi, 'low', fs=SR, output='sos'), x, axis=0)
    return x
def corte(x, a, b, ent=.02, sal=.2):
    y = x[int(a * SR):int(b * SR)].copy(); e, s = int(ent * SR), int(sal * SR); y[:e] *= np.sin(np.linspace(0, np.pi / 2, e))[:, None] ** 2; y[-s:] *= np.cos(np.linspace(0, np.pi / 2, s))[:, None] ** 2; return y
rms = lambda x: np.sqrt((x ** 2).mean())
def nivel(x, db, techo=.93):  # nivel medio de la parte sonora, con los picos redondeados en vez de recortados
    b = np.sqrt((x[:len(x) // 2048 * 2048] ** 2).mean(1).reshape(-1, 2048).mean(1)); x = x * 10 ** (db / 20) / np.mean(b[b > b.max() * .4]); k = techo * .6; a = abs(x); return np.where(a > k, np.sign(x) * (k + (techo - k) * np.tanh((a - k) / (techo - k))), x)
def tono(x, f): return resample(x, int(len(x) / f))
def gente(x, d=.045):
    """Un tendido entero y no una fila: el mismo grito repartido por la plaza, con otras voces un poco más graves, más agudas y tardías"""
    n = len(x) + int(.12 * SR); L, R = np.zeros(n), np.zeros(n); m = x.mean(1)
    for f, t, g, p in [(1, 0, 1, .5), (.965, .021, .6, .12), (1.035, .034, .55, .88), (.94, d, .4, .8), (1.06, d + .02, .32, .2)]:
        y = tono(m, f)[:n - int(t * SR)]; o = int(t * SR); L[o:o + len(y)] += y * g * np.cos(p * np.pi / 2); R[o:o + len(y)] += y * g * np.sin(p * np.pi / 2)
    return np.c_[L, R]
def lazo(x, dur, cruce=1.2, mar=.4):
    """Bucle sin costura: el final se funde con el principio, y se deja margen repetido a los lados para que dé igual dónde corte el descodificador"""
    n, c, m = int(dur * SR), int(cruce * SR), int(mar * SR); y = x[:n].copy(); t = np.linspace(0, np.pi / 2, c)[:, None]; y[:c] = x[:c] * np.sin(t) + x[n:n + c] * np.cos(t); return np.r_[y[-m:], y, y[:m]]
def graba(n, x, kb=80, mono=False):
    if mono: x = x.mean(1)
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        wavfile.write(f.name, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', f'{SAL}/{n}.mp3'], check=True)
    print(f'{n:9s} {len(x) / SR:5.1f} s  {os.path.getsize(f"{SAL}/{n}.mp3") // 1024:4d} KB  {20 * np.log10(rms(x)):.1f} dB  pico {abs(x).max():.2f}')
ole = banda(lee('ole'), 130, 9000)
for i, (a, b) in enumerate([(4.42, 6.75), (7.08, 9.3), (10.08, 12.25), (31.92, 34.5)]): graba(f'ole{i + 1}', nivel(gente(corte(ole, a, b, .03, .7)), -13), 96)
graba('ole5', nivel(corte(ole, 3.38, 4.3, .03, .25), -17), 64, True)  # unos pocos, sueltos
apl = banda(lee('apl2'), 170, 12000); f = int(.5 * SR); e = np.array([rms(apl[k:k + f]) for k in range(0, len(apl) - f, f)]); D = 10; w = int(2 * (D + 2)); s = [np.std(e[k:k + w]) / np.mean(e[k:k + w]) - .15 * np.mean(e[k:k + w]) / e.max() for k in range(6, len(e) - w - 6)]; k = int(np.argmin(s)) + 6
a = apl[k * f:][:int((D + 2) * SR)]; o = np.c_[ole[int(13.2 * SR):int(21.6 * SR)].mean(1), ole[int(13.9 * SR):int(22.3 * SR)].mean(1)]; o = np.r_[o, o[::1]][:len(a)]; m = int(8.4 * SR); c = int(.6 * SR); t = np.linspace(0, np.pi / 2, c)[:, None]; o[m - c:m] = o[m - c:m] * np.cos(t) + o[m:m + c] * np.sin(t)
ov = gente(corte(ole, 10.08, 18.6, .03, 2.6)); q = a[:len(ov)] / rms(a) * rms(ov) * .8; h = np.clip((np.arange(len(q)) / SR - 1.7) / 1.6, 0, 1) * np.clip((len(q) / SR - np.arange(len(q)) / SR) / 2.4, 0, 1); graba('ovacion', nivel(ov + q * (h ** 1.5)[:, None], -14), 96)  # el olé que rompe en palmas
graba('aplauso', nivel(lazo(a / rms(a) + .55 * o / rms(o), D), -17), 112); print('   aplauso tomado en', k * .5, 's')
pl = banda(lee('plaza'), 110, 7000).mean(1); z = lambda a: pl[int(a * SR):][:int(14.5 * SR)]; pl = np.c_[z(18) + .5 * z(33), z(26) + .5 * z(36.8)]; graba('plaza', nivel(lazo(pl, 13), -20), 80)
graba('uy', nivel(gente(corte(banda(lee('uy'), 120, 9000), .88, 3.1, .03, .6), .03), -13), 80)
sil = banda(lee('silb1'), 350, 11000); graba('pitos', nivel(corte(sil, 0.1, 7.6, .25, 1.6), -17), 80)
# Pasos: se buscan las pisadas limpias (golpe claro con silencio delante) y se guardan en casillas iguales
def golpes(x, n, casilla, antes=.012, sep=.32, ruido=.35, mar=.05):
    m = abs(x).max(1); h = int(.004 * SR); en = np.array([np.sqrt((x[i:i + h] ** 2).mean()) for i in range(0, len(x) - h, h)]); C = []
    for i in range(int(sep * SR / h), len(en) - int(.5 * SR / h)):
        if en[i] > 3 * en[i - 3] and en[i] == en[max(0, i - 8):i + 9].max(): q = np.median(en[i - int(sep * SR / h):i - 6]); p = en[i:i + int(.12 * SR / h)].mean(); C.append((q / p, i, p))
    C.sort(); ok = []; med = np.median([c[2] for c in C[:60]])
    for r, i, p in C:
        if r < ruido and .5 * med < p < 2.2 * med and all(abs(i - j) * h > .4 * SR for j in ok): ok.append(i)
        if len(ok) == n: break
    L = int(casilla * SR); o = np.zeros((L * n, 2))
    for k, i in enumerate(ok): a = i * h - int(antes * SR); y = corte(x, a / SR, a / SR + casilla - mar - .03, .004, .12); y *= .22 / np.sqrt((y[:int(.12 * SR)] ** 2).mean()); q = k * L + int(mar * SR); o[q:q + len(y)] += y[:L * n - q]
    print('  ', len(ok), 'golpes'); return np.tanh(o * 1.1) / 1.1
graba('pasos', golpes(banda(lee('arena1'), 90, 11000), 10, .5), 80, True)
graba('cascos', golpes(banda(lee('galope'), 45, 9000), 6, .4, sep=.06, ruido=.75) * 1.1, 80, True)
graba('mugido', nivel(corte(banda(lee('toro'), 60, 8000), .1, 2.8, .04, .35), -14), 80, True)
r = banda(lee('snort2'), 55, 9000); a, b = (tono(corte(r, x, y, .008, .14), .62) for x, y in [(.41, .92), (1.92, 2.4)]); graba('bufido', nivel(np.r_[a, np.zeros((int(.12 * SR), 2)), b * .8], -13), 80, True)  # resoplido de caballo, más grave: el de un animal de media tonelada
