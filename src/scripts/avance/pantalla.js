// Dibuja la pantalla de Mi avance. Lo que viene del SIA pasa por esc() antes de entrar al HTML.
import { $, $$, esc } from '../dom.js';
import { RITMO, clavePeriodo, etiquetaPeriodo } from './lector.js';

const ETAPAS = [[0, 'Apenas comienzas'], [10, 'Fundamentación en marcha'], [25, 'Entrando a lo disciplinar'], [45, 'Mitad de la carrera'], [65, 'Tramo profesional'], [85, 'A un paso del grado'], [100, 'Plan completo']];
const PESTANAS = [['ruta', 'Ruta'], ['misiones', 'Misiones'], ['bitacora', 'Bitácora']];
const numero = (n, decimales = 0) => Number(n).toLocaleString('es-CO', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
const creditos = (n) => `${n} ${n === 1 ? 'crédito' : 'créditos'}`;
const etapa = (nivel) => ETAPAS.findLast(([desde]) => nivel >= desde)[1];
const parte = (n, total) => (total ? Math.min(100, (n / total) * 100) : 0);

/* ---------- Bloques ---------- */
function cabecera({ avance, historia, nombre }) {
  const a = avance.aprobados, faltan = Math.max(1, Math.ceil(((avance.nivel + 1) * avance.exigidos) / 100 - 1e-9) - a);
  return `<section class="tablon" aria-label="Resumen de tu avance">
    <p class="tablon__p"><b>${numero(avance.porcentaje, 1)}</b><span>% de la carrera</span></p>
    <div class="tablon__d">
      <label class="tablon__n"><span>Tu nombre</span><input id="nombre-jugador" type="text" maxlength="40" autocomplete="off" value="${esc(nombre)}" placeholder="Escribe tu nombre"></label>
      <h2 class="sub">${etapa(avance.nivel)}</h2>
      <p class="tablon__c"><b>${a}</b> de ${avance.exigidos} créditos aprobados</p>
      <div class="barrido" aria-hidden="true"><i style="--parte:${parte(a, avance.exigidos)}%"></i><i class="barrido__curso" style="--parte:${parte(avance.inscritos, avance.exigidos)}%"></i></div>
      <p>${avance.completo ? 'Ya tienes todos los créditos del plan. Revisa los trámites de grado con el Área Curricular.' : `Nivel ${avance.nivel}. Te ${faltan === 1 ? 'falta' : 'faltan'} ${creditos(faltan)} para el nivel ${avance.nivel + 1}.`}</p>
      <p>${historia.ingles ? 'El requisito de inglés aparece cumplido.' : 'El requisito de inglés no aparece cumplido todavía.'}</p>
      ${historia.esDeLaCarrera ? '' : '<p class="tablon__ojo">Esta historia no dice Ingeniería de Control (3531). Los totales pueden no coincidir con tu plan.</p>'}
      <button type="button" class="boton boton--claro" id="compartir"><span aria-live="polite">Copiar mi resumen</span></button>
    </div></section>`;
}
function cifras({ avance, historia }) {
  const datos = [['Por cursar', avance.pendientes], ['Inscritos ahora', avance.inscritos], ['PAPA', historia.papa === null ? 'Sin dato' : numero(historia.papa, 1)], ['Materias aprobadas', avance.materiasAprobadas], ['Semestres cursados', avance.semestresCursados]];
  return `<dl class="datos">${datos.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
function entrega(avance) {
  return `<section class="entrega" ${avance.completo ? 'hidden' : ''} aria-label="Graduación estimada">
    <div aria-live="polite"><h2 class="entrega__t">Graduación estimada</h2><p class="entrega__p" id="entrega-periodo"></p><p id="entrega-texto"></p></div>
    <div><label for="ritmo">¿Y si metes otro número de créditos? <output id="ritmo-valor" for="ritmo"></output></label>
      <input id="ritmo" type="range" min="${RITMO.minimo}" max="${RITMO.maximo}" step="1" value="${avance.ritmo}">
      <button type="button" class="enlace" id="ritmo-mio">Volver a mi ritmo de ${avance.ritmoCalculado} créditos</button>
      <p class="entrega__n">Es una cuenta de créditos. No mira cupos, prerrequisitos ni materias que solo abren un semestre.</p></div></section>`;
}
function columna({ periodo, creditos: ganados = 0, aprobados = ganados, reprobados = 0, enCurso = 0, tipo = 'hecho' }, tope) {
  const total = aprobados + reprobados + enCurso, que = { hecho: 'cursado', curso: 'en curso', proyectado: 'proyección' }[tipo];
  return `<li class="torre torre--${tipo}"><span class="torre__c">${total}</span><span class="torre__b" aria-hidden="true">${reprobados ? `<i class="torre__mal" style="--parte:${parte(reprobados, tope)}%"></i>` : ''}<i style="--parte:${parte(aprobados + enCurso, tope)}%"></i></span><b>${esc(etiquetaPeriodo(periodo))}</b><span class="torre__q">${que}${reprobados ? `, ${reprobados} perdidos` : ''}</span></li>`;
}
function mision(c) {
  const falta = Math.max(0, c.exigidos - c.aprobados);
  return `<li class="mision mision--${c.grupo}"><p class="mision__t"><b>${c.nombre}</b><span>${falta ? `Faltan ${falta}` : 'Completo'}</span></p>
    <div class="barrido" aria-hidden="true"><i style="--parte:${parte(c.aprobados, c.exigidos)}%"></i><i class="barrido__curso" style="--parte:${parte(Math.min(c.inscritos, falta), c.exigidos)}%"></i></div>
    <p>${c.aprobados} de ${c.exigidos} créditos${c.inscritos ? `, y ${c.inscritos} inscritos` : ''}</p></li>`;
}
function bitacora({ materias }) {
  if (!materias.length) return '<p>Tu historia trae el resumen de créditos, pero ninguna materia. Copia la página completa del SIA para verlas aquí.</p>';
  const filas = materias.toSorted((a, b) => clavePeriodo(b.periodo) - clavePeriodo(a.periodo));
  return `<div class="bitacora" tabindex="0" role="region" aria-label="Materias de tu historia"><table><thead><tr><th scope="col">Materia</th><th scope="col">Créditos</th><th scope="col">Periodo</th><th scope="col">Nota</th></tr></thead><tbody>
    ${filas.map((m) => `<tr${m.estado === 'REPROBADA' ? ' class="bitacora__mal"' : ''}><th scope="row">${esc(m.nombre)}<small>${esc(m.codigo)}</small></th><td>${m.creditos}</td><td>${esc(etiquetaPeriodo(m.periodo))}</td><td><b>${m.nota === null ? 'Sin nota' : numero(m.nota, 1)}</b><small>${esc(m.estado.toLowerCase())}</small></td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- Pestañas ---------- */
function pestanas({ historia, avance }) {
  const cuerpos = { ruta: '<ol class="ruta-semestres" id="ruta-semestres" tabindex="0" aria-label="Créditos por semestre"></ol>', misiones: `<ul class="misiones">${avance.componentes.map(mision).join('')}</ul>`, bitacora: bitacora(historia) };
  return `<div class="filtros tabs" role="tablist" aria-label="Detalle de tu avance">${PESTANAS.map(([id, t], i) => `<button type="button" class="filtro" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${t}</button>`).join('')}</div>
    ${PESTANAS.map(([id], i) => `<div class="panel-avance" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" ${i ? 'hidden' : ''}>${cuerpos[id]}</div>`).join('')}`;
}
function conectarPestanas(caja) {
  const tabs = $$('[role=tab]', caja);
  const elegir = (i) => tabs.forEach((t, j) => {
    t.setAttribute('aria-selected', String(i === j));
    t.tabIndex = i === j ? 0 : -1;
    $(`#${t.getAttribute('aria-controls')}`).hidden = i !== j;
  });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => elegir(i));
    t.addEventListener('keydown', ({ key }) => {
      const paso = { ArrowRight: 1, ArrowLeft: -1 }[key];
      if (!paso) return;
      const j = (i + paso + tabs.length) % tabs.length;
      elegir(j);
      tabs[j].focus();
    });
  });
}

