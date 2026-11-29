// Dosyta · video „průchod aplikací“, krok 1: natočí průchod demem v Chromu bez okna.
// Snímky obrazovky (Page.startScreencast) se ukládají s časovou značkou jako JPEG, k tomu značky scén pro střih a titulky.
//
// Předpoklady: běží `python3 aplikace/server.py --ukazka` (port 8787) a IRIS v Dockeru (záložka NIS čte z FHIR).
// Uložení na Stanici zapíše do IRIS novou verzi oběda 4127. Po natáčení: `python3 integrace/nahraj-pacienty.py`.
//
// Použití: node nahraj.mjs <výstupní složka>        (např. …/scratchpad/video/zaznam)
// Okno 1440 × 810 CSS px s hustotou 4/3 = snímky 1920 × 1080. Tempo: pohyby kurzoru a kamery ~400 ms, žádné čekání nad 1 s.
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
// server.py neobsluhuje .mp4 (POVOLENE_PRIPONY), takže klip linky media/stanice.mp4 by vrátil 404 a panel by ukázal jen plakát.
// Aplikace se nemění: prohlížeči při natáčení podstrčíme klip přímo ze souboru (CDP Fetch), stejně jako ho servíruje Netlify.
const KLIP_SOUBOR = join(ZDE, '../../../aplikace/media/stanice.mp4');
const klipData = readFileSync(KLIP_SOUBOR).toString('base64');
b.na('Fetch.requestPaused', p => {
  b.posli('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, body: klipData,
    responseHeaders: [{ name: 'Content-Type', value: 'video/mp4' }, { name: 'Content-Length', value: String(Buffer.from(klipData, 'base64').length) }, { name: 'Cache-Control', value: 'no-store' }] }).catch(e => log('klip:', e.message));
});
await b.posli('Fetch.enable', { patterns: [{ urlPattern: '*/media/stanice.mp4*', requestStage: 'Request' }] });
// nejdřív karta NIS (jako by ji lékař měl otevřenou): aplikace si zapamatuje, co v IRIS je, a nový zápis pak zvýrazní
await b.jdi(APP + '#/nis/4127', 1500);
for (let i = 0; i < 40; i++) { if (await b.js(`!!document.querySelector('#obr-nis .nis-spojeni.ok') && !!document.querySelector('#obr-nis .nisw-radek')`)) break; await cekej(250); }
const stavNis = await b.js(`(document.querySelector('#obr-nis .nis-spojeni') || {}).textContent || ''`);
log('NIS před natáčením:', stavNis.replace(/\s+/g, ' ').trim());
if (!/Připojeno k IRIS/.test(stavNis)) { console.error('IRIS není připojen, natáčení by neukázalo živá data.'); process.exit(1); }
await b.js(`location.hash = '#/stanice'`);
// panel „Jak to funguje“ hraje klip media/stanice.mp4 (stanice-video.js): počkat, až je načtený
for (let i = 0; i < 60; i++) { if (await b.js(`!document.querySelector('#prehrat').disabled && (document.querySelector('#scena .scena-video') || {}).readyState >= 3`)) break; await cekej(250); }
const stavKlipu = await b.js(`(() => { const v = document.querySelector('#scena .scena-video'); return v ? v.readyState + ' / ' + v.duration + ' s' : 'není'; })()`);
log('klip linky:', stavKlipu);
if (!/^[34] /.test(stavKlipu)) { console.error('Klip media/stanice.mp4 se nenačetl, natáčení by ukázalo jen plakát.'); process.exit(1); }
await cekej(400);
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
await cekej(800);

const M = 420;                                       // pohyb kurzoru a kamery (ms)

/* 1 · Stanice: naskenovat podnos → klip linky (sken lístečku, kamera, zbytky do koše na váze) → fotka + váha */
await klik('#naskenovat', M);
znacka('3d');
const KLIP = 'document.querySelector("#scena .scena-video")';
b.js(`__rez.kurzorNa(560, 700, ${M + 200})`);         // kurzor stranou, mimo přiblížený záběr
await cekej(450);                                   // stránka dojede ke scéně
const scena = await kde('#scena');
await kamera({ x: scena.x, y: scena.y + 4 }, 1.8, 500);
// kamera zpět těsně před koncem klipu (na konci se sám otevře překryv Fotka + váha)
for (let i = 0; i < 200; i++) { if (await b.js(`(${KLIP}.duration - ${KLIP}.currentTime) < 0.55 || ${KLIP}.ended`)) break; await cekej(40); }
znacka('vaha');
await b.js(`__rez.kameraZpet(${M})`);
for (let i = 0; i < 40; i++) { if (await b.js(`!document.getElementById('spojeni').hidden`)) break; await cekej(40); }
znacka('spojeni');
// fáze Fotka → Váha → Spojení → Výsledek: klik na „Další“ dřív, než by se přepnuly samy (2,6 s)
const dalsi = '[data-sp="dalsi"]';
await kurzorNa(dalsi, 700, -10, 4);
await cekej(1350);
for (const faze of ['1', '2']) {
  await klik(dalsi, 200, -10, 4);
  await cekej(faze === '1' ? 2000 : 2150);           // váha dováží 108 g / čísla se přelijí do řádků
}
await klik(dalsi, 200, -10, 4);
for (let i = 0; i < 30; i++) { if (await b.js(`document.getElementById('sp-plocha').dataset.faze === '3'`)) break; await cekej(40); }
znacka('vysledek');
await cekej(250);
const vysl = await kde('.sp-vysledek .sp-vysl-radky');
b.js(`__rez.kurzorNa(${vysl.x + 380}, ${vysl.y + 120}, ${M + 100})`);
await kamera({ x: vysl.x - 10, y: vysl.y - 60 }, 1.22, 500);
await cekej(1000);
await b.js(`__rez.kameraZpet(${M})`);

