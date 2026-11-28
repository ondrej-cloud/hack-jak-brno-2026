/* 04 · Dosyta to změří samo. Pod textem běží 3D video stanice (media/svet-stanice.mp4, stejné jako na slajdu 8).
   Vše na stisk (data-kroky="2"), odhalování dělá deck přes data-krok, styly v css/s04-dosyta-zmeri-samo.css:
   4.0 nadpis a video od začátku · 4.1 0 psaní · 4.2 kam jdou data.
   Tady je jen video a okamžitý stav: skok, cesta zpět a tisk = konečný stav kroku bez přechodů, video na posledním snímku.
   Když video chybí, zůstane porcelán a nic nespadne. */
(function () {
  'use strict';
  const s = document.getElementById('s-samo');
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
  const v1 = svet(s.querySelector('.sa-v1')), v2 = svet(s.querySelector('.sa-v2'));
  const data = on => s.classList.toggle('sa-data', on);

  /* cesta zpět o krok: deck už přepnul třídy .je, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('sa-ihned'); s.getBoundingClientRect(); s.classList.remove('sa-ihned'); }

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (e.detail.hned) { v1.naKonec(); v2.naKonec(); data(k >= 2); }
    else {
      if (k >= 2 && krok < 2) { data(true); v1.stop(); if (REDUKCE) v2.naKonec(); else v2.odZacatku(); }
      else if (k < 2 && krok >= 2) { data(false); v2.stop(); v1.naKonec(); }
      if (k < krok) bezPrechodu();
    }
    krok = k;
  });
  s.addEventListener('vstup', e => {
    krok = +(s.dataset.k || 0);
    data(krok >= 2);
    if (e.detail && e.detail.dopredu && !REDUKCE && krok < 2) { v2.naKonec(); v1.odZacatku(); } else { v1.naKonec(); v2.naKonec(); }
  });
  s.addEventListener('odchod', () => { v1.stop(); v2.stop(); });
  s.addEventListener('tisk', () => { v1.naKonec(); v2.naKonec(); });
})();
