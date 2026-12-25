// Panel de Lazo. Los datos se piden la primera vez que se abre: la página no carga con ellos.
import { $, $$, quieto } from '../dom.js';
import { CLAVES, yaPaso } from '../memoria.js';

const panel = $('#ayuda'), chat = $('#ayuda-chat'), chips = $('#ayuda-chips'), pregunta = $('#ayuda-pregunta'), abrir = $('#ayuda-abrir'), saludo = $('#saludo');
const BIENVENIDA = { texto: 'Hola, soy Lazo. Pregúntame por materias, prerrequisitos, rutas, convenios o trámites. No soy una fuente oficial ni guardo lo que escribes.', enlaces: [], sugerencias: ['¿Qué prerrequisitos tiene Investigación de Mercados?', 'Materias del semestre 5', '¿Qué grupos estudiantiles hay?'] };
const ESPERA_SALUDO = 1800, DURA_SALUDO = 14_000;
let cerebro;

function cargar() {
  cerebro ??= Promise.all([
    import('./respuestas.js'), import('../../data/sitio.js'), import('../../data/malla/asignaturas.json'), import('../../data/malla/plan.json'),
    import('../../data/malla/componentes.json'), import('../../data/info.json'), import('../../data/convenios/indice.json'),
  ]).then(([{ responder }, { SITIO }, asignaturas, plan, componentes, info, indice]) => {
    const datos = { sitio: SITIO, asignaturas: asignaturas.default.asignaturas, plan: plan.default.semestres, componentes: componentes.default, info: info.default, convenios: indice.default.convenios };
    return (texto) => responder(texto, datos);
  }).catch((error) => { cerebro = undefined; throw error; }); // sin conexión: se puede volver a intentar
  return cerebro;
}

function decir(quien, texto, enlaces = []) {
  const globo = Object.assign(document.createElement('div'), { className: `globo globo--${quien}` });
  globo.append(...texto.split('\n').map((t) => Object.assign(document.createElement('p'), { textContent: t })));
  if (enlaces.length) {
    const lista = Object.assign(document.createElement('p'), { className: 'globo__enlaces' });
    lista.append(...enlaces.map(({ texto: rotulo, url }) => {
      const enlace = Object.assign(document.createElement('a'), { href: url, textContent: rotulo });
      if (/^https?:/.test(url)) { enlace.target = '_blank'; enlace.rel = 'noopener'; }
      return enlace;
    }));
    globo.append(lista);
  }
  chat.append(globo);
  chat.scrollTop = chat.scrollHeight;
}
function contestar({ texto, enlaces, sugerencias }) {
  decir('ayuda', texto, enlaces);
  chips.replaceChildren(...sugerencias.map((s) => Object.assign(document.createElement('button'), { type: 'button', textContent: s })));
}
async function preguntar(texto) {
  if (!texto.trim()) return;
  decir('yo', texto);
  pregunta.value = '';
  try { contestar((await cargar())(texto)); } catch { contestar({ texto: 'No pude cargar los datos. Revisa tu conexión e intenta otra vez.', enlaces: [], sugerencias: [texto] }); }
}

function mostrar(si) {
  panel.hidden = !si;
  abrir.setAttribute('aria-expanded', String(si));
  if (saludo) saludo.hidden = true;
  if (!si) { abrir.focus(); return; }
  if (!chat.childElementCount) contestar(BIENVENIDA);
  cargar().catch(() => { cerebro = undefined; }); // al preguntar se reintenta y ahí se avisa
  pregunta.focus({ preventScroll: true });
}

$$('[data-ayuda]').forEach((b) => b.addEventListener('click', () => mostrar(panel.hidden)));
$('#ayuda-cerrar').addEventListener('click', () => mostrar(false));
$('#ayuda-form').addEventListener('submit', (e) => { e.preventDefault(); preguntar(pregunta.value); });
chips.addEventListener('click', (e) => { if (!e.target.closest('button')) return; chat.focus({ preventScroll: true }); preguntar(e.target.textContent); }); // la sugerencia tocada desaparece
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden && !$('dialog[open]')) { e.preventDefault(); mostrar(false); } });

// Saluda una vez por visita, y solo en el inicio
if (saludo && !yaPaso(CLAVES.saludo)) {
  setTimeout(() => { if (panel.hidden) saludo.hidden = false; }, quieto() ? 0 : ESPERA_SALUDO);
  setTimeout(() => { if (!saludo.matches(':hover, :focus-within')) saludo.hidden = true; }, DURA_SALUDO);
  $('#saludo-cerrar').addEventListener('click', () => { saludo.hidden = true; });
}
