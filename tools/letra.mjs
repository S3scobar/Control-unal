// Traza: la letra propia de Control. Un solo grosor y esquinas cortadas a 45°, como las pistas de un circuito. Uso: node tools/letra.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import recorte from 'polygon-clipping';

const GROSOR = 104, H = GROSOR / 2, CORTE = 118, AIRE = 46;
const ALTO = 700, EQUIS = 520, COLA = -220, T = ALTO - H, B = H, X = EQUIS - H, MEDIO = 375;
const PLANAS = [0, EQUIS, ALTO, COLA]; // una diagonal que llega a estas alturas se corta en horizontal

/* ---------- Geometría ---------- */
const recto = (a, b) => a[0] === b[0] || a[1] === b[1];
const hacia = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) / l) * Math.min(d, l / 2), p[1] + ((q[1] - p[1]) / l) * Math.min(d, l / 2)]; };
/** Corta en 45° las esquinas de 90°; las diagonales se dejan como vienen */
function cortar(puntos) {
  const cerrado = puntos.length > 2 && String(puntos[0]) === String(puntos.at(-1));
  return puntos.flatMap((p, i) => {
    const a = puntos[i - 1] ?? (cerrado ? puntos.at(-2) : null), c = puntos[i + 1];
    if (!a || !c || !recto(a, p) || !recto(p, c) || (a[0] === p[0]) === (p[0] === c[0])) return [p];
    return [hacia(p, a, CORTE), hacia(p, c, CORTE)];
  }).filter((p, i, todos) => i === 0 || Math.hypot(p[0] - todos[i - 1][0], p[1] - todos[i - 1][1]) > 1); // dos cortes seguidos pueden juntarse
}
const octagono = ([x, y], r = H / Math.cos(Math.PI / 8)) => Array.from({ length: 8 }, (_, i) => {
  const g = Math.PI / 8 + (i * Math.PI) / 4;
  return [x + r * Math.cos(g), y + r * Math.sin(g)];
});
function tramo(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
  const lado = (p) => {
    if (dx && dy && PLANAS.includes(p[1])) { const m = (H * l) / dy; return [[p[0] - m, p[1]], [p[0] + m, p[1]]]; }
    const n = [(-dy / l) * H, (dx / l) * H];
    return [[p[0] + n[0], p[1] + n[1]], [p[0] - n[0], p[1] - n[1]]];
  };
  const [a1, a2] = lado(a), [b1, b2] = lado(b);
  return [a2, b2, b1, a1];
}
const contornos = (trazos) => trazos.flatMap((t) => {
  if (t.punto) return [octagono(t.punto, GROSOR * 0.68)];
  const p = cortar(t), cerrado = String(p[0]) === String(p.at(-1));
  const nudos = p.filter((q, i) => (i > 0 && i < p.length - 1 || (cerrado && i === 0)) && !PLANAS.includes(q[1]));
  return [...p.slice(1).map((q, i) => tramo(p[i], q)), ...nudos.map((q) => octagono(q))];
});

