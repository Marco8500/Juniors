# Torero Simulator

Simulador taurino 3D para navegador (ordenador y móvil). Trajes, telas y plazas son originales; olés, aplausos, pasos y voces del toro son grabaciones reales de dominio público; la música es un pasodoble de dominio público tocado por una banda de instrumentos muestreados; las mallas anatómicas de partida son de dominio público (ver Créditos). Los toreros reales son representaciones ilustrativas con un rostro genérico, sin vínculo con sus titulares.

## Uso

    npm install
    npm run dev       # desarrollo
    npm test          # simulación, carrera y guardado
    npm run build     # producción en dist/

Parámetros de URL: `?calidad=0..3`, `?plaza=ventas`.

## Controles por defecto

- Salida del toro: se empieza en el burladero. Se puede soltar al toro y esperar a que se temple, salir y volver a entrar (`B` o botón), o irse a porta gayola: el torero espera de rodillas y hay que dar un toque (Espacio o «Citar») justo cuando el toro llega. A destiempo, lo coge.
- WASD mover, Mayús correr, Espacio citar y templar (o clic izquierdo; clic derecho y arrastrar gira la cámara).
- Capote: H recibo, J verónica, K chicuelina, L gaonera, U media, I revolera, O farol, P tafallera, Y larga cordobesa.
- Muleta: J derechazo, K natural, L pecho, U cambio de mano, I molinete, O manoletina, H trincherazo, N estatuario, Y afarolado, M arrucina, P desplante.
- Novillada sin picadores (Carrera, primera etapa, o Prepara la corrida → Festejo): erales de dos años y sin tercio de varas; del capote se pasa a banderillas.
- Indulto: con un toro «de bandera», en plaza de primera o segunda y tras una gran faena, el tendido lo pide. T lo solicita al palco; B va a por la espada. El palco puede negarse y hay que seguir toreando. Si saca el pañuelo naranja, se simula la suerte con una banderilla y el toro vuelve vivo a los corrales.
- Varas: el toro va suelto y embiste de verdad; hay que llevarlo al caballo toreando, con los lances que se quiera (las mismas teclas del capote). Cada lance lo manda algo más de cuatro metros por detrás de donde está el torero; un remate (media, revolera, larga cordobesa) lo deja corto, a poco más de dos. Si queda parado dentro del círculo, Espacio (o el propio remate) lo deja en suerte; si se tarda, vuelve a arrancarse, y si queda demasiado cerca del peto se va suelto al caballo. Una flecha señala el círculo cuando no se ve. T: que lo ponga un peón. Luego se manda en el picador: WASD mueve el caballo, que parado da el costado del peto; Espacio cita y, al llegar el toro, mantener pica; moverlo tapa la salida.
- Banderillas: un solo lidiador lleva al toro en el capote y lo deja en el tercio mirando a los medios; el banderillero viene de los medios, lo llama (Espacio), cuartea y clava al coincidir los aros. Sale hacia tablas y otro peón hace el quite. T: que sigan los peones.
- Muleta: tandas de hasta 8 pases. Al rematar (o al octavo) toro y torero se separan y se vuelve a citar cuando se quiera. T, cuando se quiera, abre el tercio de muerte: el torero va andando a tablas, el mozo de espadas le cambia la ayuda por el acero desde el callejón y vuelve al toro para la última tanda.
- Suerte suprema: acercarse al toro (WASD) y cuadrarlo a toques de muleta (Espacio), perfilarse corrigiendo el pulso de la espada, y entrar. La entrada va a cámara lenta: Espacio cruza la muleta cuando los aros coinciden. Sin vaciar al toro puede prender; en hueso, se repite.
- Descabello: si la espada queda baja, corta o se pincha dos veces, un peón trae el verduguillo. Con la muleta abajo se espera a que el toro humille, se corrige la punta (WASD) hasta la nuca y se da con Espacio. Si se marra, se vuelve a intentar.
- Muerte: el toro dobla y se echa, el puntillero lo atrona (a veces necesita más de un golpe) y las mulillas entran por la puerta de arrastre y se lo llevan. Espacio adelanta cada paso.
- Tras la muerte, si hay petición: pañuelos en el tendido, el palco concede con pañuelos blancos y se va andando a recoger orejas y rabo, que entrega el alguacilillo (WASD, o Espacio para que vaya solo).
- Cámara (C o su botón): tercera persona, primera persona y televisión. En primera persona se ve toda la lidia desde los ojos del torero —y desde los del picador mientras se pica—, siempre pendiente del toro; con el botón derecho o arrastrando el dedo se mira alrededor. Las cogidas y la entrega de trofeos se ven desde fuera.
- T cambia de tercio, C cámara, R repetición, Esc pausa. Todo se reasigna en Ajustes.
- Móvil: joystick, botón grande para citar y templar, un botón por suerte.
- Al entrar a matar, C alterna tercera y primera persona. Quien torea en tercera puede elegir la de partida en Ajustes → «Al entrar a matar».

