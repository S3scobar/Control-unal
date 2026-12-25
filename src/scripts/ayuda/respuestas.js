// Lo que sabe Lazo: reglas sencillas sobre los datos de la web. No es una inteligencia artificial y no envía nada.
import { crearMalla, textoAvance } from '../malla/camino.js';
import { plano } from '../texto.js';

const SUGERENCIAS = ['¿Qué prerrequisitos tiene Investigación de Mercados?', 'Materias del semestre 5', '¿Qué grupos estudiantiles hay?', '¿A qué hora sale el bus?'];
const respuesta = (texto, enlaces = [], sugerencias = SUGERENCIAS.slice(0, 2)) => ({ texto, enlaces, sugerencias });
const a = (texto, url) => ({ texto, url });
const nombres = (materias) => materias.map((m) => m.nombre).join(', ');
const VACIAS = new Set(['para', 'como', 'donde', 'cuando', 'cual', 'cuales', 'quien', 'tiene', 'puedo', 'hacer', 'esta', 'este', 'sobre', 'materia', 'materias', 'ingenieria', 'semestre', 'creditos', 'despues']);
const palabras = (t) => plano(t).split(/[^a-z0-9]+/).filter((p) => p.length > 3 && !VACIAS.has(p));

/** La materia de la que hablan: por código, por nombre completo o por la mayoría de sus palabras */
function buscarMateria(pregunta, asignaturas) {
  const q = plano(pregunta), dichas = new Set(palabras(pregunta));
  const directa = asignaturas.filter((m) => q.includes(m.codigo.slice(0, 7)) || q.includes(plano(m.nombre))).sort((x, y) => y.nombre.length - x.nombre.length)[0];
  if (directa) return directa;
  const puntos = (m) => { const p = palabras(m.nombre); return p.filter((x) => dichas.has(x)).length / (p.length || 1); };
  const mejor = asignaturas.map((m) => [puntos(m), m]).sort((x, y) => y[0] - x[0])[0];
  return mejor[0] >= 0.5 ? mejor[1] : null;
}

function sobreMateria(q, m, malla) {
  const ver = [a('Verla en la malla', `/malla#${m.codigo}`)], otras = [`¿Qué puedo ver después de ${m.nombre}?`, `¿Qué prerrequisitos tiene ${m.nombre}?`];
  if (/despues|abre|desbloque|sigue|permite/.test(q)) {
    const siguen = malla.siguientes(m.codigo);
    return respuesta(siguen.length ? `Al aprobar ${m.nombre} se te abren: ${nombres(siguen)}.` : `${m.nombre} no es prerrequisito de otra materia del plan.`, ver, otras.slice(1));
  }
  const pide = [nombres(malla.previas(m.codigo)), ...(m.requisitosAvance ?? []).map(textoAvance)].filter(Boolean).join(' y ');
  const junto = (m.correquisitos ?? []).length ? ` Se cursa a la vez que ${nombres(m.correquisitos.map(malla.materia))}.` : '';
  if (/prerr?equisit|requisito|necesit|antes de/.test(q)) return respuesta(`${pide ? `Para ver ${m.nombre} necesitas: ${pide}.` : `${m.nombre} no tiene prerrequisitos.`}${junto}`, ver, otras.slice(0, 1));
  const lugar = m.obligatoria && m.semestre ? `es del semestre ${m.semestre}` : 'es optativa';
  return respuesta(`${m.nombre} (${m.codigo}) tiene ${m.creditos} créditos y ${lugar}. ${pide ? `Pide: ${pide}.` : 'No tiene prerrequisitos.'}`, ver, otras);
}

function sobreSemestre(numero, { plan, asignaturas }) {
  const s = plan.find((x) => x.semestre === numero);
  if (!s) return respuesta(`El plan tiene ${plan.length} semestres. ¿Cuál quieres ver?`, [a('Ver la malla', '/malla')], ['Materias del semestre 1']);
  const items = s.items.map((i) => i.nombre ?? asignaturas.find((m) => m.codigo === i.codigo).nombre);
  return respuesta(`El semestre ${numero} tiene ${s.creditos} créditos: ${items.join(', ')}.`, [a('Ver la malla', '/malla')], numero < plan.length ? [`Materias del semestre ${numero + 1}`] : SUGERENCIAS.slice(0, 1));
}

