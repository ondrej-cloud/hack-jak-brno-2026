/* Snímek 6 · „Proti váze.“ · tým TS6 (vlna 2)
   Konečné stavy jsou v css/s6.css (.s6 = konec kroku 1, .s6.k2 = konec kroku 2). Tady:
     pripravit: z data/mereni.js spočítá chyby po podnosech, postaví graf (SVG v px plátna), vloží fotku,
                zvolí rozvržení (s fotkou / bez fotky), nastaví barvy podle výsledku a tvary slov; nic se nehýbe,
     vstup:     příchody přes ctx.animuj (WAAPI, fill: backwards); stisk během animace = engine finish(),
     konec:     konečný stav platí v CSS, tady jen pojistky.
   Prezentace sama počítá jen průměrnou absolutní chybu a n (bible kap. 5.3). Vítěze ani barvy nenavrhuje
   člověk, řídí je data. Žádné počítadlo (opravy po kritice): čísla se vynoří z účaří celá (REZIE G6).
   Tečky jsou vidět vždy, i při n = 1.

   Rozvržení: s fotkou jen tehdy, když fotka opravdu je (MERENI.foto a soubor se načte). Bez fotky (do soboty,
   chybějící soubor, nebo NASTAVENI.s6 = 'bez-fotky') se snímek složí bez ní: nadpis vlevo, krok 1 = čára „váha“,
   krok 2 = čísla a graf. Počet stisků je v obou případech stejný (11). V režimu Z je místo fotky odznak DOPLNIT.
   Bez dat (n = 0, vlna 3, vedoucí 05:09): v prezentaci se prázdný graf nekreslí (jen v režimu Z); bez fotky
   je krok 1 = nadpis a dvě velká X jako záměrné místo pro čísla, krok 2 = řádek zdroje.

   Varianty (data/nastaveni.js nebo ?klíč=hodnota v adrese):
     s6graf   'sloupce' (výchozí, PLAN: podnos = sloupec, čára „váha“ vodorovně) | 'radky' (bible: podnos = řádek)
     s6fotka  'dlazdice' (výchozí: fotka do dlaždice) | 'tecka' (fotka se smrskne přímo do své tečky)
     s6spojka 'ne' (výchozí, REZIE s6.2) | 'ano' (stav vlny 1: šedý pás za sloupcem podnosu z fotky a tenká linka z dlaždice)
     s6oko    'cas' (výchozí: kroužky od oka 7,0 s po stisku) | 'stisk' (kroužky na vlastní stisk, 12 stisků)
     s6       's-fotkou' (výchozí; bez fotky se samo složí bez ní) | 'bez-fotky' (vždy bez fotky, tým tak rozhodl)
     s6barvy  'data' (výchozí: zelená jen když Dojezeno vyjde lépe, oranžová vždy u větší chyby) | 'role'
     s6cisla  'stejne' (výchozí: obě čísla stejně velká, opravy po kritice) | 'vitez' (menší chyba 240 px, větší 128 px)
     s6tabulka 'ne' (výchozí) | 'ano': v režimu zkouška (Z) tabulka podnosů pro kontrolu proti papíru ve dvou lidech
     s6svet   'model' (výchozí, SESTRA-s6 28. 11.: bez fotky 3D klip s6-3d vpravo, ruce kuchaře položí podnos na váhu,
              kuchyně se rozplyne a zůstane dioráma váha + podnos; spustí se s krokem 1, doběhne jednou)
              | 'ne' (dosavadní snímek bez renderu). S fotkou z měření se model nikdy neukáže (plocha patří skutečnosti).
   Časová osa (bible kap. 7.7) je v poli OSA, ladí se jen čísla t_ms. */