## Código

| Archivo | Qué hace |
|---|---|
| `src/sim.js` | Simulación determinista: toro, torero, temple, colisiones, valoración, piloto |
| `src/lidia.js` | Fases de la lidia, cámaras (tercera, primera persona y televisión), repeticiones |
| `src/tercios.js` | Varas, banderillas, cambio de espada, palco y entrega de trofeos |
| `src/suprema.js` | Suerte suprema: cuadrar, perfilarse, volapié a cámara lenta y entrada de la espada |
| `src/remate.js` | Lo que sigue a la estocada: doblar, descabello y puntilla |
| `src/arrastre.js` | Mulillas, mulilleros y alguacilillo |
| `src/indulto.js` | Petición, pañuelo naranja, simulacro con banderilla y vuelta del toro a los corrales |
| `src/lamina.js` | Hechuras de cada toro según su ganadería: alzada, largo, cuello, morrillo, caja, cabeza y forma de las astas; también las usa la simulación |
| `src/vuelos.js` | Trayectoria de la tela y giro del torero en chicuelina, revolera, farol, afarolado, tafallera, cordobesa y estatuario |
| `src/caida.js` | Apoyo del toro caído: mide la piel contra la arena para que ni se hunda ni flote |
| `src/sangre.js` | Gotas, manchas y reguero en la arena (la del pelo está en `src/materials.js`) |
| `src/foto.js` | Materiales y cielos fotografiados: carga, calidad por nivel y valores de reserva |
| `src/career.js`, `src/save.js` | Carrera, festejos y guardado en localStorage |
| `src/data.js` | Toreros, plazas, ganaderías, ferias, suertes, desafíos |
| `src/engine.js`, `src/plaza.js`, `src/materials.js` | Render, plazas, público y materiales |
| `src/particulas.js` | Polvo, terrones de arena y motas a contraluz |
| `src/sombra.js` | Sombra fija de la plaza (una sola vez) y sombra móvil de los personajes |
| `src/gentio.js` | Público: 20 personas distintas en cinco posturas y tres ángulos, con ropa de color propio, luz de la plaza y olé, palmas y pañuelos |
| `src/huellas.js` | Huellas en la arena, pintadas en la gráfica |
| `src/contacto.js` | Contacto físico toro-torero: susto, cogida, volteo y cuadrilla al quite |
| `src/torero.js`, `src/bull.js`, `src/cloth.js` | Personajes, animación y telas |
| `src/perfil.js` | Volumen real de toreros y toro medido sobre su malla: es lo que rodea la tela y lo que separa los cuerpos en una cogida |
| `src/ui.js`, `src/input.js`, `src/audio.js` | Interfaz, controles y sonido |
| `tools/toro.py`, `torero.py`, `caballo.py` | Construyen `public/models/*.bin` a partir de las mallas de origen |
| `tools/gentio.py` | Revela el público con Blender (módulo `bpy`) y monta el atlas `public/tex/gentio*.webp` |
| `tools/video.mjs`, `tools/guiones.json` | Graba vídeos verticales (1080×1920) para redes dentro del propio juego; los guiones llevan también el texto de cada publicación |
| `tools/sonido.py` | Recorta, limpia y normaliza las grabaciones de `public/sonido/` |
| `tools/publico.py`, `tools/fuentes/publico.bin` | Público anterior, de pocos polígonos. Ya no se usa ni se publica |

## Modelos

`npm run models` los reconstruye. Necesita Python 3 con numpy, scipy, scikit-image, pillow y fast-simplification. Toro y caballo parten de `tools/fuentes/`. Torero y público necesitan además la variable `DATOS_HUMANOS` apuntando a la carpeta `assets` del paquete npm `ara3d-data` (datos de MakeHuman). Los `.bin` ya van incluidos: solo hace falta para modificarlos.

## La banda

Arranca con el primer pase de la segunda tanda de muleta, en todas las faenas. Calla en el cambio de espada y si hay cogida (vuelve cuando el torero se levanta y da otro pase), y toca también en la vuelta al ruedo y en el indulto.

