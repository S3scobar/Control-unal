// CÁLCULOS: rutas, notas, avance, camino de materias y respuestas de la ayuda, sin abrir el navegador
import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { HISTORIA, json } from './apoyo.mjs';

describe('rutas y notas', () => {
  let c, datos, salidas;
  before(async () => {
    c = await import('../src/scripts/calculos.js');
    datos = json('tests/fixtures/intercampus.json');
    const horas = (id) => datos.rutas.find((r) => r.id === id).franjas.flatMap((f) => f.horarios).map(c.aMinutos);
    salidas = { 'rob-vol': horas('robledo-volador'), 'vol-rob': horas('volador-robledo'), 'rio-vol': horas('rio-volador') };
  });
  const martes = (h) => ({ m: c.aMinutos(h), dia: 2, fecha: '2026-10-06' });
  const viaje = (o) => c.calcularViaje({ de: 'rob', a: 'vol', hora: null, reloj: martes('10:00'), fin: datos.finPeriodo, salidas, ...o });

  test('rutas: usa el reloj en semestre', () => {
    const v = viaje();
    assert.deepEqual([v.sale, v.falta], [c.aMinutos('10:05'), 'sale en 5 min']);
    assert.equal(v.detalle, 'Llegas a El Volador cerca de las 10:20. Después salen 10:35, 11:05 y 11:10.');
  });
  test('rutas: de Río a Robledo cambia de bus en El Volador', () => {
    assert.match(viaje({ de: 'rio', a: 'rob', reloj: martes('09:15') }).detalle, /tomas la de las 09:30 y subes a Robledo cerca de las 09:45/);
    assert.match(viaje({ de: 'rio', a: 'rob', hora: c.aMinutos('19:45') }).detalle, /ya no hay ruta a Robledo/);
  });
  test('rutas: de noche, en fin de semana y con el semestre terminado', () => {
    assert.equal(viaje({ reloj: martes('21:00') }).rotulo, 'Primera de mañana');
    assert.equal(viaje({ reloj: { m: 600, dia: 0, fecha: '2026-10-11' } }).falta, 'hoy no hay rutas');
    assert.equal(viaje({ reloj: { m: 832, dia: 3, fecha: '2026-12-23' } }).terminado, true);
  });
  test('¿Coroné?: nota que falta', () => {
    assert.equal(c.notaQueFalta({ peso: 60, acumulado: 1.68 }), 3.2);
    assert.ok(c.notaQueFalta({ peso: 90, acumulado: 0.9 }) > 5);
    assert.ok(c.notaQueFalta({ peso: 80, acumulado: 2.95 }) <= 0);
  });
  test('PAPA: pesa lo de antes y lo del semestre', () => {
    assert.deepEqual(c.proyectarPapa({ papaActual: 4, creditosAcumulados: 40, materias: [{ nota: 5, creditos: 4 }, { nota: 2, creditos: 6 }] }), { nuevo: 3.84, pappi: 3.2, credsSem: 10, credsTot: 50, diff: -0.16 });
    assert.equal(c.proyectarPapa({ papaActual: NaN, creditosAcumulados: 0, materias: [] }).nuevo, 0);
  });
  test('calendario: estado de una fecha frente a hoy', () => {
    assert.equal(c.estadoFecha({ inicio: '2026-08-27', fin: '2026-09-10' }, '2026-08-26').texto, 'Abre en 1 día');
    assert.equal(c.estadoFecha({ inicio: '2026-08-27', fin: '2026-09-10' }, '2026-09-10').texto, 'Abierto: cierra hoy');
    assert.equal(c.estadoFecha({ inicio: '2026-08-27', fin: '2026-09-10' }, '2026-09-12').estado, 'paso');
  });
});