/* ---------- Letras: cada una es [ancho, ...trazos] por el eje del trazo ---------- */
const P = (x, y) => ({ punto: [x, y] });
const caja = (w, abajo, arriba) => [[H, (abajo + arriba) / 2], [H, arriba], [w - H, arriba], [w - H, abajo], [H, abajo], [H, (abajo + arriba) / 2]];
const D = H + 8;
const bolo = (w) => [[w - H, X], [H, X], [H, B], [w - H, B]];
const L = {};
const R = (w) => w - H;
const def = (letra, w, f) => { L[letra] = [w, ...f(R(w), w)]; };
def('A', 600, (r, w) => [[[D, 0], [w / 2, ALTO], [w - D, 0]], [[w * 0.22, 210], [w * 0.78, 210]]]);
def('B', 530, (r) => [[[H, 0], [H, ALTO]], [[H, T], [r - 24, T], [r - 24, MEDIO], [H, MEDIO]], [[H, MEDIO], [r, MEDIO], [r, B], [H, B]]]);
def('C', 520, (r) => [[[r, T], [H, T], [H, B], [r, B]]]);
def('D', 550, (r) => [[[H, 0], [H, ALTO]], [[H, T], [r, T], [r, B], [H, B]]]);
def('E', 480, (r) => [[[r, T], [H, T], [H, B], [r, B]], [[H, 360], [r - 56, 360]]]);
def('F', 470, (r) => [[[r, T], [H, T], [H, 0]], [[H, 350], [r - 56, 350]]]);
def('G', 540, (r, w) => [[[r, T], [H, T], [H, B], [r, B], [r, 320], [w * 0.5, 320]]]);
def('H', 550, (r) => [[[H, 0], [H, ALTO]], [[r, 0], [r, ALTO]], [[H, 350], [r, 350]]]);
def('I', GROSOR, () => [[[H, 0], [H, ALTO]]]);
def('J', 440, (r) => [[[r, ALTO], [r, B], [H, B], [H, 210]]]);
def('K', 540, (r) => [[[H, 0], [H, ALTO]], [[r - 8, ALTO], [H + 6, 290]], [[H + 130, 400], [r - 8, 0]]]);
def('L', 450, (r) => [[[H, ALTO], [H, B], [r, B]]]);
def('M', 660, (r, w) => [[[H, 0], [H, ALTO]], [[r, 0], [r, ALTO]], [[H + 18, ALTO], [w / 2, 290], [r - 18, ALTO]]]);
def('N', 560, (r) => [[[H, 0], [H, ALTO]], [[r, 0], [r, ALTO]], [[H + 22, ALTO], [r - 22, 0]]]);
def('O', 570, (r, w) => [caja(w, B, T)]);
def('P', 510, (r) => [[[H, 0], [H, ALTO]], [[H, T], [r, T], [r, 320], [H, 320]]]);
def('Q', 570, (r, w) => [caja(w, B, T), [[w * 0.56, 190], [w - 10, -50]]]);
def('R', 530, (r, w) => [[[H, 0], [H, ALTO]], [[H, T], [r, T], [r, 330], [H, 330]], [[w * 0.45, 330], [r - 6, 0]]]);
def('S', 500, (r) => [[[r, T], [H, T], [H, MEDIO], [r, MEDIO], [r, B], [H, B]]]);
def('T', 500, (r, w) => [[[0, T], [w, T]], [[w / 2, 0], [w / 2, T]]]);
def('U', 540, (r) => [[[H, ALTO], [H, B], [r, B], [r, ALTO]]]);
def('V', 580, (r, w) => [[[D, ALTO], [w / 2, 0], [w - D, ALTO]]]);
def('W', 800, (r, w) => [[[D, ALTO], [w * 0.29, 0], [w / 2, EQUIS], [w * 0.71, 0], [w - D, ALTO]]]);
def('X', 540, (r, w) => [[[D, ALTO], [w - D, 0]], [[D, 0], [w - D, ALTO]]]);
def('Y', 540, (r, w) => [[[D, ALTO], [w / 2, 350], [w - D, ALTO]], [[w / 2, 360], [w / 2, 0]]]);
def('Z', 500, (r, w) => [[[0, T], [w, T]], [[w - D, ALTO], [D, 0]], [[0, B], [w, B]]]);

