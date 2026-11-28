/* 03 · Proč na tom záleží. Vše na stisk (data-kroky="2"), odhalování dělá deck přes data-krok:
   3.0 nadpis · 3.1 2× a talíř snědený na ¼ · 3.2 10 % → 7 %.
   Tady je jen okamžitý stav při cestě zpět o krok (skok a tisk řeší deck a třída .hned). */
(function () {
  'use strict';
  const s = document.getElementById('s-proc');
  if (!s) return;
  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (!e.detail.hned && k < krok) { s.classList.add('pr-ihned'); s.getBoundingClientRect(); s.classList.remove('pr-ihned'); }
    krok = k;
  });
})();
