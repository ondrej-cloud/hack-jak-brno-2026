/* 05 · Víme, co potřebujete (Honza). Všechno na stisk (data-kroky="3"), nic podle času. Kroky odkrývá deck (.je na data-krok),
   pohyb (oblouky na talířích, sloupce, tisk lístečku) je v css/s05-potreba.css a běží jen jako reakce na stisk.
   Skok, adresa, tisk: deck nastaví .hned, prvky .po-kroku jsou hned v konečném stavu. Cesta zpět o krok: taky bez přechodů. */
(function () {
  'use strict';
  const s = document.getElementById('s-potreba');
  if (!s) return;
  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (!e.detail.hned && k < krok) {
      s.classList.add('p5-ihned');
      s.getBoundingClientRect();
      requestAnimationFrame(() => s.classList.remove('p5-ihned'));
    }
    krok = k;
  });
})();
