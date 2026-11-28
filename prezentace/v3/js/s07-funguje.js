/* Slajd 7 · Funguje to (Honza). Jeden stav (data-kroky="0"), nic se nekliká.
   ČÍSLA SE DOPLŇUJÍ TADY v SADY (null = čárkované X na plátně i v řeči). Čísla jen z měření, žádné odhady.
   POUZIT = 'mereni' (dnešní měření) nebo 'api' (záloha: test přes Claude API, podklady/test-api/, 12 nádob).
   Délka pruhu = chyba poměrem k největší z vyplněných chyb. Při vstupu dopředu přijdou pruhy s řečí podle data-cas.
   Zpět, adresa #7 a tisk: rovnou konečný stav. */
(function () {
  'use strict';

  const POUZIT = 'mereni';
  const SADY = {
    mereni: {
      od_oka_g: null,          // průměrná chyba odhadu od oka (g)
      jen_fotka_g: null,       // průměrná chyba samotné fotky (g)
      s_vahou_g: null,         // průměrná chyba Dojezena s váhou (g)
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

  const s = document.getElementById('s-funguje');
  if (!s) return;
  const DATA = SADY[POUZIT] || SADY.mereni;
  const je = v => v !== null && v !== undefined;
  const fmt = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const tvar = n => n === 1 ? 'podnos' : (n >= 2 && n <= 4 ? 'podnosy' : 'podnosů');

  /* pruhy a čísla */
  const radky = Array.from(s.querySelectorAll('.p7-radek[data-klic]'));
  const hodnoty = radky.map(r => DATA[r.dataset.klic]).filter(je);
  const max = hodnoty.length ? Math.max(...hodnoty) : 0;
  radky.forEach(r => {
    const v = DATA[r.dataset.klic];
    const cil = r.querySelector('.p7-hodnota');
    if (!je(v)) { r.classList.add('p7-chybi'); cil.innerHTML = '<span class="p7-x">X</span>'; return; }
    r.classList.remove('p7-chybi');
    cil.textContent = fmt(v);
    r.style.setProperty('--w', max > 0 ? (v / max).toFixed(3) : '0');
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

  let casovace = [];
  const zrus = () => { casovace.forEach(clearTimeout); casovace = []; };
  const pozde = () => Array.from(s.querySelectorAll('.pozde'));
  const hraj = () => [video, zaznam].forEach(v => { if (v && v.getAttribute('src')) { try { v.currentTime = 0; v.play().catch(() => {}); } catch (e) {} } });

  function hned() {
    zrus();
    s.classList.add('p7-ihned', 'p7-hotovo');
    pozde().forEach(e => e.classList.add('je'));
    s.getBoundingClientRect();
    requestAnimationFrame(() => s.classList.remove('p7-ihned'));
  }

  s.addEventListener('vstup', e => {
    zrus();
    if (!e.detail || !e.detail.dopredu) { hned(); return; }
    s.classList.remove('p7-hotovo');
    pozde().forEach(el => el.classList.remove('je'));
    s.getBoundingClientRect();
    casovace.push(setTimeout(() => { s.classList.add('p7-hotovo'); hraj(); }, 60));
    pozde().forEach(el => casovace.push(setTimeout(() => el.classList.add('je'), +(el.dataset.cas || 0))));
  });
  s.addEventListener('odchod', () => { zrus(); [video, zaznam].forEach(v => { try { v.pause(); } catch (e) {} }); });
  s.addEventListener('tisk', hned);
})();
