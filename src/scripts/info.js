// /info: un tema a la vez, buscador en todos y calendario según la fecha de hoy
import { $, $$ } from './dom.js';
import { estadoFecha } from './calculos.js';
import { plano } from './texto.js';

const paneles = $$('[data-panel]'), temas = $$('[data-cat]'), buscador = $('#buscar-info'), conteo = $('#conteo-info'), caja = $('#paneles');
const partes = $$('[data-busca]', caja).map((n) => ({ n, texto: plano(n.textContent) }));
let tema = paneles[0].dataset.panel;

/* ---------- Temas ---------- */
function mostrarTema(id) {
  tema = id;
  temas.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.cat === id)));
  paneles.forEach((p) => { p.hidden = p.dataset.panel !== id; });
}
function limpiar() {
  partes.forEach(({ n }) => { n.hidden = false; });
  caja.removeAttribute('data-buscando');
  $('#info-nada').hidden = true;
  conteo.textContent = '';
}
function volver() {
  buscador.value = '';
  limpiar();
}

/* ---------- Buscador ---------- */
// «cancelar» también encuentra «cancelación»: de las palabras largas se busca la raíz
const raiz = (palabra) => (palabra.length > 5 ? palabra.replace(/(?:ar|er|ir|es|s)$/, '') : palabra);
function buscar() {
  const busca = plano(buscador.value).trim();
  limpiar();
  if (busca.length < 2) { mostrarTema(tema); return; }
  caja.dataset.buscando = '';
  temas.forEach((t) => t.setAttribute('aria-pressed', 'false'));
  const raices = busca.split(/\s+/).map(raiz);
  partes.forEach(({ n, texto }) => { n.hidden = !raices.every((r) => texto.includes(r)); });
  paneles.forEach((p) => { p.hidden = !$('[data-busca]:not([hidden])', p); });
  const total = partes.filter(({ n }) => !n.hidden).length;
  $('#info-nada').hidden = total > 0;
  conteo.textContent = total === 1 ? '1 resultado' : `${total} resultados`;
}

/* ---------- Calendario ---------- */
const DIA = 86_400_000, PRONTO = 7, CERCANAS = 3;
const SELLOS = { paso: 'Finalizó', abierto: 'Vigente', viene: 'Próximamente' };
const fechas = $$('.fechas li');
const cumple = (fila, filtro) => !filtro || (filtro === 'paso') === (fila.dataset.estado === 'paso') && fila.dataset.estado !== 'sinfecha';

function filtrarFechas(filtro) {
  $$('[data-cal-filtro]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.calFiltro === filtro)));
  fechas.forEach((f) => { f.hidden = !cumple(f, filtro); });
  $$('[data-cal-grupo]').forEach((g) => { g.hidden = !$('li:not([hidden])', g); });
  $('#cal-nada').hidden = fechas.some((f) => !f.hidden);
}
function fecharFila(fila, hoy) {
  const { inicio, fin } = fila.dataset;
  if (!fin) { fila.dataset.estado = 'sinfecha'; $('[data-sello]', fila).textContent = 'Sin fecha'; $('[data-falta]', fila).textContent = 'Verifica el calendario oficial'; return null; }
  const { estado, texto } = estadoFecha({ inicio, fin }, hoy), dias = Math.round((Date.parse(fin) - Date.parse(hoy)) / DIA);
  const empezo = !inicio || inicio <= hoy, urge = estado !== 'paso' && empezo && dias <= PRONTO;
  fila.dataset.estado = estado;
  fila.toggleAttribute('data-urge', urge);
  $('[data-sello]', fila).textContent = urge ? 'Por vencer' : SELLOS[estado];
  $('[data-falta]', fila).textContent = estado === 'paso' ? '' : texto;
  if (inicio) $('.fechas__b i', fila).style.setProperty('--parte', Math.max(0, Math.min(1, (Date.parse(hoy) - Date.parse(inicio)) / Math.max(DIA, Date.parse(fin) - Date.parse(inicio)))));
  return estado !== 'paso' && empezo ? { dias, actividad: $('b', fila).textContent, hasta: $('.fechas__d > span:last-of-type b', fila).textContent } : null;
}
function pintarCercanas(vivas) {
  const nodo = (tipo, textContent, ...hijos) => { const n = Object.assign(document.createElement(tipo), { textContent }); n.append(...hijos); return n; };
  const primeras = vivas.toSorted((a, b) => a.dias - b.dias).slice(0, CERCANAS);
  $('#cal-cerca').hidden = !primeras.length;
  $('.cerca').replaceChildren(...primeras.map(({ dias, actividad, hasta }) => nodo('li', '', nodo('b', dias, nodo('small', dias === 1 ? 'día' : 'días')), nodo('span', actividad, nodo('small', `Hasta el ${hasta}`)))));
}
function fecharCalendario() {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  pintarCercanas(fechas.map((f) => fecharFila(f, hoy)).filter(Boolean));
  $$('[data-cal-filtro]').forEach((b) => { $('b', b).textContent = fechas.filter((f) => cumple(f, b.dataset.calFiltro)).length; });
}

/* ---------- Enlaces directos: #papa, #que-es-el-papa o #faq-citas-1 ---------- */
function abrirDelEnlace() {
  const destino = document.getElementById(location.hash.slice(1)), panel = destino?.closest('[data-panel]');
  if (!panel) return;
  volver();
  mostrarTema(panel.dataset.panel);
  if (destino.matches('details')) destino.open = true;
  destino.scrollIntoView({ block: 'start' });
}

temas.forEach((t) => t.addEventListener('click', () => {
  volver();
  mostrarTema(t.dataset.cat);
  history.replaceState(null, '', `#${t.dataset.cat}`);
}));
$$('[data-dudas-todas]').forEach((b) => b.addEventListener('click', () => {
  const dudas = $$('details', b.closest('.dudas')), abrir = dudas.some((d) => !d.open);
  dudas.forEach((d) => { d.open = abrir; });
  b.textContent = abrir ? 'Colapsar todas' : 'Expandir todas';
}));
$$('[data-cal-filtro]').forEach((b) => b.addEventListener('click', () => filtrarFechas(b.dataset.calFiltro)));
$('#info-todo').addEventListener('click', () => { volver(); mostrarTema(tema); buscador.focus(); });
buscador.addEventListener('input', buscar);
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.target.closest('input, textarea, [contenteditable]')) return;
  e.preventDefault();
  buscador.focus();
});
addEventListener('hashchange', abrirDelEnlace);

fecharCalendario();
mostrarTema(tema);
abrirDelEnlace();
