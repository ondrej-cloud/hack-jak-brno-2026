/* s9 · Závěr „Přesnější než od oka. A sestra nepíše nic.“ (TS8)
   Smlouva fragmentu: pruzkum/skladani/spec.md kap. 5.3. Konečný stav je v css/s9.css, tady jen:
   1. data: jména a kontakt z TYM, barvy nadpisu podle MERENI (tvrzení „Přesnější než od oka“),
      volitelné znění nadpisu podle výsledku z ZAVER (data/zaver.js; bez něj platí text týmu v HTML),
   2. optické zarovnání levých hran podle bočních mezer Inter 4.1 Variable (tabulka, nic se neměří v pixelech),
   3. příchod a rozsvícení přes ctx.animuj (WAAPI, fill 'backwards'). Nic se neopakuje, pak obraz stojí.
   Varianty v data/nastaveni.js (chybí-li klíč, platí výchozí):
     s9barva: 'tym'    (výchozí, jako dnes: ř. 1 inkoust, ř. 2 zelená)
              'porota' (zeleně jen ř. 1, a to jen když ho MERENI potvrdí)
              V obou platí: když MERENI tvrzení vyvrátí, nadpis nemá žádnou zelenou.
     s9pohyb: 'rec'    (výchozí, podle řeči z kostry: zelený řádek přijde šedý a rozsvítí se na svých slovech,
                        pilot přijde na „Chceme to vyzkoušet…“, tým na „Děkujeme.“)
              'klid'   (vše přijde rovnou v konečných barvách a do 2 s stojí)
     s9karta: 'html'   (výchozí, DAN-s9: prázdná karta sestry stejná jako na s1, na ní zavřené pero z renderu)
              'model'  (karta s linkami a pero v renderu img/s9-podnos-prazdny.webp) */
