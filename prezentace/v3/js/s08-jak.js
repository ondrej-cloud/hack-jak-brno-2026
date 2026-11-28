/* 08 · Jak to děláme (Ondra). Scénu přestavuje CSS podle data-k (deck ho nastaví při každém stisku, data-kroky="4").
   Tady jsou jen pohyby, které CSS neumí, a vždy jen jako reakce na stisk (pak obraz stojí):
   8.2 displej váhy dováží 0 → 108 g a STABILNÍ; po 1,6 s přiletí do obřích řádků 60 g a 30 g ze štítků na talíři a × 1,2 z displeje ·
   8.4 kruhový výřez talíře vyjede ze ztlumeného (zmenšeného) talíře přes hranici VEN.
   Skok, cesta zpět, tisk a omezený pohyb: konečný stav kroku bez přechodů. */
(function () {
  'use strict';
  const s = document.getElementById('s-jak');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = sel => s.querySelector(sel), $$ = sel => Array.from(s.querySelectorAll(sel));
  const displej = $('.jak-displej'), cislo = $('.jak-lcd-cislo');
  let animace = [], raf = 0, krok = 0;

  /* poloha středu prvku v pixelech plochy (bez měřítka okna a bez transformací): součet offsetů až po sekci */
  function poloha(el) {
    let x = 0, y = 0;
    for (let e = el; e && e !== s; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return [x + el.offsetWidth / 2, y + el.offsetHeight / 2];
  }
  const pridej = (el, kf, o) => animace.push(el.animate(kf, Object.assign({ fill: 'backwards', easing: 'cubic-bezier(0.65, 0, 0.35, 1)' }, o)));

  /* displej váhy: dováží rychle nahoru s malým zákmitem (obnova po 70 ms jako na displeji), pak STABILNÍ */
  function vaha(hned) {
    cancelAnimationFrame(raf);
    displej.classList.remove('stabilni');
    if (hned || REDUKCE) { cislo.textContent = '108'; displej.classList.add('stabilni'); return; }
    const t0 = performance.now(), MS = 1300;
    let posledni = -1;
    cislo.textContent = '0';
    const tik = now => {
      const u = Math.min(1, (now - t0) / MS), okno = Math.floor((now - t0) / 70);
      if (okno !== posledni && u < 1) {
        posledni = okno;
        const p = Math.min(1, u / 0.62), zaklad = 1 - Math.pow(1 - p, 3), zakmit = 0.05 * Math.exp(-4 * u) * Math.sin(15 * u);
        cislo.textContent = String(Math.max(0, Math.round(108 * (zaklad + zakmit))));
      }
      if (u >= 1) cislo.textContent = '108';
      if (now - t0 >= MS + 280) { displej.classList.add('stabilni'); raf = 0; return; }
      raf = requestAnimationFrame(tik);
    };
    raf = requestAnimationFrame(tik);
  }

  /* 8.2 čísla přiletí do řádků: gramy ze štítků na talíři, poměr z displeje váhy */
  function priletCisel() {
    const zdroje = [$('.jak-st-maso'), $('.jak-st-bramb')];
    const let_ = (c, zdroj, delay) => {
      const [x0, y0] = poloha(zdroj), [x1, y1] = poloha(c);
      pridej(c, [{ transform: `translate(${x0 - x1}px, ${y0 - y1}px) scale(0.7)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }], { delay, duration: 800 });
    };
    $$('.jr-foto').forEach((c, n) => let_(c, zdroje[n], 1600 + n * 160));
    $$('.jr-krat').forEach((c, n) => let_(c, displej, 1950 + n * 160));
    $$('.jr-vysl').forEach((c, n) => pridej(c, [{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], { delay: 2600 + n * 140, duration: 450 }));
  }

  /* 8.4 výřez talíře vyjede z talíře (zmenšeného za hranicí) ven */
  function vyrez() {
    pridej($('.jak-vyrez-kruh'), [{ transform: 'translate(-1272px, -92px) scale(0.28)', opacity: 0 }, { transform: 'translate(-1272px, -92px) scale(0.32)', opacity: 1, offset: 0.15 },
      { transform: 'none', opacity: 1 }], { delay: 700, duration: 1300 });
  }

  function konec() { cancelAnimationFrame(raf); animace.forEach(a => a.cancel()); animace = []; vaha(true); }
  function bezPrechodu() { s.classList.add('jak-ihned'); s.getBoundingClientRect(); s.classList.remove('jak-ihned'); }

  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (e.detail.hned || REDUKCE || k < krok) { konec(); if (!e.detail.hned && k < krok) bezPrechodu(); }
    else {
      animace.forEach(a => a.finish()); animace = [];
      if (k === 2) { vaha(false); priletCisel(); }
      if (k === 4) vyrez();
    }
    krok = k;
  });
  s.addEventListener('odchod', konec);
  s.addEventListener('tisk', () => { s.dataset.k = '4'; konec(); });
})();
