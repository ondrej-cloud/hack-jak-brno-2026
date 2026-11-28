/* Snímek 2 · Nikdo si toho nevšimne (Dan). Bez kroků (v řeči není ▸): všechno jede samo od vstupu pod řečí.
   Obraz: klip „přepis“ (sesterna v noci, sestra čte kartu ½ a přepisuje ji do počítače, 3 s), prolne se do klipu „dny“
   (stejný pokoj, dny se střídají, karta pořád ½, talíř den po dni plnější, 6 s). Po konci zůstane poslední snímek
   jako statická záloha; když video nejde přehrát (Safari v úsporném režimu), je statická záloha vidět hned.
   Časy od vstupu podle řeči: „Ten obrázek (0,4 s) pak někdo čte a přepisuje (1,4 s) do systému (2,4 s).
   S váhou sedí jen v šedesáti procentech (3,4 s) a příjem spíš nadhodnocuje. Na kartě jíte půlku, …“ */
(function () {
  'use strict';
  const s = document.getElementById('s-nikdo-si-nevsimne');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vPrepis = s.querySelector('video.s2-prepis');
  const vDny = s.querySelector('video.s2-dny');
  const kusy = Array.from(s.querySelectorAll('.s2-retez > span'));   // obrázek, →, přepis, →, systém
  const PLAN = [
    [kusy[0], 400], [kusy[1], 1200], [kusy[2], 1400], [kusy[3], 2200], [kusy[4], 2400],
    [s.querySelector('.s2-cislo'), 3400], [s.querySelector('.s2-zdroj'), 3700],
  ].filter(([e]) => e);
  const PRELNUTI = 0.4;            // s před koncem přepisu začne hrát klip dnů a přepis se rozplyne
  const nejde = { prepis: !vPrepis, dny: !vDny };
  let faze = -1;                   // -1 mimo snímek, 0 přepis, 1 dny, 2 konečný stav
  let casovace = [];
  const zrus = () => { casovace.forEach(clearTimeout); casovace = []; };
  const pozdeji = (f, ms) => casovace.push(setTimeout(f, ms));
  const zastav = v => { if (v) { try { v.pause(); } catch (e) { /* nic */ } } };
  const naZacatek = v => { if (v) { try { v.currentTime = 0; } catch (e) { /* metadata ještě nejsou */ } } };

  function bezPrechodu(f) {        // přepnutí tříd bez animace
    s.classList.add('s2-hned');
    f();
    s.getBoundingClientRect();
    s.classList.remove('s2-hned');
  }

  function hraj(v, zaloha) {
    naZacatek(v);
    const p = v.play();
    if (p && p.catch) p.catch(zaloha);
    pozdeji(() => { if (!v.ended && v.currentTime < 0.3 && faze >= 0) zaloha(); }, 2500);   // nerozjelo se: dál
  }

  function naKonec() {
    if (faze < 0) return;
    faze = 2;
    s.classList.add('s2-po-prepisu', 's2-konecny');
  }

  function naDny() {
    if (faze !== 0) return;
    faze = 1;
    s.classList.add('s2-po-prepisu');
    if (nejde.dny) { naKonec(); return; }
    hraj(vDny, () => { if (faze === 1) naKonec(); });
  }

  function spust() {
    zrus();
    faze = 0;
    zastav(vDny);
    naZacatek(vDny);
    bezPrechodu(() => {
      PLAN.forEach(([e]) => e.classList.remove('ukaz'));
      s.classList.remove('s2-po-prepisu', 's2-konecny');
    });
    PLAN.forEach(([e, t]) => pozdeji(() => e.classList.add('ukaz'), t));
    if (nejde.prepis) { bezPrechodu(() => s.classList.add('s2-po-prepisu')); faze = 0; naDny(); return; }
    hraj(vPrepis, () => { if (faze === 0) naDny(); });
  }

  function konecnyStav() {
    zrus();
    zastav(vPrepis);
    zastav(vDny);
    faze = 2;
    bezPrechodu(() => {
      PLAN.forEach(([e]) => e.classList.add('ukaz'));
      s.classList.add('s2-po-prepisu', 's2-konecny');
    });
  }

  function chybaZdroje(v, klic, f) {   // poslední <source> selhal = video nejde načíst
    if (!v) return;
    const zdroje = v.querySelectorAll('source');
    const posledni = zdroje[zdroje.length - 1];
    const nastav = () => { nejde[klic] = true; f(); };
    if (posledni) posledni.addEventListener('error', nastav);
    v.addEventListener('error', nastav);
  }

  if (vPrepis) {
    vPrepis.addEventListener('timeupdate', () => {
      if (faze === 0 && vPrepis.duration && vPrepis.currentTime >= vPrepis.duration - PRELNUTI) naDny();
    });
    vPrepis.addEventListener('ended', naDny);
    chybaZdroje(vPrepis, 'prepis', () => { if (faze === 0) naDny(); });
  }
  if (vDny) {
    vDny.addEventListener('ended', () => { if (faze === 1) naKonec(); });
    chybaZdroje(vDny, 'dny', () => { if (faze === 1) naKonec(); });
  }

  s.addEventListener('vstup', e => { if (e.detail && e.detail.dopredu && !REDUKCE) spust(); else konecnyStav(); });
  s.addEventListener('odchod', () => { zrus(); zastav(vPrepis); zastav(vDny); faze = -1; });
  s.addEventListener('tisk', konecnyStav);
})();
