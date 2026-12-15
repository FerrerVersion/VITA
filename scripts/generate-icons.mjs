// Genera los iconos PNG de la PWA a partir de los SVG originales de VITA.
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const base = readFileSync('public/favicon.svg');
const maskable = readFileSync('public/maskable.svg');
const out = 'public/icons';
await sharp(base).resize(192, 192).png().toFile(`${out}/icon-192.png`);
await sharp(base).resize(512, 512).png().toFile(`${out}/icon-512.png`);
await sharp(maskable).resize(512, 512).png().toFile(`${out}/icon-maskable-512.png`);
await sharp(maskable).resize(180, 180).png().toFile(`${out}/apple-touch-icon.png`);
console.log('Iconos generados');
