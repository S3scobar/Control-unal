// MALLA: los datos del plan coinciden con el Programa Curricular de Ingeniería de Control (PDF de la Facultad de Minas)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json } from './apoyo.mjs';

const datos = () => ({
  asignaturas: json('src/data/malla/asignaturas.json').asignaturas,
  plan: json('src/data/malla/plan.json').semestres,
  ...json('src/data/malla/componentes.json'),
});
const suma = (lista, campo) => lista.reduce((s, x) => s + x[campo], 0);
const CREDITOS_SEMESTRE = [16,18,18,18,18,15,18,15,19,16];
// Copiado del PDF: agrupación → [exigidos, obligatorios, optativos]
const AGRUPACIONES = {'matematicas-probabilidad-estadistica':[31,31,0],'fisica-quimica':[11,11,0],'informatica':[7,7,0],'optativas-fundamentacion':[3,0,3],'basicas-disciplinares':[12,12,0],'sistemas-dinamicos':[12,12,0],'control':[9,9,0],'electronica-telecomunicaciones':[15,15,0],'automatizacion-instrumentacion':[9,9,0],'proyectos-ingenieria':[10,10,0],'optativas-disciplinares':[12,0,12],'trabajo-grado':[6,6,0],'libre':[34,0,34]};
// Cotejados con las tablas del PDF
const REQUISITOS = {'1000004-M':[],'1000008-M':[],'3006829':[],'3009530':[],'1000005-M':['1000004-M'],'1000003-M':['1000008-M'],'1000019-M':['1000004-M','1000008-M'],'3010481':['1000004-M'],'1000006-M':['1000005-M'],'1000007-M':['1000005-M','1000003-M'],'1000017-M':['1000019-M','1000005-M'],'3010435':[],'3010478':['1000019-M'],'3010651':['1000005-M'],'3006905':['1000007-M'],'3006907':['1000005-M','1000003-M'],'3010496':['3010481'],'3007756':[],'3010408':[],'3010421':[],'3010418':['1000017-M','1000007-M'],'3010458':['3010496','3007756'],'3010402':['3010421'],'3007354':['3010421','3010651'],'3010457':['3010458'],'3010483':['3010458'],'3010407':['3010408'],'3007344':['3010402'],'3007357':['3010421','3006829','3010478'],'3010505':['3010483'],'3010494':['3010421','3010483'],'3010400':['3010402'],'3010412':['3010458'],'3010506':['3010505'],'3010491':['3010435','3010483'],'3010439':['3010407'],'3007366':[],'3010679':[],'3007367':[],'3006906':['1000004-M'],'3006935':['3010651'],'3006915':['3010651'],'1000020-M':['1000017-M','1000007-M'],'3008953':['1000006-M','1000007-M'],'1000009-M':[],'3007022':[],'3007309':['3006829'],'3010424':['3010412','3007344'],'3010498':[],'3007595':[],'3007596':['3007595'],'3007597':['3007596'],'3010401':['3007344'],'3010399':['3007344'],'3010509':['3007344'],'3010406':['3007344'],'3009244':['3007344'],'3010539':['3010421'],'3010489':['3010457'],'3010484':['3010457'],'3010493':['3010491'],'3010532':['3010494'],'3006876':['3010458','3010435'],'3009671':['3010491','3010494'],'3006844':['1000020-M','3010458'],'3006850':['1000020-M','3010412'],'3010520':['1000017-M','1000006-M','3006905'],'3010661':['3010520'],'3010662':['3010661'],'3010538':[],'3007814':['1000007-M','3010478'],'3007821':['3010402','3007814'],'3007811':['3010478'],'3007820':['3010402','3007814'],'3007822':['3010402','3007814'],'3006884':['1000006-M','1000003-M'],'3006908':['1000007-M'],'3007187':['1000003-M','3010651'],'3007188':['3007187'],'3006960':['1000019-M','1000007-M'],'3010436':['3010651'],'3007853':['3010435'],'3007744':['3007853'],'3007741':['3007744'],'3007847':['3007853','3006906'],'3010426':['3010435','3006906'],'3010476':['3010426','3010651','3007847'],'3010674':['3010407'],'3010537':['3010407'],'3010668':['3010407'],'3010669':['3010407'],'3010535':['3010439']};
const CORREQUISITOS = {'3010496':['1000007-M'],'3007756':['3010496'],'3010421':['3006905'],'3010424':['3010506'],'3010498':['3010506'],'3010401':['3007354'],'3010538':['3010662']};
const ordenado = (pares) => Object.fromEntries(pares.map(([k, v]) => [k, [...v].sort()]).sort());

