/* 10 · Konec: kruh talíře se stane logem (Ondra). Vše na stisk (data-kroky="3"), texty odhaluje deck přes data-krok a data-jen-krok:
   10.0 video od začátku · 10.1 nadpis · 10.2 hlavní moment (tady) · 10.3 tým a poděkování.
   10.2 jeden plynulý pohyb po stisku, pak obraz stojí:
     1. záběr se pomalu přiblíží do talíře (scale s počátkem ve středu talíře),
     2. a prolne se do porcelánu,
     3. okraj talíře se při tom stane tištěným kolečkem z archu sestry (slajd 2) a narovná se do čistého kruhu,
     4. kruh se dokola vybarví bylinkovou zelenou (jako tužkou na archu, ale celý a čistý),
     5. zelené kolečko se zmenší a dosedne jako „o“ do slova Dosyta, pod ním pilot.
   Konečné stavy jsou v css/s10-konec.css (třída .ko-logo-hotovo), animace jen hrají cestu k nim (fill: backwards), takže skok, cesta zpět
   a tisk jsou rovnou konečný stav a video stojí na posledním snímku. Když video chybí, ukáže se jeho poslední snímek (konec-ai.jpg). */
(function () {
  'use strict';
  const s = document.getElementById('s-konec');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* talíř v posledním snímku videa (plocha 1920 × 1080, změřeno na media/konec-teply.jpg): střed, poloosy okraje a jeho náklon */
  const TALIR = { x: 1601, y: 844, a: 203, b: 70, uhel: 10.9 };   // konec-teply.jpg (Blender, promítnutý okraj talíře)
  const PRIBLIZENI = 1.6;                                   // stejně jako .ko-logo-hotovo .ko-scena v CSS
  const R = 250;                                            // poloměr čistého kolečka (.ko-kruh je 500 × 500)
  /* časy 10.2 v ms: [začátek, délka] */
  const CAS = { priblizeni: [0, 1400], porcelan: [300, 1050], kolecko: [600, 600], narovnani: [1400, 800],
    vybarveni: [2050, 700], doLoga: [2700, 700], pismena: [3150, 500], pilot: [3350, 500] };
  const PLYNULE = 'cubic-bezier(0.45, 0.05, 0.2, 1)', MEKCE = 'cubic-bezier(0.4, 0, 0.2, 1)', TUZKA = 'cubic-bezier(0.45, 0, 0.4, 1)',
    DOSEDNE = 'cubic-bezier(0.5, 0, 0.15, 1)', VEN = 'cubic-bezier(0.16, 1, 0.3, 1)';

  const $ = sel => s.querySelector(sel);
  const scena = $('.ko-scena'), porcelan = $('.ko-porcelan'), kruh = $('.ko-kruh'), misto = $('.ko-o-misto'), pilot = $('.ko-pilot');
  const pismena = Array.from(s.querySelectorAll('.ko-pismena'));

  /* tvar kolečka: střed (x, y), natočení a poloosy; prvek je kruh o poloměru R, takže elipsu dělá scale */
  const tvar = (x, y, uhel, rx, ry) => `translate(${x - R}px, ${y - R}px) rotate(${uhel}deg) scale(${rx / R}, ${ry / R})`;
  const okrajTaliru = k => tvar(TALIR.x, TALIR.y, TALIR.uhel, TALIR.a * k, TALIR.b * k);   // okraj talíře při přiblížení k

  /* prázdné místo pro „o“ má přesně rozměry skutečného „o“ v písmu, které prohlížeč použil: šířku kroku, výšku od vrchu po spodek
     kresby a stejné proložení jako ostatní písmena; kolečko pak sedí na středu kresby „o“ */
  const logoEl = $('.ko-logo');
  let kresba = null;
  function tvarO() {
    try {
      const cs = getComputedStyle(logoEl);
      const c = document.createElement('canvas').getContext('2d');
      c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = c.measureText('o');
      if (!m.width || !m.actualBoundingBoxAscent) return;
      const vyska = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, sirka = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      misto.style.width = m.width + 'px';
      misto.style.height = vyska + 'px';
      misto.style.verticalAlign = -m.actualBoundingBoxDescent + 'px';
      misto.style.marginRight = (parseFloat(cs.letterSpacing) || 0) + 'px';
      kresba = { dx: (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, r: (vyska + sirka) / 4 };
    } catch (e) { /* zůstanou výchozí rozměry z CSS */ }
  }

  /* kde je „o“ v logu: střed a poloměr (offsety nejsou ovlivněné škálováním plochy) */
  let o = { x: 815, y: 470, r: 67 };
  function zmerO() {
    tvarO();
    if (!misto.offsetWidth) return;
    let x = kresba ? kresba.dx : misto.offsetWidth / 2, y = misto.offsetHeight / 2;
    for (let e = misto; e && e !== s; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    o = { x, y, r: kresba ? kresba.r : misto.offsetHeight / 2 };
    s.style.setProperty('--ko-o', tvar(o.x, o.y, 0, o.r, o.r));
  }
  zmerO();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(zmerO);

  /* animace 10.2: běží jen jako reakce na stisk, pak stojí; zrušení vrátí prvky na stav z CSS */
  let animace = [];
  const hraj = (el, snimky, cas, easing, navic) =>
    animace.push(el.animate(snimky, Object.assign({ delay: cas[0], duration: cas[1], easing, fill: 'backwards' }, navic)));
  function zastav() { animace.forEach(a => a.cancel()); animace = []; }

  function logo(hotovo) {
    zastav();
    if (hotovo) zmerO();
    s.classList.toggle('ko-logo-hotovo', hotovo);
  }

  function prehraj() {
    logo(true);                                            // konečný stav je hned nastavený, animace hrají cestu k němu
    if (REDUKCE) {                                         // omezený pohyb: bez přiblížení a letu, jen prolínání
      hraj(porcelan, [{ opacity: 0 }, { opacity: 1 }], [0, 700], 'ease-in-out');
      [kruh, ...pismena].forEach(el => hraj(el, [{ opacity: 0 }, { opacity: 1 }], [450, 600], 'ease-in-out'));
      hraj(pilot, [{ opacity: 0 }, { opacity: 1 }], [750, 600], 'ease-in-out');
      return;
    }
    const kruhStred = tvar(960, o.y, 0, R, R);             // čisté kolečko uprostřed, ve výšce loga
    const konec = CAS.doLoga[0] + CAS.doLoga[1];
    const t = ms => ms / konec;

    /* 1.–2. přiblížení do talíře a prolnutí do porcelánu */
    hraj(scena, [{ transform: 'scale(1)' }, { transform: `scale(${PRIBLIZENI})` }], CAS.priblizeni, PLYNULE);
    hraj(porcelan, [{ opacity: 0 }, { opacity: 1 }], CAS.porcelan, 'cubic-bezier(0.4, 0, 0.6, 1)');
    /* 3.–5. kolečko: drží se okraje talíře (stejný čas a křivka jako přiblížení), narovná se, počká na vybarvení a dosedne do „o“ */
    hraj(kruh, [
      { offset: 0, transform: okrajTaliru(1), easing: PLYNULE },
      { offset: t(CAS.priblizeni[1]), transform: okrajTaliru(PRIBLIZENI), easing: MEKCE },
      { offset: t(CAS.narovnani[0] + CAS.narovnani[1]), transform: kruhStred },
      { offset: t(CAS.doLoga[0]), transform: kruhStred, easing: DOSEDNE },
      { offset: 1, transform: tvar(o.x, o.y, 0, o.r, o.r) }
    ], [0, konec], 'linear');
    hraj(kruh, [{ opacity: 0 }, { opacity: 1 }], CAS.kolecko, 'ease-in-out');
    hraj(kruh, [{ '--ko-uhel': '0deg' }, { '--ko-uhel': '360deg' }], CAS.vybarveni, TUZKA);
    pismena.forEach(el => hraj(el, [{ opacity: 0 }, { opacity: 1 }], CAS.pismena, 'ease-out'));
    hraj(pilot, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], CAS.pilot, VEN);
  }

  /* video: od začátku, nebo rovnou poslední snímek (i když se teprve načítá) */
  const v = $('.svet-video');
  let chci = null;
  const naKonci = () => {
    try { v.pause(); if (v.readyState >= 1 && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.05); } catch (e) { /* video chybí */ }
  };
  v.addEventListener('loadedmetadata', () => { if (chci === 'konec') naKonci(); });
  v.addEventListener('loadeddata', () => { v.classList.add('nacteno'); s.classList.remove('ko-bez-videa'); });
  v.addEventListener('error', () => { v.classList.remove('nacteno'); s.classList.add('ko-bez-videa'); });
  const video = {
    odZacatku() {
      chci = 'start';
      try { v.currentTime = 0; } catch (e) { /* video chybí */ }
      const p = v.play();
      if (p && p.catch) p.catch(() => {});                 // zakázané přehrání: zůstane první snímek, chybějící video řeší 'error'
    },
    naKonec() { chci = 'konec'; naKonci(); },
    stop() { try { v.pause(); } catch (e) { /* nic */ } }
  };

  /* cesta zpět o krok: deck už přepnul třídy .je, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('ko-ihned'); s.getBoundingClientRect(); s.classList.remove('ko-ihned'); }

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k, hned = e.detail.hned, dopredu = !hned && k > krok;
    if (dopredu) { if (k === 2) prehraj(); }             // hlavní moment jen po stisku vpřed z 10.1
    else {                                               // skok, příchod, cesta zpět: konečný stav kroku, video na posledním snímku
      logo(k >= 2);
      video.naKonec();
      if (!hned) bezPrechodu();
    }
    krok = k;
  });
  s.addEventListener('vstup', e => {
    krok = +(s.dataset.k || 0);
    if (e.detail && e.detail.dopredu && !REDUKCE && krok === 0) video.odZacatku(); else video.naKonec();
  });
  s.addEventListener('odchod', () => video.stop());
  s.addEventListener('tisk', () => { logo(true); video.naKonec(); });
})();
