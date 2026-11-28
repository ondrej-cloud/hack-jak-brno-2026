/* 09 · Škálovatelnost (Ondra). Všechno přichází na stisk (data-kroky="3"), řečník řídí tempo; animace běží jen jako reakce na stisk.
   9.0 obří „1 stanice = 1 jídelna“ · 9.1 displej váhy dováží 0 → ~600, pak STABILNÍ, s popiskem ·
   9.2 mapa Česka (modrošedá plocha podnosu) a vlnou od Brna talířky: FNUSA Brno s popiskem, nemocnice (velký se zeleným okrajem),
       domovy (střední), školy (malý), asi za 2,7 s obraz stojí · 9.3 Nemocnice · Domovy · Školy.
   Polohy měst podle zeměpisných souřadnic, školy náhodně kolem měst, ale jen uvnitř obrysu; rozmístění je ilustrační.
   Skok, cesta zpět, tisk a omezený pohyb: rovnou konečný stav daného kroku. */
(function () {
  'use strict';
  const s = document.getElementById('s-skala');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const VEN = 'cubic-bezier(0.16, 1, 0.3, 1)';

  /* promítnutí zeměpisných souřadnic do pravé části plochy (Česko 12,1–18,86° v. d., 48,55–51,06° s. š.) */
  const X0 = 760, W = 1060, Y0 = 290, H = 609;
  const bod = (lon, lat) => [X0 + (lon - 12.1) / 6.76 * W, Y0 + (51.06 - lat) / 2.51 * H];
  const BRNO = bod(16.61, 49.19);
  const KRAJE = [[14.42, 50.08], [18.26, 49.83], [17.25, 49.59], [13.38, 49.74], [15.83, 50.21], [14.47, 48.97], [15.06, 50.77],
    [14.03, 50.66], [15.78, 50.04], [17.67, 49.22], [15.59, 49.40], [12.87, 50.23]];
  const MESTA = [[14.10, 50.15], [13.64, 50.50], [17.90, 49.94], [18.35, 49.68], [18.54, 49.85], [13.82, 50.64], [14.21, 50.78],
    [13.42, 50.46], [15.17, 50.72], [17.11, 49.47], [17.45, 49.46], [15.88, 49.21], [16.05, 48.86], [15.20, 50.03], [14.68, 49.41],
    [14.15, 49.31], [12.37, 50.08], [15.91, 50.56], [17.99, 49.34], [17.46, 49.07], [17.13, 48.85], [16.88, 48.76], [14.90, 50.41],
    [13.29, 49.40], [16.16, 50.42], [16.57, 49.20]];                       // poslední leží v Brně, talířek FNUSA ho zakryje, proto se přeskočí

  /* obrys Česka z cesty v SVG (jen M/L/Z) pro test „bod uvnitř“ */
  const obrys = (s.querySelector('.sk-cesko').getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number)
    .reduce((a, v, n) => (n % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []);
  function uvnitr([x, y]) {
    let in_ = false;
    for (let i = 0, j = obrys.length - 1; i < obrys.length; j = i++) {
      const [xi, yi] = obrys[i], [xj, yj] = obrys[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in_ = !in_;
    }
    return in_;
  }

  /* talířky: polohy, velikosti a časy (pevné semínko, ať vypadá pokaždé stejně) */
  let seme = 7;
  const nah = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += nah(); return (u - 2) / 1.15; };
  const R = { fnusa: 22, velky: 15, stredni: 10, maly: 6 };
  const POPISEK = [1488, 718, 1672, 772];                                   // místo pro popisek FNUSA Brno, sem nic nepokládat
  const talire = [];
  const vzd = p => Math.hypot(p[0] - BRNO[0], p[1] - BRNO[1]);
  const volno = (p, r) => talire.every(t => Math.hypot(t.p[0] - p[0], t.p[1] - p[1]) > t.r + r + 4) &&
    !(p[0] + r > POPISEK[0] && p[0] - r < POPISEK[2] && p[1] + r > POPISEK[1] && p[1] - r < POPISEK[3]);
  talire.push({ p: BRNO, r: R.fnusa, typ: 'fnusa', t: 450 });
  KRAJE.forEach(k => { const p = bod(k[0], k[1]); if (volno(p, R.velky)) talire.push({ p, r: R.velky, typ: 'velky', t: 1000 + vzd(p) * 2.2 }); });
  MESTA.forEach(k => { const p = bod(k[0], k[1]); if (volno(p, R.stredni)) talire.push({ p, r: R.stredni, typ: 'stredni', t: 1250 + vzd(p) * 2.4 + nah() * 150 }); });
  [...KRAJE, ...MESTA].forEach(k => {
    const [x, y] = bod(k[0], k[1]);
    let n = 0;
    for (let pokus = 0; pokus < 30 && n < 2; pokus++) {                     // dvě školy u města, ať je mapa čistá
      const p = [x + gauss() * 44, y + gauss() * 32];
      if (!uvnitr(p) || !volno(p, R.maly)) continue;
      talire.push({ p, r: R.maly, typ: 'maly', t: 1500 + vzd(p) * 2.4 + nah() * 250 });
      n++;
    }
  });

  /* vykreslení: vnější g stojí na místě, vnitřní (.sk-pop) se pokládá */
  const vrstva = s.querySelector('.sk-talire');
  const kruh = (r, trida) => { const c = document.createElementNS(SVGNS, 'circle'); c.setAttribute('r', r); c.setAttribute('class', trida); return c; };
  talire.sort((a, b) => a.t - b.t).forEach(t => {
    const g = document.createElementNS(SVGNS, 'g'), pop = document.createElementNS(SVGNS, 'g');
    g.setAttribute('transform', `translate(${t.p[0].toFixed(1)} ${t.p[1].toFixed(1)})`);
    pop.setAttribute('class', 'sk-pop');
    pop.appendChild(kruh(t.r, 'sk-t-' + t.typ));
    if (t.typ !== 'maly') pop.appendChild(kruh(Math.round(t.r * 0.6), 'sk-t-stred'));
    g.appendChild(pop); vrstva.appendChild(g);
    t.el = pop;
  });

  const lcd = s.querySelector('.sk-lcd'), lcdCislo = lcd.querySelector('.lcd-cislo');
  let animace = [], raf = 0, krok = 0;

  /* displej: po stisku se číslo „dováží“ (rychle nahoru, malý zákmit, obnova po 70 ms jako na displeji) a pak naskočí STABILNÍ */
  function vaha(cil, ms, hned) {
    cancelAnimationFrame(raf);
    lcd.classList.remove('stabilni');
    if (hned || REDUKCE) { lcdCislo.textContent = '~' + cil; lcd.classList.add('stabilni'); return; }
    const t0 = performance.now();
    let posledni = -1;
    const tik = now => {
      const u = Math.min(1, (now - t0) / ms);
      const okno = Math.floor((now - t0) / 70);
      if (okno !== posledni && u < 1) {
        posledni = okno;
        const p = Math.min(1, u / 0.62), zaklad = 1 - Math.pow(1 - p, 3);
        const zakmit = 0.035 * Math.exp(-4 * u) * Math.sin(15 * u);
        lcdCislo.textContent = '~' + Math.max(0, Math.round(cil * (zaklad + zakmit)));
      }
      if (u >= 1) lcdCislo.textContent = '~' + cil;
      if (now - t0 >= ms + 280) { lcd.classList.add('stabilni'); raf = 0; return; }
      raf = requestAnimationFrame(tik);
    };
    lcdCislo.textContent = '~0';
    raf = requestAnimationFrame(tik);
  }

  /* mapa: talířky se pokládají vlnou od Brna (zpoždění odvozená od vzdálenosti, celé asi 2,7 s); rychle = hned konečný stav */
  function mapa(rychle) {
    animace.forEach(a => a.cancel()); animace = [];
    const pridej = (el, kf, o) => animace.push(el.animate(kf, Object.assign({ fill: 'backwards', easing: 'linear' }, o)));
    talire.forEach(t => pridej(t.el, [
      { opacity: 0, transform: 'scale(0.35)', easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
      { opacity: 1, transform: 'scale(1.1)', offset: 0.6, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' },
      { opacity: 1, transform: 'none' }
    ], { delay: Math.max(0, (t.t - 450) * 0.7), duration: t.typ === 'fnusa' ? 600 : 420 }));
    pridej(s.querySelector('.sk-fnusa'), [{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { delay: 250, duration: 500, easing: VEN });
    if (rychle || REDUKCE) animace.forEach(a => a.finish());
  }

  /* cesta zpět: deck už přepnul třídy .je, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('sk-ihned'); s.getBoundingClientRect(); s.classList.remove('sk-ihned'); }

  /* kroky: dopředu o jeden = animace nové věci; skok, zpět, tisk = konečný stav */
  s.addEventListener('krok', e => {
    const k = e.detail.k, rychle = e.detail.hned || REDUKCE || k < krok;
    if (rychle) { vaha(600, 0, true); mapa(true); if (k < krok) bezPrechodu(); }
    else {
      if (k === 1) vaha(600, 1300);
      if (k === 2) mapa(false);
    }
    krok = k;
  });
  s.addEventListener('odchod', () => { vaha(600, 0, true); animace.forEach(a => a.finish()); });
  s.addEventListener('tisk', () => { vaha(600, 0, true); mapa(true); });
})();
