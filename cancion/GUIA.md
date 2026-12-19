# En Belén, todo el mundo des-conectado — producción

## Archivos
| Archivo | Qué es |
|---|---|
| `Cancion_Belen_final.mp3` | Canción completa: voz sintética (coro) sobre el beat reparado |
| `voz_sola.wav` | Solo la voz (coro + reverb), 44,1 kHz, alineada con el beat desde 0:00 |
| `melodia.mid` | Melodía editable con la letra (sílaba por nota). Pistas: *Melodia (voz)*, *Armonia estribillo (3ª inferior, opcional)* y marcadores de sección |
| `Guia_piano_sobre_beat.mp3` | **Guía de ensayo**: la melodía tocada en piano sobre el beat |
| `Melodia_piano_sola.mp3` | La melodía en piano sin beat |
| `beat_reparado.flac` | El beat con los dos tiempos perdidos repuestos (ver abajo) |

## Ojo: el beat extendido tenía dos cortes
`Beat_extendido.mp3` está hecho repitiendo el beat original, pero en los dos empalmes
(**1:13,4** y **2:15,4**) se perdió un tiempo: había compases de 3 tiempos y a partir de ahí
los acordes iban desplazados respecto a la rejilla de 2,6 s. He repuesto ese tiempo (copiado
del propio beat original, sin cambiar nada más). La canción pasa de 3:32,2 a 3:33,5 y ahora todo
cuadra: verso 1 a las 0:11, estribillo de 1:55 a 2:57.

## Tonalidad
Los acordes del beat son, compás a compás, **Re – La – Sim – Sol** (se repiten todo el rato).
Una melodía en La mayor “de libro” tendría Sol#, que choca con el acorde de Sol, así que la
melodía usa las notas de Re mayor (= La mixolidio) y gira alrededor de La. Rango: Re4–Mi5
(versos Re4–Re5, estribillo La4–Mi5).

## Cómo está encajada
- Tempo real medido: 92,04 BPM (compás = 2,608 s). Primer compás del beat en 2,36 s.
- Cada verso ocupa un compás: empieza en el 2º tiempo y la última sílaba tónica cae en el
  1er tiempo del compás siguiente.
- En `melodia.mid` el compás 1 es la intro corta (0–2,36 s, con otro tempo) y desde el
  compás 2 va a 92,04 BPM, así que el MIDI suena alineado con el beat si ambos empiezan en 0.

## Regenerar tras corregir el MIDI
Puedes cambiar alturas y ritmos de la pista *Melodia* (no añadas ni borres notas: cada nota es una sílaba).
```
python componer.py            # SOLO si quieres volver a la melodía original (sobrescribe melodia.mid)
python cantar.py voices 214   # lee melodia.mid -> voz_sola.wav   (voces Piper en ./voices)
python mezclar.py             # -> Cancion_Belen_final.mp3 y guías de piano
```
Requisitos: `pip install piper-tts pyworld "setuptools<81" mido librosa soundfile scipy` y ffmpeg.
Voces Piper (Hugging Face `rhasspy/piper-voices`): `es_ES-sharvard-medium` (voz femenina, principal) y `es_MX-claude-high` (dobles del coro).

