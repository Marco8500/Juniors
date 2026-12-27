// Datos del juego. Las estadísticas de toreros y ganaderías son valoraciones subjetivas de diseño
// para la jugabilidad; no son datos oficiales ni cuentan con el respaldo de las personas citadas.
export const AVISO = 'Representación ilustrativa genérica. No es un retrato ni un modelo oficial.';

// st: técnica, temple, valor, mando, colocación, popularidad, arte
const T = (id, nombre, completo, pais, estilo, esp, st, look, bio) => ({ id, nombre, completo, pais, estilo, esp, st: { tecnica: st[0], temple: st[1], valor: st[2], mando: st[3], colocacion: st[4], popularidad: st[5], arte: st[6] }, look, bio });
const L = (traje, bordado, estilo = 'clasico', x = {}) => ({ traje, bordado, estilo, medias: '#d9718f', faja: '#101010', capote: '#c2185b', capoteVuelta: '#e2b01c', muleta: '#b01018', piel: 1, pelo: 'negro', constitucion: 'atletico', altura: 1.76, barba: 0.35, ...x });
export const ORO = '#d9a441', PLATA = '#c9ccd2', AZABACHE = '#1c1a1c', BLANCO = '#e8e2d2';
export const TOREROS = [
  T('morante', 'Morante de la Puebla', 'José Antonio Morante Camacho', 'España', 'Artista', 'veronica', [90, 97, 88, 88, 90, 98, 99], L('#14453a', AZABACHE, 'barroco', { barba: 0.9, constitucion: 'fuerte', altura: 1.75 }), 'Toreo de inspiración, capote mecido y repertorio antiguo.'),
  T('rocarey', 'Roca Rey', 'Andrés Roca Rey Valdez', 'Perú', 'Valor y mando', 'natural', [93, 87, 99, 96, 91, 99, 82], L('#7a1420', ORO, 'clasico', { altura: 1.84, constitucion: 'delgado', barba: 0.15 }), 'Cercanías, quietud y una conexión inmediata con los tendidos.'),
  T('dejusto', 'Emilio de Justo', 'Emilio de Justo', 'España', 'Clásico', 'natural', [91, 91, 93, 91, 90, 85, 88], L('#5a1230', ORO, 'floral'), 'Entrega, colocación y muletazo hondo. Estoqueador rotundo.'),
  T('talavante', 'Alejandro Talavante', 'Alejandro Talavante Rodríguez', 'España', 'Imaginativo', 'natural', [92, 92, 89, 89, 88, 91, 91], L('#e8e2d2', ORO, 'floral', { constitucion: 'delgado' }), 'Mano izquierda privilegiada y recursos inesperados.'),
  T('manzanares', 'José María Manzanares', 'José María Dols Samper', 'España', 'Elegante', 'derechazo', [89, 92, 87, 91, 87, 91, 91], L('#1b2d5c', AZABACHE, 'clasico', { altura: 1.84, barba: 0.5 }), 'Empaque, derechazos largos y contundencia con la espada.'),
  T('castella', 'Sebastián Castella', 'Sébastien Castella', 'Francia', 'Valor sereno', 'derechazo', [90, 87, 95, 90, 88, 86, 82], L('#1f4c86', ORO, 'clasico', { pelo: 'castaño', constitucion: 'delgado' }), 'Firmeza de plantas y cites desde los medios.'),
  T('ortega', 'Juan Ortega', 'Juan Ortega', 'España', 'Artista', 'veronica', [84, 98, 83, 83, 87, 86, 97], L('#2f6f5a', ORO, 'floral', { barba: 0.15 }), 'Lentitud extrema: el temple como bandera.'),
  T('luque', 'Daniel Luque', 'Daniel Luque', 'España', 'Poderoso', 'derechazo', [96, 92, 92, 96, 94, 83, 85], L('#101418', ORO, 'clasico', { barba: 0.6 }), 'Capacidad lidiadora y dominio de cualquier embestida.'),
  T('aguado', 'Pablo Aguado', 'Pablo Aguado', 'España', 'Naturalidad', 'veronica', [84, 95, 82, 82, 87, 84, 95], L('#7fa6c9', ORO, 'floral', { barba: 0.2, constitucion: 'delgado' }), 'Naturalidad sevillana y figura relajada.'),
  T('borja', 'Borja Jiménez', 'Borja Jiménez', 'España', 'Entrega', 'natural', [89, 87, 95, 91, 88, 87, 83], L('#8c2a1e', ORO), 'Ambición, faenas a más y toreo por abajo.'),
  T('gines', 'Ginés Marín', 'Ginés Marín', 'España', 'Clásico', 'natural', [87, 89, 86, 87, 87, 78, 85], L('#c9a15a', ORO, 'floral'), 'Buen gusto, técnica fácil y naturales de frente.'),
  T('urdiales', 'Diego Urdiales', 'Diego Urdiales', 'España', 'Pureza', 'natural', [89, 93, 87, 86, 92, 79, 94], L('#1d3b2a', ORO, 'clasico', { barba: 0.2 }), 'Pureza riojana: el pecho por delante y de uno en uno.'),
  T('perera', 'Miguel Ángel Perera', 'Miguel Ángel Perera Díaz', 'España', 'Poderoso', 'derechazo', [95, 91, 92, 97, 91, 82, 80], L('#23233f', ORO, 'clasico', { altura: 1.84 }), 'Mando absoluto, mano baja y muletazos larguísimos.'),
  T('urena', 'Paco Ureña', 'Francisco José Ureña Valero', 'España', 'Valor puro', 'natural', [87, 88, 97, 86, 89, 83, 88], L('#e3dccb', AZABACHE, 'clasico', { constitucion: 'delgado', barba: 0.15 }), 'Verdad y exposición en cada cite.'),
  T('rufo', 'Tomás Rufo', 'Tomás Rufo', 'España', 'Poderoso', 'derechazo', [89, 88, 88, 90, 86, 80, 81], L('#6d1d4a', ORO, 'clasico', { barba: 0.1 }), 'Toreo de mano baja y ligazón.'),
  T('adrian', 'Fernando Adrián', 'Fernando Adrián', 'España', 'Entrega', 'derechazo', [86, 84, 94, 87, 85, 82, 78], L('#b8862e', ORO), 'Variedad, rodillas en tierra y ambición.'),
  T('fandi', 'El Fandi', 'David Fandila Marín', 'España', 'Espectacular', 'chicuelina', [87, 80, 90, 85, 82, 86, 72], L('#c25a1c', ORO, 'clasico', { constitucion: 'fuerte' }), 'Facultades y espectáculo; referente en banderillas.'),
  T('escribano', 'Manuel Escribano', 'Manuel Escribano', 'España', 'Lidiador', 'derechazo', [88, 83, 95, 86, 85, 76, 76], L('#0f5b3c', ORO), 'Especialista en corridas duras; recibe a portagayola.'),
  T('ferrera', 'Antonio Ferrera', 'Antonio Ferrera', 'España', 'Imaginativo', 'natural', [90, 87, 91, 88, 87, 79, 89], L('#3b2a6b', ORO, 'barroco', { pelo: 'castaño' }), 'Creatividad, terrenos insólitos y oficio.'),
  T('demiranda', 'David de Miranda', 'David de Miranda', 'España', 'Valor sereno', 'manoletina', [85, 86, 94, 85, 86, 79, 82], L('#e9e3d6', PLATA, 'clasico', { constitucion: 'delgado', altura: 1.82 }), 'Quietud vertical y cercanías escalofriantes.'),
  T('galvan', 'David Galván', 'David Galván', 'España', 'Artista', 'natural', [84, 89, 86, 83, 85, 73, 89], L('#2c7f8c', ORO, 'floral'), 'Personalidad gaditana y toreo a cámara lenta.'),
  T('fortes', 'Fortes', 'Jiménez Fortes', 'España', 'Pureza', 'natural', [86, 89, 95, 84, 88, 76, 88], L('#4b1f1f', ORO), 'Pureza y firmeza forjadas en la dificultad.'),
  T('roman', 'Román', 'Román Collado', 'España', 'Entrega', 'derechazo', [83, 81, 95, 83, 82, 76, 75], L('#d07f2a', ORO), 'Valor alegre y siempre de frente.'),
  T('navalon', 'Samuel Navalón', 'Samuel Navalón', 'España', 'Entrega', 'manoletina', [82, 82, 92, 82, 82, 74, 77], L('#a11d3a', ORO, 'clasico', { barba: 0.05 }), 'Ambición de los que empiezan.'),
  T('marcoperez', 'Marco Pérez', 'Marco Pérez', 'España', 'Precoz', 'natural', [89, 88, 90, 86, 87, 86, 84], L('#efe6d0', ORO, 'floral', { barba: 0, altura: 1.68, constitucion: 'delgado' }), 'Precocidad y una técnica sorprendente.'),
  T('adame', 'Joselito Adame', 'José Guadalupe Adame Montoya', 'México', 'Lidiador', 'chicuelina', [89, 85, 88, 88, 87, 81, 80], L('#0e6b4f', ORO), 'Variedad mexicana con el capote y oficio.'),
  T('fonseca', 'Isaac Fonseca', 'Isaac Fonseca', 'México', 'Entrega', 'gaonera', [82, 80, 96, 82, 82, 77, 76], L('#8a1538', ORO, 'barroco', { barba: 0.05 }), 'Valor desbordante y quites ceñidos.'),
  T('leal', 'Juan Leal', 'Juan Leal', 'Francia', 'Valor', 'manoletina', [81, 79, 97, 81, 80, 73, 73], L('#2456a6', PLATA, 'clasico', { pelo: 'castaño' }), 'Arrimón y emoción sin reservas.'),
];

