/* 08 · Jak to děláme (Ondra). Pod textem běží 3D video stanice (media/svet-stanice.mp4).
   Vstup dopředu: video od začátku; štítky přicházejí s řečí „3D kamera“ (1 s), „váha“ (2,6 s), „InterSystems IRIS“ (6 s).
   Krok 1 (stisk): nadpis a štítky odejdou, přijde obří věta (to dělá deck přes data-krok a data-jen-krok).
   Skok, cesta zpět a tisk: video na posledním snímku, štítky hned vidět. Když video chybí, zůstane porcelán a nic nespadne. */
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

  const STITKY = [['.jak-st-kamera', 1000], ['.jak-st-vaha', 2600], ['.jak-st-iris', 6000]];
  let animace = [];
  const zrus = () => { animace.forEach(a => a.cancel()); animace = []; };
  function stitky(rychle) {
    zrus();
    STITKY.forEach(([sel, t]) => {
      const st = s.querySelector(sel);
      animace.push(st.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
        { delay: t, duration: 500, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' }));
      animace.push(st.querySelector('i').animate([{ transform: 'scaleY(0)' }, { transform: 'none' }],
        { delay: t, duration: 450, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' }));
    });
    if (rychle || REDUKCE) animace.forEach(a => a.finish());
  }
  s.querySelectorAll('.jak-stitek i').forEach(i => { i.style.transformOrigin = i.parentElement.classList.contains('dolu') ? '50% 0' : '50% 100%'; });

  /* skok: všechno hned; stisk do kroku 1 nebo zpět do kroku 0: štítky, které ještě nepřišly, se dokončí (zpátky jsou vidět všechny) */
  s.addEventListener('krok', e => {
    if (e.detail.hned) { stitky(true); video.naKonec(); }
    else animace.forEach(a => a.finish());
  });
  s.addEventListener('vstup', e => {
    if (e.detail && e.detail.dopredu && !REDUKCE) { stitky(false); video.odZacatku(); }
    else { stitky(true); video.naKonec(); }
  });
  s.addEventListener('odchod', () => { animace.forEach(a => a.finish()); video.stop(); });
  s.addEventListener('tisk', () => { stitky(true); video.naKonec(); });
})();
