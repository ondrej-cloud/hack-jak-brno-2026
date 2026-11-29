// Dosyta · video, krok 3: úvodní a závěrečná karta (snímek po snímku, animace se krokují přes currentTime, takže jsou přesně plynulé),
// titulky jako průhledná PNG 1920 × 1080 a náhled videa.
// Použití: node karty.mjs <výstupní složka>                              karty a titulky
//          node karty.mjs <výstupní složka> --nahled <snimek-a> <snimek-b>   jen náhled (snímky z hotového videa)
import { spustChrome, cekej } from './cdp.mjs';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const ZDE = dirname(fileURLToPath(import.meta.url));
const [VYSTUP, REZIM, SNIMEK_A, SNIMEK_B] = process.argv.slice(2);
if (!VYSTUP) { console.error('Použití: node karty.mjs <výstupní složka> [--nahled <snimek-a> <snimek-b>]'); process.exit(2); }
mkdirSync(VYSTUP, { recursive: true });
const FPS = 30;
const KARTY = pathToFileURL(join(ZDE, 'karty.html')).href;

async function otevri(b, hash, query = '') {
  await b.jdi(`${KARTY}${query || `?k=${hash}`}#${hash}`, 400);   // jiná adresa = načíst znovu (jen jiný # by stránku nepřenačetl)
  await b.js(`document.fonts.ready.then(() => true)`);
  await cekej(200);
}

// karta jako video: animace se zastaví a posouvají po 1/30 s
async function kartaVideo(nazev, delka) {
  const b = await spustChrome({ sirka: 1920, vyska: 1080, hustota: 1, gpu: false });
  await otevri(b, nazev);
  const slozka = join(VYSTUP, nazev);
  rmSync(slozka, { recursive: true, force: true });
  mkdirSync(slozka, { recursive: true });
  const n = Math.round(delka * FPS);
  for (let i = 0; i < n; i++) {
    await b.js(`document.getAnimations().forEach(a => { a.pause(); a.currentTime = ${(i * 1000) / FPS}; }); true`);
    await b.js(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`);
    writeFileSync(join(slozka, `${String(i).padStart(4, '0')}.png`), await b.foto('png'));
  }
  b.zavri();
  const mp4 = join(VYSTUP, `${nazev}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(slozka, '%04d.png'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '10', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', mp4]);
  console.log(mp4, `${delka} s`);
}

async function titulky() {
  const b = await spustChrome({ sirka: 1920, vyska: 1080, hustota: 1, gpu: false, pruhledne: true });
  for (const n of [1, 2, 3, 4]) {
    await otevri(b, `titulek-${n}`);
    const cesta = join(VYSTUP, `titulek-${n}.png`);
    writeFileSync(cesta, await b.foto('png'));
    console.log(cesta);
  }
  b.zavri();
}

async function nahled(a, c) {
  const b = await spustChrome({ sirka: 1920, vyska: 1080, hustota: 1, gpu: false });
  const q = `?a=${encodeURIComponent(pathToFileURL(resolve(a)).href)}&b=${encodeURIComponent(pathToFileURL(resolve(c)).href)}`;
  await otevri(b, 'nahled', q);
  await cekej(400);
  const cesta = join(VYSTUP, 'nahled.png');
  writeFileSync(cesta, await b.foto('png'));
  b.zavri();
  console.log(cesta);
}

if (REZIM === '--nahled') await nahled(SNIMEK_A, SNIMEK_B);
else { await kartaVideo('uvod', 4.0); await kartaVideo('zaver', 5.2); await titulky(); }
process.exit(0);
