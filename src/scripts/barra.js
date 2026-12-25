// Menú «Más» del celular y respuesta inmediata al cambiar de página: la pestaña se mueve y, si tarda, sale un esqueleto.
import { $, $$, quieto } from './dom.js';

const mas = $('#mas'), panel = $('#barra-mas');
function abrirMas(si) {
  mas.setAttribute('aria-expanded', String(si));
  panel.toggleAttribute('data-abierto', si);
}
mas.addEventListener('click', () => abrirMas(mas.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || mas.getAttribute('aria-expanded') !== 'true') return;
  abrirMas(false);
  mas.focus();
});
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.barra__tabs')) abrirMas(false); });

const ESPERA_ESQUELETO = 120, LIMITE_ESQUELETO = 10_000;
const fondo = $('.tab__fondo'), casa = fondo?.parentElement;
const limpia = (ruta) => ruta.replace(/(index)?\.html$/, '').replace(/(.)\/$/, '$1');
let esqueleto, espera, limite;

function quitar() {
  clearTimeout(espera); clearTimeout(limite);
  esqueleto?.remove();
  if (fondo && fondo.parentElement !== casa) casa.prepend(fondo);
}
function mudar(tab) {
  const antes = fondo.getBoundingClientRect();
  tab.prepend(fondo);
  const ahora = fondo.getBoundingClientRect();
  if (quieto() || !ahora.width || !antes.width) return;
  fondo.animate([{ transform: `translate(${antes.left - ahora.left}px, ${antes.top - ahora.top}px) scaleX(${antes.width / ahora.width})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }],
    { duration: 280, easing: 'cubic-bezier(.77, 0, .175, 1)' });
}
function mostrarEsqueleto() {
  esqueleto = Object.assign(document.createElement('div'), { className: 'transito', ariaHidden: 'true' });
  const caja = Object.assign(document.createElement('div'), { className: 'ancho' });
  caja.append(...Array.from({ length: 4 }, () => document.createElement('i')));
  esqueleto.append(caja);
  document.body.append(esqueleto);
}
document.addEventListener('click', (e) => {
  const enlace = e.target.closest?.('a[href]');
  if (!enlace || e.defaultPrevented || enlace.target || enlace.hasAttribute('download') || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const url = new URL(enlace.href), destino = limpia(url.pathname);
  if (url.origin !== location.origin || destino === limpia(location.pathname)) return;
  quitar();
  const tab = $$('.tab').find((t) => limpia(t.pathname) === destino);
  if (fondo && tab) mudar(tab);
  espera = setTimeout(mostrarEsqueleto, ESPERA_ESQUELETO);
  limite = setTimeout(quitar, LIMITE_ESQUELETO); // si la navegación se cancela, la página vuelve a quedar usable
});
addEventListener('pageshow', quitar); // al volver con «atrás»
