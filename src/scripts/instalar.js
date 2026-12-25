// Instalar la web como app: el navegador lo hace solo donde se puede (Android, Chrome y Edge) y donde no, se abre el paso a paso.
import { equipoDe } from './calculos.js';
import { CLAVES, guardar, olvidar, recordar } from './memoria.js';
import { alTocar, elegir } from './selector.js';

const ventana = document.getElementById('instalar'), seg = ventana.querySelector('[data-seg]'), casa = document.documentElement;
const mio = equipoDe({ ua: navigator.userAgent, plataforma: navigator.platform, toques: navigator.maxTouchPoints });
const pestana = { android: 'android', pc: 'pc' }[mio] ?? (mio === 'en-app' && /Android/.test(navigator.userAgent) ? 'android' : 'iphone');
let oferta; // la que manda el navegador cuando puede instalar por su cuenta

function marcar(si) {
  casa.toggleAttribute('data-instalada', si);
  if (si) guardar(CLAVES.instalada, true); else olvidar(CLAVES.instalada);
}
casa.toggleAttribute('data-instalada', recordar(CLAVES.instalada) === true);
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); oferta = e; marcar(false); }); // si la ofrece, es que no está instalada
addEventListener('appinstalled', () => { oferta = null; marcar(true); });

const ver = (cual) => ventana.querySelectorAll('[data-pasos]').forEach((n) => { n.hidden = !n.dataset.pasos.split(' ').includes(cual); });
alTocar(seg, (v) => ver(v === pestana ? mio : v));

document.addEventListener('click', async (e) => {
  if (!e.target.closest('button[data-instalar], [data-instalar] button')) return;
  if (oferta) {
    const evento = oferta;
    oferta = null; // cada oferta sirve una sola vez
    try { await evento.prompt(); return; } catch { ver(mio); } // no se dejó: abajo se explica cómo
  }
  elegir(seg, pestana);
  ver(mio);
  ventana.showModal();
});
ventana.addEventListener('click', (e) => { if (e.target === ventana || e.target.closest('[data-cerrar]')) ventana.close(); });
document.getElementById('instalar-copiar').addEventListener('click', async (e) => {
  const texto = e.currentTarget.querySelector('span');
  try { await navigator.clipboard.writeText(new URL(import.meta.env.BASE_URL, location.origin).href); texto.textContent = 'Enlace copiado'; } catch { texto.textContent = location.host; }
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', registrar);
// Si no se puede registrar, la web funciona igual: solo no queda copia para ver sin internet
async function registrar() {
  try {
    const primeraVisita = !navigator.serviceWorker.controller;
    await navigator.serviceWorker.register('/sw.js');
    if (!primeraVisita) return;
    const { active } = await navigator.serviceWorker.ready;
    active.postMessage([location.pathname, ...performance.getEntriesByType('resource').map((r) => r.name)]);
  } catch { /* sin copia guardada, la web sigue funcionando con internet */ }
}
