// @ts-check
import { defineConfig } from 'astro/config';
import { rutasConBase } from './tools/rutas-base.mjs';

// La dirección de la web: SITIO manda (la pone GitHub Pages al compilar), si no la de Vercel. Con ella salen el SEO y las rutas.
const { SITIO, VERCEL_PROJECT_PRODUCTION_URL: vercel = 'control-unal.vercel.app' } = process.env;
const direccion = new URL(SITIO || `https://${vercel}`), base = direccion.pathname.replace(/\/+$/, '');

export default defineConfig({
  site: direccion.origin,
  base: base || '/',
  build: { format: 'file' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  integrations: [rutasConBase({ origen: direccion.origin, base })],
});