- «Suspiros de España» viene incluido: `public/musica/suspiros.mp3`. La obra (Antonio Álvarez Alonso, 1902) es de dominio público. Está transcrita nota a nota en `tools/fuentes/suspiros.txt` desde la edición de piano de 1906 y repartida para banda por `python3 tools/pasodoble.py suspiros public/musica/suspiros.mp3` (necesita fluidsynth, ffmpeg, numpy, scipy y el SoundFont MuseScore_General).
- «La Concha Flamenca» (Perfecto Artola, fallecido en 1992), «España Cañí» (Pascual Marquina, fallecido en 1948; libre en España desde el 1 de enero de 2029) y «Puerta Grande» (Elvira Checa) tienen derechos vigentes y no se incluyen. En Ajustes → Pasodobles de la faena cada cual puede poner su grabación: se guarda en IndexedDB, en ese navegador, y no se envía a ningún servidor. Para incluirlas en la web hace falta licencia (en España, SGAE) y añadir el archivo con su `src` en `src/pasodobles.js`.
- «Albero y Oro», original y sintetizado, queda como reserva si la grabación no puede cargarse.

## Créditos

- Figuras humanas, ropa del público y peinados: MakeHuman (Data Collection AB, Joel Palmius, Jonas Hauquier) y paquetes de la comunidad de Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski, aethelraed, mindfront y wdg. CC0 1.0.
- Sonidos grabados (Freesound, CC0 1.0): craigsmith (olé 438434, plaza 438435, silbidos 480690, galope 675420), thedapperdan (aplausos 26807), felix.blume (pasos 705743), ShangusBurger (uy 763876), TheKingOfGeeks360 (mugido 827111) y black_trillium (resoplido 397236). Si alguno no carga, suena la versión sintetizada.
- Toro y caballo: mint.gg, [bull](https://mint.gg/free-3d-models/bull) y [percheron-horse](https://mint.gg/free-3d-models/percheron-horse). CC0 1.0.
- Arena, muros, madera, teja y cielos: fotografías de [Poly Haven](https://polyhaven.com) (Dimitrios Savva, Rob Tuytel, Amal Kumar, Rico Cilliers, Dario Barresi, Greg Zaal, Jarod Guest). CC0 1.0. Se empaquetan con `tools/foto.py`.
- «Suspiros de España»: partitura de la Sociedad de Autores Españoles, 1906 (dominio público), a través de [IMSLP](https://imslp.org/wiki/Suspiros_de_Espa%C3%B1a_(%C3%81lvarez_Alonso,_Antonio)). Instrumentos: SoundFont MuseScore_General de S. Christian Collins, basado en FluidR3 de Frank Wen (MIT).
- Tipografías: Bodoni Moda y Barlow Condensed (OFL).

## Pendiente de comprobar

- Fotogramas por segundo en teléfonos reales: el juego mide la frecuencia de la pantalla al arrancar y ajusta resolución, sombras, telas y nivel hasta alcanzarla (tope 120), pero aquí solo se ha medido con gráficos por software y móviles simulados. Ajustes → «Mostrar fotogramas por segundo» enseña el dato real.
- Estatura, complexión y rasgos de los toreros son aproximaciones de diseño: no se han encontrado medidas publicadas.

Fluidez en tarjetas gráficas y móviles reales, y escucha del sonido: el desarrollo se probó en un navegador sin tarjeta gráfica ni altavoces.
- El bordado de los trajes se genera con `tools/bordado.py` (hilo, cordoncillo, rosetas y lentejuelas con relieve propio); hombreras, machos, alamares y cuello son malla, en `tools/torero.py`.
- Capote con esclavina, muleta con palillo y los dos estoques (ayuda y matar): `src/cloth.js` y `src/trastos.js`.
- Los fotogramas por segundo en teléfonos reales no se han podido medir desde el entorno de desarrollo.

## Auditoría visual (28-12-2026)

Quinta ronda (caballo y cámaras):
- Al caballo se le lleva toreando: el toro ya no sigue al torero ni hay galleo automático, y dejarlo en suerte puede salir mal.
- De once planos a tres. Se quitan los cortes automáticos entre planos y la repetición se ve desde un solo punto; la repetición automática de las mejores tandas viene apagada (Ajustes).
- Primera persona en capote, varas, banderillas, muleta, cambio de espada, estocada y descabello.

Cuarta ronda (pases, toros e indulto):
- Suertes nuevas: farol, tafallera, larga cordobesa, estatuario, afarolado y arrucina. Chicuelina y revolera rehechas.
- Toros: morrillo y cuello distintos en cada hierro, once tipos de encornadura, y cuello que se tiende al humillar en vez de abombarse. Los hierros siguen el prototipo racial del Real Decreto 60/2001; las proporciones exactas son una interpretación.
- Corregido: el galleo hacia el caballo empezaba con el toro encima y la cabeza cruzaba el capote; el matador podía quedar enganchado entre los pitones camino del caballo; Roca Rey salía repetido en el cartel inicial.

Tercera ronda (contraste con vídeos de corridas):
- Lidia: banderillas, cambio de espada y suerte suprema rehechos; galleo por chicuelinas al caballo.
- Materia fotografiada en arena, ladrillo, piedra, teja, madera y cielo (mañana, tarde, ocaso y nublado, con el sol en su sitio).
- Telas con dobleces y arrugas, y sol al trasluz. Pitones menos cerrados.
- Corregido en Ultra: parte del público salía negro y el lomo del toro tenía un borde dentado (el sombreado de contacto usaba una escena sin deformar).
- El mozo de espadas usa el cuerpo del torero con traje oscuro liso; se le notan las hombreras.

Segunda ronda:
- Toro: capa con cabos oscuros y vetas, arrugas de cuello y codillo, astas y pezuñas de queratina, y pelo con volumen en primeros planos (solo Ultra; se apaga si faltan fotogramas).
- Arena: polvo en nubes, terrones arrancados por las pezuñas al galopar, frenar y escarbar, y motas a contraluz.
- Cámaras nuevas: frontal, seguimiento del pase y primer plano del toro. Barrido de obturador en Alto y Ultra (se quita en Ajustes); toro y torero quedan fuera del barrido.
- La luz avanza con la corrida: por tercios en Alto y Ultra, por toros en Bajo y Medio.
- Sonido situado en la plaza (panorámica y distancia según la cámara): cascos, bufidos, pasos, telas según su velocidad, frenada, tablas, puerta de toriles y viento.
- Torero: cuello de camisa más bajo y ceñido; medias con punto acanalado.

Primera ronda:

- Corregido: zapatilla (boca limpia, suela plana, lazada negra), medias lisas, chaleco, castañeta, fajín; toro sin surco en el pecho, con ollares, boca, párpados y borlón; apoyo de las pezuñas al galope y al girar; pliegues de capote y muleta; corte de cámara al salir del callejón.
- Las caras no son retratos de los toreros.

## Tela, cuerpos y astas (30-12-2026)

- La tela choca con el volumen medido de cada torero (constitución incluida) y de cada toro, patas, orejas y rabo incluidos, y no con cilindros aproximados. También se corrige el paño que se dibuja, más fino que la rejilla que se simula.
- El eje de cada pitón se comprueba contra los triángulos del paño: el asta empuja la tela en lugar de ensartarla.
- Medido en tres corridas (cuvillo, miura y victorino) sobre el paño visible: contra las propias piernas, de unos 5 cm a 1-3 mm, con algún punto suelto de 1-2 cm en el zapato; contra el cuerpo del toro, de unos 10 cm a menos de 1 cm; el pitón asoma por la tela en dos o tres fotogramas sueltos de algún lance (algo más en la arrucina) cuando antes se quedaba ensartado durante el remate.
- Al revolverse, el toro cuenta el giro de su cuello en el contacto con el torero; en una cogida, el cuerpo rodea la cara y el cuello (de unos 10 cm a 2).
- Primera persona: al mirar hacia abajo se veía el torso hueco por la tirilla de la camisa (sobre todo en vertical). El cuello se cierra ahora con su propia piel. La cámara sale además de los ojos del modelo y gira con la mirada, no con el cuerpo, de modo que el cuello propio no entra en cuadro ni en los giros (molinete) ni bajando la vista del todo.

## Vídeos para redes

```
npx vite --port 5173
node tools/video.mjs ojos --prueba     # hoja de fotogramas para revisar el guion
node tools/video.mjs ojos ojos.mp4     # vídeo final, con sonido
```

- Hace falta Playwright con Chromium y ffmpeg. Sin tarjeta gráfica tarda unos 3 s por fotograma (unos 20 minutos por vídeo).
- El juego corre dos veces con la misma semilla: la primera elige los mejores lances sin dibujar y la segunda los graba. La cámara lenta avanza la simulación más despacio; no repite fotogramas.
- El torero es inventado, no hay sangre ni muerte y no se nombra a nadie real. Sonidos CC0 y «Suspiros de España» en versión propia.
- Netlify, plan gratuito: 300 créditos al mes; cada publicación gasta 15 y cada GB servido, 20. El 30-12-2026 se agotaron y la última versión quedó sin publicar.
