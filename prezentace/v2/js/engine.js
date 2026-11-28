// engine.js — kroky, přechody, video, data a režimy prezentace (TSK-A). Klasický skript, bez modulů.
// Smlouva se snímky: spec skládání kap. 5 a 6, šablona v zdroj/sablona/.
//
// Princip (spec kap. 0.1): KONEČNÝ STAV KAŽDÉHO KROKU POPISUJE CSS (třídy k1, k2 … na <section>).
// Animace přes WAAPI jen „přijíždějí“ z výchozího stavu do stavu v CSS (fill: backwards).
// Skok na konec je proto vždy finish() všech animací: stisk během animace, šipka zpět, tisk, reduced motion.
//
// Okamžitý režim: při skoku (←, číslo snímku, #hash, tisk, ?stav=konec, reduced motion) engine zavolá
// vstup(k, ctx) snímku s ctx.okamzite === true. Animace se nevytvoří, ctx.pozdeji(fn) proběhne hned
// jako fn(true), video rovnou ukáže konečný obrázek. Snímek tak nemusí konečný stav psát dvakrát.
//
// Ovládání: → mezerník PageDown Enter = další krok · ← PageUp Backspace = zpět · 1–9 · Home/End · F celá obrazovka
//   · B/. zatemnění · N poznámky · O okno řečníka · Z zkouška (D panel Data) · K projektor · T téma · M mřížka
//   · R přehrát snímek znovu · P samočinný průchod podle kostry. F5 je zachycené (klikátka).
// Adresa: #4.2 = snímek 4, konečný stav kroku 2 · ?klíč=hodnota přepíše data/nastaveni.js · ?data=test · ?stav=konec
// API pro testy (window.PREZENTACE): pripraveno, stav(), dalsi(), predchozi(), jdi(s, k), dokonci(), prehraj(),
//   uvod(), zatemni(ano), odtemni(), chybejici(), log, chyby, pismo, verze, nastaveni, data, odvozene, rezim(nazev).
// Režie 03:40: ctx.vynor(sel, o) = vynoření čísla z účaří (G6); hook SNIMKY.sN.uvod(ctx) = úvodní jízda na kroku 0
//   (G8, jen při NASTAVENI.s1uvod === 'opona', spouští ji zrušení zatemnění nebo R); <video data-kdyz="klic=hodnota">
//   = klip se načte jen při té variantě; krytí videa se při předávce animuje jen z aktuální hodnoty (G2.2).
(function () {
  'use strict';

  const W = 1920, H = 1080;
  const html = document.documentElement;

  // ---------- Výchozí hodnoty (když data/nastaveni.js chybí nebo je rozbitý) ----------
  const VYCHOZI_NASTAVENI = {
    tema: 'svetle', texty: 'tym', hmota: 'studena', video: 'vp9', rezim: 'prezentace', kontrola: 'noc',
    pohyb: 'auto', odskok_ms: 200, opona_ms: 700,
    s1: 'model', s1fixa: 'fixa', s1maso: 'rozsviti', s1kruh: 'fixa', s1tah: 'ruka', s1cislo: 'tym', s1pulka: 'na-talir', s1uvod: 'opona', s1cislo_ms: 4800,
    s2linky: 'ano', s2cislice: 'proporcni', s2nula: 'inkoust', s2barva: 'cislo', s2vynor: 'vse', s2pruh: 'popis',
    s3kroky: 1, s3studie: 'vstup', s3studie_ms: 16500,
    s4popisky: 'v-klidu', s4hledacek: false, s4cisla: 'tym', s4rezim: 'video', s4zvyrazneni: 'ano', s4stitek: 'vpravo', s4usazeni: 'ano', s4nahledy: 'odsazene',
    s5: 'zaznam', s5ram: 'ploche', s5stopky: 'nadpis', s5barvy: 'jedna', s5displej: 'tmavy', s5bezzaznamu: 'karta',
    s6graf: 'sloupce', s6fotka: 'dlazdice', s6oko: 'cas', s6: 's-fotkou', s6barvy: 'data', s6cisla: 'stejne', s6oko_ms: 7000, s6tabulka: 'ne', s6spojka: 'ne',
    s8pohyb: 'posun', s8stopa: 'obrys', s8vyrez: 'talir', s8rozvrzeni: 'zed',
    s9barva: 'tym', s9pohyb: 'rec'
  };
  // Výchozí data: všechno null = X (spec kap. 10.2). Skutečná data přepíšou, co obsahují.
  const VYCHOZI_DATA = {
    MERENI: { datum: null, podnosy: [], bilkoviny_chyba_pct: null, cas_na_podnos_s: null },
    UKAZKA: {
      video: null, t_foto: null, t_vysledek: null, cas_zpracovani_s: null,     // video null = záznam ještě není
      slozky: [
        { nazev: 'Maso', snedeno_pct: null, t: null }, { nazev: 'Brambory', snedeno_pct: null, t: null },
        { nazev: 'Kapusta', snedeno_pct: null, t: null }, { nazev: 'Polévka', snedeno_pct: null, t: null }
      ],
      den: { kcal: null, cil_kcal: null, bilkoviny_g: null, t: null }, upozorneni_t: null
    },
    TYM: { jmena: null, kontakt: null },
    KOTVY_S4: {}
  };
  // Plán řeči podle kostry a PLAN.md kap. 2 (sekundy na snímek) pro režim zkouška.
  const PLAN_S = { 1: 20, 2: 15, 3: 25, 4: 24, 5: 36, 6: 20, 7: 26, 8: 20, 9: 15 };
  // Režim P (podklady): sekundy 12 stisků podle kostry (spec kap. 11; s1 podle TS1: ½ v 3,9 s, „Jenže“ v 9,4 s)
  const PODKLADY_CASY = [3.9, 9.4, 20, 35, 60, 70, 84, 120, 124, 140, 166, 186];

  // Křivky a délky z bible kap. 7 (ctx.K).
  const K = Object.freeze({
    prichod: 'cubic-bezier(.16, 1, .3, 1)',
    odchod: 'cubic-bezier(.7, 0, .84, 0)',
    presun: 'cubic-bezier(.65, 0, .35, 1)',
    kresba: 'cubic-bezier(.45, 0, .2, 1)',
    d: Object.freeze({ text: 520, rozestup: 70, linka: 600, ztlumeni: 600, prolnuti: 320, sdileny: 750, konecVidea: 200, zaloha: 600 }),
    // „odkud“ stavy pro ctx.animuj: konec je vždy stav v CSS
    textPrichod: Object.freeze({ opacity: 0, translate: '0 18px' }),
    prolnuti: Object.freeze({ opacity: 0 }),
    zdolu: Object.freeze({ opacity: 0, translate: '0 40px' }),
    zleva: Object.freeze({ opacity: 0, translate: '-40px 0' }),
    zprava: Object.freeze({ opacity: 0, translate: '40px 0' }),
    meritko: Object.freeze({ opacity: 0, scale: '.96' })
  });

  // ---------- Stav ----------
  const P = window.PREZENTACE = {
    pripraveno: false,
    verze: '',
    nahled: '',
    log: [],
    chyby: [],
    pismo: null,
    nastaveni: null,
    data: null,
    odvozene: null,
    stav, dalsi, predchozi, jdi, dokonci, chybejici, start, prehraj, uvod,
    zatemni: ano => zatemni(ano), odtemni: () => odtemni(),
    rezim: prepniRezim
  };

  let platno = null;
  let snimky = [];                 // [{el, n, nazev, kroky, min, modul}]
  let iAkt = 0, krokAkt = 0;
  let beh = null;                  // běžící krok
  let vt = null, vtId = 0, vtZmena = null;
  let bezPohybu = false;
  let nastaveni = {};
  let data = {};
  let ODVOZENE = {};
  const klipy = {};                // název → záznam klipu
  let posledniStisk = 0;
  let zatemneno = false;
  let spusteno = false;
  let poOdkryti = null;
  let stopkyStart = 0, naSnimkuOd = 0, krokOd = 0;
  let hud = null, panel = null;
  const chybyDat = [];

  const t0 = performance.now();
  function cas() { return Math.round(performance.now() - t0); }
  function loguj(udalost, extra) {
    const z = { t: cas(), snimek: snimky[iAkt] ? snimky[iAkt].n : 0, krok: krokAkt, udalost };
    if (extra !== undefined) z.extra = extra;
    P.log.push(z);
    if (P.log.length > 800) P.log.splice(0, P.log.length - 800);
  }
  function chyba(rec, hook, e) {
    const z = { t: cas(), snimek: rec ? rec.n : 0, hook, zprava: String((e && e.message) || e), stack: e && e.stack ? String(e.stack).split('\n').slice(0, 4).join(' | ') : '' };
    P.chyby.push(z);
    loguj('chyba', hook + ': ' + z.zprava);
    try { console.error('[prezentace] s' + z.snimek + ' ' + hook + ': ' + z.zprava); } catch (_) { /* nic */ }
  }
  function bezpecne(rec, hook, fn) {
    try { return fn(); } catch (e) { chyba(rec, hook, e); return undefined; }
  }

  // ---------- Nastavení a data ----------
  function parsuj(v, puvodni) {
    if (typeof puvodni === 'number') { const x = Number(v); return isFinite(x) ? x : puvodni; }
    if (typeof puvodni === 'boolean') return v === '1' || v === 'true' || v === 'ano';
    if (typeof puvodni === 'string') return v;
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v;
  }
  function nactiNastaveni() {
    const zdroj = (window.NASTAVENI && typeof window.NASTAVENI === 'object') ? window.NASTAVENI : null;
    if (!zdroj) chybyDat.push({ soubor: 'data/nastaveni.js', druh: 'chybi', zprava: 'NASTAVENI chybí, platí výchozí hodnoty' });
    const n = Object.assign({}, VYCHOZI_NASTAVENI, zdroj || {});
    const q = new URLSearchParams(location.search);
    q.forEach((v, k) => { if (!['data', 'stav', 'scenar'].includes(k)) n[k] = parsuj(v, n[k]); });
    return n;
  }
  function jeObjekt(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function slouc(vychozi, x) {
    if (!jeObjekt(vychozi)) return x === undefined ? vychozi : x;
    const out = {};
    Object.keys(vychozi).forEach(k => { out[k] = vychozi[k]; });
    if (jeObjekt(x)) Object.keys(x).forEach(k => { out[k] = jeObjekt(vychozi[k]) && jeObjekt(x[k]) ? slouc(vychozi[k], x[k]) : x[k]; });
    return out;
  }
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }
  function pripravData() {
    const SOUBORY = { MERENI: 'data/mereni.js', UKAZKA: 'data/ukazka.js', TYM: 'data/tym.js', KOTVY_S4: 'data/kotvy-s4.js' };
    data = {};
    Object.keys(VYCHOZI_DATA).forEach(k => {
      const x = window[k];
      if (x === undefined || x === null || typeof x !== 'object') {
        chybyDat.push({ soubor: SOUBORY[k], druh: 'chybi', zprava: 'window.' + k + ' chybí, platí výchozí (X)' });
        data[k] = kopie(VYCHOZI_DATA[k]);
      } else data[k] = slouc(kopie(VYCHOZI_DATA[k]), x);
      window[k] = data[k];
    });
    ODVOZENE = odvod(data.MERENI);
    window.ODVOZENE = ODVOZENE;
    P.data = data; P.odvozene = ODVOZENE;
  }
  function jeCislo(x) { return typeof x === 'number' && isFinite(x); }
  // Odvozené hodnoty (spec kap. 10.4, bible kap. 5.3): n, průměrné absolutní chyby, kdo vyhrál.
  function odvod(M) {
    const p = (M && Array.isArray(M.podnosy)) ? M.podnosy : [];
    // stejné pravidlo jako js/over-data.js (TSK-B): podnos se počítá, jen když má všechny tři hodnoty jako čísla 0–2000 g
    const g = v => jeCislo(v) && v >= 0 && v <= 2000;
    const plne = p.filter(x => x && g(x.snedeno_vaha_g) && g(x.snedeno_dojezeno_g) && g(x.snedeno_oko_g));
    const n = plne.length;
    const prumer = f => n ? Math.round(plne.reduce((s, x) => s + Math.abs(f(x)), 0) / n) : null;
    const cd = prumer(x => x.snedeno_dojezeno_g - x.snedeno_vaha_g);
    const co = prumer(x => x.snedeno_oko_g - x.snedeno_vaha_g);
    return {
      n: n || null,
      chyba_dojezeno_g: cd,
      chyba_oko_g: co,
      // kdo má menší průměrnou chybu (po zaokrouhlení, jak je vidět na snímku): 'dojezeno' | 'oko' | 'remiza' | null
      vitez: (cd === null || co === null) ? null : (cd < co ? 'dojezeno' : cd > co ? 'oko' : 'remiza'),
      // podnosy s chybou se znaménkem (odhad − váha) pro graf s6, v pořadí ze souboru
      podnosy: plne.map(x => ({ id: x.id, vaha_g: x.snedeno_vaha_g, chyba_dojezeno_g: x.snedeno_dojezeno_g - x.snedeno_vaha_g, chyba_oko_g: x.snedeno_oko_g - x.snedeno_vaha_g }))
    };
  }
  function ziskej(cesta) {
    const casti = String(cesta).replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
    const koreny = { MERENI: data.MERENI, UKAZKA: data.UKAZKA, TYM: data.TYM, KOTVY_S4: data.KOTVY_S4, ODVOZENE, NASTAVENI: nastaveni };
    let x = koreny[casti.shift()];
    for (const c of casti) { if (x === null || x === undefined) return null; x = x[c]; }
    return x === undefined ? null : x;
  }
  // Vazba data-hodnota → text (spec kap. 10.3). null = čárkované X s odznakem DOPLNIT v režimu zkouška.
  function vazHodnoty(koren) {
    (koren || platno).querySelectorAll('[data-hodnota]').forEach(el => {
      const cesta = el.getAttribute('data-hodnota');
      const f = el.getAttribute('data-format') || 'cele';
      const text = window.SAZBA ? SAZBA.formatuj(ziskej(cesta), f) : (ziskej(cesta) === null ? null : String(ziskej(cesta)));
      if (text === null) {
        if (!(el.firstElementChild && el.firstElementChild.classList.contains('x') && el.childNodes.length === 1)) {
          el.textContent = '';
          const s = document.createElement('span'); s.className = 'x'; s.textContent = 'X';
          el.appendChild(s);
        }
        el.setAttribute('data-chybi', '');
      } else {
        el.textContent = text;
        el.removeAttribute('data-chybi');
      }
    });
  }

  // ?data=test načte data/test/mereni.js, ukazka.js, tym.js; ?data=jmeno načte data/test/jmeno.js
  function nactiTestovaciData() {
    const q = new URLSearchParams(location.search).get('data');
    if (!q) return Promise.resolve(false);
    const soubory = q === 'test' ? ['mereni', 'ukazka', 'tym'] : q.split(',').filter(s => /^[a-z0-9-]+$/.test(s));
    return Promise.all(soubory.map(s => new Promise(ok => {
      const el = document.createElement('script');
      el.src = 'data/test/' + s + '.js';
      el.onload = () => ok(true);
      el.onerror = () => { chybyDat.push({ soubor: 'data/test/' + s + '.js', druh: 'chybi', zprava: 'zkušební soubor chybí' }); ok(false); };
      document.head.appendChild(el);
    }))).then(() => true);
  }

  // ---------- Snímky ----------
  function registrujSnimky() {
    const reg = window.SNIMKY || {};
    snimky = Array.from(platno.querySelectorAll('section.slajd'))
      .sort((a, b) => (+a.dataset.snimek || 0) - (+b.dataset.snimek || 0))
      .map(el => {
        const n = +el.dataset.snimek || 0;
        const modul = reg['s' + n] || {};
        const rec = { el, n, nazev: 's' + n, modul, min: el.dataset.krokMin !== undefined ? +el.dataset.krokMin : (n === 1 ? 0 : 1), kroky: 1 };
        obnovKroky(rec);
        if (!reg['s' + n] && !el.classList.contains('chybi')) loguj('bez js', 's' + n);
        return rec;
      });
  }
  // počet kroků: SNIMKY.sN.kroky (číslo, nebo funkce(nastaveni)), jinak data-kroky; volá se i po pripravit()
  function obnovKroky(rec) {
    let k = rec.modul.kroky;
    if (typeof k === 'function') { const f = k; k = bezpecne(rec, 'kroky', () => f(nastaveni)); }
    if (!(k >= 0)) k = +rec.el.dataset.kroky;
    if (!(k >= 0)) k = 1;
    rec.kroky = Math.max(rec.min, Math.floor(k));
    rec.el.setAttribute('data-kroky-engine', String(rec.kroky));
  }
  function indexSnimku(n) { return snimky.findIndex(r => r.n === n); }

  // ---------- Kontext pro hooky snímku (spec kap. 5.3) ----------
  function prvky(rec, sel) {
    if (!sel) return [];
    if (typeof sel === 'string') {
      const l = Array.from(rec.el.querySelectorAll(sel));
      if (rec.el.matches(sel)) l.unshift(rec.el);
      return l;
    }
    if (sel instanceof Element) return [sel];
    if (typeof sel.length === 'number') return Array.from(sel).filter(x => x instanceof Element);
    return [];
  }
  function klicoveSnimky(kf) {
    if (Array.isArray(kf)) return kf;
    if (kf && typeof kf === 'object') {
      if (Object.keys(kf).some(k => Array.isArray(kf[k]))) return kf;   // zápis {opacity: [0, 1]}
      return [Object.assign({}, kf, { offset: 0 })];                     // „odkud“ → do stavu v CSS
    }
    return [{ opacity: 0, offset: 0 }];
  }
  function novyBeh(rec, k, okamzite) {
    return { rec, k, okamzite: !!okamzite, dokoncuje: false, hotovo: false, animace: [], casovace: [], naCase: [], klipy: new Set(), start: performance.now() };
  }
  function sleduj(b, a) {
    b.animace.push(a);
    a.finished.then(() => zkontroluj(b), () => zkontroluj(b));
  }
  function vytvorCtx(rec, b) {
    const okamzite = !b || b.okamzite || b.dokoncuje || b.hotovo;
    const ziveMuze = () => b && !b.okamzite && !b.dokoncuje && !b.hotovo && !bezPohybu;
    const ctx = {
      snimek: rec.n,
      el: rec.el,
      sekce: rec.el,
      krok: b ? b.k : krokAkt,
      okamzite,
      pohyb: !bezPohybu,
      K,
      data,
      odvozene: ODVOZENE,
      nastaveni,
      $: sel => rec.el.querySelector(sel),
      $$: sel => Array.from(rec.el.querySelectorAll(sel)),
      log: text => loguj('s' + rec.n, String(text)),
      sazba: el => window.SAZBA && SAZBA.uprav(el || rec.el),
      vaz: el => vazHodnoty(el || rec.el),
      format: (v, f) => window.SAZBA ? SAZBA.formatuj(v, f) : String(v),

      // animace z výchozího stavu (kf) do stavu v CSS
      animuj(sel, kf, o) {
        o = o || {};
        const els = prvky(rec, sel);
        if (!els.length) { loguj('animuj: nic', String(sel)); return []; }
        if (!ziveMuze()) return [];
        const kfs = klicoveSnimky(kf);
        return els.map((el, i) => {
          const a = el.animate(kfs, {
            duration: o.duration != null ? o.duration : K.d.text,
            delay: (o.delay || 0) + i * (o.stagger || 0),
            easing: o.easing || K.prichod,
            fill: o.fill || 'backwards',
            composite: o.composite || 'replace',
            iterations: 1
          });
          sleduj(b, a);
          return a;
        });
      },
      // totéž, ale pozastavené na čase 0; spustí ho ctx.spust(animace)
      cekej(sel, kf, o) {
        const l = ctx.animuj(sel, kf, o);
        l.forEach(a => { a.pause(); a.currentTime = 0; });
        return l;
      },
      spust(a) {
        if (!a) return;
        (Array.isArray(a) ? a : [a]).forEach(x => { try { if (x.playState === 'paused') x.play(); } catch (_) { /* nic */ } });
      },
      // časovač kroku: fn(okamzite) musí být idempotentní; při dokončení kroku proběhne hned s true
      pozdeji(ms, fn) {
        if (typeof fn !== 'function') return;
        if (!b || b.hotovo || b.dokoncuje) { bezpecne(rec, 'pozdeji', () => fn(true)); return; }
        const t = { ms: Math.max(0, +ms || 0), fn, hotovo: false, id: 0 };
        b.casovace.push(t);
        if (b.okamzite || bezPohybu) return;          // proběhne po vstupu, seřazené podle času
        t.id = setTimeout(() => {
          if (t.hotovo || b.hotovo) return;
          t.hotovo = true;
          bezpecne(rec, 'pozdeji', () => fn(false));
          zkontroluj(b);
        }, t.ms);
      },
      // tah SVG čáry (path, line, polyline, circle …): stroke-dashoffset 1 → 0
      kresli(sel, o) {
        o = o || {};
        const els = prvky(rec, sel);
        if (!ziveMuze() || !els.length) return [];
        return els.map((el, i) => {
          const pridal = !el.hasAttribute('pathLength');
          if (pridal) el.setAttribute('pathLength', '1');
          // vzor „1 2“: mezera 2 zakryje celou cestu, takže před tahem nezůstane na konci tečka kulatého zakončení (TS6)
          const a = el.animate([{ strokeDasharray: '1 2', strokeDashoffset: 1.002 }, { strokeDasharray: '1 2', strokeDashoffset: 0 }], {
            duration: o.duration != null ? o.duration : K.d.linka,
            delay: (o.delay || 0) + i * (o.stagger || 0),
            easing: o.easing || K.kresba,
            fill: 'backwards'
          });
          const uklid = () => { if (pridal) el.removeAttribute('pathLength'); };
          a.finished.then(uklid, uklid);
          sleduj(b, a);
          return a;
        });
      },
      // počítadla jsou po kritice vyřazená: číslo se rovnou ukáže konečné
      pocitadlo(sel, od, do_, ms, format) {
        prvky(rec, sel).forEach(el => {
          const t = window.SAZBA ? SAZBA.formatuj(do_, format || 'cele') : String(do_);
          el.textContent = t === null ? 'X' : t;
        });
        loguj('pocitadlo vyřazeno', String(sel));
      },
      // záblesky jsou po kritice vyřazené: nic se nestane
      zablesk() { loguj('zablesk vyřazen'); },
      // vynoření hrdinského čísla z účaří (režie G6): obsah prvku (číslo i jednotka) vyjede zespodu z ořezu,
      // 700 ms, křivka příchod, bez průhlednosti. Konečný stav = CSS (bez posunu), v okamžitém režimu se nic nehýbe.
      // Volat na obal čísla (např. '.s1-cislo'), ne na samotný <span data-hodnota>. o: {delay, duration, easing, stagger}
      vynor(sel, o) {
        o = o || {};
        const els = prvky(rec, sel);
        if (!els.length) { loguj('vynor: nic', String(sel)); return []; }
        const obaly = els.map(obalVynoreni);
        if (!ziveMuze()) return [];
        return obaly.map((x, i) => {
          // posun o výšku inkoustu (změřeno v obalVynoreni): na začátku je celé číslo pod hranou ořezu
          const fs = parseFloat(getComputedStyle(x.obal).fontSize) || 0;
          const posun = o.posun != null ? o.posun : (x.posun || Math.ceil((x.obal.offsetHeight || 0) + 0.4 * fs + 2));
          const a = x.obsah.animate([{ transform: 'translateY(' + posun + 'px)', offset: 0 }], {
            duration: o.duration != null ? o.duration : 700,
            delay: (o.delay || 0) + i * (o.stagger || 0),
            easing: o.easing || K.prichod,
            fill: 'backwards'
          });
          sleduj(b, a);
          return a;
        });
      },
      // předem dekódovat obrázky (např. 4K vrstvu, která se za chvíli prolne): vrací Promise, nikdy nehází
      dekoduj(sel) {
        const l = prvky(rec, sel).flatMap(el => el.tagName === 'IMG' ? [el] : Array.from(el.querySelectorAll('img')));
        return Promise.all(l.map(img => img.getAttribute('src') && img.decode ? img.decode().catch(() => null) : null));
      },
      video(nazev) { return ovladacVidea(rec, b, nazev); }
    };
    return ctx;
  }
  // obal pro ctx.vynor: <span.vynor-obal><span.vynor-obsah>…původní obsah…</span></span>, jen jednou (idempotentní).
  // Hrana ořezu („účaří“, ze kterého číslo vyjede) se změří: spodek inkoustu nejnižšího znaku (kulaté číslice
  // kousek pod účařím, dotah „g“ u jednotky, rámeček X), nahoře rezerva na diakritiku. Posun = výška inkoustu,
  // takže na začátku nad hranou není vidět nic a číslo vyjede přesně z ní. Konečný stav ořez nijak neovlivní.
  let platnoMereni = null;
  function obalVynoreni(el) {
    const prvni = el.firstElementChild;
    let x;
    if (prvni && prvni.classList.contains('vynor-obal') && el.childNodes.length === 1 && prvni.firstElementChild) x = { obal: prvni, obsah: prvni.firstElementChild };
    else {
      const obal = document.createElement('span'); obal.className = 'vynor-obal';
      const obsah = document.createElement('span'); obsah.className = 'vynor-obsah';
      while (el.firstChild) obsah.appendChild(el.firstChild);
      obal.appendChild(obsah);
      el.appendChild(obal);
      x = { obal, obsah };
    }
    x.obsah.getAnimations().forEach(a => { try { a.cancel(); } catch (_) { /* nic */ } });   // měřit v klidové poloze
    x.posun = bezpecne(null, 'vynor', () => zmerOrez(x)) || 0;
    return x;
  }
  // po načtení písma přeměřit ořezy, které vznikly dřív (skok #s.k před načtením písma měří záložním písmem)
  function premerVynoreni() {
    if (!platno) return;
    platno.querySelectorAll('.vynor-obal').forEach(obal => {
      const obsah = obal.firstElementChild;
      if (!obsah || obsah.getAnimations().some(a => a.playState === 'running' || a.playState === 'paused')) return;
      bezpecne(null, 'vynor', () => zmerOrez({ obal, obsah }));
    });
  }
  function zmerOrez(x) {
    const ro = x.obal.getBoundingClientRect();
    const vyska = x.obal.offsetHeight;
    if (!vyska || !ro.height) return 0;               // skryté: platí ořez z CSS a posun podle výšky řádku
    const s = ro.height / vyska;                       // měřítko plátna (px okna na px plátna)
    if (!platnoMereni) platnoMereni = document.createElement('canvas').getContext('2d');
    let horni = ro.top, dolni = ro.top;                // inkoust v px okna
    let ucari = null;
    const w = document.createTreeWalker(x.obsah, NodeFilter.SHOW_TEXT);
    const uzly = [];
    let t;
    while ((t = w.nextNode())) if (t.data.trim()) uzly.push(t);
    uzly.forEach((u, i) => {
      const r = u.parentElement;
      const cs = getComputedStyle(r);
      const z = document.createElement('span'); z.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      u.parentNode.insertBefore(z, u);
      const uc = z.getBoundingClientRect().top;
      z.remove();
      if (i === 0) ucari = uc;
      platnoMereni.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      const m = platnoMereni.measureText(u.data);
      const nad = (m.actualBoundingBoxAscent || parseFloat(cs.fontSize) * .75) * s;
      const pod = Math.max(0, m.actualBoundingBoxDescent || 0) * s;
      if (i === 0) { horni = uc - nad; dolni = uc + pod; }
      horni = Math.min(horni, uc - nad);
      dolni = Math.max(dolni, uc + pod);
    });
    // rámeček X a jiné vložené bloky (inline-block) počítat celé
    x.obsah.querySelectorAll('.x, [style*="inline-block"]').forEach(e => {
      const q = e.getBoundingClientRect();
      if (q.height) { horni = Math.min(horni, q.top); dolni = Math.max(dolni, q.bottom); }
    });
    if (ucari === null && !x.obsah.querySelector('.x')) return 0;
    const fs = parseFloat(getComputedStyle(x.obal).fontSize) || 0;
    const okraj = 2 * s;                               // 2 px plátna navíc, ať kulaté tvary nejsou na hraně
    const dolniInset = (ro.bottom - (dolni + okraj)) / s;   // kladné = hrana nad spodkem řádku (číslo bez dotahů)
    const horniInset = Math.min(0, (horni - okraj - ro.top) / s);
    x.obal.style.clipPath = 'inset(' + horniInset.toFixed(1) + 'px ' + (-.15 * fs).toFixed(1) + 'px ' + dolniInset.toFixed(1) + 'px ' + (-.15 * fs).toFixed(1) + 'px)';
    return Math.ceil((dolni - horni) / s + 2 * okraj / s);
  }
  function zkontroluj(b) {
    if (!b || b.hotovo || b.okamzite) return;
    if (b.animace.some(a => a.playState === 'running' || a.playState === 'paused' || a.pending)) return;
    if (b.casovace.some(t => !t.hotovo)) return;
    for (const k of b.klipy) if (!k.skoncilo) return;
    ukonciBeh(b);
  }
  function ukonciBeh(b) {
    if (b.hotovo) return;
    b.hotovo = true;
    if (b.uvod) b.rec.el.removeAttribute('data-uvod');
    if (beh === b) {
      b.rec.el.dataset.stav = 'konec';
      loguj('konec kroku', Math.round(performance.now() - b.start));
    }
  }
  // zbylé časovače a callbacky videa proběhnou s okamzite = true, po pořadí
  function dorovnej(b) {
    const rec = b.rec;
    b.casovace.filter(t => !t.hotovo).sort((x, y) => x.ms - y.ms).forEach(t => {
      clearTimeout(t.id); t.hotovo = true;
      bezpecne(rec, 'pozdeji', () => t.fn(true));
    });
    b.naCase.filter(x => !x.hotovo).sort((x, y) => x.t - y.t).forEach(x => {
      x.hotovo = true;
      bezpecne(rec, 'naCase', () => x.fn(true));
    });
  }
  // Dokončí běžící krok: skok na konečný stav, nic se nečeká (bible kap. 7, pravidlo 4)
  function dokonci() {
    if (vt) preskocVT();             // rozjetý přechod mezi snímky skočí na konec
    const b = beh;
    if (!b || b.hotovo) return;
    b.dokoncuje = true;
    const rec = b.rec;
    dorovnej(b);
    klipySnimku(rec).forEach(k => { if (k.beh === b && !k.skoncilo) konecKlipu(k, true); });
    dorovnej(b);
    rec.el.getAnimations({ subtree: true }).concat(b.animace).forEach(a => {
      try { a.finish(); } catch (_) { try { a.cancel(); } catch (__) { /* nic */ } }
    });
    if (rec.modul.konec) bezpecne(rec, 'konec', () => rec.modul.konec(b.k, vytvorCtx(rec, null)));
    ukonciBeh(b);
    loguj('dokončeno');
  }

  // ---------- Video (spec kap. 8) ----------
  function zdrojKlipu(v, nazev) {
    const kodek = v.getAttribute('data-kodek');
    if (kodek === 'h264' || nastaveni.video === 'h264') return 'video/' + nazev + '.mp4';
    const vp9 = v.canPlayType('video/webm; codecs="vp09.00.10.08"') || v.canPlayType('video/webm; codecs="vp9"');
    // Safari umí VP9, ale bez alfy (za podnosem by bylo černo): tam vždy MP4 složené na pozadí
    const ua = navigator.userAgent || '';
    const safari = /Safari\//.test(ua) && !/(Chrome|Chromium|CriOS|Edg|OPR)\//.test(ua);
    return vp9 && !safari ? 'video/' + nazev + '.webm' : 'video/' + nazev + '.mp4';
  }
  function nastavZdroj(k, url) {
    const v = k.v;
    k.url = url;
    // záloha H.264 je složená na barvu pozadí a může se lišit o 1–2 úrovně: měkké okraje skryjí hranu (kritika-vyroba §4.6)
    v.classList.toggle('klip-h264', /\.mp4$/.test(url) && v.getAttribute('data-kodek') !== 'h264');
    if (/^https?:$/.test(location.protocol) && window.fetch && window.URL && URL.createObjectURL) {
      // na webu stáhnout celé předem, aby na Wi-Fi v sále nic nedobíhalo (spec kap. 8.1)
      fetch(url).then(r => r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))).then(bl => {
        if (k.url !== url) return;
        v.src = URL.createObjectURL(bl); v.load();
      }).catch(() => { if (k.url !== url) return; v.src = url; v.load(); });
    } else { v.src = url; v.load(); }
  }
  // data-kdyz="s1uvod=opona" (nebo "klic=a|b"): klip platí jen při té hodnotě nastavení. Jinak se nic nenačte
  // (ani video, ani plakát, ani konec), takže chybějící soubor vypnuté varianty nedělá chybu v konzoli.
  function klipPlati(v) {
    const p = v.getAttribute('data-kdyz');
    if (!p) return true;
    const m = /^\s*([\w-]+)\s*=\s*(.+?)\s*$/.exec(p);
    if (!m) return true;
    return m[2].split('|').map(x => x.trim()).includes(String(nastaveni[m[1]]));
  }
  function pripravVidea() {
    platno.querySelectorAll('video.klip[data-klip]').forEach(v => {
      const nazev = v.getAttribute('data-klip');
      if (klipy[nazev]) { chyba(null, 'video', new Error('klip ' + nazev + ' je v prezentaci dvakrát')); return; }
      const sekce = v.closest('section.slajd');
      const plati = klipPlati(v);
      let konec = v.nextElementSibling;
      if (!konec || !konec.classList.contains('klip-konec')) {
        konec = document.createElement('img');
        konec.className = 'klip-konec';
        konec.alt = '';
        konec.decoding = 'sync';    // 4K obrázek se při prvním zobrazení radši chvíli dekóduje, než aby snímek zůstal prázdný (s4: async = prázdné snímky)
        konec.draggable = false;
        if (!v.getAttribute('data-zdroj') && plati) konec.src = 'video/' + nazev + '-konec.webp';
        v.after(konec);
      }
      if (!plati) {
        v.removeAttribute('poster'); v.removeAttribute('src'); v.preload = 'none';
        klipy[nazev] = { nazev, v, konec, sekce, beh: null, skoncilo: false, odkryto: false, chyba: null, url: '', zkouselMp4: true, metadata: false, kazdy: [], dlouho: 0, vypnuto: true };
        loguj('klip vypnutý nastavením', nazev + ' (' + v.getAttribute('data-kdyz') + ')');
        return;
      }
      // zdroj z dat (např. data-zdroj="UKAZKA.video"): null = nic nenačítat; plakát a konec z data-plakat / data-konec, jinak odvozené z cesty
      const zData = v.getAttribute('data-zdroj');
      let zUrl = null;
      if (zData) {
        zUrl = ziskej(zData);
        const zakl = zUrl ? String(zUrl).replace(/\.(mp4|webm|mov)$/i, '') : null;
        const pl = zUrl ? (ziskej(v.getAttribute('data-plakat') || '-') || zakl + '-plakat.webp') : null;
        const ko = zUrl ? (ziskej(v.getAttribute('data-konec') || '-') || zakl + '-konec.webp') : null;
        if (pl) v.poster = pl; else v.removeAttribute('poster');
        if (ko) konec.src = ko; else konec.removeAttribute('src');
      }
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = false;
      v.removeAttribute('loop'); v.removeAttribute('autoplay'); v.removeAttribute('controls');
      v.preload = 'auto';
      v.disablePictureInPicture = true;
      if (!zData && !v.getAttribute('poster')) v.poster = 'video/' + nazev + '-plakat.webp';
      const k = { nazev, v, konec, sekce, beh: null, skoncilo: false, odkryto: false, chyba: null, url: '', zkouselMp4: false, metadata: false, kazdy: [], dlouho: 0 };
      klipy[nazev] = k;
      v.addEventListener('loadedmetadata', () => { k.metadata = true; });
      v.addEventListener('error', () => {
        if (k.url && /\.webm$/.test(k.url) && !k.zkouselMp4) { k.zkouselMp4 = true; loguj('video webm chybí, zkouším mp4', nazev); nastavZdroj(k, 'video/' + nazev + '.mp4'); return; }
        k.chyba = 'nelze načíst ' + (k.url || nazev);
        loguj('video chyba', nazev);
        if (k.beh && !k.skoncilo) zaloha(k, 'chyba');
      });
      v.addEventListener('ended', () => { if (k.beh && !k.beh.hotovo) konecKlipu(k, false); });
      if (zData) { if (zUrl && nastaveni.video !== 'staticke') nastavZdroj(k, String(zUrl)); }
      else if (nastaveni.video !== 'staticke') nastavZdroj(k, zdrojKlipu(v, nazev));
    });
  }
  function klipySnimku(rec) { return Object.keys(klipy).map(n => klipy[n]).filter(k => k.sekce === rec.el); }
  function resetKlip(k) {
    const v = k.v;
    k.beh = null; k.skoncilo = false; k.odkryto = false; k.kazdy = [];
    try { v.pause(); } catch (_) { /* nic */ }
    try { if (v.currentTime !== 0 && v.readyState > 0) v.currentTime = 0; } catch (_) { /* nic */ }
    v.classList.remove('vide', 'skryte');
    k.konec.classList.remove('ukaz', 'skryte');
    k.konec.getAnimations().forEach(a => a.cancel());
    v.getAnimations().forEach(a => a.cancel());
  }
  // ostatní vrstvy ve stejném obalu schovat, až je nová vrstva vidět (žádné probliknutí pozadí)
  function skryjOstatni(k) {
    Object.keys(klipy).forEach(n => {
      const j = klipy[n];
      if (j === k || j.v.parentNode !== k.v.parentNode) return;
      if (j.beh && !j.skoncilo && j.beh === k.beh && j.beh.hotovo === false && !j.beh.dokoncuje && j.odkryto) return; // ještě hraje
      j.v.classList.remove('vide'); j.v.classList.add('skryte');
      j.konec.classList.remove('ukaz');
    });
  }
  function maKonecnyObrazek(k) { return k.konec.complete && k.konec.naturalWidth > 0; }
  function spustKlip(k, b) {
    if (!b || b.hotovo || b.dokoncuje) { konecKlipu(k, true); return; }
    k.beh = b; b.klipy.add(k); k.skoncilo = false; k.odkryto = false;
    const v = k.v;
    if (nastaveni.video === 'staticke' || k.chyba || !v.currentSrc && !v.src) { zaloha(k, k.chyba ? 'chyba' : 'staticke'); return; }
    v.classList.remove('skryte');
    const odkryj = () => {
      if (k.odkryto || b.hotovo || k.skoncilo) return;
      k.odkryto = true;
      v.classList.add('vide');
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!k.skoncilo || k.beh === b) skryjOstatni(k); }));
    };
    if (v.readyState >= 2 && v.currentTime === 0) odkryj();
    else if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => odkryj());
    v.addEventListener('playing', function h() { v.removeEventListener('playing', h); requestAnimationFrame(odkryj); });
    try { if (v.currentTime !== 0) v.currentTime = 0; } catch (_) { /* nic */ }
    const p = v.play();
    if (p && p.catch) p.catch(e => { if (!k.skoncilo && k.beh === b) { loguj('video play() selhal', k.nazev + ' ' + e); zaloha(k, 'play'); } });
    // pojistka: do 300 ms musí mít video data, jinak se prolne konečný obrázek (spec kap. 8.1, bod 6)
    setTimeout(() => { if (k.beh === b && !k.skoncilo && !k.odkryto && v.readyState < 3) zaloha(k, 'pomale'); }, 300);
    // pojistka konce: kdyby ended nepřišlo
    const delka = isFinite(v.duration) && v.duration > 0 ? v.duration : 12;
    k.dlouho = setTimeout(() => { if (k.beh === b && !k.skoncilo) konecKlipu(k, false); }, Math.round(delka * 1000 + 2500));
    smycka(k, b);
  }
  function smycka(k, b) {
    const v = k.v;
    if (!v.requestVideoFrameCallback) return;
    const cb = (now, meta) => {
      if (k.beh !== b || k.skoncilo || b.hotovo) return;
      const t = meta.mediaTime;
      k.kazdy.forEach(fn => bezpecne(b.rec, 'kazdySnimek', () => fn(t, Math.round(t * 30))));
      b.naCase.filter(x => !x.hotovo && x.k === k && t + 1e-3 >= x.t).forEach(x => { x.hotovo = true; bezpecne(b.rec, 'naCase', () => x.fn(false)); });
      v.requestVideoFrameCallback(cb);
    };
    v.requestVideoFrameCallback(cb);
  }
  // konec klipu: ostrý konečný obrázek přes video (200 ms po doběhnutí, hned při skoku)
  function konecKlipu(k, okamzite) {
    const b = k.beh;
    if (k.skoncilo) return;
    k.skoncilo = true;
    clearTimeout(k.dlouho);
    const v = k.v;
    try { v.pause(); } catch (_) { /* nic */ }
    if (b) b.naCase.filter(x => !x.hotovo && x.k === k).sort((x, y) => x.t - y.t).forEach(x => { x.hotovo = true; bezpecne(b.rec, 'naCase', () => x.fn(!!okamzite)); });
    const hotovo = () => { if (b) zkontroluj(b); };
    const rozbity = k.konec.complete && k.konec.naturalWidth === 0;
    if (!rozbity) { k.konec.classList.remove('skryte'); k.konec.classList.add('ukaz'); }
    // snímek si může konečný obrázek enginu schovat vlastním CSS (s4 prolíná do svých 4K vrstev sám):
    // pak engine nic neprolíná, jen video po konci schová (třída skryte), stejně po přirozeném konci i po skoku,
    // takže konečný stav je pokaždé stejný (CSS snímku na skryte navazuje, např. s4 :has(.klip.vide:not(.skryte)))
    let konecVidet = true;
    try { const cs = getComputedStyle(k.konec); konecVidet = cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.5; } catch (_) { /* nic */ }
    if (!konecVidet && v.currentSrc) {
      if (okamzite) v.classList.remove('vide');
      v.classList.add('skryte');
      hotovo();
      return;
    }
    if (maKonecnyObrazek(k) || !v.currentSrc) {
      if (!okamzite && !bezPohybu && k.odkryto) {
        // ostrý obrázek 0 → 1 přes video, které zůstává, jak je; video se skryje až po doběhnutí (režie G2.1)
        const a = k.konec.animate([{ opacity: 0, offset: 0 }], { duration: K.d.konecVidea, easing: 'linear', fill: 'backwards' });
        // video s mix-blend-mode: plus-lighter (součet krytí): video současně do 0, a to vždy z AKTUÁLNÍ průhlednosti,
        // nikdy z pevné 1 (režie G2.2: skok krytí videa nahoru = záblesk)
        let va = null;
        if (soucetKryti(v)) {
          let od = 1;
          try { od = parseFloat(getComputedStyle(v).opacity); } catch (_) { /* nic */ }
          if (!(od >= 0)) od = 1;
          va = v.animate([{ opacity: od }, { opacity: 0 }], { duration: K.d.konecVidea, easing: 'linear', fill: 'forwards' });
        }
        const po = () => { if (k.skoncilo) v.classList.add('skryte'); if (va) va.cancel(); hotovo(); };
        a.finished.then(po, po);
      } else {
        v.classList.add('skryte');
        if (okamzite) skryjOstatni(k);
        hotovo();
      }
    } else {
      // konečný obrázek zatím není: zůstane poslední snímek videa
      v.classList.remove('skryte'); v.classList.add('vide');
      if (okamzite) {
        try { if (isFinite(v.duration) && v.duration > 0) v.currentTime = Math.max(0, v.duration - 0.001); } catch (_) { /* nic */ }
        skryjOstatni(k);
      }
      hotovo();
    }
  }
  // záloha: video nejde nebo je pomalé → za 600 ms se prolne konečný obrázek
  function zaloha(k, duvod) {
    const b = k.beh;
    if (k.skoncilo) return;
    k.skoncilo = true;
    clearTimeout(k.dlouho);
    try { k.v.pause(); } catch (_) { /* nic */ }
    k.v.classList.remove('vide'); k.v.classList.add('skryte');
    loguj('video záloha', k.nazev + ' (' + duvod + ')');
    if (b) b.naCase.filter(x => !x.hotovo && x.k === k).forEach(x => { x.hotovo = true; bezpecne(b.rec, 'naCase', () => x.fn(true)); });
    k.konec.classList.remove('skryte'); k.konec.classList.add('ukaz');
    // bez konečného obrázku nechat předchozí vrstvu, ať scéna nezůstane prázdná
    if (!(k.konec.complete && k.konec.naturalWidth === 0) && k.konec.getAttribute('src')) skryjOstatni(k);
    if (b && !b.okamzite && !b.dokoncuje && !bezPohybu) {
      const a = k.konec.animate([{ opacity: 0, offset: 0 }], { duration: K.d.zaloha, easing: K.presun, fill: 'backwards' });
      const po = () => zkontroluj(b);
      a.finished.then(po, po);
    } else if (b) zkontroluj(b);
  }
  function soucetKryti(el) {
    try { return getComputedStyle(el).mixBlendMode === 'plus-lighter'; } catch (_) { return false; }
  }
  const PRAZDNY_OVLADAC = { hraj() { return this; }, naCase(t, fn) { if (typeof fn === 'function') fn(true); return this; }, kazdySnimek() { return this; }, konec() { return this; }, stav() { return null; }, el: null };
  function ovladacVidea(rec, b, nazev) {
    const k = klipy[nazev];
    if (!k) { loguj('video: neznámý klip', nazev); return PRAZDNY_OVLADAC; }
    const o = {
      el: k.v,
      // spustí klip v čase ms od startu kroku
      hraj(ms) {
        if (!b) { konecKlipu(k, true); return o; }
        if (b.obsahHraje && k.v.hasAttribute('data-obsah') && nastaveni.video !== 'staticke' && !k.chyba) {
          // omezený pohyb, ale záznam je obsah, ne ozdoba: přehraje se (karta se rovnou ukáže konečná)
          const d = novyBeh(rec, b.k, false);
          resetKlip(k); k.beh = d; d.klipy.add(k);
          setTimeout(() => { if (k.beh === d) spustKlip(k, d); }, Math.max(0, +ms || 0));
          return o;
        }
        if (b.okamzite || b.dokoncuje || b.hotovo || bezPohybu) {
          k.beh = b; b.klipy.add(k); k.skoncilo = false;
          konecKlipu(k, true);
          return o;
        }
        k.beh = b; b.klipy.add(k); k.skoncilo = false; k.odkryto = false;
        vytvorCtx(rec, b).pozdeji(ms || 0, okamzite => { if (okamzite) { k.beh = b; konecKlipu(k, true); } else spustKlip(k, b); });
        return o;
      },
      // fn(okamzite) v okamžiku, kdy video dosáhne sekundy t (podle mediaTime, ne podle hodin)
      naCase(t, fn) {
        if (typeof fn !== 'function') return o;
        if (!b || b.okamzite || b.dokoncuje || b.hotovo || bezPohybu) { bezpecne(rec, 'naCase', () => fn(true)); return o; }
        b.naCase.push({ k, t: +t || 0, fn, hotovo: false });
        return o;
      },
      // fn(mediaTime, cisloSnimku) při každém vykresleném snímku videa
      kazdySnimek(fn) { if (typeof fn === 'function' && b && !b.okamzite) k.kazdy.push(fn); return o; },
      // imperativně ukázat konečný obrázek (do hooku konec)
      konec() { if (!k.skoncilo) { k.beh = k.beh || b; konecKlipu(k, true); } return o; },
      stav() {
        const v = k.v;
        return { nazev, zdroj: k.url, readyState: v.readyState, cas: v.currentTime, delka: v.duration, pauza: v.paused, konec: v.ended, chyba: k.chyba, odkryto: k.odkryto, skoncilo: k.skoncilo, konecnyObrazek: maKonecnyObrazek(k) };
      }
    };
    return o;
  }

  // ---------- Kroky a snímky ----------
  function resetSnimek(rec) {
    rec.el.getAnimations({ subtree: true }).forEach(a => { try { a.cancel(); } catch (_) { /* nic */ } });
    for (let j = 0; j <= 12; j++) rec.el.classList.remove('k' + j);
    rec.el.removeAttribute('data-uvod');
    klipySnimku(rec).forEach(resetKlip);
    if (rec.modul.reset) bezpecne(rec, 'reset', () => rec.modul.reset(vytvorCtx(rec, null)));
  }
  // okamžitě konečný stav kroku k: třídy k1…kk, vstupy v okamžitém režimu, hook konec
  // zive = krok se spouští stiskem při omezeném pohybu: klipy s data-obsah (záznam s5) se přehrají
  function konecnyStav(rec, k, zive) {
    resetSnimek(rec);
    for (let j = 1; j <= k; j++) rec.el.classList.add('k' + j);
    for (let j = 1; j <= k; j++) {
      const b = novyBeh(rec, j, true);
      if (zive && j === k) b.obsahHraje = true;
      if (rec.modul.vstup) bezpecne(rec, 'vstup', () => rec.modul.vstup(j, vytvorCtx(rec, b)));
      b.hotovo = false; dorovnej(b); b.hotovo = true;
    }
    if (rec.modul.konec) bezpecne(rec, 'konec', () => rec.modul.konec(k, vytvorCtx(rec, null)));
    rec.el.dataset.stav = 'konec';
  }
  function spustKrok(rec, k) {
    if (bezPohybu) { konecnyStav(rec, k, true); krokAkt = k; beh = null; poZmene('krok'); return; }
    const b = novyBeh(rec, k, false);
    beh = b;
    krokOd = performance.now();
    for (let j = 1; j <= k; j++) rec.el.classList.add('k' + j);
    rec.el.dataset.stav = 'bezi';
    krokAkt = k;
    poZmene('krok');
    if (rec.modul.vstup) {
      const tv = performance.now();
      try { rec.modul.vstup(k, vytvorCtx(rec, b)); }
      catch (e) { chyba(rec, 'vstup', e); dokonci(); return; }
      const dv = performance.now() - tv;
      if (dv > 16) loguj('vstup trval', Math.round(dv) + ' ms');   // delší než snímek: zadrhne první snímek kroku
    }
    Promise.resolve().then(() => zkontroluj(b));
  }
  function zobraz(i) {
    snimky.forEach((r, j) => {
      const ano = j === i;
      r.el.classList.toggle('aktivni', ano);
      if (ano) r.el.removeAttribute('aria-hidden'); else r.el.setAttribute('aria-hidden', 'true');
    });
    if (iAkt !== i) naSnimkuOd = performance.now();
    iAkt = i;
    html.setAttribute('data-snimek', snimky[i] ? String(snimky[i].n) : '');
    dekodujDalsi(i);
  }
  function odejdi(rec) {
    if (!rec) return;
    if (beh && beh.rec === rec && !beh.hotovo) dokonci();
    klipySnimku(rec).forEach(k => { try { k.v.pause(); } catch (_) { /* nic */ } });
    if (rec.modul.odchod) bezpecne(rec, 'odchod', () => rec.modul.odchod(vytvorCtx(rec, null)));
  }
  function dekodujDalsi(i) {
    [i, i + 1].forEach(j => {
      const r = snimky[j];
      if (!r) return;
      r.el.querySelectorAll('img').forEach(img => { if (img.decode && img.getAttribute('src')) img.decode().catch(() => { /* chybějící obrázek hlásí chybejici() */ }); });
    });
  }

  // view-transition-name dostanou jen prvky s data-vt na právě měněných snímcích (jedinečné názvy)
  function nazevVT(s) { return String(s).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^(\d)/, 'n$1'); }
  function pojmenuj(el) {
    const vidane = new Set();
    el.querySelectorAll('[data-vt]').forEach(x => {
      const n = nazevVT(x.getAttribute('data-vt'));
      if (!n || vidane.has(n)) return;
      vidane.add(n);
      x.style.viewTransitionName = n;
    });
  }
  function odpojmenuj(el) { (el || platno).querySelectorAll('[data-vt]').forEach(x => { x.style.viewTransitionName = ''; }); }
  function preskocVT() {
    if (!vt) return;
    const t = vt;
    if (vtZmena) vtZmena();
    vt = null; vtZmena = null;
    try { t.skipTransition(); } catch (_) { /* nic */ }
    html.removeAttribute('data-prechod');
    odpojmenuj(platno);
  }
  function prejdi(cil) {
    const stary = snimky[iAkt], novy = snimky[cil];
    if (!novy) return;
    const zmena = () => {
      odejdi(stary);
      resetSnimek(novy);
      zobraz(cil);
      krokAkt = novy.min;
      beh = null;
      if (novy.min >= 1) spustKrok(novy, novy.min);
      else { novy.el.dataset.stav = 'konec'; poZmene('snimek'); }
    };
    if (bezPohybu || !document.startViewTransition || document.hidden || !stary) { zmena(); return; }
    const id = ++vtId;
    odpojmenuj(platno);
    pojmenuj(stary.el);
    html.setAttribute('data-prechod', stary.nazev + '-' + novy.nazev);
    let hotovo = false;
    vtZmena = () => {
      if (hotovo) return;
      hotovo = true;
      odpojmenuj(stary.el);
      zmena();
      pojmenuj(novy.el);
    };
    let t;
    try { t = document.startViewTransition(() => { if (vtZmena) vtZmena(); }); }
    catch (e) { const z = vtZmena; vtZmena = null; html.removeAttribute('data-prechod'); if (z) z(); return; }
    vt = t;
    loguj('přechod', stary.nazev + '-' + novy.nazev);
    t.ready.catch(() => { /* přeskočeno */ });
    t.updateCallbackDone.catch(e => chyba(novy, 'prechod', e));
    t.finished.catch(() => { /* nic */ }).then(() => {
      if (id !== vtId) return;
      if (vt === t) { vt = null; vtZmena = null; }
      html.removeAttribute('data-prechod');
      odpojmenuj(novy.el);
    });
  }

  // ---------- Veřejné ovládání ----------
  function stav() {
    const r = snimky[iAkt];
    return { snimek: r ? r.n : 0, krok: krokAkt, kroky: r ? r.kroky : 0, bezi: !!(beh && !beh.hotovo), prechod: !!vt, pocet: snimky.length, uvod: !!(beh && !beh.hotovo && beh.uvod), zatemneno };
  }
  // pro testy: spustí úvodní jízdu aktuálního snímku jako zrušení zatemnění (vrací false, když tu žádná není)
  function uvod() { return !!spustUvod(snimky[iAkt]); }
  function dalsi() {
    if (!snimky.length) return;
    if (vt) preskocVT();
    if (beh && !beh.hotovo) dokonci();
    const rec = snimky[iAkt];
    if (krokAkt < rec.kroky) spustKrok(rec, krokAkt + 1);
    else if (iAkt < snimky.length - 1) prejdi(iAkt + 1);
    if (!stopkyStart) stopkyStart = performance.now();
  }
  function predchozi() {
    if (!snimky.length) return;
    if (vt) preskocVT();
    if (beh && !beh.hotovo) dokonci();
    const rec = snimky[iAkt];
    if (krokAkt > rec.min) jdiNa(iAkt, krokAkt - 1);
    else if (krokAkt < rec.min && iAkt === 0) return;
    else if (iAkt > 0) jdiNa(iAkt - 1, snimky[iAkt - 1].kroky);
  }
  function jdiNa(i, k) {
    if (!snimky.length) return;
    i = Math.max(0, Math.min(snimky.length - 1, i));
    const rec = snimky[i];
    // krok 0 = začátek snímku bez tříd k1…, i u snímků, kde krok 1 začíná vstupem (pro kontrolu mezistavů)
    k = Math.max(0, Math.min(rec.kroky, k == null ? rec.kroky : k));
    if (vt) preskocVT();
    if (beh && !beh.hotovo) dokonci();
    if (i !== iAkt) odejdi(snimky[iAkt]);
    beh = null;
    zobraz(i);
    konecnyStav(rec, k);
    krokAkt = k;
    krokOd = performance.now();
    poZmene('jdi');
  }
  // jdi(snimek 1–9, krok): okamžitě konečný stav kroku, bez animace
  function jdi(n, k) {
    const i = indexSnimku(+n);
    jdiNa(i >= 0 ? i : 0, k);
  }
  // přehraje aktuální snímek od začátku (klávesa R, pro ladění v náhledu; na s1 s s1uvod:'opona' i úvodní jízdu)
  function prehraj() {
    const rec = snimky[iAkt];
    if (!rec) return;
    if (vt) preskocVT();
    if (beh && !beh.hotovo) dokonci();
    resetSnimek(rec);
    krokAkt = rec.min; beh = null;
    rec.el.dataset.stav = 'konec';
    if (rec.min >= 1) spustKrok(rec, rec.min);
    else if (muzeUvod(rec)) { poZmene('prehraj'); spustUvod(rec); }
    else poZmene('prehraj');
  }

  // ---------- Úvodní jízda (režie G8): SNIMKY.sN.uvod(ctx) na kroku 0 ----------
  // Spustí se jen na kroku 0 snímku, který má hook uvod a NASTAVENI['s' + n + 'uvod'] === 'opona' (s1uvod),
  // když řečník zruší zatemnění klávesou B nebo tečkou (i w a čárka z klikátek) nebo stiskne R. Esc, šipky a klik
  // zatemnění jen zruší. Nikdy sama po načtení.
  // Běží jako krok 0: stisk → ji dokončí (klip skočí na konec) a spustí krok 1, ← ukáže konečný stav kroku 0.
  // Během jízdy má sekce atribut data-uvod="bezi" (pro CSS snímku), po doběhnutí nebo dokončení zmizí.
  function muzeUvod(rec) {
    if (!rec || typeof rec.modul.uvod !== 'function' || rec.min !== 0 || krokAkt !== 0) return false;
    return nastaveni['s' + rec.n + 'uvod'] === 'opona' && !bezPohybu;
  }
  function spustUvod(rec) {
    if (!muzeUvod(rec)) return null;
    if (vt) preskocVT();
    if (beh && !beh.hotovo) dokonci();
    resetSnimek(rec);
    krokAkt = 0;
    const b = novyBeh(rec, 0, false);
    b.uvod = true;
    beh = b;
    krokOd = performance.now();
    rec.el.dataset.stav = 'bezi';
    rec.el.setAttribute('data-uvod', 'bezi');
    loguj('úvod');
    try { rec.modul.uvod(vytvorCtx(rec, b)); }
    catch (e) { chyba(rec, 'uvod', e); dokonci(); return null; }
    Promise.resolve().then(() => zkontroluj(b));
    return b;
  }
  // fn() až jízda ukáže první snímek klipu (nebo skončí, nebo po max ms): opona tak zmizí rovnou do obrazu jízdy
  function poPrvnimSnimku(b, fn, max) {
    const t = performance.now();
    const tik = () => {
      const hotovo = !b || b.hotovo || beh !== b || Array.from(b.klipy).some(k => k.odkryto || k.skoncilo) || performance.now() - t > max;
      if (hotovo) fn(); else requestAnimationFrame(tik);
    };
    requestAnimationFrame(tik);
  }
  // zrušení zatemnění klávesou B nebo tečkou (tlačítko zatemnění na klikátku): na kroku 0 s úvodní jízdou se opona
  // zvedne až s prvním snímkem jízdy (nejvýš 400 ms). Esc, šipky a klik jen odkryjí (TS1 03:46).
  function odtemni() {
    const rec = snimky[iAkt];
    if (zatemneno && muzeUvod(rec) && !(beh && !beh.hotovo)) {
      const b = spustUvod(rec);
      if (b) { poPrvnimSnimku(b, () => { if (zatemneno) zatemni(false); }, 400); return; }
    }
    zatemni(false);
  }
  function poZmene(proc) {
    const r = snimky[iAkt];
    if (!r) return;
    try { history.replaceState(null, '', location.pathname + location.search + '#' + r.n + '.' + krokAkt); } catch (_) { /* nic */ }
    const c = platno && platno.querySelector('.paticka-cislo');
    if (c) c.textContent = r.n + ' / ' + (snimky[snimky.length - 1] ? snimky[snimky.length - 1].n : snimky.length) + ' · krok ' + krokAkt + '/' + r.kroky;
    oznacPoznamky(r);
    loguj(proc || 'zmena');
    obnovHud();
    obnovRecnika();
  }

  // ---------- Mřížka (M): sloupce, okraje a vodicí linky bible kap. 2 přes plátno ----------
  function prepniMrizku() {
    if (!platno.querySelector('.mrizka')) {
      const m = document.createElement('div');
      m.className = 'mrizka';
      const linky = [[112, 'štítek 112'], [250, 'účaří nadpisu 250'], [380, 'obsah od 380'], [900, 'obsah do 900'], [984, 'účaří zdroje 984'], [64, 'bezpečný okraj 64'], [1016, 'bezpečný okraj 1016']];
      m.innerHTML = '<div class="mrizka-sloupce"></div>' +
        linky.map(l => '<div class="mrizka-linka" style="top:' + l[0] + 'px"><span>' + l[1] + '</span></div>').join('') +
        [64, 128, 1068, 1792, 1856].map(x => '<div class="mrizka-okraj" style="left:' + x + 'px"></div>').join('');
      platno.appendChild(m);
    }
    if (html.hasAttribute('data-mrizka')) html.removeAttribute('data-mrizka'); else html.setAttribute('data-mrizka', '');
  }

  // ---------- Okno řečníka (O): poznámky kroku, co přijde dál a stopky v samostatném okně ----------
  // Okno about:blank zdědí původ prezentace, takže ho engine plní přímo (funguje i z file://). Klávesy v něm ovládají prezentaci.
  let recnik = null, recnikCas = 0;
  function castiPoznamek(r) {
    const a = r && r.el.querySelector('.poznamky');
    if (!a) return [];
    const c = a.querySelectorAll('.poznamky-cast');
    const t = c.length ? Array.from(c).map(x => x.textContent) : [a.textContent];
    return t.map(x => x.replace(/^\s*▸\s*/, '').replace(/\s+/g, ' ').trim());
  }
  function popisSnimku(r) {
    if (!r) return '';
    const st = r.el.querySelector('.stitek'), h = r.el.querySelector('h1');
    return [st && st.textContent.trim(), h && h.textContent.replace(/\s+/g, ' ').trim()].filter(Boolean).join(' · ');
  }
  function otevriRecnika() {
    if (recnik && !recnik.closed) { try { recnik.focus(); } catch (_) { /* nic */ } obnovRecnika(); return; }
    let w = null;
    try { w = window.open('', 'dojezeno-recnik', 'popup,width=1000,height=680'); } catch (_) { w = null; }
    if (!w) { loguj('okno řečníka zablokované'); return; }
    recnik = w;
    const d = w.document;
    d.open();
    d.write('<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Řečník · Dojezeno</title><style>' +
      'html,body{margin:0;height:100%;background:rgb(22,22,24);color:rgb(245,245,247);font-family:system-ui,-apple-system,"Segoe UI",sans-serif}' +
      'body{display:flex;flex-direction:column;padding:28px 36px;box-sizing:border-box;gap:22px}' +
      '.lista{display:flex;gap:28px;font-size:22px;font-weight:600;font-variant-numeric:tabular-nums;color:rgb(200,200,205)}' +
      '.lista .plan.pres{color:rgb(255,138,128)}.lista .plan.ok{color:rgb(139,224,164)}' +
      '.ted{font-size:38px;line-height:1.35;font-weight:500;flex:1;overflow:auto}' +
      '.dal{font-size:24px;line-height:1.4;color:rgb(160,160,168);border-top:1px solid rgb(60,60,66);padding-top:16px}' +
      '.dal b{color:rgb(200,200,205);font-weight:600}.napoveda{font-size:15px;color:rgb(120,120,128)}' +
      '</style></head><body><div class="lista"><span class="kde"></span><span class="stopky"></span><span class="plan"></span></div>' +
      '<div class="ted"></div><div class="dal"></div><div class="napoveda">→ další · ← zpět · B zatemnit · okno nech na svém displeji</div></body></html>');
    d.close();
    d.addEventListener('keydown', klavesa);
    obnovRecnika();
    if (!recnikCas) recnikCas = setInterval(obnovRecnika, 250);
  }
  // Krátká nápověda pro řečníka: jen v okně řečníka (O) a v liště zkoušky (Z), nikdy na projektoru ani v poznámkách týmu
  // (REZIE2 R2-A6). Úvodní jízda: kdy stisknout B; časování: kde počkat na obraz (slova řeči se nemění).
  const NAPOVEDA_SNIMKU = { 5: 'mlčet do zastavení stopek', 8: '≈ 3 s počkat na obtažení talíře' };
  function napovedaRecnika(r) {
    if (!r) return '';
    const jizda = muzeUvod(r) && !(beh && !beh.hotovo);
    if (zatemneno) return ' · ZATEMNĚNO' + (jizda ? ' · B = úvodní jízda' : ' · B = odkrýt');
    if (beh && !beh.hotovo && beh.uvod) return ' · úvodní jízda · ▸ až po nadpisu';
    if (jizda) return ' · B B = úvodní jízda';
    return NAPOVEDA_SNIMKU[r.n] ? ' · ' + NAPOVEDA_SNIMKU[r.n] : '';
  }
  function obnovRecnika() {
    if (!recnik) return;
    if (recnik.closed) { recnik = null; clearInterval(recnikCas); recnikCas = 0; return; }
    const r = snimky[iAkt];
    if (!r) return;
    try {
      const d = recnik.document, q = s => d.querySelector(s);
      if (!q('.ted')) return;
      const casti = castiPoznamek(r);
      const ai = indexCasti(r, casti.length, krokAkt);
      q('.kde').textContent = 's' + r.n + ' · krok ' + krokAkt + '/' + r.kroky + napovedaRecnika(r);
      q('.stopky').textContent = '⏱ ' + (stopkyStart ? mmss(performance.now() - stopkyStart) : '0:00');
      const naS = performance.now() - naSnimkuOd, plan = (PLAN_S[r.n] || 20) * 1000;
      const p = q('.plan');
      p.textContent = 'na snímku ' + mmss(naS) + ' / ' + mmss(plan);
      p.className = 'plan ' + (naS <= plan + 2000 ? 'ok' : 'pres');
      const ted = casti[Math.min(ai, casti.length - 1)] || '';
      if (q('.ted').textContent !== ted) q('.ted').textContent = ted;
      let dal = '';
      if (ai + 1 < casti.length) dal = '<b>▸ další krok:</b> ' + esc(casti[ai + 1]);
      else if (snimky[iAkt + 1]) dal = '<b>další snímek:</b> ' + esc(popisSnimku(snimky[iAkt + 1])) + '<br>' + esc((castiPoznamek(snimky[iAkt + 1])[0] || '').slice(0, 220));
      else dal = '<b>konec prezentace</b>';
      if (q('.dal').innerHTML !== dal) q('.dal').innerHTML = dal;
    } catch (_) { /* okno zavřené nebo nedostupné */ }
  }
  function zHashe() {
    const m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash || '');
    if (!m) return null;
    const i = indexSnimku(+m[1]);
    if (i < 0) return null;
    return { i, k: m[2] !== undefined ? +m[2] : snimky[i].kroky };
  }

  // poznámky řečníka: části za ▸ ještě nepřišlé kroky ztlumit
  function pripravPoznamky() {
    platno.querySelectorAll('.slajd .poznamky').forEach(a => {
      if (a.querySelector('.poznamky-cast')) return;
      const t = a.innerHTML;
      if (t.indexOf('▸') < 0) return;
      const casti = t.split('▸');
      a.innerHTML = casti.map((c, j) => '<span class="poznamky-cast" data-cast="' + j + '">' + (j ? '▸' : '') + c + '</span>').join('');
    });
  }
  // která část poznámek (oddělená ▸) patří kroku: když má snímek část i pro krok 0 (s1), počítá se od 0, jinak od kroku 1
  function indexCasti(r, pocet, krok) {
    const od = pocet >= r.kroky - r.min + 1 ? r.min : 1;
    return Math.max(0, Math.min(pocet - 1, krok - od));
  }
  function oznacPoznamky(r) {
    const a = r.el.querySelector('.poznamky');
    if (!a) return;
    const c = a.querySelectorAll('.poznamky-cast');
    if (!c.length) return;
    const ai = indexCasti(r, c.length, krokAkt);
    c.forEach(s => s.classList.toggle('poznamky-dalsi', +s.dataset.cast > ai));
  }

  // ---------- Plátno: měřítko a přesah na spad (spec kap. 6.6) ----------
  function prizpusob() {
    if (!platno) return;
    const iw = window.innerWidth || W, ih = window.innerHeight || H;
    const s = Math.min(iw / W, ih / H);
    platno.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
    platno.style.setProperty('--presah-x', Math.max(0, (iw / s - W) / 2).toFixed(2) + 'px');
    platno.style.setProperty('--presah-y', Math.max(0, (ih / s - H) / 2).toFixed(2) + 'px');
    P.meritko = s;
  }

  // ---------- Písmo: FontFace.status a šířka vzorku (document.fonts.check je nespolehlivé) ----------
  function overPismo() {
    const rodina = 'Inter Prez';
    const vzorky = ['700 112px "' + rodina + '"', '500 40px "' + rodina + '"'];
    const nacti = document.fonts && document.fonts.load ? Promise.all(vzorky.map(v => document.fonts.load(v, 'Snědl půlku ½ 61 % ×'))).catch(() => null) : Promise.resolve(null);
    return nacti.then(() => {
      let sirka = 0, zaloha = 0, uzka = 0, uzkaZaloha = 0;
      try {
        const c = document.createElement('canvas').getContext('2d');
        const txt = 'Snědl půlku. Od oka. 0123456789 ½ ×';
        c.font = '700 112px "' + rodina + '", monospace'; sirka = c.measureText(txt).width;
        c.font = '700 112px monospace'; zaloha = c.measureText(txt).width;
        c.font = '700 112px "' + rodina + '", monospace'; uzka = c.measureText('1 0').width - c.measureText('10').width;
        c.font = '700 112px monospace'; uzkaZaloha = c.measureText('1 0').width - c.measureText('10').width;
      } catch (_) { /* nic */ }
      let face = null;
      if (document.fonts) document.fonts.forEach(f => { if (f.family.replace(/["']/g, '') === rodina) face = f; });
      P.pismo = { rodina, stav: face ? face.status : 'chybi', sirka: Math.round(sirka), sirka_zaloha: Math.round(zaloha), u202f_px: +uzka.toFixed(1), nacteno: !!face && face.status === 'loaded' && Math.abs(sirka - zaloha) > 1 };
      if (!P.pismo.nacteno) chyba(null, 'pismo', new Error('písmo Inter Prez se nenačetlo (' + P.pismo.stav + ')'));
      return P.pismo;
    });
  }
  function cekejNaMetadata(ms) {
    const l = Object.keys(klipy).map(n => klipy[n]).filter(k => k.url);
    if (!l.length) return Promise.resolve();
    return Promise.race([
      Promise.all(l.map(k => new Promise(ok => {
        if (k.v.readyState >= 1 || k.chyba) return ok();
        k.v.addEventListener('loadedmetadata', ok, { once: true });
        k.v.addEventListener('error', ok, { once: true });
      }))),
      new Promise(ok => setTimeout(ok, ms))
    ]);
  }

  // ---------- Režimy ----------
  function prepniRezim(r) {
    const nyni = html.getAttribute('data-rezim') || 'prezentace';
    const novy = r && r !== nyni ? r : 'prezentace';
    html.setAttribute('data-rezim', novy);
    nastaveni.rezim = novy;
    if (novy === 'zkouska') { vytvorHud(); obnovPanel(); }
    if (novy === 'podklady') spustPodklady(); else zastavPodklady();
    obnovHud();
    loguj('režim', novy);
  }
  // Režim P: prezentace jede sama podle časů kostry, poznámky jsou titulky (nízká priorita, pro zkoušky a záznam)
  let podkladyCasovace = [];
  function zastavPodklady() { podkladyCasovace.forEach(clearTimeout); podkladyCasovace = []; }
  function spustPodklady() {
    zastavPodklady();
    jdiNa(0, snimky[0] ? snimky[0].min : 0);
    stopkyStart = performance.now();
    PODKLADY_CASY.forEach(t => podkladyCasovace.push(setTimeout(() => { if (html.getAttribute('data-rezim') === 'podklady') dalsi(); }, Math.round(t * 1000))));
    loguj('podklady', 'start');
  }
  function vytvorHud() {
    if (hud) return;
    hud = document.createElement('div');
    hud.className = 'hud';
    hud.innerHTML = '<span class="hud-cast hud-snimek"></span><span class="hud-cast hud-stopky"></span><span class="hud-cast hud-plan"></span><span class="hud-cast hud-chyby" hidden></span><span class="hud-cast hud-chyby hud-pohyb" hidden>BEZ POHYBU (?pohyb=plny)</span><span class="hud-cast hud-napoveda">D data</span>';
    document.body.appendChild(hud);
    panel = document.createElement('div');
    panel.className = 'panel-data';
    document.body.appendChild(panel);
    setInterval(obnovHud, 250);
  }
  function mmss(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function obnovHud() {
    if (!hud || html.getAttribute('data-rezim') !== 'zkouska') return;
    const r = snimky[iAkt];
    if (!r) return;
    const odKroku = krokOd ? ((performance.now() - krokOd) / 1000).toFixed(1).replace('.', ',') + ' s' : '';
    hud.querySelector('.hud-snimek').textContent = 's' + r.n + ' · krok ' + krokAkt + '/' + r.kroky + (beh && !beh.hotovo ? ' ▶ ' : ' · ') + odKroku + napovedaRecnika(r);
    hud.querySelector('.hud-stopky').textContent = stopkyStart ? '⏱ ' + mmss(performance.now() - stopkyStart) : '⏱ 0:00';
    const naS = performance.now() - naSnimkuOd, plan = (PLAN_S[r.n] || 20) * 1000;
    const p = hud.querySelector('.hud-plan');
    p.textContent = 'na snímku ' + mmss(naS) + ' / ' + mmss(plan);
    p.classList.toggle('ok', naS <= plan + 2000);
    p.classList.toggle('pres', naS > plan + 2000);
    const pm = hud.querySelector('.hud-pohyb');
    if (pm) pm.hidden = !bezPohybu;
    const ch = hud.querySelector('.hud-chyby');
    const pocet = P.chyby.length + chybyDat.length + (window.CHYBY_NACTENI || []).length;
    ch.hidden = !pocet;
    ch.textContent = pocet + ' ' + (pocet === 1 ? 'chyba' : pocet < 5 ? 'chyby' : 'chyb');
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  // Panel Data (spec kap. 10.5): soubory, chyby syntaxe, X, odvozené hodnoty, hodnoty mimo rozsah, chybějící média
  function obnovPanel() {
    if (!panel) return;
    const h = [];
    const nac = window.CHYBY_NACTENI || [];
    const soubory = Array.from(document.querySelectorAll('script[src*="data/"]')).map(s => s.getAttribute('src'));
    h.push('<h2>Datové soubory</h2><ul>');
    soubory.forEach(s => {
      const ch = nac.filter(x => x.soubor === s);
      const jinak = chybyDat.filter(x => x.soubor === s);
      if (ch.length) ch.forEach(x => h.push('<li class="chyba">' + esc(s) + ': ' + (x.druh === 'chybi' ? 'soubor chybí' : x.radek ? 'chyba na ř. ' + x.radek + ': ' + esc(x.zprava) : 'chyba zápisu, soubor se nedá přečíst (zkontroluj čárky, uvozovky a závorky; přesný řádek ukáže node nastroje/over-data.mjs)') + '</li>'));
      else if (jinak.length) jinak.forEach(x => h.push('<li class="chyba">' + esc(s) + ': ' + esc(x.zprava) + '</li>'));
      else h.push('<li class="ok">' + esc(s) + ' v pořádku</li>');
    });
    h.push('</ul>');
    const ch = chybejici();
    h.push('<h2>Doplnit (' + ch.length + ')</h2><ul>');
    ch.forEach(x => h.push('<li>' + esc('s' + x.snimek + ' · ' + x.druh + ' · ' + x.co) + '</li>'));
    if (!ch.length) h.push('<li class="ok">nic nechybí</li>');
    h.push('</ul>');
    h.push('<h2>Odvozené z měření (do řeči)</h2><ul>');
    h.push('<li>n = <code>' + esc(ODVOZENE.n === null ? 'X' : ODVOZENE.n) + '</code> podnosů</li>');
    h.push('<li>chyba Dojezeno = <code>' + esc(ODVOZENE.chyba_dojezeno_g === null ? 'X' : ODVOZENE.chyba_dojezeno_g + ' g') + '</code></li>');
    h.push('<li>chyba od oka = <code>' + esc(ODVOZENE.chyba_oko_g === null ? 'X' : ODVOZENE.chyba_oko_g + ' g') + '</code></li>');
    if (ODVOZENE.vitez && ODVOZENE.vitez !== 'dojezeno') h.push('<li class="chyba">Odhad od oka není horší než Dojezeno: nadpis s9 „Přesnější než od oka.“ neodpovídá datům</li>');
    h.push('</ul>');
    if (typeof window.OVER_DATA === 'function') {
      const o = bezpecne(null, 'OVER_DATA', () => window.OVER_DATA()) || {};
      const sez = (x) => Array.isArray(x) ? x : [];
      h.push('<h2>Kontrola dat (over-data.js)</h2><ul>');
      sez(o.chyby).forEach(x => h.push('<li class="chyba">' + esc(typeof x === 'string' ? x : JSON.stringify(x)) + '</li>'));
      sez(o.varovani).forEach(x => h.push('<li>' + esc(typeof x === 'string' ? x : JSON.stringify(x)) + '</li>'));
      if (!sez(o.chyby).length && !sez(o.varovani).length) h.push('<li class="ok">bez chyb a varování</li>');
      h.push('<li>X: <code>' + sez(o.nully).length + '</code></li>');
      h.push('</ul>');
    }
    const roz = mimoRozsah();
    h.push('<h2>Mimo rozsah (' + roz.length + ')</h2><ul>');
    roz.forEach(x => h.push('<li class="chyba">' + esc(x) + '</li>'));
    if (!roz.length) h.push('<li class="ok">nic</li>');
    h.push('</ul>');
    if (P.chyby.length) {
      h.push('<h2>Chyby snímků</h2><ul>');
      P.chyby.slice(-12).forEach(x => h.push('<li class="chyba">s' + x.snimek + ' ' + esc(x.hook) + ': ' + esc(x.zprava) + '</li>'));
      h.push('</ul>');
    }
    const jine = Object.keys(nastaveni).filter(k => VYCHOZI_NASTAVENI[k] !== undefined && nastaveni[k] !== VYCHOZI_NASTAVENI[k]);
    h.push('<h2>Varianty jinak než výchozí (' + jine.length + ')</h2><ul>');
    jine.forEach(k => h.push('<li><code>' + esc(k) + ': ' + esc(JSON.stringify(nastaveni[k])) + '</code> (výchozí ' + esc(JSON.stringify(VYCHOZI_NASTAVENI[k])) + ')</li>'));
    if (!jine.length) h.push('<li class="ok">všechny výchozí</li>');
    h.push('</ul>');
    h.push('<h2>Verze</h2><ul><li><code>' + esc(P.verze || 'nesloženo') + '</code></li><li>písmo: <code>' + esc(P.pismo ? P.pismo.stav + (P.pismo.nacteno ? ' (ověřeno šířkou)' : ' (NEOVĚŘENO)') : '?') + '</code></li></ul>');
    panel.innerHTML = h.join('');
  }
  function mimoRozsah() {
    const out = [];
    const M = data.MERENI || {}, U = data.UKAZKA || {};
    (M.podnosy || []).forEach((p, i) => {
      ['snedeno_vaha_g', 'snedeno_dojezeno_g', 'snedeno_oko_g'].forEach(k => {
        const v = p && p[k];
        if (v !== null && v !== undefined && !(jeCislo(v) && v >= 0 && v <= 2000)) out.push('MERENI.podnosy[' + i + '].' + k + ' = ' + v + ' (čekám 0–2000 g)');
      });
    });
    if (M.bilkoviny_chyba_pct !== null && M.bilkoviny_chyba_pct !== undefined && !(jeCislo(M.bilkoviny_chyba_pct) && M.bilkoviny_chyba_pct >= 0 && M.bilkoviny_chyba_pct <= 100)) out.push('MERENI.bilkoviny_chyba_pct = ' + M.bilkoviny_chyba_pct + ' (0–100)');
    (U.slozky || []).forEach((s, i) => {
      if (s && s.snedeno_pct !== null && s.snedeno_pct !== undefined && !(jeCislo(s.snedeno_pct) && s.snedeno_pct >= 0 && s.snedeno_pct <= 100)) out.push('UKAZKA.slozky[' + i + '].snedeno_pct = ' + s.snedeno_pct + ' (0–100)');
    });
    if (jeCislo(U.t_foto) && jeCislo(U.t_vysledek) && U.t_vysledek < U.t_foto) out.push('UKAZKA.t_vysledek je dřív než t_foto');
    const kv = klipy['s5-ukazka'];
    const delka = kv && isFinite(kv.v.duration) ? kv.v.duration : null;
    if (delka) ['t_foto', 't_vysledek', 'upozorneni_t'].forEach(k => { if (jeCislo(U[k]) && U[k] > delka) out.push('UKAZKA.' + k + ' = ' + U[k] + ' s je za koncem záznamu (' + delka.toFixed(1) + ' s)'); });
    return out;
  }
  // Seznam X a chybějících médií (kontrola T11, panel Data)
  function chybejici() {
    const out = [];
    if (!platno) return out;
    const sn = el => { const s = el.closest('section.slajd'); return s ? +s.dataset.snimek : 0; };
    const texty = html.getAttribute('data-texty') || 'tym';
    // skryté variantou textů, nebo prvek, který snímek označil jako nepovinný (např. karta s5 při s5:'zive', TS5 05:06)
    const skryto = el => { const t = el.closest('[data-texty]'); return (t && t.getAttribute('data-texty') !== texty) || !!el.closest('[data-nepovinne]'); };
    platno.querySelectorAll('[data-hodnota][data-chybi]').forEach(el => { if (!skryto(el)) out.push({ druh: 'hodnota', co: el.getAttribute('data-hodnota'), snimek: sn(el) }); });
    platno.querySelectorAll('[data-doplnit]').forEach(el => { if (!skryto(el)) out.push({ druh: 'doplnit', co: el.getAttribute('data-doplnit'), snimek: sn(el) }); });
    platno.querySelectorAll('img').forEach(img => {
      if (img.classList.contains('klip-konec')) return;
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) out.push({ druh: 'obrazek', co: img.getAttribute('src'), snimek: sn(img) });
    });
    Object.keys(klipy).forEach(n => {
      const k = klipy[n];
      if (k.chyba) out.push({ druh: 'video', co: k.url || n, snimek: sn(k.v) });
      if (k.konec.getAttribute('src') && k.konec.complete && k.konec.naturalWidth === 0) out.push({ druh: 'konec videa', co: k.konec.getAttribute('src'), snimek: sn(k.v) });
    });
    return out;
  }

  // ---------- Klávesy a myš (spec kap. 6.4) ----------
  const DALSI = ['ArrowRight', 'ArrowDown', ' ', 'Spacebar', 'PageDown', 'Enter'];
  const ZPET = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'];
  function odskok(e) {
    if (e && e.repeat) return true;
    const t = performance.now();
    if (t - posledniStisk < (+nastaveni.odskok_ms || 0)) return true;
    posledniStisk = t;
    return false;
  }
  // Zatemnění je okamžité. Zrušení zatemnění = roztmívání černé opony za NASTAVENI.opona_ms (výchozí 700 ms, REZIE2 R2-A1:
  // okamžité odkrytí bylo v tmavém sále záblesk přes celé plátno, skok jasu 0 → 209 mezi dvěma rámci). Během roztmívání
  // engine už normálně reaguje (krok proběhne hned, roztmívání doběhne samo); nové B během roztmívání = hned černá.
  // Křivka cubic-bezier(.33, 0, .2, 1): první rámec skoro beze změny, žádný skok. Omezený pohyb nebo opona_ms 0 = okamžitě.
  let oponaAnim = null;
  function zatemni(ano) {
    zatemneno = ano === undefined ? !zatemneno : !!ano;
    const z = document.getElementById('zatemneni');
    if (z) {
      if (oponaAnim) { try { oponaAnim.cancel(); } catch (_) { /* nic */ } oponaAnim = null; }
      z.style.pointerEvents = '';
      const ms = +nastaveni.opona_ms || 0;
      if (zatemneno || bezPohybu || ms <= 0 || z.hidden || !z.animate) z.hidden = !zatemneno;
      else {
        z.style.pointerEvents = 'none';     // klik během roztmívání patří prezentaci
        const a = z.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.33, 0, .2, 1)', fill: 'forwards' });
        oponaAnim = a;
        const po = () => {
          if (oponaAnim !== a) return;
          oponaAnim = null;
          if (!zatemneno) z.hidden = true;
          z.style.pointerEvents = '';
          try { a.cancel(); } catch (_) { /* nic */ }
        };
        a.finished.then(po, () => { /* zrušeno novým zatemněním */ });
      }
    }
    loguj(zatemneno ? 'zatemnění' : 'konec zatemnění');
  }
  let wakeLock = null;
  function drzObrazovku() {
    try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(l => { wakeLock = l; l.addEventListener('release', () => { wakeLock = null; }); }).catch(() => { /* nic */ }); } catch (_) { /* nic */ }
  }
  function celaObrazovka() {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => { /* nic */ }); return; }
    const p = html.requestFullscreen ? html.requestFullscreen({ navigationUI: 'hide' }) : null;
    if (p && p.catch) p.catch(() => { /* nic */ });
    drzObrazovku();
  }
  function klavesa(e) {
    if (e.defaultPrevented) return;
    const key = e.key, code = e.code || '';
    if (key === 'F5' || code === 'F5') { e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const cil = e.target;
    if (cil && (cil.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(cil.tagName))) return;
    const k = (key || '').toLowerCase();
    if (zatemneno) {
      // B nebo tečka na s1 k0 s s1uvod:'opona' spustí úvodní jízdu (opona se zvedne s jejím prvním snímkem);
      // Esc, šipky a klik jen odkryjí statický obraz
      if (k === 'b' || k === '.' || k === 'w' || k === ',') { e.preventDefault(); odtemni(); }
      else if (key === 'Escape' || DALSI.includes(key) || ZPET.includes(key)) { e.preventDefault(); zatemni(false); }
      return;
    }
    if (DALSI.includes(key)) {
      e.preventDefault();
      if (!wakeLock && naCelouObrazovku()) drzObrazovku();     // obrazovka během prezentace neusne
      if (!odskok(e)) dalsi();
      if (naCelouObrazovku()) { clearTimeout(kurzorCasovac); html.classList.add('bez-kurzoru'); }
      return;
    }
    if (ZPET.includes(key)) { e.preventDefault(); if (!odskok(e)) predchozi(); return; }
    if (key === 'Home') { e.preventDefault(); jdiNa(0, snimky[0] ? snimky[0].min : 0); return; }
    if (key === 'End') { e.preventDefault(); jdiNa(snimky.length - 1, null); return; }
    const cislo = /^(Digit|Numpad)([1-9])$/.exec(code);
    if (cislo || /^[1-9]$/.test(key)) {
      const n = cislo ? +cislo[2] : +key;
      const i = indexSnimku(n);
      if (i >= 0) { e.preventDefault(); jdiNa(i, null); }
      return;
    }
    if (k === 'f') { e.preventDefault(); celaObrazovka(); return; }
    if (k === 'n') { html.classList.toggle('ukaz-poznamky'); return; }
    if (k === 't') { html.setAttribute('data-tema', html.getAttribute('data-tema') === 'tmave' ? 'svetle' : 'tmave'); loguj('téma', html.getAttribute('data-tema')); return; }
    if (k === 'z') { prepniRezim('zkouska'); return; }
    if (k === 'p') { prepniRezim('podklady'); return; }
    if (k === 'k') { if (html.hasAttribute('data-projektor')) html.removeAttribute('data-projektor'); else html.setAttribute('data-projektor', ''); return; }
    if (k === 'd') { if (html.getAttribute('data-rezim') === 'zkouska') { html.classList.toggle('panel-otevreny'); obnovPanel(); } return; }
    if (k === 'r') { prehraj(); return; }
    if (k === 'o') { otevriRecnika(); return; }
    if (k === 'm') { prepniMrizku(); return; }
    if (k === 'b' || k === '.' || k === 'w' || k === ',') { e.preventDefault(); zatemni(true); return; }
  }
  function klik(e) {
    if (e.button !== 0) return;
    const t = e.target;
    if (t && t.closest && t.closest('.panel-data, .hud, a, button, input, select, textarea, .poznamky')) return;
    if (zatemneno) { zatemni(false); return; }
    if (odskok()) return;
    if (e.clientX > window.innerWidth / 2) dalsi(); else predchozi();
  }
  let kurzorCasovac = 0;
  // celá obrazovka přes F (Fullscreen API) i přes prohlížeč (F11, na Macu ⌃⌘F)
  function naCelouObrazovku() {
    return !!document.fullscreenElement || (Math.abs(window.innerHeight - screen.height) < 2 && Math.abs(window.innerWidth - screen.width) < 2);
  }
  function pohybMysi() {
    html.classList.remove('bez-kurzoru');
    clearTimeout(kurzorCasovac);
    if (naCelouObrazovku()) kurzorCasovac = setTimeout(() => html.classList.add('bez-kurzoru'), 1500);
  }

  // ---------- Tisk a ?stav=konec ----------
  function vseKonec() {
    snimky.forEach(r => konecnyStav(r, r.kroky));
  }

  // ---------- Start ----------
  function odkryj() {
    if (P.pripraveno) return;
    P.pripraveno = true;
    html.classList.remove('js-nacita');
    loguj('připraveno');
    naSnimkuOd = performance.now();
    if (poOdkryti) { const f = poOdkryti; poOdkryti = null; requestAnimationFrame(() => requestAnimationFrame(f)); }
  }
  function start() {
    if (spusteno) return;
    spusteno = true;
    platno = document.getElementById('platno');
    if (!platno) { console.error('[prezentace] chybí #platno'); return; }
    const mv = document.querySelector('meta[name="verze"]'), mn = document.querySelector('meta[name="nahled"]');
    P.verze = mv ? mv.getAttribute('content') : '';
    P.nahled = mn ? mn.getAttribute('content') : '';
    nastaveni = nactiNastaveni();
    P.nastaveni = nastaveni;
    window.NASTAVENI = nastaveni;
    html.setAttribute('data-tema', nastaveni.tema === 'tmave' ? 'tmave' : 'svetle');
    html.setAttribute('data-texty', nastaveni.texty === 'navrh' ? 'navrh' : 'tym');
    html.setAttribute('data-rezim', ['zkouska', 'podklady'].includes(nastaveni.rezim) ? nastaveni.rezim : 'prezentace');
    P.systemOmezujePohyb = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    bezPohybu = nastaveni.pohyb === 'omezeny' || (nastaveni.pohyb !== 'plny' && P.systemOmezujePohyb);
    if (bezPohybu) {
      html.setAttribute('data-bez-pohybu', '');
      loguj('bez pohybu', nastaveni.pohyb === 'omezeny' ? 'NASTAVENI.pohyb = omezeny' : 'systém má Omezit pohyb; plný pohyb: ?pohyb=plny nebo NASTAVENI.pohyb = plny');
    }
    prizpusob();
    window.addEventListener('resize', prizpusob);
    const pojistka = setTimeout(odkryj, 1500);   // nejvýš 1,5 s skryté plátno, pak se ukáže stejně
    // ovládání hned (i kdyby příprava dat selhala, prezentace se dá ovládat)
    document.addEventListener('keydown', klavesa);
    document.addEventListener('click', klik);
    document.addEventListener('mousemove', pohybMysi, { passive: true });
    document.addEventListener('fullscreenchange', () => { pohybMysi(); if (document.fullscreenElement) drzObrazovku(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && naCelouObrazovku()) drzObrazovku(); });
    window.addEventListener('hashchange', () => { const h = zHashe(); if (h && (h.i !== iAkt || h.k !== krokAkt)) jdiNa(h.i, h.k); });
    window.addEventListener('beforeprint', () => { P._predTiskem = { i: iAkt, k: krokAkt }; vseKonec(); });
    window.addEventListener('afterprint', () => { const t = P._predTiskem; if (t) jdiNa(t.i, t.k); });

    nactiTestovaciData().then(test => {
      pripravData();
      registrujSnimky();
      const testovaci = ['MERENI', 'UKAZKA', 'TYM', 'KOTVY_S4'].some(k => data[k] && data[k]._testovaci);
      if (test || testovaci) {
        const vz = document.createElement('div');
        vz.className = 'vodoznak-test';
        vz.innerHTML = '<span>TESTOVACÍ</span>';
        platno.appendChild(vz);
      }
      pripravVidea();
      snimky.forEach(r => { if (r.modul.pripravit) bezpecne(r, 'pripravit', () => r.modul.pripravit(vytvorCtx(r, null))); });
      snimky.forEach(obnovKroky);
      vazHodnoty(platno);
      if (window.SAZBA) bezpecne(null, 'sazba', () => SAZBA.uprav(platno));
      pripravPoznamky();
      // obrázky snímků se dekódují synchronně: vrstva, která byla dlouho skrytá (opacity 0), se při prolnutí radši
      // o snímek zdrží, než aby scéna zůstala prázdná (změřeno na s4: async = prázdné snímky v 5 ze 7 běhů).
      // Výjimka: data-dekodovani="async" na <img>.
      platno.querySelectorAll('img').forEach(img => {
        img.draggable = false;
        if (img.getAttribute('data-dekodovani') !== 'async') img.decoding = 'sync';
      });

      const q = new URLSearchParams(location.search);
      if (q.get('stav') === 'konec') { vseKonec(); jdiNa(0, snimky[0] ? snimky[0].kroky : 0); }
      else {
        const h = zHashe();
        if (h) jdiNa(h.i, h.k);
        else if (snimky.length) {
          const r = snimky[0];
          zobraz(0); resetSnimek(r); krokAkt = r.min; r.el.dataset.stav = 'konec';
          poZmene('start');
          if (r.min >= 1) poOdkryti = () => { if (iAkt === 0 && krokAkt === r.min && !(beh && !beh.hotovo)) { resetSnimek(r); spustKrok(r, r.min); } };
        }
      }
      if (html.getAttribute('data-rezim') === 'zkouska') { vytvorHud(); obnovPanel(); }
      // pojistka 1,5 s už plátno odkryla: přehrát vstup náhledu hned
      if (P.pripraveno && poOdkryti) { const f = poOdkryti; poOdkryti = null; requestAnimationFrame(f); }

      return Promise.all([overPismo(), cekejNaMetadata(1200)]);
    }).then(() => {
      clearTimeout(pojistka);
      premerVynoreni();
      odkryj();
      if (html.getAttribute('data-rezim') === 'zkouska') obnovPanel();
      if (html.getAttribute('data-rezim') === 'podklady') spustPodklady();
    }).catch(e => { chyba(null, 'start', e); odkryj(); });
  }
})();
