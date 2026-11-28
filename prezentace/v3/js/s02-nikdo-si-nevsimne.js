/* 02 · Nikdo si toho nevšimne. Vše na stisk (data-kroky="3"), odhalování dělá deck přes data-krok a pohyb CSS přechody:
   2.0 nadpis · 2.1 karta sestry (šrafy půlky se dokreslí) · 2.2 obrázek → přepis → systém · 2.3 61 %.
   Tady je jen okamžitý stav při cestě zpět o krok (skok a tisk řeší deck a třída .hned). */
(function () {
  'use strict';
  const s = document.getElementById('s-nikdo');
  if (!s) return;
  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (!e.detail.hned && k < krok) { s.classList.add('ni-ihned'); s.getBoundingClientRect(); s.classList.remove('ni-ihned'); }
    krok = k;
  });
})();