function sobreOptativas(q, { asignaturas, componentes }) {
  const areas = componentes.agrupaciones.filter((g) => g.optativos && g.id !== 'libre');
  const area = areas.find((g) => palabras(g.nombre).some((p) => !p.startsWith('optativ') && q.includes(p)));
  if (!area) return respuesta(`Las optativas se reparten en: ${areas.map((g) => `${g.nombre} (${g.optativos} créditos)`).join(', ')}. Además tienes 33 créditos de libre elección.`, [a('Ver las optativas', '/malla')], ['Optativas disciplinares']);
  return respuesta(`${area.nombre}: ${nombres(asignaturas.filter((m) => m.agrupacion === area.id && !m.obligatoria))}. El plan pide ${area.optativos} créditos.`, [a('Ver las optativas', '/malla')]);
}

const CONVENIOS = [
  ['matlab', /matlab|simulink/], ['autodesk', /autocad|autodesk|revit/], ['microsoft-365', /office|microsoft|word|excel|powerpoint/], ['coursera', /coursera/], ['github-education', /github/],
  ['jetbrains', /jetbrains|pycharm/], ['spotify', /spotify|musica/], ['kiro', /\bkiro\b|\baws\b/], ['bienestar-auxilios', /auxilio|almuerzo|comida|bienestar|residencia|subsidio/], ['alianzas-estrategicas', /icetex|sapiencia|tiquete|beca/],
];
function sobreConvenios(q, { convenios }) {
  const id = CONVENIOS.find(([, patron]) => patron.test(q))?.[0], c = convenios.find((x) => x.id === id);
  if (c) return respuesta(`${c.nombre}: ${c.resumen}`, [a('Ver los pasos', `/convenios#${c.id}`)], ['¿Qué otros convenios hay?']);
  return respuesta(`Hay ${convenios.length} convenios, beneficios y auxilios: ${convenios.map((x) => x.nombre).join(', ')}.`, [a('Ver convenios', '/convenios')], ['¿Cómo instalo MATLAB?']);
}

function sobreGrupos(q, { sitio }) {
  const uno = sitio.grupos.find((g) => new RegExp(g.buscar).test(q));
  const lista = uno ? [uno] : sitio.grupos;
  return respuesta(lista.map((g) => `${g.nombre}: ${g.texto}`).join('\n'), [a('Ver semilleros en la Facultad', sitio.semilleros)], ['¿Quién me puede ayudar?']);
}

const escribir = ({ autor }) => [a('Escribir al correo', `mailto:${autor.correo}`), a('Abrir su Instagram', autor.instagram.url)];
const ayudante = (q, { sitio: { programa: { contacto }, autor } }) => respuesta(
  `Escríbele a asuntos estudiantiles (${contacto.estudiantes}). La web la hizo ${autor.nombre}, que también te ayuda.`,
  [a('Correo de asuntos estudiantiles', `mailto:${contacto.estudiantes}`), a('Ver contactos', '/#representacion')]);
const guia = (id, texto) => () => respuesta(texto, [a('Leer la guía completa', `/info#${id}`)], ['¿Qué es el PAPA?', '¿Cuándo son las citas de inscripción?']);
const carrera = (q, { sitio: { programa: p } }) => respuesta(`Ingeniería de Control tiene ${p.creditos} créditos en ${p.semestres} semestres: 52 de fundamentación, 85 disciplinares y 34 de libre elección. Código SIA ${p.codigoSia}.`,
  [a('Ver la malla', '/malla')]);

