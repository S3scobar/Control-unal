// Los SVG de la marca: el logo de Ingeniería de Control en los colores de la web, escrito con Traza. Uso: node tools/logos.mjs y luego npm run marca
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const ruta = (r) => fileURLToPath(new URL(r, new URL('..', import.meta.url)));
const NOCHE = '#0c1424';
const SOBRE_CLARO = { anillo: '#0c1424', curva: '#e8730c' };
const SOBRE_OSCURO = { anillo: '#ffffff', curva: '#ff9a1f' };

// La marca: un lazo realimentado (el anillo que vuelve sobre sí mismo) con la respuesta al escalón en el centro
const marca = (id, t) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round">`
  + `<path stroke="${t.anillo}" stroke-width="30" d="M262.6 73.4A134 134 0 1 0 300 166"/>`
  + `<path stroke="${t.curva}" stroke-width="24" d="M84 222H112C128 222 132 108 166 108C192 108 192 160 214 160C228 160 232 144 252 144"/></g>`
  + `<path fill="${t.anillo}" d="M300 112 339 176H261Z" transform="rotate(-20 300 144)"/>`
  + `<circle cx="300" cy="166" r="0" id="${id}"/>`;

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
const poner = (x, y, lado, id, t) => `<g transform="translate(${x} ${y}) scale(${(lado / 336).toFixed(5)})">${marca(id, t)}</g>`;

const NOMBRE = 'Control', ARRIBA = 'INGENIERÍA DE';
const horizontal = (tono, arriba, abajo) => {
  const w = Math.ceil(216 + Math.max(ancho(FUERTE, NOMBRE, 100), ancho(MEDIA, ARRIBA, 36, 9)) + 6);
  return svg(`0 0 ${w} 196`, w * 3, 588,
    poner(0, 2, 194, 'h', tono) + letras(MEDIA, ARRIBA, 219, 66, 36, arriba, 9) + letras(FUERTE, NOMBRE, 216, 168, 100, abajo));
};
const centrado = (F, texto, y, cuerpo, color, aire = 0) => letras(F, texto, 512 - ancho(F, texto, cuerpo, aire) / 2, y, cuerpo, color, aire);
const apilado = svg('0 0 1024 1024', 1024, 1024,
  `<rect width="1024" height="1024" fill="#fff"/>${poner(302, 130, 420, 'p', SOBRE_CLARO)}`
  + centrado(MEDIA, ARRIBA, 690, 56, '#a34a00', 16) + centrado(FUERTE, NOMBRE, 815, 108, NOCHE));
const simbolo = svg('0 0 1024 1024', 500, 500, poner(92, 97, 840, 's', SOBRE_CLARO));
const icono = svg('0 0 1024 1024', 1024, 1024, `<rect width="1024" height="1024" fill="#fff"/>${poner(172, 176, 680, 'i', SOBRE_CLARO)}`);

const escribir = (r, t) => writeFileSync(ruta(r), t);
escribir('public/img/marca/simbolo.svg', simbolo);
escribir('public/favicon.svg', svg('0 0 1024 1024', 64, 64, poner(40, 46, 944, 'f', SOBRE_CLARO)));
escribir('public/img/marca/horizontal.svg', horizontal(SOBRE_CLARO, '#a34a00', NOCHE));
escribir('public/img/marca/negativo.svg', horizontal(SOBRE_OSCURO, '#bcd3f2', '#fff'));
escribir('public/img/marca/principal-sello.svg', apilado);
escribir('public/img/marca/icono-app.svg', icono);
console.log('marca lista');
