/* Snímek 3 · Proč na tom záleží: při vstupu dopředu se pustí klip (pokoj ztmavne, svítí jen talíř) a čísla naskočí sama
   (v řeči není ▸, data-kroky="0"): 2× v 0,5 s, 10 % v 1,7 s, šipka a 7 % v 2,4 s, hotovo do 3,5 s.
   Návrat zpět, skok adresou, omezený pohyb a tisk: hned konečný stav = poslední snímek klipu a všechna čísla.
   Když se video nespustí (Safari v úsporném režimu) nebo chybí, zůstane poslední snímek jako obrázek. */
(function () {
  'use strict';
  const s = document.getElementById('s-proc-na-tom-zalezi');
  if (!s) return;
  const video = s.querySelector('.s03-video');
  const KROKY = [['s03-k1', 500], ['s03-k2', 1700], ['s03-k3', 2400]];
  let casovace = [];

  const zrus = () => { casovace.forEach(clearTimeout); casovace = []; };
  const staticky = ano => s.classList.toggle('s03-staticky', !!ano);
  const zastav = () => { if (video) { try { video.pause(); } catch (e) { /* nic */ } } };

  /* přepnutí tříd bez animace */
  function hned(fn) {
    s.classList.add('s03-hned');
    fn();
    s.getBoundingClientRect();
    s.classList.remove('s03-hned');
  }

  function konecnyStav() {
    zrus();
    zastav();
    hned(() => { KROKY.forEach(([t]) => s.classList.add(t)); staticky(true); });
  }

  function prehraj() {
    zrus();
    hned(() => KROKY.forEach(([t]) => s.classList.remove(t)));
    KROKY.forEach(([t, ms]) => casovace.push(setTimeout(() => s.classList.add(t), ms)));
    if (!video || video.dataset.chyba) { staticky(true); return; }
    staticky(false);
    try { video.currentTime = 0; } catch (e) { /* metadata ještě nejsou, hraje se od začátku stejně */ }
    let p;
    try { p = video.play(); } catch (e) { staticky(true); return; }
    if (p && typeof p.catch === 'function') p.catch(() => staticky(true));
  }

  s.addEventListener('vstup', e => { if (e.detail && e.detail.dopredu) prehraj(); else konecnyStav(); });
  s.addEventListener('odchod', () => { zrus(); zastav(); });
  s.addEventListener('tisk', konecnyStav);

  if (video) {
    /* chyba posledního zdroje = video nejde přehrát vůbec */
    const zdroje = video.querySelectorAll('source');
    const posledni = zdroje[zdroje.length - 1];
    const chyba = () => { video.dataset.chyba = '1'; staticky(true); };
    if (posledni) posledni.addEventListener('error', chyba);
    video.addEventListener('error', chyba);
  }
})();
