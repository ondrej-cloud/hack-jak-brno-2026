/* 02 · Nikdo si toho nevšimne. Vše na stisk (data-kroky="3"), odhalování dělá deck přes data-krok a pohyb CSS přechody:
   2.0 nadpis · 2.1 karta sestry (šrafy půlky se dokreslí) · 2.2 obrázek → přepis → systém · 2.3 61 %.
   Tady je jen okamžitý stav při cestě zpět o krok (skok a tisk řeší deck a třída .hned). */
(function () {
  'use strict';
  const s = document.getElementById('s-nikdo');
  if (!s) return;
  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (!e.detail.hned && k < krok) { s.classList.add('ni-ihned'); s.getBoundingClientRect(); s.classList.remove('ni-ihned'); }
    krok = k;
  });
})();

/* 2.0 Danův klip pod textem: přehraje se při vstupu dopředu, od 2.1 se ztlumí; skok, zpět a tisk = poslední snímek */
(function () {
  'use strict';
  const s = document.getElementById('s-nikdo');
  const v = s && s.querySelector('.ni-video');
  if (!v) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let chciKonec = false;
  const konec = () => { try { v.pause(); if (v.readyState >= 1 && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.05); } catch (e) { /* chybí */ } };
  v.addEventListener('loadedmetadata', () => { if (chciKonec) konec(); });
  v.addEventListener('loadeddata', () => v.classList.add('nacteno'));
  v.addEventListener('error', () => v.classList.remove('nacteno'));
  const ztlum = k => s.classList.toggle('ni-ztlum', k >= 1);
  s.addEventListener('vstup', e => {
    const k = +(s.dataset.k || 0); ztlum(k);
    if (e.detail && e.detail.dopredu && !REDUKCE && k === 0) {
      chciKonec = false;
      try { v.currentTime = 0; } catch (er) { /* chybí */ }
      const p = v.play(); if (p && p.catch) p.catch(() => {});
    } else { chciKonec = true; konec(); }
  });
  s.addEventListener('krok', e => { ztlum(e.detail.k); if (e.detail.hned) { chciKonec = true; konec(); } });
  s.addEventListener('odchod', () => { try { v.pause(); } catch (e) { /* nic */ } });
})();
