// APARTADOS: cada sección de cada página está completa. Nada a medias, vacío, roto ni «muy pronto».
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGINAS, json, navegador, servir } from './apoyo.mjs';

/** Cada apartado y lo mínimo de texto que debe traer para darse por terminado */
const APARTADOS = {
  '/': [['#portada', 70], ['#frentes', 300], ['#historia', 350], ['#egresado', 600], ['#porque', 350], ['#grupos', 250], ['#representacion', 150], ['#vida', 40], ['#app', 60]],
  '/malla': [['#malla', 900], ['#asignaturas', 300]],
  '/avance': [['main', 300]],
  '/intercampus': [['main', 600]],
  '/convenios': [['#lista', 1000]],
  '/herramientas': [['#corone', 40], ['#papa', 40], ['#unir-pdf', 40], ['#imagen-pdf', 40]],
  '/info': [['main', 1200]],
};

let sitio, chrome;
before(async () => { sitio = await servir(); chrome = await navegador(); });
after(async () => { await chrome?.close(); sitio?.cerrar(); });

async function en(ruta, accion, ancho = 1280) {
  const contexto = await chrome.newContext({ viewport: { width: ancho, height: 800 }, reducedMotion: 'reduce' });
  contexto.setDefaultTimeout(8000);
  try {
    const p = await contexto.newPage();
    await p.goto(sitio.url + ruta, { waitUntil: 'networkidle' });
    return await accion(p);
  } finally { await contexto.close(); }
}

for (const [ruta, apartados] of Object.entries(APARTADOS)) {
  test(`${ruta}: todos sus apartados están, se ven y traen contenido`, () => en(ruta, async (p) => {
    for (const [selector, minimo] of apartados) {
      const d = await p.evaluate((s) => {
        const n = document.querySelector(s);
        return n && { visible: n.checkVisibility(), letras: n.textContent.replace(/\s+/g, ' ').trim().length, titulo: Boolean(n.querySelector('h1, h2, h3, summary')) };
      }, selector);
      assert.ok(d, `${ruta}: falta ${selector}`);
      assert.ok(d.visible, `${ruta}: ${selector} no se ve`);
      assert.ok(d.titulo, `${ruta}: ${selector} sin título`);
      assert.ok(d.letras >= minimo, `${ruta}: ${selector} tiene ${d.letras} letras y necesita ${minimo}`);
    }
  }));
}

