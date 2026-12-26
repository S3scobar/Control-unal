// VISUAL: cada página abierta en un navegador real, en celular, tableta y computador
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGINAS, navegador, servir } from './apoyo.mjs';

const ANCHOS = { celular: [360, 760], tableta: [820, 1100], computador: [1280, 800] };
let sitio, chrome;
before(async () => { sitio = await servir(); chrome = await navegador(); });
after(async () => { await chrome?.close(); sitio?.cerrar(); });

/** Abre una página, corre algo en ella y la cierra */
async function en(ruta, medida, accion, opciones = {}) {
  const [width, height] = ANCHOS[medida];
  const contexto = await chrome.newContext({ viewport: { width, height }, reducedMotion: 'reduce', ...opciones });
  try {
    const p = await contexto.newPage(), errores = [];
    p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
    p.on('pageerror', (e) => errores.push(e.message));
    p.on('requestfailed', (r) => errores.push(`no cargó ${r.url()}`));
    await p.goto(sitio.url + ruta, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {});
    return await accion(p, errores);
  } finally { await contexto.close(); }
}
const enTodas = (medida, accion, opciones) => Promise.all(PAGINAS.map((p) => en(p.ruta, medida, (pagina, errores) => accion(pagina, p, errores), opciones)));

for (const medida of Object.keys(ANCHOS)) {
  test(`${medida}: carga sin errores y nada se sale de la pantalla`, () => enTodas(medida, async (p, { id }, errores) => {
    const sobra = await p.evaluate(() => {
      const ancho = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth <= ancho) return [];
      return [...document.querySelectorAll('body *')].filter((n) => n.getBoundingClientRect().right > ancho + 1).slice(0, 5).map((n) => `${n.tagName}.${n.className}`);
    });
    assert.deepEqual(sobra, [], id);
    assert.deepEqual(errores, [], id);
  }));

  test(`${medida}: ningún título ni botón corta su texto`, () => enTodas(medida, async (p, { id }) => {
    const cortados = await p.evaluate(() => [...document.querySelectorAll('h1, h2, h3, h4, button, .boton, .tab, summary')]
      .filter((n) => n.checkVisibility() && n.clientWidth > 1 && getComputedStyle(n).overflowX !== 'auto' && n.scrollWidth > n.clientWidth + 2)
      .map((n) => `${n.tagName}.${n.className} «${n.textContent.trim().slice(0, 40)}» ${n.scrollWidth}>${n.clientWidth}`));
    assert.deepEqual(cortados, [], id);
  }));

  test(`${medida}: el texto visible se lee (contraste AA y 14 px o más)`, () => enTodas(medida, async (p, { id }) => {
    const malos = await p.evaluate(() => {
      const lienzo = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgba = (c) => { lienzo.clearRect(0, 0, 1, 1); lienzo.fillStyle = c; lienzo.fillRect(0, 0, 1, 1); return [...lienzo.getImageData(0, 0, 1, 1).data]; };
      const luz = (c) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const fondo = (n) => {
        for (let x = n; x; x = x.parentElement) {
          const e = getComputedStyle(x);
          if (e.backgroundImage !== 'none' || e.backdropFilter !== 'none') return null;
          const c = rgba(e.backgroundColor);
          if (c[3] > 250) return c;
          if (c[3] > 5) return null;
        }
        return rgba('white');
      };
      const salida = [], caminante = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (caminante.nextNode()) {
        const n = caminante.currentNode.parentElement;
        if (!caminante.currentNode.data.trim() || n.closest('svg, script, style, .letras, .solo-lector, [aria-hidden="true"], :disabled') || !n.checkVisibility({ opacityProperty: true })) continue;
        const e = getComputedStyle(n), tam = parseFloat(e.fontSize), texto = caminante.currentNode.data.trim().slice(0, 30);
        if (tam < 14) salida.push(`${tam}px «${texto}»`);
        const f = fondo(n);
        if (!f) continue;
        const [a, b] = [luz(rgba(e.color).slice(0, 3)), luz(f.slice(0, 3))].sort((x, y) => y - x), c = (a + 0.05) / (b + 0.05);
        const grande = tam >= 24 || (tam >= 18.6 && Number(e.fontWeight) >= 700);
        if (c < (grande ? 3 : 4.5)) salida.push(`${c.toFixed(2)} «${texto}» ${e.color}`);
      }
      return [...new Set(salida)];
    });
    assert.deepEqual(malos, [], id);
  }));
}