describe('mi avance', () => {
  let lector;
  const hoy = new Date('2026-10-06T12:00:00-05:00');
  before(async () => { lector = await import('../src/scripts/avance/lector.js'); });

  test('avance: lee la historia copiada del SIA', () => {
    const h = lector.leerHistoria(HISTORIA);
    assert.equal(h.materias.length, 10);
    assert.deepEqual([h.nombre, h.papa, h.esDeLaCarrera], ['jperez', 4.1, true]);
    assert.deepEqual([h.materias[0].nombre, h.materias[0].codigo, h.materias[0].nota], ['Cálculo Diferencial', '1000004-M', 4.2]);
  });
  test('avance: cuenta créditos con el plan 3531 y no repite la materia que se vio dos veces', () => {
    const a = lector.calcularAvance(lector.leerHistoria(HISTORIA), { hoy });
    assert.deepEqual([a.exigidos, a.aprobados, a.inscritos, a.pendientes, a.materiasAprobadas], [171, 28, 3, 143, 8]);
    assert.deepEqual([a.porcentaje, a.nivel, a.semestresCursados, a.ritmo], [16.4, 16, 3, 11]);
  });
  test('avance: proyecta el grado y responde al ritmo elegido', () => {
    const h = lector.leerHistoria(HISTORIA);
    assert.deepEqual(lector.calcularAvance(h, { hoy }).graduacion, { anio: 2033, num: 1 });
    assert.deepEqual(lector.calcularAvance(h, { hoy, ritmo: 18 }).graduacion, { anio: 2030, num: 2 });
  });
  test('avance: seis componentes que suman los 171 créditos', () => {
    const { componentes } = lector.calcularAvance(lector.leerHistoria(HISTORIA), { hoy });
    assert.deepEqual(componentes.map((c) => c.exigidos), [49,3,67,12,6,34]);
    assert.deepEqual(componentes.map((c) => c.aprobados), [20, 0, 5, 0, 0, 3]);
  });
  test('avance: un texto cualquiera no se hace pasar por historia', () => {
    const h = lector.leerHistoria('hola, esto no es del SIA');
    assert.equal(h.materias.length + Object.keys(h.resumen).length, 0);
    assert.equal(lector.leerHistoria('').materias.length, 0);
  });
});

describe('camino de la malla', () => {
  let malla;
  before(async () => { malla = (await import('../src/scripts/malla/camino.js')).crearMalla(json('src/data/malla/asignaturas.json').asignaturas); });

  test('malla: qué necesita y qué abre cada materia', () => {
    assert.deepEqual(malla.previas('3007354').map((a) => a.codigo).sort(), ['3010421', '3010651']);
    assert.deepEqual(malla.siguientes('3010408').map((a) => a.codigo), ['3010407']);
  });
  test('malla: toda la cadena hacia atrás, sin repetir', () => {
    const cadena = malla.cadena('3010439').map((a) => a.codigo);
    for (const c of ['3010407', '3010408']) assert.ok(cadena.includes(c), c);
    assert.equal(new Set(cadena).size, cadena.length);
  });
});

describe('ayuda', () => {
  let preguntar;
  before(async () => {
    const [{ responder }, { SITIO }] = await Promise.all([import('../src/scripts/ayuda/respuestas.js'), import('../src/data/sitio.js')]);
    const datos = {
      sitio: SITIO, asignaturas: json('src/data/malla/asignaturas.json').asignaturas, plan: json('src/data/malla/plan.json').semestres,
      componentes: json('src/data/malla/componentes.json'), info: json('src/data/info.json'), convenios: json('src/data/convenios/indice.json').convenios,
    };
    preguntar = (p) => responder(p, datos);
  });
  const CASOS = [
    ['¿Qué prerrequisitos tiene Identificación de Sistemas?', /Señales y Sistemas Lineales/], ['que puedo ver despues de instrumentacion', /Taller de Instrumentación/],
    ['materias del semestre 6', /Identificación de Sistemas/], ['cuántos créditos tiene la carrera', /171/], ['quien es mi representante', /asesorestu_med/],
    ['¿qué grupos hay?', /SInCRo/], ['qué es el papa', /promedio/i], ['qué semilleros hay', /KALMAN/], ['hay semillero de drones', /UAV/],
  ];
  for (const [pregunta, esperado] of CASOS) test(`ayuda: ${pregunta}`, () => assert.match(preguntar(pregunta).texto, esperado));

  const ENLACES = [['cómo instalo matlab', '/convenios#matlab'], ['a qué hora sale el bus a el volador', '/intercampus'], ['cuándo son las citas de inscripción', '/info']];
  for (const [pregunta, url] of ENLACES) test(`ayuda: ${pregunta} lleva a ${url}`, () => assert.ok(preguntar(pregunta).enlaces.some((e) => e.url.startsWith(url)), JSON.stringify(preguntar(pregunta).enlaces)));

  test('ayuda: si no entiende, lo dice y sugiere', () => {
    const r = preguntar('zxqw asdf');
    assert.ok(r.texto.length > 10 && r.sugerencias.length >= 3);
  });
});
