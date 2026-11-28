/* Snímek 3 · „Nepřesný zápis = pozdní pomoc.“ · tým TS3
   Konečný stav je v css/s3.css. Tady jsou jen příchody (WAAPI přes ctx.animuj, fill: backwards),
   takže stisk během animace, šipka zpět, tisk i prefers-reduced-motion ukážou rovnou konečný stav.

   Režie podle PLAN.md (s3, rozpor 4): příchod při vstupu, pak klid. Žádná synchronizace s řečí.
     Jedna linka se nakreslí jedním tahem pera (1,3 s) a uzly se objeví přesně ve chvíli, kdy pod ně pero dojede.
     Linka dosedne do 2× (jediné barevné číslo), pak přijde studie pod předělem. Za ≈ 2,6 s obraz stojí.
   Vlna 3 (REZIE2 R2-s3.1): příchod po blocích, ne po řádcích. Blok = jeden pohyb (520 ms, 18 px, prichod):
     co stojí nad linkou, se zvedne, co visí pod linkou, se spustí dolů, obojí ve stejném okamžiku,
     takže se uzel „rozevře“ z linky. 9 pohybů místo vodopádu 29 řádků: tečka, pero, uzel 1, uzel 2,
     vynoření 2×, text u 2×, předěl, studie, šipka studie.
   Varianty (data/nastaveni.js nebo ?klíč=hodnota v URL):
     s3kroky     1 (výchozí, PLAN A: vše při vstupu, 11 stisků)
                 2 (PLAN B: studie na stisk ▸ a řetěz se ztlumí na 40 %, 12 stisků; má přednost před s3studie)
     s3studie    'vstup' (výchozí, PLAN #4: studie hned po řetězu)
                 'cas'   (REZIE2 R2-s3.2: jako s3kroky 2, ale bez stisku: v s3studie_ms se řetěz ztlumí
                          na 40 % a přijde studie; 11 stisků, stisk dřív = konečný stav podle pravidla enginu)
     s3studie_ms 16500 (výchozí; „A když se nutriční podpora…“ začíná při 2,17 slova/s v 17,1 s)
   Časová osa: pole OSA níže (bible kap. 7.7). Časy uzlů se počítají z polohy pera, ladí se jen PERO a odstupy.

   Svět FNUSA (SESTRA-s3, 28. 11., SHOTLIST v5 s3 `s3-dny`): při vstupu hraje přes celé plátno pod textem klip
   video/s3-3d.* (3,0 s, 72 snímků při 24 fps, MODEL): pokoj FNUSA, deska přes lůžko, za 2,25 s proběhnou 2 dny
   a 4 podnosy, pak se svět rozplyne do čisté stránky (konec klipu = konečný stav snímku = dnešní obraz).
   Svět drží jen pod pásem nadpisu (maska zony.py s3), řetěz a studie přijdou až po klipu (posun SVET.ms),
   takže se text a svět nikdy nepřekryjí. Klíč s3svet: '3d' (výchozí, tady) | 'ne' (dosavadní snímek bez světa,
   řetěz hned při vstupu). Varianta s3studie 'cas' má čas od vstupu, ten se neposouvá. */
