// Cuando la web vive en una carpeta (GitHub Pages: /Control/), Astro solo corrige las rutas de sus propios archivos.
// Esto corrige las demás («/malla», «/img/…») en lo ya compilado. En la raíz de un dominio no hace nada.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEXTO = new Set(['.html', '.js', '.css', '.webmanifest', '.xml', '.txt']);
const literal = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Devuelve una función que pone la carpeta delante de cada ruta interna. `nombres`: lo que hay en la raíz de la web. */
export function crearCorrector({ origen, base, nombres }) {
  const raices = nombres.map((n) => literal(n.replace(/\.html$/, ''))).join('|');
  const rutas = { '.css': new RegExp(`(\\(["']?)/(?=(?:${raices})/)`, 'g') };
  const enComillas = new RegExp(`(["'\`])/(?=(?:${raices})(?:["'\`/#]))`, 'g');
  const absolutas = new RegExp(`${literal(origen)}/(?!${literal(base.slice(1))}(?:/|["<]))`, 'g');
  const inicio = /(href="|": "|match\(')\/(?=["'])/g;
  return (texto, tipo) => texto.replace(rutas[tipo] ?? enComillas, `$1${base}/`).replace(inicio, `$1${base}/`).replace(absolutas, `${origen}${base}/`);
}

/** Integración de Astro: corre al terminar de compilar */
export const rutasConBase = ({ origen, base }) => ({
  name: 'rutas-con-base',
  hooks: {
    'astro:build:done': ({ dir }) => {
      if (!base) return;
      const raiz = fileURLToPath(dir), corregir = crearCorrector({ origen, base, nombres: readdirSync(raiz) });
      for (const ruta of readdirSync(raiz, { recursive: true })) {
        if (!TEXTO.has(extname(ruta))) continue;
        const archivo = join(raiz, ruta);
        writeFileSync(archivo, corregir(readFileSync(archivo, 'utf8'), extname(ruta)));
      }
    },
  },
});
