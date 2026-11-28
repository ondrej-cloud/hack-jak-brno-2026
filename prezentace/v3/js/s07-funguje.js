/* Slajd 7 · Funguje to (Honza). Jeden stav (data-kroky="0"), nic se nekliká.
   ČÍSLA SE DOPLŇUJÍ TADY v SADY (null = X na displeji, čárkovaná dráha a X v řeči). Čísla jen z měření, žádné odhady.
   POUZIT = 'mereni' (dnešní měření) nebo 'api' (záloha: test přes Claude API, podklady/test-api/, 12 nádob).
   Délka pruhu = chyba poměrem k největší z vyplněných chyb. Řádky přijdou s řečí podle data-cas, displej se „dováží“
   (číslo naběhne od nuly) a naskočí STABILNÍ. Zpět, adresa #7 a tisk: rovnou konečný stav. */
(function () {
  'use strict';

  const POUZIT = 'mereni';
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
      jen_fotka_g: 61,
      s_vahou_g: 0,
      n: 12,
      co: 'průměrná chyba na nádobu',
      zdroj: 'Test přes Claude API, nádoby na kuchyňské váze, 28. 11. 2026'
    }
  };
  const MEDIA = {
    video: null,                    // 'media/s07-mereni.mp4' = video z měření (jinak zůstane fotka z HTML)
    zaznam: null                    // 'media/s07-zaznam.mp4' = záznam obrazovky aplikace (telefon přes roh fotky)
  };
  const DOVAZENI_MS = 900;

  const s = document.getElementById('s-funguje');
  if (!s) return;
  const DATA = SADY[POUZIT] || SADY.mereni;
  const je = v => v !== null && v !== undefined;
  const fmt = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const tvar = n => n === 1 ? 'podnos' : (n >= 2 && n <= 4 ? 'podnosy' : 'podnosů');

  /* pruhy a displeje */
  const radky = Array.from(s.querySelectorAll('.p7-radek[data-klic]'));
  const hodnoty = radky.map(r => DATA[r.dataset.klic]).filter(je);
  const max = hodnoty.length ? Math.max(...hodnoty) : 0;
  radky.forEach(r => {
    const v = DATA[r.dataset.klic];
    r.querySelector('.p7-hodnota').textContent = je(v) ? fmt(v) : 'X';
    r.classList.toggle('p7-chybi', !je(v));
    if (je(v)) r.style.setProperty('--w', max > 0 ? (v / max).toFixed(3) : '0');
  });

  /* řádek zdroje: odkud, n a co je chyba */
  const n = DATA.n;
  const kus = POUZIT === 'api' ? (n ? n + ' nádob' : 'n = X') : (n ? 'n = ' + n + ' ' + tvar(n) : 'n = X podnosů');
  s.querySelector('.p7-zdroj').textContent = [DATA.zdroj, kus, DATA.co].join(' · ');

  /* řeč: X postupně nahradit čísly (pořadí od oka, fotka, s váhou) */
  const pozn = s.querySelector('script.poznamky-data');
  try {
    const p = JSON.parse(pozn.textContent);
    const cisla = [DATA.od_oka_g, DATA.jen_fotka_g, DATA.s_vahou_g];
    let k = 0;
    p[1] = p[1].replace(/\bX\b/g, m => { const v = cisla[k++]; return je(v) ? fmt(v) : m; });
    pozn.textContent = JSON.stringify(p);
  } catch (e) { /* poznámky nechat beze změny */ }

  /* média: video z měření místo fotky, záznam aplikace jen když je */
  const foto = s.querySelector('.p7-foto'), video = s.querySelector('.p7-video');
  if (MEDIA.video) { video.src = MEDIA.video; video.hidden = false; foto.hidden = true; s.querySelector('.p7-cip-text').textContent = 'Video · měření · 28. 11. 2026'; }
  const telefon = s.querySelector('.p7-telefon'), zaznam = s.querySelector('.p7-zaznam');
  if (MEDIA.zaznam) { zaznam.src = MEDIA.zaznam; telefon.hidden = false; }

  let casovace = [], snimky = [];
  const zrus = () => { casovace.forEach(clearTimeout); casovace = []; snimky.forEach(cancelAnimationFrame); snimky = []; };
  const pozde = () => Array.from(s.querySelectorAll('.pozde'));
  const hraj = () => [video, zaznam].forEach(v => { if (v && v.getAttribute('src')) { try { v.currentTime = 0; v.play().catch(() => {}); } catch (e) {} } });

  /* displej váhy: číslo naběhne od nuly (váha dováží), pak STABILNÍ */
  function dovaz(r, hned) {
    const v = DATA[r.dataset.klic], cil = r.querySelector('.p7-hodnota'), lcd = r.querySelector('.lcd');
    if (!je(v)) { lcd.classList.remove('stabilni'); return; }
    if (hned) { cil.textContent = fmt(v); lcd.classList.add('stabilni'); return; }
    lcd.classList.remove('stabilni');
    const t0 = performance.now();
    const tik = t => {
      const u = Math.min(1, (t - t0) / DOVAZENI_MS), e = 1 - Math.pow(1 - u, 3);
      cil.textContent = fmt(v * e);
      if (u < 1) snimky.push(requestAnimationFrame(tik)); else lcd.classList.add('stabilni');
    };
    snimky.push(requestAnimationFrame(tik));
  }

  function hned() {
    zrus();
    s.classList.add('p7-ihned', 'p7-hotovo');
    pozde().forEach(e => e.classList.add('je'));
    radky.forEach(r => dovaz(r, true));
    s.getBoundingClientRect();
    requestAnimationFrame(() => s.classList.remove('p7-ihned'));
  }

  s.addEventListener('vstup', e => {
    zrus();
    if (!e.detail || !e.detail.dopredu) { hned(); return; }
    s.classList.remove('p7-hotovo');
    pozde().forEach(el => el.classList.remove('je'));
    radky.forEach(r => { r.querySelector('.lcd').classList.remove('stabilni'); if (je(DATA[r.dataset.klic])) r.querySelector('.p7-hodnota').textContent = '0'; });
    s.getBoundingClientRect();
    casovace.push(setTimeout(() => { s.classList.add('p7-hotovo'); hraj(); }, 60));
    pozde().forEach(el => casovace.push(setTimeout(() => { el.classList.add('je'); if (el.dataset.klic) dovaz(el, false); }, +(el.dataset.cas || 0))));
  });
  s.addEventListener('odchod', () => { zrus(); [video, zaznam].forEach(v => { try { v.pause(); } catch (e) {} }); });
  s.addEventListener('tisk', hned);
})();
