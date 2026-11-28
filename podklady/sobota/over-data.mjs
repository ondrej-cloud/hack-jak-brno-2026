// over-data.mjs (TSK-B): ověří data/mereni.js, ukazka.js a tym.js bez prohlížeče (spec skládání kap. 10.5).
// Používá tentýž kód jako panel Data v prezentaci (prezentace/js/over-data.js), jen ho pustí v node:vm.
//
//   node podklady/sobota/over-data.mjs                     ostrá data, podle NASTAVENI.kontrola ('noc' X jen vypíše)
//   node podklady/sobota/over-data.mjs --kontrola final    X (null) je chyba (sobota po doplnění)
//   node podklady/sobota/over-data.mjs --test test         jako ?data=test (data/test/mereni.js, ukazka.js, tym.js)
//   node podklady/sobota/over-data.mjs --test s6-n12       jako ?data=s6-n12 (data/test/s6-n12.js přes ostrá data)
//   node podklady/sobota/over-data.mjs --vsechny-testy     každý soubor v data/test/ zvlášť (kontrola zkušebních sad)
//   --koren <prezentace>   --json
// Exit: 0 bez chyb, 1 chyby v datech, 2 nástroj selhal.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
const PREZENTACE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'prezentace', 'v2');
function argumenty(argv = process.argv.slice(2)) { const a = { _: [] }; for (let i = 0; i < argv.length; i++) { const s = argv[i]; if (s.startsWith('--')) { const k = s.slice(2), d = argv[i + 1]; if (d !== undefined && !d.startsWith('--')) { a[k] = d; i++; } else a[k] = true; } else a._.push(s); } return a; }

const OSTRE = ['data/nastaveni.js', 'data/mereni.js', 'data/ukazka.js', 'data/tym.js'];

function nactiDoKontextu(ctx, koren, rel, chyby) {
  const f = path.join(koren, rel);
  if (!fs.existsSync(f)) { chyby.push({ druh: 'chybi', soubor: rel }); return false; }
  const kod = fs.readFileSync(f, 'utf8').replace(/^﻿/, '');
  try {
    new vm.Script(kod, { filename: rel }).runInContext(ctx, { timeout: 2000 });
    return true;
  } catch (e) {
    const m = String(e.stack || '').match(new RegExp(rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':(\\d+)'));
    chyby.push({ druh: 'chyba', soubor: rel, radek: m ? +m[1] : 0, zprava: e.message });
    return false;
  }
}

// Ostrá data mají uvnitř window.X = … čistý JSON (spec kap. 10.1)
function cistyJson(koren, rel) {
  const f = path.join(koren, rel);
  if (!fs.existsSync(f)) return [];
  const kod = fs.readFileSync(f, 'utf8').replace(/^﻿/, '');
  const ven = [];
  const re = /window\.([A-Z_][A-Z0-9_]*)\s*=\s*/g;
  let m, nalezeno = 0;
  while ((m = re.exec(kod))) {
    nalezeno++;
    const i = re.lastIndex;
    let telo;
    if (kod[i] === '{' || kod[i] === '[') {
      // vyvážené závorky, řetězce v uvozovkách přeskočím
      let hloubka = 0, v = null, j = i;
      for (; j < kod.length; j++) {
        const c = kod[j];
        if (v) { if (c === '\\') j++; else if (c === v) v = null; continue; }
        if (c === '"' || c === "'") v = c;
        else if (c === '{' || c === '[') hloubka++;
        else if (c === '}' || c === ']') { hloubka--; if (hloubka === 0) break; }
      }
      telo = kod.slice(i, j + 1);
    } else telo = kod.slice(i).split(/;|\n/)[0].trim();
    try { JSON.parse(telo); } catch (e) { ven.push(`${rel}: uvnitř window.${m[1]} = … není čistý JSON (${e.message}). Prohlížeč to možná snese, ale klíče patří do uvozovek, texty do "dvojitých uvozovek" a čárka za posledním řádkem pryč.`); }
  }
  if (!nalezeno && /^data\/(mereni|ukazka|tym)\.js$/.test(rel)) ven.push(`${rel}: nenašel jsem „window.X = { … };“`);
  return ven;
}

