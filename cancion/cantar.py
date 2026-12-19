# -*- coding: utf-8 -*-
"""Voz cantada: Piper (TTS español, sílaba a sílaba) + WORLD (pyworld) para imponer
alturas y duraciones leídas de melodia.mid. Genera un coro (varias voces desafinadas y
retrasadas, formantes subidos para timbre juvenil) + reverb -> voz_sola.wav"""
import json, sys, re, numpy as np, mido, pyworld as pw, soundfile as sf
from scipy.signal import resample_poly, fftconvolve, butter, sosfilt
from piper_tts import PiperVoice
from piper_tts.config import SynthesisConfig

FS = 22050; FP = 5.0; HOP = FP / 1000
VOCES_DIR = sys.argv[1] if len(sys.argv) > 1 else 'voices'
VOCALES = set('aeiou')

# ---------- leer melodía (alturas y tiempos del MIDI, sílabas del JSON) ----------
def leer_midi(path='melodia.mid'):
    mf = mido.MidiFile(path); tpb = mf.ticks_per_beat
    tempos = []; t = 0
    for m in mf.tracks[0]:
        t += m.time
        if m.type == 'set_tempo': tempos.append((t, m.tempo))
    def seg(tk):
        s = 0.0; prev_t, prev_tempo = 0, tempos[0][1]
        for tt, tp in tempos[1:]:
            if tk <= tt: break
            s += (tt - prev_t) * prev_tempo / tpb / 1e6; prev_t, prev_tempo = tt, tp
        return s + (tk - prev_t) * prev_tempo / tpb / 1e6
    def notas(tr):
        on = {}; out = []; t = 0
        for m in tr:
            t += m.time
            if m.type == 'note_on' and m.velocity > 0: on[m.note] = t
            elif m.type in ('note_off', 'note_on') and m.note in on:
                a = on.pop(m.note); out.append((seg(a), seg(t) - seg(a), m.note))
        return sorted(out)
    pistas = {tr.name: tr for tr in mf.tracks}
    mel = notas([tr for tr in mf.tracks if tr.name.startswith('Melodia')][0])
    arm = [tr for tr in mf.tracks if tr.name.startswith('Armonia')]
    return mel, (notas(arm[0]) if arm else [])

# ---------- TTS por sílaba + análisis WORLD (con caché) ----------
class Fuente:
    def __init__(self, onnx, speaker=None, ls=1.25):
        self.v = PiperVoice.load(onnx); self.cfg = SynthesisConfig(speaker_id=speaker, length_scale=ls, noise_scale=0.4, noise_w_scale=0.5)
        self.cache = {}
    def fonemas(self, texto):
        ph = [p for frase in self.v.phonemize(texto) for p in frase]
        ph = [p for p in ph if p not in (' ', 'ˈ', 'ˌ', ',', '.', '!', '?', "'")]
        out = []
        for p in ph:                       # colapsar vocales repetidas de la sinalefa
            if out and p == out[-1] and p in VOCALES: continue
            out.append(p)
        # acento en la primera vocal (todas las sílabas cantadas suenan plenas)
        for i, p in enumerate(out):
            if p in VOCALES: out.insert(i, 'ˈ'); break
        return out
    def silaba(self, texto):
        if texto in self.cache: return self.cache[texto]
        ids = self.v.phonemes_to_ids(self.fonemas(texto))
        x = self.v.phoneme_ids_to_audio(ids, self.cfg)
        x = np.asarray(x, dtype=np.float64).ravel()
        r = analizar(x); self.cache[texto] = r; return r
    def hablar(self, texto, ls=1.0):
        cfg = SynthesisConfig(speaker_id=self.cfg.speaker_id, length_scale=ls)
        return np.concatenate([c.audio_float_array for c in self.v.synthesize(texto, syn_config=cfg)]).astype(np.float64)