describe('consistencia entre páginas', () => {
  const medir = (medida) => enTodas(medida, async (p, { id }) => p.evaluate((nombre) => {
    const caja = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && [r.left, r.top, r.width, r.height].map(Math.round); };
    const h1 = document.querySelector('main h1'), e = getComputedStyle(h1);
    return { id: nombre, barra: caja('.barra__tabs'), titulo: [e.fontFamily, e.fontSize], h1: caja('main h1'), ancho: caja('main .ancho'), pie: caja('.pie .ancho')?.[0] };
  }, id));
  for (const medida of Object.keys(ANCHOS)) {
    test(`${medida}: la barra no se mueve y los títulos nacen en el mismo punto`, async () => {
      const m = await medir(medida), interiores = m.filter((x) => !['inicio', 'intercampus'].includes(x.id)); // el título de intercampus va en la vista de Minas Medellín
      for (const x of m) assert.deepEqual(x.barra, m[0].barra, `barra en ${x.id}`);
      for (const x of interiores) {
        assert.deepEqual(x.titulo, interiores[0].titulo, `letra en ${x.id}`);
        assert.deepEqual(x.h1.slice(0, 2), interiores[0].h1.slice(0, 2), `título en ${x.id}`);
        assert.equal(x.ancho[0], interiores[0].ancho[0], `margen en ${x.id}`);
        assert.equal(x.pie, x.ancho[0], `pie en ${x.id}`);
      }
    });
  }
  test('las secciones del inicio respiran igual', () => en('/', 'computador', async (p) => {
    const aires = await p.$$eval('main .sec', (s) => s.map((n) => [getComputedStyle(n).paddingTop, getComputedStyle(n).paddingBottom].join(' ')));
    assert.ok(aires.length >= 4);
    assert.equal(new Set(aires).size, 1, `${aires}`);
  }));
  test('las tarjetas hermanas quedan alineadas', () => enTodas('computador', async (p, { id }) => {
    const chuecas = await p.$$eval('[data-rejilla]', (rejillas) => rejillas.filter((r) => r.checkVisibility()).flatMap((r) => {
      const hijas = [...r.children].filter((h) => h.checkVisibility()).map((h) => h.getBoundingClientRect());
      const filas = Object.values(Object.groupBy(hijas, (c) => Math.round(c.top)));
      return filas.flatMap((f) => (f.every((c) => Math.abs(c.height - f[0].height) < 1) ? [] : [`${r.className}: ${f.map((c) => Math.round(c.height))}`]));
    }));
    assert.deepEqual(chuecas, [], id);
  }));
  test('las letras del manual cargan de verdad', () => en('/', 'computador', async (p) => {
    const faltan = await p.evaluate(async () => {
      const F = ['800 20px Traza', '600 20px Traza', '400 17px "Geist Sans"', '600 14px "Geist Sans"'];
      return (await Promise.all(F.map(async (f) => [f, (await document.fonts.load(f)).length]))).filter(([, n]) => !n).map(([f]) => f);
    });
    assert.deepEqual(faltan, []);
  }));
});