const P = (id, nombre, ciudad, pais, cap, cat, prestigio, exig, c) => ({ id, nombre, ciudad, pais, cap, cat, prestigio, exig, r: 25, ex: 1, rows: 14, gradas: 1, bays: 60, arco: 'medio', wall: '#c9b48c', wk: 0, trim: '#efe6d2', roof: '#a4512f', barrera: '#8e1b1b', franja: '#e9e2d2', puerta: '#8e1b1b', albero: '#cf9a4e', seat: '#b9b2a4', feats: [], publico: 'mixto', hora: 'tarde', ambiente: '', ...c });
export const PLAZAS = [
  P('ventas', 'Las Ventas', 'Madrid', 'España', 23798, 1, 100, 95, { r: 30, rows: 17, gradas: 2, bays: 84, arco: 'herradura', wall: '#a4553a', wk: 1, trim: '#d8c4a4', roof: '#4b4a4e', barrera: '#8f1d1d', albero: '#c99a5b', seat: '#a9a49a', feats: ['torres-mudejar', 'reloj', 'banderas'], ambiente: 'Exigente y silenciosa. El tendido 7 mide cada muletazo.', desc: 'Ladrillo neomudéjar, arcos de herradura y dos pisos de gradas.' }),
  P('sevilla', 'Real Maestranza', 'Sevilla', 'España', 12000, 1, 99, 90, { r: 29, ex: 1.07, rows: 11, gradas: 1, bays: 64, wall: '#f3ede0', trim: '#e0a63a', roof: '#a8562f', barrera: '#a3221c', albero: '#e09a2c', seat: '#c99b6a', feats: ['giralda', 'palco-principe', 'columnas-marmol'], publico: 'sevilla', ambiente: 'Silencios que se escuchan y una banda que sabe cuándo tocar.', desc: 'Barroca, cal y albero, columnas de mármol y la Giralda al fondo.' }),
  P('valencia', 'Plaza de Toros de Valencia', 'Valencia', 'España', 10500, 1, 86, 72, { r: 26, rows: 14, gradas: 2, bays: 48, wall: '#b5663f', wk: 1, trim: '#e8d8b8', roof: '#8d4a30', albero: '#d7a565', feats: ['banderas', 'palmeras'], ambiente: 'Pólvora fallera y ganas de triunfo.', desc: 'Coliseo neoclásico de ladrillo con galerías superpuestas de arcos.' }),
  P('pamplona', 'Monumental de Pamplona', 'Pamplona', 'España', 19720, 1, 88, 70, { r: 25, rows: 22, gradas: 1, bays: 40, arco: 'recto', wall: '#d9d2c2', trim: '#b8b0a0', roof: '#8b8a88', barrera: '#9d1f1f', albero: '#cfae7b', seat: '#b7b2a8', feats: ['penas', 'banderas'], publico: 'pamplona', ambiente: 'Peñas, charangas y una marea blanca y roja.', desc: 'Gran graderío continuo de hormigón, blanco y rojo en los tendidos.' }),
  P('bilbao', 'Vista Alegre', 'Bilbao', 'España', 14781, 1, 90, 85, { r: 25, rows: 19, gradas: 1, bays: 36, arco: 'recto', wall: '#cfd3d6', trim: '#4a5a70', roof: '#59616b', barrera: '#22344f', franja: '#d8dde2', puerta: '#22344f', albero: '#5d5a57', seat: '#2f5f9e', feats: ['monte', 'banderas'], hora: 'nublado', ambiente: 'Seria, toro grande y público respetuoso.', desc: 'Inconfundible ruedo de arena oscura y asientos azules.' }),
  P('zaragoza', 'La Misericordia', 'Zaragoza', 'España', 10000, 1, 82, 72, { r: 25, rows: 13, gradas: 2, bays: 48, wall: '#b98a5c', wk: 1, trim: '#e8dcc2', roof: '#9a5334', albero: '#cba06a', feats: ['cubierta'], hora: 'cubierta', ambiente: 'Fin de temporada bajo la cubierta, con jota incluida.', desc: 'Coso dieciochesco con cubierta textil translúcida.' }),
  P('malaga', 'La Malagueta', 'Málaga', 'España', 9032, 1, 80, 64, { r: 26, rows: 14, gradas: 1, bays: 32, wall: '#e3c9a0', trim: '#a5452f', roof: '#a4512f', albero: '#dba65c', feats: ['mar', 'palmeras', 'monte'], hora: 'ocaso', ambiente: 'Brisa de mar y tardes largas de agosto.', desc: 'Hexadecágono neomudéjar entre el mar y Gibralfaro.', lados: 16 }),
  P('cordoba', 'Los Califas', 'Córdoba', 'España', 16900, 1, 78, 66, { r: 26, rows: 23, gradas: 1, bays: 60, arco: 'medio', wall: '#efe9dc', trim: '#c6a673', roof: '#bdb6a6', albero: '#dfa550', seat: '#cfc8b8', feats: ['banderas'], ambiente: 'Tierra de califas: se respeta la quietud.', desc: 'Moderna y amplia, con arcadas blancas corridas.' }),
  P('alicante', 'Plaza de Toros de Alicante', 'Alicante', 'España', 15000, 2, 72, 56, { r: 25, rows: 16, gradas: 1, bays: 44, wall: '#dcc196', trim: '#f2e8d0', roof: '#b05f38', albero: '#d9aa68', feats: ['palmeras', 'monte'], ambiente: 'Hogueras, luz mediterránea y merienda.', desc: 'Fachada clara y luminosa junto al Benacantil.' }),
  P('murcia', 'La Condomina', 'Murcia', 'España', 17700, 2, 70, 52, { r: 26, rows: 18, gradas: 2, bays: 56, arco: 'herradura', wall: '#c98a5a', wk: 1, trim: '#eadbb9', roof: '#9d5032', albero: '#d69f58', feats: ['palmeras'], ambiente: 'Generosa y festiva, con merienda en el tercero.', desc: 'Ladrillo y arcos neomudéjares de gran aforo.' }),
  P('granada', 'Monumental de Frascuelo', 'Granada', 'España', 14500, 2, 71, 56, { r: 26, rows: 15, gradas: 2, bays: 52, arco: 'herradura', wall: '#b0603f', wk: 1, trim: '#e2cfae', roof: '#8b4a30', albero: '#d4a35f', feats: ['sierra'], hora: 'ocaso', ambiente: 'Atardecer con Sierra Nevada al fondo.', desc: 'Neomudéjar granadino con la sierra nevada detrás.' }),
  P('castellon', 'Plaza de Toros de Castellón', 'Castellón', 'España', 13000, 2, 68, 50, { r: 25, rows: 14, gradas: 1, bays: 48, wall: '#e6d3ae', trim: '#b5643c', roof: '#a95a35', albero: '#d8a865', feats: ['palmeras'], ambiente: 'La Magdalena abre la temporada.', desc: 'Clásica de finales del XIX, sencilla y luminosa.' }),
  P('albacete', 'La Chata', 'Albacete', 'España', 12000, 2, 76, 62, { r: 26, rows: 14, gradas: 2, bays: 56, arco: 'herradura', wall: '#b96e48', wk: 1, trim: '#f0e3c6', roof: '#96502f', albero: '#cda066', feats: ['banderas'], ambiente: 'Feria larga y afición entendida.', desc: 'Neomudéjar manchega de ladrillo y arcos pareados.' }),
  P('salamanca', 'La Glorieta', 'Salamanca', 'España', 10858, 2, 74, 62, { r: 26, rows: 14, gradas: 1, bays: 52, wall: '#d8b06a', wk: 4, trim: '#e8cd94', roof: '#8f4c30', albero: '#cfa368', feats: ['dehesa'], ambiente: 'Tierra de ganaderos: aquí se mira al toro.', desc: 'Piedra dorada rodeada de campo charro.' }),
  P('valladolid', 'Plaza de Toros de Valladolid', 'Valladolid', 'España', 11200, 2, 70, 56, { r: 25, rows: 14, gradas: 1, bays: 48, wall: '#b06a45', wk: 1, trim: '#e6d6b6', roof: '#8d4b30', albero: '#cda36c', feats: [], ambiente: 'Castellana y sobria.', desc: 'Ladrillo castellano y grada cubierta.' }),
  P('donostia', 'Illumbe', 'San Sebastián', 'España', 11000, 1, 76, 66, { r: 25, rows: 20, gradas: 0, bays: 30, arco: 'recto', wall: '#c7cbcf', trim: '#6e7f8d', roof: '#7b858e', barrera: '#7e1d1d', albero: '#bfa277', seat: '#7d2f2f', feats: ['cubierta', 'focos'], hora: 'cubierta', ambiente: 'Semana Grande bajo techo.', desc: 'Recinto cubierto contemporáneo de gran luz.' }),
  P('logrono', 'La Ribera', 'Logroño', 'España', 11000, 2, 73, 60, { r: 25, rows: 18, gradas: 0, bays: 30, arco: 'recto', wall: '#b9634a', wk: 1, trim: '#d8d3c8', roof: '#9a9c9e', albero: '#c7a06a', seat: '#a33a2e', feats: ['cubierta', 'focos'], hora: 'noche', ambiente: 'San Mateo, vendimia y toros serios.', desc: 'Moderna, con cubierta y luz artificial.' }),
  P('huelva', 'La Merced', 'Huelva', 'España', 6400, 2, 66, 46, { r: 25, rows: 10, gradas: 1, bays: 44, wall: '#f4efe4', trim: '#2f6d8c', roof: '#ab5a36', barrera: '#9a2020', albero: '#e0a040', feats: ['palmeras', 'mar'], hora: 'ocaso', ambiente: 'Colombinas: marinera y entregada.', desc: 'Pequeña, encalada y de aire marinero.' }),
  P('acho', 'Plaza de Acho', 'Lima', 'Perú', 13700, 1, 84, 68, { r: 31, rows: 13, gradas: 1, bays: 40, arco: 'recto', wall: '#d9b98a', trim: '#6d4327', roof: '#7a5234', barrera: '#7b1a1a', albero: '#b99a72', seat: '#9c7a55', feats: ['cerro-sancristobal'], hora: 'nublado', ambiente: 'Señor de los Milagros en la plaza más antigua de América.', desc: 'Coso virreinal de adobe y madera con el cerro San Cristóbal.' }),
  P('nimes', 'Anfiteatro de Nimes', 'Nimes', 'Francia', 13000, 1, 85, 62, { r: 26, ex: 1.32, rows: 20, gradas: 0, bays: 60, wall: '#cdbd9c', wk: 4, trim: '#b7a684', roof: '#b7a684', albero: '#d2b27c', seat: '#c4b596', feats: ['romano'], hora: 'manana', ambiente: 'Torear donde lucharon gladiadores.', desc: 'Anfiteatro romano elíptico con dos órdenes de arcos.' }),
  P('arles', 'Arènes d’Arles', 'Arles', 'Francia', 12000, 1, 80, 58, { r: 25, ex: 1.28, rows: 17, gradas: 0, bays: 60, wall: '#d6c6a4', wk: 4, trim: '#bfae8a', roof: '#bfae8a', albero: '#d9b676', seat: '#cbbc9a', feats: ['romano', 'torres-medievales'], hora: 'manana', ambiente: 'Luz de la Provenza sobre piedra romana.', desc: 'Anfiteatro romano con torres medievales.' }),
  P('mexico', 'Plaza México', 'Ciudad de México', 'México', 41262, 1, 92, 74, { r: 21.5, rows: 32, gradas: 0, bays: 40, arco: 'recto', wall: '#b9b3a8', trim: '#8e897e', roof: '#8e897e', barrera: '#a31d1d', albero: '#c08b55', seat: '#a7a297', feats: ['embudo', 'banderas'], hora: 'noche', ambiente: 'El embudo de Insurgentes: el olé más grande del mundo.', desc: 'La mayor del mundo: un embudo de hormigón de gradas infinitas.' }),
];

