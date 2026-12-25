// «Asignaturas por componente»: componente, agrupación, tipo, búsqueda y páginas de 12
import { $, $$, esc } from '../dom.js';
import { plano } from '../texto.js';
import { agrupaciones } from '../../data/malla/componentes.json';

const POR_PAGINA = 12;
const TIPOS = [['todas', 'Todas'], ['obligatorias', 'Obligatorias'], ['optativas', 'Optativas']];
const VACIO = { libre: 'El componente de libre elección no tiene asignaturas fijas: se cursa en las casillas «Libre elección» de la malla.', busca: 'No encontramos esa materia. Prueba con otra palabra o con el código.' };
const tarjetas = $$('#catalogo li[data-codigo]').map((n) => ({ n, texto: plano(n.textContent), ...n.dataset, obligatoria: 'obligatoria' in n.dataset }));
const buscador = $('#buscar-materia'), pestanas = $$('.pestana');
let vista = { componente: pestanas[0].dataset.componente, agrupacion: '', tipo: 'todas', pagina: 1 };

const suma = (grupos, campo) => grupos.reduce((s, g) => s + g[campo], 0);
const delComponente = () => agrupaciones.filter((g) => g.componente === vista.componente);
const pildora = (id, nombre, activa) => `<button type="button" class="filtro" data-agrupa="${esc(id)}" aria-pressed="${activa}">${esc(nombre)}</button>`;

function elegibles(busca) {
  if (busca) return tarjetas.filter((t) => t.texto.includes(busca));
  return tarjetas.filter((t) => t.componente === vista.componente && (!vista.agrupacion || t.agrupacion === vista.agrupacion));
}
function pintarResumen(lista) {
  const grupos = delComponente().filter((g) => !vista.agrupacion || g.id === vista.agrupacion);
  const nombre = vista.agrupacion ? grupos[0].nombre : 'Todo el componente', ambas = lista.some((t) => t.obligatoria) && lista.some((t) => !t.obligatoria);
  const tipos = ambas ? `<span class="tipos" role="group" aria-label="Tipo de asignatura">${TIPOS.map(([id, t]) => `<button type="button" data-tipo="${id}" aria-pressed="${vista.tipo === id}">${t}</button>`).join('')}</span>` : '';
  $('#resumen').innerHTML = `<span><b>${esc(nombre)}</b>, créditos exigidos: <b>${suma(grupos, 'exigidos')}</b></span><span class="resumen__o">Obligatorios: ${suma(grupos, 'obligatorios')}</span><span class="resumen__p">Optativos: ${suma(grupos, 'optativos')}</span>${tipos}`;
}
function pintarPaginas(total, inicio, enPagina) {
  const paginas = Math.ceil(total / POR_PAGINA), boton = (n, texto, etiqueta, extra = '') => `<button type="button" data-pagina="${n}" aria-label="${etiqueta}" ${extra}>${texto}</button>`;
  const numeros = Array.from({ length: paginas }, (_, i) => boton(i + 1, i + 1, `Página ${i + 1}`, i + 1 === vista.pagina ? 'aria-current="page"' : '')).join('');
  $('#paginacion').innerHTML = total ? `${paginas > 1 ? boton(vista.pagina - 1, '‹', 'Página anterior', vista.pagina === 1 ? 'disabled' : '') + numeros + boton(vista.pagina + 1, '›', 'Página siguiente', vista.pagina === paginas ? 'disabled' : '') : ''}<p>Mostrando ${inicio + 1}–${inicio + enPagina} de ${total} asignaturas</p>` : '';
}
function pintar() {
  const busca = plano(buscador.value).trim(), lista = elegibles(busca);
  const filtradas = busca || vista.tipo === 'todas' ? lista : lista.filter((t) => t.obligatoria === (vista.tipo === 'obligatorias'));
  const inicio = (vista.pagina - 1) * POR_PAGINA, pagina = new Set(filtradas.slice(inicio, inicio + POR_PAGINA));
  tarjetas.forEach((t) => { t.n.hidden = !pagina.has(t); });
  pestanas.forEach((p) => p.setAttribute('aria-pressed', String(!busca && p.dataset.componente === vista.componente)));
  const grupos = delComponente();
  $('#agrupaciones').innerHTML = busca || grupos.length < 2 ? '' : pildora('', 'Todas', !vista.agrupacion) + grupos.map((g) => pildora(g.id, g.nombre, g.id === vista.agrupacion)).join('');
  $('#resumen').hidden = Boolean(busca);
  pintarResumen(lista);
  pintarPaginas(filtradas.length, inicio, pagina.size);
  const nada = $('#malla-nada');
  nada.hidden = filtradas.length > 0;
  nada.textContent = busca ? VACIO.busca : VACIO.libre;
}
function cambiar(parche) {
  vista = { ...vista, pagina: 1, ...parche };
  pintar();
}
const alTocar = (caja, campo, accion) => caja.addEventListener('click', ({ target }) => {
  const valor = target.closest('button')?.dataset[campo];
  if (valor === undefined) return;
  accion(valor);
  $(`[data-${campo}="${valor}"]`, caja)?.focus({ preventScroll: true }); // el botón tocado se volvió a dibujar
});

export function verAgrupacion(id) {
  buscador.value = '';
  cambiar({ componente: agrupaciones.find((g) => g.id === id).componente, agrupacion: id, tipo: 'optativas' });
  $('#asignaturas').scrollIntoView();
}
export function iniciarCatalogo() {
  alTocar($('#pestanas'), 'componente', (componente) => { buscador.value = ''; cambiar({ componente, agrupacion: '', tipo: 'todas' }); });
  alTocar($('#agrupaciones'), 'agrupa', (agrupacion) => cambiar({ agrupacion, tipo: 'todas' }));
  alTocar($('#resumen'), 'tipo', (tipo) => cambiar({ tipo }));
  alTocar($('#paginacion'), 'pagina', (n) => { cambiar({ pagina: Number(n) }); $('#asignaturas-t').scrollIntoView(); });
  buscador.addEventListener('input', () => cambiar({}));
  pintar();
}
