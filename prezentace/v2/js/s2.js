/* Snímek 2 · „Nepřesné. Navíc. Nezměřené.“ · tým TS2, obrázky nad sloupci DAN-s2 (28. 11. odpoledne)
   Konečný stav je v css/s2.css. Tady jsou jen příchody (WAAPI přes ctx.animuj, fill: backwards),
   takže stisk během animace, šipka zpět, tisk i prefers-reduced-motion ukážou rovnou konečný stav.
   Bez počítadla a bez rozsvěcování slov podle řeči (opravy po kritice, PLAN 1.2 #4): po ≈ 2,9 s obraz stojí.
   Varianty (data/nastaveni.js nebo ?klíč=hodnota v URL):
     s2nula    'inkoust' (výchozí, jediné barevné číslo je 61 %) | 'problem' (0 oranžově jako dnes)
     s2linky   'ano' (výchozí, tenké linky pod slovy nadpisu = záhlaví sloupců) | 'ne'
     s2cislice 'proporcni' (výchozí, „61“ bez díry kolem jedničky) | 'tabulkove' (doslova bible kap. 4)
     s2barva   'cislo' (výchozí podle bible, 61 % v barvě problému) | 'pruh' (61 % inkoustem, oranžových je jen chybějících 39 %)
               (ve 3D je 61 % vždy inkoustem: nad ním je 39 oranžových talířů a oranžové číslo by se četlo jako ony)
     s2vynor   'vse' (výchozí od REZIE2 R2-A3: 61 %, „Ručně“ / „Nikde“ i 0 se vynoří ze stejného účaří, tři odpovědi
               jednou vlnou 300 / 440 / 580 ms) | 'cisla' (stav V2, Režie G6: vynoří se jen 61 % a 0, „Ručně“ přichází jako text)
     s2pruh    'popis' (výchozí od REZIE2 R2-s2.2: pruh 500 px končí s popisem 1, 66 px před „Ručně“) |
               'sloupec' (stav V2: pruh přes celý sloupec 533 px, 33 px před „Ručně“)  (pruh je jen v 'typo')
     s2svet    '3d' (výchozí, platí i bez klíče v nastaveni.js) | 'typo' (záloha: typografický snímek s pruhem, bez obrázků)
   3D (DAN-s2, 28. 11. odpoledne, VIZUALY.md): nad každým sloupcem obrázek v pásu y 336–572, čísla a popisy pod ním.
     61 %   mřížka 100 nakreslených talířů (SVG, staví pripravit): talíře se nakreslí vlnou 0,3–1,1 s, pak 39 z nich
            zoranžoví (1,45–2,2 s) = zápis nesedí s váhou. Počet 61 je z kostry (Favaretto 2026), 39 = 100 − 61.
     Ručně  hromádka karet s kreslenými talíři (still img/s2-karty.webp) přijde s „Ručně“ (440 ms).
     ?      klip s2-vozik (2,33 s od 300 ms, vozík stavitele DAN-vozik): přikrytý podnos zajede do vozíku a dvířka se zavřou; „?“ se vynoří, až se
            dvířka zavírají (2 150 ms). Konečný stav = poslední snímek klipu (engine .klip-konec). */
