/* Snímek 7 · „Každé číslo má adresáta.“ · port 28. 11. (slajd týmu 7)
   Konečný stav je v css/s7.css. Tady jsou jen příchody (WAAPI přes ctx.animuj, fill: backwards), takže stisk během
   animace, šipka zpět, tisk i prefers-reduced-motion ukážou rovnou konečný stav. Jeden krok, nic ve smyčce, žádné počítadlo.
   Tichý příchod jako s2: štítek a nadpis přijdou se střihem, obsah sloupců až po prolnutí (od 300 ms), hodnoty
   se vynoří z účaří (700 ms, bez průhlednosti), popisy přijdou jako text, nakonec se nakreslí předěl řešení.
   Po ≈ 1,6 s obraz stojí. */
(function () {
  'use strict';

  /* Křivky a „odkud“ stavy bere snímek z ctx.K (engine, bible kap. 7); tady jsou jen zálohy se stejnými hodnotami. */
  var ZALOHA_K = {
    prichod: 'cubic-bezier(.16, 1, .3, 1)',
    kresba: 'cubic-bezier(.45, 0, .2, 1)',
    textPrichod: { opacity: 0, translate: '0 18px' },
    prolnuti: { opacity: 0 }
  };
  var TEXT = 'textPrichod';
  var VYNOR = { transform: 'translateY(105%)' };          /* vnitřek vyjede zpod ořezu obalu (jako s2) */
  var KRESBA = { transform: 'scaleX(0)' };                /* linky a předěl se kreslí zleva */

  /* Časová osa kroku 1, čas od vstupu na snímek. Tři adresáti jednou vlnou 300 / 440 / 580 ms jako s2. */
  var OSA = [
    { krok: 1, t_ms: 300,  akce: 'linka1',  sel: '.s7 .s7-linka1',            kf: KRESBA, ms: 600, krivka: 'kresba' },
    { krok: 1, t_ms: 300,  akce: 'kdo1',    sel: '.s7 .s7-kdo1',              kf: TEXT,   ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 300,  akce: 'c75',     sel: '.s7 .s7-c75 .s7-vynor',     kf: VYNOR,  ms: 700, krivka: 'prichod' },
    { krok: 1, t_ms: 370,  akce: 'popis1',  sel: '.s7 .s7-popis1',            kf: TEXT,   ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 440,  akce: 'linka2',  sel: '.s7 .s7-linka2',            kf: KRESBA, ms: 600, krivka: 'kresba' },
    { krok: 1, t_ms: 440,  akce: 'kdo2',    sel: '.s7 .s7-kdo2',              kf: TEXT,   ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 440,  akce: 'zprava',  sel: '.s7 .s7-zprava .s7-vynor',  kf: VYNOR,  ms: 700, krivka: 'prichod' },
    { krok: 1, t_ms: 510,  akce: 'popis2',  sel: '.s7 .s7-popis2',            kf: TEXT,   ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 580,  akce: 'linka3',  sel: '.s7 .s7-linka3',            kf: KRESBA, ms: 600, krivka: 'kresba' },
    { krok: 1, t_ms: 580,  akce: 'kdo3',    sel: '.s7 .s7-kdo3',              kf: TEXT,   ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 580,  akce: 'zbytky',  sel: '.s7 .s7-zbytky .s7-vynor',  kf: VYNOR,  ms: 700, krivka: 'prichod' },
    { krok: 1, t_ms: 650,  akce: 'popis3',  sel: '.s7 .s7-popis3',            kf: TEXT,   ms: 520, krivka: 'prichod' },
    /* čím pomoct: předěl řešení se nakreslí, pak dva řádky */
    { krok: 1, t_ms: 840,  akce: 'predel',  sel: '.s7 .s7-predel',            kf: KRESBA, ms: 600, krivka: 'kresba' },
    { krok: 1, t_ms: 960,  akce: 'uvod',    sel: '.s7 .s7-pruh-uvod',         kf: TEXT,   ms: 520, krivka: 'prichod' },
    { krok: 1, t_ms: 1030, akce: 'reseni',  sel: '.s7 .s7-pruh-reseni',       kf: TEXT,   ms: 520, krivka: 'prichod' }
  ];

  (window.SNIMKY = window.SNIMKY || {}).s7 = {
    kroky: 1,
    media: [],
    osa: OSA,

    pripravit: function () {},

    vstup: function (krok, ctx) {
      if (krok !== 1) return;
      var K = ctx.K || ZALOHA_K;
      OSA.forEach(function (a) {
        var kf = typeof a.kf === 'string' ? (K[a.kf] || ZALOHA_K[a.kf]) : a.kf;
        ctx.animuj(a.sel, kf, { delay: a.t_ms, duration: a.ms, easing: K[a.krivka] || ZALOHA_K[a.krivka] });
      });
    },

    /* Konečný stav platí v CSS. Animace dokončí engine (finish), tady není co přepisovat. */
    konec: function () {},
    odchod: function () {}
  };
})();
