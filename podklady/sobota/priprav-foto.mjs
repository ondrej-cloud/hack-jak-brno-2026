// priprav-foto.mjs — jen TECHNICKÉ úpravy fotky podle bible kap. 1.2 (sdílí TS1, TS6, TS7). Bez sítě, bez AI.
//   node podklady/sobota/priprav-foto.mjs --vstup IMG.jpg --vystup prezentace/v2/img/s1-foto-po-jidle.jpg
//        [--ram 972x1080] [--hustota 2] [--stred 0.5,0.5] [--rotace 0] [--inset 0] [--wb x,y] [--ev 0]
//        [--blok x1,y1,x2,y2,x3,y3,x4,y4]
// Povolené: EXIF orientace, narovnání (--rotace, ±5°), ořez na rám (poměr --ram, střed --stred v 0–1 zdroje),
//   zmenšení na rám × hustota, vyvážení bílé podle bodu na čistém talíři (--wb x,y v px výsledného rámu,
//   zesílení kanálů omezené na ±15 %), expozice --ev omezená na ±0,5, VIDITELNÝ blok #1D1D1F přes štítek
//   (--blok = 4 rohy v px výsledného rámu; zakrytí, ne retuš). Nic jiného.
// Log všech parametrů se uloží do podklady/sobota/<název>.log.json (doklad, že šlo jen o technické úpravy).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
const TU = path.dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const vstup = arg('vstup'), vystup = arg('vystup');
if (!vstup || !vystup) { console.error('použití: --vstup <foto> --vystup <jpg> [volby, viz hlavička souboru]'); process.exit(2); }
const [rw, rh] = arg('ram', '972x1080').split('x').map(Number);
const hustota = +arg('hustota', 2);
const [sx, sy] = arg('stred', '0.5,0.5').split(',').map(Number);
const rotace = Math.max(-5, Math.min(5, +arg('rotace', 0)));
const inset = +arg('inset', 0);
const ev = Math.max(-0.5, Math.min(0.5, +arg('ev', 0)));
const wb = arg('wb', null), blok = arg('blok', null);
const log = { vstup: path.basename(vstup), vystup: path.relative(path.resolve(TU, '../..'), path.resolve(vystup)), operace: [], cas: new Date().toISOString() };

let img = sharp(vstup).rotate();                        // EXIF orientace
log.operace.push({ op: 'exif-orientace' });
let buf = await img.toBuffer(); let meta = await sharp(buf).metadata();
if (inset > 0) {
  buf = await sharp(buf).extract({ left: inset, top: inset, width: meta.width - 2 * inset, height: meta.height - 2 * inset }).toBuffer();
  meta = await sharp(buf).metadata(); log.operace.push({ op: 'orez-lemu', px: inset });
}
if (rotace) {
  // narovnání a ořez na největší obdélník bez rohů pozadí
  const w0 = meta.width, h0 = meta.height, r = Math.abs(rotace) * Math.PI / 180;
  buf = await sharp(buf).rotate(rotace, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  const m2 = await sharp(buf).metadata();
  const k = Math.cos(r) + Math.sin(r) * Math.max(w0 / h0, h0 / w0);
  const cw = Math.floor(w0 / k), ch = Math.floor(h0 / k);
  buf = await sharp(buf).extract({ left: Math.floor((m2.width - cw) / 2), top: Math.floor((m2.height - ch) / 2), width: cw, height: ch }).toBuffer();
  meta = await sharp(buf).metadata(); log.operace.push({ op: 'narovnani', stupne: rotace });
}
// ořez na poměr rámu se středem (sx, sy)
const cil = rw / rh; let cw = meta.width, ch = Math.round(cw / cil);
if (ch > meta.height) { ch = meta.height; cw = Math.round(ch * cil); }
const left = Math.max(0, Math.min(meta.width - cw, Math.round(sx * meta.width - cw / 2)));
const top = Math.max(0, Math.min(meta.height - ch, Math.round(sy * meta.height - ch / 2)));
const W = Math.min(rw * hustota, cw), H = Math.round(W / cil);
buf = await sharp(buf).extract({ left, top, width: cw, height: ch }).resize(W, H, { kernel: 'lanczos3' }).toBuffer();
log.operace.push({ op: 'orez-na-ram', ram: `${rw}x${rh}`, zdroj_px: { left, top, w: cw, h: ch }, vystup_px: { w: W, h: H } });
const k = W / rw;                                        // px souboru na px rámu
// vyvážení bílé a expozice: jen zesílení kanálů
let zisk = [1, 1, 1];
if (wb) {
  const [wx, wy] = wb.split(',').map(Number);
  const vz = await sharp(buf).extract({ left: Math.round(wx * k) - 8, top: Math.round(wy * k) - 8, width: 16, height: 16 }).removeAlpha().raw().toBuffer();
  const s = [0, 0, 0]; for (let i = 0; i < vz.length; i += 3) for (let c = 0; c < 3; c++) s[c] += vz[i + c];
  const m = s.map(v => v / (vz.length / 3)), sed = (m[0] + m[1] + m[2]) / 3;
  zisk = m.map(v => Math.max(0.85, Math.min(1.15, sed / v)));
  log.operace.push({ op: 'vyvazeni-bile', bod_ramu: [wx, wy], prumer_rgb: m.map(v => +v.toFixed(1)), zisk: zisk.map(v => +v.toFixed(3)) });
}
if (ev) { zisk = zisk.map(v => v * Math.pow(2, ev)); log.operace.push({ op: 'expozice', ev }); }
let s2 = sharp(buf);
if (zisk.some(v => Math.abs(v - 1) > 1e-3)) s2 = s2.linear(zisk, [0, 0, 0]);
// viditelný blok přes štítek
const vrstvy = [];
if (blok) {
  const b = blok.split(',').map(Number), body = [];
  for (let i = 0; i < b.length; i += 2) body.push([b[i] * k, b[i + 1] * k]);
  vrstvy.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><polygon points="${body.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="#1D1D1F"/></svg>`), left: 0, top: 0 });
  log.operace.push({ op: 'blok-pres-stitek', barva: '#1D1D1F', rohy_ramu: b });
}
if (vrstvy.length) s2 = s2.composite(vrstvy);
let q = 90, out;
do { out = await s2.clone().jpeg({ quality: q, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer(); q -= 4; } while (out.length > 1000 * 1024 && q >= 74);
fs.writeFileSync(vystup, out);
log.vystup_jpeg = { kvalita: q + 4, bajtu: out.length };
const logP = path.join(TU, path.basename(vystup).replace(/\.[a-z]+$/, '') + '.log.json');
fs.writeFileSync(logP, JSON.stringify(log, null, 2));
console.log(`hotovo ${vystup} (${W}×${H}, ${(out.length / 1024).toFixed(0)} kB, q ${q + 4}); log ${logP}`);
