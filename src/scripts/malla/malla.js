// /malla: seguir el camino de una materia y marcar lo aprobado
import { $, $$ } from '../dom.js';
import { CLAVES, recordar } from '../memoria.js';
import { plano } from '../texto.js';
import { calcularAvance, estadoDeMaterias, leerHistoria } from '../avance/lector.js';
import { asignaturas } from '../../data/malla/asignaturas.json';
import { agrupaciones, componentes } from '../../data/malla/componentes.json';
import { crearMalla } from './camino.js';
import { iniciarCatalogo, verAgrupacion } from './catalogo.js';
import { pintarBolsa, pintarMateria } from './detalle.js';

const malla = crearMalla(asignaturas), rejilla = $('#rejilla'), detalle = $('#detalle');
const casillas = $$('.materia', rejilla);
const grupoDe = (id) => agrupaciones.find((g) => g.id === id), componenteDe = (id) => componentes.find((c) => c.id === id);
let elegida = null; // la casilla o el código que tiene la ficha abierta

/* ---------- Relaciones en color ---------- */
function rolesDe(codigo) {
  const roles = new Map(malla.previas(codigo).map((m) => [m.codigo, 'previa']));
  malla.siguientes(codigo).forEach((m) => roles.set(m.codigo, 'abre'));
  return roles.set(codigo, 'elegida');
}
function marcar(rolDe) {
  const activa = casillas.filter((c) => {
    const rol = rolDe(c);
    if (rol) c.dataset.rol = rol; else delete c.dataset.rol;
    c.setAttribute('aria-pressed', String(rol === 'elegida' && c === elegida));
    return rol;
  }).length > 0;
  rejilla.toggleAttribute('data-marcada', activa);
}
function marcarCasilla(casilla) {
  if (!casilla) return marcar(() => null);
  if (casilla.dataset.bolsa) return marcar((c) => (c === casilla ? 'elegida' : null));
  const roles = rolesDe(casilla.dataset.codigo);
  return marcar((c) => roles.get(c.dataset.codigo));
}

/* ---------- Ficha ---------- */
const direccion = (codigo) => history.replaceState(null, '', codigo ? `#${codigo}` : location.pathname);
function elegir(codigo) {
  const materia = malla.materia(codigo);
  if (!materia) return false;
  const agrupacion = grupoDe(materia.agrupacion);
  elegida = casillas.find((c) => c.dataset.codigo === codigo) ?? null;
  marcarCasilla(elegida);
  pintarMateria(detalle, { materia, agrupacion, componente: componenteDe(agrupacion.componente), previas: malla.previas(codigo), siguientes: malla.siguientes(codigo), cadena: malla.cadena(codigo), correquisitos: (materia.correquisitos ?? []).map(malla.materia), estado: $(`#catalogo [data-codigo="${codigo}"]`)?.dataset.estado });
  detalle.hidden = false;
  detalle.scrollTop = 0;
  direccion(codigo);
  return true;
}
function elegirBolsa(casilla) {
  const agrupacion = grupoDe(casilla.dataset.bolsa);
  elegida = casilla;
  marcarCasilla(casilla);
  pintarBolsa(detalle, { agrupacion, componente: componenteDe(agrupacion.componente), creditos: $('.materia__c', casilla).lastChild.textContent, libre: agrupacion.id === 'libre' });
  detalle.hidden = false;
  direccion(null);
}
function cerrar() {
  const antes = elegida;
  elegida = null;
  detalle.hidden = true;
  marcarCasilla(null);
  direccion(null);
  antes?.focus({ preventScroll: true });
}

rejilla.addEventListener('click', ({ target }) => {
  const casilla = target.closest('.materia');
  if (!casilla) return;
  if (casilla === elegida) cerrar();
  else if (casilla.dataset.bolsa) elegirBolsa(casilla);
  else elegir(casilla.dataset.codigo);
});
rejilla.addEventListener('pointerover', ({ target, pointerType }) => { if (pointerType === 'mouse') marcarCasilla(target.closest('.materia') ?? elegida); });
rejilla.addEventListener('pointerleave', () => marcarCasilla(elegida));
detalle.addEventListener('click', ({ target }) => {
  const { verMateria, verOpciones, cerrarDetalle } = target.closest('button')?.dataset ?? {};
  if (cerrarDetalle !== undefined) cerrar();
  if (verOpciones) { cerrar(); verAgrupacion(verOpciones); }
  if (verMateria && elegir(verMateria)) $('.detalle__t', detalle).focus({ preventScroll: true }); // el botón tocado ya no existe
});
$('#catalogo').addEventListener('click', ({ target }) => elegir(target.closest('[data-ver-materia]')?.dataset.verMateria));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !detalle.hidden && !e.defaultPrevented) cerrar(); });

/* ---------- Lo que ya aprobó ---------- */
function marcarAvance() {
  const guardado = recordar(CLAVES.avance);
  if (typeof guardado?.texto !== 'string') return;
  const historia = leerHistoria(guardado.texto), estados = estadoDeMaterias(historia);
  if (!historia.materias.length) return;
  $$('[data-codigo]').forEach((n) => {
    const estado = estados.get(n.dataset.codigo) ?? estados.get(plano(malla.materia(n.dataset.codigo).nombre));
    if (estado) n.dataset.estado = estado;
  });
  const avance = calcularAvance(historia);
  let libres = avance.componentes.find((c) => c.grupo === 'libre')?.aprobados ?? 0;
  $$('[data-bolsa="libre"]', rejilla).forEach((n) => {
    libres -= Number($('.materia__c', n).lastChild.textContent);
    if (libres >= 0) n.dataset.estado = 'aprobada';
  });
  $('#malla-nombre').textContent = guardado.nombre ? ` de ${guardado.nombre}` : '';
  $('#malla-resumen').textContent = `Has aprobado ${avance.materiasAprobadas} asignaturas (${avance.aprobados} créditos cumplidos). Vas en el ${Math.round(avance.porcentaje)} % de avance general.`;
  $('#malla-sesion').hidden = false;
  $('#malla-invita').hidden = true;
  $$('[data-con-avance]').forEach((n) => { n.hidden = false; });
}
$('#malla-sombra').addEventListener('click', ({ currentTarget: boton }) => {
  const sombrear = boton.getAttribute('aria-pressed') !== 'true';
  boton.setAttribute('aria-pressed', String(sombrear));
  rejilla.toggleAttribute('data-limpia', !sombrear);
});

marcarAvance();
iniciarCatalogo();
const desdeEnlace = () => elegir(location.hash.slice(1));
desdeEnlace();
addEventListener('hashchange', desdeEnlace);
