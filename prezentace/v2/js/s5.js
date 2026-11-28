/* s5 · Ukázka „Za X s po složkách.“ · tým TS5
   Snímek je funkce času záznamu: hodnoty v kartě naskočí ve stejném snímku videa jako na displeji
   (ctx.video('s5-ukazka').naCase podle mediaTime z requestVideoFrameCallback) a stopky v nadpisu ukazují
   skutečný čas záznamu od fotky do výsledku. Nejsou to počítadla: běží jen, když data potvrdí nestříhaný úsek
   (t_vysledek − t_foto = cas_zpracovani_s ± 0,15 s), jinak číslo jen stojí.
   Bez záznamu nebo bez časů jede karta krátkou pevnou osou po přechodu. Nic ve smyčce.
   Konečný stav je v CSS (.s5.k1). Stisk během ukázky: engine dokončí animace (finish) a zavolá konec().
   Přechod ze s4 (režie G5.1): štítek a nadpis s5 přijdou až po průletu jmen pásem nadpisu (jen průhlednost, 400 ms),
   spolu s nimi i spodní řádek (štítek světa a řádek týmu), aby se nepotkal s odcházející patou s4.
   Omezený pohyb (systémové „Omezit pohyb“ při pohyb:'auto', nebo pohyb:'omezeny'): krok je hned konečný, karta je
   hotová. Záznam se proto NEPOUŠTÍ a displej ukáže jeho konečný snímek (-konec.webp) se stejným výsledkem jako karta.
   Nikdy hotová karta nad běžícím záznamem (kontrolor s5, bod 2).
   Varianty (data/nastaveni.js, nebo v adrese): s5 'zaznam'|'zive', s5ram 'ploche'|'zadny', s5stopky 'nadpis'|'konec',
   s5barvy 'jedna' (výchozí podle režie s5.2: hodnoty a pruhy inkoustem, barvu má jen upozornění) | 'reseni' (bible kap. 10),
   s5bezzaznamu 'karta' (výchozí, pokyn vedoucího 05:10: bez záznamu se telefon nekreslí a karta stojí uprostřed) | 'telefon',
   s5displej (jen při s5bezzaznamu 'telefon') 'tmavy' (vypnutý displej, sklo 80 % inkoustu) | 'svetly' (režie s5.5) | 'prazdny'. */