(function () {
  'use strict';
  var KLIP = 's2-vozik';
  var SEDI = 61;                                           /* % zápisů, které sedí s váhou (kostra, Favaretto 2026) */
  var KLIP_MS = 300;                                       /* klip vozíku od 300 ms (po prolnutí s1 → s2), trvá 2 330 ms */
  var NULA_3D_MS = 2150;                                   /* „?“ se vynoří, když se dvířka zavírají */
  function rezim(ctx) {
    var n = (ctx && ctx.nastaveni) || window.NASTAVENI || {};
    if (!document.querySelector('.s2 video.klip[data-klip="' + KLIP + '"]')) return 'typo';   /* fragment bez klipu = záloha */
    return n.s2svet === 'typo' ? 'typo' : '3d';
  }

  /* Křivky a „odkud“ stavy bere snímek z ctx.K (engine, bible kap. 7); tady jsou jen zálohy se stejnými hodnotami. */
  var ZALOHA_K = {
    prichod: 'cubic-bezier(.16, 1, .3, 1)',
    kresba: 'cubic-bezier(.45, 0, .2, 1)',
    textPrichod: { opacity: 0, translate: '0 18px' },
    prolnuti: { opacity: 0 }
  };
  var TEXT = 'textPrichod', STOPA = 'prolnuti';
  var KRESBA = { transform: 'scaleX(0)' };                 /* úsek pruhu se kreslí zleva (origin vlevo) */
  /* Režie G6 / s2.4 (vlna 2): 61 % a 0 se vynoří z účaří. Vnitřek .s2-vynor vyjede zpod ořezu obalu .s2-cislo
     (overflow-y: clip těsně pod účařím), 700 ms, křivka příchod, bez průhlednosti, jednotka jede s číslem.
     Délka, křivka a „bez průhlednosti“ jako ctx.vynor() z G6, ale hrana ořezu je přesně na účaří
     (ctx.vynor ořezává až 0,14 em pod řádkem, tady by číslo vyjíždělo ≈ 55 px pod účařím). Není to počítadlo. */
  var VYNOR = { transform: 'translateY(105%)' };

  /* Časová osa kroku 1, čas od vstupu na snímek (bible kap. 7.7). Ladí se jen čísla t_ms.
     Obsah sloupců začne až po prolnutí s1 → s2 (320 ms), aby nepřistál přes odjíždějící podnos ze s1. */
  var OSA = [
    { krok: 1, t_ms: 300,  akce: 'cislo61',  sel: '.s2 .s2-c61 .s2-vynor', kf: VYNOR, ms: 700, krivka: 'prichod' },
    { krok: 1, t_ms: 370,  akce: 'popis1',   sel: '.s2 .s2-popis1',  kf: TEXT,   ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 440,  akce: 'rucne',    sel: '.s2 .s2-rucne',   kf: TEXT,   ms: 520, krivka: 'prichod', vse: true },
    { krok: 1, t_ms: 510,  akce: 'popis2',   sel: '.s2 .s2-popis2',  kf: TEXT,   ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 580,  akce: 'nula',     sel: '.s2 .s2-c0 .s2-vynor', kf: VYNOR, ms: 700, krivka: 'prichod' },
    { krok: 1, t_ms: 580,  akce: 'nikde',    sel: '.s2 .s2-nikde',   kf: TEXT,   ms: 520, krivka: 'prichod', vse: true },   /* jen texty = 'navrh' */
    { krok: 1, t_ms: 650,  akce: 'popis3',   sel: '.s2 .s2-popis3, .s2 .s2-popis3n', kf: TEXT, ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 720,  akce: 'citat',    sel: '.s2 .s2-citat',   kf: TEXT,   ms: 520, krivka: 'prichod' },
    /* pruh: stopa 0–100 % se tiše ukáže těsně před kresbou, pak 61 % inkoustem a po krátkém nádechu zbylých 39 % */
    { krok: 1, t_ms: 840,  akce: 'stopa',    sel: '.s2 .s2-stopa',   kf: STOPA,  ms: 300, krivka: 'prichod' },
    { krok: 1, t_ms: 990,  akce: 'sedi61',   sel: '.s2 .s2-sedi',    kf: KRESBA, ms: 600, krivka: 'kresba' },
    { krok: 1, t_ms: 1740, akce: 'chybi39',  sel: '.s2 .s2-chybi',   kf: KRESBA, ms: 600, krivka: 'kresba' }
  ];
  /* 3D: pruh se nekreslí (nahradila ho mřížka), „?“ (a „Nikde“) přijde až se zavírajícími se dvířky */
  var JEN_TYPO = { stopa: 1, sedi61: 1, chybi39: 1 };
  var CAS_3D = { nula: NULA_3D_MS, nikde: NULA_3D_MS };

  /* mřížka 10 × 10 nakreslených talířů (viewBox 236 × 236, buňka 23,6): kroužek a výseč „snědeno“ jako na kartě,
     po řádcích; prvních SEDI inkoustem, zbytek .s2-t-chybi (oranžově v CSS). Podíly výsečí se opakují (od oka po čtvrtinách). */
  var PODILY = [1, 0.5, 0.75, 0.5, 0.25, 1, 0.5, 0, 0.75, 1, 0.5, 0.25, 0.75, 0.5, 1, 0.5, 0.75];
  function postavMrizku(s) {
    var svg = s.querySelector('.s2-mrizka');
    if (!svg || svg.childNodes.length) return;
    var NS = 'http://www.w3.org/2000/svg', B = 23.6, R = 8.4, RV = 5.8;
    for (var i = 0; i < 100; i++) {
      var cx = B / 2 + (i % 10) * B, cy = B / 2 + Math.floor(i / 10) * B;
      var f = PODILY[(i * 7 + Math.floor(i / 10)) % PODILY.length];
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 's2-t' + (i >= SEDI ? ' s2-t-chybi' : ''));
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', cx.toFixed(2)); c.setAttribute('cy', cy.toFixed(2)); c.setAttribute('r', String(R));
      g.appendChild(c);
      if (f > 0) {
        var p = document.createElementNS(NS, 'path'), d, x = cx.toFixed(2);
        if (f >= 1) {
          d = 'M' + x + ' ' + (cy - RV).toFixed(2) + 'A' + RV + ' ' + RV + ' 0 1 1 ' + x + ' ' + (cy + RV).toFixed(2) +
              'A' + RV + ' ' + RV + ' 0 1 1 ' + x + ' ' + (cy - RV).toFixed(2) + 'Z';
        } else {
          var a = f * 2 * Math.PI;
          d = 'M' + x + ' ' + cy.toFixed(2) + 'L' + x + ' ' + (cy - RV).toFixed(2) + 'A' + RV + ' ' + RV + ' 0 ' + (f > 0.5 ? 1 : 0) + ' 1 ' +
              (cx + RV * Math.sin(a)).toFixed(2) + ' ' + (cy - RV * Math.cos(a)).toFixed(2) + 'Z';
        }
        p.setAttribute('d', d);
        g.appendChild(p);
      }
      svg.appendChild(g);
    }
  }

  var VYCHOZI = { s2nula: 'inkoust', s2linky: 'ano', s2cislice: 'proporcni', s2barva: 'cislo', s2vynor: 'vse', s2pruh: 'popis' };

  function sekce() { return document.querySelector('section.s2'); }

  /* Citát sestry z data/citat-s2.js: window.CITAT_S2 = { "text": "…", "kdo": "sestra, II. interní klinika FNUSA" }.
     Jen skutečný citát, jen role, žádné jméno. Uvozovky „ “ doplní snímek sám. */
  function citat(s, ctx) {
    var f = s.querySelector('.s2-citat'), c = window.CITAT_S2;
    if (!f || !c || typeof c.text !== 'string') return;
    var t = c.text.replace(/^[\s„“”"']+|[\s„“”"']+$/g, '');
    if (!t) return;
    f.querySelector('.s2-citat-text').textContent = '„' + t + '“';
    f.querySelector('.s2-citat-kdo').textContent = c.kdo ? String(c.kdo).trim() : '';
    f.removeAttribute('data-prazdny');
    if (ctx && ctx.sazba) ctx.sazba(f);
  }
  /* Citát musí zůstat celý (nikdy se nezkracuje) a nesmí sjet na řádek zdroje. Změřit ho jde, až je snímek
     vidět (v pripravit je sekce skrytá), proto se to dělá ve vstup, který engine volá i při skoku a tisku.
     Vlna 2 (Režie G1.4, text nesoucí význam ≥ 36 px): 36 px na 2 řádky, jinak se citát nezobrazí
     a v režimu zkouška je místo něj upozornění. */
  var CITAT_VELIKOSTI = [['36', 92]];                   /* [px, nejvyšší výška bloku citátu v px: 2 × 45 px] */
  function prizpusobCitat(s, ctx) {
    var f = s.querySelector('.s2-citat');
    if (!f || f.hasAttribute('data-prazdny')) return;
    var q = f.querySelector('.s2-citat-text');
    f.removeAttribute('data-prilis-dlouhy');
    for (var i = 0; i < CITAT_VELIKOSTI.length; i++) {
      f.setAttribute('data-velikost', CITAT_VELIKOSTI[i][0]);
      if (q.offsetHeight <= CITAT_VELIKOSTI[i][1]) {
        if (i > 0 && ctx.log) ctx.log('citát sestry je delší, sázím ho ' + CITAT_VELIKOSTI[i][0] + ' px');
        return;
      }
    }
    f.setAttribute('data-prilis-dlouhy', '');
    if (ctx.log) ctx.log('citát sestry se nevejde na 2 řádky po 36 px (nejvýš asi 60 znaků), nezobrazuje se: zkrátit v data/citat-s2.js');
  }

  (window.SNIMKY = window.SNIMKY || {}).s2 = {
    kroky: 1,
    media: [KLIP],
    osa: OSA,

    pripravit: function (ctx) {
      var s = sekce();
      if (!s) return;
      var n = (ctx && ctx.nastaveni) || window.NASTAVENI || {};
      Object.keys(VYCHOZI).forEach(function (k) {
        var v = n[k] == null ? VYCHOZI[k] : String(n[k]);
        s.setAttribute('data-' + k, v);
      });
      s.classList.toggle('s2-3d', rezim(ctx) === '3d');
      postavMrizku(s);
      citat(s, ctx);
    },

    vstup: function (krok, ctx) {
      if (krok !== 1) return;
      var s = sekce();
      if (s) prizpusobCitat(s, ctx);
      var K = ctx.K || ZALOHA_K;
      var vse = s && s.getAttribute('data-s2vynor') === 'vse';
      var svet = rezim(ctx) === '3d';
      if (s) s.classList.toggle('s2-3d', svet);
      OSA.forEach(function (a) {
        if (svet && JEN_TYPO[a.akce]) return;
        var sel = a.sel, kfa = a.kf, ms = a.ms;
        if (vse && a.vse) { sel = a.sel + ' .s2-vynor'; kfa = VYNOR; ms = 700; }   /* varianta s2vynor = 'vse' */
        var kf = typeof kfa === 'string' ? (K[kfa] || ZALOHA_K[kfa]) : kfa;
        var t = svet && CAS_3D[a.akce] != null ? CAS_3D[a.akce] : a.t_ms;
        ctx.animuj(sel, kf, { delay: t, duration: ms, easing: K[a.krivka] || ZALOHA_K[a.krivka] });
      });
      if (!svet || !s) return;
      /* 61 %: talíře se nakreslí po řádcích, pak 39 z nich zoranžoví (z barvy inkoustu do barvy v CSS) */
      var inkoust = '';
      try { inkoust = getComputedStyle(s).getPropertyValue('--inkoust').trim(); } catch (_) { /* nic */ }
      var prichod = K.prichod || ZALOHA_K.prichod;
      ctx.animuj('.s2 .s2-t', { opacity: 0, transform: 'scale(.35)' }, { delay: 300, duration: 380, stagger: 7, easing: prichod });
      if (inkoust) ctx.animuj('.s2 .s2-t-chybi', { color: inkoust }, { delay: 1450, duration: 420, stagger: 8, easing: 'linear' });
      /* Ručně: hromádka karet přijde se slovem */
      ctx.animuj('.s2 .s2-karty', K[TEXT] || ZALOHA_K[TEXT], { delay: 440, duration: 600, easing: prichod });
      /* ?: vozík se prolne a hned hraje (podnos zajede 0,1–1,3 s, dvířka se zavírají 1,6–2,33 s klipu) */
      ctx.animuj('.s2 .s2-obr3', { opacity: 0 }, { delay: KLIP_MS, duration: 240, easing: 'linear' });
      if (ctx.video) ctx.video(KLIP).hraj(KLIP_MS);
    },

    /* Konečný stav platí v CSS. Animace dokončí engine (finish), tady není co přepisovat. */
    konec: function () {},
    odchod: function () {}
  };
})();