def analizar(x):
    # recortar silencios
    e = np.convolve(x ** 2, np.ones(256) / 256, 'same'); thr = e.max() * 10 ** (-45 / 10)
    idx = np.where(e > thr)[0]; x = x[max(idx[0] - 64, 0): idx[-1] + 64]
    f0, t = pw.harvest(x, FS, f0_floor=70, f0_ceil=700, frame_period=FP)
    sp = pw.cheaptrick(x, f0, t, FS); ap = pw.d4c(x, f0, t, FS)
    en = 10 * np.log10(sp.sum(1) + 1e-12)
    voiced = f0 > 0
    # núcleo vocálico: tramo sonoro más largo y fuerte
    runs = []; i = 0; n = len(f0)
    while i < n:
        if voiced[i]:
            j = i
            while j < n and voiced[j]: j += 1
            runs.append((en[i:j].max() + 3 * np.log(j - i), i, j)); i = j
        else: i += 1
    if not runs: a, b = n // 3, 2 * n // 3
    else:
        _, a, b = max(runs); m = en[a:b].max()
        fuerte = np.where(en[a:b] > m - 8)[0]; a, b = a + fuerte[0], a + fuerte[-1] + 1
    a = max(a, 0); b = max(b, a + 2)
    return dict(sp=sp, ap=ap, vuv=voiced, a=a, b=b, n=n)

# ---------- montaje de parámetros en la línea de tiempo ----------
def montar(notas, fuente, total_s):
    N = int(total_s / HOP) + 1; B = 513
    SP = np.full((N, B), 1e-10); AP = np.ones((N, B)); MASK = np.zeros(N, bool)
    F0 = np.zeros(N); NUC = np.zeros(N, bool)
    planes = []
    for k, (t, d, midi, txt) in enumerate(notas):
        r = fuente.silaba(txt)
        on = min(r['a'], int(0.12 / HOP)); coda = min(r['n'] - r['b'], int(0.10 / HOP))
        planes.append((t, d, midi, r, on, coda))
    for k, (t, d, midi, r, on, coda) in enumerate(planes):
        ini = int(round(t / HOP))
        fin_nota = t + d
        if k + 1 < len(planes):
            tn = planes[k + 1][0]; fin_nota = min(fin_nota, tn - planes[k + 1][4] * HOP)
        fin = int(round(fin_nota / HOP)) - 2
        fin = max(fin, ini + 3 + coda)
        # índices fuente: consonante inicial + núcleo estirado + coda
        src = list(range(r['a'] - on, r['a']))
        nuc_len = fin - coda - ini
        src += list(np.round(np.linspace(r['a'], r['b'] - 1, max(nuc_len, 1))).astype(int))
        src += list(range(r['n'] - coda, r['n']))
        dst0 = ini - on
        for j, s in enumerate(src):
            q = dst0 + j
            if 0 <= q < N:
                SP[q] = r['sp'][s]; AP[q] = r['ap'][s]; MASK[q] = True
                en_nucleo = on <= j < on + nuc_len
                NUC[q] = en_nucleo
                if en_nucleo or r['vuv'][s]: F0[q] = 440 * 2 ** ((midi - 69) / 12)
    return SP, AP, F0, MASK, NUC

