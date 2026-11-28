/* 10 · Konec (Ondra). Body světla (jako body 3D kamery ze slajdu 8) jsou rozsypané po tmě a během věty
   „Chceme to vyzkoušet…“ se slétnou do nápisu Dosyta vpravo uprostřed. Pak obraz stojí, žádná smyčka.
   Texty přicházejí podle řeči: 1,5× hned, nadpis 3 s, pilot 5,6 s, tým 10,5 s. */
(function () {
  'use strict';
  const s = document.getElementById('s-konec');
  if (!s) return;
  const c = s.querySelector('.konec-body'), g = c.getContext('2d');
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const barva = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#fff';
  const CASY = [['.konec-cislo', 250], ['.konec-nadpis', 3000], ['.konec-pilot', 5600], ['.konec-tym', 10500]];
  const SLET = 5200, SLET_MS = 2600;                       // body se slétají od 5,2 s, každý asi 1,6 s se zpožděním
  const NAPIS = { text: 'Dosyta', x: 1470, y: 600, vel: 200 };

  let seme = 3;
  const nah = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  let body = null, SP = null;
  function priprav() {
    const o = document.createElement('canvas'); o.width = 1920; o.height = 1080;
    const x = o.getContext('2d');
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 ' + NAPIS.vel + 'px ' + (getComputedStyle(s).fontFamily || 'sans-serif');
    x.fillText(NAPIS.text, NAPIS.x, NAPIS.y);
    const d = x.getImageData(0, 0, 1920, 1080).data, cil = [];
    for (let y = 0; y < 1080; y += 6) for (let xx = 0; xx < 1920; xx += 6) if (d[(y * 1920 + xx) * 4 + 3] > 128) cil.push([xx, y]);
    body = cil.map(p => ({ cx: p[0] + (nah() - 0.5) * 3, cy: p[1] + (nah() - 0.5) * 3, sx: 80 + nah() * 1760, sy: 60 + nah() * 960, z: nah() * 900, j: 0.55 + nah() * 0.45 }));
    const r = 6, sp = document.createElement('canvas'); sp.width = sp.height = r * 2;
    const sx = sp.getContext('2d'), gr = sx.createRadialGradient(r, r, 0, r, r, r), j = barva('--svetlo-jadro');
    gr.addColorStop(0, j); gr.addColorStop(0.3, j); gr.addColorStop(1, 'rgba(0,0,0,0)');
    sx.fillStyle = gr; sx.fillRect(0, 0, r * 2, r * 2); SP = sp;
  }
  const hladce = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  function kresli(t) {
    g.clearRect(0, 0, 1920, 1080);
    g.globalCompositeOperation = 'lighter';
    for (const b of body) {
      const u = hladce((t - SLET - b.z) / (SLET_MS - 900));
      const x = b.sx + (b.cx - b.sx) * u, y = b.sy + (b.cy - b.sy) * u;
      g.globalAlpha = b.j * (0.22 + 0.78 * u) * Math.min(1, t / 900);
      g.drawImage(SP, x - 6, y - 6);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  let raf = 0, t0 = 0, casovace = [];
  const KONEC = SLET + SLET_MS + 100;
  function smycka(now) { const t = now - t0; kresli(t); raf = t < KONEC ? requestAnimationFrame(smycka) : 0; }
  function zastav() { cancelAnimationFrame(raf); casovace.forEach(clearTimeout); casovace = []; }
  function konecnyStav() { CASY.forEach(([sel]) => s.querySelector(sel).classList.add('je')); kresli(KONEC + 1000); }

  s.addEventListener('vstup', e => {
    if (!body) priprav();
    zastav();
    CASY.forEach(([sel]) => s.querySelector(sel).classList.remove('je'));
    if (e.detail && e.detail.dopredu && !REDUKCE) {
      CASY.forEach(([sel, ms]) => casovace.push(setTimeout(() => s.querySelector(sel).classList.add('je'), ms)));
      t0 = performance.now(); raf = requestAnimationFrame(smycka);
    } else konecnyStav();
  });
  s.addEventListener('odchod', zastav);
  addEventListener('beforeprint', () => { if (!body) priprav(); konecnyStav(); });
})();
