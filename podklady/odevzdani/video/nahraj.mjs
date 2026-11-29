// Dosyta · video „průchod aplikací“, krok 1: natočí průchod demem v Chromu bez okna.
// Snímky obrazovky (Page.startScreencast) se ukládají s časovou značkou jako JPEG, k tomu značky scén pro střih a titulky.
//
// Předpoklady: běží `python3 aplikace/server.py --ukazka` (port 8787) a IRIS v Dockeru (záložka NIS čte z FHIR).
// Uložení na Stanici zapíše do IRIS novou verzi oběda 4127. Po natáčení: `python3 integrace/nahraj-pacienty.py`.
//
// Použití: node nahraj.mjs <výstupní složka>        (např. …/scratchpad/video/zaznam)
// Okno 1440 × 810 CSS px s hustotou 4/3 = snímky 1920 × 1080. 3D se načte při hustotě 2 (ostřejší při přiblížení).
import { spustChrome, cekej } from './cdp.mjs';
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ZDE = dirname(fileURLToPath(import.meta.url));
const VYSTUP = process.argv[2];
if (!VYSTUP) { console.error('Použití: node nahraj.mjs <výstupní složka>'); process.exit(2); }
const APP = process.env.DOSYTA_URL || 'http://127.0.0.1:8787/';
const RAMCE = join(VYSTUP, 'ramce');
rmSync(RAMCE, { recursive: true, force: true });
mkdirSync(RAMCE, { recursive: true });
const REZIE = readFileSync(join(ZDE, 'rezie.js'), 'utf8');

const SIRKA = 1440, VYSKA = 810, HUSTOTA = 4 / 3;
const b = await spustChrome({ sirka: SIRKA, vyska: VYSKA, hustota: HUSTOTA });
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);

/* ---------- příprava (nenatáčí se) ---------- */
// 3D renderer si hustotu pixelů vezme při stavbě scény: načíst při 2, natáčet při 4/3
await b.posli('Emulation.setDeviceMetricsOverride', { width: SIRKA, height: VYSKA, deviceScaleFactor: 2, mobile: false });
// nejdřív karta NIS (jako by ji lékař měl otevřenou): aplikace si zapamatuje, co v IRIS je, a nový zápis pak zvýrazní
await b.jdi(APP + '#/nis/4127', 1500);
for (let i = 0; i < 40; i++) { if (await b.js(`!!document.querySelector('#obr-nis .nis-spojeni.ok') && !!document.querySelector('#obr-nis .nisw-radek')`)) break; await cekej(250); }
const stavNis = await b.js(`(document.querySelector('#obr-nis .nis-spojeni') || {}).textContent || ''`);
log('NIS před natáčením:', stavNis.replace(/\s+/g, ' ').trim());
if (!/Připojeno k IRIS/.test(stavNis)) { console.error('IRIS není připojen, natáčení by neukázalo živá data.'); process.exit(1); }
await b.js(`location.hash = '#/stanice'`);
for (let i = 0; i < 60; i++) { if (await b.js(`!document.querySelector('#prehrat').disabled`)) break; await cekej(250); }
await cekej(1500);
await b.posli('Emulation.setDeviceMetricsOverride', { width: SIRKA, height: VYSKA, deviceScaleFactor: HUSTOTA, mobile: false });
await cekej(800);
await b.js(REZIE);
await b.js(`window.scrollTo(0, 0)`);
await b.js(`__rez.kurzorNa(1150, 772, 1)`);
await cekej(600);

