// ESTILO: color, espaciado, tipografía, radios y movimiento salen de una sola fuente (src/styles/tokens.css)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archivos, hojas, leer, tokens } from './apoyo.mjs';

const px = (v) => Number(/-?\d*\.?\d+/.exec(v)[0]);
const sinVariables = (v) => v.replace(/var\((?:[^()]|\([^()]*\))*\)/g, '');
const escala = (letra) => [...tokens()].filter(([n]) => new RegExp(`^${letra}\\d+$`).test(n)).map(([, v]) => px(v));
/** Recorre todas las declaraciones de las hojas del sitio menos los tokens */
function* declaraciones() {
  for (const h of hojas()) {
    if (h.ruta.endsWith('tokens.css')) continue;
    for (const r of h.reglas) for (const [prop, valor] of r.decl) yield { ...r, prop, valor, donde: `${h.ruta} · ${r.contexto.join(' ')} { ${prop}: ${valor} }` };
  }
}
const cumplen = (filtro, ok, mensaje) => {
  const malas = [...declaraciones()].filter((d) => filtro(d) && !ok(d)).map((d) => d.donde);
  assert.deepEqual(malas, [], `${mensaje}\n${malas.join('\n')}`);
};

test('color: ningún color escrito a mano fuera de los tokens', () => {
  const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|lab)\(/i;
  const malos = hojas().filter((h) => !h.ruta.endsWith('tokens.css') && COLOR.test(h.css.replace(/\/\*[\s\S]*?\*\//g, ''))).map((h) => h.ruta);
  for (const ruta of archivos('src', ['.astro'])) if (/(?:fill|stroke|color|background|stop-color)\s*[=:]\s*["']?\s*(?:#[0-9a-f]{3,8}\b|rgba?\()/i.test(leer(ruta))) malos.push(ruta);
  assert.deepEqual(malos, []);
});

test('espaciado: escala de 4 en 4, creciente', () => {
  const e = escala('e');
  assert.ok(e.length >= 8);
  assert.ok(e.every((n) => n % 4 === 0), `${e}`);
  assert.deepEqual(e, [...e].sort((a, b) => a - b));
});

test('espaciado: márgenes, rellenos y separaciones usan la escala', () => {
  cumplen((d) => /^(margin|padding)(-[\w-]+)?$|^((row|column)-)?gap$/.test(d.prop), (d) => !/(?<![\w-])\d*\.?\d+(px|rem|vw|vh)/.test(sinVariables(d.valor)), 'medidas sueltas:');
});

test('tipografía: tamaños de una escala, nunca por debajo de 14 px', () => {
  const t = escala('t');
  assert.ok(t.length >= 6);
  assert.ok(Math.min(...t) >= 14, `${t}`);
  cumplen((d) => d.prop === 'font-size', (d) => /^var\(--t[\w-]*\)$|^(inherit|100%)$|^\d*\.?\d+em$/.test(d.valor), 'tamaños sueltos:');
  cumplen((d) => d.prop === 'font-family', (d) => /^var\(--f-[\w-]+\)$|^inherit$|^'Traza'$/.test(d.valor), 'fuentes sueltas:');
});

test('forma: radios y capas (z-index) con nombre', () => {
  cumplen((d) => /^border(-[\w-]+)?-radius$|^border-radius$/.test(d.prop), (d) => !/\d(px|rem)/.test(sinVariables(d.valor)), 'radios sueltos:');
  cumplen((d) => d.prop === 'z-index', (d) => /^var\(--z-[\w-]+\)$|^-?[0-3]$/.test(d.valor), 'capas sueltas:');
});

test('movimiento: transiciones cortas, precisas y con curvas propias', () => {
  const t = tokens(), duraciones = [...t].filter(([n]) => /^d\d$/.test(n)).map(([, v]) => px(v));
  assert.ok(duraciones.length >= 2 && Math.max(...duraciones) <= 300, `${duraciones}`);
  for (const curva of ['sal', 'mov']) assert.match(t.get(curva) ?? '', /^cubic-bezier\(/);
  cumplen((d) => d.prop === 'transition', (d) => d.valor === 'none' || (/var\(--d\d\)/.test(d.valor) && !/\ball\b|\d+m?s\b|\bease-in\b/.test(sinVariables(d.valor))), 'transiciones:');
  cumplen((d) => /transform|scale/.test(d.prop), (d) => !/scale\(0\)/.test(d.valor) && d.valor !== '0', 'nada aparece desde la nada:');
});

test('movimiento: el hover solo existe donde hay mouse', () => {
  cumplen((d) => d.contexto.some((c) => /:hover/.test(c)), (d) => d.contexto.some((c) => /@media.*hover: hover/.test(c)), 'hover sin protección:');
});

test('movimiento: quien pide menos movimiento, lo recibe', () => {
  const base = hojas().find((h) => h.ruta.endsWith('base.css'));
  const quieto = base.reglas.filter((r) => r.contexto.some((c) => /prefers-reduced-motion: reduce/.test(c)));
  assert.ok(quieto.some((r) => r.contexto.at(-1).includes('*') && r.decl.some(([p]) => p.startsWith('animation')) && r.decl.some(([p]) => p.startsWith('transition'))));
});

test('gusto: sin texto en degradado, franjas de lado ni sombras duras', () => {
  cumplen((d) => /background-clip/.test(d.prop), (d) => d.valor !== 'text', 'texto en degradado:');
  cumplen((d) => /^border-(left|right|inline-start|inline-end)$/.test(d.prop), (d) => /^(0|none|1px|var\(--hilo\))/.test(d.valor), 'franja lateral:');
  cumplen((d) => d.prop === 'box-shadow', (d) => !/(^|, ?)-?[1-9]\d*px -?[1-9]\d*px 0 (?!\d)/.test(d.valor), 'sombra dura:');
});

test('variables: todas las usadas existen y todos los tokens se usan', () => {
  const definidas = new Set(tokens().keys()), usadas = new Set(), fuentes = archivos('src', ['.css', '.astro', '.js']).map(leer).join('\n');
  for (const m of fuentes.matchAll(/(?<![\w-])--([\w-]+)["']?\s*[:,]/g)) definidas.add(m[1]);
  for (const m of fuentes.matchAll(/var\(--([\w-]+)/g)) usadas.add(m[1]);
  assert.deepEqual([...usadas].filter((u) => !definidas.has(u)), [], 'usadas sin definir');
  const herramientas = archivos('tools', ['.mjs']).map(leer).join('\n');
  assert.deepEqual([...tokens().keys()].filter((t) => !usadas.has(t) && !herramientas.includes(`'${t}'`)), [], 'tokens sin uso');
});

test('redundancia: ninguna clase muerta ni regla repetida', () => {
  const marcado = archivos('src', ['.astro', '.js']).map(leer).join('\n');
  const clases = new Set(hojas().flatMap((h) => h.reglas.flatMap((r) => r.contexto.filter((c) => !c.startsWith('@')).flatMap((c) => [...c.matchAll(/\.([a-z][\w-]*)/gi)].map((m) => m[1])))));
  assert.ok(clases.size > 40);
  const vivas = (c) => marcado.includes(c) || (/--/.test(c) && marcado.includes(`${c.slice(0, c.indexOf('--') + 2)}\${`));
  assert.deepEqual([...clases].filter((c) => !vivas(c)), [], 'clases sin uso');
  const vistas = new Map(), repetidas = [];
  for (const h of hojas()) for (const r of h.reglas) {
    if (r.decl.length < 5) continue;
    const huella = r.decl.map((d) => d.join(':')).sort().join(';');
    if (vistas.has(huella)) repetidas.push(`${vistas.get(huella)} = ${h.ruta} ${r.contexto.at(-1)}`);
    vistas.set(huella, `${h.ruta} ${r.contexto.at(-1)}`);
  }
  assert.deepEqual(repetidas, []);
});
