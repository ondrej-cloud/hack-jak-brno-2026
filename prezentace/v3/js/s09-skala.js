/* 09 · Škálovatelnost (Ondra). Noční mapa Česka ze světel (bez hranic, jen polohy měst podle zeměpisných souřadnic).
   Vstup: rozsvítí se FNUSA v Brně, od ní se vlnou rozsvítí stanice v krajských nemocnicích (velká světla), v dalších městech
   (střední: nemocnice a domovy pro seniory) a kolem nich malá světla školních jídelen. Asi za 5 s obraz stojí, žádná smyčka.
   Rozmístění je ilustrační (štítek ve zdroji), čísla na slajdu jsou jen ~600 porcí FNUSA. */
(function () {
  'use strict';
  const s = document.getElementById('s-skala');
  if (!s) return;
  const c = s.querySelector('.skala-mapa'), g = c.getContext('2d');
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const barva = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#fff';

  /* promítnutí zeměpisných souřadnic do pravé části plochy (Česko 12,1–18,86° v. d., 48,55–51,06° s. š.) */
  const X0 = 760, W = 1060, Y0 = 290, H = 609;
  const bod = (lon, lat) => [X0 + (lon - 12.1) / 6.76 * W, Y0 + (51.06 - lat) / 2.51 * H];
  const BRNO = bod(16.61, 49.19);
  const KRAJE = [[14.42, 50.08], [18.26, 49.83], [17.25, 49.59], [13.38, 49.74], [15.83, 50.21], [14.47, 48.97], [15.06, 50.77],
    [14.03, 50.66], [15.78, 50.04], [17.67, 49.22], [15.59, 49.40], [12.87, 50.23]];
  const MESTA = [[14.10, 50.15], [13.64, 50.50], [17.90, 49.94], [18.35, 49.68], [18.54, 49.85], [13.82, 50.64], [14.21, 50.78],
    [13.42, 50.46], [15.17, 50.72], [17.11, 49.47], [17.45, 49.46], [15.88, 49.21], [16.05, 48.86], [15.20, 50.03], [14.68, 49.41],
    [14.15, 49.31], [12.37, 50.08], [15.91, 50.56], [17.99, 49.34], [17.46, 49.07], [17.13, 48.85], [16.88, 48.76], [14.90, 50.41],
    [13.29, 49.40], [16.16, 50.42], [16.57, 49.20]];
  let seme = 5;
  const nah = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += nah(); return (u - 2) / 1.15; };
  const svetla = [];
  const vzd = p => Math.hypot(p[0] - BRNO[0], p[1] - BRNO[1]);
  svetla.push({ p: BRNO, vel: 'fnusa', t: 200 });
  KRAJE.forEach(k => { const p = bod(k[0], k[1]); svetla.push({ p, vel: 'velka', t: 900 + vzd(p) * 3.2 }); });
  MESTA.forEach(k => { const p = bod(k[0], k[1]); svetla.push({ p, vel: 'stredni', t: 1300 + vzd(p) * 3.4 + nah() * 300 }); });
  [...KRAJE, ...MESTA].forEach(k => {
    const [x, y] = bod(k[0], k[1]);
    for (let i = 0; i < 5; i++) {
      const p = [x + gauss() * 46, y + gauss() * 34];
      svetla.push({ p, vel: 'mala', t: 1700 + vzd(p) * 3.4 + nah() * 700 });
    }
  });
  const KONEC = Math.max(...svetla.map(l => l.t)) + 700;

  function sprite(b, r) {
    const o = document.createElement('canvas'); o.width = o.height = r * 2;
    const x = o.getContext('2d'), gr = x.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, b); gr.addColorStop(0.18, b); gr.addColorStop(0.45, 'rgba(255,180,84,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, r * 2, r * 2); return o;
  }
  let SP = null;
  const VEL = { fnusa: 46, velka: 30, stredni: 18, mala: 9 };
  function sprity() { const j = barva('--svetlo-jadro'); SP = {}; Object.keys(VEL).forEach(k => { SP[k] = sprite(j, VEL[k]); }); }

  let raf = 0, t0 = 0;
  const hladce = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  function kresli(t) {
    g.clearRect(0, 0, 1920, 1080);
    g.globalCompositeOperation = 'lighter';
    for (const l of svetla) {
      const u = hladce((t - l.t) / 650);
      if (u <= 0) continue;
      const sp = SP[l.vel], k = l.vel === 'fnusa' ? 1 + 0.35 * Math.max(0, 1 - (t - l.t) / 1200) : 1;
      g.globalAlpha = u * (l.vel === 'mala' ? 0.7 : 1);
      g.drawImage(sp, l.p[0] - sp.width * k / 2, l.p[1] - sp.height * k / 2, sp.width * k, sp.height * k);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const u = hladce((t - 400) / 600);                                     // popisek FNUSA u prvního světla
    if (u > 0) {
      g.globalAlpha = u; g.fillStyle = barva('--svetlo');
      g.font = '600 26px ' + (getComputedStyle(s).fontFamily || 'sans-serif');
      g.fillText('FNUSA Brno', BRNO[0] + 30, BRNO[1] + 9); g.globalAlpha = 1;
    }
  }
  function smycka(now) { const t = now - t0; kresli(t); raf = t < KONEC ? requestAnimationFrame(smycka) : 0; }

  s.addEventListener('vstup', e => {
    if (!SP) sprity();
    cancelAnimationFrame(raf);
    if (e.detail && e.detail.dopredu && !REDUKCE) { t0 = performance.now(); raf = requestAnimationFrame(smycka); } else kresli(KONEC);
  });
  s.addEventListener('odchod', () => cancelAnimationFrame(raf));
  addEventListener('beforeprint', () => { if (!SP) sprity(); kresli(KONEC); });
})();
