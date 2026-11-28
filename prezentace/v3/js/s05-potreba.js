/* Slajd 5 · Víme, co potřebujete (Honza). Jeden stav (data-kroky="0"), nic se nekliká.
   Při vstupu dopředu: rozsvítí se obrazovka aplikace, kruhy se nakreslí do svého podílu cíle, sloupce pěti dní vyrostou pod rysku 75 %.
   Prvky s třídou .pozde přijdou s řečí podle data-cas (ms od vstupu): upozornění terapeutovi na „Když pět dní po sobě…“.
   Zpět, adresa #5 a tisk: rovnou konečný stav. Časy se ladí v data-cas v slajdy/05-potreba.html. */
(function () {
  'use strict';
  const s = document.getElementById('s-potreba');
  if (!s) return;
  let casovace = [];
  const zrus = () => { casovace.forEach(clearTimeout); casovace = []; };
  const pozde = () => Array.from(s.querySelectorAll('.pozde'));

  function hned() {
    zrus();
    s.classList.add('p5-ihned', 'p5-hotovo');
    pozde().forEach(e => e.classList.add('je'));
    s.getBoundingClientRect();
    requestAnimationFrame(() => s.classList.remove('p5-ihned'));
  }

  s.addEventListener('vstup', e => {
    zrus();
    if (!e.detail || !e.detail.dopredu) { hned(); return; }
    s.classList.remove('p5-hotovo');
    pozde().forEach(el => el.classList.remove('je'));
    s.getBoundingClientRect();
    casovace.push(setTimeout(() => s.classList.add('p5-hotovo'), 60));
    pozde().forEach(el => casovace.push(setTimeout(() => el.classList.add('je'), +(el.dataset.cas || 0))));
  });
  s.addEventListener('odchod', zrus);
  s.addEventListener('tisk', hned);
})();