(function () {
  'use strict';

  // výchozí hodnota klíče s3svet, dokud ho TSK-A nepřidá do data/nastaveni.js (engine čte NASTAVENI až ve start())
  if (window.NASTAVENI && typeof window.NASTAVENI === 'object' && !('s3svet' in window.NASTAVENI)) window.NASTAVENI.s3svet = '3d';
  var SVET = { klip: 's3-3d', ms: 3100 };   // klip 3,0 s + rezerva na rozběh videa: řetěz kreslí až na čisté stránce
  function svetHraje(n) { return !!n && n.s3svet === '3d' && n.video !== 'staticke'; }

  var KRIVKA = {
    prichod: 'cubic-bezier(.16, 1, .3, 1)',
    presun: 'cubic-bezier(.65, 0, .35, 1)',
    kresba: 'cubic-bezier(.45, 0, .2, 1)'
  };
  var KRESBA_BODY = [.45, 0, .2, 1];

  // Pero: tah linky zleva doprava. Okno široké 824 px začíná na x 128 (tečka), hrot šipky do 2× je na x 948
  // (vlna 2: 26 px před „2“, režie s3.3).
  var PERO = { start: 250, delka: 1300, x0: 128, sirka: 824 };
  var T_STUDIE_KROK2 = 120;           // varianta B: start studie od stisku
  var BLOK_MS = 520;                  // jeden blok = jeden pohyb (bible kap. 7: text 520 ms, 18 px)
  var TEXT_2X = 191;                  // blok textu u 2× po startu vynoření (1259 + 191 = 1450 ms, R2-s3.1)
  var STUDIE_BLOK = 141;              // blok studie po startu předělu (1959 + 141 = 2100 ms)
  var STUDIE_SIPKA = 266;             // šipka 10 % → 7 % po startu předělu (2225 ms)
  var STUDIE_CAS_MS = 16500;          // s3studie 'cas': výchozí čas ztlumení řetězu (REZIE2 R2-s3.2)
  var ZTLUMENI_MS = 600;              // bible kap. 7: ztlumení 600 ms

  // „odkud“ stavy (konec je vždy stav v CSS)
  var NAHORU = { opacity: 0, translate: '0 18px' };        // text nad linkou a studie: zvedne se (bible kap. 7)
  var DOLU = { opacity: 0, translate: '0 -18px' };         // text pod linkou: visí z linky, spustí se dolů
  var PROLNUTI = { opacity: 0 };
  var TECKA = { opacity: 0, scale: '0' };
  var PLNE = { opacity: 1 };                               // ztlumení řetězu: z plného krytí do 40 % v CSS
  // vynoření z účaří (režie G6): obal .s3-dvakrat ořízne vše pod účařím, číslo vyjede zespodu, bez průhlednosti.
  // Není to počítadlo, číslo je od začátku celé.
  var VYNOR = { translate: '0 105%' };
  var VYNOR_MS = 700;

  // cubic-bezier: čas → průběh a zpět (kvůli chvíli, kdy pero dojede na danou x)
  function bez(a, b, s) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
  function casProPrubeh(p) {           // p = průběh dráhy (0–1) → podíl času tahu (0–1)
    var lo = 0, hi = 1, s = .5;
    for (var i = 0; i < 40; i++) {     // y(s) roste monotónně, půlení intervalu stačí
      s = (lo + hi) / 2;
      if (bez(KRESBA_BODY[1], KRESBA_BODY[3], s) < p) lo = s; else hi = s;
    }
    return bez(KRESBA_BODY[0], KRESBA_BODY[2], s);
  }
  function peroNaX(x) {                // ms od startu kroku, kdy hrot pera dojede na x (px plátna)
    var p = Math.min(1, Math.max(0, (x - PERO.x0) / PERO.sirka));
    return Math.round(PERO.start + casProPrubeh(p) * PERO.delka);
  }

  function casDvakrat() { return peroNaX(936) - 60; }   // 2×: pero vjíždí do druhého hrotu (x 935–948), 1259 ms
  function casStudieVstup() { return casDvakrat() + 700; }   // předěl studie ve variantě A (1959 ms)

  // blok = jeden pohyb: část nad linkou nahoru, část pod linkou dolů, stejný start, délka i křivka
  function blok(t, akce, nad, pod) {
    var r = [];
    if (nad) r.push({ t_ms: t, akce: akce + '-nad', sel: nad, kf: NAHORU, ms: BLOK_MS, krivka: 'prichod' });
    if (pod) r.push({ t_ms: t, akce: akce + '-pod', sel: pod, kf: DOLU, ms: BLOK_MS, krivka: 'prichod' });
    return r;
  }

  function osaRetezu() {
    var u1 = peroNaX(128) + 50;        // uzel 1: pero právě začalo (300 ms)
    var u2 = peroNaX(540) - 40;        // uzel 2: pero dojíždí do prvního hrotu (x 534), 689 ms
    var u3 = casDvakrat();             // 2× (1259 ms)
    return [
      { t_ms: 150, akce: 'tecka', sel: '.s3-tecka', kf: TECKA, ms: 260, krivka: 'prichod' },
      { t_ms: PERO.start, akce: 'pero-okno', sel: '.s3-okno', kf: { translate: '-' + PERO.sirka + 'px 0' }, ms: PERO.delka, krivka: 'kresba' },
      { t_ms: PERO.start, akce: 'pero-kresba', sel: '.s3-kresba', kf: { translate: PERO.sirka + 'px 0' }, ms: PERO.delka, krivka: 'kresba' }
    ]
      .concat(blok(u1, 'uzel1', '.s3-poradi1, .s3-titul1', '.s3-detail1'))
      .concat(blok(u2, 'uzel2', '.s3-poradi2, .s3-titul2', '.s3-detail2'))
      .concat([{ t_ms: u3, akce: 'dvakrat-vynoreni', sel: '.s3-vynor', kf: VYNOR, ms: VYNOR_MS, krivka: 'prichod' }])
      .concat(blok(u3 + TEXT_2X, 'text-2x', '.s3-popis2x', '.s3-zdroj2x'));
  }

  function osaStudie(t0) {
    return [
      { t_ms: t0, akce: 'predel', sel: '.s3-predel', kf: PROLNUTI, ms: 600, krivka: 'presun' }
    ]
      .concat(blok(t0 + STUDIE_BLOK, 'studie', '.s3-e, .s3-e-popis, .s3-zdroj-e', null))
      .concat([
        { t_ms: t0 + STUDIE_SIPKA, akce: 'studie-sipka-okno', sel: '.s3-e-sipka', kf: { translate: '-96px 0' }, ms: 360, krivka: 'kresba' },
        { t_ms: t0 + STUDIE_SIPKA, akce: 'studie-sipka-kresba', sel: '.s3-e-kresba', kf: { translate: '96px 0' }, ms: 360, krivka: 'kresba' }
      ]);
  }

  function pocetKroku(n) { return n && +n.s3kroky === 2 ? 2 : 1; }
  // kdy přijde studie: 'krok' (s3kroky 2, stisk má přednost), 'cas' (s3studie 'cas'), jinak 'vstup'
  function rezimStudie(n) {
    if (pocetKroku(n) === 2) return 'krok';
    return n && n.s3studie === 'cas' ? 'cas' : 'vstup';
  }
  function casStudie(n) {              // ms od vstupu, kdy se ve variantě 'cas' začne tlumit řetěz
    var ms = n ? +n.s3studie_ms : NaN;
    if (!(ms > 0) || !isFinite(ms)) ms = STUDIE_CAS_MS;
    return Math.max(Math.round(ms), casStudieVstup());   // nikdy dřív, než řetěz stojí
  }

  // Celá osa pro test a ladění: [{krok, t_ms, akce}] (bible kap. 7.7)
  function osa(kroky, n) {
    if (kroky && typeof kroky === 'object') { n = kroky; kroky = pocetKroku(n); }
    var rezim = kroky === 2 ? 'krok' : rezimStudie(n);
    var r = osaRetezu().map(function (a) { a.krok = 1; return a; });
    var ztlum = function (t) { return { t_ms: t, akce: 'ztlumeni', sel: '.s3-retez', kf: PLNE, ms: ZTLUMENI_MS, krivka: 'presun' }; };
    var s;
    if (rezim === 'krok') {
      s = [ztlum(0)].concat(osaStudie(T_STUDIE_KROK2)).map(function (a) { a.krok = 2; return a; });
    } else if (rezim === 'cas') {
      var t = casStudie(n);
      s = [ztlum(t)].concat(osaStudie(t + T_STUDIE_KROK2)).map(function (a) { a.krok = 1; return a; });
    } else {
      s = osaStudie(casStudieVstup()).map(function (a) { a.krok = 1; return a; });
    }
    return r.concat(s);
  }

  // varianta B: značka ▸ v poznámkách řečníka před větou, na kterou přijde studie (slova se nemění)
  function oznacPoznamky(sekce) {
    var a = sekce.querySelector('.poznamky');
    if (!a || a.textContent.indexOf('▸') >= 0) return;
    var w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var i = n.data.indexOf('A když se nutriční');
      if (i >= 0) { n.data = n.data.slice(0, i) + '▸ ' + n.data.slice(i); return; }
    }
  }

  (window.SNIMKY = window.SNIMKY || {}).s3 = {
    kroky: pocetKroku,
    media: ['s3-3d'],
    svet: SVET,
    svetHraje: svetHraje,
    osa: osa,
    pero: PERO,
    rezimStudie: rezimStudie,
    casStudie: casStudie,

    pripravit: function (ctx) {
      var s = ctx.el || document.querySelector('section.s3');
      if (!s) return;
      var k = pocetKroku(ctx.nastaveni);
      s.setAttribute('data-s3kroky', String(k));
      // konečný stav varianty 'cas' (řetěz 40 %, studie plně) drží CSS přes tento atribut
      s.setAttribute('data-s3studie', rezimStudie(ctx.nastaveni) === 'cas' ? 'cas' : 'vstup');
      if (k === 2) oznacPoznamky(s);
    },

    vstup: function (krok, ctx) {
      var n = ctx.nastaveni;
      var svet = krok === 1 && svetHraje(n) && !!ctx.video && !!(ctx.el || document).querySelector('video.klip[data-klip="' + SVET.klip + '"]');
      var klip = svet ? ctx.video(SVET.klip) : null;
      if (ctx.okamzite) { if (klip) klip.hraj(0); return; }   // skok: konečný stav platí v CSS, klip ukáže svůj konec (čistá stránka)
      var K = ctx.K || {};
      var rezim = pocetKroku(n) === 2 ? 'krok' : rezimStudie(n);
      var nRetez = osaRetezu().length;
      var prvni = null;
      osa(pocetKroku(n), n).forEach(function (a, i) {
        if (a.krok !== krok) return;
        // se světem: řetěz (a studie při vstupu) až po klipu; 'cas' a krok 2 mají vlastní čas
        var posun = svet && (i < nRetez || rezim === 'vstup') ? SVET.ms : 0;
        var kf = a.kf === NAHORU && K.textPrichod ? K.textPrichod : a.kf;
        var l = ctx.animuj(a.sel, kf, {
          delay: a.t_ms + posun,
          duration: a.ms,
          easing: (K[a.krivka]) || KRIVKA[a.krivka],
          stagger: a.rozestup || 0
        });
        if (!prvni && l && l[0]) prvni = l[0];
      });
      if (klip) {
        // štítek MODEL, dokud je svět vidět (svět plně f1–54 = 0–2,25 s, rozplynutí f54–72 = 2,25–3,0 s)
        ctx.animuj('.s3-model', [{ opacity: 0, offset: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.72 },
          { opacity: 0, offset: 0.9 }, { opacity: 0, offset: 1 }], { delay: 0, duration: 3000, easing: 'linear' });
        // klip startuje na stejné časové ose jako animace (první vykreslený snímek kroku), jako s4
        if (prvni && prvni.ready) prvni.ready.then(function () { klip.hraj(0); }, function () { /* krok zrušen */ });
        else klip.hraj(0);
      }
    },

    /* Konečný stav platí v CSS. Animace dokončí engine (finish), tady není co přepisovat. */
    konec: function () {},
    odchod: function () {}
  };
})();
