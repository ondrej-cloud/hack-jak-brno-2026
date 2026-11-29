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

/* Karta pacienta: na telefonu a tabletu přepínač Dnes | Zítra | Týden pod souhrnem dneška (souhrn s kruhy zůstává vidět vždy).
   app.js kartu při každém otevření přepisuje, proto se přepínač vkládá znovu po každém vykreslení (MutationObserver).
   Vybraná část zůstává i po přepnutí na jiného pacienta. Na počítači jsou části pod sebou a přepínač je schovaný. */
(function () {
  'use strict';
  const obr = document.getElementById('obr-pacient');
  if (!obr) return;
  const CASTI = { 'h-udelat': 'dnes', 'h-jidla': 'dnes', 'h-zitra': 'zitra', 'h-tyden': 'tyden' };
  const NAZVY = [['dnes', 'Dnes'], ['zitra', 'Zítra'], ['tyden', 'Týden']];
  let vybrana = 'dnes';
  function nastav(cast, prep) {
    vybrana = cast; obr.dataset.cast = cast;
    prep.querySelectorAll('[data-cast]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.cast === cast)));
  }
  function oznac() {
    const karta = obr.querySelector('.hlavni-karta');
    if (!karta || obr.querySelector('.cast-prepinac')) return;
    obr.querySelectorAll('section.sekce[aria-labelledby]').forEach(s => {
      const c = CASTI[s.getAttribute('aria-labelledby')];
      if (c) s.dataset.cast = c;
    });
    const prep = document.createElement('div');
    prep.className = 'cast-prepinac cast-pacient';
    prep.setAttribute('role', 'tablist');
    prep.setAttribute('aria-label', 'Části karty pacienta');
    prep.innerHTML = NAZVY.map(([k, t]) => `<button type="button" role="tab" data-cast="${k}" aria-selected="${k === vybrana}">${t}</button>`).join('');
    karta.after(prep);
    prep.addEventListener('click', e => { const b = e.target.closest('[data-cast]'); if (b) nastav(b.dataset.cast, prep); });
    prep.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const i = NAZVY.findIndex(([k]) => k === vybrana);
      const k = NAZVY[(i + (e.key === 'ArrowRight' ? 1 : NAZVY.length - 1)) % NAZVY.length][0];
      nastav(k, prep); prep.querySelector(`[data-cast="${k}"]`).focus();
    });
    nastav(vybrana, prep);
  }
  new MutationObserver(oznac).observe(obr, { childList: true });
  oznac();
})();
