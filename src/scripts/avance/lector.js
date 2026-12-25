// Lee la historia académica copiada del SIA y calcula el avance. Adaptado de la web de Eléctrica al plan 3531.
import { plano } from '../texto.js';

export const CREDITOS_PLAN = 171;
export const COMPONENTES = [
  { clave: 'FUND. OBLIGATORIA', nombre: 'Fundamentación obligatoria', grupo: 'fundamentacion', exigidos: 49 },
  { clave: 'FUND. OPTATIVA', nombre: 'Fundamentación optativa', grupo: 'fundamentacion', exigidos: 3 },
  { clave: 'DISCIPLINAR OBLIGATORIA', nombre: 'Disciplinar obligatoria', grupo: 'disciplinar', exigidos: 67 },
  { clave: 'DISCIPLINAR OPTATIVA', nombre: 'Disciplinar optativa', grupo: 'disciplinar', exigidos: 12 },
  { clave: 'TRABAJO DE GRADO', nombre: 'Trabajo de grado', grupo: 'disciplinar', exigidos: 6 },
  { clave: 'LIBRE ELECCIÓN', nombre: 'Libre elección', grupo: 'libre', exigidos: 34 },
];
const NIVELACION = 'NIVELACIÓN';
const GANADAS = ['APROBADA', 'VALIDADA', 'CONVALIDADA'], CERRADAS = [...GANADAS, 'REPROBADA', 'CANCELADA'];
export const RITMO = { minimo: 6, maximo: 24, inicial: 16 };
const PERIODOS_RECIENTES = 4;

/* ---------- Periodos ---------- */
export const clavePeriodo = (p) => p.anio * 10 + p.num;
export const etiquetaPeriodo = (p) => `${p.anio}-${p.num}S`;
const siguiente = (p) => (p.num >= 2 ? { anio: p.anio + 1, num: 1 } : { anio: p.anio, num: 2 });

/* ---------- Leer ---------- */
function tipologia(texto) {
  const t = plano(texto).toUpperCase().replace(/\s+/g, ' ').trim(), optativa = t.includes('OPTAT');
  if (t.startsWith('NIVELACION')) return NIVELACION;
  if (t.startsWith('LIBRE')) return 'LIBRE ELECCIÓN';
  if (t.startsWith('TRABAJO')) return 'TRABAJO DE GRADO';
  if (t.startsWith('FUND')) return optativa ? 'FUND. OPTATIVA' : 'FUND. OBLIGATORIA';
  if (t.startsWith('DISCIPLINAR')) return optativa ? 'DISCIPLINAR OPTATIVA' : 'DISCIPLINAR OBLIGATORIA';
  return t;
}
const FILA_MATERIA = /\((\d{6,7}(?:-[A-Z0-9]+)?)\)\s+(\d{1,2})\s+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ.\/ ]*?)\s+(\d{4})-(\d)[A-Z]?\s+(Validaci[óo]n\s+por\s+[A-Za-zÁÉÍÓÚáéíóúñ]+|[A-Za-zÁÉÍÓÚáéíóúñ]+(?:\s+[A-Za-zÁÉÍÓÚáéíóúñ]+){0,3}?)(?:\s+(\d(?:[.,]\d)?|\bAP\b))?\s+(APROBADA|REPROBADA|CANCELADA|CONVALIDADA|VALIDADA|INSCRITA|CURSANDO|EN\s+CURSO|[A-ZÁÉÍÓÚ]{4,})/gi;
function leerMaterias(texto) {
  const encabezado = /CALIFICACI[ÓO]N/i.exec(texto);
  let desde = encabezado ? encabezado.index + encabezado[0].length : 0;
  return [...texto.matchAll(FILA_MATERIA)].map((m) => {
    const nombre = texto.slice(desde, m.index).split(/[\t\n\r]/).map((s) => s.trim()).filter(Boolean).at(-1) ?? '';
    desde = m.index + m[0].length;
    const nota = Number.parseFloat((m[7] ?? '').replace(',', '.')); // «AP» es aprobada sin nota
    return {
      nombre: nombre.replace(/\s+/g, ' '), codigo: m[1].toUpperCase(), creditos: Number(m[2]), tipologia: tipologia(m[3]),
      periodo: { anio: Number(m[4]), num: Number(m[5]) }, modalidad: m[6], nota: Number.isNaN(nota) ? null : nota,
      estado: m[8].toUpperCase().replace(/\s+/g, ' '),
    };
  });
}

