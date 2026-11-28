/* Slajd 7 · Funguje to (Honza). Jeden stav (data-kroky="0"), nic se nekliká.
   ČÍSLA SE DOPLŇUJÍ TADY v DATA (null = čárkované X na plátně i v řeči). Čísla jen z měření, žádné odhady.
   POUZIT = 'mereni' (dnešní měření) nebo 'api' (záloha: test přes Claude API, podklady/test-api/, 12 nádob).
   Při vstupu dopředu se rozsvítí měření a záznam, tři chyby přijdou s řečí podle data-cas. Zpět, adresa #7 a tisk: konečný stav. */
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
    foto: 'media/s07-mereni.jpg',   // fotka z měření (dokud není video)
    video: null,                    // 'media/s07-mereni.mp4' = video z měření
    zaznam: null,                   // 'media/s07-zaznam.mp4' = záznam obrazovky aplikace
    popis: 'Foto · měření · 28. 11. 2026'
  };

  const s = document.getElementById('s-funguje');
  if (!s) return;
  const DATA = SADY[POUZIT] || SADY.mereni;
  const fmt = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const tvar = n => n === 1 ? 'podnos' : (n >= 2 && n <= 4 ? 'podnosy' : 'podnosů');

  /* čísla na plátně */
  s.querySelectorAll('.p7-hodnota').forEach(el => {
    const v = DATA[el.dataset.klic];
    if (v === null || v === undefined) { el.innerHTML = '<span class="p7-x">X</span>'; }
    else el.textContent = fmt(v);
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
    p[1] = p[1].replace(/\bX\b/g, m => { const v = cisla[k++]; return v === null || v === undefined ? m : fmt(v); });
    pozn.textContent = JSON.stringify(p);
  } catch (e) { /* poznámky nechat beze změny */ }

  /* média: video z měření, jinak fotka; záznam aplikace jen když je */
  const foto = s.querySelector('.p7-foto'), video = s.querySelector('.p7-video');
  if (MEDIA.video) { video.src = MEDIA.video; video.hidden = false; }
  else if (MEDIA.foto) { foto.src = MEDIA.foto; foto.hidden = false; }
  s.querySelector('.p7-cip-text').textContent = MEDIA.video ? 'Video · měření · 28. 11. 2026' : MEDIA.popis;
  const telefon = s.querySelector('.p7-telefon'), zaznam = s.querySelector('.p7-zaznam');
  if (MEDIA.zaznam) { zaznam.src = MEDIA.zaznam; telefon.hidden = false; }
  s.classList.toggle('p7-bez-zaznamu', !MEDIA.zaznam);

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
