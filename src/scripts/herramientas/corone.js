// ¿Coroné?: qué nota hace falta. Las notas se guardan solo en este navegador.
import { notaQueFalta } from '../calculos.js';
import { $, quieto } from '../dom.js';
import { CLAVES, guardar as guardarEn, recordar } from '../memoria.js';

(() => {
  const reducir = quieto();
  const filas = $('#corone-filas');
  const salida = $('#corone-salida');

  /* ---------- Filas ---------- */
  const leerNumero = (v) => {
    const t = String(v ?? '').trim().replace(',', '.');
    return t === '' ? null : Number(t);
  };

  function campo({ clase = '', dato, ejemplo, valor, sufijo }) {
    const caja = Object.assign(document.createElement('label'), { className: `corone__campo${clase}` });
    const entrada = Object.assign(document.createElement('input'), { type: 'text', inputMode: 'decimal', autocomplete: 'off', placeholder: ejemplo, value: valor });
    entrada.dataset[dato] = '';
    caja.append(entrada);
    if (sufijo) caja.append(Object.assign(document.createElement('b'), { textContent: sufijo, ariaHidden: 'true' }));
    return caja;
  }
  function fila(pct = '', nota = '') {
    const li = Object.assign(document.createElement('li'), { className: 'corone__fila' });
    li.append(
      Object.assign(document.createElement('span'), { className: 'corone__num', ariaHidden: 'true' }),
      campo({ dato: 'pct', ejemplo: '20', valor: pct, sufijo: '%' }), campo({ dato: 'nota', ejemplo: '4.0', valor: nota }),
      Object.assign(document.createElement('button'), { className: 'corone__quitar', type: 'button', ariaLabel: 'Quitar esta nota', textContent: '×' }),
    );
    return li;
  }

  function numerar() {
    [...filas.children].forEach((li, i) => {
      li.querySelector('.corone__num').textContent = String(i + 1).padStart(2, '0');
      li.querySelectorAll('input').forEach((inp) => inp.setAttribute('aria-label', `${inp.dataset.pct !== undefined ? 'Porcentaje' : 'Nota'} de la evaluación ${i + 1}`));
    });
  }

  function datos() {
    return [...filas.children].map((li) => ({
      li, pct: leerNumero(li.querySelector('[data-pct]').value), nota: leerNumero(li.querySelector('[data-nota]').value),
    }));
  }

  /* ---------- Cálculo en vivo ---------- */
  function calcular() {
    const lista = datos();
    let peso = 0; let acumulado = 0; let error = '';
    lista.forEach(({ li, pct, nota }) => {
      const malPct = pct !== null && (!Number.isFinite(pct) || pct <= 0 || pct > 100);
      const malNota = nota !== null && (!Number.isFinite(nota) || nota < 0 || nota > 5);
      li.querySelector('[data-pct]').toggleAttribute('aria-invalid', malPct);
      li.querySelector('[data-nota]').toggleAttribute('aria-invalid', malNota);
      if (malPct) error ||= 'Cada porcentaje debe estar entre 1 y 100.';
      if (malNota) error ||= 'Las notas van de 0.0 a 5.0.';
      if (!malPct && !malNota && pct !== null && nota !== null) { peso += pct; acumulado += nota * pct / 100; }
    });
    if (peso > 100.0001) error ||= `Los porcentajes suman ${redondear(peso, 1)} %: no pueden pasar de 100 %.`;
    const minima = leerNumero($('#corone-minima').value);
    const malMinima = minima === null || !Number.isFinite(minima) || minima <= 0 || minima > 5;
    $('#corone-minima').toggleAttribute('aria-invalid', malMinima);
    if (malMinima) error ||= 'La nota para ganar debe estar entre 0.1 y 5.0.';

    $('#corone-evaluado').textContent = `${redondear(peso, 1)} %`;
    $('#corone-acumulado').textContent = acumulado.toFixed(2);
    $('#corone-falta').textContent = `${redondear(Math.max(0, 100 - peso), 1)} %`;
    $('#corone-medidor').style.transform = `scaleX(${Math.min(peso, 100) / 100})`;
    guardar();
    return { peso, acumulado, minima, error };
  }

  const redondear = (n, d) => Number(n.toFixed(d)).toLocaleString('es-CO', { maximumFractionDigits: d });

  /* ---------- Resultado ---------- */
  // La definitiva se aproxima a un decimal: 2.95 cuenta como 3.0
  const aproximar = (n) => Math.round(n * 10 + 1e-9) / 10;

  function resultado({ peso, acumulado, minima }) {
    const falta = 100 - peso;
    if (falta < 0.0001) {
      const final = aproximar(acumulado);
      return final >= minima - 1e-9
        ? { estado: 'fiesta', nota: `Final: ${final.toFixed(1)}`, texto: `¡Coronaste! Ya tienes el 100 % evaluado: ${acumulado.toFixed(2)} se aproxima a ${final.toFixed(1)}.` }
        : { estado: 'triste', nota: `Final: ${final.toFixed(1)}`, texto: `Con todo evaluado (${acumulado.toFixed(2)}) quedas por debajo de ${minima.toFixed(1)}. Habla con tu docente sobre tus opciones.` };
    }
    const n = notaQueFalta({ peso, acumulado, minima });
    const enFalta = `en el ${redondear(falta, 1)} % que falta`;
    const queda = `Te queda el ${redondear(falta, 1)} %.`;
    if (n <= 0) return { estado: 'fiesta', nota: '¡Ya coronaste!', texto: `Aunque saques 0.0 ${enFalta}, pasas. Igual preséntate: suma.` };
    if (n <= 2) return { estado: 'esfuerzo', nota: `Necesitas ${n.toFixed(1)}`, texto: `${queda} Un último esfuerzo y coronas: no lo dejes ir.` };
    if (n < 4) return { estado: 'crack', nota: `Necesitas ${n.toFixed(1)}`, texto: `${queda} Ese reto no es nada para ti.` };
    if (n <= 5) return { estado: 'leyenda', nota: `Necesitas ${n.toFixed(1)}`, texto: `${queda} Modo leyenda activado: toca darlo todo.` };
    return { estado: 'triste', nota: `Necesitarías ${n.toFixed(1)}`, texto: `Ni con 5.0 ${enFalta} alcanza. Habla con tu docente o revisa las fechas de cancelación.` };
  }

  // La cuenta aparece paso a paso antes del resultado
  function lineasCuenta(d) {
    const terminos = datos().filter((x) => x.pct && x.nota !== null).map((x) => `${x.nota.toFixed(1)}×${+(x.pct / 100).toFixed(3)}`);
    return [
      ['Llevas', `${terminos.join(' + ') || '0'} = ${d.acumulado.toFixed(2)}`],
      100 - d.peso > 0.0001
        ? ['Necesitas', `(${(d.minima - 0.05).toFixed(2)} − ${d.acumulado.toFixed(2)}) / ${+((100 - d.peso) / 100).toFixed(3)}`]
        : ['Final', `${d.acumulado.toFixed(2)}, que se aproxima a ${aproximar(d.acumulado).toFixed(1)}`],
    ];
  }

  let corriendo = 0;
  async function ejecutar(e) {
    e?.preventDefault();
    const d = calcular();
    const err = $('#corone-error');
    if (!d.error && d.peso === 0) d.error = 'Agrega al menos una nota con su porcentaje.';
    err.hidden = !d.error;
    err.textContent = d.error || '';
    if (d.error) { filas.querySelector('[aria-invalid]')?.focus(); return; }

    const r = resultado(d);
    const turno = ++corriendo;
    salida.dataset.estado = 'calculando';
    $('#corone-globo').classList.remove('is-visible');
    const consola = $('#corone-consola');
    const lineas = lineasCuenta(d);
    consola.replaceChildren();
    for (const [rotulo, cuenta] of lineas) {
      if (turno !== corriendo) return;
      consola.append(Object.assign(document.createElement('span'), { className: 'c-gris', textContent: rotulo }), ` ${cuenta}\n`);
      if (!reducir) await new Promise((ok) => setTimeout(ok, 160));
    }
    $('#corone-nota').textContent = r.nota;
    $('#corone-texto').textContent = r.texto;
    salida.dataset.estado = r.estado;
    $('#corone-globo').classList.add('is-visible');
    if (matchMedia('(max-width: 900px)').matches) salida.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'center' });
  }

  /* ---------- Guardar en este navegador ---------- */
  function guardar() {
    guardarEn(CLAVES.corone, {
      minima: $('#corone-minima').value,
      filas: [...filas.children].map((li) => [li.querySelector('[data-pct]').value, li.querySelector('[data-nota]').value]),
    });
  }
  function cargar() {
    const g = recordar(CLAVES.corone);
    const lista = Array.isArray(g?.filas) && g.filas.length ? g.filas : [['', ''], ['', ''], ['', '']];
    lista.forEach(([p, n]) => filas.append(fila(p, n)));
    if (g?.minima) $('#corone-minima').value = g.minima;
    numerar();
    calcular();
  }

  /* ---------- Eventos ---------- */
  $('#corone-form').addEventListener('input', () => { calcular(); $('#corone-error').hidden = true; });
  $('#corone-form').addEventListener('submit', ejecutar);
  $('#corone-agregar').addEventListener('click', () => {
    const li = fila();
    filas.append(li);
    numerar();
    li.querySelector('[data-pct]').focus();
  });
  filas.addEventListener('click', (e) => {
    const b = e.target.closest('.corone__quitar');
    if (!b) return;
    const li = b.closest('li');
    if (filas.children.length === 1) { li.querySelectorAll('input').forEach((i) => { i.value = ''; }); }
    else { (li.nextElementSibling || li.previousElementSibling).querySelector('[data-pct]').focus(); li.remove(); }
    numerar();
    calcular();
  });
  // Enter en la nota de la última fila agrega otra (rápido con teclado)
  filas.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-nota]') && e.target.closest('li') === filas.lastElementChild && e.target.value) {
      e.preventDefault();
      $('#corone-agregar').click();
    }
  });

  cargar();
})();