/* ---------- natáčení ---------- */
const ramce = [], znacky = [];
let cislo = 0;
b.na('Page.screencastFrame', p => {
  const soubor = `${String(++cislo).padStart(5, '0')}.jpg`;
  writeFileSync(join(RAMCE, soubor), Buffer.from(p.data, 'base64'));
  ramce.push({ soubor, t: p.metadata.timestamp });
  b.posli('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
});
const znacka = nazev => { znacky.push({ nazev, t: Date.now() / 1000 }); log('▸', nazev); };

const mys = async (type, x, y) => b.posli('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
const kde = async (sel, dx = 0, dy = 0) => {
  const c = await b.js(`__rez.stred(${JSON.stringify(sel)}, ${dx}, ${dy})`);
  if (!c) throw new Error('Nenalezeno: ' + sel);
  return c;
};
async function kurzorNa(sel, ms = 750, dx = 0, dy = 0) {
  const c = typeof sel === 'string' ? await kde(sel, dx, dy) : sel;
  await b.js(`__rez.kurzorNa(${c.x}, ${c.y}, ${ms})`);
  const s = await b.js(`__rez.naObrazovce(${c.x}, ${c.y})`);
  await mys('mouseMoved', s.x, s.y);
  return s;
}
async function klik(sel, ms = 750, dx = 0, dy = 0) {
  const s = await kurzorNa(sel, ms, dx, dy);
  await cekej(160);
  await b.js(`__rez.stisk(true)`);
  await mys('mousePressed', s.x, s.y);
  await cekej(90);
  await mys('mouseReleased', s.x, s.y);
  await b.js(`__rez.stisk(false)`);
}
const kamera = (c, s, ms) => b.js(`__rez.kamera(${c.x}, ${c.y}, ${s}, ${ms})`);

await b.posli('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
await cekej(250);
// pohnout kurzorem o pixel, ať první snímek přijde hned
await b.js(`__rez.kurzorNa(1151, 773, 30)`);
znacka('zacatek');
await cekej(1300);

/* 1 · Stanice: naskenovat podnos → 3D linka (sken lístečku, zbytky do koše na váze, 108 g) */
await klik('#naskenovat', 850);
znacka('3d');
b.js(`__rez.kurzorNa(470, 700, 1100)`);              // kurzor stranou, mimo přiblížený záběr
await cekej(650);                                   // stránka dojede ke scéně
const scena = await kde('#scena');
await kamera({ x: scena.x, y: scena.y + 4 }, 1.7, 1500);
await cekej(6900);                                  // t ≈ 9,1 s animace
znacka('vaha');
await cekej(1150);                                  // displej váhy 108 g, STABILNÍ (10,3 s)
await b.js(`__rez.kameraZpet(850)`);
for (let i = 0; i < 40; i++) { if (await b.js(`!document.getElementById('spojeni').hidden`)) break; await cekej(80); }
znacka('spojeni');
await b.js(`__rez.kurzorNa(1210, 720, 900)`);
// fáze Fotka → Váha → Spojení → Výsledek se přepínají samy (2,6 s)
for (let i = 0; i < 60; i++) { if (await b.js(`document.getElementById('sp-plocha').dataset.faze === '3'`)) break; await cekej(100); }
znacka('vysledek');
await cekej(700);
const vysl = await kde('.sp-vysledek .sp-vysl-radky');
await kamera({ x: vysl.x - 10, y: vysl.y - 60 }, 1.22, 1300);
await cekej(1900);
await b.js(`__rez.kameraZpet(800)`);

/* 2 · Uložit k pacientovi → zápis do IRIS přes FHIR */
await klik('[data-sp="ulozit"]', 800);
znacka('ulozit');
for (let i = 0; i < 40; i++) { if (/IRIS FHIR/.test(await b.js(`document.getElementById('hlaska').textContent`))) break; await cekej(100); }
znacka('iris');
log('hláška:', await b.js(`document.getElementById('hlaska').textContent`));
await kurzorNa('#podnosy li .stav', 900, 66, 18);
await cekej(2300);

/* 3 · Pacient: co dnes chybí, 5. den pod 75 %, doporučení s důvodem; pak Oddělení */
await klik('a[data-nav="pacient"]', 800);
znacka('pacient');
await cekej(300);
await kurzorNa('#obr-pacient .hlavni-karta .hk-proc', 900, 60, 14);
await cekej(1700);
await b.js(`__rez.posun(215, 1300)`);
await kurzorNa('#obr-pacient ul.skupina.proc li .duvod', 900, 40, 12);
await cekej(2300);
await klik('a[data-nav="oddeleni"]', 800);
znacka('oddeleni');
await cekej(250);
await kurzorNa('#obr-oddeleni li a.cerstvy', 800, -260, 0).catch(() => {});
await cekej(2000);

/* 4 · NIS: karta pacienta, jak ji otevře lékař; nový řádek z IRIS se zvýrazní */
await klik('a[data-nav="nis"]', 800);
znacka('nis');
// nejdřív počkat na vykreslení z IRIS (stránka se po přepnutí vrací nahoru), pak posunout
for (let i = 0; i < 30; i++) { if (await b.js(`!!document.querySelector('#obr-nis .nisw-radek')`)) break; await cekej(100); }
log('řádek NIS nový:', await b.js(`!!document.querySelector('#obr-nis .nisw-radek.cerstvy')`), '|', await b.js(`(document.querySelector('#obr-nis .nisw-detail') || {}).textContent?.replace(/\\s+/g, ' ').trim()`));
await b.js(`__rez.posun(205, 1000)`);              // karta NIS doprostřed záběru (řádek nad titulkem)
await kurzorNa('#obr-nis .nis-spojeni.ok b', 800, 96, 12);   // „Připojeno k IRIS FHIR“
await cekej(900);
const radek = await kde('#obr-nis .nisw-radek');
b.js(`__rez.kurzorNa(${radek.x + 160}, ${radek.y + 230}, 1000)`);  // kurzor do prázdného místa pod tabulkou, ať řádek nezakrývá
await kamera({ x: radek.x - 150, y: radek.y + 30 }, 1.3, 1400);
znacka('nis-radek');
await cekej(2300);
await b.js(`__rez.kameraZpet(800)`);
await klik('#obr-nis .nisw-detail-tl [data-fhir^="r4/"]', 800);
znacka('fhir');
await cekej(150);
await b.js(`__rez.nahoru()`);                      // kurzor nad dialog (horní vrstva)
for (let i = 0; i < 30; i++) { if ((await b.js(`document.getElementById('fhir-json').textContent.length`)) > 50) break; await cekej(100); }
log('FHIR dialog:', await b.js(`document.getElementById('fhir-cap').textContent + ' | ' + document.getElementById('fhir-titulek').textContent + ' | ' + document.getElementById('fhir-popis').textContent`));
await kurzorNa('#fhir-json', 1100, 120, 40);
await cekej(2600);
znacka('konec');
await cekej(400);
await b.posli('Page.stopScreencast');
await cekej(300);

writeFileSync(join(VYSTUP, 'ramce.json'), JSON.stringify(ramce));
writeFileSync(join(VYSTUP, 'znacky.json'), JSON.stringify(znacky, null, 1));
const d = ramce.map((r, i) => (i ? r.t - ramce[i - 1].t : 0)).slice(1).sort((a, c) => a - c);
log(`snímků ${ramce.length}, ${(ramce.at(-1).t - ramce[0].t).toFixed(1)} s, medián Δ ${(d[d.length >> 1] * 1000).toFixed(0)} ms, p99 ${(d[Math.floor(d.length * 0.99)] * 1000).toFixed(0)} ms, chyby v konzoli: ${b.chyby.length}`, b.chyby.slice(0, 3));
b.zavri();
process.exit(0);
