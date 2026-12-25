/** Draws the Play Store icon and feature graphic into docs/release/play/. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.join(root, 'apps/web/package.json');
const sharp = createRequire(createRequire(web).resolve('next/package.json'))('sharp');
const out = path.join(root, 'docs/release/play');
await fs.mkdir(out, { recursive: true });

// Play requires a 512 px icon without transparency; it rounds the corners itself.
await sharp(path.join(root, 'apps/web/public/brand/icon-maskable-512.png'))
  .flatten({ background: '#1D5BD0' })
  .resize(512, 512)
  .png()
  .toFile(path.join(out, 'icon-512.png'));

const nori = `
  <g fill="#17489F"><rect x="19" y="58" width="10" height="11" rx="5"/><rect x="35" y="58" width="10" height="11" rx="5"/></g>
  <rect x="2" y="37" width="13" height="8" rx="4" fill="#F2A90C"/>
  <rect x="50" y="29" width="17" height="8" rx="4" fill="#F2A90C" transform="rotate(-48 50 36)"/>
  <rect x="28.5" y="1" width="7" height="12" rx="3.5" fill="#1D5BD0"/>
  <rect x="8" y="9" width="48" height="53" rx="24" fill="#FFC93C"/>
  <clipPath id="c"><rect x="8" y="9" width="48" height="53" rx="24"/></clipPath>
  <g clip-path="url(#c)"><rect x="8" y="45" width="48" height="18" fill="#1D5BD0"/><ellipse cx="22" cy="17" rx="9" ry="5" fill="#FFE08A" transform="rotate(-24 22 17)"/></g>
  <ellipse cx="17" cy="37" rx="4" ry="2.6" fill="#FF9A76"/><ellipse cx="47" cy="37" rx="4" ry="2.6" fill="#FF9A76"/>
  <ellipse cx="24.5" cy="30" rx="3.2" ry="4.4" fill="#16202E"/><ellipse cx="39.5" cy="30" rx="3.2" ry="4.4" fill="#16202E"/>
  <circle cx="25.7" cy="28.4" r="1.1" fill="#fff"/><circle cx="40.7" cy="28.4" r="1.1" fill="#fff"/>
  <path d="M27 36h10a5 5 0 0 1-10 0z" fill="#8A2F1B"/>`;
const feature = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1"><stop stop-color="#BFE0FF"/><stop offset="1" stop-color="#FFF0C9"/></linearGradient></defs>
  <rect width="1024" height="500" fill="url(#sky)"/>
  <g fill="#FFC93C"><circle cx="780" cy="250" r="330" opacity=".14"/><circle cx="780" cy="250" r="260" opacity=".26"/></g>
  <g transform="translate(620 62) scale(5.1)">${nori}</g>
  <g font-family="Segoe UI, Arial, sans-serif" fill="#12305E">
    <text x="72" y="226" font-size="84" font-weight="700" letter-spacing="-3">Daynori</text>
    <text x="76" y="288" font-size="34" font-weight="600">Say it. Nori files it.</text>
  </g>
</svg>`;
await sharp(Buffer.from(feature))
  .flatten({ background: '#BFE0FF' })
  .png()
  .toFile(path.join(out, 'feature-graphic-1024x500.png'));
console.log('Wrote docs/release/play/icon-512.png and feature-graphic-1024x500.png');
