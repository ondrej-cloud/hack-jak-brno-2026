/* Snímek 7 · „Každé číslo má adresáta.“ · port 28. 11. (slajd týmu 7)
   Konečný stav je v css/s7.css. Tady jsou jen příchody (WAAPI přes ctx.animuj, fill: backwards), takže stisk během
   animace, šipka zpět, tisk i prefers-reduced-motion ukážou rovnou konečný stav. Jeden krok, nic ve smyčce, žádné počítadlo.
   Tichý příchod jako s2: štítek a nadpis přijdou se střihem, obsah sloupců až po prolnutí (od 300 ms), hodnoty
   se vynoří z účaří (700 ms, bez průhlednosti), popisy přijdou jako text, nakonec se nakreslí předěl řešení.
   Po ≈ 1,6 s obraz stojí.
   3D (SESTRA-s7, 28. 11.): NASTAVENI.s7svet = '3d' (výchozí) spustí s krokem klip s7-3d (3,0 s, jednou, pod textem):
   diorámy adresátů se pod pásem nadpisu rozplynou do vlysu vpravo dole. Celá vlna obsahu (sloupce, předěl, řádky
   řešení) se posune o POSUN_3D = 2 500 ms (SHOTLIST s7: vlna od 2,8 s) a řádek zdroje přijde s ní (do té doby leží
   pod ním svět). Konečný stav = konec klipu (engine .klip-konec). 'typo' = stav před 3D (bez klipu, původní časy). */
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
  var KLIP = 's7-3d';
  var POSUN_3D = 2500;                                    /* vlna 300 → 2 800 ms, klip trvá 3 000 ms */
  /* v režimu 3D navíc řádek zdroje (ve 'typo' stojí od vstupu) a štítek MODEL: přijdou po předělu, jako text */
  var ZDROJ_3D = [
    { krok: 1, t_ms: 1100, akce: 'zdroj', sel: '.s7 .zdroj', kf: TEXT, ms: 520, krivka: 'prichod' },
    /* štítek MODEL (jen 3D) stojí pod vlysem na účaří zdroje; během klipu by ležel přes svět, proto až s ním (jako s1) */
    { krok: 1, t_ms: 1100, akce: 'model', sel: '.s7 .s7-svet-stitek', kf: TEXT, ms: 520, krivka: 'prichod' }
  ];
  function rezim(ctx) {
    var n = (ctx && ctx.nastaveni) || window.NASTAVENI || {};
    return n.s7svet === 'typo' ? 'typo' : '3d';   /* výchozí '3d' (klíč v nastaveni.js zatím chybí, požadavek TSK-A 10:58) */
  }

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
    media: [KLIP],
    osa: OSA,

    pripravit: function (ctx) {
      var el = (ctx && ctx.el) || document.querySelector('.s7');
      if (el) el.classList.toggle('s7-3d', rezim(ctx) === '3d');
    },

    vstup: function (krok, ctx) {
      if (krok !== 1) return;
      var K = ctx.K || ZALOHA_K;
      var svet = rezim(ctx) === '3d';
      if (ctx.el) ctx.el.classList.toggle('s7-3d', svet);
      if (svet && ctx.video) ctx.video(KLIP).hraj(0);
      var posun = svet ? POSUN_3D : 0;
      (svet ? OSA.concat(ZDROJ_3D) : OSA).forEach(function (a) {
        var kf = typeof a.kf === 'string' ? (K[a.kf] || ZALOHA_K[a.kf]) : a.kf;
        ctx.animuj(a.sel, kf, { delay: a.t_ms + posun, duration: a.ms, easing: K[a.krivka] || ZALOHA_K[a.krivka] });
      });
    },

    /* Konečný stav platí v CSS. Animace dokončí engine (finish), tady není co přepisovat. */
    konec: function () {},
    odchod: function () {}
  };
})();
