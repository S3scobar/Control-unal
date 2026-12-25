// La ficha de /malla: qué pide la materia, qué abre y lo que conviene saber
import { esc } from '../dom.js';
import { textoAvance } from './camino.js';

const ESTADOS = { aprobada: 'Ya la aprobaste.', cursando: 'La estás cursando.' };
const CERRAR = '<button type="button" class="detalle__x" data-cerrar-detalle aria-label="Cerrar detalle"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>';
const fichas = (materias, clase) => `<ul class="fichas">${materias.map((m) => `<li><button type="button" class="ficha-m ficha-m--${clase}" data-ver-materia="${esc(m.codigo)}">${esc(m.nombre)} <small>${esc(m.codigo)}</small></button></li>`).join('')}</ul>`;
const etiquetas = (textos) => `<ul class="etiquetas">${textos.filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
const cabeza = (codigo, nombre, datos) => `${CERRAR}<p class="detalle__k">${esc(codigo)}</p><h3 class="detalle__t" tabindex="-1">${esc(nombre)}</h3>${etiquetas(datos)}`;

function bloquePrevias({ materia, previas, cadena }) {
  const avances = (materia.requisitosAvance ?? []).map((r) => `<li>${esc(textoAvance(r))}</li>`).join('');
  const larga = cadena.length > previas.length ? `<p>Contando toda la cadena, son ${cadena.length} materias antes de esta.</p>` : '';
  if (!previas.length && !avances) return '<p>No tiene prerrequisitos.</p>';
  return (previas.length ? fichas(previas, 'previa') : '') + (avances ? `<ul class="puntos">${avances}</ul>` : '') + larga;
}

export function pintarMateria(caja, datos) {
  const { materia: m, siguientes, agrupacion, componente, estado } = datos;
  caja.className = `detalle de--${componente.id}`;
  caja.innerHTML = `${cabeza(`Código ${m.codigo}`, m.nombre, [componente.nombre, `${m.creditos} créditos`, agrupacion.nombre, m.obligatoria ? 'Obligatoria' : 'Optativa', m.obligatoria && m.semestre && `Semestre ${m.semestre}`])}
    ${estado ? `<p class="detalle__e">${ESTADOS[estado]}</p>` : ''}
    <div class="detalle__c">
      <div><h4>Prerrequisitos</h4>${bloquePrevias(datos)}${datos.correquisitos.length ? `<h4>Se cursa a la vez que</h4>${fichas(datos.correquisitos, 'previa')}` : ''}</div>
      <div><h4>Es prerrequisito de</h4>${siguientes.length ? fichas(siguientes, 'abre') : '<p>No es prerrequisito de otra asignatura.</p>'}</div>
      ${m.nota ? `<p>${esc(m.nota)}</p>` : ''}
      ${m.porConfirmar ? `<p class="detalle__q"><b>Dato por confirmar.</b> ${esc(m.porConfirmar)}</p>` : ''}
      ${m.whatsapp ? `<a class="boton" href="${esc(m.whatsapp)}" target="_blank" rel="noopener">Grupo de WhatsApp de la materia</a>` : ''}
    </div>`;
}
export function pintarBolsa(caja, { agrupacion, componente, creditos, libre }) {
  const texto = libre ? `Son ${agrupacion.exigidos} créditos en toda la carrera y los gastas en lo que quieras: materias de otros programas, idiomas, líneas de profundización o posgrado.` : `En esta casilla cursas una asignatura optativa de ${agrupacion.nombre}. El plan pide ${agrupacion.optativos} créditos optativos aquí.`;
  caja.className = `detalle de--${componente.id}`;
  caja.innerHTML = `${cabeza('Casilla de la malla', libre ? 'Libre elección' : `Optativa: ${agrupacion.nombre.replace(/^Optativas (de )?/, '')}`, [componente.nombre, `${creditos} créditos`])}
    <div class="detalle__c"><p>${esc(texto)}</p>${libre ? '' : `<button type="button" class="boton" data-ver-opciones="${esc(agrupacion.id)}">Ver las opciones</button>`}</div>`;
}