describe('nada a medias', () => {
  for (const pagina of PAGINAS) {
    test(`${pagina.ruta}: sin textos de relleno, listas vacías ni fotos rotas`, () => en(pagina.ruta, async (p) => {
      const texto = await p.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script, style').forEach((n) => n.remove()); return c.textContent; });
      assert.doesNotMatch(texto, /lorem|muy pronto|pr[oó]ximamente|por definir|en construcci[oó]n|\bundefined\b|\[object|\bxxx\b/i);
      assert.doesNotMatch(texto, /\bNaN\b|\bTODO:/);
      const vacios = await p.$$eval('main :is(ul, ol, dl, article, figure, section, table)', (n) => n
        .filter((x) => x.checkVisibility() && !x.textContent.trim() && !x.querySelector('img, input, svg, textarea')).map((x) => x.id || x.className || x.tagName));
      assert.deepEqual(vacios, [], 'contenedores vacíos');
      const rotas = await p.evaluate(async () => {
        const fotos = [...document.images];
        for (const f of fotos) { f.loading = 'eager'; await f.decode().catch(() => {}); }
        return fotos.filter((f) => !f.naturalWidth).map((f) => f.getAttribute('src'));
      });
      assert.deepEqual(rotas, [], 'fotos rotas');
    }));
  }
});

describe('cada opción muestra algo', () => {
  test('convenios: cada filtro deja fichas y cada ficha trae pasos y enlace', () => en('/convenios', async (p) => {
    for (const f of await p.locator('[data-filtro]').all()) {
      await f.click();
      assert.ok(await p.locator('#lista > :visible').count() > 0, await f.innerText());
    }
    const fichas = await p.$$eval('#lista > *', (n) => n.map((x) => ({ id: x.id || x.querySelector('[id]')?.id, pasos: x.querySelectorAll('ol li').length, enlaces: x.querySelectorAll('a[href^="http"]').length })));
    assert.equal(fichas.length, 10);
    for (const f of fichas) assert.ok(f.pasos >= 2 && f.enlaces >= 1, JSON.stringify(f));
  }));
  test('información: cada pestaña abre una guía con contenido', () => en('/info', async (p) => {
    for (const b of await p.locator('[data-cat]').all()) {
      await b.click();
      const paneles = await p.$$eval('[data-panel]', (n) => n.filter((x) => x.checkVisibility()).map((x) => x.textContent.trim().length));
      assert.ok(paneles.length >= 1 && paneles.every((l) => l > 100), `${await b.innerText()}: ${paneles}`);
    }
  }));
  test('malla: los diez semestres tienen materias y cada agrupación tiene qué mostrar', () => en('/malla', async (p) => {
    const semestres = await p.$$eval('#rejilla > *', (n) => n.map((x) => x.querySelectorAll('li').length));
    assert.equal(semestres.length, 10);
    assert.ok(semestres.every((n) => n >= 2), `${semestres}`);
    for (const c of await p.locator('#pestanas button').all()) {
      await c.click();
      for (const a of await p.locator('#agrupaciones button').all()) {
        await a.click();
        const libre = /libre/i.test(await c.innerText());
        const n = await p.locator('#catalogo li:visible').count();
        assert.ok(n > 0 || libre, `${await c.innerText()} / ${await a.innerText()} no muestra nada`);
        if (!n) assert.ok((await p.locator('#catalogo').innerText()).length > 40, 'libre elección debe explicarse');
      }
    }
  }));
  test('herramientas: cada una abre con sus controles', () => en('/herramientas', async (p) => {
    for (const id of ['corone', 'papa', 'unir-pdf', 'imagen-pdf']) {
      await p.evaluate((i) => { location.hash = i; }, id);
      await p.waitForFunction((i) => document.getElementById(i).open, id);
      // los controles se pintan un instante después de abrir
      await p.locator(`#${id} :is(input, button):visible`).first().waitFor({ timeout: 3000 });
    }
  }));
});

describe('inicio de Control', () => {
  test('semilleros: los seis, cada uno con su línea y su explicación', () => en('/', async (p) => {
    const grupos = await p.$$eval('#grupos .grupo', (n) => n.map((x) => ({ titulo: x.querySelector('h3')?.textContent.trim(), linea: x.querySelector('.grupo__q')?.textContent.trim(), letras: x.textContent.trim().length })));
    assert.deepEqual(grupos.map((g) => g.titulo), ['SInCRo', 'COLIPRÍ T&T', 'Semillero UAV', 'DiabeTechMed', 'Semillero KALMAN', 'Algoritmos matemáticos']);
    for (const g of grupos) assert.ok(g.linea && g.letras >= 60, JSON.stringify(g));
  }));
  test('frentes y perfil: ninguno quedó sin explicar', () => en('/', async (p) => {
    const frentes = await p.$$eval('#frentes [data-frente]', (n) => n.map((x) => [x.querySelector('h3').textContent.trim(), x.querySelector('p').textContent.trim().length, Boolean(x.querySelector('img'))]));
    assert.deepEqual(frentes.map((f) => f[0]), ['Modelamiento', 'Automatización', 'Instrumentación', 'Redes']);
    for (const [nombre, letras, foto] of frentes) assert.ok(letras >= 60 && foto, `${nombre}: ${letras} letras, foto ${foto}`);
    const areas = await p.$$eval('#egresado [data-area]', (n) => n.map((x) => x.textContent.trim().length));
    assert.equal(areas.length, 6);
    assert.ok(areas.every((l) => l >= 80), `${areas}`);
  }));
  for (const ancho of [360, 1280]) {
    test(`a ${ancho} px: el logo de la barra respeta el tamaño mínimo del manual`, () => en('/', async (p) => {
      const [w, src] = await p.$eval('.barra__marca img', (i) => [i.getBoundingClientRect().width, i.currentSrc]);
      assert.ok(w >= (src.endsWith('horizontal.svg') ? 180 : 48), `${src}: ${w}`);
    }, ancho));
  }
});

test('datos: toda agrupación con créditos optativos tiene optativas que elegir', () => {
  const { asignaturas } = json('src/data/malla/asignaturas.json');
  for (const g of json('src/data/malla/componentes.json').agrupaciones) {
    if (g.optativos && g.id !== 'libre') assert.ok(asignaturas.some((a) => !a.obligatoria && a.agrupacion === g.id), g.id);
  }
});
