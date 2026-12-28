# Torero Simulator

Simulador taurino 3D para navegador (ordenador y móvil). Modelos, texturas, música y sonidos son originales y se generan en el propio proyecto; los toreros reales son representaciones ilustrativas, sin vínculo con sus titulares.

## Uso

    npm install
    npm run dev       # desarrollo
    npm test          # simulación, carrera y guardado
    npm run build     # producción en dist/

Parámetros de URL: `?calidad=0..3`, `?plaza=ventas`.

## Controles por defecto

- WASD mover, Mayús correr, Espacio citar y templar (o clic izquierdo; clic derecho y arrastrar gira la cámara).
- Capote: H recibo, J verónica, K chicuelina, L gaonera, U media, I revolera.
- Muleta: J derechazo, K natural, L pecho, U cambio de mano, I molinete, O manoletina, H trincherazo, P desplante.
- T cambia de tercio, C cámara, R repetición, Esc pausa. Todo se reasigna en Ajustes.
- Móvil: joystick, botón grande para citar y templar, un botón por suerte.

## Código

| Archivo | Qué hace |
|---|---|
| `src/sim.js` | Simulación determinista: toro, torero, temple, colisiones, valoración, piloto |
| `src/lidia.js` | Fases de la lidia, cámaras de realización, repeticiones |
| `src/career.js`, `src/save.js` | Carrera, festejos y guardado en localStorage |
| `src/data.js` | Toreros, plazas, ganaderías, ferias, suertes, desafíos |
| `src/engine.js`, `src/plaza.js`, `src/materials.js` | Render, plazas, público y materiales |
| `src/torero.js`, `src/bull.js`, `src/cloth.js` | Personajes, animación y telas |
| `src/ui.js`, `src/input.js`, `src/audio.js` | Interfaz, controles y sonido |
| `tools/` | Generador de modelos y tabla de equilibrio |

## Pendiente de comprobar

Fluidez en tarjetas gráficas y móviles reales, y escucha del sonido: el desarrollo se probó en un navegador sin tarjeta gráfica ni altavoces.