def('a', 440, (r) => [[[H, X], [r, X], [r, 0]], [[r, 260], [H, 260], [H, B], [r, B]]]);
def('b', 450, (r) => [[[H, 0], [H, 740]], [[H, X], [r, X], [r, B], [H, B]]]);
def('c', 410, (r) => [bolo(410)]);
def('d', 450, (r) => [[[r, 0], [r, 740]], bolo(450)]);
def('e', 440, (r) => [[[H, 260], [r, 260], [r, X], [H, X], [H, B], [r, B]]]);
def('f', 310, (r, w) => [[[w, 740 - H], [96, 740 - H], [96, 0]], [[0, X], [w - 20, X]]]);
def('g', 450, (r) => [bolo(450), [[r, EQUIS], [r, COLA + H], [H, COLA + H]]]);
def('h', 450, (r) => [[[H, 0], [H, 740]], [[H, X], [r, X], [r, 0]]]);
def('i', GROSOR, () => [[[H, 0], [H, EQUIS]], P(H, 660)]);
def('j', 240, (r) => [[[r, EQUIS], [r, COLA + H], [0, COLA + H]], P(r, 660)]);
def('k', 440, (r) => [[[H, 0], [H, 740]], [[r - 8, EQUIS], [H + 6, 200]], [[H + 100, 280], [r - 8, 0]]]);
def('l', 190, (r, w) => [[[H, 740], [H, B], [w, B]]]);
def('m', 670, (r, w) => [[[H, 0], [H, EQUIS]], [[H, X], [r, X], [r, 0]], [[w / 2, X], [w / 2, 0]]]);
def('n', 450, (r) => [[[H, 0], [H, EQUIS]], [[H, X], [r, X], [r, 0]]]);
def('o', 450, (r, w) => [caja(w, B, X)]);
def('p', 450, (r) => [[[H, COLA], [H, EQUIS]], [[H, X], [r, X], [r, B], [H, B]]]);
def('q', 450, (r) => [[[r, COLA], [r, EQUIS]], bolo(450)]);
def('r', 330, (r) => [[[H, 0], [H, EQUIS]], [[H, 280], [H, X], [r, X]]]);
def('s', 410, (r) => [[[r, X], [H, X], [H, 260], [r, 260], [r, B], [H, B]]]);
def('t', 320, (r, w) => [[[96, 660], [96, B], [w, B]], [[0, X], [w - 10, X]]]);
def('u', 450, (r) => [[[H, EQUIS], [H, B], [r, B]], [[r, EQUIS], [r, 0]]]);
def('v', 470, (r, w) => [[[D, EQUIS], [w / 2, 0], [w - D, EQUIS]]]);
def('w', 680, (r, w) => [[[D, EQUIS], [w * 0.29, 0], [w / 2, 400], [w * 0.71, 0], [w - D, EQUIS]]]);
def('x', 450, (r, w) => [[[D, EQUIS], [w - D, 0]], [[D, 0], [w - D, EQUIS]]]);
def('y', 450, (r) => [[[H, EQUIS], [H, B], [r, B]], [[r, EQUIS], [r, COLA + H], [H, COLA + H]]]);
def('z', 420, (r, w) => [[[0, X], [w, X]], [[w - D, EQUIS], [D, 0]], [[0, B], [w, B]]]);

def('0', 500, (r, w) => [caja(w, B, T)]);
def('1', 330, (r) => [[[30, 540], [r, T], [r, 0]]]);
def('2', 480, (r) => [[[H, T], [r, T], [r, MEDIO], [H, MEDIO], [H, B], [r, B]]]);
def('3', 480, (r, w) => [[[H, T], [r, T], [r, B], [H, B]], [[w * 0.24, MEDIO], [r, MEDIO]]]);
def('4', 510, (r, w) => [[[H, ALTO], [H, 220], [w, 220]], [[w * 0.72, 0], [w * 0.72, 470]]]);
def('5', 480, (r) => [[[r, T], [H, T], [H, MEDIO], [r, MEDIO], [r, B], [H, B]]]);
def('6', 490, (r) => [[[r, T], [H, T], [H, B], [r, B], [r, MEDIO], [H, MEDIO]]]);
def('7', 450, (r, w) => [[[0, T], [r, T]], [[r - 10, ALTO], [w * 0.3, 0]]]);
// Dos cajas, la de arriba más angosta: con cintura no se confunde con el cero
def('8', 500, (r, w) => [caja(w - 120, MEDIO, T).map(([x, y]) => [x + 60, y]), caja(w, B, MEDIO)]);
def('9', 490, (r) => [[[r, MEDIO], [H, MEDIO], [H, T], [r, T], [r, B], [H, B]]]);

