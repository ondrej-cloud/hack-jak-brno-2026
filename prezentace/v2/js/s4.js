/* s4 · „Kamera a váha. Žádné psaní.“ · tým DAN-s4 (28. 11. odpoledne, VIZUALY.md: příběh podnosu po FNUSA)
   Smlouva fragmentu (spec skládání kap. 5.3): window.SNIMKY.s4. Tři kroky = tři zastávky jednoho podnosu:
     k1 kuchyně (klip s4-kuchyne od DAN-kuchyne: tabletový pás, podnos zastaví pod kamerou na rameni, záblesk f48–49;
        „1 Kód na lístku“, „2 Fotka při výdeji“; záloha = dopolední klip s4-3d, když v HTML není s4-kuchyne),
     k2 pokoj (klip s4-pokoj: sestra podnos přikryje, odnese do boxu ve vozíku, vozík odjede; nic nekreslí → „Žádné psaní.“),
     k3 jídelna (klip s4-jidelna: odkrytí pod kamerou, záblesk, lísteček se rozsvítí, zbytky do kbelíku na váze;
        HTML: „3 Fotka po odkrytí“, „4 Koš na váze“, 108 g na váze, fotka a váha se spojí do „maso 72 g · brambory 36 g“,
        nakonec vedle sebe nakreslený talíř „½“ a gramy).
   Konečné stavy kroků jsou v css/s4.css (.s4.k1–.k3), tady je jen pohyb přes ctx.animuj (WAAPI, fill: backwards),
   takže dokončení animací = konečný stav; v okamžitém režimu (←, #4.3, tisk) se animace vůbec nevytvoří.
   Čísla 108 / 72 / 36 g jsou v index.html (VIZUALY.md, ilustrace principu), render žádná čísla nemá. */
