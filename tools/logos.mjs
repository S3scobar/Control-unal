// Los SVG de la marca: el logo de Ingeniería de Control en los colores de la web, escrito con Traza. Uso: node tools/logos.mjs y luego npm run marca
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const ruta = (r) => fileURLToPath(new URL(r, new URL('..', import.meta.url)));
const NOCHE = '#0c1424';
const SOBRE_CLARO = { anillo: '#0c1424', curva: '#e8730c' };
const SOBRE_OSCURO = { anillo: '#ffffff', curva: '#ff9a1f' };

// La marca: la C de píxeles con la curva de puntos, trazada del logo de Ingeniería de Control
const TRAZOS = JSON.parse(readFileSync(ruta('tools/logo-trazos.json'), 'utf8'));
const DIBUJO = `<circle cx="512" cy="512" r="512" fill="${TRAZOS.fondo}"/>` + TRAZOS.capas.map((c) => c.d ? `<path fill="${c.color}" d="${c.d}"/>` : `<g fill="${c.color}">${c.circulos.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`).join('');

const b = readFileSync(ruta('src/fonts/traza.otf'));
const FUERTE = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), MEDIA = FUERTE; // Traza tiene un solo grosor
// Texto convertido a trazos: el SVG no depende de ninguna letra instalada. aire: separación entre letras
const letras = (F, texto, x, y, cuerpo, color, aire = 0) => {
  let avance = x;
  const d = [...texto].map((l) => {
    const trazo = F.getPath(l, avance, y, cuerpo).toPathData(1);
    avance += F.getAdvanceWidth(l, cuerpo) + aire;
    return trazo;
  }).join('');
  return `<path fill="${color}" d="${d}"/>`;
};
const ancho = (F, texto, cuerpo, aire = 0) => F.getAdvanceWidth(texto, cuerpo) + aire * (texto.length - 1);
const svg = (caja, w, h, dentro) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caja}" width="${w}" height="${h}">${dentro}</svg>\n`;
const poner = (x, y, lado) => `<g transform="translate(${x} ${y}) scale(${(lado / 1024).toFixed(5)})">${DIBUJO}</g>`;

const NOMBRE = 'Control', ARRIBA = 'INGENIERÍA DE';
const horizontal = (arriba, abajo) => {
  const w = Math.ceil(216 + Math.max(ancho(FUERTE, NOMBRE, 100), ancho(MEDIA, ARRIBA, 36, 9)) + 6);
  return svg(`0 0 ${w} 196`, w * 3, 588,
    poner(0, 2, 194) + letras(MEDIA, ARRIBA, 219, 66, 36, arriba, 9) + letras(FUERTE, NOMBRE, 216, 168, 100, abajo));
};
const centrado = (F, texto, y, cuerpo, color, aire = 0) => letras(F, texto, 512 - ancho(F, texto, cuerpo, aire) / 2, y, cuerpo, color, aire);
const apilado = svg('0 0 1024 1024', 1024, 1024,
  `<rect width="1024" height="1024" fill="#fff"/>${poner(302, 130, 420)}`
  + centrado(MEDIA, ARRIBA, 690, 56, '#a34a00', 16) + centrado(FUERTE, NOMBRE, 815, 108, NOCHE));
const simbolo = svg('0 0 1024 1024', 500, 500, DIBUJO);
const icono = svg('0 0 1024 1024', 1024, 1024, `<rect width="1024" height="1024" fill="#fff"/>${poner(92, 92, 840)}`);

const escribir = (r, t) => writeFileSync(ruta(r), t);
escribir('public/img/marca/simbolo.svg', simbolo);
escribir('public/favicon.svg', svg('0 0 1024 1024', 64, 64, DIBUJO));
escribir('public/img/marca/horizontal.svg', horizontal('#a34a00', NOCHE));
escribir('public/img/marca/negativo.svg', horizontal('#bcd3f2', '#fff'));
escribir('public/img/marca/principal-sello.svg', apilado);
escribir('public/img/marca/icono-app.svg', icono);
console.log('marca lista');