(function () {
  'use strict';

  var KLIP = 's5-ukazka';
  // MODEL (SESTRA-s5, 28. 11.): klidné 3D pozadí ukázky, klip s5-3d (96 f, 24 fps) se spustí s krokem 1 a doběhne jednou.
  // NASTAVENI.s5svet 'model' (výchozí, když klíč chybí) | 'ne' (záloha: dosavadní snímek bez renderu).
  var KLIP3D = 's5-3d';
  var START_MS = 900;                 // záznam se pustí po doběhnutí přechodu s4 → s5 (nejvýš 900 ms, bible kap. 13)
  var RAM = 12, R_VNEJSI = 60;        // plochý rám (px plátna, režie s5.3); vnitřní poloměr = 48
  var VNITREK_H = 804, STRED_X = 536; // telefon 394 × 828 na y 112–940 (displej 804 px), střed x = střed sloupců 1–6
  // Přechod s4 → s5 (režie G5.1): jména letí 750 ms (presun) s rozestupem 0/30/60/90 ms. Štítek a nadpis s5 přijdou,
  // až poslední jméno opustí pás nadpisu (y 152–400), koleje až jména minou x 1264. Změřeno skriptem
  // kontrola/ts5/let-jmen.mjs s kotvami KONEC v2 (03:56 i nahled-0405 v 05:02): pás opuštěn ve 460 ms, koleje minuty v 570 ms.
  // Jen průhlednost, celý přechod skončí v 890 ms od začátku přechodu (bible kap. 13: nejvýš 900).
  // Nadpis od 490 ms (rezerva 30 ms za průletem, kontrolor s5 bod 6), koleje přesně od 570 ms (jméno nikdy přes linku).
  var NADPIS_PO_LETU_MS = 490, NADPIS_MS = 400;
  // živě (karta skrytá): jména nikam neletí (bez data-vt, viz pripravit), takže nadpis nečeká na průlet. Přijde, až zmizí
  // text s4 (starý root 200 ms), aby se nepotkal s jeho nadpisem a kroky: 300 + 400 = 700 ms (vlna 3, 06:24)
  var NADPIS_ZIVE_MS = 300;
  var KOLEJE_PO_LETU_MS = 570, KOLEJE_MS = 310;
  // bez záznamu (karta uprostřed, koleje od x 840): jména minou koleje v 620 ms (let-jmen.mjs 05:14) → 620 + 260 = 880
  var KOLEJE_UPROSTRED_MS = 620, KOLEJE_UPROSTRED_D = 260;
  var VYCHOZI_POMER = 19.5 / 9;       // výška / šířka displeje, dokud nepřijdou metadata záznamu
  var STOPA_W = 344;                  // délka stopy pruhu (px)
  var TOL = 0.15;                     // tolerance shody stopek s časem zpracování (s)

  /* ---------- data a nastavení ---------- */
  function ukazka(ctx) {
    var d = (ctx && ctx.data && ctx.data.UKAZKA) || window.UKAZKA || {};
    return d && typeof d === 'object' ? d : {};
  }
  function nast(ctx) { return (ctx && ctx.nastaveni) || window.NASTAVENI || {}; }
  function varianty(ctx) {
    var n = nast(ctx);
    return {
      zive: n.s5 === 'zive',
      bezRamu: n.s5ram === 'zadny',
      stopky: n.s5stopky === 'konec' ? 'konec' : 'nadpis',
      reseni: n.s5barvy === 'reseni',
      displej: n.s5displej === 'svetly' || n.s5displej === 'prazdny' ? n.s5displej : 'tmavy',
      // bez záznamu: 'karta' (výchozí, pokyn vedoucího 05:10: bez telefonu, karta uprostřed) | 'telefon' (s5displej)
      bezZaznamu: n.s5bezzaznamu === 'telefon' ? 'telefon' : 'karta',
      model: n.s5svet !== 'ne'
    };
  }
  function cislo(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function des1(ctx, v) {
    if (cislo(v) === null) return null;
    if (ctx && ctx.format) return ctx.format(v, 'des1');
    return v.toLocaleString('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  // stopky: na desetiny dolů; mezery šířky číslice (U+2007) drží šířku konečného čísla, nadpis se nehýbe
  function stopkyText(ctx, s, cil) {
    var t = des1(ctx, Math.floor(Math.max(0, s) * 10 + 1e-6) / 10) || '0,0';
    var MEZERA_CISLICE = String.fromCharCode(0x2007);
    while (cil && t.length < cil.length) t = MEZERA_CISLICE + t;
    return t;
  }
  function rozbor(u) {
    var r = { t_kod: cislo(u.t_kod), t_foto: cislo(u.t_foto), t_vys: cislo(u.t_vysledek), cas: cislo(u.cas_zpracovani_s) };
    r.slozky = [0, 1, 2, 3].map(function (i) {
      var s = (Array.isArray(u.slozky) && u.slozky[i]) || {};
      return { p: cislo(s.snedeno_pct), t: cislo(s.t) };
    });
    r.den_t = cislo(u.den && u.den.t);
    r.upoz_t = cislo(u.upozorneni_t);
    r.video = typeof u.video === 'string' && u.video ? u.video : null;
    r.stopkyOk = !!(r.t_foto !== null && r.t_vys !== null && r.cas !== null && r.t_vys > r.t_foto &&
      Math.abs((r.t_vys - r.t_foto) - r.cas) <= TOL && u.nestrihano !== false);
    return r;
  }

  /* ---------- telefon: plochý rámeček (squircle) přesně na poměr záznamu ---------- */
  function rad(d) { return d * Math.PI / 180; }
  function f2(x) { return String(Math.round(x * 100) / 100); }
  function squircle(x, y, w, h, R, s) {
    var p = (1 + s) * R, arc = 90 * (1 - s), L = Math.sin(rad(arc / 2)) * R * Math.SQRT2;
    var al = (90 - arc) / 2, p34 = R * Math.tan(rad(al / 2)), be = 45 * s;
    var c = p34 * Math.cos(rad(be)), d = c * Math.tan(rad(be)), b = (p - L - c - d) / 3, a = 2 * b;
    var A = f2(a), AB = f2(a + b), ABC = f2(a + b + c), BC = f2(b + c), C = f2(c), D = f2(d), LL = f2(L), RR = f2(R);
    var m = function (v) { return v.charAt(0) === '-' ? v.slice(1) : '-' + v; };
    return 'M' + f2(x + w - p) + ' ' + f2(y) +
      'c' + A + ' 0 ' + AB + ' 0 ' + ABC + ' ' + D + 'a' + RR + ' ' + RR + ' 0 0 1 ' + LL + ' ' + LL + 'c' + D + ' ' + C + ' ' + D + ' ' + BC + ' ' + D + ' ' + ABC +
      'L' + f2(x + w) + ' ' + f2(y + h - p) +
      'c0 ' + A + ' 0 ' + AB + ' ' + m(D) + ' ' + ABC + 'a' + RR + ' ' + RR + ' 0 0 1 ' + m(LL) + ' ' + LL + 'c' + m(C) + ' ' + D + ' ' + m(BC) + ' ' + D + ' ' + m(ABC) + ' ' + D +
      'L' + f2(x + p) + ' ' + f2(y + h) +
      'c' + m(A) + ' 0 ' + m(AB) + ' 0 ' + m(ABC) + ' ' + m(D) + 'a' + RR + ' ' + RR + ' 0 0 1 ' + m(LL) + ' ' + m(LL) + 'c' + m(D) + ' ' + m(C) + ' ' + m(D) + ' ' + m(BC) + ' ' + m(D) + ' ' + m(ABC) +
      'L' + f2(x) + ' ' + f2(y + p) +
      'c0 ' + m(A) + ' 0 ' + m(AB) + ' ' + D + ' ' + m(ABC) + 'a' + RR + ' ' + RR + ' 0 0 1 ' + LL + ' ' + m(LL) + 'c' + C + ' ' + m(D) + ' ' + BC + ' ' + m(D) + ' ' + ABC + ' ' + m(D) + 'Z';
  }
  function nastavTelefon(root, pomer) {
    if (!(pomer >= 1.6 && pomer <= 2.6)) pomer = VYCHOZI_POMER;   // rozumný telefon na výšku, jinak výchozí
    var vw = Math.round(VNITREK_H / pomer);
    if (vw % 2) vw -= 1;              // sudá šířka: střed přesně na x 536 a ostré hrany rámu (19,5 : 9 → 370 + 2 × 12 = 394)
    var W = vw + 2 * RAM, H = VNITREK_H + 2 * RAM;
    root.style.setProperty('--s5-tel-w', W + 'px');
    root.style.setProperty('--s5-tel-x', Math.round(STRED_X - W / 2) + 'px');
    var svg = root.querySelector('.s5-ram');
    if (!svg) return;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', String(W));
    svg.setAttribute('height', String(H));
    var telo = svg.querySelector('.s5-ram-telo');
    if (telo) telo.setAttribute('d', squircle(0, 0, W, H, R_VNEJSI, 0.6) + squircle(RAM, RAM, W - 2 * RAM, H - 2 * RAM, R_VNEJSI - RAM, 0.6));
  }

  // 3D pozadí je vidět jen při kartě uprostřed (CSS: data-s5-model + s5-bez-telefonu + s5-bez-zaznamu, bez zrcadlení)
  function model3d(root) {
    return !!root && root.getAttribute('data-s5-model') === 'ano' && root.classList.contains('s5-bez-telefonu') &&
      root.classList.contains('s5-bez-zaznamu') && !root.classList.contains('s5-zive-bezi');
  }

  /* ---------- stav (jen pro tento snímek) ---------- */
  var stav = { cil: null, video: null };

  function oznacZaznam(root, je) {
    root.classList.toggle('s5-bez-zaznamu', !je);
    var d = root.querySelector('.s5-displej'), k = root;
    // DOPLNIT (jen v režimu Z): bez telefonu na celém snímku (odznak v rohu, nic nepřekryje), s telefonem na displeji;
    // živě se nic nedoplňuje
    var cil = root.classList.contains('s5-bez-telefonu') ? k : d;
    [d, k].forEach(function (el) { if (el && el !== cil) el.removeAttribute('data-doplnit'); });
    if (!cil) return;
    if (je || root.classList.contains('s5-zive')) cil.removeAttribute('data-doplnit');
    else cil.setAttribute('data-doplnit', 's5-ukazka.mp4');
  }

  // Varianta živě: karta je skrytá a záznam se nepouští, na plátně zbývá z dat jen čas v nadpisu („Za X s“).
  // Hodnoty karty a jejich čísla v poznámkách tedy nejsou povinné: data-nepovinne (pro kontroly X, PREZENTACE.chybejici).
  function oznacNepovinne(root, zive) {
    var sel = '.s5-karta, .poznamky [data-hodnota]:not([data-hodnota="UKAZKA.cas_zpracovani_s"])';
    Array.prototype.forEach.call(root.querySelectorAll(sel), function (el) {
      if (zive) el.setAttribute('data-nepovinne', 's5 zive'); else el.removeAttribute('data-nepovinne');
    });
  }

  function pripravit(ctx) {
    var root = ctx.sekce || document.querySelector('section.slajd.s5');
    if (!root) return;
    var u = ukazka(ctx), r = rozbor(u), V = varianty(ctx);
    root.classList.toggle('s5-zive', V.zive);
    root.classList.toggle('s5-bez-ramu', V.bezRamu);
    root.classList.toggle('s5-stopky-konec', V.stopky === 'konec');
    root.classList.toggle('s5-barvy-reseni', V.reseni);
    root.classList.toggle('s5-displej-svetly', V.displej === 'svetly');
    root.classList.toggle('s5-displej-prazdny', V.displej === 'prazdny');
    root.classList.toggle('s5-bez-telefonu', V.bezZaznamu === 'karta');
    root.setAttribute('data-s5-model', V.model ? 'ano' : 'ne');
    if (V.zive) zivePriprav(root, ctx);
    oznacNepovinne(root, V.zive);
    // Živě je karta skrytá, takže jména ze s4 nemají kam doletět: let do neviditelného řádku je smazal hned v prvním
    // snímku přechodu (vlna 3, změřeno screencastem). Bez data-vt nemají na s5 protějšek a na s4 odejdou na místě spolu
    // se snímkem (pravidlo :only-child v zaklad.css, TSK-A). V režimu záznamu se nic nemění.
    if (V.zive) Array.prototype.forEach.call(root.querySelectorAll('.s5-nazev[data-vt]'), function (el) { el.removeAttribute('data-vt'); });

    // datum natočení ve štítku světa: z dat (UKAZKA.datum, např. "29. 11. 2026"), jinak plánovaný den natáčení z HTML
    var datum = root.querySelector('.s5-svet-datum');
    if (datum && typeof u.datum === 'string' && /^\s*\d{1,2}\.\s*\d{1,2}\.\s*\d{4}\s*$/.test(u.datum))
      datum.textContent = u.datum.trim().replace(/\.\s*/g, '. ').replace(/ $/, '');

    // pruhy: okno má konečnou šířku (ostré kulaté konce), pohyb je jen posun pruhu v okně
    Array.prototype.forEach.call(root.querySelectorAll('.s5-radek'), function (radek, i) {
      var p = r.slozky[i] ? r.slozky[i].p : null, okno = radek.querySelector('.s5-okno');
      if (!okno) return;
      var w = p === null ? 0 : Math.max(0, Math.min(100, p)) / 100 * STOPA_W;
      okno.style.setProperty('--s5-okno-w', (p !== null && p > 0 ? Math.max(12, w) : 0).toFixed(1) + 'px');   // geometrie z dat (CSS proměnná)
    });

    // stopky: šířka buňky drží konečné číslo; bez platných časů běžící číslice vůbec nejsou
    stav.cil = des1(ctx, r.cas);
    var bezi = root.querySelector('.s5-stopky-bezi');
    var bezStopek = !(r.stopkyOk && V.stopky === 'nadpis' && !V.zive);
    root.classList.toggle('s5-bez-stopek', bezStopek);
    if (bezi) bezi.setAttribute('data-bezi', bezStopek ? '' : stopkyText(ctx, 0, stav.cil));

    // záznam: zdroj, plakát a konečný obrázek dosadí engine z dat (data-zdroj="UKAZKA.video", null = nic nenačítat)
    var v = root.querySelector('video.s5-video');
    stav.video = v;
    nastavTelefon(root, VYCHOZI_POMER);
    if (!v) { oznacZaznam(root, false); return; }
    var srovnej = function () {
      if (V.zive || !r.video) return;
      oznacZaznam(root, true);
      if (v.videoWidth && v.videoHeight) nastavTelefon(root, v.videoHeight / v.videoWidth);
    };
    oznacZaznam(root, !!(r.video && !V.zive && v.readyState >= 1));
    if (v.readyState >= 1) srovnej();
    v.addEventListener('loadedmetadata', srovnej);
    v.addEventListener('error', function () { oznacZaznam(root, false); });
    if (ctx.log) ctx.log('připraveno · záznam ' + (r.video || 'chybí') + ' · stopky ' + (bezStopek ? 'ne' : 'ano') + (V.zive ? ' · živě' : ''));
  }

  /* ---------- varianta živě (s5:'zive'): zrcadlení telefonu do rámečku ----------
     Klávesa L (kdykoli během prezentace, nejlépe už při přípravě) otevře výběr okna se zrcadlením telefonu
     (QuickTime nebo iPhone Mirroring na Macu) a obraz běží v rámečku. Druhé L zrcadlení vypne.
     Karta je při živé ukázce skrytá: hodnoty ze živého běhu nejsou v datech. Na Macu musí mít Chrome
     povolený záznam obrazovky (Nastavení systému → Soukromí → Záznam obrazovky); vyzkoušet v sobotu. */
  var zive = { stream: null, video: null, root: null };
  function ziveVypni() {
    if (zive.stream) zive.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) { /* nic */ } });
    zive.stream = null;
    if (zive.video) zive.video.srcObject = null;
    if (zive.root) zive.root.classList.remove('s5-zive-bezi');
  }
  function ziveZapni(log) {
    var root = zive.root;
    if (!root || !navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { log('zrcadlení: getDisplayMedia není k dispozici'); return; }
    navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false }).then(function (st) {
      zive.stream = st;
      if (!zive.video || !zive.video.isConnected) {
        zive.video = document.createElement('video');
        zive.video.className = 's5-zive-video';
        zive.video.muted = true; zive.video.playsInline = true;
        zive.video.setAttribute('aria-hidden', 'true');
        root.querySelector('.s5-displej').appendChild(zive.video);
      }
      zive.video.srcObject = st;
      var p = zive.video.play(); if (p && p.catch) p.catch(function () { /* nic */ });
      root.classList.add('s5-zive-bezi');
      var stopa = st.getVideoTracks()[0];
      if (stopa) stopa.addEventListener('ended', ziveVypni);
      log('zrcadlení běží');
    }).catch(function (e) { log('zrcadlení zrušeno: ' + (e && e.name)); });
  }
  function zivePriprav(root, ctx) {
    if (zive.root) return;
    zive.root = root;
    var log = function (t) { if (ctx && ctx.log) ctx.log(t); };
    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key !== 'l' && e.key !== 'L') return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (zive.stream) ziveVypni(); else ziveZapni(log);
    });
  }

  // ctx.cekej vrací pole; spust bere i vnořená pole
  function spust(ctx, a) {
    var l = [];
    (function plo(x) { if (!x) return; if (Array.isArray(x)) x.forEach(plo); else l.push(x); })(a);
    if (l.length) ctx.spust(l);
  }

  function vstup(krok, ctx) {
    if (krok !== 1) return;
    var root = ctx.sekce, u = ukazka(ctx), r = rozbor(u), V = varianty(ctx), K = ctx.K;
    if (!root) return;
    var s = function (x) { return '.s5 ' + x; };
    var TEXT = K.textPrichod;
    var DT = K.d.text;
    // 3D pozadí: klip hned s krokem (přes přechod ze s4 stojí plakát = první snímek), doběhne jednou a zůstane na konci.
    // V okamžitém režimu a při omezeném pohybu engine rovnou ukáže konečný snímek (video/s5-3d-konec.webp).
    if (model3d(root)) ctx.video(KLIP3D).hraj(0);

    // Přechod ze s4: jména složek letí přes pás nadpisu, štítek a nadpis tedy přijdou až po průletu (jen průhlednost).
    // Při jiném vstupu (R, náhled, skok) stojí nadpis od začátku.
    // Koleje pruhů a dělicí linka (struktura tabulky) přijdou, až pravý konec každého jména mine začátek kolejí (x 1264):
    // jméno nikdy neletí přes linku.
    if (document.documentElement.getAttribute('data-prechod') === 's4-s5') {
      // spodní řádek (štítek světa, řádek týmu) jde s nadpisem: v ≈ 240 ms by se jinak potkal s odcházející patou s4
      ctx.animuj([s('.s5-stitek'), s('.s5-nadpis'), s('.s5-svet'), s('.s5-pata')].join(', '), K.prolnuti || { opacity: 0 },
        { delay: V.zive ? NADPIS_ZIVE_MS : NADPIS_PO_LETU_MS, duration: NADPIS_MS, easing: 'cubic-bezier(.3, 0, .7, 1)' });
      var uprostred = root.classList.contains('s5-bez-telefonu') && root.classList.contains('s5-bez-zaznamu');
      ctx.animuj(s('.s5-stopa') + ', ' + s('.s5-delic'), K.prolnuti || { opacity: 0 },
        { delay: uprostred ? KOLEJE_UPROSTRED_MS : KOLEJE_PO_LETU_MS, duration: uprostred ? KOLEJE_UPROSTRED_D : KOLEJE_MS, easing: 'cubic-bezier(.3, 0, .7, 1)' });
    }

    // Živě: na plátně jen nadpis a rámeček, ukázka běží v ruce řečníka (karta je skrytá v CSS)
    if (V.zive) { ctx.log('živě: bez záznamu a bez karty'); return; }

    // Omezený pohyb: engine ukáže krok rovnou konečný (karta hotová v CSS, animace ani časovače neběží).
    // Záznam by přitom hrál od začátku a výsledek by svítil dřív, než ho aplikace na displeji spočítá.
    // Proto statický a shodný konečný stav: záznam stojí na konečném snímku (stejně jako po ←). Kontrolor s5, bod 2.
    if (!ctx.pohyb) {
      if (r.video) ctx.video(KLIP).konec();
      ctx.log('omezený pohyb: karta konečná, záznam stojí na konečném snímku');
      return;
    }

    // Vše, co přijde později, drží výchozí stav (pozastavené animace). Spustí je čas záznamu.
    var A = {
      titulek: ctx.cekej(s('.s5-titulek'), TEXT, { duration: DT, easing: K.prichod }),
      pruhy: [1, 2, 3, 4].map(function (i, k) {
        return ctx.cekej(s('.s5-r' + i + ' .s5-pruh'), { transform: 'translateX(-100%)' }, { duration: K.d.linka, easing: K.prichod, delay: k * 80 });
      }),
      hodnoty: [1, 2, 3, 4].map(function (i, k) {
        return ctx.cekej(s('.s5-r' + i + ' .s5-hodnota'), TEXT, { duration: DT, easing: K.prichod, delay: 120 + k * 80 });
      }),
      den: ctx.cekej(s('.s5-den'), TEXT, { duration: DT, easing: K.prichod }),
      ulinka: ctx.cekej(s('.s5-ulinka'), { transform: 'scaleY(0)' }, { duration: 300, easing: K.kresba }),
      u1: ctx.cekej(s('.s5-u1'), TEXT, { duration: DT, easing: K.prichod, delay: 200 }),
      u2: ctx.cekej(s('.s5-u2'), TEXT, { duration: DT, easing: K.prichod, delay: 200 + K.d.rozestup })
    };

    var video = r.video ? ctx.video(KLIP) : null;
    var vs = video && video.stav ? video.stav() : null;
    var videoOk = !!(video && video.el && (!vs || !vs.chyba));
    var synchro = videoOk && r.t_vys !== null;
    var bezi = root.querySelector('.s5-stopky-bezi');
    var stopkyBezi = synchro && r.stopkyOk && V.stopky === 'nadpis' && !!bezi;

    if (stopkyBezi) {
      // šedé číslice běží od fotky do výsledku (čas záznamu), pak se prolnou do konečného čísla v inkoustu
      A.bezi = ctx.cekej(s('.s5-stopky-bezi'), { opacity: 1 }, { duration: 200, easing: 'linear' });
      A.stoji = ctx.cekej(s('.s5-stopky-stoji'), { opacity: 0 }, { duration: 200, easing: 'linear' });
      bezi.setAttribute('data-bezi', stopkyText(ctx, 0, stav.cil));
      video.kazdySnimek(function (mt) {
        var t = mt < r.t_foto ? 0 : (mt >= r.t_vys ? r.cas : Math.min(mt - r.t_foto, r.cas));
        bezi.setAttribute('data-bezi', stopkyText(ctx, t, stav.cil));
      });
    } else if (synchro && V.stopky === 'konec') {
      // varianta: číslo v nadpisu jen naskočí ve chvíli výsledku
      A.stoji = ctx.cekej(s('.s5-stopky-stoji'), TEXT, { duration: DT, easing: K.prichod });
    }

    var vysledek = function () {
      spust(ctx, [A.bezi, A.stoji]);
      var vlastni = r.slozky.some(function (x) { return x.t !== null; });
      if (!vlastni || !synchro) { spust(ctx, [A.pruhy, A.hodnoty]); return; }
      r.slozky.forEach(function (x, i) {
        var t = x.t !== null ? x.t : r.t_vys;
        video.naCase(t, function () { spust(ctx, [A.pruhy[i], A.hodnoty[i]]); });
      });
    };
    var upozorneni = function () { spust(ctx, [A.ulinka, A.u1, A.u2]); };

    if (synchro) {
      video.hraj(START_MS);
      if (r.t_kod !== null) video.naCase(r.t_kod, function () { spust(ctx, A.titulek); });
      else ctx.pozdeji(START_MS, function () { spust(ctx, A.titulek); });
      video.naCase(r.t_vys, vysledek);
      video.naCase(r.den_t !== null ? r.den_t : r.t_vys + 1.5, function () { spust(ctx, A.den); });
      video.naCase(r.upoz_t !== null ? r.upoz_t : r.t_vys + 3, upozorneni);
      ctx.log('synchronizace se záznamem' + (stopkyBezi ? ' + stopky' : ''));
    } else {
      // bez záznamu nebo bez časů: krátká klidná osa po přechodu, stejné pořadí jako v ukázce
      if (videoOk) video.hraj(START_MS);
      ctx.pozdeji(START_MS, function () { spust(ctx, A.titulek); });
      ctx.pozdeji(START_MS + 450, vysledek);
      ctx.pozdeji(START_MS + 1500, function () { spust(ctx, A.den); });
      ctx.pozdeji(START_MS + 2200, upozorneni);
      ctx.log('bez synchronizace (' + (videoOk ? 'chybí časy' : 'chybí záznam') + ')');
    }
  }

  function konec(krok, ctx) {
    var root = ctx && ctx.sekce;
    if (!root) return;
    var bezi = root.querySelector('.s5-stopky-bezi');
    // krok 0 = začátek snímku (stopky na nule), krok 1 = konečný stav (stopky na čase zpracování)
    var t = krok >= 1 ? (cislo(ukazka(ctx).cas_zpracovani_s) || 0) : 0;
    if (bezi && bezi.getAttribute('data-bezi')) bezi.setAttribute('data-bezi', stopkyText(ctx, t, stav.cil));
  }

  function reset(ctx) {
    var root = ctx && ctx.sekce;
    if (!root) return;
    var bezi = root.querySelector('.s5-stopky-bezi');
    if (bezi && bezi.getAttribute('data-bezi')) bezi.setAttribute('data-bezi', stopkyText(ctx, 0, stav.cil));
  }

  function odchod() { /* video, časovače a animace zastaví engine */ }

  // Pro kontrolu TSK (kontrola:'final') a panel Data: co ještě chybí nebo nesedí.
  function chyby() {
    var u = window.UKAZKA || {}, r = rozbor(u), out = [];
    var n = (window.PREZENTACE && window.PREZENTACE.nastaveni) || window.NASTAVENI || {};
    if (u.testovaci === true || u._testovaci === true) out.push('UKAZKA je zkušební (testovaci)');
    if (n.s5 === 'zive') {
      // živá ukázka: karta je skrytá a záznam se nepouští, z dat je na plátně jen nadpis „Za X s“
      if (r.cas === null) out.push('UKAZKA.cas_zpracovani_s = null: při s5 "zive" je to jediné číslo na plátně (nadpis „Za X s“), vyplň čas zpracování z měření');
      return out;
    }
    if (!r.video) out.push('UKAZKA.video chybí (záznam obrazovky)');
    if (r.video && /testovaci/i.test(r.video)) out.push('záznam je zkušební: ' + r.video);
    ['t_foto', 't_vysledek', 'cas_zpracovani_s', 'upozorneni_t'].forEach(function (k) { if (cislo(u[k]) === null) out.push('UKAZKA.' + k + ' = null'); });
    r.slozky.forEach(function (x, i) { if (x.p === null) out.push('UKAZKA.slozky[' + i + '].snedeno_pct = null'); });
    if (!u.den || cislo(u.den.kcal) === null) out.push('UKAZKA.den.kcal = null');
    if (!u.den || cislo(u.den.bilkoviny_g) === null) out.push('UKAZKA.den.bilkoviny_g = null');
    if (r.t_foto !== null && r.t_vys !== null && r.cas !== null && Math.abs((r.t_vys - r.t_foto) - r.cas) > TOL)
      out.push('NESEDÍ S VIDEEM: t_vysledek − t_foto = ' + (r.t_vys - r.t_foto).toFixed(2) + ' s, cas_zpracovani_s = ' + r.cas + ' (stopky neběží)');
    var poradi = [r.t_kod, r.t_foto, r.t_vys, r.den_t, r.upoz_t].filter(function (x) { return x !== null; });
    for (var i = 1; i < poradi.length; i++) if (poradi[i] < poradi[i - 1]) { out.push('časy v UKAZKA nejdou za sebou'); break; }
    var v = stav.video;
    if (v && v.error) out.push('záznam nejde načíst: ' + (v.getAttribute('src') || ''));
    if (v && v.duration && v.duration > 32.5) out.push('záznam je delší než 32 s (' + v.duration.toFixed(1) + ' s, režie G9.2: ořízni začátek nebo konec)');
    return out;
  }

  (window.SNIMKY = window.SNIMKY || {}).s5 = {
    kroky: 1,
    media: [KLIP, KLIP3D],
    pripravit: pripravit,
    vstup: vstup,
    konec: konec,
    reset: reset,
    odchod: odchod,
    chyby: chyby
  };
})();
