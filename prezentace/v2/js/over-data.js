// js/over-data.js (TSK-B): kontrola datových souborů data/mereni.js, data/ukazka.js a data/tym.js.
// Stejný kód běží v prohlížeči (panel Data v režimu Z, klávesa Z) i v Node (nastroje/over-data.mjs), takže na Macu
// bez Node řekne totéž co v noci kontrola. Klasický skript bez modulů, z file:// funguje.
//   window.OVER_DATA()        → { chyby, varovani, nully, odvozene, testovaci, kontrola }  (texty česky)
//   window.OVER_DATA(vstup)   vstup = { MERENI, UKAZKA, TYM, NASTAVENI, CHYBY_NACTENI, kontrola } (Node a testy)
// Rozsahy podle spec skládání kap. 10.5: procenta 0–100, gramy 0–2000, časy záznamu rostou a jsou do 40 s.
// Prezentace sama počítá jen n a průměrnou absolutní chybu obou metod (bible kap. 5.3).
(function (g) {
  'use strict';

  var SLOZKY = ['Maso', 'Brambory', 'Kapusta', 'Polévka'];
  var KLICE = ['snedeno_vaha_g', 'snedeno_dojezeno_g', 'snedeno_oko_g'];
  var MAX_ZAZNAM_S = 40;

  function jeCislo(v) { return typeof v === 'number' && isFinite(v); }
  function jeObjekt(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function popis(v) {
    if (typeof v === 'string') return '„' + v + '“';
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }
  function ctiKontrolu(vstup, N) {
    if (vstup.kontrola) return vstup.kontrola;
    try { var q = new URLSearchParams(g.location.search).get('kontrola'); if (q) return q; } catch (e) { /* Node */ }
    return (N && N.kontrola) || 'noc';
  }

  function OVER_DATA(vstup) {
    vstup = vstup || {};
    var M = 'MERENI' in vstup ? vstup.MERENI : g.MERENI;
    var U = 'UKAZKA' in vstup ? vstup.UKAZKA : g.UKAZKA;
    var T = 'TYM' in vstup ? vstup.TYM : g.TYM;
    var N = ('NASTAVENI' in vstup ? vstup.NASTAVENI : g.NASTAVENI) || {};
    var nacteni = vstup.CHYBY_NACTENI || g.CHYBY_NACTENI || [];
    var kontrola = ctiKontrolu(vstup, N);
    var chyby = [], varovani = [], nully = [];
    var vadneSoubory = {};

    // 1) soubory, které se nenačetly nebo mají chybu syntaxe (zachytí js/hlidac.js nebo over-data.mjs)
    for (var i = 0; i < nacteni.length; i++) {
      var z = nacteni[i] || {};
      if (!/^data\//.test(z.soubor || '')) continue;
      vadneSoubory[z.soubor] = true;
      if (z.druh === 'chybi') chyby.push(z.soubor + ': soubor chybí nebo nejde načíst');
      else chyby.push(z.soubor + ': chyba na řádku ' + (z.radek || '?') + ': ' + (z.zprava || 'neznámá chyba') +
        ' (častá příčina: chybějící čárka, čárka za posledním řádkem, desetinná čárka místo tečky, chybějící uvozovky)');
    }

    function cislo(cesta, v, od, do_, jednotka) {
      if (v === null || v === undefined) { nully.push(cesta); return null; }
      if (typeof v === 'string' && v.trim() !== '' && isFinite(+v.replace(',', '.'))) { chyby.push(cesta + ' = ' + popis(v) + ': číslo piš bez uvozovek a s desetinnou tečkou (' + v.replace(',', '.') + ')'); return null; }
      if (!jeCislo(v)) { chyby.push(cesta + ' = ' + popis(v) + ': čekám číslo nebo null'); return null; }
      if (v < od || v > do_) { chyby.push(cesta + ' = ' + v + ' je mimo rozsah ' + od + '–' + do_ + (jednotka ? ' ' + jednotka : '')); return null; }
      return v;
    }
    function text(cesta, v, povinne) {
      if (v === null || v === undefined) { if (povinne) nully.push(cesta); return null; }
      if (typeof v !== 'string') { chyby.push(cesta + ' = ' + popis(v) + ': čekám text v uvozovkách nebo null'); return null; }
      if (!v.trim()) { if (povinne) nully.push(cesta); return null; }
      return v;
    }
    function obdelnik(cesta, v) {
      if (v === null || v === undefined) return;
      if (!jeObjekt(v) || ![v.x, v.y, v.w, v.h].every(jeCislo)) { chyby.push(cesta + ' = ' + popis(v) + ': čekám {"x": 0.2, "y": 0.7, "w": 0.25, "h": 0.18} (podíl šířky a výšky fotky, 0–1)'); return; }
      if (v.x < 0 || v.y < 0 || v.w <= 0 || v.h <= 0 || v.x + v.w > 1.0001 || v.y + v.h > 1.0001) chyby.push(cesta + ': obdélník musí ležet uvnitř fotky (x, y, w, h jsou podíly 0–1)');
    }
    function testovaci(jmeno, o) {
      if (jeObjekt(o) && (o._testovaci || o.testovaci)) {
        (kontrola === 'final' ? chyby : varovani).push(jmeno + ': jsou načtená ZKUŠEBNÍ data (TESTOVACÍ). Do odevzdané verze nikdy.');
        return true;
      }
      return false;
    }

    // 2) MERENI (snímek 6)
    var odvozene = { n: null, chyba_dojezeno_g: null, chyba_oko_g: null, vitez: null };
    var jeTest = false;
    if (vadneSoubory['data/mereni.js']) { /* hlášeno výše */ }
    else if (!jeObjekt(M)) chyby.push('data/mereni.js: chybí window.MERENI = { … } (soubor nenačtený nebo přepsaný)');
    else {
      jeTest = testovaci('MERENI', M) || jeTest;
      text('MERENI.datum', M.datum, false);
      var ids = {}, uplne = [];
      if (!Array.isArray(M.podnosy)) chyby.push('MERENI.podnosy: čekám seznam [ … ], je ' + popis(M.podnosy));
      else {
        if (!M.podnosy.length) nully.push('MERENI.podnosy (zatím žádný podnos)');
        for (var p = 0; p < M.podnosy.length; p++) {
          var r = M.podnosy[p], c = 'MERENI.podnosy[' + p + ']';
          if (!jeObjekt(r)) { chyby.push(c + ': čekám { "id": "A", "snedeno_vaha_g": …, "snedeno_dojezeno_g": …, "snedeno_oko_g": … }'); continue; }
          var id = r.id;
          if (id === null || id === undefined || id === '') varovani.push(c + ': chybí "id" (označení podnosu, např. "A")');
          else if (ids[id]) chyby.push(c + ': "id" ' + popis(id) + ' se opakuje');
          else ids[id] = true;
          var hodnoty = [];
          for (var k = 0; k < KLICE.length; k++) hodnoty.push(cislo(c + '.' + KLICE[k], r[KLICE[k]], 0, 2000, 'g'));
          var plnych = hodnoty.filter(function (x) { return x !== null; }).length;
          if (plnych === 3) uplne.push({ id: id, vaha: hodnoty[0], doj: hodnoty[1], oko: hodnoty[2] });
          else if (plnych > 0) varovani.push(c + (id ? ' (' + id + ')' : '') + ': nemá všechny tři hodnoty, do n a průměrů se nepočítá');
        }
      }
      cislo('MERENI.bilkoviny_chyba_pct', M.bilkoviny_chyba_pct, 0, 100, '%');
      cislo('MERENI.cas_na_podnos_s', M.cas_na_podnos_s, 0, 600, 's');
      // fotka váhy (TS6)
      if ('foto' in M) {
        // bez fotky váhy (NASTAVENI.s6 = 'bez-fotky', REZIE G9.2) fotka není povinná: null pak není X
        var f = text('MERENI.foto', M.foto, N.s6 !== 'bez-fotky');
        if (f && !/^img\/[a-z0-9-]+\.(jpe?g|webp|png)$/.test(f)) chyby.push('MERENI.foto = ' + popis(f) + ': čekám cestu jako "img/s6-foto-vaha.jpg" (malá písmena, bez mezer a diakritiky)');
        if (M.foto_zastupna) (kontrola === 'final' ? chyby : varovani).push('MERENI.foto_zastupna = true: na s6 je zástupná fotka, ne fotka z měření');
        if (M.foto_podnos_id !== null && M.foto_podnos_id !== undefined && Array.isArray(M.podnosy) && !ids[M.foto_podnos_id]) varovani.push('MERENI.foto_podnos_id = ' + popis(M.foto_podnos_id) + ': takový podnos v "podnosy" není');
        obdelnik('MERENI.foto_stitek', M.foto_stitek);
        // soukromí (TS6, PLAN 6.6): foto_stitek je jen překryv na plátně, soubor fotky musí mít štítek zapečený blokem
        if (M.foto_stitek) varovani.push('MERENI.foto_stitek je vyplněné: štítek podnosu musí být zakrytý i přímo v souboru fotky (priprav-foto.mjs --blok …), web je veřejný');
        obdelnik('MERENI.foto_displej', M.foto_displej);
      }
      // poctivost měření (PLAN kap. 4): kdo odhadoval od oka, co věděl, nic nevyřazeno
      if ('odhad_oko_kdo' in M) text('MERENI.odhad_oko_kdo', M.odhad_oko_kdo, true);
      if ('odhad_oko_vedel' in M) text('MERENI.odhad_oko_vedel', M.odhad_oko_vedel, true);
      if ('vyrazeno' in M) {
        var vy = cislo('MERENI.vyrazeno', M.vyrazeno, 0, 1000, 'podnosů');
        if (vy > 0 && !(typeof M.vyrazeno_proc === 'string' && M.vyrazeno_proc.trim())) chyby.push('MERENI.vyrazeno = ' + vy + ': napiš do "vyrazeno_proc", proč podnosy chybí (PLAN: nic se nevyřazuje bez důvodu)');
        if (vy > 0) varovani.push('MERENI: ' + vy + ' změřených podnosů je vyřazeno (' + (M.vyrazeno_proc || '?') + '), v řeči to říct');
      }
      // odvozené hodnoty: n a průměrná absolutní chyba (zaokrouhlená na celé gramy)
      if (uplne.length) {
        var sd = 0, so = 0;
        for (var u = 0; u < uplne.length; u++) {
          var ed = uplne[u].doj - uplne[u].vaha, eo = uplne[u].oko - uplne[u].vaha;
          sd += Math.abs(ed); so += Math.abs(eo);
          if (Math.abs(ed) > 300 || Math.abs(eo) > 300) varovani.push('podnos ' + popis(uplne[u].id) + ': odchylka přes 300 g (Dojezeno ' + ed + ' g, od oka ' + eo + ' g), zkontroluj zápis');
        }
        odvozene.n = uplne.length;
        odvozene.chyba_dojezeno_g = Math.round(sd / uplne.length);
        odvozene.chyba_oko_g = Math.round(so / uplne.length);
        odvozene.vitez = odvozene.chyba_dojezeno_g < odvozene.chyba_oko_g ? 'dojezeno' : odvozene.chyba_dojezeno_g > odvozene.chyba_oko_g ? 'oko' : 'remiza';
        if (odvozene.vitez !== 'dojezeno') varovani.push('Dojezeno NENÍ přesnější než odhad od oka (' + odvozene.chyba_dojezeno_g + ' g proti ' + odvozene.chyba_oko_g + ' g): nadpis s9 „Přesnější než od oka.“ a řeč s6 neodpovídají datům');
        if (uplne.length < 5) varovani.push('n = ' + uplne.length + ': málo podnosů na srovnání, v řeči říct přesné n');
      }
    }

    // 3) UKAZKA (snímek 5)
    if (vadneSoubory['data/ukazka.js']) { /* hlášeno výše */ }
    else if (!jeObjekt(U)) chyby.push('data/ukazka.js: chybí window.UKAZKA = { … }');
    else {
      jeTest = testovaci('UKAZKA', U) || jeTest;
      var v = text('UKAZKA.video', U.video, true);
      // nepovinné datum natočení pro štítek ZÁZNAM OBRAZOVKY (TS5 05:06): null = 28. 11. 2026 z HTML
      if (U.datum !== null && U.datum !== undefined && !(typeof U.datum === 'string' && /^\d{1,2}\. \d{1,2}\. \d{4}$/.test(U.datum.replace(/ /g, ' ')))) chyby.push('UKAZKA.datum = ' + popis(U.datum) + ': čekám null nebo text jako "29. 11. 2026"');
      // zkušební záznam (objekt s "_testovaci": true) smí ležet v data/test/ (do repa nejde, TS5 03:58); ostrá data jen video/
      var testU = !!(U && U._testovaci === true);
      var cestaOk = function (c, pripona) { return new RegExp('^video/[a-z0-9-]+[.]' + pripona + '$').test(c) || (testU && new RegExp('^data/test/[a-z0-9-]+[.]' + pripona + '$').test(c)); };
      if (v && !cestaOk(v, 'mp4')) chyby.push('UKAZKA.video = ' + popis(v) + ': čekám "video/s5-ukazka.mp4" (H.264 MP4, malá písmena)');
      ['plakat', 'konec'].forEach(function (k) {
        if (U[k] === null || U[k] === undefined) return;
        if (typeof U[k] !== 'string' || !cestaOk(U[k], 'webp')) chyby.push('UKAZKA.' + k + ' = ' + popis(U[k]) + ': čekám null nebo cestu jako "video/s5-ukazka-' + k + '.webp"');
      });
      var casy = {};
      ['t_kod', 't_foto', 't_vysledek'].forEach(function (k) { casy[k] = k === 't_kod' && (U[k] === undefined || U[k] === null) ? null : cislo('UKAZKA.' + k, U[k], 0, MAX_ZAZNAM_S, 's záznamu'); }); // t_kod je nepovinný
      var cz = cislo('UKAZKA.cas_zpracovani_s', U.cas_zpracovani_s, 0, 60, 's');
      if (casy.t_foto !== null && casy.t_vysledek !== null) {
        if (casy.t_vysledek <= casy.t_foto) chyby.push('UKAZKA.t_vysledek (' + casy.t_vysledek + ' s) musí být později než t_foto (' + casy.t_foto + ' s)');
        else if (cz !== null && Math.abs((casy.t_vysledek - casy.t_foto) - cz) > 0.15) varovani.push('UKAZKA: t_vysledek − t_foto = ' + (casy.t_vysledek - casy.t_foto).toFixed(2) + ' s, ale cas_zpracovani_s = ' + cz + ' s: stopky na s5 se nespustí (smí se lišit nejvýš o 0,15 s)');
      }
      // doporučení režie pro sobotu (REZIE G9.2): výsledek do 15 s záznamu, zpracování přes 5 s → zvážit s5stopky 'konec'
      if (casy.t_vysledek !== null && casy.t_vysledek > 15) varovani.push('UKAZKA.t_vysledek = ' + casy.t_vysledek + ' s: výsledek má na záznamu přijít do 15 s (řeč s5 trvá asi 36 s), zvaž kratší začátek záznamu (pripravit-zaznam --od)');
      if (cz !== null && cz > 5) varovani.push('UKAZKA.cas_zpracovani_s = ' + cz + ' s: zpracování přes 5 s, zvaž v nastaveni.js "s5stopky": "konec" (číslo jen naskočí na konci)');
      if (jeCislo(U.upozorneni_t) && U.upozorneni_t > 32) varovani.push('UKAZKA.upozorneni_t = ' + U.upozorneni_t + ' s: záznam má mít nejvýš 32 s (REZIE G9.2)');
      if (U.nestrihano === false) varovani.push('UKAZKA.nestrihano = false: záznam je stříhaný, stopky na s5 se nespustí');
      else if (U.nestrihano !== undefined && U.nestrihano !== null && U.nestrihano !== true) chyby.push('UKAZKA.nestrihano = ' + popis(U.nestrihano) + ': čekám true, false nebo null');
      if (!Array.isArray(U.slozky)) chyby.push('UKAZKA.slozky: čekám seznam 4 složek (Maso, Brambory, Kapusta, Polévka)');
      else {
        if (U.slozky.length !== 4) chyby.push('UKAZKA.slozky: čekám 4 složky, je jich ' + U.slozky.length);
        for (var s = 0; s < U.slozky.length; s++) {
          var sl = U.slozky[s], cs = 'UKAZKA.slozky[' + s + ']';
          if (!jeObjekt(sl)) { chyby.push(cs + ': čekám { "nazev": …, "snedeno_pct": …, "t": … }'); continue; }
          if (SLOZKY[s] && sl.nazev !== SLOZKY[s]) varovani.push(cs + '.nazev = ' + popis(sl.nazev) + ', na snímku je řádek „' + SLOZKY[s] + '“');
          cislo(cs + '.snedeno_pct', sl.snedeno_pct, 0, 100, '%');
          var ts = cislo(cs + '.t', sl.t, 0, MAX_ZAZNAM_S, 's záznamu');
          if (ts !== null && casy.t_foto !== null && ts < casy.t_foto) varovani.push(cs + '.t = ' + ts + ' s je dřív než t_foto (' + casy.t_foto + ' s)');
        }
      }
      var d = U.den;
      if (!jeObjekt(d)) chyby.push('UKAZKA.den: čekám { "kcal": …, "cil_kcal": …, "bilkoviny_g": …, "t": … }');
      else {
        cislo('UKAZKA.den.kcal', d.kcal, 0, 5000, 'kcal');
        cislo('UKAZKA.den.cil_kcal', d.cil_kcal, 0, 5000, 'kcal');
        cislo('UKAZKA.den.bilkoviny_g', d.bilkoviny_g, 0, 300, 'g');
        if (d.t !== null && d.t !== undefined) cislo('UKAZKA.den.t', d.t, 0, MAX_ZAZNAM_S, 's záznamu');
      }
      var ut = U.upozorneni_t;
      if (ut !== null && ut !== undefined) cislo('UKAZKA.upozorneni_t', ut, 0, MAX_ZAZNAM_S, 's záznamu');
      // pořadí na záznamu: kód → fotka → výsledek → den → upozornění
      var poradi = [['t_kod', U.t_kod], ['t_foto', U.t_foto], ['t_vysledek', U.t_vysledek], ['den.t', d && d.t], ['upozorneni_t', ut]].filter(function (x) { return jeCislo(x[1]); });
      for (var o = 1; o < poradi.length; o++) if (poradi[o][1] < poradi[o - 1][1]) varovani.push('UKAZKA: ' + poradi[o][0] + ' (' + poradi[o][1] + ' s) je dřív než ' + poradi[o - 1][0] + ' (' + poradi[o - 1][1] + ' s), časy na záznamu mají růst');
    }

    // 4) TYM (snímek 8)
    if (vadneSoubory['data/tym.js']) { /* hlášeno výše */ }
    else if (!jeObjekt(T)) chyby.push('data/tym.js: chybí window.TYM = { … }');
    else {
      jeTest = testovaci('TYM', T) || jeTest;
      if (Array.isArray(T.jmena)) { if (!T.jmena.length) nully.push('TYM.jmena'); else T.jmena.forEach(function (j, x) { if (typeof j !== 'string') chyby.push('TYM.jmena[' + x + ']: čekám text'); }); }
      else text('TYM.jmena', T.jmena, true);
      if (T.kontakt !== '') text('TYM.kontakt', T.kontakt, true); // "" = záměrně bez kontaktu (TS8)
      if (typeof T.kontakt === 'string' && /\+?\d[\d\s]{8,}/.test(T.kontakt)) varovani.push('TYM.kontakt vypadá jako telefonní číslo: na plátno jen kontakt bez osobních telefonů (PLAN s8)');
    }

    // 4b) další datové soubory snímků, jen když jsou načtené (vlastní je TS1, TS2, TS8)
    var Z = 'ZAVER' in vstup ? vstup.ZAVER : g.ZAVER;
    if (Z !== undefined && !vadneSoubory['data/zaver.js']) {
      if (!jeObjekt(Z)) chyby.push('data/zaver.js: čekám window.ZAVER = { "potvrzeno": null, "nepotvrzeno": null, "malo": null }');
      else {
        Object.keys(Z).forEach(function (k) {
          var h = Z[k];
          if (h === null) return;
          if (!Array.isArray(h) || h.length !== 2 || !h.every(function (r) { return r === null || (typeof r === 'string' && r.trim()); })) chyby.push('ZAVER.' + k + ' = ' + popis(h) + ': čekám null nebo dva řádky ["…", "…"] (null v řádku = text týmu)');
        });
        if (odvozene.vitez && odvozene.vitez !== 'dojezeno' && !Z.nepotvrzeno) (kontrola === 'final' ? chyby : varovani).push('měření nepotvrdilo „Přesnější než od oka.“ a ZAVER.nepotvrzeno je null: nadpis s9 neodpovídá datům, jiné znění zapsat do data/zaver.js (rozhodne vlastník repa)');
      }
    }
    var C = 'CITAT_S2' in vstup ? vstup.CITAT_S2 : g.CITAT_S2;
    if (C !== undefined && C !== null && !vadneSoubory['data/citat-s2.js']) {
      if (!jeObjekt(C)) chyby.push('data/citat-s2.js: čekám window.CITAT_S2 = { "text": "", "kdo": "" }');
      else {
        if (typeof C.text !== 'string' || typeof C.kdo !== 'string') chyby.push('CITAT_S2: "text" a "kdo" mají být texty v uvozovkách ("" = citát se nezobrazí)');
        else if (C.text.trim()) {
          if (!C.kdo.trim()) chyby.push('CITAT_S2: citát nemá "kdo" (role, ne jméno)');
          if (C.text.length > 60) varovani.push('CITAT_S2.text má ' + C.text.length + ' znaků, snímek počítá nejvýš asi 60');
          if (/[„“"]/.test(C.text)) varovani.push('CITAT_S2.text: uvozovky „ “ doplní snímek sám, v textu je nepiš');
        }
      }
    }
    var P1 = 'S1_PULKA' in vstup ? vstup.S1_PULKA : g.S1_PULKA;
    if (P1 !== undefined && P1 !== null && !vadneSoubory['data/s1-pulka.js']) {
      if (!jeObjekt(P1) || !Array.isArray(P1.tahy) || !P1.tahy.length || !P1.tahy.every(function (t) { return Array.isArray(t) && t.length > 1 && t.every(function (b) { return Array.isArray(b) && b.length >= 3 && b.every(jeCislo); }); }))
        chyby.push('S1_PULKA: čekám { "tahy": [ [[x, y, t_ms], …], … ] } z nahrávače (nebo null)');
    }
    var F1 = 'S1_FOTO' in vstup ? vstup.S1_FOTO : g.S1_FOTO;
    if (F1 !== undefined && F1 !== null && !vadneSoubory['data/s1-pulka.js']) {
      if (!jeObjekt(F1) || typeof F1.src !== 'string' || !/^img\/[a-z0-9-]+\.(jpe?g|webp|png)$/.test(F1.src)) chyby.push('S1_FOTO.src: čekám cestu jako "img/s1-foto-po-jidle.jpg" (malá písmena, bez mezer)');
    }

    // 5) nastavení
    if (N.kontrola && N.kontrola !== 'noc' && N.kontrola !== 'final') chyby.push('NASTAVENI.kontrola = ' + popis(N.kontrola) + ': smí být jen "noc" nebo "final"');
    // s5 naživo (NASTAVENI.s5 = 'zive', karta skrytá): hodnoty záznamu se na plátně neukážou, jejich null není X.
    // Výjimka: UKAZKA.cas_zpracovani_s je v nadpisu „Za X s“, zůstává povinné (TS5 05:06, REZIE2 R2-B6)
    if (N.s5 === 'zive') { var pred = nully.length; nully = nully.filter(function (n) { return !/^UKAZKA\./.test(n) || n === 'UKAZKA.cas_zpracovani_s'; }); if (pred !== nully.length) varovani.push('NASTAVENI.s5 = "zive": data záznamu (UKAZKA) se kromě cas_zpracovani_s nekontrolují, karta na s5 je skrytá'); }
    if (kontrola === 'final') for (var x = 0; x < nully.length; x++) chyby.push(nully[x] + ': chybí hodnota (null = X), při kontrola: "final" se nesmí odevzdat');

    return { chyby: chyby, varovani: varovani, nully: nully, odvozene: odvozene, testovaci: jeTest, kontrola: kontrola };
  }

  g.OVER_DATA = OVER_DATA;
})(typeof window !== 'undefined' ? window : globalThis);
