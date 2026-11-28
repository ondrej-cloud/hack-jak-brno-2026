/* s4 · „Dvě fotky. Žádné psaní.“ · tým TS4
   Smlouva fragmentu (spec skládání kap. 5.3, šablona zdroj/sablona/sN.js): window.SNIMKY.s4.
   Konečné stavy kroků jsou v css/s4.css (.s4.k1, .s4.k2). Tady je jen pohyb přes ctx.animuj (WAAPI, fill: backwards),
   takže dokončení animací = konečný stav; v okamžitém režimu (←, #4.2, tisk) se animace vůbec nevytvoří.
   Obraz: V3 (výchozí) = klipy 3D-B s4-b-zmizelo a s4-c-rozklad (<video class="klip"> ve fragmentu) mezi statickými obrázky;
          V2 (s4rezim:'obrazky' nebo video:'staticke') = jen statické obrázky s prolínáním. Vrstvy se prolínají přes
          mix-blend-mode: plus-lighter, takže podnos ani poloprůhledný stín při prolnutí nezprůsvitní a neztmavne.
   Kotvy: data/kotvy-s4.js (3D-B), tři statické sady (vydej, po_jidle, rozklad). Bez nich zástupné polohy + zápis do logu. */
(function () {
  'use strict';

  // ── statické rendery: 4K od 3D-A (img/model-*), záloha = obrázky klipů od 3D-B (video/*-plakat|konec.webp).
  //    Když první soubor chybí, vezme se další (chyba načtení se zapíše do logu). V náhledu TS4 je přepíše window.S4_MEDIA. ──
  //    Pořadí: 4K stilly 3D-A (img/model-s4-*, render.py --still ze stejných kamer a stavů jako klipy, 02:36) dopředu,
  //    zálohou jsou obrázky klipů 3D-B (1080p plakáty, -konec.webp).
  var MEDIA = {
    p0: ['img/model-s4-vydej.webp', 'video/s4-b-zmizelo-plakat.webp'],            // P0 @ CAM_S4_START (= 1. snímek klipu b)
    p1: ['img/model-s4-po.webp', 'video/s4-b-zmizelo-konec.webp'],                // P1 @ CAM_S4_START bez duchů (= konec klipu b, fotka „po jídle“)
    duchove: ['img/model-s4-po-duchove.webp', 'video/s4-c-rozklad-plakat.webp'],  // P1 @ CAM_S4_START s duchy (= 1. snímek klipu c)
    p2: ['img/model-s4-rozklad.webp', 'video/s4-c-rozklad-konec.webp']            // P2 @ CAM_S4_KONEC s duchy (= konec klipu c)
  };


  // ── časová osa kroku 2 v ms od stisku ▸ („Kuchyně vyfotí…“), řeč 2,17 slova/s (spec s4 kap. 1).
  //    Ladí se po zkoušce s řečí; render se kvůli tomu nemění. ──
  var OSA = {
    tymVen: 0,         // řádek o týmu odejde
    kod: 0,            // linka obtáhne kód na nálepce štítku (600 ms)
    krok1: 300,        // „1 Kód podnosu“ (až řádek o týmu zmizí)
    foto1: 800,        // „vyfotí“ (~0,5 s): až je kód obtažený, výřez se odlepí a letí do náhledu u kroku 2
    krok2: 1430,
    kodVen: 760,       // linka kódu zmizí, když se fotka odlepuje (jinak by ji karta fotky zakryla)
    jidlo: 2000,       // P0 → P1, „sestra nebo sanitář“ (V2 prolnutí 1600 ms; V3 klip b 2400 ms)
    jidloDelka: 1600,
    foto2: 4200,       // „odnášení“: druhý výřez do náhledu u kroku 3
    krok3: 4820,
    zvyrazneni: 4650,  // „Nic nepíšou.“: „Žádné psaní.“ se rozsvítí (s4zvyrazneni:'ano')
    duchove: 5900,     // „kolik zmizelo“: duchové snědeného jako samostatný takt 5,90–6,80 s, až dosedne 2. fotka (REZIE s4.3)
    duchoveDelka: 900,
    rozklad: 7200,     // P1 → P2, „z masa, z přílohy i z polévky“ (V2 prolnutí 800 ms; V3 klip c 2400 ms)
    rozkladDelka: 800,
    klipDelka: 2400,   // V3: klipy b a c mají 72 snímků při 30 fps
    klipDelkaLozko: 3500, // 3D svět (s4svet:'3d'): klip s4-3d-lozko místo klipu b, 84 snímků při 24 fps (cvak telefonu f53 = foto2)
    klipDoznani: 250,  // V3: 4K still se začne prolínat přes video 250 ms před koncem (klidný konec klipu f65–72)
    predavka: 200,     // V3: still 0 → 1 za 200 ms NAD plně viditelným videem (REZIE G2.1)
    jmenaPo: 150,      // jména složek po dosednutí rozkladu
    rozestup: 120,
    krok4: 10600       // „a z receptury kuchyně dopočítá energii a bílkoviny“ (+ hodnoty v návrhu)
  };

  // ── geometrie (px plátna 1920×1080) ──
  var G = {
    // náhledy fotek 4 : 3 180 × 135 (REZIE s4.5); kroky mají rozestup 122 px, takže náhledy stojí
    // o 11,5 px od středu bloku kroku 2 a 3 (účaří 602/656 a 724/778) a mezi sebou mají mezeru 10 px.
    // x 626–806 (s4nahledy:'odsazene', výchozí po kontrole 04:47): od konce popisu „kuchyně, jedno cvaknutí“ (x 591,8)
    // je to ≥ 1 žlab mřížky (32 px, bible kap. 2), pravá hrana na hraně bloku kroků (808); 'rezie' = x 610–790 (18 px)
    // y na celých px (vlna 3, dřív 532,5 / 677,5): rámeček 2 px pak na plátně 1 : 1 (projektor 1080p) leží přesně na pixelech
    // a není rozmazaný do 3 px; poloha se mění o 0,5 px
    slotX: 626, slotXRezie: 610, slotW: 180, slotY: [532, 677],
    zachytPad: 28, zachytPomer: 4 / 3, zachytMez: [840, 120, 1900, 1010],   // fotka z telefonu 4 : 3, nikdy přes text vlevo
    // jména na výšce kotev (vodorovné linky); KONEC v2 má maso nahoře v y ≈ 175, pásmo jmen proto od y 150
    jmenoX: 1552, vodicX: 1532, jmenoMin: 96, jmenoMinHodnoty: 118, jmenoHore: 150, jmenoDole: 860,
    // návrh (hodnoty): hlavička „V porci podle receptury“ 36 px na 2 řádky, horní hrana písma na lince 112 → jména pod ní
    hlavickaY: 100, hlavickaH: 86.4, hlavickaMez: 16,
    kodOdsazeni: 10
  };

  // zástupné kotvy (CSS 3D maketa TS4) — jen když data/kotvy-s4.js chybí nebo je neúplný
  var ZASTUPNE = {
    kod: [[1231, 721], [1362, 683], [1409, 744], [1273, 785]], podnos: [871, 333, 1798, 875],
    rozklad: { maso: [896, 249], brambory: [990, 400], kapusta: [1097, 425], polevka: [1399, 417] },
    obalkaRozklad: [625, 246, 1516, 892]
  };
  var SLOZKY = ['maso', 'brambory', 'kapusta', 'polevka'];

  var S = { sekce: null, kotvy: null, zachyt: null, zastupne: false, ctx: null, K: null, video: false, delky: {} };

  // ── pomocné ──
  function q(sel) { return S.sekce.querySelector(sel); }
  function qa(sel) { return Array.prototype.slice.call(S.sekce.querySelectorAll(sel)); }
  function krivky(ctx) {
    var K = (ctx && ctx.K) || {};
    S.K = { prichod: K.prichod || 'cubic-bezier(.16, 1, .3, 1)', odchod: K.odchod || 'cubic-bezier(.7, 0, .84, 0)',
            presun: K.presun || 'cubic-bezier(.65, 0, .35, 1)', kresba: K.kresba || 'cubic-bezier(.45, 0, .2, 1)' };
    return S.K;
  }
  // animace do CSS stavu přes engine (okamžitý režim a sledování konce kroku řeší engine)
  function A(cil, kf, o) {
    if (!cil || (cil.length === 0)) return [];
    o = o || {};
    return S.ctx.animuj(cil, kf, { duration: o.duration == null ? 520 : o.duration, delay: o.delay || 0, easing: o.easing || 'linear', stagger: o.stagger || 0, fill: o.fill || 'backwards' });
  }
  function textPrichod(cil, delay, o) {
    o = o || {};
    // jen výchozí snímek: konec je stav v CSS (i když je průhlednost < 1, např. ztlumený řádek nadpisu)
    return A(cil, [{ opacity: 0, translate: '0 18px', easing: S.K.prichod, offset: 0 }], { delay: delay, duration: o.duration || 520, stagger: o.stagger || 0 });
  }
  // průběh průhlednosti: body [ms od startu kroku, hodnota, křivka segmentu]; poslední hodnota = stav v CSS
  function prubeh(el, body) {
    var t0 = body[0][0], t1 = body[body.length - 1][0], d = Math.max(1, t1 - t0);
    var kf = body.map(function (b) { var k = { opacity: b[1], offset: (b[0] - t0) / d }; if (b[2]) k.easing = b[2]; return k; });
    return A(el, kf, { delay: t0, duration: d });
  }
  // V3: čekající still drží krytí 0,001 (Chrome ho má vykreslený a dekódovaný předem), v [tIn, tK] se prolne do 1,
  // drží do tVen a pak se vrátí ke konečnému stavu z CSS (0); bez tVen končí na 1 (= konečný stav P2)
  function vrstva(el, tIn, tK, tVen) {
    var D = tVen != null ? tVen + 1 : tK;
    var kf = [{ opacity: 0.001, offset: 0 }, { opacity: 0.001, offset: tIn / D, easing: S.K.presun }, { opacity: 1, offset: tK / D }];
    if (tVen != null) kf.push({ opacity: 1, offset: tVen / D }, { opacity: 0, offset: 1 });
    return A(el, kf, { delay: 0, duration: D });
  }
  // V3: neprůhledné pozadí v barvě plátna pod přicházejícím stillem v čase [0, tDo]: prolnutí přes vrstvu pod ním je pak
  // čistě lineární (stín se nezdvojí). Samostatná animace, aby průhlednost běžela dál na kompozitoru.
  function podklad(el, tDo, barva) {
    return A(el, [{ backgroundColor: barva, offset: 0 }, { backgroundColor: barva, offset: 1 }], { delay: 0, duration: tDo });
  }
  function barvaPozadi() {
    var c = '';
    try { c = getComputedStyle(S.sekce).getPropertyValue('--pozadi').trim(); } catch (_) { /* nic */ }
    return c || 'var(--pozadi)';
  }
  function nast(klic, vychozi) {
    var n = (S.ctx && S.ctx.nastaveni) || window.NASTAVENI || {};
    return n[klic] == null ? vychozi : n[klic];
  }
  function log(t) { if (S.ctx && typeof S.ctx.log === 'function') S.ctx.log(t); }

  // ── kotvy: formát 3D-B (sady.vydej/po_jidle/rozklad: body, obalky, kod_rohy) nebo zkratky start/konec ──
  function bod(v) { return Array.isArray(v) && v.length >= 2 && isFinite(v[0]) && isFinite(v[1]) ? [+v[0], +v[1]] : null; }
  function rohy(v) {
    if (Array.isArray(v) && v.length === 4 && v.every(function (b) { return bod(b); })) return v.map(bod);
    var b = bod(v); if (b) return [[b[0] - 28, b[1] - 20], [b[0] + 28, b[1] - 20], [b[0] + 28, b[1] + 20], [b[0] - 28, b[1] + 20]];
    return null;
  }
  function obdelnik(v) { return Array.isArray(v) && v.length === 4 && v.every(function (x) { return isFinite(x); }) ? v.map(Number) : null; }
  function nactiKotvy() {
    var K0 = (S.ctx && S.ctx.data && S.ctx.data.KOTVY_S4 && Object.keys(S.ctx.data.KOTVY_S4).length ? S.ctx.data.KOTVY_S4 : null) || window.KOTVY_S4 || null;
    var sady = (K0 && K0.sady) || {};
    var vy = sady.vydej || {}, ro = sady.rozklad || {};
    var st = (K0 && K0.start) || {}, ko = (K0 && K0.konec) || {};
    var out = {
      kod: rohy(vy.kod_rohy) || rohy(st.kod_rohy) || rohy(vy.body && vy.body.kod),
      podnos: obdelnik(vy.obalky && (vy.obalky.podnos || vy.obalky.vse)) || obdelnik(st.podnos_obalka),
      rozklad: {}, verze: K0 && K0.verze || null,
      obalkaRozklad: obdelnik(ro.obalky && (ro.obalky.vse || ro.obalky.podnos))
    };
    SLOZKY.forEach(function (s) { out.rozklad[s] = bod(ro.body && ro.body[s]) || bod(ko[s]); });
    var chybi = [];
    if (!out.kod) { out.kod = ZASTUPNE.kod; chybi.push('kod'); }
    if (!out.podnos) { out.podnos = ZASTUPNE.podnos; chybi.push('podnos'); }
    if (!out.obalkaRozklad) out.obalkaRozklad = ZASTUPNE.obalkaRozklad;
    SLOZKY.forEach(function (s) { if (!out.rozklad[s]) { out.rozklad[s] = ZASTUPNE.rozklad[s]; chybi.push(s); } });
    S.zastupne = chybi.length > 0;
    if (chybi.length) log('kotvy chybí (' + chybi.join(', ') + '), zástupné polohy');
    return out;
  }

  // ── výřez „fotky“: obálka podnosu + okraj v poměru fotky z telefonu (4 : 3), posunutý dovnitř mezí ──
  function zachyt(ob) {
    var x0 = ob[0] - G.zachytPad, y0 = ob[1] - G.zachytPad, x1 = ob[2] + G.zachytPad, y1 = ob[3] + G.zachytPad;
    var w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (w / h < G.zachytPomer) w = h * G.zachytPomer; else h = w / G.zachytPomer;
    var m = G.zachytMez;
    if (w > m[2] - m[0]) { w = m[2] - m[0]; h = w / G.zachytPomer; }
    if (h > m[3] - m[1]) { h = m[3] - m[1]; w = h * G.zachytPomer; }
    var x = Math.min(Math.max(cx - w / 2, m[0]), m[2] - w), y = Math.min(Math.max(cy - h / 2, m[1]), m[3] - h);
    return { x: x, y: y, w: w, h: h, s: G.slotW / w };
  }

  // ── svislé polohy jmen: pořadí pevné, rozestup ≥ min, v pásmu (spojité, nic neskáče) ──
  function rozmisti(a, MIN, HORE, DOLE) {
    var y = a.map(function (v) { return Math.min(DOLE, Math.max(HORE, v)); });
    for (var i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] + MIN);
    if (y[y.length - 1] > DOLE) { y[y.length - 1] = DOLE; for (var j = y.length - 2; j >= 0; j--) y[j] = Math.min(y[j], y[j + 1] - MIN); }
    return y;
  }
  function f1(x) { return (Math.round(x * 10) / 10).toString(); }
  function stredPx(v) { return Math.round(v - 0.5) + 0.5; }   // nejbližší střed pixelu (ostrý lichý tah na plátně 1 : 1)
  // zaoblený obrys kolem 4 rohů kódu, odsazený ven o d px
  function obrysKodu(r, d) {
    var cx = 0, cy = 0; r.forEach(function (b) { cx += b[0] / 4; cy += b[1] / 4; });
    var p = r.map(function (b) { var dx = b[0] - cx, dy = b[1] - cy, l = Math.hypot(dx, dy) || 1; return [b[0] + dx / l * d * 1.41, b[1] + dy / l * d * 1.41]; });
    // zaoblené rohy (r = 9 px): na každé hraně se roh zkrátí a spojí kvadratickou křivkou přes vrchol
    var R = 9, n = p.length, bodNa = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    var d0 = '';
    for (var i = 0; i < n; i++) {
      var a = p[(i + n - 1) % n], v = p[i], c = p[(i + 1) % n];
      var la = Math.hypot(v[0] - a[0], v[1] - a[1]) || 1, lc = Math.hypot(c[0] - v[0], c[1] - v[1]) || 1;
      var p1 = bodNa(v, a, Math.min(0.45, R / la)), p2 = bodNa(v, c, Math.min(0.45, R / lc));
      d0 += (i === 0 ? 'M' : ' L') + f1(p1[0]) + ' ' + f1(p1[1]) + ' Q' + f1(v[0]) + ' ' + f1(v[1]) + ' ' + f1(p2[0]) + ' ' + f1(p2[1]);
    }
    return d0 + ' Z';
  }

  // režim zkouška: výřez fotky, obrys podnosu, rohy kódu a kotvy rozkladu (SVG nad scénou)
  function ladeni(k, z) {
    var g = q('.s4-ladeni'); if (!g) return;
    var NS = 'http://www.w3.org/2000/svg', h = '';
    function obd(x, y, w, hh, t) { return '<rect class="s4-ladeni-cara ' + t + '" x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(hh) + '"/>'; }
    function kr(b, t) { return '<path class="s4-ladeni-krizek ' + t + '" d="M' + f1(b[0] - 9) + ' ' + f1(b[1]) + ' H' + f1(b[0] + 9) + ' M' + f1(b[0]) + ' ' + f1(b[1] - 9) + ' V' + f1(b[1] + 9) + '"/>'; }
    h += obd(z.x, z.y, z.w, z.h, 's4-ladeni-start');
    h += obd(k.podnos[0], k.podnos[1], k.podnos[2] - k.podnos[0], k.podnos[3] - k.podnos[1], 's4-ladeni-start');
    k.kod.forEach(function (b) { h += kr(b, 's4-ladeni-start'); });
    var oK = k.obalkaRozklad; h += obd(oK[0], oK[1], oK[2] - oK[0], oK[3] - oK[1], 's4-ladeni-konec');
    SLOZKY.forEach(function (s) { h += kr(k.rozklad[s], 's4-ladeni-konec'); });
    h += '<text class="s4-ladeni-text" x="880" y="1044">kotvy: ' + (S.zastupne ? 'ZÁSTUPNÉ' : (k.verze || '?')) + '</text>';
    g.innerHTML = h;
    void NS;
  }

  // obrázek se zálohou: seznam kandidátů, při chybě načtení další (jen jednou nastaví posluchač)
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

  function pripravit(ctx) {
    S.ctx = ctx; krivky(ctx);
    S.sekce = (ctx && ctx.sekce) || document.querySelector('section.s4');
    if (!S.sekce) return;
    var media = window.S4_MEDIA || MEDIA;

    qa('.s4-model').forEach(function (img) { nastavObrazek(img, media[img.getAttribute('data-model')]); });
    nastavObrazek(q('.s4-foto[data-foto="1"] .s4-foto-obr'), media.p0);
    nastavObrazek(q('.s4-foto[data-foto="2"] .s4-foto-obr'), media.p1 || media.duchove);

    // kotvy, výřez fotky a cílové sloty
    var k = S.kotvy = nactiKotvy();
    var z = S.zachyt = zachyt(k.podnos);
    var st = S.sekce.style;
    S.slotX = nast('s4nahledy', 'odsazene') === 'rezie' ? G.slotXRezie : G.slotX;
    st.setProperty('--s4-vx', z.x.toFixed(2) + 'px'); st.setProperty('--s4-vy', z.y.toFixed(2) + 'px');
    st.setProperty('--s4-vw', z.w.toFixed(2) + 'px'); st.setProperty('--s4-vh', z.h.toFixed(2) + 'px');
    st.setProperty('--s4-s', z.s.toFixed(6));
    [0, 1].forEach(function (i) {
      st.setProperty('--s4-c' + (i + 1) + 'x', (S.slotX - z.x).toFixed(2) + 'px');
      st.setProperty('--s4-c' + (i + 1) + 'y', (G.slotY[i] - z.y).toFixed(2) + 'px');
    });
    var kod = q('.s4-kod'); if (kod) kod.setAttribute('d', obrysKodu(k.kod, G.kodOdsazeni));
    // štítek světa pod levou hranou obrazu (podnos v kroku 1, rozklad v kroku 2 → společná levá hrana)
    st.setProperty('--s4-svet-x', Math.max(128, Math.round(Math.min(k.podnos[0], k.obalkaRozklad[0]))) + 'px');
    // hledáček: 4 rohy ve tvaru L kolem výřezu (rameno 64 px)
    var R = 64, x0 = z.x, y0 = z.y, x1 = z.x + z.w, y1 = z.y + z.h;
    var rohyD = ['M' + x0 + ' ' + (y0 + R) + ' V' + y0 + ' H' + (x0 + R), 'M' + (x1 - R) + ' ' + y0 + ' H' + x1 + ' V' + (y0 + R),
                 'M' + x1 + ' ' + (y1 - R) + ' V' + y1 + ' H' + (x1 - R), 'M' + (x0 + R) + ' ' + y1 + ' H' + x0 + ' V' + (y1 - R)];
    qa('.s4-roh').forEach(function (p, i) { p.setAttribute('d', rohyD[i].replace(/(\d+\.\d)\d+/g, '$1')); });
    st.setProperty('--s4-hl-o', f1(x0 + z.w / 2) + 'px ' + f1(y0 + z.h / 2) + 'px');   // střed hledáčku
    ladeni(k, z);

    // režim obrazu: video (V3, jsou-li ve fragmentu klipy a nejde o zálohu) nebo statické obrázky (V2)
    var maKlipy = !!q('video.klip[data-klip="s4-b-zmizelo"]') && !!q('video.klip[data-klip="s4-c-rozklad"]');
    S.video = maKlipy && nast('s4rezim', 'video') !== 'obrazky' && nast('video', 'vp9') !== 'staticke';
    S.sekce.classList.toggle('s4-video', S.video);
    // 3D svět FNUSA (s4svet: '3d' výchozí | 'ne' = dosavadní obraz, záloha): k1 klip s4-3d (výdej v kuchyni, končí na
    // stillu P0), k2 klip s4-3d-lozko (pokoj, P0 → P1, sestra vyfotí podnos) místo klipu b. Jen ve V3 a jen když je
    // klip ve fragmentu (<video data-kdyz="s4svet=3d|true|undefined">: při 'ne' engine nic nenačte).
    var sv = nast('s4svet', '3d'), svetOk = S.video && (sv === '3d' || sv === true);
    S.svet = svetOk && !!q('video.klip[data-klip="s4-3d"]');
    S.svetLozko = svetOk && !!q('video.klip[data-klip="s4-3d-lozko"]');
    S.sekce.classList.toggle('s4-3d', S.svet);
    S.sekce.classList.toggle('s4-3d-lozko', S.svetLozko);

    // varianty
    var cisla = nast('texty', 'tym') === 'navrh' || nast('s4cisla', 'tym') === 'navrh';
    S.sekce.classList.toggle('s4-cisla', cisla);
    var zvyraz = nast('s4zvyrazneni', 'ano') !== 'ne';
    S.sekce.classList.toggle('s4-zvyrazneni', zvyraz);
    S.sekce.classList.toggle('s4-stitek-vpravo', nast('s4stitek', 'vpravo') !== 'vlevo');

    // jména složek: svislé polohy, tečky na kotvách, vodicí linky
    var hore = cisla ? G.hlavickaY + G.hlavickaH + G.hlavickaMez + 26.4 : G.jmenoHore;
    var ys = rozmisti(SLOZKY.map(function (s) { return k.rozklad[s][1]; }), cisla ? G.jmenoMinHodnoty : G.jmenoMin, hore, G.jmenoDole);
    SLOZKY.forEach(function (s, i) {
      var a = k.rozklad[s], y = ys[i];
      st.setProperty('--s4-y-' + s, f1(y - 26.4) + 'px');     // střed řádku se jménem na výšce kotvy (hodnoty v návrhu pod ním)
      // ostré tahy na plátně 1 : 1 (vlna 3): tečka Ø 9 px a vodorovná linka 3 px se středem ve středu pixelu (k + 0,5),
      // jinak se linka rozmaže do 4 px s polovičními okraji; od kotvy 3D-B se posune nejvýš o 0,5 px (spec s4 7.2: ≤ 2 px)
      var ax = stredPx(a[0]), ay = stredPx(a[1]);
      var c = q('.s4-tecka[data-slozka="' + s + '"]');
      if (c) { c.setAttribute('cx', f1(ax)); c.setAttribute('cy', f1(ay)); }
      var p = q('.s4-vodic[data-slozka="' + s + '"]');
      var yl = y === a[1] ? ay : y;   // jméno na výšce kotvy → linka celá vodorovně; posunuté jméno (návrh) → lomená linka
      if (p) {
        var x2 = G.vodicX, xo = Math.max(ax + 12, x2 - 56);
        p.setAttribute('d', 'M' + f1(ax + 9) + ' ' + f1(ay) + ' L' + f1(xo) + ' ' + f1(ay) + ' L' + x2 + ' ' + f1(yl));
        // stejná rychlost pera pro všechny linky (podpis „měřicí linka s tečkou“): délka trvání podle délky linky
        S.delky[s] = Math.abs(xo - (ax + 9)) + Math.hypot(x2 - xo, yl - ay);
      }
    });
    st.setProperty('--s4-y-hlavicka', f1(G.hlavickaY) + 'px');   // návrh: hlavička nad prvním jménem, písmo od linky 112
    S.sekce.setAttribute('data-s4-kotvy', S.zastupne ? 'zastupne' : (k.verze || 'ok'));
    log('pripraveno: ' + (S.video ? 'klipy (V3)' : 'obrázky (V2)') + (S.svet ? ', 3D svět' + (S.svetLozko ? ' + pokoj' : '') : '') + ', kotvy ' + (S.zastupne ? 'zástupné' : (k.verze || 'ok')) + ', výřez ' + Math.round(z.w) + '×' + Math.round(z.h) + ', cisla ' + cisla + ', zvyrazneni ' + zvyraz);
  }

  // ── krok 1: vstup na snímek (podnos P0 přijde s prolnutím snímku 400 ms, engine) ──
  function vstup1() {
    S.ctx.dekoduj('.s4-scena .s4-model');   // 4K stilly kroku 2 dekódovat už během kroku 1 (mimo hlavní vlákno)
    // usazení podnosu při vstupu (REZIE s4.8): měřítko 1,04 → 1,00 za 1400 ms se středem v bodě dotyku (střed přední hrany),
    // současně s prolnutím snímku; jen still P0 (klipy v kroku 1 nehrají, ty se nezvětšují nikdy)
    var ob = S.kotvy && S.kotvy.podnos, m = 1.04;
    if (S.svet) {
      // 3D svět: kuchyně FNUSA, podnos dojede po pásu pod telefon a svět se rozplyne do stillu P0 (klip končí na stillu,
      // engine ho pak schová a pod ním zůstane still P0 = konečný stav kroku 1). Usazení stillu se nedělá.
      // s4-3d-ceka: still P0 je schovaný i před prvním snímkem klipu (jinak by podnos na stránce problikl před kuchyní);
      // ukáže se, jakmile klip skončí, dostane zálohu nebo krok skončí stiskem (engine: .skryte).
      S.sekce.classList.add('s4-3d-ceka');
      S.ctx.video('s4-3d').hraj(0);
    } else if (ob && nast('s4usazeni', 'ano') !== 'ne') {
      var bx = (ob[0] + ob[2]) / 2, by = ob[3];
      A(q('.s4-model[data-model="p0"]'), [{ transform: 'translate(' + (bx * (1 - m)).toFixed(1) + 'px, ' + (by * (1 - m)).toFixed(1) + 'px) scale(' + m + ')', easing: S.K.prichod, offset: 0 }, { transform: 'translate(0px, 0px) scale(1)' }], { delay: 0, duration: 1400 });
    }
    textPrichod(qa('.stitek, h1 .s4-radek'), 0, { stagger: 70 });
    textPrichod(q('.s4-tym'), 220);
    A(q('.s4-svet'), [{ opacity: 0, easing: S.K.prichod, offset: 0 }, { opacity: 1 }], { delay: 200, duration: 520 });
    // stilly kroku 2 na krytí 0,001 až po dosednutí vstupu (900 ms): Chrome je vykreslí v klidu kroku 1, ne v prvním
    // snímku po stisku ▸ (odezva bez GPU 79–102 → 46–59 ms) a ne během střihu s3 → s4. Okamžitý režim: hned.
    S.ctx.pozdeji(900, function () { if (S.sekce) S.sekce.classList.add('s4-pripraveno'); });
  }

  // ── jedna „fotka“: výřez podnosu se odlepí (stín, rám), zmenší a dosedne do náhledu ──
  function fotka(n, T) {
    var z = S.zachyt, karta = q('.s4-foto[data-foto="' + n + '"]');
    if (!karta || !z) return;
    var cx = S.slotX - z.x, cy = G.slotY[n - 1] - z.y;
    var dOdlep = 320, dDrz = 80, dLet = 750, D = dOdlep + dDrz + dLet;
    var mx = z.w * 0.03, my = z.h * 0.03;
    if (nast('s4hledacek', false) === true || nast('s4hledacek', false) === 'ano') {
      // varianta B: rohy hledáčku se přicvaknou 300 ms před „fotkou“ a zmizí, když se výřez odlepí
      var hl = q('.s4-hledacek');
      A(hl, [{ opacity: 0, scale: '1.035', easing: S.K.prichod, offset: 0 }, { opacity: 1, scale: '1', offset: 220 / 600 },
             { opacity: 1, scale: '1', easing: S.K.odchod, offset: 400 / 600 }, { opacity: 0, scale: '1' }], { delay: T - 300, duration: 600, fill: 'none' });
      // fill 'none': dvě animace na stejném prvku (fotka 1 a 2) se mimo svůj čas nepřebíjejí; výchozí i konečný stav je 0 v CSS
    }
    var vn = karta.querySelector('.s4-foto-y');
    var a1 = dOdlep / D, a2 = (dOdlep + dDrz) / D, px = function (v) { return v.toFixed(2) + 'px'; };
    A(karta, [{ opacity: 0, offset: 0 }, { opacity: 1 }], { delay: T, duration: 1 });
    // vodorovně: odlepení, krátké zdržení, pak let s pomalejším rozjezdem (dosedne zprava, vodorovně do řádku)
    A(karta, [
      { translate: '0px 0', offset: 0, easing: S.K.prichod }, { translate: px(mx) + ' 0', offset: a1 },
      { translate: px(mx) + ' 0', offset: a2, easing: 'cubic-bezier(.62, 0, .3, 1)' }, { translate: px(cx) + ' 0', offset: 1 }
    ], { delay: T, duration: D });
    // svisle a měřítko: klesne dřív než vodorovný posun, takže let opíše měkký oblouk
    A(vn, [
      { translate: '0 0px', scale: '1', offset: 0, easing: S.K.prichod }, { translate: '0 ' + px(my), scale: '0.94', offset: a1 },
      { translate: '0 ' + px(my), scale: '0.94', offset: a2, easing: 'cubic-bezier(.4, 0, .18, 1)' }, { translate: '0 ' + px(cy), scale: z.s.toFixed(6), offset: 1 }
    ], { delay: T, duration: D });
    prubeh(vn.querySelector('.s4-foto-ram'), [[T, 0], [T + 140, 1], [T + dOdlep + dDrz, 1, S.K.presun], [T + dOdlep + dDrz + 380, 0]]);
    prubeh(vn.querySelector('.s4-foto-stin'), [[T, 0, S.K.prichod], [T + 300, 1], [T + D - 200, 1, S.K.presun], [T + D + 260, 0]]);
    prubeh(vn.querySelector('.s4-foto-ram-maly'), [[T + dOdlep + dDrz + 200, 0, S.K.presun], [T + D, 1]]);
  }

  // ── krok 2 ▸ ──
  function vstup2() {
    var o = OSA, K = S.K;
    S.sekce.classList.remove('s4-3d-ceka');
    var cisla = S.sekce.classList.contains('s4-cisla');

    // řádek o týmu odejde, linka kolem kódu, „1 Kód podnosu“
    A(q('.s4-tym'), [{ opacity: 1, translate: '0 0', easing: K.odchod, offset: 0 }, { opacity: 0, translate: '0 -8px' }], { delay: o.tymVen, duration: 280 });
    var kod = q('.s4-kod');
    A(kod, [{ strokeDashoffset: 1, easing: K.kresba, offset: 0 }, { strokeDashoffset: 0 }], { delay: o.kod, duration: 600 });
    prubeh(kod, [[o.kod, 1], [o.kodVen, 1, K.presun], [o.kodVen + 300, 0]]);
    textPrichod(q('.s4-krok[data-krok="1"]'), o.krok1);

    // fotka 1 (výdej) → „2 Fotka při výdeji“
    fotka(1, o.foto1);
    textPrichod(q('.s4-krok[data-krok="2"]'), o.krok2);

    // obraz: P0 → (jídlo zmizí) → P1 → (duchové) → P1+duchové → (rozklad) → P2
    // V3: pohyb hraje klip; statická vrstva pod ním je schovaná přes CSS :has(.klip.vide). Na klidném konci klipu
    // (f65–72) se 4K still prolne NAD plně viditelným videem (normální míchání, still s neprůhledným pozadím plátna),
    // video zůstane na 1 a engine ho skryje až po doběhnutí (REZIE G2.1). Duchové jako samostatný takt nad P1.
    // V2: statické vrstvy se prolínají přes plus-lighter (součet průhledností = 1).
    var p0 = q('.s4-model[data-model="p0"]'), p1 = q('.s4-model[data-model="p1"]'), du = q('.s4-model[data-model="duchove"]'), p2 = q('.s4-model[data-model="p2"]');
    var j0 = o.jidlo, d0 = o.duchove, d1 = o.duchove + o.duchoveDelka, r0 = o.rozklad;
    var jP, jK, rP, rK;   // začátek a konec prolnutí do P1 a do P2
    S.ctx.dekoduj('.s4-scena .s4-model');   // stilly, které se budou prolínat, dekódovat hned na začátku kroku
    var klipB = S.svetLozko ? 's4-3d-lozko' : 's4-b-zmizelo', delkaB = S.svetLozko ? o.klipDelkaLozko : o.klipDelka;
    if (S.video) {
      jP = j0 + delkaB - o.klipDoznani; jK = jP + o.predavka;
      rP = r0 + o.klipDelka - o.klipDoznani; rK = rP + o.predavka;
      var BG = barvaPozadi();
      // neprůhledné pozadí přicházejícího stillu, dokud pod ním leží viditelná vrstva (dokud je vidět video, drží ho CSS)
      podklad(p1, jK + 30, BG); podklad(du, d1 + 40, BG); podklad(p2, rK + 30, BG);
      var drz = A(p0, [{ opacity: 1, offset: 0 }, { opacity: 1 }], { delay: 0, duration: jK + 20 });   // pod klipem b schovaný, pod P1 pak 0
      // klipy startují na stejné časové ose jako animace: animace začnou až prvním vykresleným snímkem po stisku
      // (bez GPU i 80–90 ms po vstup2), časovač klipu by jinak běžel napřed a klip by doběhl dřív, než still dosedne
      var vB = S.ctx.video(klipB), vC = S.ctx.video('s4-c-rozklad');
      var spust = function () { vB.hraj(j0); vC.hraj(r0); };
      if (drz[0] && drz[0].ready) drz[0].ready.then(spust, function () { /* krok zrušen (odchod ze snímku) */ });
      else spust();
      vrstva(p1, jP, jK, d1 + 20);       // nad klipem b; pod duchy pak 0
      vrstva(du, d0, d1, rK + 20);       // nad P1 (takt duchů); pod klipem c schovaný, pod P2 pak 0
      vrstva(p2, rP, rK, null);          // nad klipem c, konečný stav
    } else {
      jP = j0; jK = j0 + o.jidloDelka; rP = r0; rK = r0 + o.rozkladDelka;
      prubeh(p0, [[jP, 1, K.presun], [jK, 0]]);
      prubeh(p1, [[0, 0.001], [jP, 0.001, K.presun], [jK, 1], [d0, 1, K.presun], [d1, 0]]);
    }

    // fotka 2 (po jídle) → „3 Fotka po jídle“; na „Nic nepíšou.“ se rozsvítí „Žádné psaní.“
    // 3D pokoj: P1 je v klipu vidět od 3,5 s a sestra cvakne v 4,17 s (f53) → druhá fotka v čase osy, ne až po klipu
    var f2 = S.svetLozko ? o.foto2 : Math.max(o.foto2, jK + 50);
    fotka(2, f2);
    textPrichod(q('.s4-krok[data-krok="3"]'), f2 + (o.krok3 - o.foto2));
    if (S.sekce.classList.contains('s4-zvyrazneni')) A(q('.s4-zvyraz'), [{ opacity: 0.6, easing: K.presun, offset: 0 }], { delay: Math.max(o.zvyrazneni, f2 + 200), duration: 600 });

    // V2: duchové snědeného, pak rozklad po složkách
    if (!S.video) {
      prubeh(du, [[0, 0.001], [d0, 0.001, K.presun], [d1, 1], [rP, 1, K.presun], [rK, 0]]);
      prubeh(p2, [[0, 0.001], [rP, 0.001, K.presun], [rK, 1]]);
      // V2: prolnutí dvou pohledů kamery jako „zoom“: odcházející START se částečně zmenší a posune k obálce rozkladu,
      // přicházející KONEC začne částečně zvětšený na místě START a dosedne (připomíná oddálení kamery v klipu c)
      var oS = S.kotvy.podnos, oK = S.kotvy.obalkaRozklad;
      var cS = [(oS[0] + oS[2]) / 2, (oS[1] + oS[3]) / 2], cK = [(oK[0] + oK[2]) / 2, (oK[1] + oK[3]) / 2];
      var kk = Math.max(0.5, Math.min(1.5, (oK[2] - oK[0]) / Math.max(1, oS[2] - oS[0]))), f = 0.32;
      var cast = function (cA, cB, sc, f) {   // podobnost: střed cA jde o f k cB, měřítko o f k sc (transform-origin 0 0)
        var sf = 1 + f * (sc - 1), tx = cA[0] * (1 - sf) + f * (cB[0] - cA[0]), ty = cA[1] * (1 - sf) + f * (cB[1] - cA[1]);
        return 'translate(' + tx.toFixed(1) + 'px, ' + ty.toFixed(1) + 'px) scale(' + sf.toFixed(4) + ')';
      };
      A(du, [{ transform: 'translate(0px, 0px) scale(1)', easing: K.presun, offset: 0 }, { transform: cast(cS, cK, kk, f) }], { delay: r0, duration: o.rozkladDelka });
      A(p2, [{ transform: cast(cK, cS, 1 / kk, f), easing: K.presun, offset: 0 }, { transform: 'translate(0px, 0px) scale(1)' }], { delay: r0, duration: o.rozkladDelka + 300 });
    }
    var r1 = S.video ? r0 + o.klipDelka : rK;

    // jména složek na kotvách: tečka, linka, jméno (rozestup 120 ms)
    var tj = S.video ? rP : r1 + o.jmenaPo;   // V3: jména už na klidném konci klipu c (kotvy = konečný stav)
    SLOZKY.forEach(function (s, i) {
      var t = tj + i * o.rozestup;
      A(q('.s4-tecka[data-slozka="' + s + '"]'), [{ opacity: 0, scale: '.4', easing: K.prichod, offset: 0 }, { opacity: 1, scale: '1' }], { delay: t, duration: 260 });
      var p = q('.s4-vodic[data-slozka="' + s + '"]');
      var dLinka = Math.round(Math.max(260, Math.min(600, (S.delky[s] || 144) / 0.24)));   // pero 0,24 px/ms (144 px = 600 ms)
      A(p, [{ strokeDashoffset: 1, easing: K.kresba, offset: 0 }, { strokeDashoffset: 0 }], { delay: t + 80, duration: dLinka });
      A(p, [{ opacity: 0, offset: 0 }, { opacity: 1 }], { delay: t + 80, duration: 1 });
      A(q('.s4-slozka[data-slozka="' + s + '"] .s4-nazev'), [{ opacity: 0, translate: '-12px 0', easing: K.prichod, offset: 0 }, { opacity: 1, translate: '0 0' }], { delay: t + 300, duration: 520 });
      A(q('.s4-slozka[data-slozka="' + s + '"]'), [{ opacity: 0, offset: 0 }, { opacity: 1 }], { delay: t + 300, duration: 1 });
    });

    // „4 Energie a bílkoviny“ na „z receptury kuchyně“ (+ hodnoty v návrhu), pak pata
    var t4 = Math.max(o.krok4, tj + 3 * o.rozestup + 820);
    textPrichod(q('.s4-krok[data-krok="4"]'), t4);
    if (cisla) {
      textPrichod(q('.s4-hlavicka'), t4 + 80);
      textPrichod(qa('.s4-hodnoty'), t4 + 150, { stagger: 70 });
      A(q('.s4-zdroj'), [{ opacity: 0, easing: K.prichod, offset: 0 }, { opacity: 1 }], { delay: t4 + 100, duration: 520 });
    } else {
      A(q('.s4-pata'), [{ opacity: 0, easing: K.prichod, offset: 0 }, { opacity: 1 }], { delay: t4 + 100, duration: 520 });
    }
    log('krok 2: konec osy ≈ ' + (t4 + (cisla ? 290 : 0) + 620) + ' ms');
  }

  (window.SNIMKY = window.SNIMKY || {}).s4 = {
    kroky: 2,
    media: ['s4-3d', 's4-3d-lozko', 's4-b-zmizelo', 's4-c-rozklad'],   // V3 (engine je načte, jen když jsou ve fragmentu)
    osa: OSA, geometrie: G,           // pro ladění a testy
    pripravit: pripravit,
    vstup: function (krok, ctx) {
      S.ctx = ctx; krivky(ctx);
      if (!S.sekce || !S.zachyt) pripravit(ctx);
      if (krok === 1) vstup1();
      if (krok === 2) vstup2();
    },
    konec: function (krok, ctx) {
      // konečný stav je celý v CSS (.k1/.k2); pojistka jen pro případ, že pripravit neproběhl
      if (!S.sekce || !S.zachyt) pripravit(ctx);
    },
    reset: function () {
      if (!S.sekce) return;
      S.sekce.classList.remove('s4-pripraveno');   // jediná třída kroku 1 (předvykreslení stillů)
      S.sekce.classList.remove('s4-3d-ceka');
      // oprava P1 (QA 08:28, kontrola/zaverecna/opravy-4.md): klip, který už hrál, znovu načíst. Po pouhém přetočení na 0
      // Chrome po play() snímek 0 zahodí a ≈ 1 rámec nekreslí nic, zatímco :has(.klip.vide) už schoval still pod ním,
      // takže při opakování kroku 2 (← a →, zkouška → Home) problikl celý podnos. Po load() klip startuje jako poprvé.
      qa('video.klip[data-klip]').forEach(function (v) {
        try { if (v.played && v.played.length && (v.currentSrc || v.src)) v.load(); } catch (e) { /* nic */ }
      });
    },
    odchod: function () { /* videa a časovače zastaví engine */ }
  };
})();