describe('tacto, teclado y movimiento', () => {
  test('celular: lo que se toca mide 40 px o más', () => enTodas('celular', async (p, { id }) => {
    const chicos = await p.$$eval('button, summary, .tab, .boton, select, textarea, input', (n) => n.filter((x) => x.checkVisibility() && !x.closest('.solo-lector') && x.getBoundingClientRect().width > 1)
      .filter((x) => { const r = (x.matches('input[type=radio], input[type=checkbox]') ? x.closest('label') ?? x : x).getBoundingClientRect(); return r.height < 39.5 || r.width < 39.5; }).map((x) => `${x.tagName}.${x.className} «${x.textContent.trim().slice(0, 20)}»`));
    assert.deepEqual([...new Set(chicos)], [], id);
  }));
  test('celular: abajo quedan cuatro pestañas y «Más» abre las otras tres', () => en('/', 'celular', async (p) => {
    const fijas = await p.$$eval('.barra__tabs .tab', (t) => t.filter((x) => x.checkVisibility()).map((x) => x.textContent.trim()));
    assert.deepEqual(fijas, ['Inicio', 'Mi avance', 'Malla', 'Rutas']);
    const [arriba, alto] = await p.$eval('.barra__tabs', (n) => [n.getBoundingClientRect().top, innerHeight]);
    assert.ok(arriba > alto * 0.75, 'la barra va abajo');
    await p.click('#mas');
    assert.equal(await p.getAttribute('#mas', 'aria-expanded'), 'true');
    for (const t of ['Convenios', 'Herramientas', 'Información']) assert.ok(await p.locator('.barra__tabs .tab', { hasText: t }).isVisible(), t);
    await p.keyboard.press('Escape');
    assert.equal(await p.getAttribute('#mas', 'aria-expanded'), 'false');
  }));
  for (const medida of ['celular', 'computador']) {
    test(`${medida}: la bienvenida, la ayuda y la barra no se tapan`, () => en('/', medida, async (p) => {
      await p.waitForSelector('#bienvenida:not([hidden])', { timeout: 8000 });
      const cajas = await p.$$eval('#bienvenida, #ayuda-abrir, .barra__tabs', (n) => n.filter((x) => x.checkVisibility()).map((x) => { const r = x.getBoundingClientRect(); return { n: x.id || x.className, l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
      assert.equal(cajas.length, 3);
      for (const a of cajas) for (const b of cajas) if (a !== b) assert.ok(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, `${a.n} tapa a ${b.n}`);
    }));
  }
  test('teclado: el foco siempre se ve', () => enTodas('computador', async (p, { id }) => {
    for (let i = 0; i < 6; i += 1) {
      await p.keyboard.press('Tab');
      const foco = await p.evaluate(() => { const e = getComputedStyle(document.activeElement); return [document.activeElement.tagName, e.outlineStyle, parseFloat(e.outlineWidth)]; });
      assert.ok(foco[1] !== 'none' && foco[2] >= 2, `${id}: ${foco}`);
    }
  }));
  test('menos movimiento: nada queda animándose', () => enTodas('computador', async (p, { id }) => {
    const vivas = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity).map((a) => a.animationName ?? a.id));
    assert.deepEqual(vivas, [], id);
  }));
  test('con movimiento: al recorrer la página todo termina visible', () => en('/', 'computador', async (p) => {
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => { setTimeout(r, 90); }); } });
    await p.waitForTimeout(1400);
    const ocultos = await p.$$eval('main h2, main p, main li, main a', (n) => n.filter((x) => x.checkVisibility() && !x.closest('[aria-hidden="true"]')).filter((x) => { let o = 1; for (let y = x; y; y = y.parentElement) o *= Number(getComputedStyle(y).opacity); return o < 0.95; }).map((x) => x.textContent.trim().slice(0, 40)));
    assert.deepEqual(ocultos, []);
  }, { reducedMotion: 'no-preference' }));
  test('sin JavaScript se lee todo', () => enTodas('computador', async (p, { id }) => {
    if (id === 'intercampus') return; // sus horarios llegan de Minas con JavaScript
    const visibles = await p.locator('main h2').evaluateAll((n) => n.filter((x) => x.checkVisibility({ opacityProperty: true })).length).catch(() => p.locator('main h2').count());
    assert.ok(visibles > 0, id);
    assert.ok((await p.locator('main').innerText()).length > 400, id);
  }, { javaScriptEnabled: false }));
});
