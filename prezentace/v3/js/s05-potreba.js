/* 05 · Víme, co potřebujete (Honza). Všechno na stisk (data-kroky="3"), nic podle času. Kroky odkrývá deck (.je na data-krok),
   pohyb (talíře po pásu, oblouky, sloupce) je v css/s05-potreba.css a běží jen jako reakce na stisk.
   5.3 dopředu: lísteček se vytiskne ze štěrbiny a spadne na bodec (třída .p5-tiskne jen na dobu animace).
   Skok, adresa, tisk: deck nastaví .hned, prvky .po-kroku jsou hned v konečném stavu. Cesta zpět o krok: taky bez přechodů. */
(function () {
  'use strict';
  const s = document.getElementById('s-potreba');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const alarm = s.querySelector('.p5-alarm'), tisk = s.querySelector('.p5-tisk');
  const dotisknuto = () => alarm.classList.remove('p5-tiskne');
  tisk.addEventListener('animationend', e => { if (e.target === tisk) dotisknuto(); });

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (k === 3 && krok === 2 && !e.detail.hned && !REDUKCE) {
      dotisknuto();
      alarm.getBoundingClientRect();
      alarm.classList.add('p5-tiskne');
    } else if (k !== krok) dotisknuto();
    if (!e.detail.hned && k < krok) {
      s.classList.add('p5-ihned');
      s.getBoundingClientRect();
      requestAnimationFrame(() => s.classList.remove('p5-ihned'));
    }
    krok = k;
  });
  s.addEventListener('odchod', dotisknuto);
})();