## Tabla de entradas (para ensayar)
| # | Sección | Entra | Verso | Notas |
|---|---|---|---|---|
| 1 | Verse 1 | 0:11.16 | Antes o después, | Sol4 Si4 La4 Sol4 Fa#4 |
| 2 | Verse 1 | 0:13.44 | todos vemos un ángel, | Fa#4 Fa#4 La4 Fa#4 Fa#4 Mi4 Mi4 |
| 3 | Verse 1 | 0:16.05 | y ahora en Instagram | Mi4 Mi4 La4 Si4 La4 Si4 |
| 4 | Verse 1 | 0:18.66 | ya hasta los camellos salen. | Si4 Si4 La4 Fa#4 Fa#4 Mi4 Re4 Re4 |
| 5 | Verse 1 | 0:21.26 | José está algo agobiado, | Si4 Si4 Re5 La4 Sol4 La4 Fa#4 |
| 6 | Verse 1 | 0:23.87 | s'ha quedao ya sin datos | Fa#4 La4 La4 Fa#4 Mi4 Mi4 Mi4 |
| 7 | Verse 1 | 0:26.48 | y ha puesto en Infojobs | La4 La4 Do#5 Si4 La4 Fa#4 |
| 8 | Verse 1 | 0:29.09 | que hasta fabricaba establos. | Fa#4 Fa#4 Re4 Mi4 Fa#4 Fa#4 Sol4 Sol4 |
| 9 | Verse 2 | 0:31.69 | Los pastores se pasan | Sol4 Sol4 Si4 La4 Sol4 Fa#4 Mi4 |
| 10 | Verse 2 | 0:34.30 | to'l día conectados. | Fa#4 Fa#4 La4 Fa#4 Fa#4 Mi4 Mi4 |
| 11 | Verse 2 | 0:36.91 | La mula baila un TikTok | Mi4 Mi4 La4 La4 Si4 La4 Si4 |
| 12 | Verse 2 | 0:39.84 | con el buey a su lado. | Si4 La4 Fa#4 Mi4 Re4 Re4 |
| 13 | Verse 2 | 0:42.12 | Ya son tiempos modernos, | Si4 Si4 Re5 La4 Sol4 La4 Fa#4 |
| 14 | Verse 2 | 0:44.73 | Melchor pidiendo megas, | Fa#4 La4 La4 Fa#4 Mi4 Mi4 Mi4 |
| 15 | Verse 2 | 0:47.34 | Gaspar haciendo selfies | La4 La4 Do#5 Do#5 La4 Fa#4 Mi4 |
| 16 | Verse 2 | 0:49.95 | con el Niño y la estrella. | Fa#4 Fa#4 Re4 Mi4 Fa#4 Fa#4 Sol4 Sol4 |
| 17 | Pre-Chorus | 0:52.56 | Y a veces se me olvida | Fa#4 Sol4 Si4 Si4 La4 La4 Fa#4 |
| 18 | Pre-Chorus | 0:55.49 | que hay alguien importante: | La4 Do#5 Do#5 Si4 Do#5 La4 |
| 19 | Pre-Chorus | 0:57.77 | que nace ya el Mesías | Do#5 Do#5 Do#5 Si4 Re5 Re5 Si4 |
| 20 | Pre-Chorus | 1:00.38 | para que todo esto cambie. | Re5 Re5 Do#5 Si4 Si4 Do#5 Re5 Si4 |
| 21 | Verse 3 | 1:02.99 | No funcionan las pantallas, | Sol4 Sol4 Si4 Si4 La4 Sol4 Fa#4 Mi4 |
| 22 | Verse 3 | 1:05.59 | Baltasar pierde la calma, | Fa#4 Fa#4 La4 La4 Fa#4 Fa#4 Mi4 Mi4 |
| 23 | Verse 3 | 1:08.20 | lleva cinco minutos | Mi4 Mi4 La4 Si4 La4 Si4 La4 |
| 24 | Verse 3 | 1:10.81 | sin mirar el Instagram. | Si4 Si4 La4 Fa#4 Fa#4 Mi4 Re4 |
| 25 | Verse 3 | 1:13.42 | Mil fotos familiares | Si4 Si4 Si4 La4 Sol4 La4 Fa#4 |
| 26 | Verse 3 | 1:16.02 | que poco se han mirado: | Fa#4 La4 La4 Fa#4 Mi4 Mi4 Mi4 |
| 27 | Verse 3 | 1:18.63 | estamos todos juntos, | La4 La4 Do#5 Do#5 La4 Fa#4 Mi4 |
| 28 | Verse 3 | 1:21.24 | pero muy desconectados. | Fa#4 Fa#4 Re4 Mi4 Fa#4 Fa#4 Sol4 Sol4 |
| 29 | Verse 4 | 1:23.85 | No sirven los me gusta | Sol4 Sol4 Si4 La4 Sol4 Fa#4 Mi4 |
| 30 | Verse 4 | 1:26.45 | si nadie se respeta, | Fa#4 Fa#4 La4 Fa#4 Fa#4 Mi4 Mi4 |
| 31 | Verse 4 | 1:29.06 | ni compartir abrazos | Mi4 Mi4 La4 La4 La4 Si4 La4 |
| 32 | Verse 4 | 1:31.67 | a través de una tableta. | Si4 Si4 La4 Fa#4 Fa#4 Mi4 Re4 Re4 |
| 33 | Verse 4 | 1:34.28 | Pasados dos mil años, | Si4 Si4 Re5 Si4 La4 La4 Fa#4 |
| 34 | Verse 4 | 1:37.21 | y por lo que comentan, | La4 La4 Fa#4 Re4 Mi4 Mi4 Mi4 |
| 35 | Verse 4 | 1:39.49 | hasta la Santa Gemma | La4 La4 Do#5 Do#5 La4 Fa#4 Mi4 |
| 36 | Verse 4 | 1:42.10 | tiene un canal de recetas. | Fa#4 Fa#4 Re4 Mi4 Fa#4 Fa#4 Sol4 Sol4 |
| 37 | Verse 4 | 1:44.71 | Mirad la lavandera, | Sol4 Sol4 Si4 La4 Sol4 Fa#4 Mi4 |
| 38 | Verse 4 | 1:47.31 | hace vídeos y apuestas, | Fa#4 Fa#4 La4 La4 Fa#4 Fa#4 Mi4 Mi4 |
| 39 | Verse 4 | 1:49.92 | a ver si tiene likes | Mi4 Mi4 La4 La4 La4 Si4 |
| 40 | Verse 4 | 1:52.53 | publicando con sus prendas. | Si4 Si4 La4 Fa#4 Fa#4 Mi4 Re4 Re4 |
| 41 | Chorus | 1:55.14 | La Virgen ya se cansa: | Si4 Si4 Re5 Re5 Si4 Re5 La4 |
| 42 | Chorus | 1:57.74 | ¡Apagad ya las pantallas, | Re5 Re5 Re5 Do#5 Do#5 Si4 Do#5 La4 |
| 43 | Chorus | 2:01.00 | que es su cumpleaños | Do#5 Do#5 Mi5 Re5 Re5 Si4 |
| 44 | Chorus | 2:02.96 | y ya no le mira nadie! | Re5 Re5 Do#5 Si4 La4 La4 Si4 Sol4 |
| 45 | Chorus | 2:05.57 | Los Juniors de la parroquia | Si4 Si4 Re5 Re5 Re5 Si4 Re5 La4 |
| 46 | Chorus | 2:08.17 | vienen a felicitarte. | Re5 Re5 Re5 Do#5 Do#5 Si4 Do#5 La4 |
| 47 | Chorus | 2:10.78 | Deja a un lado las pantallas, | La4 La4 Do#5 Do#5 Mi5 Re5 Re5 Si4 |
| 48 | Chorus | 2:13.39 | que ya llega Navidad. | Re5 Re5 Re5 Do#5 Si4 Do#5 Re5 |
| 49 | Chorus | 2:16.00 | ¡Olvida ya los likes! | Si4 Si4 Re5 Re5 Si4 Re5 |
| 50 | Chorus | 2:18.60 | WhatsApp y el Instagram, | Re5 Re5 Do#5 Do#5 Si4 Do#5 |
| 51 | Chorus | 2:21.21 | que los mejores momentos | La4 La4 Do#5 Do#5 Mi5 Re5 Re5 Si4 |
| 52 | Chorus | 2:23.82 | no tienen que publicarse. | Re5 Re5 Do#5 Si4 La4 La4 Si4 La4 |
| 53 | Final Chorus | 2:26.43 | La Virgen ya se cansa: | Si4 Si4 Re5 Re5 Si4 Re5 La4 |
| 54 | Final Chorus | 2:29.04 | ¡Apagad ya las pantallas, | Re5 Re5 Re5 Do#5 Do#5 Si4 Do#5 La4 |
| 55 | Final Chorus | 2:32.29 | que es su cumpleaños | Do#5 Do#5 Mi5 Re5 Re5 Si4 |
| 56 | Final Chorus | 2:34.25 | y ya no le mira nadie! | Re5 Re5 Do#5 Si4 La4 La4 Si4 Sol4 |
| 57 | Final Chorus | 2:36.86 | Los Juniors de la parroquia | Si4 Si4 Re5 Re5 Re5 Si4 Re5 La4 |
| 58 | Final Chorus | 2:39.47 | te vienen a felicitar. | Re5 Re5 Re5 Re5 Do#5 Do#5 Si4 Do#5 |
| 59 | Final Chorus | 2:42.07 | Deja a un lado las pantallas, | La4 La4 Do#5 Do#5 Mi5 Re5 Re5 Si4 |
| 60 | Final Chorus | 2:44.68 | que ya llega Navidad. | Re5 Re5 Re5 Do#5 Si4 Do#5 Re5 |
| 61 | Final Chorus | 2:47.29 | Olvida ya los likes, | Si4 Si4 Re5 Re5 Si4 Re5 |
| 62 | Final Chorus | 2:49.90 | WhatsApp y el Instagram, | Re5 Re5 Do#5 Do#5 Si4 Do#5 |
| 63 | Final Chorus | 2:52.50 | que los mejores momentos | La4 La4 Do#5 Do#5 Mi5 Re5 Re5 Si4 |
| 64 | Final Chorus | 2:55.11 | no tienen que publicarse. | Re5 Re5 Do#5 Si4 La4 La4 Si4 La4 |