(function () {
  'use strict';

  // Časové osy od vstupu na snímek, ms (bible kap. 7: text 520 ms, posun 18 px, rozestup 70 ms).
  // Nadpis přijde až po prolnutí s8 → s9 (400 ms, zaklad.css), tedy na čisté pozadí: dřív by se
  // přes mizející fotku a text s8 promítl (ověřeno snímky přechodu, kontrola/ts8/out/arch-prechod.jpg).
  // 'rec': řeč 25 slov při 2,17 slova/s (KOSTRA ř. 58), řečník začne mluvit, když nadpis dosedne (≈ 0,4 s):
  //        „…a sestra nepíše nic.“ ≈ 2,2 s, „Chceme to vyzkoušet…“ ≈ 4,4 s, „Děkujeme.“ ≈ 11,5 s.
  //        Tým přijde v 11,0 s (Režie s9.3, vlna 2; dřív 12,2 s), aby jména dosedla (11,5–11,7 s) do „Děkujeme“,
  //        ne až po něm. Ladí se po zkoušce s řečí na stopky (K2), jen tato čísla, bez renderu.
  // DAN-s9 (28. 11. odpoledne, VIZUALY.md „Závěr“): model podnosu (prázdný talíř, prázdná karta) je vidět od vstupu,
  // kruh kolem talíře se zavírá spolu s rozsvícením zeleného řádku „A sestra nepíše nic.“ (2,2–3,5 s) a pak vznikne
  // nápis Dojezeno (3,3 s), ještě před pilotem na „Chceme to vyzkoušet…“ (4,4 s). 'klid': vše stojí do 2 s.
  var OSY = {
    rec:  { nadpis: 420, rozsvit_r1: 1400, rozsvit_r2: 2200, pilot: 4400, tym: 11000, model: 0, kruh: 2200, znacka: 3300 },
    klid: { nadpis: 420, pilot: 1080, tym: 1540, model: 0, kruh: 500, znacka: 1300 }
  };
  var KRUH_MS = 1300, ZNACKA_MS = 700, MODEL_MS = 1600;
  // SESTRA-s9 (28. 11.): s 3D klipem s9-3d (odjezd od okna pokoje nad areál FNUSA, 8 s) přijde text až na čistou stránku.
  // Svět se ze zóny nadpisu rozplyne ve f56–84 (maska_s9.mjs), nadpis tedy v 3,5 s (SHOTLIST s9: řečník počká ≈ 3 s);
  // ostatní časy 'rec' posunuté o stejných 3,08 s. Zóny pilotu a týmu jsou čisté od 7,1 s (f170).
  // (DAN-s9: klip s9-3d už ve snímku není, film() vrací false; časy zůstávají jen pro případný návrat klipu.)
  var OSY_FILM = {
    rec:  { nadpis: 3500, rozsvit_r1: 4480, rozsvit_r2: 5280, pilot: 7480, tym: 14080, model: 0, kruh: 5280, znacka: 6380 },
    klid: { nadpis: 3500, pilot: 7500, tym: 7960, model: 0, kruh: 3500, znacka: 4300 }
  };
  var PRICHOD = { opacity: 0, translate: '0 18px' };  // „odkud“ jako ctx.K.textPrichod; konec = stav v CSS
  var KRIVKA = 'cubic-bezier(.16, 1, .3, 1)';         // --krivka-prichod
  var KRIVKA_PRESUN = 'cubic-bezier(.65, 0, .35, 1)'; // --krivka-presun (prolnutí barvy)
  var SIRKA = 1664;                                   // užitná šířka mřížky (bible kap. 2)
  // DAN-s9: vpravo stojí model podnosu, text vlevo má užší sloupec (kruh od x ≈ 1271, karta od x 982)
  var SIRKA_NADPIS = 1100, SIRKA_PILOT = 1080, SIRKA_JMENA = 770;   // jména končí nejdál na x 898, karta začíná na x ≈ 930

  // Levá boční mezera prvního znaku v jednotkách písma (2048/em), Inter 4.1 Variable,
  // instance wght/opsz tak, jak je Chrome vykreslí (font-optical-sizing: auto → opsz = min(px, 32)).
  // Spočteno fontTools z InterVariable.ttf téhož vydání (vyroba/stazene/inter-4.1).
  var ZNAKY = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽabcdefghijklmnopqrstuvwxyzáčďéěíňóřšťúůýž0123456789„(@+';
  var LSB = {
    '700/32': '9,111,63,111,111,111,63,111,111,59,111,111,111,111,63,111,63,111,70,45,108,9,9,12,9,54,9,63,111,111,111,111,111,63,111,70,45,108,108,9,54,64,104,58,58,58,18,58,104,83,-72,104,104,104,104,58,104,58,104,54,18,104,12,12,12,12,96,64,58,58,58,58,104,104,58,57,54,18,104,104,12,96,63,39,74,71,58,58,63,45,63,63,36,120,63,159',
    '500/32': '16,136,81,136,136,136,81,136,136,70,136,136,136,136,81,136,81,136,75,48,129,16,16,21,16,57,16,81,136,136,136,136,136,81,136,75,48,129,129,16,57,75,119,67,67,67,16,67,119,91,-61,119,119,119,119,67,119,67,119,69,16,119,24,24,24,24,95,75,67,67,67,67,119,119,67,54,69,16,119,119,24,95,81,45,83,88,54,73,81,48,81,81,45,139,81,162',
    '600/28': '21,129,79,129,129,129,79,129,129,67,129,129,129,129,79,129,79,129,78,55,125,21,21,24,21,70,21,79,129,129,129,129,129,79,129,78,55,125,125,21,70,71,117,68,68,68,18,68,117,93,-61,117,117,117,117,68,117,68,117,67,18,117,22,24,25,22,101,71,68,68,68,68,117,117,68,59,67,18,117,117,22,101,79,54,90,86,68,74,79,55,79,79,58,142,79,166',
    // štítek týmu 32 px (vlna 2), stejným postupem (fontTools instancer, xMin glyfu); kontrola: 600/28 vyšlo shodně
    '600/32': '13,124,72,124,124,124,72,124,124,64,124,124,124,124,72,124,72,124,73,46,118,13,13,16,13,55,13,72,124,124,124,124,124,72,124,73,46,118,118,13,55,69,112,63,63,63,17,63,112,87,-67,112,112,112,112,63,112,63,112,62,17,112,18,18,18,18,95,69,63,63,63,63,112,112,63,55,62,17,112,112,18,95,72,42,80,79,56,66,72,46,72,72,40,129,72,160'
  };
  // Optický přesah (em): šikmé a kulaté tvary přečnívají přes hranu, aby působily zarovnaně s dříkem „P“.
  var PREVIS = { A: .02, 'Á': .02, V: .02, W: .02, Y: .02, 'Ý': .02, X: .012,
                 O: .008, 'Ó': .008, C: .008, 'Č': .008, G: .008, Q: .008, S: .006, 'Š': .006, T: .004, 'Ť': .004 };

  var tabulka = {};
  Object.keys(LSB).forEach(function (k) {
    var cisla = LSB[k].split(',').map(Number), m = {};
    Array.from(ZNAKY).forEach(function (z, i) { m[z] = cisla[i] / 2048; });
    tabulka[k] = m;
  });

  function sekce() { return document.querySelector('section.s9'); }
  function nastaveni(ctx) { return (ctx && ctx.nastaveni) || window.NASTAVENI || {}; }
  function data(ctx, klic) { return (ctx && ctx.data && ctx.data[klic]) || window[klic] || null; }
  var hlaseno = {};                                   // každé hlášení jen jednou za načtení stránky
  function zapis(ctx, text) { if (hlaseno[text]) return; hlaseno[text] = 1; if (ctx && typeof ctx.log === 'function') ctx.log(text); }
  function chyba(text) { if (hlaseno[text]) return; hlaseno[text] = 1; console.error(text); }
  function pohyb(ctx) { return nastaveni(ctx).s9pohyb === 'klid' ? 'klid' : 'rec'; }

  /* ---------- 1. Data ---------- */

  // Tvrzení „Přesnější než od oka“: stejný vzorec jako s6 (bible kap. 5.3, spec skládání kap. 10.4).
  // Přednost mají ODVOZENE od enginu, aby s6 a s9 nikdy nepočítaly jinak.
  function tvrzeni(ctx) {
    var o = (ctx && ctx.odvozene) || window.ODVOZENE, n, d, e;
    if (o && 'chyba_dojezeno_g' in o) { n = o.n || 0; d = o.chyba_dojezeno_g; e = o.chyba_oko_g; }   // engine (n: null = 0)
    else {
      var m = data(ctx, 'MERENI'), p = (m && Array.isArray(m.podnosy)) ? m.podnosy : [];
      p = p.filter(function (r) {
        return r && ['snedeno_vaha_g', 'snedeno_dojezeno_g', 'snedeno_oko_g'].every(function (k) { return typeof r[k] === 'number' && isFinite(r[k]); });
      });
      n = p.length;
      if (n) {
        var mae = function (k) { return Math.round(p.reduce(function (s, r) { return s + Math.abs(r[k] - r.snedeno_vaha_g); }, 0) / n); };
        d = mae('snedeno_dojezeno_g'); e = mae('snedeno_oko_g');
      }
    }
    if (!n || typeof d !== 'number' || typeof e !== 'number') return { stav: 'nelze', n: n || 0 };
    if (d >= e) return { stav: 'nepotvrzeno', n: n, d: d, e: e };     // remíza = nepotvrzeno
    return { stav: n >= 3 ? 'potvrzeno' : 'malo', n: n, d: d, e: e };
  }

  function jmenaZDat(v) {
    if (v == null) return null;
    var pole = Array.isArray(v) ? v : String(v).split(/\s*[·,;]\s*/);
    return pole.map(function (s) { return String(s == null ? '' : s).trim(); }).filter(Boolean);
  }

  function x(text) {
    var s = document.createElement('span');
    s.className = 'x'; s.textContent = text;
    return s;
  }

  // Volitelné znění nadpisu podle výsledku (PLAN 1.2 bod 17). Bez ZAVER, nebo s null, platí text týmu z HTML.
  //   window.ZAVER = { "nepotvrzeno": ["…ř. 1…", "…ř. 2…"], "potvrzeno": null, "nelze": null, "malo": null }
  function zneni(S, stav) {
    var z = window.ZAVER, alt = z && z[stav];
    var ma = Array.isArray(alt) && alt.some(function (t) { return typeof t === 'string' && t.trim(); });
    S.querySelectorAll('.s9-r .s9-r-text').forEach(function (el, i) {
      if (ma) {
        if (!('tym' in el.dataset)) el.dataset.tym = el.textContent;  // text týmu si pamatujeme
        var novy = (typeof alt[i] === 'string' && alt[i].trim()) ? alt[i].trim() : el.dataset.tym;
        if (el.textContent !== novy) el.textContent = novy;
      } else if ('tym' in el.dataset) {                              // návrat k textu týmu
        el.textContent = el.dataset.tym; delete el.dataset.tym;
      }
    });
    return ma;
  }

  // Šedá kopie pod zeleným řádkem pro rozsvícení (jen s9pohyb 'rec'). Konečný stav kopie = neviditelná.
  function pripravRozsviceni(S, ctx) {
    S.querySelectorAll('.s9-r-sedy').forEach(function (el) { el.remove(); });
    if (pohyb(ctx) !== 'rec') return;
    var b = S.dataset.barvy, zelene = b === 'tym' ? ['.s9-r2'] : b === 'porota' ? ['.s9-r1'] : [];
    zelene.forEach(function (sel) {
      var r = S.querySelector(sel), t = r && r.querySelector('.s9-r-text');
      if (!t) return;
      var k = document.createElement('span');
      k.className = 's9-r-sedy'; k.setAttribute('aria-hidden', 'true'); k.textContent = t.textContent;
      r.insertBefore(k, t);                                            // pod textem (pořadí vykreslení)
    });
  }

  function obnov(ctx) {
    var S = sekce(); if (!S) return;
    var N = nastaveni(ctx), T = data(ctx, 'TYM') || {}, final = N.kontrola === 'final';

    // Jména: pole nebo řetězec („·“, „,“ nebo „;“ mezi jmény). Jméno se nikdy nerozdělí.
    var J = S.querySelector('.s9-jmena'), jmena = jmenaZDat(T.jmena);
    J.textContent = ''; J.removeAttribute('data-stav');
    if (jmena && jmena.length) {
      jmena.forEach(function (jm, i) {
        var s = document.createElement('span');
        s.className = 's9-jmeno';
        s.textContent = jm.replace(/\s+/g, ' ') + (i < jmena.length - 1 ? ' ·' : '');
        J.appendChild(s);
        if (i < jmena.length - 1) J.appendChild(document.createTextNode(' '));
      });
    } else {
      J.appendChild(x('jména'));
      if (final) { J.dataset.stav = 'skryt'; chyba('s9: chybí TYM.jmena (data/tym.js)'); }
    }

    // Kontakt: null = chybí (jen zkouška ukáže X), '' = tým kontakt nechce, text = ukázat.
    var K = S.querySelector('.s9-kontakt');
    K.textContent = '';
    if (T.kontakt == null) {
      K.dataset.stav = 'chybi'; K.appendChild(x('kontakt'));
      if (final) chyba('s9: chybí TYM.kontakt (data/tym.js); když ho tým nechce, zapsat "kontakt": ""');
    } else if (String(T.kontakt).trim() === '') {
      K.dataset.stav = 'prazdny';
    } else {
      K.dataset.stav = 'vyplneno'; K.textContent = String(T.kontakt).trim();
    }

    // Barvy nadpisu podle dat. Výchozí jako dnes. Zelená nikdy nestojí na tvrzení, které měření vyvrátilo.
    var t = tvrzeni(ctx), jineZneni = zneni(S, t.stav), barvy;
    if (t.stav === 'nepotvrzeno' && !jineZneni) barvy = 'bez';
    else if (N.s9barva === 'porota') barvy = (t.stav === 'potvrzeno' || jineZneni) ? 'porota' : 'bez';
    else barvy = 'tym';
    S.dataset.barvy = barvy;
    S.dataset.tvrzeni = t.stav;
    // DAN-s9: karta sestry jako na s1 v HTML (výchozí 'html'), nebo karta s perem v renderu ('model')
    S.dataset.karta = N.s9karta === 'model' ? 'model' : 'html';
    pripravRozsviceni(S, ctx);

    // Odznak pro režim zkouška (v prezentaci se nezobrazí, CSS).
    var B = S.querySelector('.s9-tvrzeni');
    if (!B) { B = document.createElement('p'); B.className = 's9-tvrzeni'; B.setAttribute('aria-hidden', 'true'); S.appendChild(B); }
    B.dataset.stav = jineZneni ? 'zaver' : t.stav;
    B.textContent = t.stav === 'nelze' && !jineZneni ? 'Nadpis: měření zatím chybí'
      : 'Nadpis: ' + (jineZneni ? 'znění z data/zaver.js („' + t.stav + '“)'
        : ({ potvrzeno: 'měření potvrzuje', malo: 'málo podnosů', nepotvrzeno: 'NEODPOVÍDÁ DATŮM' })[t.stav]) +
        (t.n ? ' · n = ' + t.n + ' · Dojezeno ' + t.d + ' g · od oka ' + t.e + ' g' : '');
    if (t.stav === 'nepotvrzeno' && !jineZneni) {
      var zprava = 's9: nadpis neodpovídá datům: měření nepotvrzuje „Přesnější než od oka“ (n = ' + t.n +
        ', Dojezeno ' + t.d + ' g, od oka ' + t.e + ' g). Nadpis je bez zelené; znění rozhodne tým (data/zaver.js).';
      if (final) chyba(zprava); else zapis(ctx, zprava);
    } else zapis(ctx, 's9: tvrzení ' + t.stav + ', barvy ' + barvy);
  }

  /* ---------- 2. Sazba ---------- */

  // Tabulka stejné váhy s nejbližší optickou velikostí (Chrome: opsz = velikost v px, osa Interu 14–32).
  function bocniMezera(z, vaha, px) {
    var w = vaha >= 650 ? '700' : vaha >= 550 ? '600' : '500', o = Math.max(14, Math.min(32, px || 32)), k = null;
    Object.keys(tabulka).forEach(function (t) {
      var p = t.split('/');
      if (p[0] === w && (k === null || Math.abs(+p[1] - o) < Math.abs(+k.split('/')[1] - o))) k = t;
    });
    var m = k && tabulka[k];
    return (m && z in m) ? m[z] : null;
  }

  function zarovnej(el) {
    if (!el) return;
    var prvni = el.firstElementChild;
    if (el.querySelector('.x') && prvni && prvni.classList.contains('x')) { el.style.setProperty('--s9-dx', '0px'); return; }
    var zdroj = el.querySelector('.s9-r-text') || el;
    var text = (zdroj.textContent || '').replace(/^[\s ]+/, '');
    if (!text) return;
    var cs = getComputedStyle(el), z = Array.from(text)[0];
    if (cs.textTransform === 'uppercase') z = z.toLocaleUpperCase('cs');
    var px = parseFloat(cs.fontSize), lsb = bocniMezera(z, parseInt(cs.fontWeight, 10) || 400, px);
    if (lsb == null || !px) return;                                                  // zůstane výchozí z CSS
    el.style.setProperty('--s9-dx', (-(lsb + (PREVIS[z] || 0)) * px).toFixed(2) + 'px');
  }

  // Přizpůsobení délky jmen a kontaktu. Měří se jen vykreslený snímek (display:none nemá rozměry).
  function prizpusob(S) {
    if (!S.getClientRects().length) return;
    var J = S.querySelector('.s9-jmena');
    J.classList.remove('s9-mensi', 's9-zalom');
    if (J.scrollWidth > SIRKA_JMENA) {
      J.classList.add('s9-mensi');
      if (J.scrollWidth > SIRKA_JMENA) J.classList.add('s9-zalom');
    }
    var K = S.querySelector('.s9-kontakt');
    K.style.removeProperty('--s9-px');
    if (K.dataset.stav === 'vyplneno' && K.scrollWidth > SIRKA_JMENA) {   // nejméně 36 px: text nesoucí význam (Režie G1.4)
      K.style.setProperty('--s9-px', Math.max(36, Math.floor(44 * SIRKA_JMENA / K.scrollWidth)) + 'px');
    }
    S.querySelectorAll('.s9-r').forEach(function (r) {
      r.style.removeProperty('--s9-px');
      if (r.scrollWidth > SIRKA_NADPIS + 24) {                 // jiné znění z ZAVER nebo nenačtené písmo
        var px = Math.floor(parseFloat(getComputedStyle(r).fontSize) * SIRKA_NADPIS / r.scrollWidth) + 'px';
        r.style.setProperty('--s9-px', px);
        console.warn('s9: řádek nadpisu by vjel pod model podnosu, zmenšen na ' + px);
      }
    });
    // Pilot je vždy jeden řádek: delší znění (texty:'navrh') nebo záložní písmo se zmenší do sloupce vlevo od modelu.
    S.querySelectorAll('.s9-pilot').forEach(function (p) {
      p.style.removeProperty('--s9-px');
      if (!p.getClientRects().length || p.scrollWidth <= SIRKA_PILOT) return;   // skrytá varianta textu nemá rozměry
      p.style.setProperty('--s9-px', Math.max(36, Math.floor(parseFloat(getComputedStyle(p).fontSize) * SIRKA_PILOT / p.scrollWidth)) + 'px');
    });
  }

  function sazba() {
    var S = sekce(); if (!S) return;
    prizpusob(S);
    S.querySelectorAll('.s9-r, .s9-pilot, .s9-tym-stitek, .s9-jmena, .s9-kontakt').forEach(zarovnej);
  }

  /* ---------- 3. Pohyb ---------- */

  function animuj(ctx, sel, kf, delay, stagger, opts) {
    var o = { duration: (opts && opts.duration) || 520, delay: delay, easing: (opts && opts.easing) || KRIVKA, stagger: stagger || 0 };
    if (ctx && typeof ctx.animuj === 'function') return ctx.animuj(sel, kf, o);
    var kfs = Array.isArray(kf) ? kf : [Object.assign({}, kf, { offset: 0 })];   // „odkud“ → do stavu v CSS
    document.querySelectorAll(sel).forEach(function (el, i) {        // bez enginu (samostatný náhled)
      el.animate(kfs, { duration: o.duration, delay: delay + i * o.stagger, easing: o.easing, fill: 'backwards' });
    });
  }

  // Kruh kolem prázdného talíře: tah od 12 hodin po směru hodin (circle má rotate(-90)), konec = celý kruh z CSS.
  function kruh(ctx, delay) {
    var o = { delay: delay, duration: KRUH_MS, easing: KRIVKA_PRESUN };
    if (ctx && typeof ctx.kresli === 'function') { ctx.kresli('.s9 .s9-kruh-tah', o); return; }
    document.querySelectorAll('.s9 .s9-kruh-tah').forEach(function (el) {   // bez enginu (samostatný náhled)
      el.setAttribute('pathLength', '1');
      var a = el.animate([{ strokeDasharray: '1 2', strokeDashoffset: 1.002 }, { strokeDasharray: '1 2', strokeDashoffset: 0 }],
        { duration: o.duration, delay: o.delay, easing: o.easing, fill: 'backwards' });
      var uklid = function () { el.removeAttribute('pathLength'); };
      a.finished.then(uklid, uklid);
    });
  }

  // Klip platí podle data-kdyz na <video> stejně jako v enginu (klipPlati): výchozí s9film:'ano', záloha 'ne' = bez klipu.
  function film(ctx) {
    var S = sekce(), v = S && S.querySelector('video.klip[data-klip="s9-3d"]');
    if (!v) return false;
    var m = /^\s*([\w-]+)\s*=\s*(.+?)\s*$/.exec(v.getAttribute('data-kdyz') || '');
    if (!m) return true;
    return m[2].split('|').map(function (x) { return x.trim(); }).indexOf(String(nastaveni(ctx)[m[1]])) >= 0;
  }

  function vstup(krok, ctx) {
    obnov(ctx); sazba();
    var S = sekce(), druh = pohyb(ctx), sFilmem = film(ctx), osa = (sFilmem ? OSY_FILM : OSY)[druh];
    if (sFilmem && ctx && typeof ctx.video === 'function') ctx.video('s9-3d').hraj(0);   // jednou, konec = -konec.webp
    var prichod = (ctx && ctx.K && ctx.K.textPrichod) || PRICHOD;
    // DAN-s9: model podnosu se ukáže a usadí (1,025 → 1 kolem středu talíře), kruh se zavře, vznikne nápis Dojezeno.
    if (S.querySelector('.s9-model')) {
      animuj(ctx, '.s9 .s9-model', { opacity: 0 }, osa.model, 0, { duration: 500 });
      animuj(ctx, '.s9 .s9-model', { scale: '1.025' }, osa.model, 0, { duration: MODEL_MS });
      animuj(ctx, '.s9 .s9-model-stitek', { opacity: 0 }, osa.model + 300, 0, { duration: 500 });
      kruh(ctx, osa.kruh);
      animuj(ctx, '.s9 .s9-znacka', { opacity: 0, scale: '.94' }, osa.znacka, 0, { duration: ZNACKA_MS });
    }
    animuj(ctx, '.s9 .s9-r', prichod, osa.nadpis, 70);
    if (druh === 'rec') {
      // Zelený řádek přijde šedý a na svých slovech se rozsvítí: šedá kopie drží, zelený text se nad ní prolne.
      [['.s9-r1', osa.rozsvit_r1], ['.s9-r2', osa.rozsvit_r2]].forEach(function (p) {
        if (!S.querySelector(p[0] + ' .s9-r-sedy')) return;
        animuj(ctx, '.s9 ' + p[0] + ' .s9-r-text', [{ opacity: 0 }, { opacity: 1 }], p[1], 0, { duration: 600, easing: KRIVKA_PRESUN });
        animuj(ctx, '.s9 ' + p[0] + ' .s9-r-sedy', [{ opacity: 1 }, { opacity: 1, offset: 0.999 }, { opacity: 0 }], p[1], 0, { duration: 600, easing: 'linear' });
      });
    }
    animuj(ctx, '.s9 .s9-pilot', prichod, osa.pilot, 0);
    animuj(ctx, '.s9 .s9-tym-stitek, .s9 .s9-jmena, .s9 .s9-kontakt', prichod, osa.tym, 70);
  }

  function konec(krok, ctx) { obnov(ctx); sazba(); }

  (window.SNIMKY = window.SNIMKY || {}).s9 = {
    kroky: 1,
    media: [],
    pripravit: function (ctx) { obnov(ctx); sazba(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(sazba); },
    vstup: vstup,
    konec: konec,
    odchod: function () {},
    tvrzeni: tvrzeni,           // pro testy a panel Data
    OSY: OSY,                   // časy pro režim zkouška a podklady
    OSY_FILM: OSY_FILM          // časy s 3D klipem s9-3d (s9film:'ano')
  };
})();
