/* 07 · Funguje to (Honza). Všechno na stisk (data-kroky="3"), nic podle času: 7.1 od oka · 7.2 jen fotka · 7.3 s váhou.
   Jedna metrika pro všechny tři: kolik odhadů sedí s váhou do ±10 %. ČÍSLA JSOU V HTML (data-cil na řádku, v %), jen z ověřených
   zdrojů: od oka 28 % (Favaretto 2026, Padova, 362 podnosů), jen fotka 8 % (1 z 12 nádob, náš test přes Claude API 28. 11.),
   s váhou 100 % (celkové gramy přesně). Délka pruhu (jen varianta bez 3D) = procenta. Po stisku displej procenta „dováží“
   (rychle nahoru, malý zákmit, obnova po 70 ms jako na váze, stejně jako ~600 na slajdu 9) a naskočí STABILNÍ.
   Skok, cesta zpět, tisk: hned konečný stav. */
(function () {
  'use strict';

  const MEDIA = { video: null };      // 'media/s07-mereni.mp4' = video z měření místo fotky
  const DOVAZENI_MS = 1100;

  const s = document.getElementById('s-funguje');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = v => String(Math.round(v));
  const cilRadku = r => parseFloat(r.dataset.cil);
  const je = v => Number.isFinite(v);

  /* pruhy a displeje: hodnota z data-cil (%), chybějící číslo = X a čárkovaný pruh */
  const radky = Array.from(s.querySelectorAll('.p7-radek[data-cil]'));
  radky.forEach(r => {
    const v = cilRadku(r);
    r.classList.toggle('p7-chybi', !je(v));
    r.style.setProperty('--w', je(v) ? Math.max(0, Math.min(1, v / 100)).toFixed(3) : '0');
    r.querySelector('.p7-hodnota').textContent = je(v) ? fmt(v) : 'X';
  });

  /* video z měření místo fotky, když je */
  const foto = s.querySelector('.p7-foto'), video = s.querySelector('.p7-video');
  if (MEDIA.video) { video.src = MEDIA.video; video.hidden = false; foto.hidden = true; s.querySelector('.p7-cip-text').textContent = 'Video · měření · FNUSA'; }

  /* displej: po stisku se číslo „dováží“, pak STABILNÍ */
  const behy = new Map();
  function vaha(r, hned) {
    const v = cilRadku(r), cil = r.querySelector('.p7-hodnota'), lcd = r.querySelector('.lcd');
    cancelAnimationFrame(behy.get(r) || 0);
    lcd.classList.remove('stabilni');
    if (!je(v)) { cil.textContent = 'X'; return; }
    if (hned || REDUKCE) { cil.textContent = fmt(v); lcd.classList.add('stabilni'); return; }
    const t0 = performance.now();
    let posledni = -1;
    const tik = now => {
      const u = Math.min(1, (now - t0) / DOVAZENI_MS);
      const okno = Math.floor((now - t0) / 70);
      if (okno !== posledni && u < 1) {
        posledni = okno;
        const p = Math.min(1, u / 0.62), zaklad = 1 - Math.pow(1 - p, 3);
        const zakmit = 0.035 * Math.exp(-4 * u) * Math.sin(15 * u);
        cil.textContent = fmt(Math.min(100, Math.max(0, v * (zaklad + zakmit))));   // procenta: zákmit nad 100 % nedává smysl
      }
      if (u >= 1) cil.textContent = fmt(v);
      if (now - t0 >= DOVAZENI_MS + 280) { lcd.classList.add('stabilni'); behy.delete(r); return; }
      behy.set(r, requestAnimationFrame(tik));
    };
    cil.textContent = '0';
    behy.set(r, requestAnimationFrame(tik));
  }

  /* 3D varianta (render R11: s07-stul.jpg + s07-stul.json): stolek shora s vytištěnou fotkou z vážení, talíř A „jen fotka“
     a talíř B na váze; řádky s displeji pod talíře, na kroku řádku se u talíře rozsvítí jeho obrys */
  const SVGNS = 'http://www.w3.org/2000/svg';
  const ar3d = [];                                          // [prvek, krok] pro rozsvícení podle kroku
  function postav3d(g) {
    const svg = s.querySelector('.p7-3d-ar');
    const prvek = (jm, atr) => { const e = document.createElementNS(SVGNS, jm); Object.entries(atr).forEach(([a, v]) => e.setAttribute(a, v)); return e; };
    const rFotka = s.querySelector('.p7-fotka'), rVaha = s.querySelector('.p7-vaha');
    const kA = rFotka ? +rFotka.dataset.krok : 1, kB = rVaha ? +rVaha.dataset.krok : 2;
    if (g.talirA) {                                         // hledáček: čtyři rohy kolem talíře A, obrysy složek čárkovaně
      const [cx, cy, rx, ry] = g.talirA, x0 = cx - rx * 1.12, x1 = cx + rx * 1.12, y0 = cy - ry * 1.12, y1 = cy + ry * 1.12, d = 64;
      const sk = prvek('g', { class: 'p7-ar' });
      [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([x, y, sx, sy]) =>
        sk.appendChild(prvek('path', { d: `M${x + sx * d} ${y} L${x} ${y} L${x} ${y + sy * d}`, class: 'p7-ar-roh' })));
      svg.appendChild(sk); ar3d.push([sk, kA]);
      const ob = prvek('g', { class: 'p7-ar p7-ar-obrysy' });
      Object.values(g.slozkyA || {}).forEach(([ex, ey, erx, ery]) => ob.appendChild(prvek('ellipse', { cx: ex, cy: ey, rx: erx + 10, ry: ery + 10, class: 'p7-ar-obrys' })));
      svg.appendChild(ob); ar3d.push([ob, kA]);
      if (rFotka) { rFotka.style.left = cx + 'px'; rFotka.style.top = Math.min(cy + ry * 1.12 + 8, 890) + 'px'; }
    }
    if (g.talirB) {                                         // váha: bylinkový kruh kolem talíře na váze
      const [cx, cy, rx, ry] = g.talirB;
      const kr = prvek('ellipse', { cx, cy, rx: rx + 20, ry: ry + 20, class: 'p7-ar p7-ar-vaha' });
      svg.appendChild(kr); ar3d.push([kr, kB]);
      const dole = Math.min(g.displej ? g.displej[1] + g.displej[3] + 4 : cy + ry * 1.12 + 8, 890);
      if (rVaha) { rVaha.style.left = cx + 'px'; rVaha.style.top = dole + 'px'; }
    }
    s.classList.add('p7-hero');
    rozsvit(+(s.dataset.k || 0));
  }
  function rozsvit(k) { ar3d.forEach(([el, kk]) => el.classList.toggle('je-krok', k >= kk)); }
  s.addEventListener('krok', e => rozsvit(e.detail.k));
  /* dokud se neví, jestli je 3D varianta, není vidět fotka ani řádky (žádné přeskočení z fotky na stolek při přímém skoku) */
  s.classList.add('p7-ceka');
  fetch('media/s07-stul.json').then(o => o.ok ? o.json() : Promise.reject(o.status)).then(g => {
    if (!g || !g.talirA || !g.talirB) return Promise.reject('s07-stul.json neúplný');
    return s.querySelector('.p7-3d-stul').decode().then(() => postav3d(g));
  }).catch(() => { /* render ještě není: zůstane fotka a řádky */ })
    .then(() => s.classList.remove('p7-ceka'));

  /* 7.3 dopředu: po ustálení displeje „s váhou“ jednou pulzne rámeček kolem skutečné váhy na fotce */
  const pravda = s.querySelector('.p7-pravda');
  const bezPulsu = () => pravda.classList.remove('p7-puls');
  pravda.addEventListener('animationend', bezPulsu);

  let krok = 0;
  s.addEventListener('vstup', () => { if (MEDIA.video) { try { video.currentTime = 0; video.play().catch(() => {}); } catch (e) {} } });
  s.addEventListener('krok', e => {
    const kv = +((s.querySelector('.p7-vaha') || {}).dataset || {}).krok || 3;    // krok řádku „s váhou“ (3)
    if (e.detail.k === kv && krok === kv - 1 && !e.detail.hned && !REDUKCE) { bezPulsu(); void pravda.offsetWidth; pravda.classList.add('p7-puls'); }
    else if (e.detail.k !== krok) bezPulsu();
  });
  s.addEventListener('krok', e => {
    const k = e.detail.k, rychle = e.detail.hned || REDUKCE || k < krok;
    radky.forEach(r => {
      const kr = +r.dataset.krok;
      if (kr > k) { cancelAnimationFrame(behy.get(r) || 0); behy.delete(r); r.querySelector('.lcd').classList.remove('stabilni'); }
      else if (rychle) vaha(r, true);
      else if (kr === k) vaha(r, false);                     // právě přidaný řádek: dovážení; starší řádky nechat doběhnout
    });
    if (!e.detail.hned && k < krok) { s.classList.add('p7-ihned'); s.getBoundingClientRect(); requestAnimationFrame(() => s.classList.remove('p7-ihned')); }
    krok = k;
  });
  s.addEventListener('odchod', () => { radky.forEach(r => vaha(r, true)); try { video.pause(); } catch (e) {} });
  s.addEventListener('tisk', () => radky.forEach(r => vaha(r, true)));
})();
