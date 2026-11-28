/* Snímek 4 · Dojezeno to změří samo. Bez stisků (data-kroky="0"), děj jede sám pod řečí:
   0,45 s klip A (podnos s lístečkem zajede do vozíku, vozík odjede chodbou) → klip B (jídelna: kužel 3D kamery, body LiDARu,
   displej váhy) → poslední snímek B zůstane → body světla letí z talíře na obrazovku lékaře, výsledek po složkách → „0 psaní“.
   Když video nejde přehrát (Safari v úsporném režimu), zůstane poslední snímek a HTML část jede dál. Návrat zpět, skok adresou,
   tisk a omezený pohyb = rovnou konečný stav. */
(function () {
  'use strict';
  const s = document.getElementById('s-dojezeno-zmeri-samo');
  if (!s) return;
  const vA = s.querySelector('.s04-klip-a'), vB = s.querySelector('.s04-klip-b');
  const platno = s.querySelector('.s04-let');
  const ctx = platno && platno.getContext ? platno.getContext('2d') : null;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* kotvy v pixelech plochy 1920 × 1080: talíř v posledním snímku klipu B (vyroba/3d/v3-s04, kotvy_px_konec) a obrazovka */
  const TALIR = { x: 955, y: 692, rx: 92, ry: 21 };
  const OBR = { x: 1330, y: 190 };                       /* levý horní roh SVG obrazovky (css) */
  const KRUH = { x: OBR.x + 110, y: OBR.y + 125, r: 62, n: 40 };
  const SLOUPCE = [{ x: OBR.x + 213, y: OBR.y + 91 }, { x: OBR.x + 213, y: OBR.y + 125 }, { x: OBR.x + 213, y: OBR.y + 159 }];
  const CASY = { startA: 450, letDelka: 1500, poLetuSloupce: 150, nula: 1600, hlidacA: 7000, hlidacB: 7000 };

  let casovace = [], snimek = 0, beh = 0;
  const pozdeji = (f, ms) => casovace.push(setTimeout(f, ms));
  const barva = jm => getComputedStyle(s).getPropertyValue(jm).trim() || '#fff1d6';

  function zastavVse() {
    beh++;
    casovace.forEach(clearTimeout); casovace = [];
    if (snimek) cancelAnimationFrame(snimek);
    snimek = 0;
    [vA, vB].forEach(v => { if (!v) return; try { v.pause(); } catch (e) {} v.onended = null; });
    if (ctx) ctx.clearRect(0, 0, 1920, 1080);
  }
  function tridy(seznam) {
    ['s04-obrazovka-je', 's04-talir-je', 's04-sloupce', 's04-nula-je'].forEach(t => s.classList.toggle(t, seznam.includes(t)));
  }

  /* konečný stav hned: poslední snímek, obrazovka s výsledkem, 0 psaní */
  function konecHned() {
    zastavVse();
    s.classList.add('s04-hned');
    s.dataset.faze = 'konec';
    if (platno) platno.classList.remove('zhasni');
    tridy(['s04-obrazovka-je', 's04-talir-je', 's04-sloupce', 's04-nula-je']);
    s.getBoundingClientRect();
    s.classList.remove('s04-hned');
  }

  /* body světla z talíře do kruhu na obrazovce a k sloupcům výsledku */
  function letDat(id, hotovo) {
    if (!ctx || REDUKCE) { hotovo(); return; }
    const jadro = barva('--svetlo-jadro'), zare = barva('--svetlo');
    const body = [];
    const nahoda = (a, b) => a + Math.random() * (b - a);
    const cile = [];
    for (let k = 0; k < KRUH.n; k++) {
      const u = k * 2 * Math.PI / KRUH.n;
      cile.push({ x: KRUH.x + KRUH.r * Math.cos(u), y: KRUH.y + KRUH.r * Math.sin(u) });
    }
    SLOUPCE.forEach(c => { for (let k = 0; k < 4; k++) cile.push({ x: c.x + k * 2, y: c.y }); });
    cile.forEach((c, k) => {
      const u = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random());
      const sx = TALIR.x + TALIR.rx * r * Math.cos(u), sy = TALIR.y + TALIR.ry * r * Math.sin(u);
      body.push({ sx, sy, cx: sx + (c.x - sx) * nahoda(0.25, 0.45), cy: Math.min(sy, c.y) - nahoda(120, 220), tx: c.x, ty: c.y,
                  zpozdeni: nahoda(0, 420) + (k >= KRUH.n ? 260 : 0), delka: nahoda(950, 1250), r: k >= KRUH.n ? 2.2 : 2.5 });
    });
    const t0 = performance.now(), konec = Math.max(...body.map(b => b.zpozdeni + b.delka));
    const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const kresli = t => {
      if (id !== beh) return;
      const cas = t - t0;
      ctx.clearRect(0, 0, 1920, 1080);
      ctx.save();
      ctx.shadowColor = zare; ctx.shadowBlur = 18; ctx.fillStyle = jadro;
      const bod = (b, e) => { const m = 1 - e; return [m * m * b.sx + 2 * m * e * b.cx + e * e * b.tx, m * m * b.sy + 2 * m * e * b.cy + e * e * b.ty]; };
      for (const b of body) {
        if (cas < b.zpozdeni) continue;
        const u = Math.min(1, (cas - b.zpozdeni) / b.delka), e = ease(u);
        const r = 3.4 + (b.r - 3.4) * e, a = Math.min(1, u * 6);
        for (let k = 3; k >= 1; k--) {                 /* krátká stopa za bodem */
          if (e - k * 0.035 <= 0 || u >= 1) continue;
          const [x, y] = bod(b, e - k * 0.035);
          ctx.globalAlpha = a * (0.22 - k * 0.05);
          ctx.beginPath(); ctx.arc(x, y, r * (1 - k * 0.15), 0, 2 * Math.PI); ctx.fill();
        }
        const [x, y] = bod(b, e);
        ctx.globalAlpha = a;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      }
      ctx.restore();
      if (cas < konec) snimek = requestAnimationFrame(kresli);
      else { snimek = 0; hotovo(); }
    };
    snimek = requestAnimationFrame(kresli);
  }

  /* HTML část po posledním snímku: obrazovka, let dat, sloupce, 0 psaní */
  function cast2(id) {
    if (id !== beh) return;
    s.dataset.faze = 'konec';
    tridy(['s04-obrazovka-je']);
    if (platno) platno.classList.remove('zhasni');
    letDat(id, () => {
      if (id !== beh) return;
      tridy(['s04-obrazovka-je', 's04-talir-je']);
      pozdeji(() => { if (platno) platno.classList.add('zhasni'); }, 60);
      pozdeji(() => { if (id === beh) tridy(['s04-obrazovka-je', 's04-talir-je', 's04-sloupce']); }, CASY.poLetuSloupce);
      pozdeji(() => { if (id === beh) tridy(['s04-obrazovka-je', 's04-talir-je', 's04-sloupce', 's04-nula-je']); }, CASY.nula);
    });
  }

  function hraj(v) {
    if (!v) return Promise.reject(new Error('chybí video'));
    try { v.currentTime = 0; } catch (e) {}
    const p = v.play();
    return p && p.then ? p : Promise.resolve();
  }

  function start() {
    zastavVse();
    const id = beh;
    s.classList.add('s04-hned');
    s.dataset.faze = 'a';
    tridy([]);
    if (platno) platno.classList.remove('zhasni');
    [vA, vB].forEach(v => { if (v) { try { v.currentTime = 0; } catch (e) {} } });
    s.getBoundingClientRect();
    s.classList.remove('s04-hned');
    let bylB = false, bylKonec = false;
    const naKonec = () => { if (bylKonec || id !== beh) return; bylKonec = true; cast2(id); };
    const naB = () => {
      if (bylB || id !== beh) return;
      bylB = true;
      hraj(vB).then(() => {
        if (id !== beh) return;
        s.dataset.faze = 'b';
        vB.onended = naKonec;
        pozdeji(naKonec, CASY.hlidacB);
      }).catch(naKonec);
    };
    pozdeji(() => {
      if (id !== beh) return;
      hraj(vA).then(() => {
        if (id !== beh) return;
        vA.onended = naB;
        pozdeji(naB, CASY.hlidacA);
      }).catch(() => naKonec());
    }, CASY.startA);
  }

  s.addEventListener('vstup', e => {
    if (REDUKCE || !(e.detail && e.detail.dopredu)) konecHned();
    else start();
  });
  s.addEventListener('odchod', () => { zastavVse(); });
  s.addEventListener('tisk', konecHned);
  /* výchozí podoba před prvním vstupem (a bez skriptu decku): konečný stav */
  s.dataset.faze = 'konec';
  tridy(['s04-obrazovka-je', 's04-talir-je', 's04-sloupce', 's04-nula-je']);
})();
