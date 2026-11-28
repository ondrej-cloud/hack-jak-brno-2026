// Převod skutečného záznamu obrazovky aplikace pro snímek 5 (sobota, po natočení). Nic se nestříhá uvnitř a nic se nezrychluje:
// ořízne se jen začátek a konec, pak H.264 720 px na šířku, 30 fps (stálé), bez zvuku. K tomu plakát (první snímek)
// a ostrý konečný snímek jako WebP. Časy v hotovém videu = časy v originálu minus --od.
//
//   node pripravit-zaznam.mjs ZAZNAM.mov [--od 1.5] [--do 34.2] [--vystup prezentace/v2/video] [--crf 18]
//
// Výstup: <vystup>/s5-ukazka.mp4, s5-ukazka-plakat.webp, s5-ukazka-konec.webp a výpis kontrol.
// Potřebuje ffmpeg a ffprobe v PATH; sharp jen na WebP (když chybí, WebP udělá ffmpeg).
// Další krok: otevři znacky.html, načti s5-ukazka.mp4, vyznač časy a ulož data/ukazka.js.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const zdroj = process.argv[2];
if (!zdroj || zdroj.startsWith('--') || !fs.existsSync(zdroj)) {
  console.error('použití: node pripravit-zaznam.mjs ZAZNAM.mov [--od s] [--do s] [--vystup složka] [--crf 18]');
  process.exit(2);
}
const vystup = path.resolve(arg('vystup', path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'prezentace', 'v2', 'video')));
const od = arg('od', null), do_ = arg('do', null), crf = arg('crf', '18');
fs.mkdirSync(vystup, { recursive: true });
const pust = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) { console.error(`${cmd} nejde spustit: ${r.error.message}`); process.exit(3); }
  return r;
};

// 1) co je ve zdroji
const pr = pust('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
  'stream=codec_name,width,height,r_frame_rate,avg_frame_rate,color_primaries,color_transfer,color_space:stream_side_data=rotation:format=duration',
  '-of', 'json', zdroj]);
const info = JSON.parse(pr.stdout || '{}');
const st = (info.streams || [])[0] || {};
const delka = +((info.format || {}).duration || 0);
const zlomek = s => { const [a, b] = String(s || '0/1').split('/').map(Number); return b ? a / b : 0; };
const rot = ((st.side_data_list || []).find(x => x.rotation !== undefined) || {}).rotation || 0;
let w = st.width, h = st.height;
if (Math.abs(rot) === 90) [w, h] = [h, w];
console.log(`zdroj: ${path.basename(zdroj)} · ${st.codec_name} · ${w}×${h} · ${delka.toFixed(2)} s · fps r ${zlomek(st.r_frame_rate).toFixed(2)} / průměr ${zlomek(st.avg_frame_rate).toFixed(2)}`);
if (Math.abs(zlomek(st.r_frame_rate) - zlomek(st.avg_frame_rate)) > 0.5) console.log('  pozor: proměnná snímková frekvence (VFR, běžné u záznamu obrazovky) → převádím na stálých 30 fps, časy zůstanou');
if (/smpte2084|arib-std-b67/.test(st.color_transfer || '')) console.log('  POZOR: zdroj je HDR (' + st.color_transfer + '). Záznam obrazovky by měl být SDR; barvy zkontroluj okem.');
if (st.color_primaries && !/bt709|unknown/.test(st.color_primaries)) console.log('  pozor: barevný prostor ' + st.color_primaries + ' → převádím do BT.709');
if (h < w) console.log('  POZOR: záznam je na šířku. Snímek 5 čeká telefon na výšku.');

// 2) převod: jen ořez začátku a konce, bez střihu uvnitř a bez zrychlení
const cil = path.join(vystup, 's5-ukazka.mp4');
const a = ['-y', '-v', 'error'];
if (od !== null) a.push('-ss', String(od));
if (do_ !== null) a.push('-to', String(do_));
a.push('-i', zdroj,
  '-vf', 'fps=30,scale=720:-2:flags=lanczos,format=yuv420p',
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(crf), '-tag:v', 'avc1',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
  '-movflags', '+faststart', '-an', '-metadata', 'comment=ZAZNAM s5, oriznuty jen zacatek a konec', cil);
// -to se při -ss před -i počítá v čase zdroje (ffmpeg 5+), délka = do − od
const r = pust('ffmpeg', a);
if (r.status !== 0) { console.error('ffmpeg selhal:\n' + r.stderr); process.exit(4); }

// 3) plakát a konec
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's5-zaznam-'));
const prvni = path.join(tmp, 'prvni.png'), posledni = path.join(tmp, 'posledni.png');
pust('ffmpeg', ['-y', '-v', 'error', '-i', cil, '-frames:v', '1', prvni]);
pust('ffmpeg', ['-y', '-v', 'error', '-sseof', '-0.2', '-i', cil, '-update', '1', posledni]);
let sharp = null;
try { sharp = createRequire(import.meta.url)('sharp'); } catch (_) {
  sharp = null;
}
const webp = async (png, ven, q) => {
  if (!fs.existsSync(png)) { console.log('  pozor: snímek pro ' + path.basename(ven) + ' se nepodařilo vytáhnout'); return; }
  if (sharp) await sharp(png).webp({ quality: q }).toFile(ven);
  else pust('ffmpeg', ['-y', '-v', 'error', '-i', png, '-c:v', 'libwebp', '-quality', String(q), ven]);
};
await webp(prvni, path.join(vystup, 's5-ukazka-plakat.webp'), 88);
await webp(posledni, path.join(vystup, 's5-ukazka-konec.webp'), 92);
fs.rmSync(tmp, { recursive: true, force: true });

// 4) kontroly
const po = JSON.parse(pust('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,nb_frames:format=duration,size', '-of', 'json', cil]).stdout);
const d2 = +po.format.duration, mb = +po.format.size / 1e6, s2 = po.streams[0];
console.log(`hotovo: ${cil}`);
console.log(`  ${s2.width}×${s2.height} · 30 fps · ${d2.toFixed(2)} s · ${s2.nb_frames} snímků · ${mb.toFixed(2)} MB`);
const ocek = (do_ !== null ? +do_ : delka) - (od !== null ? +od : 0);
if (Math.abs(d2 - ocek) > 0.1) console.log(`  POZOR: délka ${d2.toFixed(2)} s nesedí s ořezem (${ocek.toFixed(2)} s). Nic se nemá stříhat ani zrychlovat.`);
if (d2 > 32.5) console.log('  POZOR: záznam je delší než 32 s (režie G9.2: slot ukázky 1:24–2:00, záznam nejvýš 32 s). Ořízni začátek nebo konec, uvnitř nic.');
if (mb > 10) console.log('  POZOR: nad 10 MB. Zkus --crf 21.');
console.log(`  poměr stran ${(s2.height / s2.width).toFixed(4)} (rámeček na snímku se mu přizpůsobí sám)`);
console.log('  + s5-ukazka-plakat.webp (první snímek), s5-ukazka-konec.webp (poslední snímek)');
console.log('  cíl (režie R2-B5): sken kódu nejvýš 1 s od začátku záznamu, výsledek do ≈ 12 s (strop 15 s). Značkovač ukáže, o kolik zvětšit --od.');
console.log('Další krok: znacky.html → načíst s5-ukazka.mp4 → klávesy K F V 1–4 D U → uložit data/ukazka.js.');