(function () {
  'use strict';

  var OKO_MS = 7000;            // „Odhad od oka…“ ≈ 6,9 s po stisku (34 slov řeči při 2,17 slova/s);
                                // po zkoušce s řečí jde přepsat i bez úpravy JS: NASTAVENI.s6oko_ms (nebo ?s6oko_ms=6500)

  // Časy výchozí varianty (dlaždice). Varianta „tecka“: morf 0–1100, osa 250, Dojezeno 750, tečka fotky 940,
  // ostatní tečky 1300, zdroj 1900, oko OKO_MS. Bez fotky: krok 1 osa 400; krok 2 Dojezeno 0, tečky 800, zdroj 1400.
  var OSA = [
    { krok: 1, t_ms: 0,      akce: 'klid' },           // štítek a nadpis nese přechod ze s5 (data-vt), fotka stojí
    { krok: 1, t_ms: 3000,   akce: 'displej' },        // obrys displeje váhy, jen je-li v datech (fotka 3 s beze změny)
    { krok: 2, t_ms: 0,      akce: 'morf' },           // fotka → dlaždice a hlava doleva, jeden pohyb 750 ms
    { krok: 2, t_ms: 560,    akce: 'popisek-foto' },   // štítek světa pod dlaždicí
    { krok: 2, t_ms: 750,    akce: 'nase' },           // „Dojezeno“, číslo se vynoří z účaří (700 ms), popis
    { krok: 2, t_ms: 1550,   akce: 'osa' },            // čára „váha“ 600 ms, mřížka, popisky osy
    { krok: 2, t_ms: 2150,   akce: 'tecky' },          // naše tečky dopadnou zleva doprava
    { krok: 2, t_ms: 2700,   akce: 'zdroj' },
    { krok: 2, t_ms: 3300,   akce: 'foto-linka' },     // jen s6spojka = 'ano': tenká linka z dlaždice k vlastní tečce
    { krok: 2, t_ms: OKO_MS, akce: 'oko' }             // spojky vystřelí, kroužky dosednou, „Od oka“ a číslo
  ];

  var VYCHOZI = { s6graf: 'sloupce', s6fotka: 'dlazdice', s6spojka: 'ne', s6oko: 'cas', s6: 's-fotkou', s6barvy: 'data', s6cisla: 'stejne', s6tabulka: 'ne', s6svet: 'model' };
  var KLICE = ['snedeno_vaha_g', 'snedeno_dojezeno_g', 'snedeno_oko_g'];
  var MINUS = '−', NNBSP = ' ';      // úzká nezlomitelná mezera (U+202F), i po novém složení (kontrolor s6, nález 8)
  var FOTO_DOPLNIT = 'img/s6-foto-vaha.jpg · MERENI.foto';

  var KRIVKA = {
    prichod: 'cubic-bezier(.16, 1, .3, 1)',
    presun: 'cubic-bezier(.65, 0, .35, 1)',
    kresba: 'cubic-bezier(.45, 0, .2, 1)',
    odchod: 'cubic-bezier(.7, 0, .84, 0)'
  };
  var TEXT = [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'translateY(0)' }];
  var STOPA = [{ opacity: 0 }, { opacity: 1 }];

  /* ---------- geometrie grafu (px plátna 1920 × 1080) ----------
     Svislý rozpočet (měřeno v inkoustu): popis pod číslem končí dotahy v y ≈ 623, popisek dlaždice v y ≈ 624,
     zdroj 32 px má verzálky od y ≈ 961 (ve 'navrh' 2 řádky, první od y ≈ 923). Popisky osy 48 px (REZIE s6.4). */
  var G_SLOUPCE = {
    xl: 552,                // levá hrana kreslicí plochy = 4. sloupec, lícuje s nadpisem a čísly; popisky osy visí doleva
    xr: 1538,               // vpravo místo na přímé popisky řad
    pmax: 140,              // největší rozestup sloupců (málo podnosů se rozestoupí, ne nalepí doprostřed)
    okraj: 28               // vnitřní okraj plochy
  };
  /* horní a dolní mřížka ±D: s dlaždicí smí graf výš (pod popisem čísla je jen plocha grafu), bez fotky stojí
     popisky osy přímo pod popisem čísla; ve 'navrh' má zdroj 2 řádky. Rozestup popisků = h / 2. */
  /* Po kontrole (kontrolor s6, nález 3): mřížka ±D na 680 / 880 (dřív 656 / 912), popisky osy ve 3 řádcích po 100 px.
     Pod titulkem dlaždice i pod popisem čísla ≥ 40 px, graf končí do y 900, k řádku zdroje ≥ 40 px.
     lb = dolní mez středu přímých popisků (dotah „j“ ≥ 40 px nad verzálkami zdroje: 959, ve 'navrh' 922). */
  function svisle(sFotkou, navrh) {
    var yt = sFotkou ? 680 : 684, yb = navrh ? 852 : 880;
    return { y0: (yt + yb) / 2, h: (yb - yt) / 2, lb: navrh ? 854 : 891 };
  }
  var G_RADKY = {
    xl: 552, xr: 1792, xc: 1172,
    yt: 736, yb: 912,       // středy prvního a posledního řádku
    yosa: 690,              // účaří popisků osy (horní hrana 32 px pod sestupnými dotahy popisů čísel)
    pmax: 30
  };

  var stav = null;          // výsledek pripravit(): data, geometrie, prvky
  var posledniCtx = null;   // pro nové složení po chybě načtení fotky
  var fotoChyba = false;    // soubor fotky se nenačetl: snímek se složí bez fotky

  /* ---------- pomocné ---------- */
  function sekce() { return document.querySelector('section.s6'); }
  function q(sel, koren) { return (koren || document).querySelector(sel); }
  function qa(sel, koren) { return Array.prototype.slice.call((koren || document).querySelectorAll(sel)); }
  var ctxK = null;
  function krivka(jmeno) {
    if (ctxK && typeof ctxK[jmeno] === 'string') return ctxK[jmeno];
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue('--krivka-' + jmeno).trim();
      if (v) return v;
    } catch (e) { /* bez tokenů platí výchozí */ }
    return KRIVKA[jmeno];
  }
  function nastaveni(ctx) {
    var n = (ctx && ctx.nastaveni) || window.NASTAVENI || {};
    var v = {};
    Object.keys(VYCHOZI).forEach(function (k) { v[k] = n[k] == null ? VYCHOZI[k] : String(n[k]); });
    v.pohyb = n.pohyb || 'plny';
    v.rezim = n.rezim || 'prezentace';
    v.texty = n.texty === 'navrh' ? 'navrh' : 'tym';
    return v;
  }
  function data(ctx) {
    var d = ctx && ctx.data;
    return (d && d.MERENI) || window.MERENI || null;
  }
  function je(x) { return typeof x === 'number' && isFinite(x); }
  function g(x) {               // celé gramy: −35, 0, 120 (minus U+2212)
    var r = Math.round(x);
    return (r < 0 ? MINUS : '') + String(Math.abs(r));
  }
  function tisice(a) {          // 3750 → 3 750 (U+202F), čtyřmístná čísla taky (česká sazba v tabulkách)
    return String(a).replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
  }
  function gZn(x) {             // se znaménkem: +100 g, −100 g
    var r = Math.round(x);
    return (r > 0 ? '+' : r < 0 ? MINUS : '') + tisice(Math.abs(r)) + NNBSP + 'g';
  }
  /* český tvar podle čísla: [1, 2–4, 0 a 5+, desetinné] */
  function tvar(x, tvary) {
    if (!je(x)) return tvary[2];
    if (Math.round(x) !== x) return tvary[3] || tvary[1];
    var a = Math.abs(x);
    if (a === 1) return tvary[0];
    if (a >= 2 && a <= 4) return tvary[1];
    return tvary[2];
  }
  function cesta(obj, path) {
    var c = String(path || '').split('.');
    var o = obj;
    for (var i = 0; i < c.length; i++) { if (o == null) return null; o = o[c[i]]; }
    return o;
  }

  /* ---------- výpočet z MERENI (stejný jako ODVOZENE v engine) ---------- */
  function spocitej(M) {
    var vse = (M && Array.isArray(M.podnosy)) ? M.podnosy : [];
    var P = [], vynechane = [], ids = {}, duplicity = [], zaporne = [];
    vse.forEach(function (p, i) {
      if (!p || typeof p !== 'object') { vynechane.push('#' + (i + 1)); return; }
      var id = p.id == null ? '#' + (i + 1) : String(p.id);
      if (ids[id]) duplicity.push(id);
      ids[id] = true;
      var ok = KLICE.every(function (k) { return je(p[k]); });
      if (!ok) { vynechane.push(id); return; }
      // stejné pravidlo jako engine (ODVOZENE) a js/over-data.js: počítá se jen podnos se všemi hodnotami 0–2000 g
      if (KLICE.some(function (k) { return p[k] < 0 || p[k] > 2000; })) { zaporne.push(id); vynechane.push(id); return; }
      P.push({ id: id, vaha: p.snedeno_vaha_g, e: p.snedeno_dojezeno_g - p.snedeno_vaha_g, eo: p.snedeno_oko_g - p.snedeno_vaha_g });
    });
    var n = P.length;
    function mae(k) {
      if (!n) return null;
      return Math.round(P.reduce(function (s, r) { return s + Math.abs(r[k]); }, 0) / n);
    }
    var nase = mae('e'), oko = mae('eo');
    P.sort(function (a, b) { return (a.eo - b.eo) || (a.e - b.e) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    var vysledek = !n ? 'nic' : (nase < oko ? 'nase' : (oko < nase ? 'oko' : 'remiza'));
    var maxAbs = 0;
    P.forEach(function (r) { maxAbs = Math.max(maxAbs, Math.abs(r.e), Math.abs(r.eo)); });
    var D = Math.max(50, Math.ceil(maxAbs / 50) * 50);
    // podezřelé hodnoty (překlep): |e| > 3 × medián |e| dané metody a zároveň > 100 g
    function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); var m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
    var medE = median(P.map(function (r) { return Math.abs(r.e); }));
    var medO = median(P.map(function (r) { return Math.abs(r.eo); }));
    var podezrele = P.filter(function (r) {
      return (Math.abs(r.e) > 3 * medE && Math.abs(r.e) > 100) || (Math.abs(r.eo) > 3 * medO && Math.abs(r.eo) > 100);
    }).map(function (r) { return r.id; });
    return { n: n, nase: nase, oko: oko, vysledek: vysledek, radky: P, D: D,
             vynechane: vynechane, duplicity: duplicity, zaporne: zaporne, podezrele: podezrele, celkem: vse.length };
  }

  /* ---------- SVG ---------- */
  function el(ns, jmeno, attrs, rodic, text) {
    var e = document.createElementNS(ns, jmeno);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    if (rodic) rodic.appendChild(e);
    return e;
  }
  function rnd(x) { return Math.round(x * 100) / 100; }

  /* velikost značek podle rozestupu: plná 18 px (bible), při hustém grafu menší, nikdy pod 8 px */
  function znacky(p) {
    var d = p >= 21 ? 18 : Math.max(8, Math.floor(p - 3));
    var tah = d >= 18 ? 4 : Math.max(2.5, Math.round(d * 4 / 18 * 2) / 2);
    return { d: d, r: d / 2, tah: tah };
  }
  /* spojka tečka–kroužek (R2-s6.1): 3 px jako ostatní tahy vazby na data (REZIE G7), ve 25 % z 15 m nezmizí;
     u hustých sad se značkou pod 14 px zůstávají 2 px. Návrat k V2 (2 px všude): vrátit 3 → 2. */
  function tahSpojky(zn) { return zn.d >= 14 ? 3 : 2; }
  // svislý střed verzálek a číslic (Inter: výška verzálek 0,727 em) → účaří
  function stred(y, velikost) { return rnd(y + velikost * 0.3637); }

  function postavGraf(svg, V, var_, navrh, sFotkou) {
    var ns = svg.namespaceURI;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    // bez fotky stojí v kroku 1 jen čára „váha“ se svým jménem (s6-g-osa-krok); měřítko ±D a směry přijdou
    // v kroku 2 s daty, ať v kroku 1 není prázdná osa s hodnotami bez teček (kontrolor s6, nález 7)
    var gMr = el(ns, 'g', { 'class': 's6-g-mrizka s6-g-krok2' }, svg);
    var gNula = el(ns, 'g', { 'class': 's6-g-osa-krok s6-g-krok2 s6-g-nula-obal' }, svg);
    var gOsa = el(ns, 'g', { 'class': 's6-g-osa s6-g-krok2' }, svg);
    var gVaha = el(ns, 'g', { 'class': 's6-g-osa s6-g-osa-vaha s6-g-osa-krok s6-g-krok2' }, svg);
    var gFoto = el(ns, 'g', { 'class': 's6-g-foto s6-g-krok2' }, svg);
    var gSp = el(ns, 'g', { 'class': 's6-g-spojky' }, svg);
    var gTe = el(ns, 'g', { 'class': 's6-g-tecky' }, svg);
    var gKr = el(ns, 'g', { 'class': 's6-g-kruhy' }, svg);
    var gPr = el(ns, 'g', { 'class': 's6-g-primo-obal' }, svg);
    var n = V.n, D = V.D, out = { body: [] };

    if (var_ === 'radky') {
      // plocha lícuje s nadpisem a čísly (x = 552 až 1792); popisky osy nahoře
      var R = G_RADKY;
      var sx = (R.xr - R.xl - 2 * 40) / 2 / D;          // px na gram (souměrně kolem nuly)
      var X = function (e) { return R.xc + e * sx; };
      var pR = n > 1 ? Math.min(R.pmax, (R.yb - R.yt) / (n - 1)) : 0;
      var y1 = n > 1 ? (R.yt + R.yb) / 2 - pR * (n - 1) / 2 : (R.yt + R.yb) / 2;
      var zn = znacky(n > 1 ? pR : 99);
      [-D, D].forEach(function (v) {
        if (n) el(ns, 'line', { x1: rnd(X(v)), x2: rnd(X(v)), y1: R.yt - 16, y2: R.yb + 14 }, gMr);
      });
      el(ns, 'rect', { 'class': 's6-g-nula s6-g-nula-svisla', x: R.xc - 1.5, y: R.yt - 16, width: 3, height: R.yb - R.yt + 30, rx: 1.5 }, gNula);
      // krajní hodnoty u okrajů plochy, směry u čáry „váha“ (popisky 48 px)
      if (n) el(ns, 'text', { x: R.xl, y: R.yosa, 'text-anchor': 'start' }, gOsa, gZn(-D));
      if (n) el(ns, 'text', { x: R.xr, y: R.yosa, 'text-anchor': 'end' }, gOsa, gZn(D));
      el(ns, 'text', { 'class': 's6-g-vaha', x: R.xc, y: R.yosa, 'text-anchor': 'middle' }, gVaha, 'váha');
      el(ns, 'text', { 'class': 's6-g-smer', x: R.xc - 100, y: R.yosa, 'text-anchor': 'end' }, gOsa, 'podhodnotí');
      el(ns, 'text', { 'class': 's6-g-smer', x: R.xc + 100, y: R.yosa, 'text-anchor': 'start' }, gOsa, 'nadhodnotí');
      V.radky.forEach(function (r, i) {
        var y = y1 + i * pR, xe = X(r.e), xo = X(r.eo);
        var dx = Math.abs(xo - xe);
        if (dx > zn.d) {
          var doprava = xo > xe, hs = tahSpojky(zn);
          el(ns, 'rect', { 'class': 's6-g-spojka ' + (doprava ? 's6-od-leva' : 's6-od-prava'), 'data-i': i,
            x: rnd(Math.min(xe, xo) + zn.r), y: rnd(y - hs / 2), width: rnd(dx - 2 * zn.r), height: hs }, gSp);
        }
        el(ns, 'circle', { 'class': 's6-g-tecka', 'data-i': i, cx: rnd(xe), cy: rnd(y), r: zn.r }, gTe);
        el(ns, 'circle', { 'class': 's6-g-kruh', 'data-i': i, cx: rnd(xo), cy: rnd(y), r: zn.r - zn.tah / 2, 'stroke-width': zn.tah }, gKr);
        out.body.push({ id: r.id, i: i, x: xe, y: y, xo: xo, yo: y });
      });
      out.orientace = 'radky';
      out.zn = zn;
      return out;
    }

    // ---- sloupce (výchozí) ----
    var S = Object.assign({}, G_SLOUPCE, svisle(sFotkou, navrh));
    if (!n) S.xr = 1792;                                 // bez dat nejsou přímé popisky: čára „váha“ až k pravému okraji
    var sy = S.h / D;                                    // px na gram
    var Y = function (e) { return S.y0 - e * sy; };
    var sirka = S.xr - S.xl - 2 * S.okraj;
    // do 6 podnosů se sloupce rozestoupí přes celou plochu, ať přímé popisky stojí u dat (kontrolor s6, nález 6)
    var p = n > 1 ? (n <= 6 ? sirka / (n - 1) : Math.min(S.pmax, sirka / (n - 1))) : 0;
    var x1 = n > 1 ? (S.xl + S.xr) / 2 - p * (n - 1) / 2 : (S.xl + S.xr) / 2;
    var z = znacky(n > 1 ? p : 99);
    // mřížka jen tam, kde je popisek hodnoty (±D); méně čar, klidnější graf. Bez dat žádné měřítko.
    if (n) [D, -D].forEach(function (v) {
      el(ns, 'line', { 'class': 's6-g-kraj', x1: S.xl, x2: S.xr, y1: rnd(Y(v)), y2: rnd(Y(v)) }, gMr);
    });
    el(ns, 'rect', { 'class': 's6-g-nula', x: S.xl, y: S.y0 - 1.5, width: S.xr - S.xl, height: 3, rx: 1.5 }, gNula);
    // popisky osy vlevo, zarovnané vpravo na xl − 24, 48 px.
    //   Je-li místo (rozestup ≥ 58 px): „+D g“ · „nadhodnotí ↑“ · „váha“ · „podhodnotí ↓“ · „−D g“ (míra u své čáry,
    //   směr v polovině). Jinak (zdroj na 2 řádky): 3 řádky „nadhodnotí  +D g“ · „váha“ · „podhodnotí  −D g“.
    var xp = S.xl - 24, sipkaX = xp - 10;
    var pet = S.h / 2 >= 58 || (n && gZn(D).length > 6);
    if (pet) {
      if (n) el(ns, 'text', { x: xp, y: stred(Y(D), 48), 'text-anchor': 'end' }, gOsa, gZn(D));
      el(ns, 'text', { 'class': 's6-g-smer', x: xp - 34, y: stred(Y(D / 2), 48), 'text-anchor': 'end' }, gOsa, 'nadhodnotí');
      el(ns, 'text', { 'class': 's6-g-smer', x: xp - 34, y: stred(Y(-D / 2), 48), 'text-anchor': 'end' }, gOsa, 'podhodnotí');
      if (n) el(ns, 'text', { x: xp, y: stred(Y(-D), 48), 'text-anchor': 'end' }, gOsa, gZn(-D));
      var ya = Y(D / 2), yb = Y(-D / 2);
      el(ns, 'path', { 'class': 's6-g-sipka', d: 'M' + sipkaX + ' ' + rnd(ya + 15) + 'v-30m-9 9l9-9 9 9' }, gOsa);
      el(ns, 'path', { 'class': 's6-g-sipka', d: 'M' + sipkaX + ' ' + rnd(yb - 15) + 'v30m-9-9l9 9 9-9' }, gOsa);
    } else {
      [[D, 'nadhodnotí'], [-D, 'podhodnotí']].forEach(function (a) {
        var t = el(ns, 'text', { x: xp, y: stred(Y(a[0]), 48), 'text-anchor': 'end' }, gOsa);
        el(ns, 'tspan', { 'class': 's6-g-smer' }, t, a[1]);
        if (n) el(ns, 'tspan', { dx: 12, 'class': 's6-g-hodnota' }, t, gZn(a[0]));
      });
    }
    el(ns, 'text', { 'class': 's6-g-vaha', x: xp, y: stred(S.y0, 48), 'text-anchor': 'end' }, gVaha, 'váha');

    V.radky.forEach(function (r, i) {
      var x = x1 + i * p, ye = Y(r.e), yo = Y(r.eo);
      var dy = Math.abs(yo - ye);
      if (dy > z.d) {
        var nahoru = yo < ye, ws = tahSpojky(z);
        el(ns, 'rect', { 'class': 's6-g-spojka ' + (nahoru ? 's6-od-dola' : 's6-od-hora'), 'data-i': i,
          x: rnd(x - ws / 2), y: rnd(Math.min(ye, yo) + z.r), width: ws, height: rnd(dy - 2 * z.r) }, gSp);
      }
      el(ns, 'circle', { 'class': 's6-g-tecka', 'data-i': i, cx: rnd(x), cy: rnd(ye), r: z.r }, gTe);
      el(ns, 'circle', { 'class': 's6-g-kruh', 'data-i': i, cx: rnd(x), cy: rnd(yo), r: z.r - z.tah / 2, 'stroke-width': z.tah }, gKr);
      out.body.push({ id: r.id, i: i, x: x, y: ye, xo: x, yo: yo });
    });

    // přímé popisky řad vpravo za posledním sloupcem (bez legendy). Po kontrole (kontrolor s6, nálezy 1 a 2):
    //   střed popisku ≥ 32 px od čáry „váha“ (jinak se čte jako její druhé jméno), nahoře ≥ 12 px pod horní mřížkou
    //   (tím ≥ 48 px pod popisem čísla), dole nad zdrojem (S.lb). Popisek stojí na straně své značky; značka u čáry
    //   (< 32 px) jde na opačnou stranu než druhý popisek. Dva popisky na jedné straně jen s rozestupem ≥ 56 px,
    //   jinak se ten blíž čáře přesune na druhou stranu (vybere se rozložení s nejmenším odsunem od značek).
    if (n) {
      var last = out.body[n - 1];
      var xt = Math.max(S.xr + 18, last.x + z.r + 22);       // za koncem čáry „váha“
      var pul = 48 * 0.727 / 2;                               // polovina výšky verzálek 48 px
      var OD = 32, ROZ = 56;
      var pasy = { up: [S.y0 - S.h + 12 + pul, S.y0 - OD], dn: [S.y0 + OD, S.lb] };
      var cN = last.y, cO = last.yo;
      var strana = function (c) { return c <= S.y0 - OD ? 'up' : c >= S.y0 + OD ? 'dn' : null; };
      var omez = function (c, p) { return Math.max(p[0], Math.min(p[1], c)); };
      var nej = null;
      [['dn', 'up'], ['up', 'dn'], ['up', 'up'], ['dn', 'dn']].forEach(function (v) {
        var sN = v[0], sO = v[1], yN, yO;
        if (sN !== sO) { yN = omez(cN, pasy[sN]); yO = omez(cO, pasy[sO]); }
        else {
          var P = pasy[sN];
          if (P[1] - P[0] < ROZ) return;                        // dva popisky se na tuhle stranu nevejdou
          var hornN = cN < cO || (cN === cO && sN === 'up');
          var ch = hornN ? cN : cO, cd = hornN ? cO : cN;
          var yh = omez(ch, [P[0], P[1] - ROZ]), yd = omez(Math.max(cd, yh + ROZ), [P[0] + ROZ, P[1]]);
          if (yd - yh < ROZ) yh = yd - ROZ;
          yN = hornN ? yh : yd; yO = hornN ? yd : yh;
        }
        var cena = Math.abs(yN - cN) + Math.abs(yO - cO) +
          (strana(cN) && strana(cN) !== sN ? 200 : 0) + (strana(cO) && strana(cO) !== sO ? 200 : 0);
        if (!nej || cena < nej.cena - 0.5) nej = { cena: cena, yN: yN, yO: yO };
      });
      el(ns, 'text', { 'class': 's6-g-primo s6-g-primo-nase s6-g-krok2', x: rnd(xt), y: stred(nej.yN, 48) }, gPr, 'Dojezeno');
      el(ns, 'text', { 'class': 's6-g-primo s6-g-primo-oko', x: rnd(xt), y: stred(nej.yO, 48) }, gPr, 'Od oka');
      out.primo = { yN: nej.yN, yO: nej.yO };
    }
    out.orientace = 'sloupce';
    out.zn = z;
    out.p = p;
    out.S = S;
    out.gFoto = gFoto;
    return out;
  }

  /* podnos z fotky (jen když je fotka a v datech foto_podnos_id): vrací bod podnosu {id, i, x, y}.
     s6spojka = 'ano': pruh za jeho sloupcem a (u dlaždice) tenká linka z dlaždice k jeho tečce. */
  function postavFotoBod(svg, V, graf, M, sPruhem, sLinkou) {
    if (!M || !M.foto || M.foto_podnos_id == null || !graf.body.length || graf.orientace !== 'sloupce') return false;
    var id = String(M.foto_podnos_id), b = null;
    graf.body.forEach(function (x) { if (x.id === id) b = x; });
    if (!b) return false;
    var ns = svg.namespaceURI, S = graf.S, gF = graf.gFoto;
    var sirka = Math.max(18, Math.min(40, (graf.p || 40) - 4));
    if (sPruhem) el(ns, 'rect', { 'class': 's6-g-foto-pruh', x: rnd(b.x - sirka / 2), y: S.y0 - S.h - 18, width: rnd(sirka), height: 2 * S.h + 36, rx: 4 }, gF);
    if (sLinkou) el(ns, 'path', { 'class': 's6-g-foto-cara', d: fotoLinkaD(b.x, sirkaDlazdice()), pathLength: 1 }, gF);
    return b;
  }
  /* s6fotka = 'tecka': cíl zmenšení fotky = její tečka (výška fotky 20 px, střed v tečce) */
  function teckaTr(b) {
    var p = presah(), W = 972 + p.x, H = 1080 + 2 * p.y, m = 20 / H;
    return 'translate(' + rnd(b.x - W * m / 2 + p.x) + 'px, ' + rnd(b.y - H * m / 2 + p.y) + 'px) scale(' + (Math.round(m * 1e6) / 1e6) + ')';
  }
  /* linka vychází z dolní hrany dlaždice 28 px od jejího pravého okraje (šířka dlaždice závisí na přesahu na spad),
     vodorovný úsek leží v mezeře mezi popisy čísel a grafem, pak klesne do pruhu podnosu */
  function fotoLinkaD(bx, sirka) {
    var S = (stav && stav.graf && stav.graf.S) || G_SLOUPCE;
    var xs = rnd(128 + sirka - 28), ys = 512, yh = S.y0 - S.h - 30, yk = S.y0 - S.h - 18;
    var r = 10, sm = bx > xs ? 1 : -1;
    if (Math.abs(bx - xs) < 2 * r) return 'M' + xs + ' ' + ys + 'V' + yk;
    return 'M' + xs + ' ' + ys + 'V' + (yh - r) + 'q0 ' + r + ' ' + (sm * r) + ' ' + r + 'H' + rnd(bx - sm * r) + 'q' + (sm * r) + ' 0 ' + (sm * r) + ' ' + r + 'V' + yk;
  }
  function presah() {
    try {
      var pl = document.getElementById('platno') || document.documentElement, cs = getComputedStyle(pl);
      return { x: parseFloat(cs.getPropertyValue('--presah-x')) || 0, y: parseFloat(cs.getPropertyValue('--presah-y')) || 0 };
    } catch (e) { return { x: 0, y: 0 }; }
  }
  function sirkaDlazdice() { var p = presah(); return 400 / (1080 + 2 * p.y) * (972 + p.x); }

  /* ---------- fotka ---------- */
  function pripravFoto(s, M, nast) {
    var obr = q('.s6-foto-obr', s);
    var chceFoto = nast.s6 !== 'bez-fotky';
    var foto = chceFoto && !fotoChyba && M && typeof M.foto === 'string' && M.foto ? M.foto : null;
    var img = q('.s6-foto-img', s);
    if (foto) {
      if (!img) {
        img = document.createElement('img');
        img.className = 's6-foto-img';
        img.alt = 'Podnos na kuchyňské váze, měření s kuchyní FNUSA';
        img.draggable = false;
        // překlep v cestě nebo chybějící soubor: místo rozbitého obrázku se snímek složí bez fotky (v Z odznak DOPLNIT)
        img.addEventListener('error', function () {
          if (fotoChyba) return;
          fotoChyba = true;
          if (img.parentNode) img.parentNode.removeChild(img);
          if (posledniCtx) SNIMEK.pripravit(posledniCtx);
        });
        obr.insertBefore(img, obr.firstChild);
      }
      if (img.getAttribute('src') !== foto) img.setAttribute('src', foto);
      s.setAttribute('data-s6-foto', M.foto_zastupna ? 'zastupna' : 'ano');
      var f = q('.s6-foto', s);
      if (M.foto_zastupna) f.setAttribute('data-zastupna', ''); else f.removeAttribute('data-zastupna');
    } else {
      if (img) img.parentNode.removeChild(img);
      s.setAttribute('data-s6-foto', 'ne');
      q('.s6-foto', s).removeAttribute('data-zastupna');
    }
    // místo pro sobotní fotku: DOPLNIT jen když fotka chybí a tým nerozhodl „bez fotky“ (pak to není chybějící údaj)
    var mist = q('.s6-doplnit-foto', s);
    if (mist) {
      if (!chceFoto || foto) mist.removeAttribute('data-doplnit');
      else mist.setAttribute('data-doplnit', fotoChyba ? 'img/s6-foto-vaha.jpg · soubor chybí' : FOTO_DOPLNIT);
    }
    // blok přes štítek podnosu a obrys displeje (zlomky 0–1 rozměrů upravené fotky)
    var obd = function (o) { return o && je(o.x) && je(o.y) && je(o.w) && je(o.h); };
    var blok = q('.s6-stitek-blok', s), disp = q('.s6-displej', s);
    if (foto && obd(M.foto_stitek)) {
      blok.style.left = (M.foto_stitek.x * 100) + '%'; blok.style.top = (M.foto_stitek.y * 100) + '%';
      blok.style.width = (M.foto_stitek.w * 100) + '%'; blok.style.height = (M.foto_stitek.h * 100) + '%';
      s.setAttribute('data-s6-stitek', 'ano');
    } else s.setAttribute('data-s6-stitek', 'ne');
    if (foto && obd(M.foto_displej)) {
      disp.style.left = (M.foto_displej.x * 100) + '%'; disp.style.top = (M.foto_displej.y * 100) + '%';
      disp.style.width = (M.foto_displej.w * 100) + '%'; disp.style.height = (M.foto_displej.h * 100) + '%';
      s.setAttribute('data-s6-displej', 'ano');
    } else s.setAttribute('data-s6-displej', 'ne');
    s.setAttribute('data-s6-cip', foto ? cipPoloha(M) : 'dole');
    return !!foto;
  }
  /* čip štítku světa v kroku 1 leží dole na fotce (y 955–993 = 0,88–0,92 výšky fotky při 16 : 9, při 16 : 10 už od 0,85).
     Nesmí zakrýt displej váhy (jediný důkaz na fotce) ani blok přes štítek (kontrolor s6, nález 5): když obdélník
     displeje nebo štítku sahá pod 0,84 výšky fotky, čip se přesune nahoru vlevo (y 112, k horní hraně štítku snímku).
     Když je obdélník dole i nahoře, zůstane dole a Z hlásí srážku. */
  function cipPoloha(M) {
    var obd = function (o) { return o && je(o.x) && je(o.y) && je(o.w) && je(o.h); };
    var r = [M && M.foto_displej, M && M.foto_stitek].filter(obd);
    var dole = r.some(function (o) { return o.y + o.h > 0.84; });
    var nahore = r.some(function (o) { return o.y < 0.18; });
    return !dole ? 'dole' : (nahore ? 'koliz' : 'nahore');
  }

  /* měřítko dlaždice: výška 400 px bez ohledu na přesah na spad (16 : 10 má vyšší okno) */
  function meritko(s) {
    var p = presah();
    var m = 400 / (1080 + 2 * p.y);
    s.style.setProperty('--s6-m', String(Math.round(m * 1e6) / 1e6));
    if (stav && stav.fotoBod) {
      var c = q('.s6-g-foto-cara', s);
      if (c) c.setAttribute('d', fotoLinkaD(stav.fotoBod.x, m * (972 + p.x)));
      s.style.setProperty('--s6-tecka-tr', teckaTr(stav.fotoBod));
    }
    return m;
  }

  /* ---------- tvary slov a kontrola pro režim zkouška ---------- */
  function tvary(s, V, M) {
    qa('.s6-tvar[data-tvary]', s).forEach(function (e) {
      var t = e.getAttribute('data-tvary').split('|');
      var zdroj = e.getAttribute('data-hodnota-tvar');
      var x;
      if (zdroj) {
        x = zdroj === 'ODVOZENE.chyba_dojezeno_g' ? V.nase : zdroj === 'ODVOZENE.chyba_oko_g' ? V.oko : cesta({ MERENI: M }, zdroj);
      } else x = V.n || null;
      e.textContent = tvar(je(x) ? x : null, t);
    });
  }

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* řádek metody ve variantě texty:'navrh' (porota §2.4): kdo odhadoval od oka a co bylo vyřazeno, jen z dat týmu */
  function metoda(s, M) {
    if (!M) return;
    var kdo = q('.s6-oko-kdo', s), vyr = q('.s6-vyrazeno', s);
    if (kdo && typeof M.odhad_oko_kdo === 'string' && M.odhad_oko_kdo.trim()) kdo.textContent = M.odhad_oko_kdo.trim();
    if (vyr) vyr.textContent = M.vyrazeno === 0 ? ', nic nevyřazeno' : (je(M.vyrazeno) && M.vyrazeno > 0 ? ', vyřazeno ' + M.vyrazeno : '');
  }
  function kontrola(s, V, M, nast, ctx, sFotkou) {
    var r = [];
    var test = M && (M._testovaci || M.testovaci);
    if (!M) r.push('<b>chybí data/mereni.js</b> (čísla jsou X)');
    if (M && !V.celkem) r.push('MERENI.podnosy je prázdné: čísla jsou X, graf bez teček');
    if (V.vynechane.length) r.push('<b>neúplné podnosy vynechány u obou metod:</b> ' + esc(V.vynechane.join(', ')));
    if (V.duplicity.length) r.push('<b>duplicitní id:</b> ' + esc(V.duplicity.join(', ')));
    if (V.zaporne.length) r.push('<b>hodnoty mimo 0–2000 g (podnos se nepočítá):</b> ' + esc(V.zaporne.join(', ')));
    if (V.podezrele.length) r.push('<b>zkontroluj podnos (možný překlep):</b> ' + esc(V.podezrele.join(', ')));
    if (V.n && V.n < 5) r.push('n = ' + V.n + ': průměr z ' + V.n + ' ' + tvar(V.n, ['podnosu', 'podnosů', 'podnosů']) + ' je slabý, tečky ukazují každý podnos');
    if (V.vysledek === 'oko' || V.vysledek === 'remiza') r.push('<b>POZOR: odhad od oka vychází stejně nebo lépe.</b> Rozhodnout o řeči s6 a nadpisu s9');
    else if (V.n && V.oko - V.nase < Math.max(5, 0.2 * V.oko)) r.push('<b>rozdíl je malý</b> (' + V.nase + ' g proti ' + V.oko + ' g): zvážit znění řeči');
    if (V.nase >= 100 || V.oko >= 100) r.push('trojmístné číslo: zkontrolovat zalomení');
    if (stav && stav.graf && stav.graf.zn && stav.graf.zn.d < 18) r.push('značky zmenšené na ' + stav.graf.zn.d + ' px (n = ' + V.n + ')' + (nast.s6graf === 'radky' ? ': zvážit s6graf = sloupce' : ''));
    if (nast.s6svet === 'ne') r.push('bez 3D modelu váhy (NASTAVENI.s6svet = ne, dosavadní snímek)');
    if (nast.s6 === 'bez-fotky') r.push('snímek bez fotky (NASTAVENI.s6 = bez-fotky)');
    else if (fotoChyba) r.push('<b>soubor fotky se nenačetl</b> (' + esc(M && M.foto) + '): snímek je bez fotky');
    else if (!M || !M.foto) r.push('fotka váhy chybí (MERENI.foto = null): snímek je zatím bez fotky, DOPLNIT img/s6-foto-vaha.jpg');
    else if (M.foto_zastupna) r.push('<b>zástupná fotka</b>, ne fotka z měření');
    if (sFotkou && M) {
      // soukromí (PLAN 6.6, kontrolor s6, nález 4): blok v HTML je jen pojistka na plátně, soubor jde na veřejný web
      if (M.foto_stitek) r.push('<b>foto_stitek je jen překryv na plátně:</b> štítek pacienta musí být zakrytý i v souboru (priprav-foto.mjs --blok), web je veřejný');
      var cp = cipPoloha(M);
      if (cp === 'nahore') r.push('čip FOTO přesunut nahoru vlevo: displej nebo štítek je dole na fotce');
      else if (cp === 'koliz') r.push('<b>čip FOTO zakrývá displej nebo štítek</b> (obdélník dole i nahoře): upravit ořez fotky');
    }
    if (sFotkou && M && M.foto_podnos_id != null && !(stav && stav.fotoBod) && nast.s6spojka === 'ano') r.push('foto_podnos_id „' + esc(M.foto_podnos_id) + '“ není mezi úplnými podnosy');
    if (M && je(M.vyrazeno) && M.vyrazeno > 0 && !M.vyrazeno_proc) r.push('<b>vyřazeno ' + esc(M.vyrazeno) + ' podnosů bez důvodu</b> (vyrazeno_proc)');
    if (M && V.n && !M.odhad_oko_vedel) r.push('doplnit odhad_oko_vedel: co odhadující věděl (porota se zeptá)');
    if (test) r.push('<b>TESTOVACÍ data</b>');
    var od = ctx && ctx.odvozene;
    if (od && (od.n !== undefined) && ((od.n || 0) !== V.n || (od.chyba_dojezeno_g != null && od.chyba_dojezeno_g !== V.nase) || (od.chyba_oko_g != null && od.chyba_oko_g !== V.oko))) {
      r.push('<b>ODVOZENE z engine se liší od výpočtu s6</b>');
    }
    var box = q('.s6-kontrola', s);
    var html = r.length ? 's6 · ' + r.join('<br>') : '';
    if (nast.s6tabulka === 'ano' && M && Array.isArray(M.podnosy) && M.podnosy.length) {
      // tabulka v pořadí ze souboru (jak je na papíře): id · váha · Dojezeno · od oka · chyby se znaménkem
      var bunka = function (x) { return je(x) ? g(x) : '<b>' + esc(x == null ? '–' : x) + '</b>'; };
      var radky = M.podnosy.map(function (p) {
        if (!p || typeof p !== 'object') return '';
        var ok = KLICE.every(function (k) { return je(p[k]) && p[k] >= 0 && p[k] <= 2000; });
        return '<tr><td>' + esc(p.id == null ? '?' : p.id) + '</td><td>' + bunka(p.snedeno_vaha_g) + '</td><td>' + bunka(p.snedeno_dojezeno_g) + '</td><td>' + bunka(p.snedeno_oko_g) +
          '</td><td>' + (ok ? g(p.snedeno_dojezeno_g - p.snedeno_vaha_g) : '') + '</td><td>' + (ok ? g(p.snedeno_oko_g - p.snedeno_vaha_g) : '') + '</td></tr>';
      }).join('');
      html += '<table class="s6-tabulka"><thead><tr><th>id</th><th>váha</th><th>Doj.</th><th>oko</th><th>e Doj.</th><th>e oko</th></tr></thead><tbody>' + radky + '</tbody></table>';
    }
    if (box) box.innerHTML = html;
    if (ctx && typeof ctx.log === 'function') r.forEach(function (t) { ctx.log('s6: ' + t.replace(/<[^>]+>/g, '')); });
    return r;
  }

  /* ---------- animace ---------- */
  function anim(ctx, sel, kf, o) {
    if (ctx && typeof ctx.animuj === 'function') return ctx.animuj(sel, kf, o);
    return null;
  }
  function textPrichod(ctx, sel, delay, stagger) {
    anim(ctx, sel, TEXT, { delay: delay, duration: 520, easing: krivka('prichod'), stagger: stagger == null ? 70 : stagger });
  }
  /* vynoření čísla z účaří (REZIE G6): okno .s6-cislo ořízne, .s6-cislo-in vyjede 700 ms nahoru, bez průhlednosti.
     Použije společného pomocníka ctx.vynor (TSK-A), když je; jinak totéž přes ctx.animuj. */
  function vynor(ctx, blok, delay) {
    if (ctx && typeof ctx.vynor === 'function') { ctx.vynor(blok + ' .s6-cislo', { delay: delay }); return; }
    textPrichod(ctx, blok + ' .s6-cislo', delay, 0);     // starší engine bez vynoření: příchod textu
  }
  /* blok čísla: jméno (text), číslo (vynoření), popis (text), rozestup 70 ms */
  function blokPrichod(ctx, blok, t) {
    textPrichod(ctx, blok + ' .s6-jmeno', t, 0);
    vynor(ctx, blok, t + 70);
    textPrichod(ctx, blok + ' .s6-popis', t + 140, 0);
  }
  function rozestup(n) { return n > 1 ? Math.min(40, 800 / (n - 1)) : 0; }

  function morf(ctx, s) {
    var m = meritko(s), pr = presah();
    var posun = parseFloat(getComputedStyle(s).getPropertyValue('--s6-posun-hlavy')) || 516;
    if (stav && stav.tecka) {
      // fotka se smrskne přímo do své tečky (1,1 s) a v posledních 14 % zmizí; tečka ji vystřídá
      var tr = teckaTr(stav.fotoBod);
      anim(ctx, '.s6 .s6-foto', [
        { transform: 'translate(0px, 0px) scale(1)', opacity: 1, offset: 0, easing: krivka('presun') },
        { transform: tr, opacity: 1, offset: 0.86, easing: 'linear' },
        { transform: tr, opacity: 0, offset: 1 }
      ], { delay: 0, duration: 1100, easing: 'linear', stagger: 0 });
    } else {
      var cil = 'translate(' + (128 + pr.x) + 'px, ' + (112 + pr.y) + 'px) scale(' + m + ')';
      anim(ctx, '.s6 .s6-foto', [{ transform: 'translate(0px, 0px) scale(1)' }, { transform: cil }],
        { delay: 0, duration: 750, easing: krivka('presun'), stagger: 0 });
    }
    // u „tečky“ se hlava rozjede až za letící fotkou, ať se dva velké pohyby nekříží (bible kap. 7.5)
    anim(ctx, '.s6 .s6-hlava', [{ transform: 'translateX(' + posun + 'px)' }, { transform: 'translateX(0px)' }],
      { delay: stav && stav.tecka ? 380 : 0, duration: stav && stav.tecka ? 720 : 750, easing: krivka('presun'), stagger: 0 });
    anim(ctx, '.s6 .s6-svet-cip', [{ opacity: 1 }, { opacity: 0 }], { delay: 0, duration: 200, easing: 'linear', stagger: 0 });
    if (q('.s6[data-s6-stitek="ano"]')) anim(ctx, '.s6 .s6-stitek-text', [{ opacity: 1 }, { opacity: 0 }], { delay: 0, duration: 200, easing: 'linear', stagger: 0 });
  }

  /* čára „váha“ (kresba 600 ms), mřížka ±D a popisky osy. cast: výchozí = vše najednou (s fotkou v kroku 2);
     'cara' = jen čára a její jméno (bez fotky, krok 1); 'meritko' = jen mřížka, míry a směry (bez fotky, krok 2) */
  function osa(ctx, delay, cast) {
    var o = stav && stav.graf && stav.graf.orientace;
    var kf = o === 'radky' ? [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }] : [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }];
    if (cast !== 'meritko') {
      anim(ctx, '.s6 .s6-g-nula', kf, { delay: delay, duration: 600, easing: krivka('kresba'), stagger: 0 });
      anim(ctx, '.s6 .s6-g-osa-vaha', STOPA, { delay: delay + 200, duration: 520, easing: krivka('prichod'), stagger: 0 });
    }
    if (cast !== 'cara') {
      var d0 = cast === 'meritko' ? 0 : 120;
      anim(ctx, '.s6 .s6-g-mrizka', STOPA, { delay: delay + d0, duration: 600, easing: krivka('prichod'), stagger: 0 });
      anim(ctx, '.s6 .s6-g-osa:not(.s6-g-osa-vaha)', STOPA, { delay: delay + d0 + 80, duration: 520, easing: krivka('prichod'), stagger: 0 });
    }
  }

  function tecky(ctx, delay, sel) {
    var n = stav ? stav.V.n : 0;
    if (!n) return;
    var o = stav.graf.orientace;
    var kf = o === 'radky'
      ? [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'translateX(0)' }]
      : [{ opacity: 0, transform: 'translateY(-24px)' }, { opacity: 1, transform: 'translateY(0)' }];
    anim(ctx, sel || '.s6 .s6-g-tecka', kf, { delay: delay, duration: 420, easing: krivka('prichod'), stagger: rozestup(n) });
    anim(ctx, '.s6 .s6-g-primo-nase', TEXT, { delay: delay + rozestup(n) * (n - 1) + 300, duration: 520, easing: krivka('prichod'), stagger: 0 });
  }

  function oko(ctx, delay) {
    var n = stav ? stav.V.n : 0;
    blokPrichod(ctx, '.s6 .s6-blok-oko', delay);
    if (!n) return;
    var st = rozestup(n), o = stav.graf.orientace;
    var kfS = o === 'radky' ? [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }] : [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }];
    // každý podnos zvlášť: spojka 600 ms, kroužek dosedne na jejím konci (200 ms); bez spojky rovnou
    for (var i = 0; i < n; i++) {
      var maSpojku = !!q('.s6 .s6-g-spojka[data-i="' + i + '"]');
      var t0 = delay + i * st;
      if (maSpojku) anim(ctx, '.s6 .s6-g-spojka[data-i="' + i + '"]', kfS, { delay: t0, duration: 600, easing: krivka('kresba'), stagger: 0 });
      anim(ctx, '.s6 .s6-g-kruh[data-i="' + i + '"]', [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }],
        { delay: t0 + (maSpojku ? 520 : 0), duration: 200, easing: krivka('prichod'), stagger: 0 });
    }
    anim(ctx, '.s6 .s6-g-primo-oko', TEXT, { delay: delay + st * (n - 1) + 700, duration: 520, easing: krivka('prichod'), stagger: 0 });
  }

  function okoMs(ctx) {
    var n = (ctx && ctx.nastaveni) || window.NASTAVENI || {};
    var v = Number(n.s6oko_ms);
    return isFinite(v) && v >= 2500 && v <= 15000 ? v : OKO_MS;
  }

  /* první a poslední znak čísla pro optické vyrovnání (levá hrana inkoustu, mezera před „g“) */
  function znaky(s, V, ctx) {
    [['.s6-blok-nase', V.nase], ['.s6-blok-oko', V.oko]].forEach(function (b) {
      var e = q(b[0], s);
      if (!e) return;
      var t = je(b[1]) ? ((ctx && typeof ctx.format === 'function' ? ctx.format(b[1], 'cele') : null) || String(b[1])) : 'x';
      t = String(t).replace(/[^0-9x]/g, '') || 'x';
      e.setAttribute('data-s6-zacatek', t.charAt(0));
      e.setAttribute('data-s6-konec', t === 'x' ? 'x' : t.charAt(t.length - 1));
    });
  }

  /* ---------- registrace snímku ---------- */
  var SNIMEK = {
    // 12 stisků jen ve variantě „kroužky na vlastní stisk“ (engine čte počet i po pripravit)
    kroky: function (n) { return n && n.s6oko === 'stisk' ? 3 : 2; },
    media: [],
    osa: OSA,
    OKO_MS: OKO_MS,

    pripravit: function (ctx) {
      if (ctx && ctx.K) ctxK = ctx.K;
      if (ctx) posledniCtx = ctx;
      var s = sekce();
      if (!s) return;
      var nast = nastaveni(ctx), M = data(ctx), V = spocitej(M);
      Object.keys(VYCHOZI).forEach(function (k) { s.setAttribute('data-' + k, nast[k]); });
      s.setAttribute('data-s6-pozadovano', nast.s6);
      s.setAttribute('data-s6-barvy', nast.s6barvy === 'role' ? 'role' : 'data');
      s.setAttribute('data-s6-vysledek', V.vysledek);
      s.setAttribute('data-s6-n', String(V.n));
      znaky(s, V, ctx);
      s.setAttribute('data-kroky', String(SNIMEK.kroky(nast)));
      // rozvržení: s fotkou jen tehdy, když fotka opravdu je (jinak žádná prázdná plocha místo fotky)
      var sFotkou = pripravFoto(s, M, nast);
      s.setAttribute('data-s6', sFotkou ? 's-fotkou' : 'bez-fotky');
      // MODEL (3D klip s6-3d): jen bez fotky a když ho nastavení nevypne (záloha s6svet = 'ne' = dosavadní snímek)
      var model = nast.s6svet !== 'ne' && !sFotkou && !!q('video.klip[data-klip="s6-3d"]', s);
      s.setAttribute('data-s6-model', model ? 'ano' : 'ne');
      meritko(s);
      var svg = q('.s6-graf', s);
      var graf = postavGraf(svg, V, nast.s6graf === 'radky' ? 'radky' : 'sloupce', nast.texty === 'navrh', sFotkou);
      stav = { V: V, graf: graf, nast: nast, M: M, fotoBod: false, tecka: false, sFotkou: sFotkou, model: model };
      var spojka = nast.s6spojka === 'ano';
      if (sFotkou) {
        var chceTecku = nast.s6fotka === 'tecka';
        stav.fotoBod = postavFotoBod(svg, V, graf, M, spojka, spojka && !chceTecku);
        stav.tecka = chceTecku && !!stav.fotoBod;
        if (!spojka && !chceTecku) stav.fotoBod = false;
        // bez podnosu z fotky nemá fotka kam doletět: platí dlaždice
        s.setAttribute('data-s6fotka', stav.tecka ? 'tecka' : 'dlazdice');
        if (stav.tecka) { var t = q('.s6-g-tecka[data-i="' + stav.fotoBod.i + '"]', s); if (t) t.setAttribute('data-foto', ''); }
      } else s.setAttribute('data-s6fotka', 'dlazdice');
      meritko(s);
      // chyba bílkovin zapsaná s desetinou (9,5 %) se ukáže s desetinou, ne zaokrouhleně
      var bil = M && M.bilkoviny_chyba_pct;
      if (je(bil) && Math.round(bil) !== bil) qa('[data-hodnota="MERENI.bilkoviny_chyba_pct"]', s).forEach(function (e) { e.setAttribute('data-format', 'des1'); });
      tvary(s, V, M);
      metoda(s, M);
      kontrola(s, V, M, nast, ctx, sFotkou);
      if (!SNIMEK._resize) {
        SNIMEK._resize = true;
        window.addEventListener('resize', function () { var x = sekce(); if (x) meritko(x); });
      }
    },

    vstup: function (krok, ctx) {
      var s = sekce();
      if (!s || !stav) return;
      var nast = stav.nast, bez = !stav.sFotkou, okoKrok = SNIMEK.kroky(nast);
      // bez dat a bez fotky (stav do soboty, vedoucí 05:09): krok 1 = nadpis a dvě velká X jako záměrné místo
      // pro čísla, krok 2 = řádek zdroje. Prázdný graf ukazuje jen režim zkouška (CSS), v prezentaci se nekreslí.
      var prazdny = bez && !stav.V.n;
      if (krok === 1) {
        // MODEL: vrstva klipu a štítek MODEL se prolnou (400 ms), klip s6-3d se spustí hned a doběhne jednou;
        // při skoku (okamžitý režim) ukáže engine rovnou konečný snímek klipu (video/s6-3d-konec.webp)
        if (stav.model) {
          anim(ctx, '.s6 .s6-3d, .s6 .s6-model', STOPA, { delay: 0, duration: 400, easing: krivka('prichod'), stagger: 0 });
          if (ctx && typeof ctx.video === 'function') ctx.video('s6-3d').hraj(0);
        }
        // štítek a nadpis nese přechod ze s5 (data-vt), na vstupu se neanimují; fotka přijde prolnutím.
        // Bez fotky se v 0,4 s nakreslí jen čára „váha“ se jménem; měřítko a směry přijdou v kroku 2 s daty.
        if (bez) osa(ctx, 400, 'cara');
        if (prazdny) {
          // až po prolnutí snímků (nový obraz je celý do 320 ms): jméno, X z účaří, popis; druhý blok o 140 ms později
          blokPrichod(ctx, '.s6 .s6-blok-nase', 320);
          blokPrichod(ctx, '.s6 .s6-blok-oko', 460);
        }
        if (!bez && s.getAttribute('data-s6-displej') === 'ano' && ctx && typeof ctx.pozdeji === 'function') {
          ctx.pozdeji(3000, function () { s.classList.add('s6-displej-zapnut'); });
          anim(ctx, '.s6 .s6-displej', [{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'scale(1)' }],
            { delay: 3000, duration: 300, easing: krivka('prichod'), stagger: 0 });
        }
        return;
      }
      if (krok === 2) {
        if (prazdny) {
          textPrichod(ctx, '.s6 .s6-zdroj', 0, 0);       // „Sobota 28. 11. ve 12:00 · X podnosů · …“ na „Na X podnosech…“
          osa(ctx, 0, 'meritko');                         // jen v režimu Z (v prezentaci je prázdný graf skrytý)
        } else if (bez) {
          blokPrichod(ctx, '.s6 .s6-blok-nase', 0);
          osa(ctx, 450, 'meritko');                       // mřížka ±D, míry a směry těsně před tečkami
          tecky(ctx, 800);
          textPrichod(ctx, '.s6 .s6-zdroj', 1400, 0);
        } else if (stav.tecka) {
          // fotka doletí do své tečky na už nakreslenou čáru „váha“, pak dopadnou ostatní podnosy
          morf(ctx, s);
          osa(ctx, 250);
          blokPrichod(ctx, '.s6 .s6-blok-nase', 750);
          anim(ctx, '.s6 .s6-g-tecka[data-foto]', [{ opacity: 0, transform: 'scale(1.8)' }, { opacity: 1, transform: 'scale(1)' }],
            { delay: 940, duration: 320, easing: krivka('prichod'), stagger: 0 });
          if (q('.s6 .s6-g-foto-pruh')) anim(ctx, '.s6 .s6-g-foto-pruh', STOPA, { delay: 1000, duration: 600, easing: krivka('prichod'), stagger: 0 });
          tecky(ctx, 1300, '.s6 .s6-g-tecka:not([data-foto])');
          textPrichod(ctx, '.s6 .s6-zdroj', 1900, 0);
        } else {
          morf(ctx, s);
          textPrichod(ctx, '.s6 .s6-svet-popisek', 560, 0);
          blokPrichod(ctx, '.s6 .s6-blok-nase', 750);
          osa(ctx, 1550);
          tecky(ctx, 2150);
          textPrichod(ctx, '.s6 .s6-zdroj', 2700, 0);
          if (stav.fotoBod && q('.s6 .s6-g-foto-pruh')) {
            anim(ctx, '.s6 .s6-g-foto-pruh', STOPA, { delay: 3300, duration: 600, easing: krivka('prichod'), stagger: 0 });
            if (q('.s6 .s6-g-foto-cara') && ctx && typeof ctx.kresli === 'function') ctx.kresli('.s6 .s6-g-foto-cara', { delay: 3300, duration: 600 });
          }
        }
        if (okoKrok === 2 && !prazdny) oko(ctx, okoMs(ctx));
        return;
      }
      if (krok === 3 && !prazdny) oko(ctx, 0);     // bez dat stojí obě X už od kroku 1
    },

    konec: function (krok) {
      var s = sekce();
      if (!s) return;
      if (krok >= 1 && s.getAttribute('data-s6-displej') === 'ano') s.classList.add('s6-displej-zapnut');
      meritko(s);
    },

    reset: function () {
      var s = sekce();
      if (s) s.classList.remove('s6-displej-zapnut');
    },

    odchod: function () {},

    /* pro testy a kontrolu: výpočet nad libovolnými daty, nic nekreslí */
    _spocitej: spocitej
  };

  (window.SNIMKY = window.SNIMKY || {}).s6 = SNIMEK;
})();