/* 2 · Uložit k pacientovi → zápis do IRIS přes FHIR */
await klik('[data-sp="ulozit"]', M);
znacka('ulozit');
for (let i = 0; i < 40; i++) { if (/IRIS FHIR/.test(await b.js(`document.getElementById('hlaska').textContent`))) break; await cekej(50); }
znacka('iris');
log('hláška:', await b.js(`document.getElementById('hlaska').textContent`));
await kurzorNa('#podnosy li .stav', M, 66, 18);
await cekej(1000);
await kurzorNa('#podnosy li .p-pruh', M, 40, 14);
await cekej(700);

/* 3 · Pacient: co dnes chybí, 5. den pod 75 %, doporučení s důvodem; pak Oddělení */
await klik('a[data-nav="pacient"]', M);
znacka('pacient');
await cekej(200);
await kurzorNa('#obr-pacient .hlavni-karta .hk-proc', M, 60, 14);
await cekej(1000);
b.js(`__rez.posun(215, 800)`);
await cekej(350);
await kurzorNa('#obr-pacient ul.skupina.proc li .duvod', M, 40, 12);
await cekej(1000);
b.js(`__rez.posun(560, 900)`);                       // návrh na zítra z jídel FNUSA
await cekej(300);
await kurzorNa('#obr-pacient ul.navrh li .n-bilk', M, 26, 10);
await cekej(1000);
await klik('a[data-nav="oddeleni"]', M);
znacka('oddeleni');
await cekej(150);
await kurzorNa('#obr-oddeleni li a.cerstvy', M, -260, 0).catch(() => {});
await cekej(1000);

/* 4 · NIS: karta pacienta, jak ji otevře lékař; nový řádek z IRIS se zvýrazní */
await klik('a[data-nav="nis"]', M);
znacka('nis');
// počkat na nová data z IRIS (zvýrazněný řádek), pak kartu posunout doprostřed záběru
for (let i = 0; i < 40; i++) { if (await b.js(`!!document.querySelector('#obr-nis .nisw-radek.cerstvy')`)) break; await cekej(50); }
log('řádek NIS nový:', await b.js(`!!document.querySelector('#obr-nis .nisw-radek.cerstvy')`), '|', await b.js(`(document.querySelector('#obr-nis .nisw-detail') || {}).textContent?.replace(/\\s+/g, ' ').trim()`));
b.js(`__rez.posun(205, 650)`);
await cekej(250);
await kurzorNa('#obr-nis .nis-spojeni.ok b', M, 96, 12);   // „Připojeno k IRIS FHIR“
await cekej(900);
const radek = await kde('#obr-nis .nisw-radek');
b.js(`__rez.kurzorNa(${radek.x + 160}, ${radek.y + 230}, ${M + 100})`);
await kamera({ x: radek.x - 150, y: radek.y + 30 }, 1.3, 500);
znacka('nis-radek');
await cekej(1000);
b.js(`__rez.kurzorNa(${radek.x - 20}, ${radek.y + 200}, ${M + 100})`);
await cekej(700);
await b.js(`__rez.kameraZpet(${M})`);
await klik('#obr-nis .nisw-detail-tl [data-fhir^="r4/"]', M);
znacka('fhir');
await cekej(100);
await b.js(`__rez.nahoru()`);                      // kurzor nad dialog (horní vrstva)
for (let i = 0; i < 30; i++) { if ((await b.js(`document.getElementById('fhir-json').textContent.length`)) > 50) break; await cekej(50); }
log('FHIR dialog:', await b.js(`document.getElementById('fhir-cap').textContent + ' | ' + document.getElementById('fhir-titulek').textContent + ' | ' + document.getElementById('fhir-popis').textContent`));
await kurzorNa('#fhir-json', M, 160, 40);
await cekej(300);
// v JSON dolů k číslům: procenta, čtvrtina P.1146, energie
const yHodnota = await b.js(`(() => { const p = document.getElementById('fhir-json'); const i = p.textContent.indexOf('"valueQuantity"'); if (i < 0) return 0; const radku = p.textContent.slice(0, i).split('\\n').length; const lh = parseFloat(getComputedStyle(p).lineHeight) || 20; return Math.max(0, radku * lh - 60); })()`);
await b.js(`__rez.posunPrvek('#fhir-json', ${yHodnota}, 1100)`);
await cekej(1000);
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
