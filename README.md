# Ingeniería de Control · UNAL Medellín

Web estudiantil hecha con Astro.

Para publicarla en GitHub Pages: en el repositorio, Settings → Pages → Source → **GitHub Actions**. Cada cambio en `main` la compila y publica.

```bash
npm install
npm run dev      # para editar
npm run build    # genera dist/
npm test         # pruebas (necesita Chrome o Edge y el build hecho)
```

## Dónde se edita cada cosa (base para un panel)

| Qué | Archivo |
| --- | --- |
| Contactos, semilleros, enlaces y datos del programa | `src/data/sitio.js` |
| Fotos y sus créditos | `src/data/fotos.js` + `public/img/fotos/` |
| Malla | `src/data/malla/*.json` |
| Convenios y auxilios | `src/data/convenios/*.json` |
| Información y trámites | `src/data/info.json` |
| Rutas intercampus | `src/data/intercampus.json` |
| Textos de la portada, frentes, perfil, razones y galería | todavía dentro de `src/components/` |

La portada es la foto de la planta de control con el nombre encima (`src/components/Portada.astro`). La historia del programa (`Historia.astro`) avanza con el scroll.

La letra de los títulos, **Traza**, es propia: se dibuja en `tools/letra.mjs` y se genera con `node tools/letra.mjs`.

## Marca

`node tools/logos.mjs` genera los SVG y `npm run marca` los íconos y la tarjeta social. Los colores están en `src/styles/tokens.css`.

## Pendiente antes de publicar

- Falta el contacto del representante o delegado de la carrera, y el grupo de WhatsApp e Instagram si existen.
- Los semilleros salen del folleto de acreditación: confirmar que siguen activos.
- Pedir permiso de las fotos a la Facultad de Minas. Todas llevan crédito en el pie.
- El logo es una propuesta propia: si la carrera tiene uno, reemplazarlo.
- Confirmar el dominio: el proyecto asume `control-unal.vercel.app` (`astro.config.mjs`).
