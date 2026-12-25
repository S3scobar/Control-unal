// INTERACTIVOS: el perfil del egresado, la bienvenida y la galería en movimiento de la portada
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { navegador, servir } from './apoyo.mjs';

let sitio, chrome;
before(async () => { sitio = await servir(); chrome = await navegador(); });
after(async () => { await chrome?.close(); sitio?.cerrar(); });

async function en(accion, { ancho = 1280, ...opciones } = {}) {
  const contexto = await chrome.newContext({ viewport: { width: ancho, height: 800 }, ...opciones });
  contexto.setDefaultTimeout(6000);
  try {
    const p = await contexto.newPage();
    await p.goto(`${sitio.url}/`, { waitUntil: 'networkidle' });
    return await accion(p);
  } finally { await contexto.close(); }
}
const abiertas = (p) => p.locator('#egresado [data-area]:visible h3').allInnerTexts();
const alto = (p) => p.$eval('#egresado .perfil', (n) => Math.round(n.getBoundingClientRect().height));
const tira = (p) => p.$eval('#vida .cinta__t', (n) => n.getBoundingClientRect().left);

describe('perfil del egresado a la vista', () => {
  for (const ancho of [360, 1280]) {
    test(`a ${ancho} px: las seis áreas se ven a la vez, sin pestañas`, () => en(async (p) => {
      assert.equal((await abiertas(p)).length, 6);
      assert.equal(await p.locator('#egresado [role="tab"], #egresado button').count(), 0);
    }, { ancho }));
  }
  test('cada área se entiende: qué haces, un caso y las materias que la preparan', () => en(async (p) => {
    const areas = await p.$$eval('#egresado [data-area]', (n) => n.map((x) => [x.querySelector('[data-caso]')?.textContent.trim().length ?? 0, x.querySelectorAll('[data-materias] li').length, Boolean(x.querySelector('svg'))]));
    assert.equal(areas.length, 6);
    for (const [caso, materias, icono] of areas) assert.ok(caso >= 40 && materias >= 2 && icono, `${caso} ${materias} ${icono}`);
  }));
  test('las materias que nombra existen en la malla', () => en(async (p) => {
    const malla = JSON.parse(readFileSync(new URL('../src/data/malla/asignaturas.json', import.meta.url), 'utf8'));
    const nombres = new Set((Array.isArray(malla) ? malla : malla.asignaturas).map((a) => a.nombre));
    const faltan = (await p.locator('#egresado [data-materias] li').allTextContents()).filter((m) => !nombres.has(m.trim()));
    assert.deepEqual(faltan, []);
  }));
  test('sin JavaScript se leen las seis áreas', () => en(async (p) => assert.equal((await abiertas(p)).length, 6), { javaScriptEnabled: false }));
});

describe('bienvenida', () => {
  test('sale al abrir la web, con sus contactos, y cerrada no vuelve', () => en(async (p) => {
    await p.waitForSelector('#bienvenida', { state: 'visible' });
    assert.match(await p.innerText('#bienvenida'), /Santiago Escobar/);
    assert.equal(await p.locator('#bienvenida a[href*="instagram.com/s_escobar__"], #bienvenida a[href^="mailto:"]').count(), 2);
    await p.click('#bienvenida .boton');
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForTimeout(1200);
    assert.ok(await p.locator('#bienvenida').isHidden());
  }));
});

describe('galería de la vida estudiantil', () => {
  test('pasa sola a velocidad media-rápida y tiene siete fotos distintas', () => en(async (p) => {
    await p.locator('#vida .cinta').first().scrollIntoViewIfNeeded();
    const fotos = await p.$$eval('#vida img', (n) => new Set(n.map((x) => x.getAttribute('src'))).size);
    assert.ok(fotos >= 7, `${fotos}`); // los folletos de los laboratorios no dan más
    const x0 = await tira(p);
    await p.waitForTimeout(1000);
    const velocidad = Math.abs(await tira(p) - x0);
    assert.ok(velocidad >= 50 && velocidad <= 160, `${velocidad} px por segundo`);
  }));
  test('el botón la detiene y la vuelve a mover', () => en(async (p) => {
    // El puntero se queda sobre el botón: encima de una fila las fotos se detienen a propósito
    const boton = p.locator('#vida-pausa');
    await boton.scrollIntoViewIfNeeded();
    await boton.click();
    await p.waitForTimeout(300); // la pausa entra en el siguiente fotograma
    const x0 = await tira(p);
    await p.waitForTimeout(500);
    assert.ok(Math.abs(await tira(p) - x0) < 1, 'sigue moviéndose');
    assert.match(await boton.innerText(), /Reanudar/);
    await boton.click();
    await boton.blur();
    await p.waitForTimeout(500);
    assert.ok(Math.abs(await tira(p) - x0) > 10, 'no volvió a moverse');
  }));
  test('con menos movimiento: quieta, sin botón, sin copias y se desliza a mano', () => en(async (p) => {
    await p.locator('#vida .cinta').first().scrollIntoViewIfNeeded();
    const x0 = await tira(p);
    await p.waitForTimeout(400);
    assert.equal(await tira(p), x0);
    assert.equal(await p.locator('#vida-pausa:visible').count(), 0);
    assert.equal(await p.locator('#vida figure:visible').count(), 10);
    assert.equal(await p.$eval('#vida .cinta', (n) => getComputedStyle(n).overflowX), 'auto');
  }, { reducedMotion: 'reduce' }));
});

describe('historia del programa', () => {
  test('los años van en orden y el scroll los hace avanzar', () => en(async (p) => {
    const anos = await p.$$eval('#historia .hito__a', (n) => n.map((x) => Number(x.textContent)));
    assert.ok(anos.length >= 6 && anos.every((a, i) => i === 0 || a > anos[i - 1]), `${anos}`);
    const borde = () => p.$eval('#historia [data-hito]:last-child', (n) => n.getBoundingClientRect().right);
    const ir = (parte) => p.$eval('#historia', (n, f) => scrollTo({ top: n.offsetTop + (n.offsetHeight - innerHeight) * f, behavior: 'instant' }), parte);
    await ir(0);
    assert.ok(await borde() > 1280, 'el último año no debe verse al empezar');
    await ir(1);
    await p.waitForTimeout(300);
    assert.ok(await borde() <= 1280, 'al final se ve el último año');
  }));
});