test('plan: 171 créditos en 10 semestres, con las sumas del PDF', () => {
  const { plan } = datos();
  assert.deepEqual(plan.map((s) => s.creditos), CREDITOS_SEMESTRE);
  assert.equal(suma(plan, 'creditos'), 171);
});

test('plan: los créditos de cada semestre cuadran con sus materias', () => {
  const { plan, asignaturas } = datos();
  const porCodigo = new Map(asignaturas.map((a) => [a.codigo, a]));
  for (const s of plan) {
    const total = s.items.reduce((t, i) => t + (i.tipo === 'bolsa' ? i.creditos : porCodigo.get(i.codigo).creditos), 0);
    assert.equal(total, s.creditos, `semestre ${s.semestre}`);
    for (const i of s.items) if (i.tipo === 'asignatura') assert.equal(porCodigo.get(i.codigo).semestre, s.semestre, i.codigo);
  }
});

test('componentes: 52 fundamentación, 85 disciplinar y 34 libre elección', () => {
  const { componentes, agrupaciones } = datos();
  assert.deepEqual(componentes.map((c) => c.id), ['fundamentacion', 'disciplinar', 'libre']);
  assert.deepEqual(Object.fromEntries(agrupaciones.map((a) => [a.id, [a.exigidos, a.obligatorios, a.optativos]])), AGRUPACIONES);
  assert.deepEqual(componentes.map((c) => suma(agrupaciones.filter((a) => a.componente === c.id), 'exigidos')), [52,85,34]);
});

test('asignaturas: códigos únicos, agrupación válida y obligatorias que suman lo exigido', () => {
  const { asignaturas, agrupaciones } = datos();
  assert.equal(new Set(asignaturas.map((a) => a.codigo)).size, asignaturas.length);
  for (const a of asignaturas) {
    assert.match(a.codigo, /^\d{7}(-M)?$/);
    assert.ok(a.nombre.length > 4 && a.creditos > 0, a.codigo);
    assert.ok(agrupaciones.some((g) => g.id === a.agrupacion), `${a.codigo}: ${a.agrupacion}`);
  }
  for (const g of agrupaciones) assert.equal(suma(asignaturas.filter((a) => a.obligatoria && a.agrupacion === g.id), 'creditos'), g.obligatorios, g.id);
});

test('prerrequisitos y correquisitos: iguales al PDF, uno por uno', () => {
  const { asignaturas } = datos();
  assert.deepEqual(ordenado(asignaturas.map((a) => [a.codigo, a.prerrequisitos])), ordenado(Object.entries(REQUISITOS)));
  assert.deepEqual(ordenado(asignaturas.filter((a) => a.correquisitos).map((a) => [a.codigo, a.correquisitos])), ordenado(Object.entries(CORREQUISITOS)));
});

test('prerrequisitos: sin ciclos y siempre de un semestre anterior', () => {
  const { asignaturas } = datos();
  const porCodigo = new Map(asignaturas.map((a) => [a.codigo, a]));
  for (const a of asignaturas.filter((x) => x.semestre && x.obligatoria)) for (const p of a.prerrequisitos) assert.ok(porCodigo.get(p).semestre < a.semestre, `${p} → ${a.codigo}`);
  const visitar = (codigo, camino) => { assert.ok(!camino.includes(codigo), `ciclo ${camino} ${codigo}`); porCodigo.get(codigo).prerrequisitos.forEach((p) => visitar(p, [...camino, codigo])); };
  asignaturas.forEach((a) => visitar(a.codigo, []));
});

test('requisitos de avance: los porcentajes del PDF', () => {
  const avance = Object.fromEntries(datos().asignaturas.filter((a) => a.requisitosAvance).map((a) => [a.codigo, a.requisitosAvance.map((r) => `${r.porcentaje} ${r.componente}`).sort()]));
  const grado = ['100 fundamentacion', '80 disciplinar'].sort();
  assert.deepEqual(avance, { '3010408': ['40 fundamentacion'], '3010407': ['20 disciplinar'], '3010439': ['100 fundamentacion', '70 disciplinar'], '3010436': ['70 disciplinar'],
    '3007366': grado, '3010679': grado, '3007367': grado });
});

test('trabajo de grado: también se cumple con práctica o posgrado', () => {
  for (const codigo of ['3007366','3010679','3007367']) assert.equal(datos().asignaturas.find((a) => a.codigo === codigo)?.agrupacion, 'trabajo-grado', codigo);
});
