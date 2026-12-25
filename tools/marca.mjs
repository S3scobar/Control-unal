// Íconos de la app y tarjeta social, a partir de los SVG oficiales del manual (public/img/marca). Uso: npm run marca
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ruta = (r) => fileURLToPath(new URL(r, new URL('..', import.meta.url)));
const color = (n) => readFileSync(ruta('src/styles/tokens.css'), 'utf8').match(new RegExp(`--${n}:\\s*(#[0-9a-f]{6})`, 'i'))[1];
const NOCHE = color('noche');
const logo = (nombre, ancho) => sharp(readFileSync(ruta(`public/img/marca/${nombre}.svg`)), { density: 400 }).resize(ancho).png().toBuffer();
const cuadro = async (lado, nombre, parte, destino) => sharp({ create: { width: lado, height: lado, channels: 3, background: NOCHE } })
  .composite([{ input: await logo(nombre, Math.round(lado * parte)) }]).png().toFile(ruta(destino));

await cuadro(180, 'icono-app', 1, 'public/apple-touch-icon.png');
await cuadro(192, 'icono-app', 1, 'public/img/app/icono-192.png');
await cuadro(512, 'icono-app', 1, 'public/img/app/icono-512.png');
await cuadro(512, 'icono-app', 1, 'public/img/app/icono-maskable.png');

// Tarjeta social: la foto de la portada, velada con el color de la marca, y el logo horizontal en negativo
const velo = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="${NOCHE}" fill-opacity="0.82"/></svg>`);
await sharp(ruta('public/img/fotos/planta.webp')).resize(1200, 630, { fit: 'cover' })
  .composite([{ input: velo }, { input: await logo('negativo', 820) }]).jpeg({ quality: 82 }).toFile(ruta('public/img/og.jpg'));
console.log('íconos y tarjeta listos');
