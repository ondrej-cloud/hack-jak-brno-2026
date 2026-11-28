/* 07 · Funguje to (Honza). Všechno na stisk (data-kroky="3"), nic podle času: 7.1 od oka · 7.2 jen fotka · 7.3 s váhou.
   ČÍSLA SE DOPLŇUJÍ TADY v SADY (null = X na displeji, čárkovaný pruh a X v řeči). Čísla jen z měření, žádné odhady.
   POUZIT = 'mereni' (dnešní měření) nebo 'api' (záloha: test přes Claude API, podklady/test-api/, 12 nádob).
   Délka pruhu = chyba poměrem k největší z vyplněných. Po stisku displej číslo „dováží“ (rychle nahoru, malý zákmit,
   obnova po 70 ms jako na váze, stejně jako ~600 na slajdu 9) a naskočí STABILNÍ. Skok, cesta zpět, tisk: hned konečný stav. */
(function () {
  'use strict';

  const POUZIT = 'api';                // rozhodnuto 28. 11. večer: záloha z testu přes API; od oka = Favaretto 2026 (6 z 10 zápisů sedí), ne gramy
  const SADY = {
    mereni: {
      od_oka_g: null,          // průměrná chyba odhadu od oka (g)
      jen_fotka_g: null,       // průměrná chyba samotné fotky (g)
      s_vahou_g: null,         // průměrná chyba Dosyty s váhou (g)
      n: null,                 // počet změřených podnosů
      co: 'průměrná chyba snědeného na podnos',
      zdroj: 'Měření proti kuchyňské váze, jídelna FNUSA, 28. 11. 2026'
    },
    api: {
      od_oka_g: null,
      od_oka_text: '6/10',     // od oka se v gramech neměřilo: karta sedí s váhou jen u 6 z 10 zápisů (Favaretto 2026)
      od_oka_jednotka: 'sedí',
      jen_fotka_g: 61,
      s_vahou_g: 0,
      n: 12,
      co: 'průměrná chyba na nádobu',
      zdroj: 'Test přes Claude API, nádoby na kuchyňské váze, 28. 11. 2026'
    }
  };
  const MEDIA = { video: null };      // 'media/s07-mereni.mp4' = video z měření místo fotky
  const DOVAZENI_MS = 1100;

  const s = document.getElementById('s-funguje');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DATA = SADY[POUZIT] || SADY.mereni;
  const je = v => v !== null && v !== undefined;
  const fmt = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const tvar = n => n === 1 ? 'podnos' : (n >= 2 && n <= 4 ? 'podnosy' : 'podnosů');

  /* v testu přes API řádek bez čísla (od oka) není: skrýt ho, zbylé řádky přečíslovat na kroky 1, 2 a posadit pod sebe */
  if (POUZIT === 'api') {
    const vse = Array.from(s.querySelectorAll('.p7-radek[data-klic]'));
    const zustava = vse.filter(r => je(DATA[r.dataset.klic]) || (r.dataset.klic === 'od_oka_g' && DATA.od_oka_text));
    vse.filter(r => !zustava.includes(r)).forEach(r => r.remove());
    zustava.forEach((r, i) => { r.dataset.krok = String(i + 1); r.style.top = (zustava.length > 2 ? 350 + i * 225 : 380 + i * 250) + 'px'; });
    s.dataset.kroky = String(zustava.length);
  }

  /* pruhy a displeje */
  const radky = Array.from(s.querySelectorAll('.p7-radek[data-klic]'));
  const hodnoty = radky.map(r => DATA[r.dataset.klic]).filter(je);
  const max = hodnoty.length ? Math.max(...hodnoty) : 0;
  radky.forEach(r => {
    const v = DATA[r.dataset.klic];
    const text = r.dataset.klic === 'od_oka_g' && DATA.od_oka_text;
    if (text) { r.classList.add('p7-text'); r.querySelector('.lcd-jednotka').textContent = DATA.od_oka_jednotka || ''; r.querySelector('.p7-co').textContent = 'od oka'; r.style.setProperty('--w', '1'); r.querySelector('.p7-hodnota').dataset.duch = ''; }
    r.querySelector('.p7-hodnota').textContent = je(v) ? fmt(v) : (text || 'X');
    r.classList.toggle('p7-chybi', !je(v) && !text);
    if (je(v)) r.style.setProperty('--w', max > 0 ? (v / max).toFixed(3) : '0');
  });

  /* řádek zdroje: odkud, n a co je chyba */
  const n = DATA.n;
  const kus = POUZIT === 'api' ? (n ? n + ' nádob' : 'n = X') : (n ? 'n = ' + n + ' ' + tvar(n) : 'n = X podnosů');
  s.querySelector('.p7-zdroj').textContent = [DATA.zdroj, kus, DATA.co].join(' · ');

  /* řeč: X postupně nahradit čísly (pořadí od oka, fotka, s váhou); v testu přes API je řeč jiná (návrh, Ondra upraví kostru) */
  const pozn = s.querySelector('script.poznamky-data');
  if (POUZIT === 'api') pozn.textContent = JSON.stringify(['1:52–2:12 · Honza',
    'Jak přesné je to proti váze?',
    '[mezerník] Karta od oka sedí s váhou jen u šesti zápisů z deseti.',
    '[mezerník] Samotná fotka se na našich dvanácti nádobách spletla v průměru o ' + fmt(DATA.jen_fotka_g) + ' gramů,',
    '[mezerník] s váhou máme celkové gramy zbytků přesně a fotka je jen rozdělí na složky.',
    'Zdroje: test přes Claude API, 12 nádob na kuchyňské váze, 28. 11. 2026 (podklady/test-api/): jen fotka 61 g chyba na nádobu (26 %), s váhou přesné gramy. Odhad od oka v tomhle testu není. Řeč je návrh, v kostře ji upraví Ondra.']);
  else try {
    const p = JSON.parse(pozn.textContent);
    const cisla = [DATA.od_oka_g, DATA.jen_fotka_g, DATA.s_vahou_g];
    let k = 0;
    for (let i = 1; i < p.length; i++) {
      if (p[i].startsWith('Zdroje:')) continue;
      p[i] = p[i].replace(/\bX\b/g, m => { const v = cisla[k++]; return je(v) ? fmt(v) : m; });
    }
    pozn.textContent = JSON.stringify(p);
  } catch (e) { /* poznámky nechat beze změny */ }

  /* video z měření místo fotky, když je */
  const foto = s.querySelector('.p7-foto'), video = s.querySelector('.p7-video');
  if (MEDIA.video) { video.src = MEDIA.video; video.hidden = false; foto.hidden = true; s.querySelector('.p7-cip-text').textContent = 'Video · měření · FNUSA'; }

  /* displej: po stisku se číslo „dováží“, pak STABILNÍ */
  const behy = new Map();
  function vaha(r, hned) {
    const v = DATA[r.dataset.klic], cil = r.querySelector('.p7-hodnota'), lcd = r.querySelector('.lcd');
    cancelAnimationFrame(behy.get(r) || 0);
    lcd.classList.remove('stabilni');
    if (!je(v)) { const t = r.dataset.klic === 'od_oka_g' && DATA.od_oka_text; cil.textContent = t || 'X'; if (t) lcd.classList.add('stabilni'); return; }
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
        cil.textContent = fmt(Math.max(0, v * (zaklad + zakmit)));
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
    s.querySelector('.p7-3d-stul').src = 'media/s07-stul.jpg';
    s.classList.add('p7-hero');
    rozsvit(+(s.dataset.k || 0));
  }
  function rozsvit(k) { ar3d.forEach(([el, kk]) => el.classList.toggle('je-krok', k >= kk)); }
  s.addEventListener('krok', e => rozsvit(e.detail.k));
  fetch('media/s07-stul.json').then(o => o.ok ? o.json() : Promise.reject(o.status)).then(g => {
    if (!g || !g.talirA || !g.talirB) return;
    const zk = new Image(); zk.onload = () => postav3d(g); zk.src = 'media/s07-stul.jpg';
  }).catch(() => { /* render ještě není: zůstane fotka a řádky */ });

  /* 7.3 dopředu: po ustálení displeje „s váhou“ jednou pulzne rámeček kolem skutečné váhy na fotce */
  const pravda = s.querySelector('.p7-pravda');
  const bezPulsu = () => pravda.classList.remove('p7-puls');
  pravda.addEventListener('animationend', bezPulsu);

  let krok = 0;
  s.addEventListener('vstup', () => { if (MEDIA.video) { try { video.currentTime = 0; video.play().catch(() => {}); } catch (e) {} } });
  s.addEventListener('krok', e => {
    const kv = +((s.querySelector('.p7-vaha') || {}).dataset || {}).krok || 3;    // krok řádku „s váhou“ (3, v testu přes API 2)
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
