/* 10 · Snědl půlku? Teď to víme. (Ondra). Pod textem běží 3D video konce (media/svet-konec.mp4), konec dělá video.
   Bez kliknutí, texty podle řeči (Web Animations, přehraje se jednou a obraz stojí):
   0,25 s „až 1,5×“ · 3 s nadpis · 5,6 s pilot · 10,5 s tým · 11,2 s nápis Dosyta jako poslední.
   Skok, cesta zpět, tisk a omezený pohyb: všechno hned vidět, video na posledním snímku. Když video chybí, zůstane porcelán. */
(function () {
  'use strict';
  const s = document.getElementById('s-konec');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VEN = 'cubic-bezier(0.16, 1, 0.3, 1)';

  /* video ze společného 3D světa: od začátku, nebo rovnou poslední snímek (i když se teprve načítá) */
  function svet(v) {
    let chci = null;
    const konec = () => {
      try { v.pause(); if (v.readyState >= 1 && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.05); } catch (e) { /* video chybí */ }
    };
    v.addEventListener('loadedmetadata', () => { if (chci === 'konec') konec(); });
    v.addEventListener('loadeddata', () => v.classList.add('nacteno'));
    v.addEventListener('error', () => v.classList.remove('nacteno'));
    return {
      odZacatku() {
        chci = 'start';
        try { v.currentTime = 0; } catch (e) { /* video chybí */ }
        const p = v.play();
        if (p && p.catch) p.catch(() => {});                              // chybějící soubor nebo zakázané přehrání: zůstane porcelán
      },
      naKonec() { chci = 'konec'; konec(); },
      stop() { try { v.pause(); } catch (e) { /* nic */ } }
    };
  }
  const video = svet(s.querySelector('.svet-video'));

  const CASY = [['.ko-cislo', 250, 18], ['.ko-nadpis', 3000, 18], ['.ko-pilot', 5600, 14], ['.ko-tym', 10500, 12], ['.ko-dosyta', 11200, 22]];
  let animace = [];
  function prehraj(rychle) {
    animace.forEach(a => a.cancel()); animace = [];
    CASY.forEach(([sel, t, posun]) => animace.push(s.querySelector(sel).animate(
      [{ opacity: 0, transform: `translateY(${posun}px)` }, { opacity: 1, transform: 'none' }],
      { delay: t, duration: sel === '.ko-dosyta' ? 900 : 700, easing: VEN, fill: 'backwards' })));
    if (rychle || REDUKCE) animace.forEach(a => a.finish());
  }

  s.addEventListener('vstup', e => {
    if (e.detail && e.detail.dopredu && !REDUKCE) { prehraj(false); video.odZacatku(); }
    else { prehraj(true); video.naKonec(); }
  });
  s.addEventListener('odchod', () => { animace.forEach(a => a.finish()); video.stop(); });
  s.addEventListener('tisk', () => { prehraj(true); video.naKonec(); });
})();
