// CARPETA: la misma web compilada para https://usuario.github.io/control/ no pierde ni una ruta
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { RAIZ, navegador } from './apoyo.mjs';

const BASE = '/control', ORIGEN = 'https://usuario.github.io';
const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
let carpeta, servidor, chrome, url;
const archivoDe = (ruta) => {
  if (ruta !== BASE && !ruta.startsWith(`${BASE}/`)) return undefined;
  const resto = ruta.slice(BASE.length) || '/';
  return [resto === '/' ? '/index.html' : resto, `${resto}.html`].map((r) => join(carpeta, r)).find((r) => existsSync(r) && statSync(r).isFile());
};
before(async () => {
  carpeta = mkdtempSync(join(tmpdir(), 'control-carpeta-'));
  execFileSync(process.execPath, [join(RAIZ, 'node_modules/astro/bin/astro.mjs'), 'build', '--outDir', carpeta], { cwd: RAIZ, env: { ...process.env, SITIO: ORIGEN + BASE }, stdio: 'pipe' });
  servidor = createServer((pide, responde) => {
    const archivo = archivoDe(decodeURIComponent(new URL(pide.url, 'http://x').pathname));
    responde.writeHead(archivo ? 200 : 404, { 'content-type': TIPOS[extname(archivo ?? '')] ?? 'text/plain' });
    responde.end(archivo ? readFileSync(archivo) : 'no existe');
  });
  await new Promise((listo) => { servidor.listen(0, '127.0.0.1', listo); });
  url = `http://127.0.0.1:${servidor.address().port}${BASE}`;
  chrome = await navegador();
});
after(async () => { await chrome?.close(); servidor?.close(); rmSync(carpeta, { recursive: true, force: true }); });

test('cada enlace, foto y archivo existe dentro de la carpeta', () => {
  for (const pagina of readdirSync(carpeta).filter((r) => r.endsWith('.html'))) {
    const html = readFileSync(join(carpeta, pagina), 'utf8');
    for (const [, ruta] of html.matchAll(/(?:href|src|srcset)="(\/[^"#?]*)/g)) assert.ok(archivoDe(ruta), `${pagina}: ${ruta}`);
    for (const [ruta] of html.matchAll(new RegExp(`${ORIGEN}[^"]*`, 'g'))) assert.ok(ruta.startsWith(`${ORIGEN}${BASE}/`) && !ruta.includes(`${BASE}${BASE}`), `${pagina}: ${ruta}`);
  }
  const app = JSON.parse(readFileSync(join(carpeta, 'manifest.webmanifest'), 'utf8'));
  for (const ruta of [app.start_url, app.scope, ...app.icons.map((i) => i.src), ...app.shortcuts.map((s) => s.url)]) assert.ok(archivoDe(ruta), ruta);
});

test('las páginas cargan sin pedir nada que falte y la app se guarda sin internet', async () => {
  const contexto = await chrome.newContext(), p = await contexto.newPage(), malas = [];
  p.on('response', (r) => { if (r.status() >= 400) malas.push(`${r.status()} ${r.url()}`); });
  p.on('pageerror', (e) => malas.push(e.message));
  for (const ruta of ['/', '/malla', '/convenios', '/info', '/avance', '/herramientas', '/intercampus']) await p.goto(url + ruta, { waitUntil: 'networkidle' });
  assert.equal(await p.evaluate(async () => new URL((await navigator.serviceWorker.ready).scope).pathname), `${BASE}/`);
  await p.goto(`${url}/`, { waitUntil: 'networkidle' });
  await p.click('#ayuda-abrir');
  await p.fill('#ayuda-pregunta', 'rutas');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#ayuda .globo__enlaces a[href^="/"]');
  const enlaces = await p.locator('#ayuda .globo__enlaces a[href^="/"]').evaluateAll((todos) => todos.map((a) => a.pathname));
  assert.ok(enlaces.length > 0);
  for (const ruta of enlaces) assert.ok(archivoDe(ruta), ruta);
  assert.deepEqual(malas, []);
  await contexto.close();
});
