/* Service worker: hace instalable la web y deja ver lo último guardado sin internet. Cómo lo hace:
   lo pedido hace menos de 5 minutos sale de la copia; lo demás va a la red y, si no hay, se usa la última copia.
   Al recargar se pide todo de nuevo. No toca nada de otros dominios. */
const CACHE = 'control-v2';
const RECIENTE = 5 * 60 * 1000;
const MAXIMO = 150; // cada versión publicada trae archivos con otro nombre: los más viejos se van
let recargadoEn = 0;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const claves = await caches.keys();
  await Promise.all(claves.filter((c) => c.startsWith('control-') && c !== CACHE).map((c) => caches.delete(c)));
  await self.clients.claim();
})()));

// Guarda la respuesta con la hora de este dispositivo (la del servidor puede no coincidir)
async function guardar(peticion, respuesta) {
  const cabeceras = new Headers(respuesta.headers);
  cabeceras.delete('content-encoding');
  cabeceras.delete('content-length');
  cabeceras.set('x-guardada', Date.now());
  const cuerpo = await respuesta.blob();
  const cache = await caches.open(CACHE);
  await cache.put(peticion, new Response(cuerpo, { status: respuesta.status, headers: cabeceras }));
  const claves = await cache.keys();
  await Promise.all(claves.slice(0, Math.max(0, claves.length - MAXIMO)).map((k) => cache.delete(k)));
}

// En la primera visita la página carga antes que este archivo: ella dice qué usó para guardarlo también
async function guardarPrimeraVisita(direcciones) {
  const propias = direcciones.filter((d) => typeof d === 'string' && new URL(d, location.origin).origin === location.origin);
  await Promise.all(propias.map(async (d) => {
    const respuesta = await fetch(d);
    if (respuesta.status === 200) await guardar(d, respuesta);
  }));
}
self.addEventListener('message', (e) => { if (Array.isArray(e.data)) e.waitUntil(guardarPrimeraVisita(e.data).catch(() => {})); });

self.addEventListener('fetch', (e) => {
  const peticion = e.request;
  // El intercampus viene de la web de Minas: se guarda también para verlo sin internet
  const propia = new URL(peticion.url).origin === location.origin || peticion.url.startsWith('https://ingenieria-de-minas-y-metalurgia.github.io/Minas/');
  if (peticion.method !== 'GET' || !propia) return;
  if (peticion.mode === 'navigate' && ['reload', 'no-cache'].includes(peticion.cache)) recargadoEn = Date.now();

  e.respondWith((async () => {
    const guardada = await caches.match(peticion);
    const hora = Number(guardada?.headers.get('x-guardada'));
    if (hora > recargadoEn && Date.now() - hora < RECIENTE) return guardada;
    try {
      const respuesta = await fetch(peticion);
      if (respuesta.status === 200 && (respuesta.type === 'basic' || respuesta.type === 'cors')) e.waitUntil(guardar(peticion, respuesta.clone()).catch(() => {}));
      return respuesta;
    } catch (error) {
      const copia = guardada || (await caches.match(peticion, { ignoreSearch: true })) || (peticion.mode === 'navigate' && (await caches.match('/')));
      if (copia) return copia;
      throw error;
    }
  })());
});
