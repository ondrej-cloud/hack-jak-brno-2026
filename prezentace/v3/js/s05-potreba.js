/* 05 · Víme, co potřebujete (Honza). Všechno na stisk (data-kroky="3"), nic podle času. Kroky odkrývá deck (.je na data-krok),
   pohyb (talíře po pásu, oblouky, sloupce) je v css/s05-potreba.css a běží jen jako reakce na stisk.
   5.3 dopředu: lísteček se vytiskne ze štěrbiny a spadne na bodec (třída .p5-tiskne jen na dobu animace).
   Skok, adresa, tisk: deck nastaví .hned, prvky .po-kroku jsou hned v konečném stavu. Cesta zpět o krok: taky bez přechodů. */
(function () {
  'use strict';
  const s = document.getElementById('s-potreba');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const alarm = s.querySelector('.p5-listek-skupina'), tisk = s.querySelector('.p5-tisk');
  const dotisknuto = () => alarm.classList.remove('p5-tiskne');
  tisk.addEventListener('animationend', e => { if (e.target === tisk) dotisknuto(); });

  /* 3D talíř: když je v media/ render prázdného talíře (s05-talir-prazdny.png + .json se středem a poloměry okraje a dna),
     dá se pod kruhy místo kresleného porcelánu a kruh cíle se posadí přesně na okraj. Bez renderu zůstane kresba. */
  const VB = 420, BOX = 440, R_KRESBA = 204;                 // viewBox SVG, velikost talíře na slajdu, poloměr kresleného talíře
  function pouzijRender(g) {
    const [cx, cy] = g.stred, R = g.r_okraj, r = g.r_dno;
    const k = (R_KRESBA * BOX / VB) / R;                     // px slajdu na px renderu: okraj renderu = okraj kresby
    const u = VB / BOX;                                      // px slajdu → jednotky viewBoxu
    const rKruh = (R + r) / 2 * k * u, sirka = (R - r) * 0.6 * k * u;
    s.querySelectorAll('.p5-talir').forEach(t => {
      const im = document.createElement('img');
      im.className = 'p5-render'; im.alt = ''; im.decoding = 'async'; im.src = 'media/s05-talir-prazdny.png';
      Object.assign(im.style, { width: 1200 * k + 'px', height: 1200 * k + 'px', left: BOX / 2 - cx * k + 'px', top: BOX / 2 - cy * k + 'px',
        transformOrigin: cx * k + 'px ' + cy * k + 'px' });
      t.insertBefore(im, t.firstChild);
      t.querySelectorAll('.p5-draha, .p5-plneni, .p5-chybi').forEach(c => { c.setAttribute('r', rKruh.toFixed(1)); c.style.strokeWidth = sirka.toFixed(1); });
      const ryska = t.querySelector('.p5-ryska'), popis = t.querySelector('.p5-ryska-popis');
      ryska.setAttribute('x1', (210 - rKruh + sirka / 2 + 6).toFixed(1)); ryska.setAttribute('x2', (210 - rKruh - sirka / 2 - 8).toFixed(1));
      popis.setAttribute('x', (210 - rKruh - sirka / 2 - 20).toFixed(1));
      t.classList.add('ma-render');
    });
  }
  fetch('media/s05-talir-prazdny.json').then(o => o.ok ? o.json() : Promise.reject(o.status)).then(g => {
    if (!g || !g.stred || !g.r_okraj || !g.r_dno) return;
    const zkouska = new Image();
    zkouska.onload = () => pouzijRender(g);
    zkouska.src = 'media/s05-talir-prazdny.png';
  }).catch(() => { /* render ještě není: zůstane kresba */ });

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (k === 3 && krok === 2 && !e.detail.hned && !REDUKCE) {
      dotisknuto();
      alarm.getBoundingClientRect();
      alarm.classList.add('p5-tiskne');
    } else if (k !== krok) dotisknuto();
    if (!e.detail.hned && k < krok) {
      s.classList.add('p5-ihned');
      s.getBoundingClientRect();
      requestAnimationFrame(() => s.classList.remove('p5-ihned'));
    }
    krok = k;
  });
  s.addEventListener('odchod', dotisknuto);
})();
