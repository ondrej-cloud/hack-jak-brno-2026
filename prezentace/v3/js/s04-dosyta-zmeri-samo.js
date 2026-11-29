/* 04 · Dosyta to změří samo. Pod textem běží 3D klip stanice (media/pribeh-4-stanice.mp4).
   Vše na stisk (data-kroky="2"), odhalování dělá deck přes data-krok a data-jen-krok, styly a časování v css/s04-dosyta-zmeri-samo.css:
   4.0 nadpis a klip od začátku · 4.1 0 psaní · 4.2 klip doběhne na poslední snímek pod závojem a vyjede 2D rovnice
   fotka + váha = výsledek po složkách.
   Tady je jen klip a displej váhy ve 4.2 (po stisku napočítá 0 → 108 g, pak STABILNÍ).
   Skok, cesta zpět, tisk a omezený pohyb = konečný stav bez přechodů: klip na posledním snímku, displej rovnou 108 g STABILNÍ.
   Když klip chybí, zůstane porcelán a nic nespadne. */
(function () {
  'use strict';
  const s = document.getElementById('s-samo');
  if (!s) return;
  const REDUKCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* klip ze společného 3D světa: od začátku, nebo rovnou poslední snímek (i když se teprve načítá) */
  function svet(v) {
    let chci = null;
    const konec = () => {
      try { v.pause(); if (v.readyState >= 1 && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.05); } catch (e) { /* klip chybí */ }
    };
    v.addEventListener('loadedmetadata', () => { if (chci === 'konec') konec(); });
    v.addEventListener('loadeddata', () => v.classList.add('nacteno'));
    v.addEventListener('error', () => v.classList.remove('nacteno'));
    return {
      odZacatku() {
        chci = 'start';
        try { v.currentTime = 0; } catch (e) { /* klip chybí */ }
        const p = v.play();
        if (p && p.catch) p.catch(() => {});                              // chybějící soubor nebo zakázané přehrání: zůstane porcelán
      },
      naKonec() { chci = 'konec'; konec(); },
      stop() { try { v.pause(); } catch (e) { /* nic */ } }
    };
  }
  const v1 = svet(s.querySelector('.sa-v1'));

  /* kamera nad stanicí (4.0–4.1): u každého podnosu cvakne a štítek „fotka“ u kamery počítá snímky.
     Všechno se čte z media/pribeh-4-stanice.json (pixely klipu 1920 × 1080, časy v sekundách klipu):
       kamera  = střed hlavy kamery, klíče [t, x, y] (mezi nimi lineárně), stačí i jeden bod [x, y],
       stitek  = levý střed štítku „fotka“ [x, y] (nepovinné),
       snimky  = 1 až 5 okamžiků { t, podnos: čtyři rohy podnosu po obvodu v čase t (nepovinné), posun: [px/s, px/s] (nepovinné) }.
     Kreslí se jen podle času klipu (requestAnimationFrame, dokud klip běží), žádné časovače: když klip stojí, stojí i tohle.
     Konečný stav (klip dohrál, skok, cesta zpět, omezený pohyb) = štítek se všemi tečkami, bez hledáčku. Bez json se neukáže nic.
     Zkouška bez přehrávání: s.dispatchEvent(new CustomEvent('sa-cas', { detail: { t: 3.7 } })) vykreslí stav v čase t, t: null ji zruší. */
  const kamera = (function () {
    const nic = { klip() {}, konec() {}, stop() {} };
    const obal = s.querySelector('.sa-kamera'), video = s.querySelector('.sa-v1');
    if (!obal || !video || !window.fetch) return nic;
    const q = c => obal.querySelector(c);
    const kuzel = q('.sa-kam-kuzel'), blesk = q('.sa-kam-blesk'), rohy = q('.sa-kam-rohy'), vod = q('.sa-kam-vod'),
      kruh = q('.sa-kam-kruh'), bod = q('.sa-kam-bod'), stitek = q('.sa-fotka'), tecky = q('.sa-fotka-tecky');
    if (!kuzel || !blesk || !rohy || !vod || !kruh || !bod || !stitek || !tecky) return nic;
    const TRVANI = 0.95;                                   // jedno cvaknutí: rohy naskočí za 0,12 s, drží do 0,62 s, zmizí do 0,92 s
    const cislo = x => typeof x === 'number' && isFinite(x);
    const bodXY = b => Array.isArray(b) && cislo(b[0]) && cislo(b[1]);
    const mez = x => Math.max(0, Math.min(1, x));
    const ven = x => 1 - Math.pow(1 - mez(x), 3);
    const z = x => Math.round(x * 10) / 10;
    let data = null, rezim = 'konec', test = null, snimek = 0;

    function over(g) {
      if (!g || !Array.isArray(g.kamera)) return null;
      const klice = (bodXY(g.kamera) && g.kamera.length === 2 ? [[0, g.kamera[0], g.kamera[1]]] : g.kamera)
        .filter(k => Array.isArray(k) && k.length >= 3 && cislo(k[0]) && cislo(k[1]) && cislo(k[2])).sort((a, b) => a[0] - b[0]);
      if (!klice.length) return null;
      const snimky = (Array.isArray(g.snimky) ? g.snimky : []).filter(c => c && cislo(c.t)).map(c => ({
        t: c.t,
        podnos: Array.isArray(c.podnos) && c.podnos.length === 4 && c.podnos.every(bodXY) ? c.podnos : null,
        posun: bodXY(c.posun) ? c.posun : [0, 0]
      })).sort((a, b) => a.t - b.t).slice(0, 5);
      const posl = klice[klice.length - 1];
      return { klice, snimky, stitek: bodXY(g.stitek) ? g.stitek : [posl[1] + 44, posl[2] + 26] };
    }
    function hlava(t) {
      const k = data.klice;
      if (!(t > k[0][0])) return [k[0][1], k[0][2]];
      for (let n = 1; n < k.length; n++) {
        if (t <= k[n][0]) { const u = (t - k[n - 1][0]) / ((k[n][0] - k[n - 1][0]) || 1); return [k[n - 1][1] + (k[n][1] - k[n - 1][1]) * u, k[n - 1][2] + (k[n][2] - k[n - 1][2]) * u]; }
      }
      return [k[k.length - 1][1], k[k.length - 1][2]];
    }
    /* rohy hledáčku: čtyřúhelník podnosu zvětšený od středu (měřítko m a 7 px navíc), v každém rohu dvě krátká ramena */
    function rohyD(Q, m) {
      const sx = (Q[0][0] + Q[1][0] + Q[2][0] + Q[3][0]) / 4, sy = (Q[0][1] + Q[1][1] + Q[2][1] + Q[3][1]) / 4;
      const P = Q.map(b => { const d = Math.hypot(b[0] - sx, b[1] - sy) || 1, k = m + 7 / d; return [sx + (b[0] - sx) * k, sy + (b[1] - sy) * k]; });
      const k = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = Math.min(0.28, 36 / d); return z(a[0] + (b[0] - a[0]) * u) + ' ' + z(a[1] + (b[1] - a[1]) * u); };
      let d = '';
      for (let i = 0; i < 4; i++) { const a = P[(i + 3) % 4], b = P[i], c = P[(i + 1) % 4]; d += 'M' + k(b, a) + 'L' + z(b[0]) + ' ' + z(b[1]) + 'L' + k(b, c); }
      return d;
    }
    /* kužel záběru: obal bodů hlava kamery + rohy podnosu */
    function obalBodu(B) {
      const p = B.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const kriz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const dole = [], nahore = [];
      p.forEach(b => { while (dole.length >= 2 && kriz(dole[dole.length - 2], dole[dole.length - 1], b) <= 0) dole.pop(); dole.push(b); });
      p.slice().reverse().forEach(b => { while (nahore.length >= 2 && kriz(nahore[nahore.length - 2], nahore[nahore.length - 1], b) <= 0) nahore.pop(); nahore.push(b); });
      return dole.slice(0, -1).concat(nahore.slice(0, -1));
    }
    const body = B => B.map(b => z(b[0]) + ',' + z(b[1])).join(' ');

    function kresli(t) {
      if (!data) return;
      const h = hlava(t), st = data.stitek, sn = data.snimky;
      const p = ven((t - ((sn.length ? sn[0].t : 0) - 0.12)) / 0.3);          // štítek, vodicí linka a bod u kamery přijdou s prvním snímkem
      stitek.style.opacity = p;
      stitek.style.transform = 'translate(' + z(st[0]) + 'px,' + z(st[1] + (1 - p) * 10) + 'px) translateY(-50%)';
      vod.setAttribute('x1', z(h[0])); vod.setAttribute('y1', z(h[1])); vod.setAttribute('x2', z(st[0] + 4)); vod.setAttribute('y2', z(st[1]));
      vod.style.opacity = p;
      bod.setAttribute('cx', z(h[0])); bod.setAttribute('cy', z(h[1])); kruh.setAttribute('cx', z(h[0])); kruh.setAttribute('cy', z(h[1]));
      Array.prototype.forEach.call(tecky.children, (e, n) => e.classList.toggle('je', !!sn[n] && t >= sn[n].t));
      let a = null;
      sn.forEach(c => { if (t >= c.t && t - c.t < TRVANI) a = c; });
      if (!a) {
        bod.setAttribute('r', 7); bod.style.opacity = p;
        kruh.style.opacity = 0; kuzel.style.opacity = 0; blesk.style.opacity = 0; rohy.style.opacity = 0;
        return;
      }
      const u = t - a.t;
      bod.setAttribute('r', z(7 + 4 * Math.sin(Math.PI * mez(u / 0.3)))); bod.style.opacity = 1;
      kruh.setAttribute('r', z(9 + 36 * ven(u / 0.5))); kruh.style.opacity = z(0.95 * (1 - mez(u / 0.5)));
      if (!a.podnos) { kuzel.style.opacity = 0; blesk.style.opacity = 0; rohy.style.opacity = 0; return; }
      const Q = a.podnos.map(b => [b[0] + a.posun[0] * u, b[1] + a.posun[1] * u]);
      const nabeh = ven(u / 0.12), zmiz = 1 - mez((u - 0.62) / 0.3);
      rohy.setAttribute('d', rohyD(Q, 1 + 0.12 * (1 - nabeh))); rohy.style.opacity = z(nabeh * zmiz);
      blesk.setAttribute('points', body(Q)); blesk.style.opacity = z(0.62 * Math.pow(1 - mez(u / 0.38), 2));
      kuzel.setAttribute('points', body(obalBodu([h].concat(Q)))); kuzel.style.opacity = z(0.2 * nabeh * (1 - mez((u - 0.3) / 0.45)));
    }
    function prekresli() { kresli(test !== null ? test : rezim === 'klip' ? (video.currentTime || 0) : Infinity); }
    function tik() {
      snimek = 0;
      if (rezim !== 'klip' || test !== null) return;
      kresli(video.currentTime || 0);
      if (!video.paused && !video.ended) snimek = requestAnimationFrame(tik);
    }
    const bez = () => { cancelAnimationFrame(snimek); snimek = 0; };
    video.addEventListener('playing', () => { if (rezim === 'klip' && !snimek) snimek = requestAnimationFrame(tik); });
    video.addEventListener('ended', () => { rezim = 'konec'; bez(); prekresli(); });
    video.addEventListener('pause', prekresli);
    video.addEventListener('seeked', prekresli);
    s.addEventListener('sa-cas', e => {
      test = e.detail && cislo(e.detail.t) ? e.detail.t : null;
      obal.classList.toggle('sa-test', test !== null);
      prekresli();
    });
    fetch('media/pribeh-4-stanice.json').then(o => o.ok ? o.json() : Promise.reject(o.status)).then(g => {
      data = over(g);
      if (!data) return;
      tecky.textContent = '';
      data.snimky.forEach(() => tecky.appendChild(document.createElement('i')));
      obal.classList.add('sa-ma-data');
      prekresli();
      if (rezim === 'klip' && !snimek) snimek = requestAnimationFrame(tik);
    }).catch(() => { /* json chybí (nebo file://): kamera se neukáže, slajd běží dál */ });
    return {
      klip() { rezim = 'klip'; prekresli(); if (!snimek) snimek = requestAnimationFrame(tik); },
      konec() { rezim = 'konec'; bez(); prekresli(); },
      stop: bez
    };
  })();

  /* displej váhy ve 4.2: 'nula' (schovaný, připravený), 'vazi' (po 750 ms napočítá 0 → 108 g za 700 ms), 'hotovo' (108 g STABILNÍ) */
  const lcd = s.querySelector('.sa-vaha .lcd'), cislo = lcd && lcd.querySelector('.lcd-cislo');
  const CIL = 108, ZPOZDENI = 750, TRVANI = 700;
  let snimek = 0;
  function vaha(stav) {
    cancelAnimationFrame(snimek); snimek = 0;
    if (!cislo) return;
    if (stav === 'hotovo') { cislo.textContent = CIL; lcd.classList.add('stabilni'); return; }
    cislo.textContent = '0'; lcd.classList.remove('stabilni');
    if (stav !== 'vazi') return;
    const t0 = performance.now() + ZPOZDENI;
    const tik = t => {
      const u = Math.max(0, Math.min(1, (t - t0) / TRVANI));
      cislo.textContent = Math.round(CIL * (1 - Math.pow(1 - u, 3)));
      if (u < 1) snimek = requestAnimationFrame(tik); else { snimek = 0; lcd.classList.add('stabilni'); }
    };
    snimek = requestAnimationFrame(tik);
  }

  /* cesta zpět o krok: deck už přepnul třídy .je, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('sa-ihned'); s.getBoundingClientRect(); s.classList.remove('sa-ihned'); }

  let krok = 0;
  s.addEventListener('krok', e => {
    const k = e.detail.k;
    if (e.detail.hned) { v1.naKonec(); kamera.konec(); vaha(k >= 2 ? 'hotovo' : 'nula'); }
    else {
      if (k >= 2 && krok < 2) vaha(REDUKCE ? 'hotovo' : 'vazi');           // klip stanice nechá doběhnout, skončí na posledním snímku pod závojem
      else if (k < 2 && krok >= 2) { vaha('nula'); v1.naKonec(); kamera.konec(); }
      if (k < krok) bezPrechodu();
    }
    krok = k;
  });
  s.addEventListener('vstup', e => {
    krok = +(s.dataset.k || 0);
    vaha(krok >= 2 ? 'hotovo' : 'nula');
    if (e.detail && e.detail.dopredu && !REDUKCE && krok < 2) { v1.odZacatku(); kamera.klip(); } else { v1.naKonec(); kamera.konec(); }
  });
  s.addEventListener('odchod', () => { v1.stop(); kamera.stop(); vaha(krok >= 2 ? 'hotovo' : 'nula'); });
  s.addEventListener('tisk', () => { v1.naKonec(); kamera.konec(); vaha('hotovo'); });
})();
