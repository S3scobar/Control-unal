// Mi avance: guarda en este navegador lo que la persona pega del SIA y lo muestra
import { $ } from '../dom.js';
import { CLAVES, guardar, olvidar, recordar } from '../memoria.js';
import { RITMO, calcularAvance, leerHistoria } from './lector.js';
import { pintarProyeccion, pintarTodo, resumen } from './pantalla.js';

const juego = $('#avance-juego'), entrada = $('#entrada'), texto = $('#historia-texto'), error = $('#entrada-error'), seguro = $('#borrar-seguro');
const NO_SIRVE = 'No reconozco ese texto. Copia toda la página de Historia Académica del SIA, desde tu nombre hasta el final, y pégala otra vez.';
const NO_GUARDA = 'Tu navegador no deja guardar datos, quizá porque estás en modo incógnito. Verás tu avance, pero al cerrar la página se pierde.';
let estado = null;

const ritmoValido = (r) => (Number.isInteger(r) && r >= RITMO.minimo && r <= RITMO.maximo ? r : null);
const avisar = (mensaje) => { error.textContent = mensaje; error.hidden = !mensaje; };
const calcular = () => calcularAvance(estado.historia, { ritmo: estado.ritmo });

/** Cambia lo que se sabe y lo guarda. Devuelve false si el navegador no lo permite */
function actualizar(cambios) {
  estado = { ...estado, ...cambios };
  const { texto: original, nombre, ritmo } = estado;
  return guardar(CLAVES.avance, { texto: original, nombre, ritmo, actualizado: new Date().toISOString() });
}
function abrir({ texto: original, nombre, ritmo }) {
  const historia = leerHistoria(original);
  if (!historia.materias.length && !Object.keys(historia.resumen).length) return false;
  estado = { texto: original, historia, nombre: nombre || historia.nombre, ritmo: ritmoValido(ritmo) };
  pintarTodo(juego, { ...estado, avance: calcular() });
  juego.hidden = false;
  $('#previa').hidden = true;
  $('#btn-borrar').hidden = false;
  entrada.open = false;
  return true;
}
function borrar() {
  olvidar(CLAVES.avance);
  estado = null;
  texto.value = '';
  juego.replaceChildren();
  juego.hidden = true;
  seguro.hidden = true;
  $('#btn-borrar').hidden = true;
  $('#previa').hidden = false;
  entrada.open = true;
  texto.focus();
}
async function compartir(boton) {
  const mensaje = resumen({ ...estado, avance: calcular() }), rotulo = $('span', boton);
  try { await navigator.clipboard.writeText(mensaje); rotulo.textContent = 'Resumen copiado'; } catch { rotulo.textContent = 'No se pudo copiar'; }
}

$('#btn-guardar').addEventListener('click', () => {
  avisar('');
  if (!abrir({ texto: texto.value, ritmo: estado?.ritmo, nombre: estado?.nombre })) { avisar(NO_SIRVE); texto.focus(); return; }
  texto.value = '';
  if (!actualizar({})) { // el aviso vive dentro de la entrada: hay que dejarla abierta para que se vea
    entrada.open = true;
    avisar(NO_GUARDA);
    error.scrollIntoView({ block: 'center' });
    return;
  }
  juego.scrollIntoView({ block: 'start' });
});
$('#btn-borrar').addEventListener('click', () => { seguro.hidden = false; $('#confirmar-borrar').focus(); });
$('#cancelar-borrar').addEventListener('click', () => { seguro.hidden = true; $('#btn-borrar').focus(); });
$('#confirmar-borrar').addEventListener('click', borrar);

juego.addEventListener('input', ({ target }) => {
  if (target.id === 'nombre-jugador') actualizar({ nombre: target.value.trim() });
  if (target.id !== 'ritmo') return;
  actualizar({ ritmo: Number(target.value) });
  pintarProyeccion(juego, calcular());
});
juego.addEventListener('click', ({ target }) => {
  const boton = target.closest('button');
  if (boton?.id === 'compartir') compartir(boton);
  if (boton?.id === 'ritmo-mio') { actualizar({ ritmo: null }); pintarProyeccion(juego, calcular()); $('#ritmo').focus(); }
});

const guardado = recordar(CLAVES.avance);
if (typeof guardado?.texto === 'string') abrir(guardado);
