/* PR RECAP 2026 · Álbum de figuritas
   Todo el contenido del álbum vive acá: páginas, figuritas, geolocalizadores y pop-ups.
   Las coordenadas (x, y, w, h) están en píxeles del frame de Figma (1440 × 1024).
   Cada página diseñada usa dos imágenes exportadas de Figma:
     A = la página completa con las figuritas pegadas
     B = la misma página sin las figuritas (los huecos)
*/
window.ALBUM = {
  tracks: [
    { id: 't1', n: '01', name: 'Track Corporativo', short: 'Corporativo', first: 'ariel' },
    { id: 't2', n: '02', name: 'Track Commerce', short: 'Commerce', first: 'commerce' },
    { id: 't3', n: '03', name: 'Track Mercado Pago', short: 'Mercado Pago', first: 'mp' },
    { id: 't4', n: '04', name: 'Track Unbranded', short: 'Unbranded', first: 'unbranded' },
    { id: 't5', n: '05', name: 'Reconocimientos', short: 'Reconocimientos', first: 'reco' }
  ],

  pages: [
    { id: 'indice', title: 'Índice', kind: 'indice', img: 'assets/pages-v3/indice.webp' },

    /* ---------------- TRACK CORPORATIVO ---------------- */
    {
      id: 'ariel', title: 'Ariel Szarfsztejn', track: 't1', kind: 'figma',
      A: 'assets/pages-v3/ariel_A.webp', B: 'assets/pages-v3/ariel_B.webp',
      stickers: [
        { id: 'ariel-linkedin', n: '01', name: 'Ariel en LinkedIn', rect: [1061, 141, 212, 254],
          pop: { tag: 'Primer año como CEO', big: '101.588', bigLabel: 'seguidores en LinkedIn: duplicó su comunidad',
            items: ['Cerca de <b>4 millones</b> de impresiones', '<b>82.930</b> interacciones', 'Menciones en <b>245 medios</b> argentinos', 'La prensa representó el <b>65%</b> de sus menciones', '<b>92%</b> de sentiment positivo'] } },
        { id: 'ariel-posteo', n: '01', name: 'Vocería Argentina Week', rect: [765, 588, 233, 312],
          pop: { tag: 'Vocería', big: '174.921', bigLabel: 'visualizaciones de su vocería',
            items: ['<b>4.366</b> interacciones', 'El anuncio de inversión de <b>US$3.400 millones</b> durante Argentina Week generó <b>136 menciones</b>'] } }
      ]
    },
    {
      id: 'envios', title: 'Envíos aéreos', track: 't1', kind: 'figma',
      A: 'assets/pages-v3/envios_A.webp', B: 'assets/pages-v3/envios_B.webp',
      stickers: [
        { id: 'envios-patagonia', n: '07', name: 'Envíos aéreos a la Patagonia', rect: [818, 144, 199, 265],
          pop: { tag: 'Envíos a la Patagonia', big: '48 hs', bigLabel: 'entregas de hasta 48 horas',
            items: ['Durante Hot Sale, esa capacidad permitió acercar las compras a más hogares del país', 'Entre Don Torcuato y los envíos aéreos a la Patagonia: <b>127 repercusiones</b>, 24 Tier 1 y <b>100%</b> de sentiment positivo'] } },
        { id: 'envios-hotsale', n: '08', name: 'Hot Sale', rect: [1075, 411, 199, 266],
          pop: { tag: 'Hot Sale', big: '+3M', bigLabel: 'de ventas en los primeros dos días (El Economista)',
            items: ['En el segundo trimestre, Mercado Libre lideró el Share of Voice con <b>72,5%</b>', 'La cobertura general de Hot Sale bajó un 14% frente a 2025'] } }
      ],
      pins: [
        { id: 'pin-ezeiza', city: 'Ezeiza', x: 532, y: 405, label: 'right',
          pop: { tag: 'Geolocalizador', title: 'Ezeiza', items: ['Punto de partida de la red de envíos aéreos', 'Entregas de hasta <b>48 horas</b> en la Patagonia', 'Los envíos aéreos aparecieron en <b>17 títulos</b>'] } },
        { id: 'pin-neuquen', city: 'Neuquén', x: 362, y: 475,
          pop: { tag: 'Geolocalizador', title: 'Neuquén', items: ['Parte de la red de envíos aéreos a la Patagonia', 'Entregas de hasta <b>48 horas</b>'] } },
        { id: 'pin-bariloche', city: 'Bariloche', x: 347, y: 548,
          pop: { tag: 'Geolocalizador', title: 'Bariloche', items: ['Parte de la red de envíos aéreos a la Patagonia', 'Entregas de hasta <b>48 horas</b>'] } },
        { id: 'pin-trelew', city: 'Trelew', x: 413, y: 590,
          pop: { tag: 'Geolocalizador', title: 'Trelew', items: ['Parte de la red de envíos aéreos a la Patagonia', 'Entregas de hasta <b>48 horas</b>'] } },
        { id: 'pin-ushuaia', city: 'Ushuaia', x: 388, y: 840,
          pop: { tag: 'Geolocalizador', title: 'Ushuaia', items: ['El destino más austral de la red de envíos aéreos', 'Entre Don Torcuato y los envíos aéreos a la Patagonia: <b>127 repercusiones</b>, 24 Tier 1 y <b>100%</b> positivo'] } }
      ]
    },
    {
      id: 'expansion', title: 'Expansión logística', track: 't1', kind: 'figma',
      A: 'assets/pages-v3/expansion_A.webp', B: 'assets/pages-v3/expansion_B.webp',
      hint: 'Hacé click en las provincias para conocer su info',
      stickers: [
        { id: 'exp-mendoza', n: 'MZA', name: 'Mendoza', rect: [156, 312, 431, 319], slotLabel: 'Mendoza',
          pop: { tag: 'Mendoza', big: '35', bigLabel: 'notas, todas con sentiment positivo: 12 Tier 1, 10 Tier 2 y 13 Tier 3',
            items: ['Se incorporó a la red de envíos aéreos, que ya operaba en Ushuaia, Bariloche, Neuquén y Trelew', '<b>Cinco frecuencias semanales</b> en vuelos comerciales de Aerolíneas Argentinas', 'Las PyMEs locales pueden enviar al resto del país', 'Centro de Almacenamiento, centro de Luján de Cuyo y oficinas: inversión total de <b>US$9,7 millones</b>', 'Alcance en <b>siete provincias</b>'] } },
        { id: 'exp-cordoba', n: 'CBA', name: 'Córdoba', rect: [909, 274, 404, 313], slotLabel: 'Córdoba',
          pop: { tag: 'Córdoba', big: '37', bigLabel: 'notas Tier 1',
            items: ['Anunciamos el <b>primer Centro de Almacenamiento</b> en el interior del país'] } },
        { id: 'exp-torcuato', n: 'BA', name: 'Don Torcuato', rect: [156, 663, 370, 108], slotLabel: 'Don Torcuato',
          pop: { tag: 'Don Torcuato', big: '27', bigLabel: 'notas, todas con sentiment positivo',
            items: ['Inauguramos el <b>centro de última milla</b>', '11 Tier 1, cuatro Tier 2 y 12 Tier 3'] } },
        { id: 'exp-escobar', n: 'BA', name: 'Escobar', rect: [909, 647, 404, 108], slotLabel: 'Escobar',
          pop: { tag: 'Escobar', big: '22', bigLabel: 'repercusiones, todas con sentiment positivo',
            items: ['La inauguración del <b>mayor centro logístico</b> de Mercado Libre en Argentina'] } }
      ],
      pins: [
        { id: 'prov-mendoza', city: 'Mendoza', x: 694, y: 452, label: 'left', opens: ['exp-mendoza'] },
        { id: 'prov-cordoba', city: 'Córdoba', x: 750, y: 410, label: 'right', opens: ['exp-cordoba'] },
        { id: 'prov-ba', city: 'Buenos Aires', x: 792, y: 478, label: 'right', opens: ['exp-torcuato', 'exp-escobar'] }
      ]
    },
    {
      id: 'efecto', title: 'Efecto MeLi', track: 't1', kind: 'html',
      stickers: [
        { id: 'efecto-monumental', n: '07', name: 'Efecto MeLi', rect: [144, 520, 260, 340], html: 'monumental',
          pop: { tag: 'Efecto MeLi', big: '1%', bigLabel: 'del PBI argentino: el dato más citado (62 menciones y 424.000 visualizaciones)',
            items: ['Marcos Galperin lo amplificó con <b>11 publicaciones</b> y citas: 588.000 visualizaciones', '<b>21 voceros</b> generaron más de 5.700 interacciones en LinkedIn', 'Javier Milei también compartió el contenido del estadio Monumental'] } }
      ]
    },

    /* ---------------- TRACK COMMERCE ---------------- */
    {
      id: 'commerce', title: 'Track Commerce', track: 't2', kind: 'figma',
      A: 'assets/pages-v3/commerce_A.webp', B: 'assets/pages-v3/commerce_B.webp',
      stickers: [
        { id: 'c08', n: '08', name: 'Commerce Tier 1', rect: [144, 682, 160, 214],
          pop: { tag: 'Commerce', big: '+1.100', bigLabel: 'notas Tier 1 positivas hasta septiembre', items: ['Un <b>13,8%</b> más que en 2025'] } },
        { id: 'c09', n: '09', name: 'Afiliados y Creadores', rect: [324, 682, 160, 214],
          pop: { tag: 'Afiliados y Creadores', big: '26', bigLabel: 'repercusiones, seis Tier 1, todas con sentiment positivo', items: ['Juan Lavista fue el vocero de la iniciativa', 'En el segundo trimestre sumó <b>tres notas Tier 1</b> más'] } },
        { id: 'c10', n: '10', name: 'E-commerce oficial del Mundial', rect: [504, 682, 160, 214],
          pop: { tag: 'Mundial', big: '39,5 M', bigLabel: 'visualizaciones en X', items: ['Mercado Libre fue el e-commerce oficial del Mundial en América Latina', '<b>19.252</b> interacciones', 'Las tendencias de consumo del Mundial generaron <b>20 notas Tier 1</b>'] } },
        { id: 'c11', n: '11', name: 'Alianza CONMEBOL', rect: [776, 682, 160, 214],
          pop: { tag: 'CONMEBOL', big: '25', bigLabel: 'notas en ocho países, ocho Tier 1', items: ['Alianza con CONMEBOL hasta <b>2030</b>', '<b>88%</b> de sentiment positivo', 'En redes, 39 publicaciones sumaron 6.300 interacciones; CONMEBOL amplificó 5.700', 'Vocería: Juan Lavista, Domenico Barbato, Iuri Maia y Diego Gamba'] } },
        { id: 'c12', n: '12', name: 'Pilotos MeLi', rect: [956, 682, 160, 214],
          pop: { tag: 'Pilotos', big: '29,6 M', bigLabel: 'visualizaciones de las publicaciones sobre los pilotos', items: ['Franco Colapinto, Checo Pérez y Gabriel Bortoleto', '<b>148.846</b> interacciones', 'La vocería sumó 456.607 visualizaciones y 19.505 interacciones en X'] } },
        { id: 'c13', n: '13', name: 'Road Show Colapinto', rect: [1136, 682, 160, 214],
          pop: { tag: 'Hito del año', big: '215', bigLabel: 'notas Tier 1 y 278 repercusiones, todas positivas', items: ['El hito de <b>mayor impacto mediático</b> del año', 'Encuentro con la prensa: 88 repercusiones, 83 Tier 1', '<b>10 canales de TV</b> y dos radios nacionales en vivo', 'Mercado Pago alcanzó 8,8 M de visualizaciones en X; la vocería generó 16.999 interacciones'] } }
      ]
    },

    /* ---------------- TRACK MERCADO PAGO ---------------- */
    {
      id: 'mp', title: 'Track Mercado Pago', track: 't3', kind: 'figma',
      A: 'assets/pages-v3/mp_A.webp', B: 'assets/pages-v3/mp_B.webp',
      stickers: [
        { id: 'mp14', n: '14', name: 'Licencia bancaria', rect: [144, 254, 201, 269],
          pop: { tag: 'Licencia bancaria', big: '90', bigLabel: 'notas Tier 1 en menos de 24 horas', items: ['<b>98%</b> de sentiment positivo', 'Más del 75% de las notas reprodujo el comunicado', '10 notas positivas fuera de Argentina', '<b>1,7 M</b> de visualizaciones en X', 'Tendencia nacional: el posteo de @elduckpost llegó a <b>770.000</b> personas'] } },
        { id: 'mp15', n: '15', name: 'Asistente IA · Mago', rect: [1145, 343, 160, 214],
          pop: { tag: 'Asistente IA', big: '19 M', bigLabel: 'conversaciones de Mago solo en septiembre', items: ['<b>34 repercusiones</b>, 11 en medios Tier 1, todas positivas', 'Alcanzó a <b>2,4 millones</b> de personas', '3.000 interacciones'] } },
        { id: 'mp16', n: '16', name: 'Fixture Mercado Pago', rect: [1145, 682, 160, 214],
          pop: { tag: 'Fixture', big: '41', bigLabel: 'notas, todas con sentiment positivo', items: ['<b>25 Tier 1</b>, ocho Tier 2 y ocho Tier 3'] } },
        { id: 'mp17', n: '17', name: 'Crisis de la mora', rect: [865, 413, 160, 214],
          pop: { tag: 'Crisis de la mora', big: '−99%', bigLabel: 'de alcance desde el pico de agosto', items: ['Las menciones bajaron un <b>91%</b>', 'En medios, las menciones a Mercado Pago en notas sobre morosidad se redujeron un <b>92%</b>', 'De 6.264 notas sobre morosidad, solo el <b>13%</b> mencionó a Mercado Pago'] } }
      ]
    },

    /* ---------------- TRACK UNBRANDED ---------------- */
    {
      id: 'unbranded', title: 'Track Unbranded', track: 't4', kind: 'figma',
      A: 'assets/pages-v3/unbranded_A.webp', B: 'assets/pages-v3/unbranded_B.webp',
      stickers: [
        { id: 'u18', n: '18', name: 'Aprender de Plata', rect: [776, 682, 160, 214],
          pop: { tag: 'Aprender de Plata', big: '4,4 M', bigLabel: 'visualizaciones desde agosto', items: ['Junto a Inteligencia Colectiva sumaron <b>6,7 millones</b>'] } },
        { id: 'u19', n: '19', name: 'Inteligencia Colectiva', rect: [956, 682, 160, 214],
          pop: { tag: 'Inteligencia Colectiva', big: '2,3 M', bigLabel: 'visualizaciones desde agosto', items: ['Acompañó la conversación sobre crédito con <b>podcasts y explainers</b>'] } },
        { id: 'u20', n: '20', name: 'Lía', rect: [1136, 682, 160, 214],
          pop: { tag: 'Lía', big: '860.000', bigLabel: 'visualizaciones de “¿Vos hablás con tu plata?”', items: ['Sus reels se convirtieron en los <b>contenidos más vistos</b>'] } }
      ]
    },

    /* ---------------- RECONOCIMIENTOS ---------------- */
    {
      id: 'reco', title: 'Reconocimientos', track: 't5', kind: 'figma',
      A: 'assets/pages-v3/reco_A.webp', B: 'assets/pages-v3/reco_B.webp',
      stickers: [
        { id: 'r21', n: '21', name: 'TIME100', rect: [776, 682, 160, 214],
          pop: { tag: 'TIME100', big: '2º año', bigLabel: 'consecutivo', items: ['Mercado Libre fue la <b>única empresa latinoamericana</b> en TIME100'] } },
        { id: 'r22', n: '22', name: 'Kantar BrandZ', rect: [956, 682, 160, 214],
          pop: { tag: 'Kantar BrandZ', big: '5º año', bigLabel: 'en el top 100 de marcas más valiosas', items: ['Ingresó por quinto año al ranking de Kantar BrandZ'] } },
        { id: 'r23', n: '23', name: 'Merco', rect: [1136, 682, 160, 214],
          pop: { tag: 'Merco', big: 'Merco', bigLabel: 'reputación y talento', items: ['Se destacó en los rankings Merco de <b>reputación y talento</b>'] } }
      ]
    },

    { id: 'cierre', title: 'Cierre', kind: 'cierre' }
  ]
};
