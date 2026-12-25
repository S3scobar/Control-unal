// Lo que comparten «Unir PDF» e «Imagen y PDF»: revisar archivos, avisar y la ventana de progreso
import { quieto } from '../dom.js';

export const MB = 1024 * 1024;
const MAXIMO_LINEAS = 40, SALIDA_MS = 200;
const TONOS = { ok: 'unir__ok', mal: 'unir__mal', dim: 'unir__dim' };

/** Solo los mensajes de esta clase se muestran tal cual; cualquier otro error sale como uno genérico */
export class Rechazo extends Error {}
export const peso = (b) => (b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / MB).toFixed(1)} MB`);
export const esperar = (ms) => new Promise((r) => { setTimeout(r, ms); });

export function crearRegistro(caja) {
  return (texto, tono) => {
    const p = document.createElement('p');
    if (tono) p.className = TONOS[tono];
    p.textContent = texto; // el nombre del archivo lo escribe la persona: nunca entra como HTML
    caja.append(p);
    while (caja.children.length > MAXIMO_LINEAS) caja.firstElementChild.remove();
    caja.scrollTop = caja.scrollHeight;
  };
}

function buscar(bytes, texto, desde, hasta) {
  const t = [...texto].map((c) => c.charCodeAt(0));
  for (let i = Math.max(0, desde); i <= Math.min(bytes.length, hasta) - t.length; i += 1) {
    if (t.every((c, j) => bytes[i + j] === c)) return i;
  }
  return -1;
}
export function revisarTamano(archivo, maximo) {
  if (!(archivo instanceof File)) throw new Rechazo('no es un archivo');
  if (archivo.size === 0) throw new Rechazo('está vacío');
  if (archivo.size > maximo) throw new Rechazo(`pesa ${peso(archivo.size)} (máximo ${maximo / MB} MB)`);
}
/** Firma real del archivo: no se confía en el nombre ni en el tipo que reporta el navegador */
export function revisarFirmaPdf(bytes) {
  const inicio = buscar(bytes, '%PDF-', 0, 1024);
  const version = inicio >= 0 ? String.fromCharCode(bytes[inicio + 5], bytes[inicio + 6]) : '';
  if (!/^[12]\.$/.test(version)) throw new Rechazo('no es un PDF real (su contenido no empieza como PDF)');
  if (buscar(bytes, '%%EOF', bytes.length - 2048, bytes.length) < 0) throw new Rechazo('está incompleto o dañado (no tiene fin de PDF)');
}

export function recibirArchivos({ zona, entrada, agregar }) {
  const encima = (si) => (e) => { e.preventDefault(); zona.classList.toggle('unir__zona--encima', si); };
  entrada.addEventListener('change', () => { agregar(entrada.files); entrada.value = ''; });
  ['dragenter', 'dragover'].forEach((t) => zona.addEventListener(t, encima(true)));
  ['dragleave', 'drop'].forEach((t) => zona.addEventListener(t, encima(false)));
  zona.addEventListener('drop', (e) => agregar(e.dataTransfer?.files ?? []));
  // Soltar un archivo fuera de la zona no debe abrirlo en la pestaña
  ['dragover', 'drop'].forEach((t) => addEventListener(t, (e) => { if (!zona.contains(e.target)) e.preventDefault(); }));
}

/** El foco sigue al archivo movido, o pasa al vecino si se quitó */
export function seguirFoco(destino, accion, entrada) {
  (destino?.querySelector(`[data-accion="${accion}"]:not(:disabled)`) ?? destino?.querySelector('button:not(:disabled)') ?? entrada).focus();
}

/** Mueve a la vez el texto y la barra de la ventana y la barra de la tarjeta */
export function crearAvance({ rotulo, relleno, progreso }) {
  return (texto, pct) => {
    rotulo.textContent = texto;
    relleno.style.transform = `scaleX(${pct / 100})`;
    progreso.value = pct;
  };
}
/** Ventana de progreso. Mientras se trabaja no se cierra con Esc: el resultado quedaría a medias */
export function crearVentana({ dialogo, trabajando }) {
  dialogo.addEventListener('cancel', (e) => { if (trabajando()) e.preventDefault(); });
  return {
    async cerrar() {
      if (!dialogo.open) return; // con doble Esc el navegador la cierra igual
      dialogo.classList.add('unir__dialogo--saliendo');
      await esperar(quieto() ? 0 : SALIDA_MS);
      dialogo.close();
      dialogo.classList.remove('unir__dialogo--saliendo');
    },
  };
}