def curva_f0(F0, NUC, cents=0.0, seed=0, vib=0.28):
    """Portamento, vibrato y deriva lenta."""
    rng = np.random.default_rng(seed); n = len(F0)
    lf = np.where(F0 > 0, np.log2(np.maximum(F0, 1)), np.nan)
    # portamento: suavizar saltos entre notas contiguas
    out = lf.copy(); k = 0
    seg_start = None
    for i in range(1, n):
        if not np.isnan(lf[i]) and not np.isnan(lf[i - 1]) and lf[i] != lf[i - 1]:
            g = min(10, n - i)                   # 50 ms de glissando
            out[i:i + g] = lf[i - 1] + (lf[i:i + g] - lf[i - 1]) * (1 - np.cos(np.linspace(0, np.pi, g))) / 2
    # vibrato con entrada progresiva dentro de cada nota sostenida
    t = np.arange(n) * HOP; vib_env = np.zeros(n); run = 0
    for i in range(n):
        run = run + 1 if NUC[i] else 0
        vib_env[i] = np.clip((run * HOP - 0.22) / 0.3, 0, 1)
    rate = 5.3 + 0.4 * rng.random()
    out += vib_env * vib / 12 * np.sin(2 * np.pi * rate * t + rng.random() * 6)
    drift = np.convolve(rng.standard_normal(n), np.hanning(80) / np.hanning(80).sum(), 'same') * 0.6
    out += (cents + 8 * drift) / 1200
    return np.where(np.isnan(out), 0, 2 ** out)

def formantes(SP, alpha):
    B = SP.shape[1]; f = np.arange(B); src = f / alpha
    return np.stack([np.interp(src, f, row) for row in SP]) if alpha != 1 else SP

def sintetizar(F0, SP, AP):
    y = pw.synthesize(np.ascontiguousarray(F0), np.ascontiguousarray(SP), np.ascontiguousarray(AP), FS, FP)
    return y

def reverb(x, sr, rt60=1.7, mezcla=0.22, seed=1):
    rng = np.random.default_rng(seed); L = int(rt60 * sr)
    t = np.arange(L) / sr; env = 10 ** (-3 * t / rt60)
    sos = butter(2, 6000, 'low', fs=sr, output='sos')
    ir = np.stack([sosfilt(sos, rng.standard_normal(L)) * env for _ in range(2)], 1)
    ir[:int(0.02 * sr)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
    wet = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], 1)
    return x + mezcla * wet / (np.abs(wet).max() + 1e-9) * np.abs(x).max()

