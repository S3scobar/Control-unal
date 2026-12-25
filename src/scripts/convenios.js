// /convenios: filtro por tipo y enlace directo a cada ficha
import { $, $$ } from './dom.js';

const fichas = $$('#lista > details'), filtros = $$('[data-filtro]'), texto = $('#tipo-texto'), general = texto.textContent;

function filtrar(tipo) {
  filtros.forEach((f) => f.setAttribute('aria-pressed', String(f.dataset.filtro === tipo)));
  fichas.forEach((f) => { f.hidden = Boolean(tipo) && f.dataset.tipo !== tipo; });
  texto.textContent = filtros.find((f) => f.dataset.filtro === tipo).dataset.texto ?? general;
}
function abrirDelEnlace() {
  const ficha = fichas.find((f) => f.id === location.hash.slice(1));
  if (!ficha) return;
  filtrar('');
  ficha.open = true;
  ficha.scrollIntoView({ block: 'start' });
}

filtros.forEach((f) => f.addEventListener('click', () => filtrar(f.dataset.filtro)));
fichas.forEach((f) => f.addEventListener('toggle', () => { if (f.open) history.replaceState(null, '', `#${f.id}`); }));
// Con el mismo # en la dirección no hay hashchange: la cinta abre la ficha ella misma
$$('.cinta a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); history.replaceState(null, '', a.hash); abrirDelEnlace(); }));
addEventListener('hashchange', abrirDelEnlace);
abrirDelEnlace();