/* ---------- Lo que se usa afuera ---------- */
/** Vuelve a dibujar solo lo que depende del ritmo, para no quitarle el foco a la regla */
export function pintarProyeccion(caja, avance) {
  const faltan = avance.proyeccion.length;
  $('#entrega-periodo', caja).textContent = etiquetaPeriodo(avance.graduacion);
  $('#entrega-texto', caja).textContent = `Con ${avance.ritmo} créditos por semestre te ${faltan === 1 ? 'queda 1 semestre' : `quedan ${faltan} semestres`}${avance.inscritos ? ', contando el actual' : ''}.`;
  $('#ritmo-valor', caja).textContent = avance.ritmo;
  $('#ritmo', caja).value = avance.ritmo;
  $('#ritmo-mio', caja).hidden = avance.ritmo === avance.ritmoCalculado;
  const columnas = [...avance.historial, ...avance.proyeccion], tope = Math.max(RITMO.maximo, ...columnas.map((c) => c.creditos ?? c.aprobados + c.reprobados + c.enCurso));
  $('#ruta-semestres', caja).innerHTML = columnas.map((c) => columna(c, tope)).join('');
}
export function pintarTodo(caja, datos) {
  caja.innerHTML = cabecera(datos) + cifras(datos) + entrega(datos.avance) + pestanas(datos);
  pintarProyeccion(caja, datos.avance);
  conectarPestanas(caja);
}
export function resumen({ nombre, avance, historia }) {
  const papa = historia.papa === null ? '' : `\nPAPA: ${numero(historia.papa, 1)}`;
  return `${nombre || 'Mi avance'} en Ingeniería de Control, UNAL Medellín\n${etapa(avance.nivel)}: ${avance.aprobados} de ${avance.exigidos} créditos (${numero(avance.porcentaje, 1)} %)${papa}\nHaz el tuyo en ${new URL('/avance', location.origin).href}`;
}
