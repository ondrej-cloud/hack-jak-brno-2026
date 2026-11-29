/* 00 · Start: přednačte do mezipaměti prohlížeče všechna média hlavních slajdů (videa, obrázky, JSON s polohami a snímky,
   které si slajdy dotahují samy ze skriptů), ukáže průběh a pak „Připraveno · mezerník“. Slajd 1 spustí až stisk (deck),
   klip pak běží od začátku. Zálohy 90+ se dotahují potichu po hlavních slajdech. Chybějící nepovinný soubor (404) nevadí.
   Otevřeno ze souboru (file://) fetch nejde, ale soubory jsou na disku: hned „Připraveno“. */
(function () {
  'use strict';
  const s = document.getElementById('s-start');
  if (!s) return;
  const pruh = s.querySelector('.st-pruh'), text = s.querySelector('.st-text');

  const hlavni = new Set(), zalohy = new Set();
  document.querySelectorAll('.slajd').forEach(sekce => {
    const cil = sekce.hasAttribute('data-zaloha') ? zalohy : hlavni;
    sekce.querySelectorAll('video[src], video source[src], img[src], [poster]').forEach(e => {
      ['src', 'poster'].forEach(a => { const u = e.getAttribute(a); if (u && !u.startsWith('data:')) cil.add(u); });
    });
  });
  /* média, která si slajdy načítají až ve skriptu nebo v CSS (seznam podle js/*.js a css/*.css) */
  ['media/hero-podnos.png', 'media/hero-rez.json', 'media/hero-tablet.json', 'media/konec-teply.jpg', 'media/pribeh-4-stanice.json',
    'media/s05-dnes.jpg', 'media/s05-dnes.json', 'media/s05-prichod.mp4', 'media/s05-talir-prazdny.json', 'media/s05-talir-prazdny.png',
    'media/s05-tyden.jpg', 'media/s05-tyden.json', 'media/s05-tyden.mp4', 'media/s06-kuchyne.jpg', 'media/s06-kuchyne.mp4',
    'media/s06-podnosy.json', 'media/s07-stul.json', 'media/s07-vaha-displej.json', 'media/s09-stanice.jpg']
    .forEach(u => hlavni.add(u));
  for (let n = 0; n <= 11; n++) hlavni.add('media/s06-talir-' + String(n).padStart(2, '0') + '.png');
  for (let n = 0; n <= 7; n++) hlavni.add('media/s06-servirovani-' + String(n).padStart(2, '0') + '.png');
  hlavni.forEach(u => zalohy.delete(u));
  const seznam = [...hlavni], zbytek = [...zalohy];

  let hotovo = 0, chyby = 0;
  function ukaz() {
    pruh.style.setProperty('--podil', seznam.length ? hotovo / seznam.length : 1);
    if (hotovo >= seznam.length) {
      s.classList.add('st-hotovo');
      text.textContent = chyby ? `Připraveno · mezerník (${chyby} soubor${chyby === 1 ? '' : 'ů'} se nenačetl${chyby === 1 ? '' : 'o'})` : 'Připraveno · mezerník';
    } else {
      text.textContent = `Načítám videa a obrázky ${hotovo} / ${seznam.length}`;
    }
  }
  /* videa mají v HTML preload="none", aby se nestahovala dvakrát (přehrávač + tohle přednačtení). Bez sítě (file://)
     nebo když se soubor nestáhne, dostane přehrávač zpátky preload="auto" a načte si video sám. */
  const samo = u => document.querySelectorAll('video').forEach(v => { if (!u || v.getAttribute('src') === u) { v.preload = 'auto'; try { v.load(); } catch (e) {} } });
  if (location.protocol === 'file:') { samo(); hotovo = seznam.length; ukaz(); return; }
  ukaz();

  /* Videa se stáhnou CELÁ do paměti a přehrávač dostane hotový soubor (blob:), ne adresu na síti. Dřív se jen předehřála
     mezipaměť a <video> si pak tahal soubor znovu po kouscích; když se to zaseklo, video zůstalo prázdné a pomohl až refresh.
     Teď je „Připraveno“, až když je každé video hlavních slajdů v paměti a přehrávač hlásí, že ho umí přehrát.
     Video, kterému skript slajdu nastaví src až později (s05, s06), se přepne taky (MutationObserver). */
  const VIDEA = new Map();                                  // adresa → blob: URL
  const jeVideo = u => /\.(mp4|webm|mov)$/i.test(u);
  function nastav(v, b) {
    if (!v.paused && v.currentTime > 0) return;             // právě hraje: nechat být
    v.src = b;
    try { v.load(); } catch (e) { /* nic */ }
  }
  function prepni(u, b) {
    document.querySelectorAll('video').forEach(v => {
      if (v.getAttribute('src') === u) nastav(v, b);
      v.querySelectorAll('source').forEach(z => { if (z.getAttribute('src') === u) { z.src = b; try { v.load(); } catch (e) {} } });
    });
  }
  new MutationObserver(zmeny => {
    for (const z of zmeny) {
      const uzly = z.type === 'attributes' ? [z.target] : [...z.addedNodes];
      uzly.forEach(n => {
        if (n.nodeType !== 1) return;
        const v = n.matches('video') ? [n] : [...n.querySelectorAll('video')];
        v.forEach(x => { const b = VIDEA.get(x.getAttribute('src')); if (b) nastav(x, b); });
      });
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });

  const pockej = ms => new Promise(r => setTimeout(r, ms));
  async function stahni(u) {                                // 3 pokusy, 404 = nepovinný soubor
    for (let k = 0; k < 3; k++) {
      try {
        const r = await fetch(u, { cache: 'force-cache' });
        if (r.ok) return await r.blob();
        if (r.status === 404) return null;
      } catch (e) { /* síť: zkusit znovu */ }
      await pockej(700 * (k + 1));
    }
    throw new Error('nenačteno: ' + u);
  }
  function pripravene(u) {                                  // počkat, až přehrávač video umí pustit (nejvýš 6 s)
    const v = [...document.querySelectorAll('video')].filter(x => VIDEA.get(u) && x.src === VIDEA.get(u));
    return Promise.all(v.map(x => x.readyState >= 3 ? null : new Promise(ok => {
      const hotovo = () => { clearTimeout(t); ok(); };
      const t = setTimeout(ok, 6000);
      x.addEventListener('canplaythrough', hotovo, { once: true });
      x.addEventListener('loadeddata', hotovo, { once: true });
    })));
  }
  async function nacti(u) {
    const blob = await stahni(u);
    if (blob && jeVideo(u)) {
      const b = URL.createObjectURL(blob);
      VIDEA.set(u, b);
      prepni(u, b);
      await pripravene(u);
    }
  }

  /* první a poslední video jako první, pak ostatní hlavní slajdy (4 souběžně), pak zálohy potichu */
  const PRVNI = ['media/pribeh-1-prinasi.mp4', 'media/svet-uvod.mp4', 'media/konec-teply.mp4'];
  seznam.sort((x, y) => (PRVNI.includes(y) ? 1 : 0) - (PRVNI.includes(x) ? 1 : 0));
  const fronta = seznam.map(u => [u, true]).concat(zbytek.map(u => [u, false]));
  let i = 0;
  function dalsi() {
    if (i >= fronta.length) return;
    const [u, jeHlavni] = fronta[i++];
    nacti(u)
      .catch(() => { if (jeHlavni) chyby++; if (jeVideo(u)) samo(u); })
      .finally(() => { if (jeHlavni) { hotovo++; ukaz(); } dalsi(); });
  }
  for (let k = 0; k < 4; k++) dalsi();
})();
