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
    zkusTyden();
    zkusPrichod();
  }
  /* 5.2 ve 3D (render R7b: s05-tyden.mp4 + .jpg + .json s elipsami talířů po–pá v posledním snímku): kamera odjede
     na pět podnosů, po zastavení se na každém talíři nakreslí jeho den (energie v % cíle, všechny pod ryskou 75 %) */
  const DNY = [['po', 62], ['út', 57], ['st', 66], ['čt', 49], ['pá', 58]];
  const klip = s.querySelector('.p5-scena-klip'), scena = s.querySelector('.p5-scena-img');
  let tyden = false, hlidaTyden = 0;
  function postavTyden(data) {
    const pole = Array.isArray(data) ? data : (data.dny || data.podnosy || data.tyden || []);
    if (pole.length < 5) return;
    const svg = s.querySelector('.p5-tyden-svg');
    const prvek = (jm, atr) => { const e = document.createElementNS(SVGNS, jm); Object.entries(atr).forEach(([a, v]) => e.setAttribute(a, v)); return e; };
    pole.slice(0, 5).forEach((d, i) => {
      const [cx, cy, rx, ry] = d.okraj || d.talir, [den, p] = DNY[i];
      const k = { cx, cy, rx: rx * 0.87, ry: ry * 0.87 }, sw = Math.max(8, rx * 0.11);
      const draha = `M${k.cx.toFixed(1)} ${(k.cy - k.ry).toFixed(1)} A${k.rx.toFixed(1)} ${k.ry.toFixed(1)} 0 1 1 ${k.cx.toFixed(1)} ${(k.cy + k.ry).toFixed(1)} ` +
        `A${k.rx.toFixed(1)} ${k.ry.toFixed(1)} 0 1 1 ${k.cx.toFixed(1)} ${(k.cy - k.ry).toFixed(1)}`;
      const styl = `--p: ${p}; --d: ${i * 110}ms`;
      svg.appendChild(prvek('path', { d: draha, class: 'p5-t-draha', 'stroke-width': sw.toFixed(1) }));
      svg.appendChild(prvek('path', { d: draha, class: 'p5-t-chybi po-kroku', pathLength: 100, 'stroke-width': sw.toFixed(1), style: styl }));
      svg.appendChild(prvek('path', { d: draha, class: 'p5-t-plneni po-kroku', pathLength: 100, 'stroke-width': sw.toFixed(1), style: styl }));
      svg.appendChild(prvek('line', { x1: (k.cx - k.rx - sw / 2 - 6).toFixed(1), y1: k.cy.toFixed(1), x2: (k.cx - k.rx + sw / 2 + 6).toFixed(1), y2: k.cy.toFixed(1), class: 'p5-t-ryska po-kroku' }));
      const g = prvek('g', { class: 'p5-t-den po-kroku', style: styl });
      const y = cy + ry + 34, w = 130;
      g.appendChild(prvek('rect', { x: (cx - w / 2).toFixed(1), y: (y - 21).toFixed(1), width: w, height: 42, rx: 21, class: 'p5-k-pilulka' }));
      const t = prvek('text', { x: cx.toFixed(1), y: y.toFixed(1) });
      const t1 = prvek('tspan', {}); t1.textContent = den + ' ';
      const t2 = prvek('tspan', { class: 'p5-t-proc' }); t2.textContent = p + ' %';
      t.appendChild(t1); t.appendChild(t2); g.appendChild(t); svg.appendChild(g);
    });
    if (data.listek) { s.style.setProperty('--p5-listek-x', data.listek[0] + 'px'); s.style.setProperty('--p5-listek-y', data.listek[1] + 'px'); }
    tyden = true;
    s.classList.add('p5-ma-tyden');
    if (+(s.dataset.k || 0) >= 2) tydenHned();
  }
  function tydenHned() {                                    // skok, cesta zpět, tisk: rovnou poslední snímek a nakreslené dny
    cancelAnimationFrame(hlidaTyden);
    try { klip.pause(); if (klip.duration) klip.currentTime = klip.duration; } catch (e) {}
    scena.src = 'media/s05-tyden.jpg';
    s.classList.add('p5-ihned', 'p5-tyden-je', 'p5-tyden-stoji');
    s.getBoundingClientRect();
    requestAnimationFrame(() => s.classList.remove('p5-ihned'));
  }
  function tydenPryc() {
    cancelAnimationFrame(hlidaTyden);
    try { klip.pause(); klip.currentTime = 0; } catch (e) {}
    scena.src = 'media/s05-dnes.jpg';
    s.classList.remove('p5-tyden-je', 'p5-tyden-stoji');
  }
  function tydenHraj() {                                    // 5.2 dopředu: klip od začátku, dny se nakreslí, až kamera zastaví
    s.classList.remove('p5-tyden-stoji');
    s.classList.add('p5-tyden-je');
    try { klip.currentTime = 0; } catch (e) {}
    const p = klip.play();
    const hlidej = () => {
      if (klip.duration && klip.currentTime >= klip.duration - 0.6) { s.classList.add('p5-tyden-stoji'); scena.src = 'media/s05-tyden.jpg'; return; }
      hlidaTyden = requestAnimationFrame(hlidej);
    };
    hlidaTyden = requestAnimationFrame(hlidej);
    if (p && p.catch) p.catch(tydenHned);
  }
  s.addEventListener('krok', e => {
    if (!tyden) return;
    const k = e.detail.k, rychle = e.detail.hned || REDUKCE;
    if (k < 2) tydenPryc();
    else if (rychle) tydenHned();
    else if (!s.classList.contains('p5-tyden-je')) tydenHraj();
  });
  s.addEventListener('odchod', () => { if (tyden && +(s.dataset.k || 0) >= 2) tydenHned(); });
  s.addEventListener('tisk', () => { if (tyden) tydenHned(); });
  function zkusTyden() {
    fetch('media/s05-tyden.json').then(o => o.ok ? o.json() : Promise.reject(o.status)).then(data => {
      const jpg = new Image();
      jpg.src = 'media/s05-tyden.jpg';
      klip.addEventListener('loadeddata', () => postavTyden(data), { once: true });
      klip.addEventListener('error', () => klip.removeAttribute('src'), { once: true });
      klip.src = 'media/s05-tyden.mp4';
    }).catch(() => { /* klip ještě není: 5.2 zůstane se sloupci */ });
  }

  /* příchod (render R7c: s05-prichod.mp4): při vstupu dopředu kamera sjede ze šikmého pohledu na podnos a přistane přesně
     na záběru R7a; pak klip zmizí a pod ním je stejný statický snímek. Stisk během klipu ho dorovná na konec. */
  const prichod = s.querySelector('.p5-prichod-klip');
  let maPrichod = false;
  const prichodKonec = () => { try { prichod.pause(); } catch (e) {} s.classList.remove('p5-prichod-je'); };
  prichod.addEventListener('ended', prichodKonec);
  function zkusPrichod() {
    prichod.addEventListener('loadeddata', () => { maPrichod = true; }, { once: true });
    prichod.addEventListener('error', () => prichod.removeAttribute('src'), { once: true });
    prichod.src = 'media/s05-prichod.mp4';
  }
  s.addEventListener('vstup', e => {
    if (!maPrichod || !s.classList.contains('p5-hero') || !(e.detail && e.detail.dopredu) || REDUKCE || +(s.dataset.k || 0) !== 0) return;
    s.classList.add('p5-prichod-je');
    try { prichod.currentTime = 0; } catch (x) {}
    const p = prichod.play();
    if (p && p.catch) p.catch(prichodKonec);
  });
  s.addEventListener('krok', e => { if (e.detail.k !== 0 || e.detail.hned) prichodKonec(); });
  s.addEventListener('odchod', prichodKonec);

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
