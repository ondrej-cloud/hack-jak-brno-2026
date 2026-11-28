/* Snímek 1 · Představte si. Události od deck.js na sekci: vstup {dopredu}, krok {k, hned}, odchod, tisk.
   Vstup dopředu: klip areálu (s01-budova) → prolnutí do klipu pokoje (s01-pokoj) → klidný konec (poslední snímek pokoje),
   sestra „zakreslí“ do karty talíř a půlku a objeví se ½. Krok 1 (▸): 28 % bílkovin (řeší data-krok v CSS).
   Bez videa (Safari v úsporném režimu, chyba načtení): rovnou klidný konec. Návrat zpět, skok adresou a tisk: konec hned.
   Film znovu od začátku: klávesa B (černá a zpět) nebo vstup na celou obrazovku (F), když je snímek aktivní v kroku 0. */
(function () {
  'use strict';
  const s = document.getElementById('s-predstavte-si');
  if (!s) return;
  const vA = s.querySelector('.s01-budova'), vB = s.querySelector('.s01-pokoj');
  const kresba = s.querySelector('.s01-kresba');
  const PRELIN = 0.6;                       /* s: prolnutí klipů (stejné jako --s01-prolnuti) */
  let stav = 'klid', raf = 0, hlidac = 0, krok = 0;

  /* rohy papíru karty v posledním snímku pokoje (px plochy 1920 × 1080; levý horní, pravý horní, pravý dolní, levý dolní) */
  const ROHY = (kresba && kresba.dataset.rohy || '').trim().split(/\s+/).map(b => b.split(',').map(Number)).filter(b => b.length === 2 && b.every(isFinite));
  function umistiKresbu() {
    if (!kresba) return;
    if (ROHY.length !== 4) { kresba.style.display = 'none'; return; }
    const [p0, p1, p2, p3] = ROHY, w = 300, h = 400;
    const sx = p0[0] - p1[0] + p2[0] - p3[0], sy = p0[1] - p1[1] + p2[1] - p3[1];
    const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1];
    const det = dx1 * dy2 - dx2 * dy1;
    const g = det ? (sx * dy2 - dx2 * sy) / det : 0, k = det ? (dx1 * sy - sx * dy1) / det : 0;
    const a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + k * p3[0], c = p0[0];
    const d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + k * p3[1], f = p0[1];
    kresba.style.transform = `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, c, f, 0, 1].map(x => +x.toFixed(6)).join(',')})`;
  }
  umistiKresbu();

  const zastavVidea = () => { [vA, vB].forEach(v => { if (v) { try { v.pause(); } catch (e) {} } }); };
  function zrus() { cancelAnimationFrame(raf); raf = 0; clearTimeout(hlidac); hlidac = 0; }
  const hraj = v => { try { const p = v.play(); if (p && p.catch) p.catch(() => { if (stav === 'a' || stav === 'b') hotovo(false); }); } catch (e) { hotovo(false); } };

  /* klidný konec: poslední snímek pokoje, kresba do karty, ½ */
  function hotovo(hned) {
    zrus();
    stav = 'hotovo';
    if (hned) s.classList.add('s01-hned');
    s.classList.add('s01-hotovo');
    zastavVidea();
    if (hned) { s.getBoundingClientRect(); requestAnimationFrame(() => s.classList.remove('s01-hned')); }
  }

  function sleduj() {
    raf = 0;
    if (stav === 'a') {
      const delka = isFinite(vA.duration) && vA.duration > 0 ? vA.duration : 0;
      if (vA.ended || (delka && vA.currentTime >= delka - PRELIN)) spustB();
    }
    if (stav === 'a' || stav === 'b') raf = requestAnimationFrame(sleduj);
  }
  function spustB() {
    stav = 'b';
    try { vB.currentTime = 0; } catch (e) {}
    s.classList.add('s01-b');
    hraj(vB);
  }

  function prehraj() {
    zrus();
    if (!vA || !vB) { hotovo(false); return; }
    stav = 'a';
    s.classList.add('s01-hned');
    s.classList.remove('s01-hotovo', 's01-b');
    s.getBoundingClientRect();
    s.classList.remove('s01-hned');
    try { vA.currentTime = 0; vB.currentTime = 0; } catch (e) {}
    vB.pause();
    hraj(vA);
    raf = requestAnimationFrame(sleduj);
    /* hlídač: když se klip do 2,5 s nerozjede (úsporný režim, chybí soubor), ukáže se rovnou klidný konec */
    hlidac = setTimeout(() => { if (stav === 'a' && (vA.paused || vA.currentTime < 0.05)) hotovo(false); }, 2500);
  }

  if (vB) vB.addEventListener('ended', () => { if (stav === 'b') hotovo(false); });
  [vA, vB].forEach(v => v && v.addEventListener('error', () => { if (stav === 'a' || stav === 'b') hotovo(false); }, true));

  s.addEventListener('vstup', e => {
    if (e.detail && e.detail.dopredu && krok === 0) prehraj(); else hotovo(true);
  });
  s.addEventListener('krok', e => {
    krok = e.detail ? e.detail.k : 0;
    if (krok >= 1 && stav !== 'hotovo') hotovo(!!(e.detail && e.detail.hned));
  });
  s.addEventListener('odchod', () => { zrus(); zastavVidea(); if (stav !== 'hotovo') stav = 'klid'; });
  s.addEventListener('tisk', () => hotovo(true));

  /* film znovu od začátku, když se prezentace teprve spouští: B (černá a zpět) nebo vstup na celou obrazovku */
  const znovu = () => { if (s.classList.contains('aktivni') && krok === 0) prehraj(); };
  const cerna = document.getElementById('cerna');
  if (cerna && window.MutationObserver) {
    let bylaCerna = !cerna.hidden;
    new MutationObserver(() => { const je = !cerna.hidden; if (bylaCerna && !je) znovu(); bylaCerna = je; }).observe(cerna, { attributes: true, attributeFilter: ['hidden'] });
  }
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) znovu(); });
})();
