/* 03 · Proč na tom záleží. Vše na stisk (data-kroky="2"), odhalování dělá deck přes data-krok, pohyb je v css:
   3.0 nadpis nad stolem · 3.1 talíře přijedou, lístečky s pruhy rizika, 2× · 3.2 karta se 100 pacienty, 10 % → 7 %.
   Tady je jen předdekódování renderů (ať talíř při příjezdu neprobleskne) a okamžitý stav při cestě zpět o krok
   (skok a tisk řeší deck a třída .hned). */
(function () {
  'use strict';
  const s = document.getElementById('s-proc');
  if (!s) return;
  s.querySelectorAll('.pr-stul, .pr-img').forEach(im => { if (im.decode) im.decode().catch(() => {}); });
  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (!e.detail.hned && k < krok) { s.classList.add('pr-ihned'); s.getBoundingClientRect(); s.classList.remove('pr-ihned'); }
    krok = k;
  });
})();
