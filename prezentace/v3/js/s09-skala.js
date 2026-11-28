/* 09 · Škálovatelnost (Ondra). Jeden plynulý oddálený záběr („powers of ten“), vše na stisk (data-kroky="3"), animace jen jako reakce na stisk:
   9.0 → 9.1 kamera se oddálí z obrazu stanice do řezu budovou: obraz stanice se zmenší do centrální jídelny (nejnižší bod z media/hero-rez.json)
             a rozplyne se, ze všech ostatních pater k jídelně dojedou vozíky s podnosy, mřížka 600 talířků se vlnou zaplní a číslo napočítá do 600 ·
   9.1 → 9.2 kamera se oddálí z řezu na mapu Česka: budova se zmenší do bodu FNUSA Brno, od Brna se vlnou rozsvítí nemocnice, domovy a školy ·
   9.2 → 9.3 mapa se zmenší doleva, nemocnice jednou bliknou modrošedě; z bodu FNUSA vede linka do karty záznamu FHIR a z ní
             do tří různých nemocničních systémů, po linkách jede zelený paket a v oknech se rozsvítí přijatá hodnota.
   Vrstvy jsou do sebe vnořené světy: mapa (souřadnice plochy) ⊃ řez budovou (zmenšený 30× do Brna) ⊃ stanice (zmenšená 13× do jídelny).
   Kamera je podobnostní zobrazení (zvětšení + posun); mezi úrovněmi se zvětšení mění logaritmicky, ať je oddalování rovnoměrné.
   Skok, cesta zpět, tisk a omezený pohyb: rovnou konečný stav daného kroku. */