const FILA_RESUMEN = /(TOTAL ESTUDIANTE|TOTAL|NIVELACI[ÓO]N|DISCIPLINAR OPTATIVA|DISCIPLINAR OBLIGAT\w*|FUND\. OBLIGATORIA|FUND\. OPTATIVA|LIBRE ELECCI[ÓO]N|TRABAJO DE GRADO)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)(?:\s+\d+)?(?!\S)/gi;
function leerResumen(texto) {
  const filas = {};
  for (const [, titulo, exigidos, aprobados, pendientes, inscritos] of texto.matchAll(FILA_RESUMEN)) {
    const clave = /^TOTAL/i.test(titulo) ? titulo.toUpperCase() : tipologia(titulo);
    filas[clave] ??= { exigidos: Number(exigidos), aprobados: Number(aprobados), pendientes: Number(pendientes), inscritos: Number(inscritos) };
  }
  return filas;
}

const MENU_SIA = /^(Datos|Informaci|Mi|Proceso|Buscador|Historia)/i;
function leerNombre(texto) {
  const usuario = (patron) => { const u = patron.exec(texto)?.[1]; return u && !MENU_SIA.test(u) ? u : ''; };
  return usuario(/Logo\s+Universidad\s*\n\s*([a-z0-9._-]+)/i)
    || (/(?:^|\n)\s*(?:Nombre|Estudiante)\s*:?\s*([A-ZÁÉÍÓÚÑa-záéíóúñ ]{6,60})\s*(?:\n|$)/.exec(texto)?.[1] ?? '').trim()
    || usuario(/Portal de Servicios Acad[ée]micos\s*\n\s*([a-z0-9._-]+)/i);
}

export function leerHistoria(original) {
  const texto = String(original ?? '').replace(/\u00a0/g, ' ');
  const materias = leerMaterias(texto), resumen = leerResumen(texto);
  const papa = /(\d[.,]\d{1,2})\s*\(Acumulado\)\s*Pregrado\s*-\s*P\.A\.P\.A/i.exec(texto)?.[1];
  const ingles = materias.some((m) => GANADAS.includes(m.estado) && /ingles|lengua extranjera|suficiencia/.test(plano(m.nombre)));
  return {
    materias, resumen, nombre: leerNombre(texto), papa: papa ? Number(papa.replace(',', '.')) : null,
    esDeLaCarrera: /INGENIERIA DE CONTROL|\b3531\b/i.test(plano(texto)), ingles: ingles || resumen[NIVELACION]?.pendientes === 0,
  };
}

/* ---------- Calcular ---------- */
const sumar = (lista) => lista.reduce((s, m) => s + m.creditos, 0);

