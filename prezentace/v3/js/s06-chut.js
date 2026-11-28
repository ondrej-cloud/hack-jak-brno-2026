/* 06 · Víme, co vám chutná (Honza). Všechno na stisk (data-kroky="4"), nic podle času. Kroky odkrývá deck (.je na data-krok).
   Talíř je vidět od 6.0 plný. 6.3: po soustech se dojí, až zbude třetina (asi 1,5 s, pak obraz stojí). Talíř je 3D render
   media/s06-talir-00…11.png (00 plná porce, 11 zbylá třetina); když rendery v media/ nejsou, kreslí se náhradní talíř z výsečí.
   6.4: talíř ustoupí a přes něj ⅓ (CSS podle data-k). Skok, cesta zpět a tisk: rovnou konečný stav daného kroku. */
(function () {
  'use strict';
  const s = document.getElementById('s-chut');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SNIMKU = 12, PRVNI_MS = 160, SNIMEK_MS = 120, SOUSTO_MS = 200;
  const KROK_JIDLA = 3;
  const obal = s.querySelector('.p6-talir-obal');
  const snimek = n => 'media/s06-talir-' + String(n).padStart(2, '0') + '.png';

  /* bílé pozadí karty roste s obsahem: výška pro 6.0 (profil), 6.1 (návrh) a od 6.2 (celá karta), měřeno podle skutečného písma */
  const karta = s.querySelector('.p6-karta');
  function zmerKartu() {
    const r2 = karta.querySelector('.p6-r2'), navrh = karta.querySelector('.p6-navrh');
    karta.style.setProperty('--h0', (r2.offsetTop + r2.offsetHeight + 34) + 'px');
    karta.style.setProperty('--h1', (navrh.offsetTop + navrh.offsetHeight + 40) + 'px');
    karta.style.setProperty('--h2', karta.offsetHeight + 'px');
  }
  zmerKartu();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(zmerKartu);

  /* talíře v kartě (render R9): když jsou v media/, vepřové s nesnědeným masem přijde k řádku „Nechává“ a palačinky k návrhu */
  function nahled(soubor, trida, kam, horni) {
    const im = new Image();
    im.onload = () => {
      im.className = 'p6-nahled ' + trida; im.alt = '';
      if (horni !== undefined) im.style.top = horni + 'px';
      kam.appendChild(im);
      s.classList.add('p6-ma-nahledy');
      zmerKartu();
      const navrh = karta.querySelector('.p6-navrh'), palac = karta.querySelector('.p6-nahled-palac');
      if (palac) palac.style.top = (navrh.offsetTop - 6) + 'px';
    };
    im.src = soubor;
  }
  nahled('media/s06-veprove.png', 'p6-nahled-vepr', karta);
  nahled('media/s06-palacinky.png', 'p6-nahled-palac', karta.querySelector('.p6-navrh'), 0);

  /* náhradní kresba: 9 výsečí po 40° od 12 hodin po směru; 0–2 = zbylá třetina, 3–8 se snědí */
  const NS = 'http://www.w3.org/2000/svg';
  const g = s.querySelector('.p6-jidlo'), dr = s.querySelector('.p6-drobky');
  const C = 200, R = 134;
  const bod = (uhel, r) => [C + r * Math.cos(uhel * Math.PI / 180), C + r * Math.sin(uhel * Math.PI / 180)];
  let nahoda = 7;
  const rnd = () => (nahoda = (nahoda * 9301 + 49297) % 233280) / 233280;
  const vysece = [];
  for (let k = 0; k < 9; k++) {
    const a0 = -90 + 40 * k, a1 = a0 + 40;
    const [x0, y0] = bod(a0, R), [x1, y1] = bod(a1, R);
    const sk = document.createElementNS(NS, 'g');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', `M${C} ${C} L${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`);
    p.setAttribute('class', 'p6-vysec');
    sk.appendChild(p);
    for (let i = 0; i < 4; i++) {
      const [x, y] = bod(a0 + 6 + rnd() * 28, 40 + rnd() * 80);
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', (6 + rnd() * 7).toFixed(1));
      c.setAttribute('class', 'p6-vysec kus');
      sk.appendChild(c);
    }
    g.appendChild(sk);
    vysece.push(sk);
    if (k >= 3) for (let i = 0; i < 3; i++) {
      const [x, y] = bod(a0 + rnd() * 40, 30 + rnd() * 100);
      const d = document.createElementNS(NS, 'circle');
      d.setAttribute('cx', x.toFixed(1)); d.setAttribute('cy', y.toFixed(1)); d.setAttribute('r', (2.5 + rnd() * 2).toFixed(1));
      d.setAttribute('class', 'p6-drobek');
      dr.appendChild(d);
    }
  }

  /* 3D render: když je poslední snímek v media/, postaví se všech 12 obrázků nad sebe (žádné problikávání při výměně) */
  let snimky = null, servis = null, ted = 0;
  const vsechny = () => [...(snimky || []), ...(servis || [])];
  const ukazObr = el => vsechny().forEach(im => im.classList.toggle('ted', im === el));
  function ukaz(n) {
    if (!snimky) return;
    ted = n;
    ukazObr(snimky[n]);
  }

  /* servírování (přechod ze slajdu 5): když jsou v media/ snímky s06-servirovani-00…07.png, při příjezdu slajdu dopředu
     přistane jídlo na prázdný talíř (00 prázdný → 07 = plná porce, stejná jako s06-talir-00), pak obraz stojí */
  const SERVIS = 8, SERVIS_START = 720, SERVIS_MS = 110;     // talíř nejdřív dojede prázdný (asi 0,8 s), pak přistane jídlo
  const servisSnimek = n => 'media/s06-servirovani-' + String(n).padStart(2, '0') + '.png';
  const zkServis = new Image();
  zkServis.onload = () => {
    servis = [];
    for (let n = 0; n < SERVIS; n++) {
      const im = document.createElement('img');
      im.className = 'p6-render'; im.alt = ''; im.decoding = 'async'; im.src = servisSnimek(n);
      obal.appendChild(im);
      servis.push(im);
    }
  };
  zkServis.src = servisSnimek(SERVIS - 1);
  const zkouska = new Image();
  zkouska.onload = () => {
    snimky = [];
    for (let n = 0; n < SNIMKU; n++) {
      const im = document.createElement('img');
      im.className = 'p6-render'; im.alt = ''; im.decoding = 'async'; im.src = snimek(n);
      obal.appendChild(im);
      snimky.push(im);
    }
    obal.classList.add('ma-render');
    ukaz(+s.dataset.k >= KROK_JIDLA ? SNIMKU - 1 : 0);
  };
  zkouska.src = snimek(SNIMKU - 1);

  let casovace = [];
  const zrus = () => { casovace.forEach(clearTimeout); casovace = []; };
  const pozdeji = (f, ms) => casovace.push(setTimeout(f, ms));

  function plny() {
    zrus();
    vysece.forEach(v => v.querySelectorAll('.p6-vysec').forEach(e => e.classList.remove('snezeno')));
    obal.classList.remove('dojedeno');
    ukaz(0);
  }
  function dojedeny() {
    zrus();
    vysece.forEach((v, k) => { if (k >= 3) v.querySelectorAll('.p6-vysec').forEach(e => e.classList.add('snezeno')); });
    obal.classList.add('dojedeno');
    ukaz(SNIMKU - 1);
  }
  /* reakce na stisk 6.3: jídlo mizí po soustech, pak obraz stojí */
  function jez() {
    plny();
    if (snimky) { for (let n = 1; n < SNIMKU; n++) pozdeji(() => ukaz(n), PRVNI_MS + (n - 1) * SNIMEK_MS); return; }
    const poradi = [8, 7, 6, 5, 4, 3];
    poradi.forEach((k, i) => pozdeji(() => vysece[k].querySelectorAll('.p6-vysec').forEach(e => e.classList.add('snezeno')), PRVNI_MS + i * SOUSTO_MS));
    pozdeji(() => obal.classList.add('dojedeno'), PRVNI_MS + poradi.length * SOUSTO_MS);
  }

  /* klip kuchyně: když je media/s06-kuchyne.mp4, přehraje se na 6.3 místo statického snímku (pod ním poslední snímek .jpg) */
  const svet = s.querySelector('.p6-svet'), klip = s.querySelector('.p6-kuchyne-klip'), kuchyne = s.querySelector('.p6-kuchyne');
  let maKlip = false;
  const klipNaKonec = () => { if (!maKlip) return; try { klip.pause(); klip.currentTime = Math.max(0, (klip.duration || 3) - 0.05); } catch (e) {} };
  const klipNaZacatek = () => { if (!maKlip) return; try { klip.pause(); klip.currentTime = 0; } catch (e) {} };
  const klipHraj = () => {
    if (!maKlip) return;
    try { klip.currentTime = 0; const p = klip.play(); if (p && p.catch) p.catch(klipNaKonec); } catch (e) { klipNaKonec(); }
  };
  klip.addEventListener('loadeddata', () => {
    maKlip = true;
    svet.classList.add('ma-klip');
    const konec = new Image();
    konec.onload = () => { kuchyne.src = konec.src; };
    konec.src = 'media/s06-kuchyne.jpg';
    if (krok >= KROK_JIDLA) klipNaKonec();
  }, { once: true });
  klip.addEventListener('error', () => { klip.removeAttribute('src'); }, { once: true });
  klip.src = 'media/s06-kuchyne.mp4';

  /* 3D varianta (render R10: s06-stul.jpg, podnosy jako vrstvy s průhledností, s06-podnosy.json): dva podnosy shora,
     popisky a čárkované elipsy přímo u jídla; podnos s vepřovým na 6.1 odjede a přijede návrh (CSS podle data-k) */
  const SVGNS = 'http://www.w3.org/2000/svg';
  function postav3d(g) {
    const d3 = s.querySelector('.p6-3d');
    d3.querySelector('.p6-3d-stul').src = 'media/s06-stul.jpg';
    d3.querySelector('.p6-3d-vepr').src = 'media/s06-podnos-vepr.png';
    d3.querySelector('.p6-3d-vejce').src = 'media/s06-podnos-vejce.png';
    d3.querySelector('.p6-3d-palac').src = 'media/s06-podnos-palacinky.png';
    const ar = d3.querySelector('.p6-3d-ar');
    const elipsa = (e, trida, pad) => {
      const [cx, cy, rx, ry] = e;
      const el = document.createElementNS(SVGNS, 'ellipse');
      el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('rx', rx + pad); el.setAttribute('ry', ry + pad);
      el.setAttribute('class', 'p6-ar ' + trida);
      ar.appendChild(el);
    };
    elipsa(g.vepr.maso, 'p6-ar-maso', 16);
    elipsa(g.vejce.talir, 'p6-ar-talir', 14);
    elipsa(g.palacinky.jidlo, 'p6-ar-jidlo', 18);
    const pod = (p, el, dy) => { const [x, y, w, h] = p; el.style.left = (x + w / 2) + 'px'; el.style.top = (y + h + (dy || 18)) + 'px'; };
    pod(g.vepr.podnos, s.querySelector('.p6-st-nechava'));
    pod(g.vejce.podnos, s.querySelector('.p6-st-sni'));
    pod(g.palacinky.podnos, s.querySelector('.p6-st-navrh'), 14);
    const ter = s.querySelector('.p6-3d-terapeut'), [px, py, pw, ph] = g.palacinky.podnos;
    ter.style.left = (px + pw / 2) + 'px'; ter.style.top = Math.max(232, py - 74) + 'px';
    s.classList.add('p6-hero');
  }
  fetch('media/s06-podnosy.json').then(o => o.ok ? o.json() : Promise.reject(o.status)).then(g => {
    if (!g || !g.vepr || !g.vejce || !g.palacinky) return;
    let zbyva = 4;
    const hotovo = () => { if (--zbyva === 0) postav3d(g); };
    ['media/s06-stul.jpg', 'media/s06-podnos-vepr.png', 'media/s06-podnos-vejce.png', 'media/s06-podnos-palacinky.png'].forEach(src => {
      const im = new Image(); im.onload = hotovo; im.src = src;
    });
  }).catch(() => { /* render ještě není: zůstane karta a talíř */ });

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k, rychle = e.detail.hned || REDUKCE || k < krok;
    if (k < KROK_JIDLA) { plny(); klipNaZacatek(); }
    else if (rychle) { dojedeny(); klipNaKonec(); }
    else if (krok < KROK_JIDLA) { jez(); klipHraj(); }    // 6.3 dopředu: dojíst a pustit kuchyň; 6.4 dopředu: nechat dojet
    if (!e.detail.hned && k < krok) { s.classList.add('p6-ihned'); s.getBoundingClientRect(); requestAnimationFrame(() => s.classList.remove('p6-ihned')); }
    krok = k;
  });
  s.addEventListener('vstup', e => {                      // příjezd dopředu: na prázdný talíř přistane jídlo
    if (!(e.detail && e.detail.dopredu) || REDUKCE || !servis || !snimky || krok !== 0 || s.classList.contains('p6-hero')) return;
    zrus();
    ukazObr(servis[0]);
    for (let n = 1; n < SERVIS; n++) pozdeji(() => ukazObr(servis[n]), SERVIS_START + (n - 1) * SERVIS_MS);
    pozdeji(() => ukaz(0), SERVIS_START + (SERVIS - 1) * SERVIS_MS + 40);
  });
  s.addEventListener('odchod', () => { if (krok >= KROK_JIDLA) { dojedeny(); klipNaKonec(); } else { zrus(); ukaz(0); } });
  s.addEventListener('tisk', () => { dojedeny(); klipNaKonec(); });
})();
