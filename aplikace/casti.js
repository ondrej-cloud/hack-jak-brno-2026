/* Dosyta · stanice rozdělená na části: na telefonu a tabletu přepínač „Jak to funguje | Poslední podnosy“ (segmentový
   přepínač jako v iOS), vidět je vždy jedna část. Na počítači jsou obě vedle sebe a přepínač je schovaný (vzhled-ios.css).
   3D model si velikost přepočítá sám (ResizeObserver ve stanice3d.js), když se jeho část ukáže. */
(function () {
  'use strict';
  const obr = document.getElementById('obr-stanice');
  if (!obr) return;
  const tlacitka = [...obr.querySelectorAll('.cast-prepinac [data-cast]')];
  function nastav(cast) {
    obr.dataset.cast = cast;
    tlacitka.forEach(b => b.setAttribute('aria-selected', String(b.dataset.cast === cast)));
  }
  tlacitka.forEach(b => b.addEventListener('click', () => nastav(b.dataset.cast)));
  /* šipky vlevo a vpravo mezi záložkami, jako u systémového přepínače */
  obr.querySelector('.cast-prepinac')?.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = tlacitka.findIndex(b => b.dataset.cast === obr.dataset.cast);
    const dalsi = tlacitka[(i + (e.key === 'ArrowRight' ? 1 : tlacitka.length - 1)) % tlacitka.length];
    nastav(dalsi.dataset.cast); dalsi.focus();
  });
  /* po uložení podnosu přepni na seznam, ať je nový řádek hned vidět */
  window.addEventListener('hashchange', () => { if (/^#\/stanice/.test(location.hash) && document.querySelector('#podnosy li.cerstvy')) nastav('podnosy'); });
  nastav('linka');
})();
