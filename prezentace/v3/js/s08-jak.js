/* 08 · Jak to děláme (Ondra). Skutečný podnos z FNUSA (fotka z 28. 11.) jako svítící body 3D kamery, shora.
   Body spočítal skript z fotky předem (js/s08-jak-body.js), fotka sama se na web nedává (byl na ní člověk).
   Vstup: světelná rovina kamery přejede podnos shora dolů a body se za ní rozsvítí (1,7 s), pak obraz stojí (žádná smyčka).
   Krok 1: talíř se zbytky odletí doprava přes čárkovanou hranici VEN (1,4 s), podnos, polévka a příbor zůstanou.
   Teplé světlo = jídlo (to se měří), studená bílá = podnos a nádobí. Barvy z css/00-tema.css. */
(function () {
  'use strict';
  const s = document.getElementById('s-jak');
  if (!s || !window.S08_BODY) return;
  const c = s.querySelector('.jak-body'), g = c.getContext('2d');
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const barva = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#fff';

  /* fotka 400 × 300 → plocha: vlevo od textu, x 130–1050, y 235–925 */
  const X0 = 130, Y0 = 235, K = 2.3;
  const TALIR_X = X0 + 205.7 * K;                     // střed talíře na ploše (≈ 603)
  const ODLET = 1500 - TALIR_X;                       // v kroku 1 doletí talíř na x ≈ 1500
  const body = window.S08_BODY.map(([x, y, typ, jas]) => ({ x: X0 + x * K, y: Y0 + y * K, typ, jas }));
  const JIDLO = { jt: 1, jm: 1 }, ODLETA = { jt: 1, t: 1 };
  const YMIN = Y0, YMAX = Y0 + 300 * K;

  function sprite(b, r) {
    const o = document.createElement('canvas'); o.width = o.height = r * 2;
    const x = o.getContext('2d'), gr = x.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, b); gr.addColorStop(0.28, b); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, r * 2, r * 2); return o;
  }
  let SP = null;
  function sprity() { SP = { teple: sprite(barva('--svetlo-jadro'), 4), chladne: sprite(barva('--plan'), 4), podnos: sprite(barva('--plan-tlumena'), 4) }; }

  let raf = 0, t0 = 0, rezim = 'klid', dx = 0, sken = 1;
  const hladce = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  function kresli() {
    g.clearRect(0, 0, 1920, 1080);
    g.globalCompositeOperation = 'lighter';
    const yS = YMIN - 30 + (YMAX - YMIN + 60) * sken;
    for (const b of body) {
      if (b.y > yS) continue;
      const fade = Math.min(1, (yS - b.y) / 60);
      const sp = JIDLO[b.typ] ? SP.teple : b.typ === 'p' ? SP.podnos : SP.chladne;
      g.globalAlpha = b.jas * fade * (JIDLO[b.typ] ? 0.82 : 1);
      g.drawImage(sp, b.x + (ODLETA[b.typ] ? dx : 0) - sp.width / 2, b.y - sp.height / 2);
    }
    if (sken < 1) {                                                        // světelná rovina 3D kamery
      const gr = g.createLinearGradient(0, yS - 46, 0, yS + 6);
      gr.addColorStop(0, 'rgba(255,194,122,0)'); gr.addColorStop(1, 'rgba(255,194,122,0.26)');
      g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(X0 - 30, yS - 46, 300 * K + 60, 52);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function smycka(now) {
    const u = now - t0;
    if (rezim === 'sken') { sken = hladce(u / 1700); if (u >= 1700) { sken = 1; rezim = 'klid'; } }
    else if (rezim === 'odlet') { dx = ODLET * hladce((u - 150) / 1400); if (u >= 1550) { dx = ODLET; rezim = 'klid'; } }
    kresli();
    raf = rezim === 'klid' ? 0 : requestAnimationFrame(smycka);
  }
  function spust(r) { cancelAnimationFrame(raf); rezim = r; t0 = performance.now(); raf = requestAnimationFrame(smycka); }

  s.addEventListener('vstup', e => {
    if (!SP) sprity();
    dx = (+s.dataset.k || 0) >= 1 ? ODLET : 0;
    if (e.detail && e.detail.dopredu && !REDUKCE) { sken = 0; spust('sken'); } else { sken = 1; rezim = 'klid'; kresli(); }
  });
  s.addEventListener('krok', e => {
    if (!SP) sprity();
    const k = e.detail.k;
    if (k >= 1 && !e.detail.hned && !REDUKCE) { sken = 1; spust('odlet'); return; }
    cancelAnimationFrame(raf); rezim = 'klid'; dx = k >= 1 ? ODLET : 0; sken = 1; kresli();
  });
  s.addEventListener('odchod', () => { cancelAnimationFrame(raf); rezim = 'klid'; });
  addEventListener('beforeprint', () => { if (!SP) sprity(); sken = 1; dx = 0; kresli(); });
})();