// medias de atributos: fuerza, bravura, nobleza, movilidad, trapío, musculatura, sentido (peligro)
const G = (id, nombre, encaste, prov, a, peso, pelajes, cuernos, desc) => ({ id, nombre, encaste, prov, a: { fuerza: a[0], bravura: a[1], nobleza: a[2], movilidad: a[3], trapio: a[4], musculatura: a[5], sentido: a[6] }, peso, pelajes, cuernos, desc });
export const GANADERIAS = [
  G('victoriano', 'Victoriano del Río', 'Domecq', 'Madrid', [80, 86, 78, 86, 82, 78, 40], 545, ['negro', 'negro mulato', 'colorado', 'castaño'], ['astifino', 'cornidelantero'], 'Bravura con motor y repetición.'),
  G('cuvillo', 'Núñez del Cuvillo', 'Domecq', 'Cádiz', [72, 80, 90, 80, 74, 68, 24], 520, ['negro', 'colorado', 'jabonero', 'melocotón', 'castaño'], ['astifino', 'gacho'], 'Nobleza y calidad para el toreo artista.'),
  G('garcigrande', 'Garcigrande', 'Domecq', 'Salamanca', [76, 86, 88, 84, 77, 74, 26], 530, ['negro', 'negro mulato', 'castaño'], ['cornidelantero', 'astifino'], 'Clase y durada en la muleta.'),
  G('jandilla', 'Jandilla', 'Domecq', 'Badajoz', [78, 85, 82, 86, 78, 74, 34], 530, ['negro', 'colorado', 'castaño', 'chorreado'], ['astifino'], 'Alegres, prontos y con transmisión.'),
  G('miura', 'Miura', 'Cabrera–Gallardo', 'Sevilla', [88, 74, 42, 74, 97, 72, 88], 610, ['negro', 'cárdeno', 'colorado', 'berrendo en negro', 'castaño'], ['abierto', 'veleto'], 'Leyenda: altos, agalgados y con mucho sentido.'),
  G('victorino', 'Victorino Martín', 'Albaserrada', 'Cáceres', [84, 90, 60, 76, 90, 70, 72], 540, ['cárdeno', 'cárdeno oscuro', 'negro'], ['veleto', 'astifino'], 'Cárdenos encastados: humillan… o te buscan.'),
  G('laquinta', 'La Quinta', 'Santa Coloma–Buendía', 'Sevilla', [70, 86, 86, 76, 76, 66, 42], 505, ['cárdeno', 'cárdeno oscuro', 'negro'], ['astifino', 'cornidelantero'], 'Finos, humilladores y exigentes de temple.'),
  G('fuenteymbro', 'Fuente Ymbro', 'Domecq', 'Cádiz', [86, 88, 72, 88, 84, 82, 48], 550, ['negro', 'colorado', 'castaño', 'melocotón'], ['astifino', 'veleto'], 'Poder, casta y embestidas exigentes.'),
  G('alcurrucen', 'Alcurrucén', 'Núñez', 'Toledo', [78, 82, 78, 80, 82, 78, 44], 555, ['colorado', 'negro', 'burraco', 'berrendo en colorado', 'castaño'], ['gacho', 'cornidelantero'], 'Fríos de salida, van a más.'),
  G('jpdomecq', 'Juan Pedro Domecq', 'Domecq', 'Sevilla', [68, 78, 94, 78, 74, 72, 18], 525, ['negro', 'colorado', 'jabonero', 'ensabanado', 'negro bragado'], ['gacho', 'astifino'], 'Dulzura y nobleza; hay que cuidarlos.'),
  G('sdomecq', 'Santiago Domecq', 'Domecq', 'Cádiz', [80, 90, 82, 86, 80, 74, 36], 530, ['negro', 'negro bragado', 'colorado'], ['astifino'], 'Bravura completa: galope y humillación.'),
  G('elpilar', 'El Pilar', 'Aldeanueva', 'Salamanca', [74, 76, 82, 76, 88, 80, 38], 580, ['colorado', 'castaño', 'negro'], ['abierto', 'cornidelantero'], 'Grandes, altos y nobles.'),
];
export const NOMBRES_TORO = 'Relicario,Centinela,Farolero,Aguador,Bailaor,Cantapájaros,Duende,Escribiente,Faraón,Gavilán,Histórico,Impresionante,Jabalino,Lagartijo,Madroño,Navajito,Orgulloso,Perdigón,Quejoso,Ruiseñor,Soleares,Tamborilero,Ventolera,Zapatero,Almirante,Botijero,Caminante,Dormidero,Embajador,Fandanguero,Guitarrero,Herrero,Ilustre,Jilguero,Lunero,Mesonero,Naranjito,Olivero,Pocosprisas,Rondeño,Sacristán,Tabernero,Vinatero,Yegüero,Cobradiezmos II,Labrador,Mirlo,Pregonero,Tomillero,Veleta'.split(',');
export const FERIAS = [
  { id: 'fallas', nombre: 'Fallas de Valencia', plaza: 'valencia', mes: 3, tardes: 3, prest: 86, ganaderias: ['jpdomecq', 'jandilla', 'victoriano'] },
  { id: 'abril', nombre: 'Feria de Abril de Sevilla', plaza: 'sevilla', mes: 4, tardes: 4, prest: 99, ganaderias: ['cuvillo', 'jandilla', 'victorino', 'miura'] },
  { id: 'sanisidro', nombre: 'San Isidro de Madrid', plaza: 'ventas', mes: 5, tardes: 5, prest: 100, ganaderias: ['alcurrucen', 'fuenteymbro', 'victoriano', 'laquinta', 'victorino'] },
  { id: 'sanfermin', nombre: 'San Fermín de Pamplona', plaza: 'pamplona', mes: 7, tardes: 4, prest: 88, ganaderias: ['fuenteymbro', 'jandilla', 'cuvillo', 'miura'] },
  { id: 'astenagusia', nombre: 'Aste Nagusia de Bilbao', plaza: 'bilbao', mes: 8, tardes: 3, prest: 90, ganaderias: ['garcigrande', 'alcurrucen', 'victorino'] },
  { id: 'malaga', nombre: 'Feria de Málaga', plaza: 'malaga', mes: 8, tardes: 3, prest: 80, ganaderias: ['jpdomecq', 'sdomecq', 'cuvillo'] },
  { id: 'albacete', nombre: 'Feria de Albacete', plaza: 'albacete', mes: 9, tardes: 3, prest: 76, ganaderias: ['elpilar', 'garcigrande', 'laquinta'] },
  { id: 'murcia', nombre: 'Feria de Murcia', plaza: 'murcia', mes: 9, tardes: 3, prest: 70, ganaderias: ['jpdomecq', 'cuvillo', 'victoriano'] },
  { id: 'otono', nombre: 'Feria de Otoño de Madrid', plaza: 'ventas', mes: 10, tardes: 3, prest: 98, ganaderias: ['victoriano', 'fuenteymbro', 'sdomecq'] },
];