const PUNTO = H * 1.25;
def('.', 140, () => [P(70, PUNTO)]);
def(',', 150, () => [P(80, PUNTO), [[92, 70], [40, -100]]]);
def(':', 140, () => [P(70, PUNTO), P(70, 420)]);
def(';', 150, () => [P(80, 420), P(80, PUNTO), [[92, 70], [40, -100]]]);
def('-', 280, (r, w) => [[[0, 270], [w, 270]]]);
def('–', 440, (r, w) => [[[0, 270], [w, 270]]]);
def('(', 230, (r, w) => [[[w, 740], [H, 560], [H, 0], [w, -180]]]);
def(')', 230, (r, w) => [[[0, 740], [r, 560], [r, 0], [0, -180]]]);
def('/', 380, (r, w) => [[[D, 0], [w - D, ALTO]]]);
def('+', 420, (r, w) => [[[0, 300], [w, 300]], [[w / 2, 90], [w / 2, 510]]]);
def('%', 620, (r, w) => [[[w - 90, ALTO], [90, 0]], caja(230, 470, 640), caja(230, 60, 230).map(([x, y]) => [x + 390, y])]);
def('!', 140, () => [[[70, ALTO], [70, 220]], P(70, PUNTO)]);
def('¡', 140, () => [[[70, -180], [70, 300]], P(70, 455)]);
def('?', 450, (r, w) => [[[H, T], [r, T], [r, MEDIO], [w / 2, MEDIO], [w / 2, 210]], P(w / 2, PUNTO)]);
def('¿', 450, (r, w) => [[[r, -130], [H, -130], [H, 150], [w / 2, 150], [w / 2, 310]], P(w / 2, 455)]);
def('"', 260, () => [[[55, 720], [55, 530]], [[205, 720], [205, 530]]]);
def('\'', 120, () => [[[60, 720], [60, 530]]]);
def('·', 140, () => [P(70, 270)]);
def('«', 420, () => [[[200, 430], [60, 270], [200, 110]], [[370, 430], [230, 270], [370, 110]]]);
def('»', 420, () => [[[50, 430], [190, 270], [50, 110]], [[220, 430], [360, 270], [220, 110]]]);

/* ---------- Tildes, virgulilla y diéresis ---------- */
const agudo = (x, y) => [[[x - 36, y + 72], [x + 56, y + 188]]];
const onda = (x, y) => [[[x - 140, y + 80], [x - 60, y + 150], [x + 40, y + 90], [x + 130, y + 160]]];
const dos = (x, y) => [P(x - 100, y + 130), P(x + 100, y + 130)];
const COMPUESTAS = { Á: ['A', agudo], É: ['E', agudo], Í: ['I', agudo], Ó: ['O', agudo], Ú: ['U', agudo], Ñ: ['N', onda], Ü: ['U', dos],
  á: ['a', agudo], é: ['e', agudo], í: ['i', agudo], ó: ['o', agudo], ú: ['u', agudo], ñ: ['n', onda], ü: ['u', dos] };
for (const [letra, [base, marca]] of Object.entries(COMPUESTAS)) {
  const [w, ...trazos] = L[base], alta = base === base.toUpperCase();
  L[letra] = [w, ...(base === 'i' ? trazos.filter((t) => !t.punto) : trazos), ...marca(w / 2, alta ? ALTO : EQUIS)];
}

/* ---------- Fuente ---------- */
function glifo(letra, [w, ...trazos]) {
  const camino = new opentype.Path();
  const area = (c) => c.reduce((s, [x, y], i) => s + x * c[(i + 1) % c.length][1] - c[(i + 1) % c.length][0] * y, 0);
  // Se funden los trazos en una sola silueta: sin solapes no quedan grietas al dibujar la letra
  const [primero, ...resto] = contornos(trazos).map((c) => [c.map(([x, y]) => [Math.round(x), Math.round(y)])]);
  for (const figura of recorte.union(primero, ...resto)) {
    figura.forEach((anillo, k) => {
      const puntos = (area(anillo) > 0) === (k === 0) ? anillo : [...anillo].reverse(); // el borde gira a un lado y los huecos al otro
      puntos.slice(0, -1).forEach(([x, y], i) => camino[i ? 'lineTo' : 'moveTo'](Math.round(x + AIRE), Math.round(y)));
      camino.close();
    });
  }
  return new opentype.Glyph({ name: `u${letra.codePointAt(0).toString(16)}`, unicode: letra.codePointAt(0), advanceWidth: Math.round(w + AIRE * 2), path: camino });
}
const vacio = (name, unicode, advanceWidth) => new opentype.Glyph({ name, unicode, advanceWidth, path: new opentype.Path() });
const fuente = new opentype.Font({
  familyName: 'Traza', styleName: 'Regular', designer: 'Santiago Escobar Arias', unitsPerEm: 1000, ascender: 920, descender: -260,
  glyphs: [vacio('.notdef', 0, 500), vacio('space', 32, 250), vacio('nbsp', 160, 250), ...Object.entries(L).map(([l, d]) => glifo(l, d))],
});
writeFileSync(fileURLToPath(new URL('../src/fonts/traza.otf', import.meta.url)), Buffer.from(fuente.toArrayBuffer()));
console.log('Traza lista:', Object.keys(L).length, 'letras');
