// La galería: el botón detiene las filas; las fotos se piden cuando la sección está por verse
import { $, $$ } from './dom.js';

const cintas = $('[data-cintas]'), boton = $('#vida-pausa');

function iniciar() {
  boton.hidden = false;
  boton.addEventListener('click', () => {
    const quietas = cintas.classList.toggle('cintas--quietas');
    $('span', boton).textContent = quietas ? 'Reanudar las fotos' : 'Pausar las fotos';
  });
  // Las que entran por el lado llegarían en blanco con carga diferida
  const mirar = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    $$('img', cintas).forEach((i) => { i.loading = 'eager'; });
    mirar.disconnect();
  }, { rootMargin: '600px' });
  mirar.observe(cintas);
}

if (cintas) iniciar();