// mec: temple = mantener y modular · toque = pulsar en el momento · subir = mantener y rematar hacia arriba · cambio = encadenar otra mano · soltar = mantener y soltar en la marca · adorno = ante toro parado
export const SUERTES = {
  recibo: { n: 'Lance de recibo', t: 'capote', mec: 'temple', dif: 0.35, val: 0.8, radio: 1.25, pistas: 'Genuflexo para fijar al toro de salida.' },
  veronica: { n: 'Verónica', t: 'capote', mec: 'temple', dif: 0.45, val: 1.0, radio: 1.15, pistas: 'Mantén y modula para llevarlo embebido.' },
  chicuelina: { n: 'Chicuelina', t: 'capote', mec: 'toque', dif: 0.6, val: 1.05, radio: 1.05, pistas: 'Un toque justo cuando llega: gira con el capote.' },
  gaonera: { n: 'Gaonera', t: 'capote', mec: 'toque', dif: 0.72, val: 1.2, radio: 0.98, pistas: 'Capote a la espalda. Toque preciso y quieto.' },
  media: { n: 'Media verónica', t: 'capote', mec: 'soltar', dif: 0.5, val: 1.15, radio: 1.1, remate: true, pistas: 'Remate: mantén y suelta en la marca dorada.' },
  revolera: { n: 'Revolera', t: 'capote', mec: 'toque', dif: 0.5, val: 1.0, radio: 1.2, remate: true, pistas: 'Remate de capote al vuelo.' },
  derechazo: { n: 'Derechazo', t: 'muleta', mec: 'temple', dif: 0.45, val: 1.0, radio: 1.15, mano: -1, pistas: 'Mano derecha, con la espada de ayuda.' },
  natural: { n: 'Natural', t: 'muleta', mec: 'temple', dif: 0.58, val: 1.18, radio: 1.1, mano: 1, pistas: 'Mano izquierda: el toreo fundamental.' },
  pecho: { n: 'Pase de pecho', t: 'muleta', mec: 'subir', dif: 0.5, val: 1.1, radio: 1.1, remate: true, pistas: 'Mantén y, a media suerte, empuja hacia arriba.' },
  cambio: { n: 'Cambio de mano', t: 'muleta', mec: 'cambio', dif: 0.68, val: 1.25, radio: 1.12, pistas: 'Durante un derechazo o natural, pulsa en el centro.' },
  molinete: { n: 'Molinete', t: 'muleta', mec: 'toque', dif: 0.55, val: 0.95, radio: 1.08, pistas: 'Giro en sentido contrario al viaje.' },
  manoletina: { n: 'Manoletina', t: 'muleta', mec: 'toque', dif: 0.7, val: 1.08, radio: 0.96, pistas: 'Muleta a la espalda, ceñidísima.' },
  trincherazo: { n: 'Trincherazo', t: 'muleta', mec: 'soltar', dif: 0.5, val: 1.12, radio: 1.1, mano: -1, remate: true, pistas: 'Remate por bajo: mantén y suelta en la marca.' },
  desplante: { n: 'Desplante', t: 'muleta', mec: 'adorno', dif: 0.6, val: 0.9, radio: 1, pistas: 'Solo con el toro parado y sometido, muy cerca.' },
};
export const MEC = { temple: 'Mantener y templar', toque: 'Toque preciso', subir: 'Mantener + ↑', cambio: 'Encadenar', soltar: 'Mantener y soltar', adorno: 'Adorno' };
export const TECLAS = { arriba: 'KeyW', abajo: 'KeyS', izquierda: 'KeyA', derecha: 'KeyD', correr: 'ShiftLeft', citar: 'Space', recibo: 'KeyH', veronica: 'KeyJ', chicuelina: 'KeyK', gaonera: 'KeyL', media: 'KeyU', revolera: 'KeyI', derechazo: 'KeyJ', natural: 'KeyK', pecho: 'KeyL', cambio: 'KeyU', molinete: 'KeyI', manoletina: 'KeyO', trincherazo: 'KeyH', desplante: 'KeyP', tercio: 'KeyT', camara: 'KeyC', repeticion: 'KeyR', pausa: 'Escape' };

