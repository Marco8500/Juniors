# -*- coding: utf-8 -*-
"""Compone la melodía (una nota por sílaba, un verso por compás) y escribe melodia.mid.
Rejilla medida en el beat reparado: negra = 60/92.04 s, primer tiempo en 0.404 s,
el compás 1 del beat (acorde Re) empieza en el tiempo de rejilla 3 (2.36 s).
Ciclo de acordes por compás: Re | La | Sim | Sol."""
import json, mido
from letra import versos

BPM = 92.04
NEGRA = 60 / BPM
T0 = 0.404                       # tiempo de rejilla 0 (s)
DOWN0 = 3                        # índice de tiempo del primer compás completo
def t_de(g): return T0 + g * NEGRA

# Plantillas: 8 corcheas por verso (tiempos 2,2y,3,3y,4,4y | 1,1y del compás siguiente)
# Cada verso: acorde X en las corcheas 0-5, acorde siguiente en 6-7.
# a: Sol->Re   b: Re->La   c: La->Sim   d: Sim->Sol
D4,E4,Fs4,G4,A4,B4,Cs5,D5,E5 = 62,64,66,67,69,71,73,74,76
VERSO = {
 'a': [G4,G4,B4,B4,A4,G4, Fs4,E4],
 'b': [Fs4,Fs4,A4,A4,Fs4,Fs4, E4,E4],
 'c': [E4,E4,A4,A4,B4,A4, B4,A4],
 'd': [B4,B4,A4,Fs4,Fs4,E4, D4,D4],
 'a2':[B4,B4,D5,B4,A4,G4, A4,Fs4],
 'b2':[Fs4,A4,A4,Fs4,D4,E4, E4,E4],
 'c2':[A4,A4,Cs5,Cs5,B4,A4, Fs4,E4],
 'd2':[Fs4,Fs4,D4,E4,Fs4,Fs4, G4,G4],
}
PRE = {
 'a': [Fs4,G4,A4,B4,B4,A4, A4,Fs4],
 'b': [A4,A4,B4,Cs5,Cs5,B4, Cs5,A4],
 'c': [Cs5,Cs5,Cs5,B4,Cs5,D5, D5,B4],
 'd': [D5,D5,Cs5,B4,B4,Cs5, D5,B4],
}
ESTRIBILLO = {
 'a': [B4,B4,D5,D5,D5,B4, D5,A4],
 'b': [D5,D5,D5,Cs5,Cs5,B4, Cs5,A4],
 'c': [A4,A4,Cs5,Cs5,E5,D5, D5,B4],
 'd': [D5,D5,Cs5,B4,A4,A4, B4,G4],
 'd2':[D5,D5,D5,Cs5,B4,Cs5, D5,D5],
 'd3':[D5,D5,Cs5,B4,A4,A4, B4,A4],
}
def plantilla(seccion, n):
    if seccion == 'Pre-Chorus': return PRE['abcd'[n % 4]]
    if 'Chorus' in seccion:
        k = 'abcd'[n % 4]
        if k == 'd': k = ['d', 'd2', 'd3'][n // 4]
        return ESTRIBILLO[k]
    k = 'abcd'[n % 4]
    return VERSO[k + ('2' if (n // 4) % 2 == 1 else '')]

def ritmo(sil):
    """Devuelve (inicio, duración) en corcheas relativas a la ventana del verso."""
    n = len(sil)
    f = max(i for i, s in enumerate(sil) if s['tonica'])          # última tónica
    post = n - 1 - f
    pos = []
    # sílabas finales
    if post == 0: fin = [(6, 2)]
    elif post == 1: fin = [(6, 1), (7, 1)]
    else: fin = [(6, 1)] + [(7 + k / post, 1 / post) for k in range(post)]
    pre = sil[:f]; npre = len(pre)
    if npre <= 6:
        dur = [1] * npre; extra = 6 - npre
        # alargar primero las tónicas internas (de la última hacia atrás)
        for i in reversed(range(npre)):
            if extra and pre[i]['tonica']: dur[i] += 1; extra -= 1
        t = extra
        for d in dur: pos.append((t, d)); t += d
    else:
        comp = npre - 6                          # parejas de semicorcheas
        durs = []; i = 0
        while i < npre:
            if comp and i + 1 < npre and not pre[i]['tonica']:
                durs += [0.5, 0.5]; i += 2; comp -= 1
            else: durs.append(1); i += 1
        t = 6 - sum(durs)
        for d in durs: pos.append((t, d)); t += d
    return pos + fin

def armonia(m):
    esc = [62, 64, 66, 67, 69, 71, 73]          # Re mayor
    pcs = [p % 12 for p in esc]
    o, pc = divmod(m, 12)
    i = pcs.index(pc)
    j = i - 2
    return (o + (j // 7)) * 12 + pcs[j % 7] if j >= 0 else (o - 1) * 12 + pcs[j % 7]

def componer():
    notas = []
    for i, v in enumerate(versos()):
        g0 = DOWN0 + 4 * (3 + i) + 1           # tiempo 2 del compás 3+i
        tpl = plantilla(v['seccion'], v['n'])
        for s, (st, du) in zip(v['silabas'], ritmo(v['silabas'])):
            notas.append(dict(verso=i, seccion=v['seccion'], grito=v['grito'],
                              beat=g0 + st / 2, dur=du / 2, midi=tpl[min(int(st), 7)],
                              txt=s['txt'], tts=s['tts'], fin_palabra=s['fin']))
    return notas

def escribir_mid(notas, path='melodia.mid'):
    TPB = 480
    mf = mido.MidiFile(ticks_per_beat=TPB)
    # compás 1 = intro corta hasta el primer compás del beat (2.36 s); luego 92.04 BPM
    primera = t_de(DOWN0)
    meta = mido.MidiTrack(); mf.tracks.append(meta)
    meta += [mido.MetaMessage('track_name', name='En Belen, todo el mundo des-conectado'),
             mido.MetaMessage('time_signature', numerator=4, denominator=4),
             mido.MetaMessage('key_signature', key='D'),
             mido.MetaMessage('set_tempo', tempo=int(primera / 4 * 1e6), time=0),
             mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM), time=4 * TPB)]
    def tick(g): return int(round((4 + (g - DOWN0)) * TPB))   # beat de rejilla -> tick
    # marcadores de sección
    mk = mido.MidiTrack(); mf.tracks.append(mk); mk.append(mido.MetaMessage('track_name', name='Secciones'))
    ev = []; vistos = set()
    for n in notas:
        if n['seccion'] not in vistos:
            vistos.add(n['seccion']); ev.append((tick(DOWN0 + 4 * (3 + n['verso']) + 1), mido.MetaMessage('marker', text=n['seccion'])))
    last = 0
    for t, m in ev: m.time = t - last; last = t; mk.append(m)
    def pista(nombre, canal, prog, lista, letra):
        tr = mido.MidiTrack(); mf.tracks.append(tr)
        tr.append(mido.MetaMessage('track_name', name=nombre))
        tr.append(mido.Message('program_change', channel=canal, program=prog, time=0))
        evs = []
        for n in lista:
            a, b = tick(n['beat']), tick(n['beat'] + n['dur']) - 8
            if letra:
                txt = n['txt'].replace('_', ' ') + ('' if n['fin_palabra'] else '-')
                evs.append((a, 0, mido.MetaMessage('lyrics', text=txt)))
            evs.append((a, 1, mido.Message('note_on', channel=canal, note=n['midi'], velocity=110 if n['grito'] else 90)))
            evs.append((b, -1, mido.Message('note_off', channel=canal, note=n['midi'], velocity=0)))
        evs.sort(key=lambda e: (e[0], e[1])); last = 0
        for t, _, m in evs: m.time = t - last; last = t; tr.append(m)
    pista('Melodia (voz)', 0, 0, notas, True)
    arm = [dict(n, midi=armonia(n['midi'])) for n in notas if 'Chorus' in n['seccion'] and not n['grito']]
    pista('Armonia estribillo (3a inferior, opcional)', 1, 0, arm, False)
    mf.save(path)

if __name__ == '__main__':
    notas = componer()
    json.dump(dict(bpm=BPM, t0=T0, down0=DOWN0, notas=notas), open('melodia_silabas.json', 'w'), ensure_ascii=False, indent=0)
    escribir_mid(notas)
    import collections
    print(len(notas), 'notas; rango', min(n['midi'] for n in notas), max(n['midi'] for n in notas))
    for i in [0, 3, 16, 40, 47, 63]:
        ns = [n for n in notas if n['verso'] == i]
        print(i, f"{t_de(ns[0]['beat']):.2f}s", ' '.join(f"{n['txt']}({n['beat']-ns[0]['beat']:.2g}:{n['midi']})" for n in ns))