/** Créditos aprobados, reprobados y en curso de cada periodo ordinario, en orden */
function porPeriodo(materias) {
  const filas = new Map();
  for (const m of materias) {
    if (plano(m.modalidad) !== 'ordinaria' || m.estado === 'CANCELADA') continue;
    const k = clavePeriodo(m.periodo), antes = filas.get(k) ?? { periodo: m.periodo, aprobados: 0, reprobados: 0, enCurso: 0 };
    const suma = GANADAS.includes(m.estado) ? 'aprobados' : m.estado === 'REPROBADA' ? 'reprobados' : 'enCurso';
    filas.set(k, { ...antes, [suma]: antes[suma] + m.creditos });
  }
  return [...filas.entries()].sort((a, b) => a[0] - b[0]).map(([, f]) => f);
}
function ritmoReciente(cerrados) {
  const recientes = cerrados.slice(-PERIODOS_RECIENTES);
  if (!recientes.length) return RITMO.inicial;
  const medio = recientes.reduce((s, f) => s + f.aprobados + f.reprobados, 0) / recientes.length;
  return Math.min(RITMO.maximo, Math.max(RITMO.minimo, Math.round(medio) || RITMO.inicial));
}
/** Lo que ya tiene nota ya pasó: el semestre en curso va después del último cerrado y nunca antes del calendario */
function periodoActual({ enCurso, ultimo, hoy }) {
  const calendario = { anio: hoy.getFullYear(), num: hoy.getMonth() >= 6 ? 2 : 1 };
  if (enCurso && (!ultimo || clavePeriodo(enCurso) > clavePeriodo(ultimo))) return enCurso;
  if (!ultimo) return calendario;
  const sigue = siguiente(ultimo);
  return clavePeriodo(sigue) >= clavePeriodo(calendario) ? sigue : calendario;
}
function proyectar({ desde, inscritos, restante, ritmo }) {
  const pasos = inscritos > 0 ? [{ periodo: desde, creditos: inscritos, tipo: 'curso' }] : [];
  let periodo = inscritos > 0 ? siguiente(desde) : desde;
  for (let falta = restante; falta > 0; falta -= ritmo) {
    pasos.push({ periodo, creditos: Math.min(ritmo, falta), tipo: 'proyectado' });
    periodo = siguiente(periodo);
  }
  return pasos;
}

export function calcularAvance({ materias, resumen }, { hoy = new Date(), ritmo: elegido } = {}) {
  const delPlan = materias.filter((m) => m.tipologia !== NIVELACION);
  const ganadas = [...new Map(delPlan.filter((m) => GANADAS.includes(m.estado)).map((m) => [m.codigo, m])).values()];
  const enCurso = delPlan.filter((m) => !CERRADAS.includes(m.estado));
  const total = resumen.TOTAL ?? resumen['TOTAL ESTUDIANTE'];
  const exigidos = total?.exigidos || CREDITOS_PLAN, aprobados = total?.aprobados ?? sumar(ganadas), inscritos = total?.inscritos ?? sumar(enCurso);
  const pendientes = total?.pendientes ?? Math.max(0, exigidos - aprobados);

  const filas = porPeriodo(delPlan), cerrados = filas.filter((f) => !f.enCurso), ultimo = cerrados.at(-1)?.periodo;
  const ritmoCalculado = ritmoReciente(cerrados), ritmo = elegido || ritmoCalculado;
  const actual = periodoActual({ enCurso: enCurso[0]?.periodo, ultimo, hoy });
  const historial = filas.filter((f) => clavePeriodo(f.periodo) < clavePeriodo(actual));
  const proyeccion = proyectar({ desde: actual, inscritos, restante: Math.max(0, pendientes - inscritos), ritmo });
  return {
    exigidos, aprobados, inscritos, pendientes, ritmo, ritmoCalculado, historial, proyeccion,
    graduacion: proyeccion.at(-1)?.periodo ?? ultimo ?? actual,
    materiasAprobadas: ganadas.length, semestresCursados: historial.length,
    porcentaje: Math.round((aprobados / exigidos) * 1000) / 10, nivel: Math.max(1, Math.min(100, Math.floor((aprobados / exigidos) * 100))),
    completo: pendientes === 0,
    componentes: COMPONENTES.map((c) => {
      const suya = (m) => m.tipologia === c.clave, r = resumen[c.clave];
      return { ...c, exigidos: r?.exigidos ?? c.exigidos, aprobados: r?.aprobados ?? sumar(ganadas.filter(suya)), inscritos: r?.inscritos ?? sumar(enCurso.filter(suya)) };
    }),
  };
}

/** Estado de cada materia para pintarla en la malla: Map(código o nombre → 'aprobada' | 'cursando') */
export function estadoDeMaterias({ materias }) {
  const estados = new Map();
  for (const m of materias) {
    const estado = GANADAS.includes(m.estado) ? 'aprobada' : CERRADAS.includes(m.estado) ? null : 'cursando';
    if (!estado) continue;
    for (const clave of [m.codigo, plano(m.nombre)]) if (estados.get(clave) !== 'aprobada') estados.set(clave, estado);
  }
  return estados;
}
