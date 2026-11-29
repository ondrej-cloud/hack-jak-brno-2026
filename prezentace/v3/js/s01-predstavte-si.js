/* 01 · Představte si. Pod textem běží 3D video úvodu (media/svet-uvod.mp4, 7 s, začíná porcelánovou bílou a končí na talíři).
   Vše na stisk (data-kroky="2"), odhalování dělá deck přes data-krok, styly v css/s01-predstavte-si.css:
   1.0 video od začátku · 1.1 ½ „snědl půlku“ · 1.2 28 % bílkovin.
   Tady je jen video a okamžitý stav: skok, cesta zpět a tisk = konečný stav kroku bez přechodů, video na posledním snímku.
   Když video chybí, zůstane porcelán a nic nespadne. */
(function () {
  'use strict';
  const s = document.getElementById('s-uvod');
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
    let odklad = 0;                                                      // rozjezd po prolnutí (jen reakce na stisk, zruší ho další krok)
    const hraj = () => { odklad = 0; const p = v.play(); if (p && p.catch) p.catch(() => {}); };   // chybějící soubor nebo zakázané přehrání: zůstane porcelán
    return {
      odZacatku(t0 = 0, pauza = 0) {
        chci = 'start'; clearTimeout(odklad);
        try { v.pause(); v.currentTime = t0; } catch (e) { /* video chybí */ }
        if (pauza > 0) odklad = setTimeout(hraj, pauza); else hraj();
      },
      naKonec() { chci = 'konec'; clearTimeout(odklad); konec(); },
      stop() { clearTimeout(odklad); try { v.pause(); } catch (e) { /* nic */ } }
    };
  }
  const v1 = svet(s.querySelector('.uv-v1')), v2 = svet(s.querySelector('.uv-v2'));
  /* 1.0 → 1.1: nový klip 1.0 (render kolo 8) končí přesně v póze kamery svet-uvod v 3,7 s, jen s plným talířem.
     Pohled z lůžka se proto prolne na místě, zatímco stojí (V2_PAUZA, prolnutí je v css), a teprve pak se kamera rozjede k talíři. */
  const V2_OD = 3.7, V2_PAUZA = 1000;
  const pov = on => s.classList.toggle('uv-pov', on);

  /* cesta zpět o krok: deck už přepnul třídy .je, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('uv-ihned'); s.getBoundingClientRect(); s.classList.remove('uv-ihned'); }

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (e.detail.hned) { v1.naKonec(); v2.naKonec(); pov(k >= 1); }
    else {
      if (k >= 1 && krok < 1) { pov(true); v1.stop(); if (REDUKCE) v2.naKonec(); else v2.odZacatku(V2_OD, V2_PAUZA); }
      else if (k < 1 && krok >= 1) { pov(false); v2.stop(); v1.naKonec(); }
      if (k < krok) bezPrechodu();
    }
    krok = k;
  });
  s.addEventListener('vstup', e => {
    krok = +(s.dataset.k || 0);
    pov(krok >= 1);
    if (e.detail && e.detail.dopredu && !REDUKCE && krok < 1) { v2.naKonec(); v1.odZacatku(); } else { v1.naKonec(); v2.naKonec(); }
  });
  s.addEventListener('odchod', () => { v1.stop(); v2.stop(); });
  s.addEventListener('tisk', () => { v1.naKonec(); v2.naKonec(); });
})();
