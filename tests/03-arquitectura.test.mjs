// ARQUITECTURA: estructura, tamaño, redundancia, dependencias, seguridad y lo que se pidió dejar por fuera
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basename } from 'node:path';
import { archivos, hay, json, leer, lineas } from './apoyo.mjs';

const MAX_LINEAS = 600, MAX_FUNCION = 50, BLOQUE = 8;
const codigo = () => archivos('src', ['.js', '.astro', '.css']);
const guiones = () => archivos('src', ['.js', '.astro']);

test('estructura: cada cosa en su carpeta', () => {
  const ESPERADOS = [
    'src/layouts/Base.astro', 'src/components/Barra.astro', 'src/components/Pie.astro', 'src/components/Letras.astro', 'src/components/Icono.astro',
    'src/data/sitio.js', 'src/data/info.json', 'src/data/intercampus.json', 'src/data/convenios/indice.json',
    'src/data/malla/asignaturas.json', 'src/data/malla/plan.json', 'src/data/malla/componentes.json',
    'src/styles/tokens.css', 'src/styles/base.css', 'src/scripts/calculos.js', 'src/scripts/memoria.js',
    'src/scripts/avance/lector.js', 'src/scripts/malla/camino.js', 'src/scripts/ayuda/respuestas.js',
    ...['index', 'avance', 'malla', 'intercampus', 'convenios', 'herramientas', 'info', '404'].map((p) => `src/pages/${p}.astro`),
    'public/manifest.webmanifest', 'public/sw.js', 'vercel.json', 'README.md', 'LICENSE', 'MARCA.md',
  ];
  assert.deepEqual(ESPERADOS.filter((r) => !hay(r)), []);
});

test('alcance: sin minijuegos ni servidores ajenos', () => {
  const malos = [...codigo(), ...archivos('public', ['.js', '.webmanifest'])].filter((r) => /minijuego|supabase|firebase|ranking|iniciar sesi[oó]n/i.test(leer(r)));
  assert.deepEqual(malos, []);
  assert.ok(!hay('src/pages/minijuegos.astro') && !hay('src/pages/login.astro'));
});

test('limpieza: sin restos de depuración ni prácticas inseguras', () => {
  const malos = guiones().filter((r) => /console\.(log|debug)|\bdebugger\b|\bTODO\b|\bFIXME\b|\beval\(|document\.write|new Function\(/.test(leer(r)));
  assert.deepEqual(malos, []);
});

test('seguridad: ni secretos ni HTML armado sin escapar', () => {
  const todo = [...codigo(), ...archivos('src/data', ['.json'])];
  assert.deepEqual(todo.filter((r) => /sk_live|AIza[\w-]{30}|ghp_\w{20}|-----BEGIN|service_role|eyJhbGciOi/.test(leer(r))), []);
  const sinEscape = archivos('src/scripts', ['.js']).filter((r) => /\.innerHTML\s*=|insertAdjacentHTML/.test(leer(r)) && !/import \{[^}]*\besc\b[^}]*\} from/.test(leer(r)));
  assert.deepEqual(sinEscape, [], 'usan innerHTML sin importar esc');
  const cabeceras = json('vercel.json').headers.flatMap((h) => h.headers.map((x) => x.key));
  for (const c of ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy', 'Strict-Transport-Security']) assert.ok(cabeceras.includes(c), c);
});

test('tamaño: archivos y funciones que caben en la cabeza', () => {
  assert.deepEqual(codigo().filter((r) => lineas(leer(r)) > MAX_LINEAS).map((r) => `${r}: ${lineas(leer(r))}`), []);
  const largas = [];
  for (const ruta of guiones()) {
    const texto = leer(ruta).split('\n');
    texto.forEach((l, i) => {
      const m = /^(\s*)(?:export )?(?:async )?function\*? (\w+)/.exec(l);
      if (!m || /\}\s*$/.test(l)) return;
      const largo = texto.slice(i).findIndex((x) => x.startsWith(`${m[1]}}`));
      if (largo >= MAX_FUNCION) largas.push(`${ruta} ${m[2]}: ${largo + 1}`);
    });
  }
  assert.deepEqual(largas, []);
});

test('redundancia: ningún bloque de código copiado y pegado', () => {
  const vistos = new Map(), copias = new Set();
  for (const ruta of codigo()) {
    const texto = leer(ruta).split('\n').map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i + BLOQUE <= texto.length; i += 1) {
      const trozo = texto.slice(i, i + BLOQUE).join('\n');
      if (trozo.length < 160) continue;
      const antes = vistos.get(trozo);
      if (antes && (antes.ruta !== ruta || i - antes.i >= BLOQUE)) copias.add(`${antes.ruta} ~ ${ruta}: ${texto[i]}`);
      else if (!antes) vistos.set(trozo, { ruta, i });
    }
  }
  assert.deepEqual([...copias], []);
});

test('redundancia: todo archivo y toda dependencia se usan', () => {
  const textos = new Map(archivos('src', ['.js', '.astro', '.css']).map((r) => [r, leer(r)]));
  const nombrado = (nombre, menos) => [...textos].some(([r, t]) => r !== menos && t.includes(nombre));
  const sueltos = archivos('src', ['.js', '.astro', '.css', '.svg', '.json']).filter((r) => !r.startsWith('src/pages/')).filter((r) => {
    const nombre = r.endsWith('.svg') ? basename(r, '.svg') : basename(r);
    return !nombrado(nombre, r) && !/convenios\/[\w-]+\.json$/.test(r);
  });
  assert.deepEqual(sueltos, []);
  const juntos = [...textos.values()].join('\n');
  assert.deepEqual(Object.keys(json('package.json').dependencies).filter((d) => d !== 'astro' && !juntos.includes(d)), []);
});

test('una sola fuente: contactos y enlaces propios viven en src/data/sitio.js', () => {
  const PROPIOS = [/s_escobar__/, /saescobara@/];
  const malos = codigo().filter((r) => r !== 'src/data/sitio.js' && PROPIOS.some((p) => p.test(leer(r))));
  assert.deepEqual(malos, []);
});

test('una sola puerta: solo memoria.js toca localStorage y nadie cuelga cosas de window', () => {
  const guarda = guiones().filter((r) => /\blocalStorage\b|\bsessionStorage\b/.test(leer(r)));
  assert.deepEqual(guarda, ['src/scripts/memoria.js']);
  assert.deepEqual(guiones().filter((r) => /window\.\w+\s*=[^=]/.test(leer(r))), []);
});

test('imágenes: todas las que se piden existen y ninguna sobra', () => {
  const texto = [...archivos('src', ['.js', '.astro', '.css', '.json']), 'public/manifest.webmanifest', 'README.md', 'MARCA.md'].map(leer).join('\n');
  for (const [, ruta] of texto.matchAll(/["'(](\/img\/[\w./-]+\.(?:svg|png|jpg|webp))/g)) assert.ok(hay(`public${ruta}`), ruta);
  const sobran = archivos('public/img', ['.svg', '.png', '.jpg', '.webp']).filter((r) => !texto.includes(basename(r)) && !texto.includes(`'${basename(r).replace(/\.\w+$/, '')}'`));
  assert.deepEqual(sobran, []);
});
