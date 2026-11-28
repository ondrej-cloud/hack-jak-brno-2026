/* Slajd 6 · Víme, co vám chutná (Honza). Jeden stav (data-kroky="0"), nic se nekliká.
   Prvky s třídou .pozde přijdou s řečí podle data-cas (ms od vstupu): návrh jídla, „rozhoduje terapeut“, talíř, třetina.
   Talíř: plná porce, jídlo mizí po soustech (6 soust po 40°), zbude třetina (120° nahoře vpravo) a drobky.
   Až budou rendery media/s06-talir-00.png … 11.png, nastav RENDER_SNIMKY = 12 a přehrají se místo kresby.
   Zpět, adresa #6 a tisk: rovnou konečný stav. */
(function () {
  'use strict';
  const RENDER_SNIMKY = 0;                       // 12 = přehrát media/s06-talir-00…11.png místo kresby
  const SOUSTO_MS = 230;                         // rozestup soust
  const s = document.getElementById('s-chut');
  if (!s) return;

  /* kresba talíře: 9 výsečí po 40° od 12 hodin po směru; 0–2 = zbylá třetina, 3–8 se snědí */
  const NS = 'http://www.w3.org/2000/svg';
  const g = s.querySelector('.p6-jidlo'), dr = s.querySelector('.p6-drobky');
  const C = 200, R = 134;
  const bod = (uhel, r) => [C + r * Math.cos(uhel * Math.PI / 180), C + r * Math.sin(uhel * Math.PI / 180)];
  let nahoda = 7;                                // pevná „náhoda“, ať je talíř pokaždé stejný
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
    for (let i = 0; i < 4; i++) {                // kousky jídla ve výseči
      const u = a0 + 6 + rnd() * 28, r = 40 + rnd() * 80;
      const [x, y] = bod(u, r);
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', (6 + rnd() * 7).toFixed(1));
      c.setAttribute('class', 'p6-vysec kus');
      sk.appendChild(c);
    }
    g.appendChild(sk);
    vysece.push(sk);
    if (k >= 3) for (let i = 0; i < 3; i++) {    // drobky na snězené části
      const [x, y] = bod(a0 + rnd() * 40, 30 + rnd() * 100);
      const d = document.createElementNS(NS, 'circle');
      d.setAttribute('cx', x.toFixed(1)); d.setAttribute('cy', y.toFixed(1)); d.setAttribute('r', (2.5 + rnd() * 2).toFixed(1));
      d.setAttribute('class', 'p6-drobek');
      dr.appendChild(d);
    }
  }
  const obal = s.querySelector('.p6-talir-obal'), svg = s.querySelector('.p6-talir');
  const render = document.createElement('img');           // obrázek renderu vznikne jen tehdy, když rendery jsou
  render.className = 'p6-render'; render.alt = ''; render.hidden = true;
  if (RENDER_SNIMKY) obal.appendChild(render);
  const snimek = n => 'media/s06-talir-' + String(n).padStart(2, '0') + '.png';
  if (RENDER_SNIMKY) { svg.style.display = 'none'; render.hidden = false; render.src = snimek(0); for (let n = 1; n < RENDER_SNIMKY; n++) { const i = new Image(); i.src = snimek(n); } }

  let casovace = [];
  const zrus = () => { casovace.forEach(clearTimeout); casovace = []; };
  const pozde = () => Array.from(s.querySelectorAll('.pozde'));
  const pozdeji = (f, ms) => casovace.push(setTimeout(f, ms));

  function plny() {
    vysece.forEach(v => v.querySelectorAll('.p6-vysec').forEach(e => e.classList.remove('snezeno')));
    obal.classList.remove('dojedeno');
    if (RENDER_SNIMKY) render.src = snimek(0);
  }
  function dojedeny() {
    vysece.forEach((v, k) => { if (k >= 3) v.querySelectorAll('.p6-vysec').forEach(e => e.classList.add('snezeno')); });
    obal.classList.add('dojedeno');
    if (RENDER_SNIMKY) render.src = snimek(RENDER_SNIMKY - 1);
  }
  function jez() {
    if (RENDER_SNIMKY) { for (let n = 1; n < RENDER_SNIMKY; n++) pozdeji(() => { render.src = snimek(n); }, 400 + n * 140); return; }
    const poradi = [8, 7, 6, 5, 4, 3];          // sousta proti směru, od 12 hodin doleva
    poradi.forEach((k, i) => pozdeji(() => vysece[k].querySelectorAll('.p6-vysec').forEach(e => e.classList.add('snezeno')), 500 + i * SOUSTO_MS));
    pozdeji(() => obal.classList.add('dojedeno'), 500 + poradi.length * SOUSTO_MS);
  }

  function hned() {
    zrus();
    s.classList.add('p6-ihned', 'p6-hotovo');
    pozde().forEach(e => e.classList.add('je'));
    dojedeny();
    s.getBoundingClientRect();
    requestAnimationFrame(() => s.classList.remove('p6-ihned'));
  }

  s.addEventListener('vstup', e => {
    zrus();
    if (!e.detail || !e.detail.dopredu) { hned(); return; }
    s.classList.remove('p6-hotovo');
    pozde().forEach(el => el.classList.remove('je'));
    plny();
    s.getBoundingClientRect();
    pozdeji(() => s.classList.add('p6-hotovo'), 60);
    pozde().forEach(el => pozdeji(() => {
      el.classList.add('je');
      if (el === obal) jez();
    }, +(el.dataset.cas || 0)));
  });
  s.addEventListener('odchod', zrus);
  s.addEventListener('tisk', hned);
})();