export function overData({ koren = PREZENTACE, test = null, kontrola = null } = {}) {
  const sandbox = { console: { log() {}, warn() {}, error() {} } };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  sandbox.location = { search: '' }; sandbox.URLSearchParams = URLSearchParams;
  const ctx = vm.createContext(sandbox);
  const CHYBY_NACTENI = [];
  const dalsi = fs.existsSync(path.join(koren, 'data')) ? fs.readdirSync(path.join(koren, 'data')).filter(f => /^[a-z0-9-]+\.js$/.test(f)).map(f => 'data/' + f).filter(r => !OSTRE.includes(r)) : [];
  for (const rel of [...OSTRE, ...dalsi]) nactiDoKontextu(ctx, koren, rel, CHYBY_NACTENI);
  const nactene = [...OSTRE, ...dalsi];
  if (test) {
    const sady = test === 'test' ? ['mereni', 'ukazka', 'tym'] : String(test).split(',').filter(s => /^[a-z0-9-]+$/.test(s));
    for (const s of sady) { const rel = `data/test/${s}.js`; nactiDoKontextu(ctx, koren, rel, CHYBY_NACTENI); nactene.push(rel); }
  }
  const varovaniJson = test ? [] : nactene.filter(r => !/^data\/test\//.test(r)).flatMap(r => cistyJson(koren, r));
  if (!nactiDoKontextu(ctx, koren, 'js/over-data.js', [])) throw new Error('nejde načíst prezentace/js/over-data.js');
  const vysl = sandbox.OVER_DATA({ CHYBY_NACTENI: CHYBY_NACTENI.filter(c => /^data\//.test(c.soubor) && c.soubor !== 'data/nastaveni.js'), kontrola: kontrola || undefined, MERENI: sandbox.MERENI, UKAZKA: sandbox.UKAZKA, TYM: sandbox.TYM, NASTAVENI: sandbox.NASTAVENI, ZAVER: sandbox.ZAVER, CITAT_S2: sandbox.CITAT_S2, S1_PULKA: sandbox.S1_PULKA, S1_FOTO: sandbox.S1_FOTO });
  // chyba v nastaveni.js prezentaci neshodí (engine má výchozí hodnoty), ale je vážná
  for (const c of CHYBY_NACTENI.filter(c => c.soubor === 'data/nastaveni.js')) vysl.chyby.push(`data/nastaveni.js: ${c.druh === 'chybi' ? 'soubor chybí' : 'chyba na řádku ' + c.radek + ': ' + c.zprava}`);
  vysl.varovani.push(...varovaniJson);
  return { ...vysl, nactene, test };
}

function vypis(v, nazev) {
  const r = [];
  r.push(`over-data ${nazev}: ${v.chyby.length ? v.chyby.length + ' chyb' : 'bez chyb'} · ${v.varovani.length} upozornění · ${v.nully.length}× X · kontrola: ${v.kontrola}${v.testovaci ? ' · TESTOVACÍ data' : ''}`);
  for (const c of v.chyby) r.push(`  chyba: ${c}`);
  for (const c of v.varovani) r.push(`  pozor: ${c}`);
  if (v.nully.length) r.push(`  X (${v.nully.length}): ${v.nully.slice(0, 14).join(', ')}${v.nully.length > 14 ? ' …' : ''}`);
  const o = v.odvozene;
  r.push(`  odvozené do řeči: n = ${o.n ?? 'X'} · chyba Dojezeno = ${o.chyba_dojezeno_g ?? 'X'} g · od oka = ${o.chyba_oko_g ?? 'X'} g${o.vitez ? ' · přesnější: ' + ({ dojezeno: 'Dojezeno', oko: 'od oka', remiza: 'remíza' }[o.vitez]) : ''}`);
  return r.join('\n');
}

async function main() {
  const a = argumenty();
  if (a.help || a.h) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n')); return 0; }
  const koren = a.koren ? path.resolve(a.koren) : PREZENTACE;
  const kontrola = a.kontrola ? String(a.kontrola) : null;
  if (a['vsechny-testy']) {
    const dir = path.join(koren, 'data', 'test');
    const sady = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^[a-z0-9-]+\.js$/.test(f)).map(f => f.slice(0, -3)) : [];
    const vysledky = sady.map(s => ({ sada: s, ...overData({ koren, test: s, kontrola }) }));
    if (a.json) console.log(JSON.stringify(vysledky, null, 1));
    else for (const v of vysledky) console.log(vypis(v, `data/test/${v.sada}.js`) + '\n');
    return vysledky.some(v => v.chyby.some(c => !/ZKUŠEBNÍ data|zástupná fotka/.test(c))) ? 1 : 0;
  }
  const v = overData({ koren, test: a.test ? String(a.test) : null, kontrola });
  if (a.json) console.log(JSON.stringify(v, null, 1));
  else console.log(vypis(v, a.test ? `(+ data/test: ${a.test})` : '(ostrá data)'));
  return v.chyby.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then(k => { process.exitCode = k; }, e => { console.error('over-data.mjs selhal:', e.message); process.exitCode = 2; });
}