(function () {
  'use strict';
  const s = document.getElementById('s-skala');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const $ = sel => s.querySelector(sel);
  const vMapa = $('.sk-v-mapa'), vRez = $('.sk-v-rez'), vStanice = $('.sk-v-stanice');
  const VEN = 'cubic-bezier(0.16, 1, 0.3, 1)', PLYNULE = 'cubic-bezier(0.65, 0, 0.35, 1)';
  const KAMERA = { ms: 1250, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' };

  /* ---------- podobnostní zobrazení p ↦ s·p + (x, y) ---------- */
  const T = (k, x, y) => ({ s: k, x, y });
  const JEDNA = T(1, 0, 0);
  const slozit = (A, B) => T(A.s * B.s, A.s * B.x + A.x, A.s * B.y + A.y);
  const inverze = A => T(1 / A.s, -A.x / A.s, -A.y / A.s);
  const pouzij = (A, p) => [A.s * p[0] + A.x, A.s * p[1] + A.y];
  const matice = A => `matrix(${A.s.toFixed(6)}, 0, 0, ${A.s.toFixed(6)}, ${A.x.toFixed(2)}, ${A.y.toFixed(2)})`;
  const rampa = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));
  const el = (jmeno, atributy, rodic) => {
    const e = document.createElementNS(SVGNS, jmeno);
    for (const k in atributy) e.setAttribute(k, atributy[k]);
    if (rodic) rodic.appendChild(e);
    return e;
  };

  /* ---------- mapa (převzato ze stávajícího slajdu): promítnutí zeměpisných souřadnic, obrys Česka v souřadnicích starého panelu ---------- */
  const X0 = 1200, W = 570, Y0 = 330, H = 570 / 1060 * 609;
  const bodStary = (lon, lat) => [X0 + (lon - 12.1) / 6.76 * W, Y0 + (51.06 - lat) / 2.51 * H];
  const cesko = $('.sk-cesko');
  const obrys = (cesko.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number)
    .reduce((a, v, n) => (n % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []);
  /* mapa na ploše: obdélník obrysu → x 760–1770, shora 236 (vpravo od textu, nad pruhem FHIR) */
  const MAPA = { x: 760, y: 236, w: 1010 };
  const minX = Math.min(...obrys.map(p => p[0])), maxX = Math.max(...obrys.map(p => p[0])), minY = Math.min(...obrys.map(p => p[1]));
  const KM = MAPA.w / (maxX - minX);
  const NA_PLOCHU = T(KM, MAPA.x - minX * KM, MAPA.y - minY * KM), ZE_PLOCHY = inverze(NA_PLOCHU);
  $('.sk-mapa-g').setAttribute('transform', `matrix(${KM} 0 0 ${KM} ${NA_PLOCHU.x} ${NA_PLOCHU.y})`);
  cesko.setAttribute('stroke-width', (2 / KM).toFixed(3));
  const bod = (lon, lat) => pouzij(NA_PLOCHU, bodStary(lon, lat));
  function uvnitr(p) {
    const [x, y] = pouzij(ZE_PLOCHY, p);
    let in_ = false;
    for (let i = 0, j = obrys.length - 1; i < obrys.length; j = i++) {
      const [xi, yi] = obrys[i], [xj, yj] = obrys[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in_ = !in_;
    }
    return in_;
  }
  const BRNO = bod(16.61, 49.19);
  const KRAJE = [[14.42, 50.08], [18.26, 49.83], [17.25, 49.59], [13.38, 49.74], [15.83, 50.21], [14.47, 48.97], [15.06, 50.77],
    [14.03, 50.66], [15.78, 50.04], [17.67, 49.22], [15.59, 49.40], [12.87, 50.23]];
  const MESTA = [[14.10, 50.15], [13.64, 50.50], [17.90, 49.94], [18.35, 49.68], [18.54, 49.85], [13.82, 50.64], [14.21, 50.78],
    [13.42, 50.46], [15.17, 50.72], [17.11, 49.47], [17.45, 49.46], [15.88, 49.21], [16.05, 48.86], [15.20, 50.03], [14.68, 49.41],
    [14.15, 49.31], [12.37, 50.08], [15.91, 50.56], [17.99, 49.34], [17.46, 49.07], [17.13, 48.85], [16.88, 48.76], [14.90, 50.41],
    [13.29, 49.40], [16.16, 50.42], [16.57, 49.20]];                       // poslední leží v Brně, bod FNUSA ho zakryje, proto se přeskočí

  /* body: nemocnice (krajská města), domovy (další města), školy (dvě u každého města); pevné semínko, ať vypadá pokaždé stejně.
     t = zpoždění ve vlně od Brna (ms po dosednutí kamery) */
  let seme = 7;
  const nah = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += nah(); return (u - 2) / 1.15; };
  const R = { fnusa: 15, velky: 11, stredni: 8, maly: 5 };
  const POPISEK = [BRNO[0] + 18, BRNO[1] - 26, BRNO[0] + 210, BRNO[1] + 26];   // místo pro „FNUSA Brno“, sem nic nepokládat
  const body = [];
  const vzd = p => Math.hypot(p[0] - BRNO[0], p[1] - BRNO[1]);
  const volno = (p, r) => body.every(t => Math.hypot(t.p[0] - p[0], t.p[1] - p[1]) > t.r + r + 5) &&
    !(p[0] + r > POPISEK[0] && p[0] - r < POPISEK[2] && p[1] + r > POPISEK[1] && p[1] - r < POPISEK[3]);
  body.push({ p: BRNO, r: R.fnusa, typ: 'fnusa', t: 0 });
  KRAJE.forEach(k => { const p = bod(k[0], k[1]); if (volno(p, R.velky)) body.push({ p, r: R.velky, typ: 'velky', t: vzd(p) * 1.05 }); });
  MESTA.forEach(k => { const p = bod(k[0], k[1]); if (volno(p, R.stredni)) body.push({ p, r: R.stredni, typ: 'stredni', t: 120 + vzd(p) * 1.1 + nah() * 120 }); });
  [...KRAJE, ...MESTA].forEach(k => {
    const [x, y] = bod(k[0], k[1]);
    let n = 0;
    for (let pokus = 0; pokus < 30 && n < 2; pokus++) {
      const p = [x + gauss() * 42, y + gauss() * 30];
      if (!uvnitr(p) || !volno(p, R.maly)) continue;
      body.push({ p, r: R.maly, typ: 'maly', t: 240 + vzd(p) * 1.15 + nah() * 200 });
      n++;
    }
  });
  const vrstvaBodu = $('.sk-body'), vrstvaPingu = $('.sk-pingy');
  body.sort((a, b) => a.t - b.t).forEach(t => {
    const g = el('g', { transform: `translate(${t.p[0].toFixed(1)} ${t.p[1].toFixed(1)})` }, vrstvaBodu);
    t.el = el('g', { class: 'sk-pop' }, g);
    if (t.typ === 'fnusa') el('circle', { r: t.r + 10, class: 'sk-b-fnusa-kruh' }, t.el);
    el('circle', { r: t.r, class: 'sk-b-' + t.typ }, t.el);
    if (t.typ === 'fnusa' || t.typ === 'velky') {                          // napojení nemocnic v 9.3: jednou bliknou modrošedě
      const pg = el('g', { transform: `translate(${t.p[0].toFixed(1)} ${t.p[1].toFixed(1)})` }, vrstvaPingu);
      t.ping = el('circle', { r: t.r + 3, class: 'sk-ping sk-pop' }, pg);
    }
  });
  const fnusaBod = body[0], fnusaPopisek = $('.sk-fnusa');
  fnusaPopisek.style.left = (BRNO[0] + 34) + 'px';
  fnusaPopisek.style.top = BRNO[1] + 'px';

  /* ---------- řez budovou a kamera: polohy stanic se čtou z media/hero-rez.json (obraz může v noci nahradit nová verze) ---------- */
  const Z1 = 13, PRESAH = 1.1;               // obraz stanice je v řezu 13× menší; v 9.0 je o 10 % větší než plocha (rozplynulé okraje jsou mimo)
  const KOTVA_OBRAZU = [1080, 380];          // kde v media/s09-stanice.jpg stojí stanice (rameno kamery nad stolem s podnosy)
  const Z2 = 30;                             // řez budovou je na mapě 30× menší, centrální jídelna sedí na bodu FNUSA Brno
  let M_REZ, M_STANICE, KAM, FOKUS, voziky = [], jidelna = null, pripraveno = false;

  function postavRez(data) {
    const stanice = (data && Array.isArray(data.stanice) ? data.stanice : []).filter(p => Array.isArray(p) && p.length >= 2).map(p => [+p[0], +p[1]]);
    if (!stanice.length) return false;
    const C = stanice.reduce((a, p) => (p[1] > a[1] ? p : a));             // nejnižší bod = centrální jídelna se stanicí
    const ostatni = stanice.filter(p => p !== C).sort((a, b) => a[1] - b[1]);
    const STRED = [C[0], C[1] + 25], RK = 50;                              // kruh kolem jídelny (podlaha je pod ramenem kamery)

    /* barevná je jen centrální jídelna: výřez stejného obrázku bez ztlumení, okraje rozplynuté */
    const barva = $('.sk-jidelna-barva'), obr = $('.sk-rez');
    const bx = STRED[0] - 140, by = STRED[1] - 95;
    Object.assign(barva.style, { left: bx + 'px', top: by + 'px', width: '280px', height: '190px',
      backgroundImage: `url("${obr.getAttribute('src')}")`, backgroundSize: '1920px 1080px', backgroundPosition: `${-bx}px ${-by}px` });

    /* vozíky: z každého patra oblouk do jídelny, šipka na konci, po čáře jede podnos */
    const svg = $('.sk-voziky');
    svg.textContent = '';
    const cary = el('g', {}, svg), vrch = el('g', {}, svg);
    voziky = ostatni.map((P, n) => {
      const S = [P[0], P[1] + 25], E = [STRED[0] - RK - 12, STRED[1]];
      const b = 70 + 0.5 * Math.abs(E[1] - S[1]);
      const d = `M${S[0]} ${S[1]}C${S[0] - b} ${S[1]} ${E[0] - b} ${E[1]} ${E[0]} ${E[1]}`;
      const lem = el('path', { d, class: 'sk-voz-lem' }, cary), cara = el('path', { d, class: 'sk-voz-cara' }, cary);
      const L = cara.getTotalLength();
      [lem, cara].forEach(c => c.setAttribute('stroke-dasharray', `${L.toFixed(1)} ${(L + 20).toFixed(1)}`));
      const k1 = cara.getPointAtLength(L), k0 = cara.getPointAtLength(Math.max(0, L - 6));
      const uhel = Math.atan2(k1.y - k0.y, k1.x - k0.x) * 180 / Math.PI;
      const sipka = el('path', { d: 'M3 0L-13 -9L-13 9Z', class: 'sk-voz-sipka', transform: `translate(${k1.x.toFixed(1)} ${k1.y.toFixed(1)}) rotate(${uhel.toFixed(1)})` }, vrch);
      const start = el('g', { transform: `translate(${S[0]} ${S[1]})` }, vrch);
      const startPop = el('circle', { r: 8, class: 'sk-voz-start sk-pop' }, start);
      const podnos = el('rect', { x: -14, y: -9, width: 28, height: 18, rx: 4, class: 'sk-voz-podnos' }, vrch);
      const body_ = Array.from({ length: 25 }, (_, i) => cara.getPointAtLength(L * i / 24));
      return { lem, cara, L, sipka, startPop, podnos, body: body_, n };
    });
    const kruhG = el('g', { transform: `translate(${STRED[0]} ${STRED[1]})` }, vrch);
    const kruhPop = el('g', { class: 'sk-pop' }, kruhG);
    el('circle', { r: RK, class: 'sk-jidelna-lem' }, kruhPop);
    el('circle', { r: RK, class: 'sk-jidelna-kruh' }, kruhPop);
    const popis = $('.sk-jidelna-popis');
    popis.style.left = STRED[0] + 'px';
    popis.style.top = (STRED[1] + RK + 18) + 'px';
    jidelna = { kruh: kruhPop, popis };

    /* domovské polohy vrstev ve světě mapy a kamera pro každou úroveň */
    M_REZ = T(1 / Z2, BRNO[0] - C[0] / Z2, BRNO[1] - C[1] / Z2);
    M_STANICE = slozit(M_REZ, T(1 / Z1, C[0] - KOTVA_OBRAZU[0] / Z1, C[1] - KOTVA_OBRAZU[1] / Z1));
    KAM = [slozit(T(PRESAH, 960 * (1 - PRESAH), 540 * (1 - PRESAH)), inverze(M_STANICE)), inverze(M_REZ), JEDNA, MAPA_VLEVO];
    FOKUS = [pouzij(M_REZ, C), BRNO];        // bod, do kterého se vnitřní obraz zmenšuje (jídelna, pak FNUSA Brno)
    return true;
  }

  /* kamera mezi úrovní a (vnitřní) a a+1 (vnější): zvětšení logaritmicky, bod fokusu se posouvá rovnoměrně po ploše */
  function kamera(a, u) {
    const A = KAM[a], B = KAM[a + 1], F = FOKUS[a];
    const pa = pouzij(A, F), pb = pouzij(B, F);
    const k = Math.exp(Math.log(A.s) * (1 - u) + Math.log(B.s) * u);
    return T(k, pa[0] + (pb[0] - pa[0]) * u - k * F[0], pa[1] + (pb[1] - pa[1]) * u - k * F[1]);
  }

  /* konečný stav kroku bez animace */
  function postav(k) {
    if (!pripraveno) return;
    const C = KAM[Math.min(k, 3)];
    vMapa.style.transform = matice(C);
    vRez.style.transform = matice(slozit(C, M_REZ));
    vStanice.style.transform = matice(slozit(C, M_STANICE));
    const vid = (v, ano) => { v.style.visibility = ano ? 'visible' : 'hidden'; v.style.opacity = ano ? 1 : 0; };
    vid(vStanice, k === 0); vid(vRez, k <= 1); vid(vMapa, k >= 2);
  }

  /* 9.3: mapa se zmenší doleva (obdélník mapy → x 150, y 430, zmenšení 0,6), vpravo vznikne schéma FHIR */
  const MAPA_VLEVO = T(0.6, 150 - MAPA.x * 0.6, 430 - MAPA.y * 0.6);

  /* ---------- 9.1 mřížka 600 talířků (40 × 15): vlna úhlopříčně zleva shora, zpoždění v --d, počet sleduje zaplněné talířky ---------- */
  const SLOUPCU = 40, RADKU = 15, KROK_M = 14, VLNA = { start: 650, delka: 1500 };
  const mrizka = $('.sk-mrizka'), pocet = $('.sk-pocet-n');
  const zpozdeni = [];
  for (let r = 0; r < RADKU; r++) for (let c = 0; c < SLOUPCU; c++) {
    const d = Math.round(VLNA.start + (c + r * 1.6) / (SLOUPCU - 1 + (RADKU - 1) * 1.6) * VLNA.delka);
    const k = el('circle', { cx: 7 + c * KROK_M, cy: 7 + r * KROK_M, r: 5, class: 'sk-talirek' }, mrizka);
    k.style.setProperty('--d', d + 'ms');
    zpozdeni.push(d + 120);                                                // napůl zabarvený talířek se už počítá
  }
  zpozdeni.sort((x, y) => x - y);
  function pocitej(hned) {
    cancelAnimationFrame(raf);
    if (hned || REDUKCE) { pocet.textContent = '600'; return; }
    const t0 = performance.now();
    let n = 0;
    pocet.textContent = '0';
    const tik = now => {
      while (n < zpozdeni.length && zpozdeni[n] <= now - t0) n++;
      pocet.textContent = String(n);
      if (n < zpozdeni.length) raf = requestAnimationFrame(tik); else raf = 0;
    };
    raf = requestAnimationFrame(tik);
  }

  /* ---------- 9.3 schéma FHIR: linky z bodu FNUSA do karty a z karty do tří oken (polohy podle krabiček, bez transformací) ---------- */
  const fhirSvg = $('.sk-fhir-cary'), zaznam = $('.sk-zaznam'), okna = Array.from(s.querySelectorAll('.sk-okno'));
  let fhirCary = [];
  const krabice = e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight });
  function postavFhir() {
    fhirSvg.textContent = '';
    const z = krabice(zaznam), vlevo = [z.x - 9, z.y + z.h / 2], vpravo = [z.x + z.w + 9, z.y + z.h / 2];
    const F = pouzij(MAPA_VLEVO, BRNO);
    const cesty = [{ d: `M${F[0]} ${F[1] - 22}C${F[0]} ${F[1] - 110} ${vlevo[0] - 160} ${vlevo[1]} ${vlevo[0] - 12} ${vlevo[1]}`, zMapy: true, start: 950 }];   // až mapa dosedne
    okna.forEach((o, n) => {
      const b = krabice(o), cil = [b.x - 4, b.y + b.h / 2];
      cesty.push({ d: `M${vpravo[0] + 12} ${vpravo[1]}C${vpravo[0] + 90} ${vpravo[1]} ${cil[0] - 90} ${cil[1]} ${cil[0]} ${cil[1]}`, start: 1600 + n * 120, okno: o });
    });
    fhirCary = cesty.map(c => {
      const cara = el('path', { d: c.d, class: 'sk-fhir-cara' + (c.zMapy ? ' sk-z-mapy' : '') }, fhirSvg);
      const L = cara.getTotalLength();
      if (!c.zMapy) cara.setAttribute('stroke-dasharray', `${L.toFixed(1)} ${(L + 20).toFixed(1)}`);
      const paket = el('circle', { r: 7, class: 'sk-fhir-paket' }, fhirSvg);
      const body_ = Array.from({ length: 17 }, (_, i) => cara.getPointAtLength(L * i / 16));
      return { ...c, cara, L, paket, body: body_, prijato: c.okno ? c.okno.querySelector('.sk-prijato') : null };
    });
  }
  postavFhir();

  function fhir() {
    pridej(vMapa, [{ transform: matice(KAM[2]) }, { transform: matice(KAM[3]) }], { duration: 1000, easing: PLYNULE });
    pingy();
    fhirCary.forEach(c => {
      const delka = c.zMapy ? 650 : 520;
      if (c.zMapy) pridej(c.cara, [{ opacity: 0 }, { opacity: 1 }], { delay: c.start, duration: 300, fill: 'backwards' });
      else pridej(c.cara, [{ strokeDashoffset: c.L + 3 }, { strokeDashoffset: 0 }], { delay: c.start, duration: delka, easing: PLYNULE, fill: 'backwards' });
      pridej(c.paket, c.body.map((p, i) => ({ offset: i / (c.body.length - 1), transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`,
        opacity: i === 0 || i === c.body.length - 1 ? 0 : 1 })), { delay: c.start, duration: delka, easing: PLYNULE });
      if (c.prijato) pridej(c.prijato, [{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 1, transform: 'scale(1.04)', offset: 0.6 }, { opacity: 1, transform: 'none' }],
        { delay: c.start + delka - 60, duration: 380, easing: VEN, fill: 'backwards' });
    });
  }

  /* ---------- animace (jen po stisku vpřed) ---------- */
  let animace = [], casovace = [], raf = 0, krok = 0;
  const pridej = (cil, kf, o) => { const a = cil.animate(kf, o); animace.push(a); return a; };

  function prelet(a) {
    const N = 48, kf = { mapa: [], rez: [], stanice: [] };
    for (let i = 0; i <= N; i++) {
      const u = i / N, C = kamera(a, u);
      kf.mapa.push({ offset: u, transform: matice(C), opacity: a === 1 ? rampa(u, 0.55, 0.85) : 0 });
      kf.rez.push({ offset: u, transform: matice(slozit(C, M_REZ)), opacity: a === 1 ? 1 - rampa(u, 0.45, 0.75) : 1 });
      kf.stanice.push({ offset: u, transform: matice(slozit(C, M_STANICE)), opacity: a === 0 ? 1 - rampa(u, 0.5, 0.82) : 0 });
    }
    /* budova se rozplyne dřív, než přijde mapa: za ní je jen porcelánové pozadí, takže obdélník obrázku není vidět */
    const vrstvy = a === 0 ? [[vRez, kf.rez], [vStanice, kf.stanice]] : [[vMapa, kf.mapa], [vRez, kf.rez]];
    vrstvy.forEach(([v, snimky]) => { v.style.visibility = 'visible'; pridej(v, snimky, { duration: KAMERA.ms, easing: KAMERA.easing }); });
    const cil = a + 1;
    animace[animace.length - 1].onfinish = () => { if (krok === cil) postav(cil); };   // po doletu schovat vrstvy, které už nejsou vidět
  }

  /* 9.1 vozíky: čáry se kreslí od pater k jídelně (stejnou rychlostí), podnos jede na špičce, šipka naskočí na konci */
  function jedouVoziky() {
    if (jidelna) {
      pridej(jidelna.kruh, [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1.08)', offset: 0.65 }, { opacity: 1, transform: 'none' }],
        { delay: 950, duration: 520, easing: PLYNULE, fill: 'backwards' });
      pridej(jidelna.popis, [{ opacity: 0, translate: '-50% 10px' }, { opacity: 1, translate: '-50% 0' }], { delay: 1150, duration: 450, easing: VEN, fill: 'backwards' });
    }
    voziky.forEach(v => {
      const start = 1150 + v.n * 130, delka = Math.max(650, v.L * 1.25);
      pridej(v.startPop, [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'none' }], { delay: start - 200, duration: 300, easing: VEN, fill: 'backwards' });
      [v.lem, v.cara].forEach(c => pridej(c, [{ strokeDashoffset: v.L + 3 }, { strokeDashoffset: 0 }], { delay: start, duration: delka, easing: PLYNULE, fill: 'backwards' }));
      const pruvod = v.body.map((p, i) => ({ offset: i / (v.body.length - 1), transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`,
        opacity: i === 0 || i === v.body.length - 1 ? 0 : 1 }));
      pridej(v.podnos, pruvod, { delay: start, duration: delka, easing: PLYNULE });
      pridej(v.sipka, [{ opacity: 0 }, { opacity: 1 }], { delay: start + delka - 120, duration: 220, fill: 'backwards' });
    });
  }

  /* 9.2 body se rozsvítí vlnou od Brna; bod FNUSA vznikne ze zmenšené budovy */
  function vlna() {
    pridej(fnusaBod.el, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1, offset: 0.85 }, { opacity: 1 }],
      { duration: KAMERA.ms, easing: KAMERA.easing });
    pridej(fnusaPopisek, [{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { delay: 1050, duration: 450, easing: VEN, fill: 'backwards' });
    body.forEach(t => {
      if (t.typ === 'fnusa') return;
      pridej(t.el, [
        { opacity: 0, transform: 'scale(0.35)', easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        { opacity: 1, transform: 'scale(1.12)', offset: 0.6, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' },
        { opacity: 1, transform: 'none' }
      ], { delay: 1000 + t.t, duration: 420, fill: 'backwards' });
    });
  }

  /* 9.3 nemocnice jednou bliknou (napojení přes FHIR) */
  function pingy() {
    body.forEach(t => {
      if (!t.ping) return;
      pridej(t.ping, [{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(2.6)' }], { delay: 350 + vzd(t.p) * 0.7, duration: 900, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' });
    });
  }

  function zrus() {
    animace.forEach(a => { a.onfinish = null; a.cancel(); }); animace = [];
    casovace.forEach(clearTimeout); casovace = [];
    cancelAnimationFrame(raf);
  }
  /* cesta zpět: deck už přepnul třídy .je, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('sk-ihned'); s.getBoundingClientRect(); s.classList.remove('sk-ihned'); }

  s.addEventListener('krok', e => {
    const k = e.detail.k, rychle = e.detail.hned || REDUKCE || k !== krok + 1 || !pripraveno;
    zrus();
    postav(k);
    if (rychle) { pocitej(true); if (k < krok && !e.detail.hned) bezPrechodu(); }
    else if (k === 1) { prelet(0); jedouVoziky(); pocitej(false); }
    else if (k === 2) { prelet(1); vlna(); }
    else if (k === 3) fhir();
    krok = k;
  });
  s.addEventListener('odchod', () => { zrus(); postav(krok); pocitej(true); });
  s.addEventListener('tisk', () => { zrus(); s.dataset.k = '3'; krok = 3; postav(3); pocitej(true); });

  /* polohy stanic z JSON; záloha jen pro otevření ze souboru (file://), kde fetch neprojde: rozložení z dnešního řezu */
  const ZALOHA = { stanice: [[1675, 692], [1675, 561], [1675, 430], [1675, 298], [1675, 167]] };
  fetch('media/hero-rez.json').then(o => (o.ok ? o.json() : Promise.reject(o.status))).catch(() => ZALOHA).then(data => {
    pripraveno = postavRez(data) || postavRez(ZALOHA);
    postav(krok);
  });
})();
