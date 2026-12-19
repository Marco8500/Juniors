# -*- coding: utf-8 -*-
"""Mezcla voz + beat (voz ~3 dB por encima, compresión suave) y crea la guía de piano."""
import sys, subprocess, numpy as np, soundfile as sf
sys.argv = sys.argv[:1]
from cantar import leer_midi
SR = 44100
def rms(x): return np.sqrt(np.mean(x ** 2) + 1e-20)
def db(x): return 20 * np.log10(x)
def ff(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)

beat, _ = sf.read('beat_reparado.flac')
mel, arm = leer_midi()
ini, fin = mel[0][0], mel[-1][0] + mel[-1][1]

# 1) compresión suave de la voz (3:1, umbral -20 dB)
ff('-i', 'voz_sola.wav', '-af', 'acompressor=threshold=-20dB:ratio=3:attack=8:release=150:makeup=1', 'voz_comp.wav')
voz, _ = sf.read('voz_comp.wav')
n = max(len(beat), len(voz)); beat = np.pad(beat, ((0, n - len(beat)), (0, 0))); voz = np.pad(voz, ((0, n - len(voz)), (0, 0)))

# 2) nivel: RMS de la voz (solo donde suena) = RMS del beat en esa zona + 3 dB
a, b = int(ini * SR), int(fin * SR)
env = np.convolve(np.abs(voz[a:b].mean(1)), np.ones(2205) / 2205, 'same')
activa = env > env.max() * 0.05
g = 10 ** ((db(rms(beat[a:b])) + 3 - db(rms(voz[a:b][activa]))) / 20)
mix = beat + voz * g
print(f'ganancia voz {db(g):+.1f} dB; voz {db(rms(voz[a:b][activa]) * g):.1f} dBFS vs beat {db(rms(beat[a:b])):.1f} dBFS')
sf.write('_mix.wav', (mix / np.abs(mix).max() * 0.9).astype(np.float32), SR)
ff('-i', '_mix.wav', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '256k',
   '-metadata', 'title=En Belén, todo el mundo des-conectado', '-metadata', 'artist=Juniors de la parroquia', 'Cancion_Belen_final.mp3')

# 3) guía: melodía tocada con un piano sintético sobre el beat
def piano(f, d, sr=SR):
    L = int((d + 0.9) * sr); t = np.arange(L) / sr; y = np.zeros(L)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        y += np.sin(2 * np.pi * fk * t) * np.exp(-t * (1.6 + 1.1 * k)) / k ** 1.1
    env = np.minimum(1, t / 0.004) * np.where(t < d, 1, np.exp(-(t - d) * 9))
    return y * env
g_ = np.zeros(n)
for t0, d, m in mel:
    y = piano(440 * 2 ** ((m - 69) / 12), d); a = int(t0 * SR); g_[a:a + len(y)] += y[:n - a]
g_ = g_ / np.abs(g_).max()
guia = beat * 0.55 + np.stack([g_, g_], 1) * 10 ** ((db(rms(beat[int(ini*SR):int(fin*SR)])) + 2) / 20) / rms(g_[int(ini*SR):int(fin*SR)])
sf.write('_guia.wav', (guia / np.abs(guia).max() * 0.9).astype(np.float32), SR)
ff('-i', '_guia.wav', '-af', 'loudnorm=I=-14:TP=-1.2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k', 'Guia_piano_sobre_beat.mp3')
sf.write('_pianosolo.wav', (g_ * 0.8).astype(np.float32), SR)
ff('-i', '_pianosolo.wav', '-c:a', 'libmp3lame', '-b:a', '160k', 'Melodia_piano_sola.mp3')
for f in ['_mix.wav', '_guia.wav', '_pianosolo.wav', 'voz_comp.wav']: subprocess.run(['rm', '-f', f])
print('ok')
