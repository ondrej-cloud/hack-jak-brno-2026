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
  if (location.protocol === 'file:') { hotovo = seznam.length; ukaz(); return; }
  ukaz();

  /* nejdřív hlavní slajdy (4 souběžně), pak zálohy potichu */
  const fronta = seznam.map(u => [u, true]).concat(zbytek.map(u => [u, false]));
  let i = 0;
  function dalsi() {
    if (i >= fronta.length) return;
    const [u, jeHlavni] = fronta[i++];
    fetch(u, { cache: 'force-cache' })
      .then(r => (r.ok ? r.blob() : null))
      .catch(() => { if (jeHlavni) chyby++; })
      .finally(() => { if (jeHlavni) { hotovo++; ukaz(); } dalsi(); });
  }
  for (let k = 0; k < 4; k++) dalsi();
})();