const R = (id, nombre, desc, x) => ({ id, nombre, desc, ...x });
export const RETOS = [
  R('r1', 'Seis verónicas y media', 'Da 6 verónicas y remata con la media en Sevilla.', { plaza: 'sevilla', gan: 'cuvillo', fase: 'capote', meta: { veronica: 6, media: 1 }, tiempo: 110 }),
  R('r2', 'Mano izquierda', 'Consigue 10 naturales con nota media de 6 o más.', { plaza: 'salamanca', gan: 'garcigrande', fase: 'muleta', meta: { natural: 10 }, notaMin: 6, tiempo: 170 }),
  R('r3', 'Arena negra', 'Liga una serie de 6 muletazos rematada en Bilbao.', { plaza: 'bilbao', gan: 'alcurrucen', fase: 'muleta', serie: 6, tiempo: 150 }),
  R('r4', 'Quite por chicuelinas', 'Cuatro chicuelinas y una revolera sin enganchones.', { plaza: 'malaga', gan: 'jandilla', fase: 'capote', meta: { chicuelina: 4, revolera: 1 }, limpio: true, tiempo: 100 }),
  R('r5', 'El legado de Miura', 'Aguanta 100 segundos de lidia a un Miura sin una sola cogida y con 8 pases.', { plaza: 'pamplona', gan: 'miura', fase: 'muleta', pases: 8, sinCogida: true, tiempo: 130 }),
  R('r6', 'Repertorio completo', 'Ejecuta 7 suertes distintas de muleta en una faena.', { plaza: 'mexico', gan: 'jpdomecq', fase: 'muleta', distintas: 7, tiempo: 190 }),
  R('r7', 'El silencio de Las Ventas', 'Alcanza 85 de emoción en Madrid.', { plaza: 'ventas', gan: 'victoriano', fase: 'muleta', emocion: 85, tiempo: 190 }),
  R('r8', 'Manoletinas de infarto', 'Cinco manoletinas a menos de medio metro.', { plaza: 'nimes', gan: 'sdomecq', fase: 'muleta', meta: { manoletina: 5 }, ajuste: 0.5, tiempo: 140 }),
];
export const ETAPAS = [
  { n: 'Novillero sin picadores', prest: 0, peso: -110, cache: 300, tipo: 'Novillada sin picadores' },
  { n: 'Novillero con picadores', prest: 12, peso: -60, cache: 2500, tipo: 'Novillada con picadores' },
  { n: 'Alternativa', prest: 30, peso: 0, cache: 9000, tipo: 'Corrida de alternativa' },
  { n: 'Matador de toros', prest: 32, peso: 0, cache: 18000, tipo: 'Corrida de toros' },
  { n: 'Figura del toreo', prest: 72, peso: 10, cache: 90000, tipo: 'Corrida de toros' },
];
export const by = (list, id) => list.find((x) => x.id === id);
const num = (n) => Math.round(n);
export function crearToro(gan, r, { novillo = 0, dif = 1 } = {}) {
  const g = typeof gan === 'string' ? by(GANADERIAS, gan) : gan, v = (k, s = 11) => Math.max(12, Math.min(99, num(g.a[k] + (r() + r() + r() - 1.5) * s * 1.6)));
  const t = { nombre: NOMBRES_TORO[(r() * NOMBRES_TORO.length) | 0], numero: 1 + ((r() * 98) | 0), ganaderia: g.id, edad: novillo ? 3 : r() < 0.65 ? 4 : 5, peso: num(g.peso + (r() - 0.5) * 70 + novillo), pelaje: g.pelajes[(r() * g.pelajes.length) | 0], encornadura: g.cuernos[(r() * g.cuernos.length) | 0], trapio: v('trapio', 8), musculatura: v('musculatura', 9), fuerza: v('fuerza'), bravura: v('bravura'), nobleza: v('nobleza'), movilidad: v('movilidad'), sentido: num(v('sentido') * (novillo ? 0.75 : 1) * dif) };
  t.embestida = t.nobleza > 80 ? (t.bravura > 82 ? 'Humillada y larga' : 'Suave y al paso') : t.sentido > 65 ? 'Corta y buscando' : t.movilidad > 84 ? 'Galopada y repetidora' : 'Brusca, con la cara alta';
  t.comportamiento = t.sentido > 65 ? 'Con sentido: aprende rápido' : t.bravura > 84 ? 'Bravo: se crece' : t.nobleza > 84 ? 'Noble y franco' : t.fuerza < 66 ? 'Justo de fuerzas' : 'Manejable';
  return t;
}