def main():
    total = float(sys.argv[2]) if len(sys.argv) > 2 else 214.0
    datos = json.load(open('melodia_silabas.json'))
    meta = datos['notas']
    mel, arm = leer_midi()
    if len(mel) != len(meta):
        sys.exit(f'El MIDI tiene {len(mel)} notas y la letra {len(meta)} sílabas: no borres ni añadas notas en la pista Melodia.')
    def sec_de(i): return meta[i]['seccion']
    cantadas = [(t, d, m, meta[i]['tts']) for i, (t, d, m) in enumerate(mel) if not meta[i]['grito']]
    grito = [(t, d, m, meta[i]['tts']) for i, (t, d, m) in enumerate(mel) if meta[i]['grito']]
    secc = np.array([sec_de(i) for i, x in enumerate(mel) if not meta[i]['grito']])
    # armonía: emparejar con sílabas por tiempo de inicio
    t2s = {round(t, 3): meta[i]['tts'] for i, (t, d, m) in enumerate(mel)}
    arm = [(t, d, m, t2s.get(round(t, 3), 'a')) for (t, d, m) in arm]

    fuentes = {'F': Fuente(f'{VOCES_DIR}/es_ES-sharvard-medium.onnx', 1),
               'M': Fuente(f'{VOCES_DIR}/es_MX-claude-high.onnx', None)}
    # (fuente, formantes, desafinado cents, retardo s, ganancia, panorama, secciones)
    TODAS = None; EST = ('Chorus', 'Final Chorus'); PRE = ('Pre-Chorus',) + EST
    coro = [('F', 1.10,   0, 0.000, 1.00,  0.0, TODAS),   # voz principal (España)
            ('F', 1.17,  +9, 0.014, 0.45, -0.5, TODAS),   # doblaje
            ('M', 1.12,  -8, 0.020, 0.42, +0.5, TODAS),
            ('M', 1.20,  +5, 0.009, 0.38, -0.8, PRE),     # más voces en pre-estribillo y estribillos
            ('F', 1.24,  -5, 0.024, 0.38, +0.8, PRE)]
    N = int(total * FS); voz = np.zeros((N, 2))
    params = {}
    for key, f in fuentes.items():
        params[key] = montar([(t, d, m, s) for (t, d, m, s) in cantadas], f, total)
        params[key + 'arm'] = montar(arm, f, total) if arm else None
    # máscara de sección por muestra (para activar voces solo en ciertas secciones)
    def mascara(secs):
        g = np.zeros(N)
        for (t, d, m, s), sc in zip(cantadas, secc):
            if secs is None or sc in secs:
                a = int((t - 0.15) * FS); b = int((t + d + 0.3) * FS); g[max(a, 0):b] = 1
        return np.convolve(g, np.ones(2000) / 2000, 'same')
    for n, (src, alpha, cents, dly, gain, pan, secs) in enumerate(coro):
        SP, AP, F0, MASK, NUC = params[src]
        y = sintetizar(curva_f0(F0, NUC, cents, seed=n), formantes(SP, alpha), AP)[:N]
        y = np.pad(y, (int(dly * FS), 0))[:N] * mascara(secs)[:len(y)] * gain
        voz[:len(y), 0] += y * np.sqrt((1 - pan) / 2) * np.sqrt(2)
        voz[:len(y), 1] += y * np.sqrt((1 + pan) / 2) * np.sqrt(2)
        print('voz', n, 'ok', flush=True)
    if arm:
        for n, (src, alpha, cents, dly, gain, pan) in enumerate([('F', 1.12, 4, 0.010, 0.45, -0.3), ('M', 1.16, -6, 0.025, 0.45, 0.3)]):
            SP, AP, F0, MASK, NUC = params[src + 'arm']
            y = sintetizar(curva_f0(F0, NUC, cents, seed=10 + n), formantes(SP, alpha), AP)[:N] * gain
            y = np.pad(y, (int(dly * FS), 0))[:N]
            voz[:len(y), 0] += y * np.sqrt(1 - pan); voz[:len(y), 1] += y * np.sqrt(1 + pan)
    # grito hablado: "¡Olvida ya los likes!"
    if grito:
        t0 = grito[0][0] - 0.05; t1 = grito[-1][0] + grito[-1][1]
        for n, (src, st, dly, pan) in enumerate([('F', 4, 0, 0), ('M', 5, .02, -.5), ('F', 2, .035, .5), ('M', 3, .05, .2)]):
            x = fuentes[src].hablar('¡Olvida ya los laiks!', ls=0.95)
            f0, t = pw.harvest(x, FS, frame_period=FP); sp = pw.cheaptrick(x, f0, t, FS); ap = pw.d4c(x, f0, t, FS)
            # comprimir/estirar para que encaje en el compás
            L = len(f0); M = int((t1 - t0) / HOP * 0.92); idx = np.round(np.linspace(0, L - 1, M)).astype(int)
            y = pw.synthesize(f0[idx] * 2 ** (st / 12) * 1.08, formantes(sp[idx], 1.12), ap[idx], FS, FP)
            y = np.tanh(2.2 * y / (np.abs(y).max() + 1e-9)) * 0.55
            a = int((t0 + dly) * FS); y = y[:N - a]
            voz[a:a + len(y), 0] += y * np.sqrt(1 - pan); voz[a:a + len(y), 1] += y * np.sqrt(1 + pan)
    # ecualización: quitar graves, presencia suave
    voz = sosfilt(butter(2, 140, 'high', fs=FS, output='sos'), voz, axis=0)
    voz = resample_poly(voz, 2, 1, axis=0)            # 44.1 kHz
    seca = voz / (np.abs(voz).max() + 1e-9) * 0.7
    voz = reverb(seca, 44100)
    voz = voz / np.abs(voz).max() * 0.89
    sf.write('voz_sola.wav', voz.astype(np.float32), 44100, subtype='PCM_16')

    print('hecho')

if __name__ == '__main__': main()
