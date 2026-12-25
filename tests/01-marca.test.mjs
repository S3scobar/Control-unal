// MARCA: el logo propio de la web, sus colores, sus letras y los íconos de la app
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, contraste, hay, json, leer, tokens } from './apoyo.mjs';

test('marca: el logo va en SVG de solo trazos, en los colores de la web', () => {
  for (const ruta of ['public/img/marca/horizontal.svg', 'public/img/marca/negativo.svg', 'public/img/marca/principal-sello.svg', 'public/img/marca/simbolo.svg', 'public/img/marca/icono-app.svg', 'public/favicon.svg']) {
    const svg = leer(ruta);
    assert.doesNotMatch(svg, /<text|<image|font-family|<script/, `${ruta}: solo trazos`);
    assert.match(svg, /#e8730c|#ff9a1f/, `${ruta}: lleva el naranja de la marca`);
  }
});

test('marca: la paleta sale del logo', () => {
  const t = tokens();
  const MANUAL = { noche: '#0c1424', marino: '#152341', acento: '#a34a00', cielo: '#bcd3f2', senal: '#ff9a1f', niebla: '#f5f6f9', carbon: '#3c4354' };
  for (const [nombre, hex] of Object.entries(MANUAL)) assert.equal(t.get(nombre)?.toLowerCase(), hex, nombre);
});

test('marca: Traza, la letra propia, para los títulos y Geist para leer', () => {
  const t = tokens();
  assert.match(t.get('f-titulo') ?? '', /^'Traza'/);
  assert.match(t.get('f-texto') ?? '', /^'Geist Sans'/);
  assert.ok(!hay('src/fonts/civil-perfil.woff2'), 'la letra de Civil no viaja a Control');
});

test('color: todo par de texto y fondo cumple WCAG AA', () => {
  const t = tokens();
  const PARES = [
    ['noche', 'niebla'], ['noche', 'blanco'], ['noche', 'senal'], ['noche', 'cielo'], ['noche', 'tenue'], ['gris', 'niebla'], ['gris', 'blanco'], ['carbon', 'niebla'],
    ['blanco', 'noche'], ['blanco', 'marino'], ['blanco', 'hondo'], ['blanco', 'acento'], ['acento', 'blanco'], ['acento', 'niebla'], ['marino', 'niebla'], ['marino', 'tenue'], ['cielo', 'noche'], ['cielo', 'marino'], ['senal', 'noche'], ['senal', 'marino'], ['senal-claro', 'marino'],
    ['exito', 'blanco'], ['peligro', 'blanco'],
  ];
  for (const [a, b] of PARES) {
    const c = contraste(t.get(a), t.get(b));
    assert.ok(c >= 4.5, `${a} sobre ${b}: ${c.toFixed(2)}`);
  }
});

test('íconos: tienen el tamaño que anuncian y el manifest los encuentra', async () => {
  const { default: sharp } = await import('sharp');
  for (const [ruta, ancho, alto] of [['public/apple-touch-icon.png', 180, 180], ['public/img/app/icono-192.png', 192, 192], ['public/img/app/icono-512.png', 512, 512], ['public/img/app/icono-maskable.png', 512, 512], ['public/img/og.jpg', 1200, 630]]) {
    const m = await sharp(join(RAIZ, ruta)).metadata();
    assert.deepEqual([m.width, m.height], [ancho, alto], ruta);
  }
  assert.ok(statSync(join(RAIZ, 'public/img/og.jpg')).size < 300_000);
  const manifiesto = json('public/manifest.webmanifest');
  assert.match(manifiesto.name, /Control/);
  assert.equal(manifiesto.background_color.toLowerCase(), tokens().get('niebla').toLowerCase());
  assert.ok(manifiesto.icons.some((i) => i.purpose === 'maskable'));
  for (const i of manifiesto.icons) assert.ok(hay(`public${i.src}`), i.src);
});

test('barra: los íconos son la variación de Control', () => {
  const barra = leer('src/components/Barra.astro');
  for (const icono of ['gauge', 'target', 'layers', 'route', 'handshake', 'calculator', 'file-text']) {
    assert.ok(barra.includes(`'${icono}'`) && hay(`src/iconos/${icono}.svg`), icono);
  }
});
