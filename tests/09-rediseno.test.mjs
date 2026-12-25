// REDISEÑO: lo que se quitó en Civil sigue quitado; fotos reales, chat Lazo, malla e información como en Sistemas
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { archivos, hay, hojas, json, leer, navegador, servir } from './apoyo.mjs';

let sitio, chrome;
before(async () => { [sitio, chrome] = await Promise.all([servir(), navegador()]); });
after(async () => { await chrome?.close(); await sitio?.cerrar(); });
const abrir = async (t, ruta, ancho = 1280) => {
  const p = await chrome.newPage({ viewport: { width: ancho, height: 800 } });
  t.after(() => p.close());
  await p.goto(sitio.url + ruta, { waitUntil: 'networkidle' });
  return p;
};

test('sin mascota, bus animado ni librerías de animación', () => {
  const { dependencies = {}, devDependencies = {} } = json('package.json');
  for (const d of ['gsap', 'lenis']) assert.ok(!(d in { ...dependencies, ...devDependencies }), d);
  for (const c of ['Viga', 'Bus', 'Drive', 'Areas']) assert.ok(!hay(`src/components/${c}.astro`), c);
});

test('el chat se llama Lazo y el pie lleva a las redes de quien la hizo', async () => {
  const { SITIO: { autor } } = await import('../src/data/sitio.js');
  for (const r of ['index', 'malla']) {
    const html = leer(`dist/${r}.html`), pie = html.slice(html.indexOf('<footer'));
    assert.match(html, /<h2 id="ayuda-t"[^>]*>Lazo<\/h2>/);
    assert.match(pie, new RegExp(`href="${autor.instagram.url}"[^>]*>${autor.nombre}`));
    for (const url of [autor.github, autor.instagram.url, `mailto:${autor.correo}`]) assert.ok(pie.includes(`href="${url}"`), url);
    assert.ok(!html.includes('drive.google.com/drive'), `${r}: no hay Drive propio de la carrera todavía`);
  }
});

test('la portada no tiene botones y la malla no tiene tarjetas en el encabezado', () => {
  const portada = /<section class="portada"[\s\S]*?<\/section>/.exec(leer('dist/index.html'))[0];
  assert.ok(!/<a |<button/.test(portada));
  assert.ok(!/<header class="cab"[\s\S]*?<\/header>/.exec(leer('dist/malla.html'))[0].includes('<button'));
});

test('las fotos del inicio son archivos reales y todas tienen crédito', async () => {
  const { CREDITOS, FOTOS } = await import('../src/data/fotos.js');
  for (const [nombre, f] of Object.entries(FOTOS)) {
    assert.ok(hay(`public/img/fotos/${nombre}.webp`), nombre);
    assert.ok(CREDITOS[f.credito]?.texto, `${nombre} sin crédito`);
  }
  const inicio = leer('dist/index.html');
  assert.ok(new Set(inicio.match(/\/img\/fotos\/[\w-]+\.webp/g)).size >= 6);
  for (const c of Object.values(CREDITOS)) assert.ok(inicio.includes(c.texto), c.texto);
});

test('los botones son sólidos: sin borde doble', () => {
  for (const h of hojas()) for (const r of h.reglas) {
    if (!r.contexto.some((c) => /\.boton\b/.test(c))) continue;
    for (const [prop, valor] of r.decl) assert.ok(!(/^(border|outline)$/.test(prop) && /double/.test(valor)) && !(prop === 'box-shadow' && /inset/.test(valor)), `${h.ruta} ${valor}`);
  }
});

test('malla: diez semestres seguidos y catálogo por páginas, como en Sistemas', async (t) => {
  const p = await abrir(t, '/malla');
  const semestres = await p.locator('#rejilla > *').count();
  assert.equal(semestres, 10);
  assert.equal(await p.locator('#catalogo li:visible').count(), 12);
  await p.locator('#paginacion button', { hasText: '2' }).click();
  assert.match(await p.locator('#asignaturas').innerText(), /Mostrando 13/);
});

test('información: buscar una palabra encuentra también su familia', async (t) => {
  const p = await abrir(t, '/info');
  await p.fill('#buscar-info', 'cancelar');
  assert.match(await p.locator('#conteo-info').innerText(), /^[1-9]\d* resultados?$/);
  assert.ok(await p.locator('[data-panel="solicitudes"]').isVisible());
  await p.locator('[data-cat="citas"]').click();
  assert.equal(await p.locator('[data-panel]:visible').count(), 1);
  assert.equal(await p.inputValue('#buscar-info'), '');
});

test('información: cada fecha dice su estado y los filtros cuentan lo que muestran', async (t) => {
  const p = await abrir(t, '/info');
  assert.equal(await p.locator('.fechas [data-sello]:empty').count(), 0);
  for (const f of await p.locator('[data-cal-filtro]').all()) {
    await f.click();
    assert.equal(await p.locator('.fechas li:visible').count(), Number(await f.locator('b').innerText()));
  }
});

test('convenios: el primero de la cinta lleva a su ficha abierta', async (t) => {
  const p = await abrir(t, '/convenios');
  const enlace = p.locator('.cinta a').first(), id = (await enlace.getAttribute('href')).slice(1);
  await enlace.click();
  assert.ok(await p.locator(`details#${id}`).evaluate((d) => d.open));
});

test('convenios: la cinta vuelve a abrir una ficha cerrada u oculta por el filtro', async (t) => {
  const p = await abrir(t, '/convenios#matlab'), ficha = p.locator('details#matlab');
  await ficha.locator('summary').click();
  await p.locator('[data-filtro="auxilio"]').click();
  assert.ok(await ficha.isHidden());
  await p.locator('.cinta a[href="#matlab"]').click();
  assert.ok(await ficha.isVisible() && await ficha.evaluate((d) => d.open));
});

test('malla: el filtro separa obligatorias de optativas', async (t) => {
  const p = await abrir(t, '/malla'), cuenta = async (tipo) => {
    await p.locator('.tipos button', { hasText: tipo }).click();
    return Number(/de (\d+) asignaturas/.exec(await p.locator('#asignaturas').innerText())?.[1] ?? 0);
  };
  const [obligatorias, optativas, todas] = [await cuenta('Obligatorias'), await cuenta('Optativas'), await cuenta('Todas')];
  assert.ok(obligatorias > 0 && optativas > 0);
  assert.equal(obligatorias + optativas, todas);
});

test('malla: Escape cierra solo lo que está encima', async (t) => {
  const p = await abrir(t, '/malla#3010408');
  await p.locator('#ayuda-abrir').click();
  await p.keyboard.press('Escape');
  assert.ok(await p.locator('#ayuda').isHidden());
  assert.ok(await p.locator('#detalle').isVisible());
  await p.keyboard.press('Escape');
  assert.ok(await p.locator('#detalle').isHidden());
});
