/* Slajd 6 · Víme, co vám chutná (Honza). Jeden stav (data-kroky="0"), nic se nekliká.
   Při vstupu dopředu se rozsvítí profil pacienta. Prvky s třídou .pozde přijdou s řečí podle data-cas (ms od vstupu):
   návrh jídla, „rozhoduje terapeut“, kuchyně s grafem a nakonec třetina jídla. Zpět, adresa #6 a tisk: rovnou konečný stav. */
(function () {
  'use strict';
  const s = document.getElementById('s-chut');
  if (!s) return;
  let casovace = [];
  const zrus = () => { casovace.forEach(clearTimeout); casovace = []; };
  const pozde = () => Array.from(s.querySelectorAll('.pozde'));

  function hned() {
    zrus();
    s.classList.add('p6-ihned', 'p6-hotovo');
    pozde().forEach(e => e.classList.add('je'));
    s.getBoundingClientRect();
    requestAnimationFrame(() => s.classList.remove('p6-ihned'));
  }

  s.addEventListener('vstup', e => {
    zrus();
    if (!e.detail || !e.detail.dopredu) { hned(); return; }
    s.classList.remove('p6-hotovo');
    pozde().forEach(el => el.classList.remove('je'));
    s.getBoundingClientRect();
    casovace.push(setTimeout(() => s.classList.add('p6-hotovo'), 60));
    pozde().forEach(el => casovace.push(setTimeout(() => el.classList.add('je'), +(el.dataset.cas || 0))));
  });
  s.addEventListener('odchod', zrus);
  s.addEventListener('tisk', hned);
})();
