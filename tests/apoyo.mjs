// Apoyo de las pruebas: leer el proyecto, entender el CSS, servir dist/ y abrir un navegador de verdad
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');
export const json = (r) => JSON.parse(leer(r));
export const hay = (r) => existsSync(join(RAIZ, r));
export const lineas = (t) => t.replace(/\n$/, '').split('\n').length;

/** Rutas de los archivos de una carpeta con esas extensiones. Falla si no hay ninguno: una lista vacía no prueba nada. */
export function archivos(carpeta, extensiones) {
  assert.ok(hay(carpeta), `falta la carpeta ${carpeta}`);
  const lista = readdirSync(join(RAIZ, carpeta), { recursive: true })
    .map((r) => `${carpeta}/${String(r).replaceAll('\\', '/')}`)
    .filter((r) => statSync(join(RAIZ, r)).isFile() && extensiones.includes(extname(r)));
  assert.ok(lista.length, `no hay archivos ${extensiones.join(', ')} en ${carpeta}`);
  return lista;
}

export const PAGINAS = [
  { id: 'inicio', ruta: '/', archivo: 'index', texto: 'Inicio' },
  { id: 'avance', ruta: '/avance', archivo: 'avance', texto: 'Mi avance' },
  { id: 'malla', ruta: '/malla', archivo: 'malla', texto: 'Malla' },
  { id: 'intercampus', ruta: '/intercampus', archivo: 'intercampus', texto: 'Rutas' },
  { id: 'convenios', ruta: '/convenios', archivo: 'convenios', texto: 'Convenios' },
  { id: 'herramientas', ruta: '/herramientas', archivo: 'herramientas', texto: 'Herramientas' },
  { id: 'info', ruta: '/info', archivo: 'info', texto: 'Información' },
];

/* ---------- CSS ---------- */

