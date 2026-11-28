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
  /* 3D varianta: dnešní podnos u lůžka shora (render R7a: s05-dnes.jpg + s05-dnes.json s elipsou okraje a dna talíře).
     Kruhy energie (vnější) a bílkovin (vnitřní) se nakreslí jako elipsy přímo na okraj talíře, start ve 12 hodin, po směru. */
  const SVGNS = 'http://www.w3.org/2000/svg';
  function postavHero(g) {
    const [ox, oy, orx, ory] = g.talir.okraj, [dx, dy, drx, dry] = g.talir.dno;
    const pasX = orx - drx, pasY = ory - dry, sw = Math.max(12, pasX * 0.3);
    const kruh = t => ({ cx: dx + (ox - dx) * t, cy: dy + (oy - dy) * t, rx: drx + pasX * t, ry: dry + pasY * t });
    const draha = k => `M${k.cx.toFixed(1)} ${(k.cy - k.ry).toFixed(1)} A${k.rx.toFixed(1)} ${k.ry.toFixed(1)} 0 1 1 ${k.cx.toFixed(1)} ${(k.cy + k.ry).toFixed(1)} ` +
      `A${k.rx.toFixed(1)} ${k.ry.toFixed(1)} 0 1 1 ${k.cx.toFixed(1)} ${(k.cy - k.ry).toFixed(1)}`;
    const ven = kruh(0.73), dov = kruh(0.29);
    const svg = s.querySelector('.p5-kruhy3d');
    const prvek = (jm, atr) => { const e = document.createElementNS(SVGNS, jm); Object.entries(atr).forEach(([a, v]) => e.setAttribute(a, v)); return e; };
    const defs = prvek('defs', {});
    const vzor = prvek('pattern', { id: 'p5-sraf3d', width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    vzor.appendChild(prvek('line', { x1: 0, y1: 0, x2: 0, y2: 9, class: 'p5-sraf-cara' }));
    defs.appendChild(vzor); svg.appendChild(defs);
    [ven, dov].forEach(k => svg.appendChild(prvek('path', { d: draha(k), class: 'p5-k-draha', 'stroke-width': sw.toFixed(1) })));
    const sk = prvek('g', { class: 'p5-snezeno3d', 'data-krok': '1' });
    [[ven, 58, ''], [dov, 46, ' p5-k-b']].forEach(([k, p, tr]) => {
      sk.appendChild(prvek('path', { d: draha(k), class: 'p5-k-chybi po-kroku', pathLength: 100, 'stroke-width': sw.toFixed(1), style: `--p: ${p}` }));
      sk.appendChild(prvek('path', { d: draha(k), class: 'p5-k-plneni po-kroku' + tr, pathLength: 100, 'stroke-width': sw.toFixed(1), style: `--p: ${p}` }));
    });
    svg.appendChild(sk);
    const x1 = ven.cx - ven.rx - sw / 2 - 10, x2 = dov.cx - dov.rx + sw / 2 + 6;   // ryska 75 % v devět hodin přes oba kruhy
    svg.appendChild(prvek('line', { x1: x1.toFixed(1), y1: oy.toFixed(1), x2: x2.toFixed(1), y2: oy.toFixed(1), class: 'p5-k-ryska' }));
    /* štítky na bílé pilulce: šířka odhadem podle počtu znaků (SVG je při stavbě ještě skryté, getBBox by vrátil 0) */
    const pilulka = (x, y, text, velikost, trida) => {
      const w = text.length * velikost * 0.6 + 26, h = velikost + 16;
      svg.appendChild(prvek('rect', { x: (x - w / 2).toFixed(1), y: (y - h / 2).toFixed(1), width: w.toFixed(1), height: h, rx: h / 2, class: 'p5-k-pilulka' }));
      const t = prvek('text', { x: x.toFixed(1), y: y.toFixed(1), class: trida }); t.textContent = text; svg.appendChild(t);
      return w;
    };
    const wP = '75 %'.length * 28 * 0.6 + 26;
    pilulka(x1 - 12 - wP / 2, oy, '75 %', 28, 'p5-k-popis');
    const u = Math.SQRT1_2, odstup = sw / 2 + 30;                        // štítky v půl jedenácté: energie vně, bílkoviny uvnitř
    pilulka(ven.cx - u * (ven.rx + odstup), ven.cy - u * (ven.ry + odstup), 'energie', 24, 'p5-k-stitek');
    pilulka(dov.cx - u * (dov.rx - odstup), dov.cy - u * (dov.ry - odstup), 'bílkoviny', 24, 'p5-k-stitek');
    s.querySelector('.p5-scena-img').src = 'media/s05-dnes.jpg';
    s.classList.add('p5-hero');
    if (+(s.dataset.k || 0) >= 1) sk.classList.add('je');               // render dorazil, když už je krok 5.1 a dál
  }
  fetch('media/s05-dnes.json').then(o => o.ok ? o.json() : Promise.reject(o.status)).then(g => {
    if (!g || !g.talir || !g.talir.okraj || !g.talir.dno) return;
    const zk = new Image();
    zk.onload = () => postavHero(g);
    zk.src = 'media/s05-dnes.jpg';
  }).catch(() => { /* render ještě není: zůstane kreslená varianta */ });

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