/** En orden: gana la primera regla que reconoce la pregunta */
const REGLAS = [
  [/represent|vocer|quien (me )?(puede )?ayud|quien hizo|santiago|contacto|delegad/, ayudante],
  [/\bbus\b|\bruta|intercampus|\bmetro\b|volador|robledo/, () => respuesta('En Rutas ves la próxima salida entre Robledo, El Volador y Río, y las rutas a las estaciones del metro.', [a('Ver la próxima salida', '/intercampus')])],
  [/convenio|beneficio|descuento/, sobreConvenios], [new RegExp(CONVENIOS.map(([, p]) => p.source).join('|')), sobreConvenios],
  [/sincro|colipri|uav|\bdron|diabet|kalman|semillero|grupos? estudiantil|\bgrupos\b/, sobreGrupos],
  [/optativ|electiv/, sobreOptativas],
  [/\bcitas?\b|dninfoa|inscripcion/, guia('citas', 'La DNINFOA asigna las citas de inscripción en 4 grupos de prelación. Consulta la tuya con tu documento en la página de citaciones.')],
  [/\bpapa\b|p\.a\.p\.a|promedio|\bpappi\b/, guia('papa', 'El PAPA es tu Promedio Académico Ponderado Acumulado: cada nota pesa según sus créditos. Debe quedar en 3.00 o más para no perder el cupo.')],
  [/corresponsab/, guia('corresponsabilidad', 'Las horas de corresponsabilidad son el compromiso de quienes reciben apoyos de Bienestar.')],
  [/calendario|fecha|cuando (empieza|termina|es)/, guia('calendario', 'En el calendario ves qué fechas del semestre ya pasaron, cuáles están abiertas y cuáles vienen.')],
  [/cancel|solicitud|tramite|homolog|reingreso|\bsgs\b/, guia('solicitudes', 'Las solicitudes se radican en el SGS de la Facultad de Minas. En la guía están los pasos y el enlace a cada trámite.')],
  [/bolsa|creditos (adicionales|disponibles)/, guia('creditos', 'Cada materia que inscribes descuenta créditos de tu bolsa. Si cancelas en las fechas sin pérdida, vuelven.')],
  [/\bpdf\b|nota (necesito|me falta)|corone|calculadora/, () => respuesta('En Herramientas calculas la nota que te falta, proyectas tu PAPA, unes PDF y conviertes imágenes.', [a('Abrir herramientas', '/herramientas')])],
  [/avance|cuanto me falta|graduar|grado/, () => respuesta('Pega tu historia del SIA en Mi avance y verás cuántos créditos te faltan y cuándo te gradúas. Todo queda en tu dispositivo.', [a('Ver mi avance', '/avance')])],
  [/creditos|carrera|snies|codigo|cuantos semestres|programa/, carrera],
];

function preguntaFrecuente(pregunta, { info }) {
  const dichas = palabras(pregunta);
  const [puntos, f] = info.faq.map((x) => { const en = plano(x.pregunta + x.respuesta); return [dichas.filter((p) => en.includes(p)).length, x]; }).sort((x, y) => y[0] - x[0])[0];
  return puntos >= 2 ? respuesta(f.respuesta.replace(/<[^>]+>/g, ''), [a('Leer más en Información', `/info#${f.categoria}`)]) : null;
}

export function responder(pregunta, datos) {
  const q = plano(pregunta).trim(), materia = buscarMateria(q, datos.asignaturas);
  if (/^(hola|buenas|hey|que mas|buenos dias)\b/.test(q) && q.length < 25) return respuesta('¡Hola! Pregúntame por materias, prerrequisitos, rutas, convenios o trámites.', [], SUGERENCIAS);
  const semestre = /semestre (\d{1,2})\b|\b(\d{1,2})\s?(?:°|º|mo|to|er|do|vo|no)? semestre/.exec(q);
  if (semestre) return sobreSemestre(Number(semestre[1] ?? semestre[2]), datos);
  if (materia && /prerr?equisit|requisito|necesit|antes de|despues|abre|desbloque|whats?app|creditos/.test(q)) return sobreMateria(q, materia, crearMalla(datos.asignaturas));
  const regla = REGLAS.find(([patron]) => patron.test(q));
  if (regla) return regla[1](q, datos);
  if (materia) return sobreMateria(q, materia, crearMalla(datos.asignaturas));
  return preguntaFrecuente(q, datos) ?? respuesta(`Esa no me la sé. Prueba con una de estas preguntas o escríbele a ${datos.sitio.autor.nombre}.`, escribir(datos.sitio), SUGERENCIAS);
}
