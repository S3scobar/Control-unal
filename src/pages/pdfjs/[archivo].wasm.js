// Lectores de imágenes de pdf.js (escaneos, JPEG 2000 y color), con el nombre exacto que él pide
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const CARPETA = new URL('../../wasm/', `file:///${createRequire(`${process.cwd()}/package.json`).resolve('pdfjs-dist/legacy/build/pdf.mjs').replaceAll('\\', '/').replace(/^\//, '')}`);

export const getStaticPaths = () => ['jbig2', 'openjpeg', 'qcms_bg'].map((archivo) => ({ params: { archivo } }));
export const GET = async ({ params }) => new Response(await readFile(new URL(`${params.archivo}.wasm`, CARPETA)), { headers: { 'Content-Type': 'application/wasm' } });
