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

/* Danovy klipy pod textem: 2.0 odnáší podnos, 2.1 kreslí do karty (přehraje se na stisk), od 2.2 ztlumené.
   Skok, cesta zpět a tisk = poslední snímky. */
(function () {
  'use strict';
  const s = document.getElementById('s-nikdo');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function klip(v) {
    let chciKonec = false;
    const konec = () => { try { v.pause(); if (v.readyState >= 1 && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.05); } catch (e) { /* chybí */ } };
    v.addEventListener('loadedmetadata', () => { if (chciKonec) konec(); });
    v.addEventListener('loadeddata', () => v.classList.add('nacteno'));
    v.addEventListener('error', () => v.classList.remove('nacteno'));
    return {
      hraj() { chciKonec = false; try { v.currentTime = 0; } catch (e) { /* chybí */ } const p = v.play(); if (p && p.catch) p.catch(() => {}); },
      naKonec() { chciKonec = true; konec(); },
      stop() { try { v.pause(); } catch (e) { /* nic */ } }
    };
  }
  const v1 = s.querySelector('.ni-video:not(.ni-video2)'), v2 = s.querySelector('.ni-video2');
  if (!v1 || !v2) return;
  const k1 = klip(v1), k2 = klip(v2);
  const stav = k => { s.classList.toggle('ni-papir', k >= 1); s.classList.toggle('ni-ztlum', k >= 2); };
  let krok = 0;
  /* 1 → 2: oddálení z talíře (css .ni-z-uvodu / .ni-jede); úklid tříd, jakmile je hotovo, nebo při dalším kroku či odchodu */
  let casy = [];
  const uklid = () => { casy.forEach(clearTimeout); casy = []; s.classList.remove('ni-z-uvodu', 'ni-jede'); };
  s.addEventListener('vstup', e => {
    krok = +(s.dataset.k || 0); stav(krok); uklid();
    if (e.detail && e.detail.dopredu && !REDUKCE && krok === 0) {
      s.classList.add('ni-z-uvodu'); k2.naKonec(); k1.hraj();
      casy.push(setTimeout(() => { s.getBoundingClientRect(); s.classList.add('ni-jede'); }, 480));
      casy.push(setTimeout(uklid, 480 + 2300));
    } else { k1.naKonec(); k2.naKonec(); }
  });
  s.addEventListener('krok', e => {
    const k = e.detail.k; stav(k); uklid();
    if (e.detail.hned || REDUKCE) { k1.naKonec(); k2.naKonec(); }
    else if (k === 1 && krok === 0) { k1.stop(); k2.hraj(); }
    else if (k < krok) { k1.naKonec(); k2.naKonec(); }
    krok = k;
  });
  s.addEventListener('odchod', () => { uklid(); k1.stop(); k2.stop(); });
})();
