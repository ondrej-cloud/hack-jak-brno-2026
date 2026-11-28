/* 08 · Jak to děláme (Ondra). Datová cesta podnosu, vše na stisk (data-kroky="4"); odhalování dělá deck přes data-krok,
   tady jsou jen pohyby jako reakce na stisk (pak obraz stojí):
   8.2 displej váhy dováží 0 → 108 g (obnova po 70 ms jako na displeji), STABILNÍ; po 1,5 s přiletí do řádků 60 g a 30 g ze štítků
       na fotce a × 1,2 z displeje · 8.3 záznam podnosu odletí z řádků do IRIS na hromádku dřívějších ·
   8.4 diagram se stáhne doleva (CSS) a kruhový výřez talíře projede přes hranici VEN.
   Skok, cesta zpět, tisk a omezený pohyb: konečný stav kroku bez přechodů. */
(function () {
  'use strict';
  const s = document.getElementById('s-jak');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = sel => s.querySelector(sel), $$ = sel => Array.from(s.querySelectorAll(sel));
  const lcd = $('.jak-lcd'), lcdCislo = lcd.querySelector('.lcd-cislo');
  let animace = [], raf = 0, krok = 0;

  /* poloha prvku v pixelech plochy (bez měřítka okna): součet offsetů až po sekci */
  function poloha(el) {
    let x = 0, y = 0;
    for (let e = el; e && e !== s; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return [x + el.offsetWidth / 2, y + el.offsetHeight / 2];
  }
  const pridej = (el, kf, o) => { const a = el.animate(kf, Object.assign({ fill: 'backwards', easing: 'cubic-bezier(0.65, 0, 0.35, 1)' }, o)); animace.push(a); return a; };

  /* displej váhy: dováží rychle nahoru s malým zákmitem, pak STABILNÍ */
  function vaha(hned) {
    cancelAnimationFrame(raf);
    lcd.classList.remove('stabilni');
    if (hned || REDUKCE) { lcdCislo.textContent = '108'; lcd.classList.add('stabilni'); return; }
    const t0 = performance.now(), MS = 1300;
    let posledni = -1;
    lcdCislo.textContent = '0';
    const tik = now => {
      const u = Math.min(1, (now - t0) / MS), okno = Math.floor((now - t0) / 70);
      if (okno !== posledni && u < 1) {
        posledni = okno;
        const p = Math.min(1, u / 0.62), zaklad = 1 - Math.pow(1 - p, 3), zakmit = 0.05 * Math.exp(-4 * u) * Math.sin(15 * u);
        lcdCislo.textContent = String(Math.max(0, Math.round(108 * (zaklad + zakmit))));
      }
      if (u >= 1) lcdCislo.textContent = '108';
      if (now - t0 >= MS + 280) { lcd.classList.add('stabilni'); raf = 0; return; }
      raf = requestAnimationFrame(tik);
    };
    raf = requestAnimationFrame(tik);
  }

  /* 8.2 čísla přiletí do řádků: gramy ze štítků na fotce, poměr z displeje */
  function priletCisel() {
    const zdroje = [$('.jak-st-maso'), $('.jak-st-bramb')];
    $$('.jr-foto').forEach((c, n) => {
      const [x0, y0] = poloha(zdroje[n]), [x1, y1] = poloha(c);
      pridej(c, [{ transform: `translate(${x0 - x1}px, ${y0 - y1}px) scale(0.8)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }],
        { delay: 1500 + n * 160, duration: 750 });
    });
    $$('.jr-krat').forEach((c, n) => {
      const [x0, y0] = poloha(lcd), [x1, y1] = poloha(c);
      pridej(c, [{ transform: `translate(${x0 - x1}px, ${y0 - y1}px) scale(0.8)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }],
        { delay: 1850 + n * 160, duration: 750 });
    });
  }

  /* 8.3 záznam odletí z karty řádků do IRIS */
  function zaznam() {
    const z = $('.jak-zaznam'), [x0, y0] = poloha($('.jak-radky'));
    pridej(z, [{ transform: `translate(${x0 - 1235}px, ${y0 - 330}px) scale(1.5)`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'none', opacity: 1 }],
      { delay: 250, duration: 1100 });
  }

  /* 8.4 výřez talíře projede z (zmenšeného) talíře přes hranici ven */
  function vyrez() {
    pridej($('.jak-vyrez-kruh'), [
      { transform: 'translate(-1220px, -53px) scale(0.857)', opacity: 0 }, { transform: 'translate(-1220px, -53px) scale(0.9)', opacity: 1, offset: 0.15 },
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
      if (k === 3) zaznam();
      if (k === 4) vyrez();
    }
    krok = k;
  });
  s.addEventListener('odchod', konec);
  s.addEventListener('tisk', () => { s.dataset.k = '4'; konec(); });
})();
