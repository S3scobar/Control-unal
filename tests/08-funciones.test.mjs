// FUNCIONES: lo que una persona hace en cada sección, de principio a fin
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { HISTORIA, navegador, servir } from './apoyo.mjs';

let sitio, chrome;
before(async () => { sitio = await servir(); chrome = await navegador(); });
after(async () => { await chrome?.close(); sitio?.cerrar(); });

async function usar(ruta, accion) {
  const contexto = await chrome.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  contexto.setDefaultTimeout(8000);
  try {
    const p = await contexto.newPage(), ajenos = [];
    p.on('request', (r) => { if (!r.url().startsWith(sitio.url) && /^https?:/.test(r.url())) ajenos.push(r.url()); });
    await p.goto(sitio.url + ruta);
    await accion(p);
    assert.deepEqual(ajenos, [], 'la página no debe hablar con otros servidores');
  } finally { await contexto.close(); }
}
const guardado = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('control.avance.v1')));
async function cargarHistoria(p) {
  await p.fill('#historia-texto', HISTORIA);
  await p.click('#btn-guardar');
  await p.waitForSelector('#avance-juego:not([hidden])');
}

describe('mi avance', () => {
  test('pega la historia, ve su avance y sigue ahí al volver', () => usar('/avance', async (p) => {
    await cargarHistoria(p);
    assert.match(await p.innerText('#avance-juego'), /28[\s\S]*171/);
    assert.equal((await guardado(p)).texto, HISTORIA);
    await p.reload();
    await p.waitForSelector('#avance-juego:not([hidden])');
    assert.equal(await p.inputValue('#nombre-jugador'), 'jperez');
  }));
  test('las tres pestañas cambian con mouse y con flechas', () => usar('/avance', async (p) => {
    await cargarHistoria(p);
    const pestanas = p.locator('#avance-juego [role=tab]');
    assert.equal(await pestanas.count(), 3);
    await pestanas.nth(1).click();
    assert.equal(await pestanas.nth(1).getAttribute('aria-selected'), 'true');
    assert.equal(await p.locator('#avance-juego [role=tabpanel]:visible').count(), 1);
    await p.keyboard.press('ArrowRight');
    assert.equal(await pestanas.nth(2).getAttribute('aria-selected'), 'true');
    assert.match(await p.locator('#avance-juego [role=tabpanel]:visible').innerText(), /Análisis de Circuitos Eléctricos I/);
  }));
  test('el nombre y el ritmo que elige se recuerdan', () => usar('/avance', async (p) => {
    await cargarHistoria(p);
    await p.fill('#nombre-jugador', 'Ana');
    await p.locator('#ritmo').fill('18');
    await p.waitForFunction(() => { const g = JSON.parse(localStorage.getItem('control.avance.v1')); return g.nombre === 'Ana' && g.ritmo === 18; });
    assert.equal(await p.inputValue('#nombre-jugador'), 'Ana');
  }));
  test('un texto que no sirve explica qué hacer y no guarda nada', () => usar('/avance', async (p) => {
    await p.fill('#historia-texto', 'esto no es');
    await p.click('#btn-guardar');
    assert.match(await p.innerText('#entrada-error'), /SIA/);
    assert.equal(await guardado(p), null);
  }));
  test('borrar pide confirmación y borra de verdad', () => usar('/avance', async (p) => {
    await cargarHistoria(p);
    await p.click('#btn-borrar').catch(async () => { await p.click('#entrada summary'); await p.click('#btn-borrar'); });
    assert.ok(await guardado(p), 'todavía no se borra');
    await p.click('#confirmar-borrar');
    await p.waitForSelector('#avance-juego', { state: 'hidden' });
    assert.equal(await guardado(p), null);
  }));
});

describe('malla', () => {
  test('tocar una materia muestra su camino y se puede compartir el enlace', () => usar('/malla', async (p) => {
    await p.click('#rejilla [data-codigo="3010407"]');
    assert.equal(await p.getAttribute('#rejilla [data-codigo="3010407"]', 'data-rol'), 'elegida');
    assert.equal(await p.getAttribute('#rejilla [data-codigo="3010408"]', 'data-rol'), 'previa');
    assert.equal(await p.getAttribute('#rejilla [data-codigo="3010439"]', 'data-rol'), 'abre');
    assert.match(await p.innerText('#detalle'), /Evaluación de Proyectos[\s\S]*Fundamentos de Proyectos/);
    assert.equal(new URL(p.url()).hash, '#3010407');
    await p.reload();
    await p.waitForSelector('#rejilla [data-codigo="3010407"][data-rol="elegida"]');
  }));
  test('el buscador filtra el catálogo sin importar tildes', () => usar('/malla', async (p) => {
    await p.fill('#buscar-materia', 'estadistica');
    await p.waitForFunction(() => { const n = [...document.querySelectorAll('#catalogo [data-codigo]')].filter((x) => x.checkVisibility()); return n.length > 1 && n.length < 9; });
    await p.fill('#buscar-materia', 'zzzz');
    assert.match(await p.innerText('#catalogo'), /[Nn]o encontramos/);
  }));
  test('el filtro por componente funciona', () => usar('/malla', async (p) => {
    await p.click('[data-componente="fundamentacion"]');
    const agrupaciones = await p.$$eval('#catalogo [data-codigo]', (n) => n.filter((x) => x.checkVisibility()).map((x) => x.dataset.componente));
    assert.ok(agrupaciones.length > 5 && agrupaciones.every((c) => c === 'fundamentacion'));
  }));
  test('marca lo aprobado con la historia de Mi avance', () => usar('/avance', async (p) => {
    await cargarHistoria(p);
    await p.goto(`${sitio.url}/malla`);
    await p.waitForSelector('#rejilla [data-codigo="1000004-M"][data-estado="aprobada"]');
    assert.equal(await p.getAttribute('#rejilla [data-codigo="3010651"]', 'data-estado'), 'cursando');
    assert.equal(await p.getAttribute('#rejilla [data-codigo="3010408"]', 'data-estado'), null);
  }));
});