(function () {
  'use strict';

  var MEDIA = {
    p0: ['img/model-s4-vydej.webp', 'video/s4-3d-konec.webp'],     // záloha: konec dopoledního klipu s4-3d = still P0 (CAM_S4_START)
    kuchyne: ['img/s4-kuchyne-foto.webp', 'video/s4-kuchyne-konec.webp'],   // konec klipu s4-kuchyne (DAN-kuchyne, CAM_S4_PAS)
    // fotka 1 = pohled kamery nad pásem shora (CAM_KU_KAMERA_SHORA f72), vložený do výřezu karty 1 (s4n_foto_shora.py)
    foto1: ['img/s4-kuchyne-shora.webp', 'img/s4-kuchyne-foto.webp'],
    foto2: ['img/s4-jidelna-foto.webp', 'video/s4-jidelna-konec.webp']   // snímek klipu jídelny po odkrytí (fotka 2)
  };

  // ── časové osy v ms od stisku (řeč 2,17 slova/s); klipy 30 fps ──
  var OSA = {
    // k1 „Kuchyně vyfotí podnos na tabletovém pásu.“ (klip s4-3d 3,0 s: podnos zastaví pod telefonem f46 ≈ 1,9 s)
    tymVen: 700, krok1: 900, blesk1: 1900, krok2: 2050, foto1: 3050,
    // k2 „Sestra ho po jídle přikryje a nalepí lísteček jako dnes.“ (klip s4-pokoj 3,1 s)
    zvyrazneni: 1300,
    // k3 „V jídelně ho odkryjí pod kamerou…“ (klip s4-jidelna 3,0 s: odkryto f23, záblesk f28 = 1,17 s, zbytky f37–57)
    blesk3: 1150, listecek: 1200, krok3: 1350, foto2: 1500, krok4: 2450, vaha: 2500,
    spoj: 3500, gramy: 4100, zavoj: 4100, pulka: 5000
  };

  // ── geometrie (px plátna 1920×1080) ──
  var G = {
    slotX: 626, slotW: 180, slotY: [532, 677], zachytPad: 28, zachytPomer: 4 / 3, zachytMez: [840, 60, 1900, 1010]
  };

  // kotvy jídelny (render s4n-jidelna: jidelna.blend, CAM_JI_STANICE 25 mm, shift_x −0,21; s4n-jidelna-kotvy.json)
  var JIDELNA = window.S4_JIDELNA || {
    displej: [1656.5, 857.9], kbelik: [1671.7, 637.1], listecek: [[988, 673], [1067, 673], [1067, 699], [988, 699]],
    talir: [1059.7, 627.9], podnos: [913, 598, 1205, 723]
  };

  // kotvy kuchyně: render stavitele dan-kuchyne-s4-pas (kuchyne.blend, CAM_S4_PAS, 16 vzorků), ve 2D posunutý
  // o 110 px nahoru (= posun objektivu, s4n_posun.py); obálka podnosu na f72 odečtená ze snímku
  var KUCHYNE = window.S4_KUCHYNE || { podnos: [1255, 690, 1785, 865], blesk: [1520, 770] };

  var S = { sekce: null, kotvy: null, z1: null, z2: null, ctx: null, K: null, svet: false, k1: 's4-3d' };

  function q(sel) { return S.sekce.querySelector(sel); }
  function qa(sel) { return Array.prototype.slice.call(S.sekce.querySelectorAll(sel)); }
  function krivky(ctx) {
    var K = (ctx && ctx.K) || {};
    S.K = { prichod: K.prichod || 'cubic-bezier(.16, 1, .3, 1)', odchod: K.odchod || 'cubic-bezier(.7, 0, .84, 0)',
            presun: K.presun || 'cubic-bezier(.65, 0, .35, 1)', kresba: K.kresba || 'cubic-bezier(.45, 0, .2, 1)' };
    return S.K;
  }
  function A(cil, kf, o) {
    if (!cil || (cil.length === 0)) return [];
    o = o || {};
    return S.ctx.animuj(cil, kf, { duration: o.duration == null ? 520 : o.duration, delay: o.delay || 0, easing: o.easing || 'linear', stagger: o.stagger || 0, fill: o.fill || 'backwards' });
  }
  function textPrichod(cil, delay, o) {
    o = o || {};
    return A(cil, [{ opacity: 0, translate: '0 18px', easing: S.K.prichod, offset: 0 }], { delay: delay, duration: o.duration || 520, stagger: o.stagger || 0 });
  }
  function prolni(cil, delay, d) { return A(cil, [{ opacity: 0, easing: S.K.prichod, offset: 0 }], { delay: delay, duration: d || 520 }); }
  function prubeh(el, body) {
    var t0 = body[0][0], t1 = body[body.length - 1][0], d = Math.max(1, t1 - t0);
    var kf = body.map(function (b) { var k = { opacity: b[1], offset: (b[0] - t0) / d }; if (b[2]) k.easing = b[2]; return k; });
    return A(el, kf, { delay: t0, duration: d });
  }
  function kresba(el, delay, d) {
    A(el, [{ strokeDashoffset: 1, easing: S.K.kresba, offset: 0 }, { strokeDashoffset: 0 }], { delay: delay, duration: d || 600 });
  }
  function nast(klic, vychozi) {
    var n = (S.ctx && S.ctx.nastaveni) || window.NASTAVENI || {};
    return n[klic] == null ? vychozi : n[klic];
  }
  function log(t) { if (S.ctx && typeof S.ctx.log === 'function') S.ctx.log(t); }
  function f1(x) { return (Math.round(x * 10) / 10).toString(); }

  // ── kotvy kuchyně (data/kotvy-s4.js, still P0): obálka podnosu pro výřez fotky 1 ──
  function obdelnik(v) { return Array.isArray(v) && v.length === 4 && v.every(function (x) { return isFinite(x); }) ? v.map(Number) : null; }
  function nactiKotvy() {
    var K0 = (S.ctx && S.ctx.data && S.ctx.data.KOTVY_S4 && Object.keys(S.ctx.data.KOTVY_S4).length ? S.ctx.data.KOTVY_S4 : null) || window.KOTVY_S4 || null;
    var vy = (K0 && K0.sady && K0.sady.vydej) || {}, st = (K0 && K0.start) || {};
    var p = obdelnik(vy.obalky && (vy.obalky.podnos || vy.obalky.vse)) || obdelnik(st.podnos_obalka);
    if (!p) { p = [871, 333, 1798, 875]; log('kotvy chybí (podnos), zástupná poloha'); }
    return { podnos: p };
  }
  // výřez „fotky“: obálka + okraj v poměru 4 : 3, uvnitř mezí
  function zachyt(ob, pad, mez) {
    pad = pad == null ? G.zachytPad : pad;
    var x0 = ob[0] - pad, y0 = ob[1] - pad, x1 = ob[2] + pad, y1 = ob[3] + pad;
    var w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (w / h < G.zachytPomer) w = h * G.zachytPomer; else h = w / G.zachytPomer;
    var m = mez || G.zachytMez;
    if (w > m[2] - m[0]) { w = m[2] - m[0]; h = w / G.zachytPomer; }
    if (h > m[3] - m[1]) { h = m[3] - m[1]; w = h * G.zachytPomer; }
    var x = Math.min(Math.max(cx - w / 2, m[0]), m[2] - w), y = Math.min(Math.max(cy - h / 2, m[1]), m[3] - h);
    return { x: x, y: y, w: w, h: h, s: G.slotW / w };
  }
  function nastavObrazek(img, zdroj) {
    if (!img || !zdroj) return;
    var seznam = Array.isArray(zdroj) ? zdroj.slice() : [zdroj];
    if (img.__s4zdroj === seznam.join('|')) return;
    img.__s4zdroj = seznam.join('|'); img.__s4i = 0;
    if (!img.__s4posl) {
      img.__s4posl = true;
      img.addEventListener('error', function () {
        var l = (img.__s4zdroj || '').split('|');
        if (img.__s4i + 1 < l.length) { img.__s4i++; log('obrázek chybí, záloha ' + l[img.__s4i]); img.setAttribute('src', l[img.__s4i]); }
        else log('obrázek chybí: ' + img.getAttribute('src'));
      });
    }
    img.setAttribute('src', seznam[0]);
  }
  function nastavKartu(st, n, z) {
    st.setProperty('--s4-vx' + n, z.x.toFixed(2) + 'px'); st.setProperty('--s4-vy' + n, z.y.toFixed(2) + 'px');
    st.setProperty('--s4-vw' + n, z.w.toFixed(2) + 'px'); st.setProperty('--s4-vh' + n, z.h.toFixed(2) + 'px');
    st.setProperty('--s4-s' + n, z.s.toFixed(6));
    st.setProperty('--s4-c' + n + 'x', (G.slotX - z.x).toFixed(2) + 'px');
    st.setProperty('--s4-c' + n + 'y', (G.slotY[n - 1] - z.y).toFixed(2) + 'px');
  }
  function stred(pts) { var x = 0, y = 0; pts.forEach(function (p) { x += p[0] / pts.length; y += p[1] / pts.length; }); return [x, y]; }
  // zaoblený obrys čtyřúhelníku odsazený ven o d px
  function obrys(r, d) {
    var c = stred(r);
    var p = r.map(function (b) { var dx = b[0] - c[0], dy = b[1] - c[1], l = Math.hypot(dx, dy) || 1; return [b[0] + dx / l * d * 1.41, b[1] + dy / l * d * 1.41]; });
    var R = 8, n = p.length, bodNa = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    var s = '';
    for (var i = 0; i < n; i++) {
      var a = p[(i + n - 1) % n], v = p[i], cc = p[(i + 1) % n];
      var la = Math.hypot(v[0] - a[0], v[1] - a[1]) || 1, lc = Math.hypot(cc[0] - v[0], cc[1] - v[1]) || 1;
      var p1 = bodNa(v, a, Math.min(0.45, R / la)), p2 = bodNa(v, cc, Math.min(0.45, R / lc));
      s += (i === 0 ? 'M' : ' L') + f1(p1[0]) + ' ' + f1(p1[1]) + ' Q' + f1(v[0]) + ' ' + f1(v[1]) + ' ' + f1(p2[0]) + ' ' + f1(p2[1]);
    }
    return s + ' Z';
  }

  function pripravit(ctx) {
    S.ctx = ctx; krivky(ctx);
    S.sekce = (ctx && ctx.sekce) || document.querySelector('section.s4');
    if (!S.sekce) return;
    var media = window.S4_MEDIA || MEDIA, st = S.sekce.style;
    // k1: nový klip kuchyně (DAN-kuchyne), jinak dopolední s4-3d
    S.k1 = q('video.klip[data-klip="s4-kuchyne"]') ? 's4-kuchyne' : 's4-3d';
    var p0 = S.k1 === 's4-kuchyne' ? media.kuchyne : media.p0;
    nastavObrazek(q('.s4-model[data-model="p0"]'), p0);
    nastavObrazek(q('.s4-foto[data-foto="1"] .s4-foto-obr'), S.k1 === 's4-kuchyne' ? media.foto1 : p0);
    nastavObrazek(q('.s4-foto[data-foto="2"] .s4-foto-obr'), media.foto2);

    S.kotvy = S.k1 === 's4-kuchyne' ? { podnos: KUCHYNE.podnos } : nactiKotvy();
    // kuchyně: výřez nesmí sahat do rozplynutého spodku obrazu (od y 880)
    S.z1 = S.k1 === 's4-kuchyne' ? zachyt(S.kotvy.podnos, 28, [840, 60, 1900, 884]) : zachyt(S.kotvy.podnos);
    S.z2 = zachyt(JIDELNA.podnos, 24);
    nastavKartu(st, 1, S.z1);
    nastavKartu(st, 2, S.z2);

    // lísteček v jídelně: obrys (k3), záblesky nad podnosem
    var li = q('.s4-listecek'); if (li) li.setAttribute('d', obrys(JIDELNA.listecek, 7));
    st.setProperty('--s4-blesk1', S.k1 === 's4-kuchyne' ? f1(KUCHYNE.blesk[0]) + 'px ' + f1(KUCHYNE.blesk[1]) + 'px' : '1330px 560px');
    st.setProperty('--s4-blesk3', f1(JIDELNA.talir[0]) + 'px ' + f1(JIDELNA.talir[1] - 40) + 'px');
    // 108 g nad kbelíkem, vodicí linka k displeji váhy
    var vx = JIDELNA.kbelik[0], vy = JIDELNA.kbelik[1];
    st.setProperty('--s4-vaha-x', f1(vx) + 'px'); st.setProperty('--s4-vaha-y', f1(vy) + 'px');
    // spojení: od fotky 2 (náhled u kroku 3) a od 108 g ke gramům (srovnání nahoře vpravo, gramy od x 1290, y 150–342)
    var gx = 1290, gy = 246;
    var sf = q('.s4-spoj[data-od="foto"]'), sv = q('.s4-spoj[data-od="vaha"]');
    var fx = G.slotX + G.slotW, fy = G.slotY[1] + 135 / 2;
    if (sf) sf.setAttribute('d', 'M' + f1(fx + 10) + ' ' + f1(fy) + ' C' + f1(fx + 200) + ' ' + f1(fy) + ' ' + f1(gx - 220) + ' ' + f1(gy) + ' ' + f1(gx - 24) + ' ' + f1(gy));
    var vt = vy - 20 - 80 - 10;
    if (sv) sv.setAttribute('d', 'M' + f1(vx) + ' ' + f1(vt) + ' C' + f1(vx) + ' ' + f1(vt - 90) + ' ' + f1(vx - 60) + ' ' + f1(370) + ' ' + f1(vx - 70) + ' ' + f1(356));

    var sv3 = nast('s4svet', '3d');
    S.svet = (sv3 === '3d' || sv3 === true) && !!q('video.klip[data-klip="' + S.k1 + '"]') && nast('video', 'vp9') !== 'staticke';
    S.sekce.classList.toggle('s4-3d', S.svet);
    S.sekce.classList.toggle('s4-zvyrazneni', nast('s4zvyrazneni', 'ano') !== 'ne');
    S.sekce.classList.toggle('s4-stitek-vpravo', nast('s4stitek', 'vpravo') !== 'vlevo');
    log('pripraveno: kuchyně ' + (S.svet ? 'klip' : 'still') + ', výřez 1 ' + Math.round(S.z1.w) + '×' + Math.round(S.z1.h) + ', výřez 2 ' + Math.round(S.z2.w) + '×' + Math.round(S.z2.h));
  }

  // záblesk kamery: měkký bílý kruh nad podnosem (180 ms nahoru, 520 ms dolů)
  function blesk(el, t) {
    A(el, [{ opacity: 0, offset: 0 }, { opacity: 0.85, offset: 0.22, easing: 'cubic-bezier(.2, 0, .3, 1)' }, { opacity: 0 }], { delay: t, duration: 700, fill: 'none' });
  }

  // jedna „fotka“: výřez se odlepí (stín, rám), zmenší a dosedne do náhledu u kroku
  function fotka(n, T) {
    var z = n === 1 ? S.z1 : S.z2, karta = q('.s4-foto[data-foto="' + n + '"]');
    if (!karta || !z) return;
    var cx = G.slotX - z.x, cy = G.slotY[n - 1] - z.y;
    var dOdlep = 320, dDrz = 80, dLet = 750, D = dOdlep + dDrz + dLet;
    var mx = z.w * 0.03, my = z.h * 0.03;
    var vn = karta.querySelector('.s4-foto-y');
    var a1 = dOdlep / D, a2 = (dOdlep + dDrz) / D, px = function (v) { return v.toFixed(2) + 'px'; };
    A(karta, [{ opacity: 0, offset: 0 }, { opacity: 1 }], { delay: T, duration: 1 });
    A(karta, [
      { translate: '0px 0', offset: 0, easing: S.K.prichod }, { translate: px(mx) + ' 0', offset: a1 },
      { translate: px(mx) + ' 0', offset: a2, easing: 'cubic-bezier(.62, 0, .3, 1)' }, { translate: px(cx) + ' 0', offset: 1 }
    ], { delay: T, duration: D });
    A(vn, [
      { translate: '0 0px', scale: '1', offset: 0, easing: S.K.prichod }, { translate: '0 ' + px(my), scale: '0.94', offset: a1 },
      { translate: '0 ' + px(my), scale: '0.94', offset: a2, easing: 'cubic-bezier(.4, 0, .18, 1)' }, { translate: '0 ' + px(cy), scale: z.s.toFixed(6), offset: 1 }
    ], { delay: T, duration: D });
    prubeh(vn.querySelector('.s4-foto-ram'), [[T, 0], [T + 140, 1], [T + dOdlep + dDrz, 1, S.K.presun], [T + dOdlep + dDrz + 380, 0]]);
    prubeh(vn.querySelector('.s4-foto-stin'), [[T, 0, S.K.prichod], [T + 300, 1], [T + D - 200, 1, S.K.presun], [T + D + 260, 0]]);
    prubeh(vn.querySelector('.s4-foto-ram-maly'), [[T + dOdlep + dDrz + 200, 0, S.K.presun], [T + D, 1]]);
  }

  // ── k1: kuchyně ──
  function vstup1() {
    var o = OSA;
    // klip kuchyně DAN-kuchyne: podnos stojí pod kamerou od f40, záblesk f48–49 (2,0 s), kamera pak stojí → fotka hned
    if (S.k1 === 's4-kuchyne') o = Object.assign({}, OSA, { blesk1: 1950, krok2: 2100, foto1: 2400 });
    S.ctx.dekoduj('.s4-scena .s4-model, .s4-foto-obr');
    if (S.svet) {
      S.sekce.classList.add('s4-3d-ceka');      // still P0 schovaný, dokud klip kuchyně neskončí (engine .skryte)
      S.ctx.video(S.k1).hraj(0);
    }
    textPrichod(qa('.stitek, h1 .s4-radek'), 0, { stagger: 70 });
    textPrichod(q('.s4-tym'), 220);
    prolni(q('.s4-svet'), 200);
    A(q('.s4-tym'), [{ opacity: 1, translate: '0 0', easing: S.K.odchod, offset: 0 }, { opacity: 0, translate: '0 -8px' }], { delay: o.tymVen, duration: 280, fill: 'none' });
    prolni(q('.s4-pata'), o.tymVen + 200);
    textPrichod(q('.s4-krok[data-krok="1"]'), o.krok1);
    blesk(q('.s4-blesk[data-blesk="1"]'), o.blesk1);
    textPrichod(q('.s4-krok[data-krok="2"]'), o.krok2);
    fotka(1, o.foto1);
  }

  // ── k2: pokoj (přikrýt, do boxu, vozík odjede; sestra nic nekreslí) ──
  function vstup2() {
    S.sekce.classList.remove('s4-3d-ceka');
    S.ctx.video('s4-pokoj').hraj(0);
    if (S.sekce.classList.contains('s4-zvyrazneni')) A(q('.s4-zvyraz'), [{ opacity: 0.6, easing: S.K.presun, offset: 0 }], { delay: OSA.zvyrazneni, duration: 600 });
  }

  // ── k3: jídelna (odkrytí pod kamerou, záblesk, lísteček, kbelík na váze → gramy po složkách, vedle „½“) ──
  function vstup3() {
    var o = OSA, K = S.K;
    S.ctx.dekoduj('.s4-foto[data-foto="2"] .s4-foto-obr');
    S.ctx.video('s4-jidelna').hraj(0);
    blesk(q('.s4-blesk[data-blesk="3"]'), o.blesk3);
    var li = q('.s4-listecek');
    kresba(li, o.listecek, 520);
    prubeh(li, [[o.listecek, 1], [o.listecek + 2600, 1, K.presun], [o.listecek + 3000, 0]]);
    textPrichod(q('.s4-krok[data-krok="3"]'), o.krok3);
    fotka(2, o.foto2);
    textPrichod(q('.s4-krok[data-krok="4"]'), o.krok4);
    A(q('.s4-vaha'), [{ opacity: 0, scale: '.92', easing: K.prichod, offset: 0 }, { opacity: 1, scale: '1' }], { delay: o.vaha, duration: 420 });
    // spojení fotky a váhy: dvě linky se sejdou u gramů, pak gramy (zelená = náš výsledek)
    qa('.s4-spoj').forEach(function (p, i) {
      kresba(p, o.spoj + i * 120, 620);
      prubeh(p, [[o.spoj + i * 120, 1], [o.gramy + 500, 1, K.presun], [o.gramy + 900, 0]]);
    });
    prolni(q('.s4-zavoj'), o.zavoj, 700);
    textPrichod(qa('.s4-gram'), o.gramy, { stagger: 140 });
    // nakonec vedle sebe: nakreslený talíř „½“ (oranžová = dnešní problém)
    var pk = q('.s4-pulka');
    prolni(pk, o.pulka, 300);
    kresba(q('.s4-pulka-kruh'), o.pulka, 700);
    kresba(q('.s4-pulka-cara'), o.pulka + 600, 300);
    A(q('.s4-pulka-vypln'), [{ opacity: 0, offset: 0 }], { delay: o.pulka + 800, duration: 400 });
    textPrichod(q('.s4-pulka-text'), o.pulka + 900, { duration: 420 });
  }

  (window.SNIMKY = window.SNIMKY || {}).s4 = {
    kroky: 3,
    media: ['s4-kuchyne', 's4-pokoj', 's4-jidelna'],
    osa: OSA, geometrie: G,
    pripravit: pripravit,
    vstup: function (krok, ctx) {
      S.ctx = ctx; krivky(ctx);
      if (!S.sekce || !S.z1) pripravit(ctx);
      if (krok === 1) vstup1();
      if (krok === 2) vstup2();
      if (krok === 3) vstup3();
    },
    konec: function (krok, ctx) { if (!S.sekce || !S.z1) pripravit(ctx); },
    reset: function () {
      if (!S.sekce) return;
      S.sekce.classList.remove('s4-3d-ceka');
      // klip, který už hrál, znovu načíst (po přetočení na 0 by Chrome ≈ 1 rámec nekreslil nic → probliknutí)
      qa('video.klip[data-klip]').forEach(function (v) {
        try { if (v.played && v.played.length && (v.currentSrc || v.src)) v.load(); } catch (e) { /* nic */ }
      });
    },
    odchod: function () { /* videa a časovače zastaví engine */ }
  };
})();