export const tokens = () => new Map([...leer('src/styles/tokens.css').matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

function cierre(texto, abre) {
  let nivel = 0;
  for (let i = abre; i < texto.length; i += 1) {
    if (texto[i] === '{') nivel += 1;
    if (texto[i] === '}') nivel -= 1;
    if (!nivel) return i;
  }
  throw new Error('CSS con llaves sin cerrar');
}
/** Aplana una hoja en reglas: { contexto: ['@media …', '.selector'], decl: [[propiedad, valor]] } */
export function reglas(css) {
  const salida = [];
  const recorrer = (texto, contexto) => {
    const decl = [];
    let inicio = 0;
    for (let i = 0; i < texto.length; i += 1) {
      if (texto[i] === '{') {
        const fin = cierre(texto, i);
        recorrer(texto.slice(i + 1, fin), [...contexto, texto.slice(inicio, i).trim().replace(/\s+/g, ' ')]);
        i = fin;
        inicio = fin + 1;
      } else if (texto[i] === ';') {
        decl.push(texto.slice(inicio, i));
        inicio = i + 1;
      }
    }
    decl.push(texto.slice(inicio));
    const pares = decl.map((d) => d.trim()).filter((d) => d.includes(':')).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim().replace(/\s+/g, ' ')]);
    if (pares.length && contexto.length) salida.push({ contexto, decl: pares });
  };
  recorrer(css.replace(/\/\*[\s\S]*?\*\//g, ''), []);
  return salida;
}
export const hojas = () => archivos('src/styles', ['.css']).map((ruta) => ({ ruta, css: leer(ruta), reglas: reglas(leer(ruta)) }));

export function luminancia(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contraste(a, b) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

/* ---------- Navegador ---------- */

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml', '.txt': 'text/plain' };
export async function servir() {
  assert.ok(hay('dist/index.html'), 'falta dist/: corre npm run build');
  const servidor = createServer((pide, responde) => {
    const camino = decodeURIComponent(new URL(pide.url, 'http://x').pathname);
    const opciones = [camino === '/' ? '/index.html' : camino, `${camino}.html`].map((c) => join(RAIZ, 'dist', c));
    const archivo = opciones.find((o) => existsSync(o) && statSync(o).isFile());
    responde.writeHead(archivo ? 200 : 404, { 'content-type': TIPOS[extname(archivo ?? '')] ?? 'application/octet-stream' });
    responde.end(archivo ? readFileSync(archivo) : readFileSync(join(RAIZ, 'dist/404.html')));
  });
  await new Promise((listo) => { servidor.listen(0, '127.0.0.1', listo); });
  return { url: `http://127.0.0.1:${servidor.address().port}`, cerrar: () => servidor.close() };
}
export const HUB = 'https://ingenieria-de-minas-y-metalurgia.github.io/Minas/';
// Las pruebas no salen a internet: el intercampus de Minas se sustituye. HUB_LOCAL=<carpeta de Minas> prueba el real.
async function hub(ruta) {
  const camino = ruta.request().url().slice(HUB.length).split('?')[0];
  const local = process.env.HUB_LOCAL && join(process.env.HUB_LOCAL, camino);
  const cuerpo = local && existsSync(local) ? readFileSync(local)
    : camino.endsWith('widget.js') ? "customElements.define('intercampus-unal', class extends HTMLElement {});" : '';
  await ruta.fulfill({ body: cuerpo, contentType: TIPOS[extname(camino)] ?? 'text/plain', headers: { 'access-control-allow-origin': '*' } });
}
export async function navegador() {
  const chrome = await lanzar();
  const nuevo = chrome.newContext.bind(chrome);
  chrome.newContext = async (opciones) => {
    const contexto = await nuevo(opciones);
    await contexto.route(`${HUB}**`, hub);
    return contexto;
  };
  return chrome;
}
async function lanzar() {
  const { chromium } = await import('playwright-core');
  try { return await chromium.launch({ channel: 'chrome' }); } catch { return chromium.launch({ channel: 'msedge' }); }
}

/* ---------- Historia académica de mentira, con el formato que se copia del SIA ---------- */

const fila = (nombre, codigo, creditos, tipologia, periodo, nota, estado) => `${nombre} (${codigo})\t${creditos}\t${tipologia}\t${periodo}\tOrdinaria\t${nota ? `${nota}\t` : ''}${estado}`;
export const HISTORIA = [
  'Portal de Servicios Académicos', 'jperez', 'Historia Académica', '3531 - INGENIERÍA DE CONTROL',
  '4.1 (Acumulado) Pregrado - P.A.P.A.', 'ASIGNATURA\tCRÉDITOS\tTIPOLOGÍA\tPERIODO\tCALIFICACIÓN',
  fila('Cálculo Diferencial', '1000004-M', 4, 'FUND. OBLIGATORIA', '2025-1S', '4.2', 'APROBADA'),
  fila('Geometría Vectorial y Analítica', '1000008-M', 4, 'FUND. OBLIGATORIA', '2025-1S', '3.8', 'APROBADA'),
  fila('Introducción a la Ingeniería de Control', '3009530', 2, 'DISCIPLINAR OBLIGATORIA', '2025-1S', '4.5', 'APROBADA'),
  fila('Cátedra Antioquia', '3000001', 3, 'LIBRE ELECCIÓN', '2025-1S', '4.0', 'APROBADA'),
  fila('Cálculo Integral', '1000005-M', 4, 'FUND. OBLIGATORIA', '2025-2S', '2.4', 'REPROBADA'),
  fila('Álgebra Lineal', '1000003-M', 4, 'FUND. OBLIGATORIA', '2025-2S', '3.5', 'APROBADA'),
  fila('Física Mecánica', '1000019-M', 4, 'FUND. OBLIGATORIA', '2025-2S', '3.9', 'APROBADA'),
  fila('Cálculo Integral', '1000005-M', 4, 'FUND. OBLIGATORIA', '2026-1S', '3.4', 'APROBADA'),
  fila('Análisis de Circuitos Eléctricos I', '3010481', 3, 'DISCIPLINAR OBLIGATORIA', '2026-1S', '4.1', 'APROBADA'),
  fila('Estadística I', '3010651', 3, 'FUND. OBLIGATORIA', '2026-2S', '', 'INSCRITA'),
].join('\n');
