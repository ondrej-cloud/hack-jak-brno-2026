/* 08 · Jak to děláme (Ondra). Pod textem běží 3D video stanice (media/svet-stanice.mp4).
   Vše na stisk (data-kroky="4"), odhalování dělá deck přes data-jen-krok a data-krok, styly v css/s08-jak.css:
   8.0 nadpis a video od začátku · 8.1 štítek 3D kamera · 8.2 štítek váha · 8.3 štítek InterSystems IRIS · 8.4 obří věta.
   Tady je jen video a okamžitý stav: skok, cesta zpět a tisk = konečný stav kroku bez přechodů, video na posledním snímku.
   Když video chybí, zůstane porcelán a nic nespadne. */
(function () {
  'use strict';
  const s = document.getElementById('s-jak');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  /* cesta zpět o krok: deck už přepnul třídy .je, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('jak-ihned'); s.getBoundingClientRect(); s.classList.remove('jak-ihned'); }

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (e.detail.hned) video.naKonec();
    else if (k < krok) bezPrechodu();
    krok = k;
  });
  s.addEventListener('vstup', e => {
    krok = +(s.dataset.k || 0);
    if (e.detail && e.detail.dopredu && !REDUKCE) video.odZacatku(); else video.naKonec();
  });
  s.addEventListener('odchod', () => video.stop());
  s.addEventListener('tisk', () => video.naKonec());
})();
