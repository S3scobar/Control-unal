// PÁGINAS: el HTML compilado tiene el contenido pedido, la misma navegación en todas y el SEO completo
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { PAGINAS, RAIZ, hay, json, leer } from './apoyo.mjs';

const html = (id) => leer(`dist/${PAGINAS.find((p) => p.id === id).archivo}.html`);
const ENTIDADES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#34;': '"', '&nbsp;': ' ' };
const decodificar = (t) => t.replace(/&(?:amp|lt|gt|quot|#39|#34|nbsp);/g, (e) => ENTIDADES[e]);
const visible = (h) => decodificar(h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const meta = (h, n) => decodificar(new RegExp(`<meta (?:name|property)="${n}" content="([^"]*)"`).exec(h)?.[1] ?? '');
const titulo = (h) => decodificar(/<title>([^<]*)<\/title>/.exec(h)?.[1] ?? '');
const contiene = (texto, partes) => { for (const p of partes) assert.ok(texto.includes(p), `falta «${p}»`); };

describe('navegación', () => {
  test('la misma barra, en el mismo orden y con la pestaña actual marcada, en todas', () => {
    for (const p of PAGINAS) {
      const nav = /<nav[^>]*aria-label="Secciones"[\s\S]*?<\/nav>/.exec(html(p.id))?.[0] ?? '';
      const enlaces = [...nav.matchAll(/<a[^>]*class="[^"]*\btab\b[^"]*"[\s\S]*?<\/a>/g)].map((m) => m[0]);
      assert.deepEqual(enlaces.map((e) => /href="([^"]*)"/.exec(e)[1]), PAGINAS.map((x) => x.ruta), p.id);
      assert.deepEqual(enlaces.map((e) => visible(e).trim()), PAGINAS.map((x) => x.texto), p.id);
      const actual = enlaces.filter((e) => e.includes('aria-current="page"'));
      assert.deepEqual(actual.map((e) => /href="([^"]*)"/.exec(e)[1]), [p.ruta]);
    }
  });
  test('todos los enlaces internos llevan a una página que existe', () => {
    for (const p of PAGINAS) for (const [, ruta] of html(p.id).matchAll(/href="(\/[^"#?]*)/g)) {
      assert.ok(ruta === '/' || hay(`dist${ruta}`) || hay(`dist${ruta}.html`), `${p.id} → ${ruta}`);
    }
  });
  test('cada ancla interna tiene a dónde llegar', () => {
    for (const p of PAGINAS) for (const [, ruta, ancla] of html(p.id).matchAll(/href="(\/[\w-]*)?#([\w-]+)"/g)) {
      const destino = ruta ? PAGINAS.find((x) => x.ruta === ruta) : p;
      assert.match(html(destino.id), new RegExp(`id="${ancla}"`), `${p.id} → ${ruta ?? ''}#${ancla}`);
    }
  });
});

describe('seo y estructura', () => {
  test('título, descripción, canónica y tarjeta social propias de cada página', () => {
    const titulos = new Set(), descripciones = new Set();
    for (const p of PAGINAS) {
      const h = html(p.id), t = titulo(h), d = meta(h, 'description');
      assert.match(h, /<html lang="es/);
      assert.ok(t.length >= 25 && t.length <= 65 && /Control/.test(t), `${p.id}: ${t} (${t.length})`);
      assert.ok(d.length >= 80 && d.length <= 170, `${p.id}: ${d.length}`);
      assert.match(h, new RegExp(`<link rel="canonical" href="https://[^"]+${p.ruta === '/' ? '/' : p.ruta}"`), p.id);
      assert.match(meta(h, 'og:image'), /^https:\/\/.+\/img\/og\.jpg$/);
      assert.equal(meta(h, 'og:title'), t);
      titulos.add(t); descripciones.add(d);
    }
    assert.deepEqual([titulos.size, descripciones.size], [PAGINAS.length, PAGINAS.length]);
  });
  test('un solo h1 y títulos sin saltos de nivel', () => {
    for (const p of PAGINAS) {
      const niveles = [...html(p.id).matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
      assert.equal(niveles.filter((n) => n === 1).length, 1, p.id);
      niveles.reduce((antes, n) => { assert.ok(n <= antes + 1, `${p.id}: h${antes} → h${n}`); return n; }, 1);
    }
  });
  test('datos estructurados: el sitio y el programa', () => {
    const datos = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html('inicio'))[1]);
    const tipos = datos['@graph'].map((n) => n['@type']);
    for (const t of ['WebSite', 'WebPage', 'EducationalOccupationalProgram']) assert.ok(tipos.includes(t), t);
  });
  test('sitemap, robots y 404', () => {
    const mapa = leer('dist/sitemap.xml');
    assert.equal([...mapa.matchAll(/<loc>/g)].length, PAGINAS.length);
    for (const p of PAGINAS) assert.ok(mapa.includes(`${p.ruta}</loc>`), p.ruta);
    assert.match(leer('dist/robots.txt'), /Sitemap: https:\/\/.+\/sitemap\.xml/);
    assert.match(leer('dist/404.html'), /<meta name="robots" content="noindex"/);
  });
  test('imágenes con alt y medidas; pestañas nuevas protegidas', () => {
    for (const p of PAGINAS) {
      for (const [img] of html(p.id).matchAll(/<img[^>]*>/g)) assert.ok(/alt="/.test(img) && /width="/.test(img) && /height="/.test(img), `${p.id}: ${img.slice(0, 120)}`);
      for (const [a] of html(p.id).matchAll(/<a[^>]*target="_blank"[^>]*>/g)) assert.match(a, /rel="[^"]*noopener/, `${p.id}: ${a.slice(0, 120)}`);
    }
  });
  test('peso: páginas livianas', () => {
    for (const p of PAGINAS) assert.ok(statSync(join(RAIZ, `dist/${p.archivo}.html`)).size < 450_000, p.id);
  });
  test('autoría y aviso de que no es oficial', () => {
    for (const p of PAGINAS) {
      assert.match(meta(html(p.id), 'author'), /Santiago Escobar Arias/);
      assert.match(visible(html(p.id)), /[Nn]o es (?:un sitio|una p[aá]gina) oficial/);
    }
  });
});

describe('inicio', () => {
  test('ninguna página repite los créditos de otra carrera', () => { for (const p of PAGINAS) assert.doesNotMatch(visible(html(p.id)) + meta(html(p.id), 'description'), /\b(172|258)\b(?= (cr|Exig)| de Ingenier)/, p.id); });
  test('cuenta qué es el programa con sus cifras', () => contiene(visible(html('inicio')), ['Ingeniería de Control', '171', 'créditos', '10', 'semestres', 'Ingeniero(a) de Control']));
  test('presenta los cuatro frentes de la carrera', () => contiene(visible(html('inicio')), ['Modelamiento', 'Automatización', 'Instrumentación', 'Redes']));
  test('perfil del egresado: las seis áreas de desempeño', () => contiene(visible(html('inicio')), ['Automatización industrial', 'Modelamiento', 'Instrumentación', 'Redes teleinformáticas', 'Proyectos de control', 'Mantenimiento y diagnóstico']));
  test('por qué escogerla: con datos y diciendo de dónde salen', () => contiene(visible(html('inicio')), ['Por qué', '34 créditos', '1997', 'ocho años', 'acreditación', 'ParisTech']));
  test('contacto: quien hizo la web se ofrece a ayudar', () => {
    contiene(visible(html('inicio')), ['Santiago Escobar Arias']);
    contiene(html('inicio'), ['https://www.instagram.com/s_escobar__', 'mailto:saescobara@unal.edu.co']);
  });
  test('semilleros y canales oficiales, sin rastreadores', () => {
    contiene(visible(html('inicio')), ['SInCRo', 'COLIPRÍ', 'UAV', 'DiabeTechMed', 'KALMAN']);
    contiene(html('inicio'), ['mailto:asesorestu_med@unal.edu.co']);
    for (const p of PAGINAS) assert.doesNotMatch(html(p.id), /[?&](?:igsh|dmpr|mode|fqnt|evlk|bqrl|iam)=|s=cl&/, p.id);
  });
});

describe('secciones heredadas de Sistemas', () => {
  test('malla: los 10 semestres, todas las materias y el buscador', () => {
    const h = html('malla');
    for (const a of json('src/data/malla/asignaturas.json').asignaturas) assert.ok(h.includes(a.codigo) && visible(h).includes(a.nombre), a.codigo);
    contiene(h, ['id="rejilla"', 'id="catalogo"', 'id="buscar-materia"', 'id="detalle"']);
  });
  test('rutas: todos los horarios del semestre', () => {
    const texto = visible(html('intercampus')), d = json('src/data/intercampus.json');
    contiene(texto, d.rutas.flatMap((r) => r.franjas.flatMap((f) => f.horarios)));
    contiene(texto, ['Robledo', 'El Volador', 'Río', 'Hospital', 'Suramericana', 'Caribe', d.semestre]);
  });
  test('convenios: los mismos diez de Sistemas, con sus pasos en la página', () => {
    const { convenios } = json('src/data/convenios/indice.json');
    assert.deepEqual(convenios.map((c) => c.id), ['kiro', 'coursera', 'matlab', 'microsoft-365', 'autodesk', 'github-education', 'jetbrains', 'spotify', 'bienestar-auxilios', 'alianzas-estrategicas']);
    const texto = visible(html('convenios'));
    for (const c of convenios) {
      const d = json(`src/data/convenios/${c.id}.json`);
      contiene(texto, [c.nombre, ...d.pasos.map((p) => p.titulo)]);
      assert.match(html('convenios'), new RegExp(`id="${c.id}"`));
    }
  });
  test('información: las mismas guías, preguntas y glosario', () => {
    const texto = visible(html('info')), i = json('src/data/info.json');
    assert.deepEqual(i.categorias.map((c) => c.id), ['calendario', 'solicitudes', 'citas', 'papa', 'creditos', 'corresponsabilidad', 'faq']);
    contiene(texto, [...i.categorias.map((c) => c.nombre), ...i.guias.map((g) => g.titulo), ...i.faq.map((f) => f.pregunta), ...i.glosario.map((g) => g.sigla), ...i.enlaces.map((e) => e.titulo), i.asesoria.correo]);
  });
  test('herramientas: ¿Coroné?, PAPA, unir PDF e imagen a PDF', () => {
    for (const id of ['corone', 'papa', 'unir-pdf', 'imagen-pdf']) assert.match(html('herramientas'), new RegExp(`<details[^>]*id="${id}"`));
  });
  test('avance: explica cómo copiar del SIA y promete privacidad', () => {
    contiene(html('avance'), ['id="historia-texto"', 'id="btn-guardar"', 'id="btn-borrar"', 'id="avance-juego"']);
    assert.match(visible(html('avance')), /no se envía|nunca salen? de tu/i);
  });
  test('nada quedó hablando de Civil ni de Sistemas, salvo las webs hermanas del pie', () => {
    for (const p of PAGINAS) assert.doesNotMatch(visible(html(p.id).replace(/<footer[\s\S]*<\/footer>/, '')), /\bCivil\b|\bViga\b|180 créditos|3530|estudiantes de Sistemas|En Sistemas tu plan|160 créditos/, p.id);
  });
});
