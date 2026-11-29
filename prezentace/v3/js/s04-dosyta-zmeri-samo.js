/* 04 · Dosyta to změří samo. Pod textem běží 3D klip stanice (media/pribeh-4-stanice.mp4).
   Vše na stisk (data-kroky="2"), odhalování dělá deck přes data-krok a data-jen-krok, styly a časování v css/s04-dosyta-zmeri-samo.css:
   4.0 nadpis a klip od začátku · 4.1 0 psaní · 4.2 klip doběhne na poslední snímek pod závojem a vyjede 2D rovnice
   fotka + váha = výsledek po složkách.
   Tady je jen klip a displej váhy ve 4.2 (po stisku napočítá 0 → 108 g, pak STABILNÍ).
   Skok, cesta zpět, tisk a omezený pohyb = konečný stav bez přechodů: klip na posledním snímku, displej rovnou 108 g STABILNÍ.
   Když klip chybí, zůstane porcelán a nic nespadne. */
(function () {
  'use strict';
  const s = document.getElementById('s-samo');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* klip ze společného 3D světa: od začátku, nebo rovnou poslední snímek (i když se teprve načítá) */
  function svet(v) {
    let chci = null;
    const konec = () => {
      try { v.pause(); if (v.readyState >= 1 && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.05); } catch (e) { /* klip chybí */ }
    };
    v.addEventListener('loadedmetadata', () => { if (chci === 'konec') konec(); });
    v.addEventListener('loadeddata', () => v.classList.add('nacteno'));
    v.addEventListener('error', () => v.classList.remove('nacteno'));
    return {
      odZacatku() {
        chci = 'start';
        try { v.currentTime = 0; } catch (e) { /* klip chybí */ }
        const p = v.play();
        if (p && p.catch) p.catch(() => {});                              // chybějící soubor nebo zakázané přehrání: zůstane porcelán
      },
      naKonec() { chci = 'konec'; konec(); },
      stop() { try { v.pause(); } catch (e) { /* nic */ } }
    };
  }
  const v1 = svet(s.querySelector('.sa-v1'));

  /* displej váhy ve 4.2: 'nula' (schovaný, připravený), 'vazi' (po 750 ms napočítá 0 → 108 g za 700 ms), 'hotovo' (108 g STABILNÍ) */
  const lcd = s.querySelector('.sa-vaha .lcd'), cislo = lcd && lcd.querySelector('.lcd-cislo');
  const CIL = 108, ZPOZDENI = 750, TRVANI = 700;
  let snimek = 0;
  function vaha(stav) {
    cancelAnimationFrame(snimek); snimek = 0;
    if (!cislo) return;
    if (stav === 'hotovo') { cislo.textContent = CIL; lcd.classList.add('stabilni'); return; }
    cislo.textContent = '0'; lcd.classList.remove('stabilni');
    if (stav !== 'vazi') return;
    const t0 = performance.now() + ZPOZDENI;
    const tik = t => {
      const u = Math.max(0, Math.min(1, (t - t0) / TRVANI));
      cislo.textContent = Math.round(CIL * (1 - Math.pow(1 - u, 3)));
      if (u < 1) snimek = requestAnimationFrame(tik); else { snimek = 0; lcd.classList.add('stabilni'); }
    };
    snimek = requestAnimationFrame(tik);
  }

  /* cesta zpět o krok: deck už přepnul třídy .je, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('sa-ihned'); s.getBoundingClientRect(); s.classList.remove('sa-ihned'); }

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (e.detail.hned) { v1.naKonec(); vaha(k >= 2 ? 'hotovo' : 'nula'); }
    else {
      if (k >= 2 && krok < 2) vaha(REDUKCE ? 'hotovo' : 'vazi');           // klip stanice nechá doběhnout, skončí na posledním snímku pod závojem
      else if (k < 2 && krok >= 2) { vaha('nula'); v1.naKonec(); }
      if (k < krok) bezPrechodu();
    }
    krok = k;
  });
  s.addEventListener('vstup', e => {
    krok = +(s.dataset.k || 0);
    vaha(krok >= 2 ? 'hotovo' : 'nula');
    if (e.detail && e.detail.dopredu && !REDUKCE && krok < 2) v1.odZacatku(); else v1.naKonec();
  });
  s.addEventListener('odchod', () => { v1.stop(); vaha(krok >= 2 ? 'hotovo' : 'nula'); });
  s.addEventListener('tisk', () => { v1.naKonec(); vaha('hotovo'); });
})();