describe('rutas', () => {
  test('elegir campus y hora cambia la próxima salida', () => usar('/intercampus', async (p) => {
    assert.match(await p.innerText('#salida-hora'), /^\d{2}:\d{2}$/);
    await p.click('[data-seg="de"] [data-valor="rio"]');
    await p.click('[data-seg="a"] [data-valor="rob"]');
    assert.match(await p.innerText('#salida-detalle'), /El Volador/);
    await p.click('[data-seg="modo"] [data-valor="metro"]');
    await p.click('[data-seg="metro"] [data-valor="caribe"]');
    assert.ok(await p.isVisible('[data-estacion="caribe"]'));
  }));
  test('tocar una hora de la tabla la pone arriba y se puede volver a la actual', () => usar('/intercampus', async (p) => {
    const hora = p.locator('[data-ruta="rob-vol"] button[data-m]').nth(2), texto = (await hora.innerText()).trim();
    await hora.click();
    assert.equal(await p.innerText('#salida-hora'), texto);
    await p.click('#salida-ahora');
    assert.ok(await p.isHidden('#salida-ahora'));
  }));
});

describe('convenios e información', () => {
  test('el filtro deja solo ese tipo y el enlace directo abre la ficha', () => usar('/convenios', async (p) => {
    await p.click('[data-filtro="auxilio"]');
    assert.equal(await p.locator('#lista > :visible').count(), 2);
    await p.goto(`${sitio.url}/convenios#matlab`);
    await p.waitForFunction(() => document.querySelector('details#matlab')?.open);
  }));
  test('las pestañas de información muestran una guía a la vez', () => usar('/info', async (p) => {
    await p.click('[data-cat="papa"]');
    assert.deepEqual(await p.$$eval('[data-panel]', (n) => n.filter((x) => x.checkVisibility()).map((x) => x.dataset.panel)), ['papa']);
  }));
  test('el buscador de información encuentra en todas las secciones', () => usar('/info', async (p) => {
    await p.fill('#buscar-info', 'corresponsabilidad');
    await p.waitForFunction(() => /resultado/.test(document.querySelector('#conteo-info').textContent));
    assert.ok(await p.locator('[data-panel="corresponsabilidad"]').isVisible());
    await p.fill('#buscar-info', 'zzzz');
    assert.match(await p.innerText('main'), /No encontramos/);
  }));
  test('el calendario se filtra por estado', () => usar('/info', async (p) => {
    await p.click('[data-cat="calendario"]');
    const total = await p.locator('[data-panel="calendario"] [data-estado]:visible').count();
    await p.click('[data-cal-filtro="paso"]');
    const pasadas = await p.$$eval('[data-panel="calendario"] [data-estado]', (n) => n.filter((x) => x.checkVisibility()).map((x) => x.dataset.estado));
    assert.ok(total > 0 && pasadas.length <= total && pasadas.every((e) => e === 'paso'));
  }));
});

describe('herramientas y ayuda', () => {
  test('¿Coroné? calcula la nota que falta', () => usar('/herramientas#corone', async (p) => {
    await p.waitForSelector('#corone-filas input');
    const campos = p.locator('#corone-filas input');
    await campos.nth(0).fill('60');
    await campos.nth(1).fill('2.8');
    await p.click('#corone-calcular');
    await p.waitForFunction(() => /3[.,]2/.test(document.querySelector('#corone-globo').textContent), null, { timeout: 15000 });
  }));
  test('la calculadora de PAPA responde al escribir', () => usar('/herramientas#papa', async (p) => {
    await p.waitForSelector('#papa-lista li');
    const antes = await p.innerText('#papa-res');
    await p.fill('#papa-actual', '4.9');
    await p.waitForFunction((a) => document.querySelector('#papa-res').textContent !== a, antes);
  }));
  test('unir PDF junta dos archivos sin subirlos', () => usar('/herramientas#unir-pdf', async (p) => {
    const { PDFDocument } = await import('pdf-lib');
    const hoja = async () => { const d = await PDFDocument.create(); d.addPage([200, 200]); return Buffer.from(await d.save()); };
    await p.waitForFunction(() => !document.querySelector('#unir-pdf .herr__c').inert);
    await p.setInputFiles('#unir-archivos', [{ name: 'a.pdf', mimeType: 'application/pdf', buffer: await hoja() }, { name: 'b.pdf', mimeType: 'application/pdf', buffer: await hoja() }]);
    await p.waitForSelector('#unir-boton:not([disabled])');
    await p.click('#unir-boton');
    await p.waitForSelector('#unir-descargar:not([hidden])', { timeout: 20000 });
  }));
  test('la ayuda contesta sobre la malla y se cierra con Escape', () => usar('/', async (p) => {
    await p.click('#ayuda-abrir');
    await p.fill('#ayuda-pregunta', 'prerrequisitos de identificación de sistemas');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => /Señales y Sistemas Lineales/.test(document.querySelector('#ayuda').textContent));
    await p.keyboard.press('Escape');
    assert.ok(await p.isHidden('#ayuda'));
  }));
  test('la ventana para instalar abre y cierra', () => usar('/', async (p) => {
    await p.locator('button[data-instalar]').first().click();
    assert.ok(await p.isVisible('#instalar'));
    await p.keyboard.press('Escape');
    assert.ok(await p.isHidden('#instalar'));
  }));
});
