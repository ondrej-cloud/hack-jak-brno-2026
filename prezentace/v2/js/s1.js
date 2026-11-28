/* s1 · „Snědl půlku. Od oka.“ · tým TS1
   Kroky: 0 = klid po načtení (obraz, štítek, nadpis; nic se nehýbe). Volitelně úvodní jízda kamery (uvod, s1uvod:'opona'),
          1 = ▸ „Do karty napíše:“ → fixou se přímo na talíř napíše ½ (skutečnou rychlostí ruky), vedle ní „talíře zapíše sestra“,
          2 = ▸ „Jenže pacient nechal maso“ → maso se rozsvítí v akcentu, stejná ruka ho zakroužkuje, 28 % se vynoří z účaří
              až po „tři čtvrtiny bílkovin“ (NASTAVENI.s1cislo_ms, výchozí 4800 ms, REZIE2 R2-s1.1).
   Konečné stavy jsou v css/s1.css (.s1.k1, .s1.k2). Tady je jen pohyb přes WAAPI (ctx.animuj) a stavba kresby.
   Bez časovačů a smyček překreslení: jen ctx.animuj, ctx.pozdeji a ctx.video (smlouva fragmentu, spec skládání kap. 5.3). */
(function () {
  'use strict';

  // ---------------------------------------------------------------- data
  // GEOMETRIE MODELU (vygeneroval kontrola/ts1/obnov-model.mjs 28. 11. 2026 4:43:52, zdroj s1b_po_jidle_akcent.png + s1b_po_jidle_neutral.png (maso podle barvy akcentu))
  var MODEL = { podnos: [94, 70, 883, 1004], kruh: { x: 468, y: 284, rx: 203, ry: 105, rot: -6 }, talir: { x: 430.5, y: 420.5, rx: 285.5, ry: 277.5 },
    obrys: 'M641.1 269.2L640.8 278.4L639.0 287.5L635.9 296.3L631.5 304.7L625.5 312.5L618.1 319.4L609.4 325.3L600.0 330.3L590.1 334.2L580.2 337.2L570.1 339.2L559.9 340.3L549.8 340.3L539.8 339.3L529.9 337.2L520.7 334.5L512.4 331.5L503.8 326.8L496.5 322.3L492.3 320.9L490.5 322.7L488.7 324.6L486.7 326.4L484.7 328.4L482.7 330.6L480.4 332.4L478.0 334.5L475.4 336.4L472.7 338.1L469.8 340.2L466.8 342.1L463.5 343.8L460.1 345.5L456.5 347.3L452.6 349.2L448.4 350.7L444.1 352.0L439.6 353.3L434.8 354.3L429.7 355.3L424.0 356.6L417.8 358.0L410.9 359.7L403.5 361.1L395.3 362.4L386.7 363.2L378.0 363.3L369.5 362.1L361.2 360.2L352.8 357.6L344.4 354.3L336.2 350.3L328.4 345.4L321.1 339.9L314.2 333.6L308.5 326.5L303.8 318.8L300.1 310.6L297.1 302.1L295.0 293.4L294.5 284.4L295.5 275.5L298.3 266.8L302.4 258.5L308.0 250.8L315.1 243.9L324.2 238.1L334.4 233.6L345.1 230.2L355.9 227.9L366.5 226.4L376.0 225.3L383.8 224.0L390.3 222.5L395.7 220.5L401.0 218.9L406.2 217.6L411.5 216.9L416.9 216.6L422.0 216.6L426.8 216.6L431.3 216.6L435.5 216.6L439.4 216.3L443.3 216.3L447.1 216.5L450.8 216.7L454.3 216.7L457.8 217.1L461.3 217.9L464.6 218.6L467.9 219.5L471.1 220.5L474.2 221.2L477.6 220.5L481.5 218.3L485.7 216.0L490.4 213.6L495.6 211.1L501.2 208.7L507.2 206.6L513.4 205.2L519.5 204.6L525.5 204.9L531.4 205.9L537.1 207.5L542.9 209.5L549.8 210.9L558.0 211.9L568.1 212.4L579.5 213.1L591.5 214.5L603.1 217.4L613.0 221.9L621.1 227.9L627.6 235.0L632.9 242.8L637.0 251.2L639.7 260.1Z' };
  // Kam má podnos na plátně padnout (obálka bez stínu, px plátna): REZIE G4 / s1.1 = CAM_S1B v2, výřez 1,2×,
  // podnos x 94–883, y 70–1004 (změřeno v renderu v2, alfa > 0,85). Render v2 je takhle zarámovaný už z Blenderu → ukáže se 1 : 1 (na něm končí
  // úvodní jízda). Starší render se zvětší v HTML ≈ 1,2× na stejnou obálku (G4 povoluje ≤ 1,4×), takže výměna nic neposune.
  var RAM_CIL = { x: 488.5, y: 537, vyska: 934 };   // = obálka renderu v2 změřená obnov-model.mjs (04:10)
  // Maso pro kroužek a ztlumení (střed, poloosy elipsy, natočení °) v souřadnicích obrazu.
  // Model: z renderu (MODEL.kruh). Foto: fotka 23. 11. (s1-foto-vydej.jpg v rámu 972 × 1080).
  var MASO = {
    model: MODEL.kruh,
    foto: { x: 452, y: 197, rx: 246, ry: 128, rot: -4 }
  };
  // ½ na obraze u fotky z 23. 11. (sobotní fotka má polohu z umisťovače v S1_FOTO.pulka): levý horní roh, výška, otočení
  var PULKA_OBRAZ = {
    foto: { x: 168, y: 470, vyska: 250, rot: -5 }
  };
  // ½ na talíři (REZIE s1.2): výška 260–300 px plátna, na snědené dolní části talíře, popis vpravo od ní.
  // Poloha je relativní k talíři (střed, poloosy), takže sedí na dnešním i na novém renderu.
  // Kontrolor s1 04:47, bod 4 („½ je sevřená“): box 272 px (inkoust ≈ 261 px), posunutá o 20 px doprava a 4 px nahoru do středu
  // talíře, kde je nejvíc místa, a kratší lomítko (PULKA_SYNT). Změřeno na renderu 04:31 (kontrola/ts1/v3/hledej-pulku.mjs a mer-*.mjs):
  // od kroužku ≥ 30 px, od tmavé hrany talíře ≥ 8 px, od drobků ≥ 8 px (drobek brambory už se „1“ nedotýká); popis o 4 px doprava a nahoru.
  var NA_TALIRI = { vyska: 272, rot: -3, x: -0.515, y: -0.0144, popisX: 0.303, popisUc: 0.1207 };
  // ½ ve sloupci (varianta s1pulka:'sloupec'): vůči levému hornímu rohu .s1-pulka (box velikosti písma čísla).
  var PULKA_SLOUPEC = { x: -30, y: 12, vyska: 226, rot: -2 };
  // Příběh 'pokoj' (DAN-s1, 28. 11. odpoledne; NASTAVENI.s1pribeh, výchozí 'pokoj', záloha 'podnos' = dnešní podoba):
  // karta 300 × 320 (css/s1.css), sestra do ní fixou nakreslí talíř a vybarví pravou půlku (krok 1), kolem talíře
  // pak kruh 28 % bílkovin od 12 hodin po směru hodinových ručiček (krok 2). Souřadnice karty, kruh = stopa v index.html.
  var KARTA = { talir: { x: 150, y: 178, rx: 86, ry: 86, rot: 0 }, kruh: { x: 150, y: 178, r: 118, podil: 0.28 }, tah: 9 };

  // Zástupná ½ (vektorový tah s dynamikou ruky), dokud tým nenahraje skutečný tah do data/s1-pulka.js.
  // Souřadnice v boxu 210 × 240, tahy v pořadí psaní: 1, lomítko, 2. Segmenty = úseky mezi ostrými rohy.
  // Časování dopočítá zákon 2/3 (rychlost ruky ~ zakřivení^-1/3), jako u skutečného písma.
  var PULKA_SYNT = {
    zdroj: 'synteticka',
    box: { w: 210, h: 240 },
    tahy: [
      { start: 0, trvani: 236, seg: [[[40, 45], [48, 35], [58, 22], [70, 9]], [[70, 9], [68.5, 38], [66, 70], [63, 102], [61, 119]]] },
      // lomítko je na obou koncích o 16 jednotek kratší než ve vlně 2 (dřív [157, 4] → [61, 231]): nepřečnívá „1“ ani „2“,
      // takže se horním koncem nepřibližuje ke kroužku a patou k hraně talíře (kontrolor s1 04:47, bod 4)
      { start: 356, trvani: 172, seg: [[[150.4, 18.6], [139, 44], [117, 96], [95, 148], [75, 196], [66.9, 216.1]]] },
      { start: 660, trvani: 420, seg: [[[124, 152], [126, 139], [137, 128], [155, 123.5], [173, 128], [184, 141], [185.5, 158], [178.5, 175], [164, 192], [146, 210], [130, 225], [121.5, 232]],
        [[121.5, 232], [141, 233], [164, 231.5], [187, 228], [204, 223.5]]] }
    ]
  };

  var K = {   // bible kap. 7 (zálohy, kdyby engine ctx.K nedodal)
    prichod: 'cubic-bezier(.16, 1, .3, 1)',
    kresba: 'cubic-bezier(.45, 0, .2, 1)',
    presun: 'cubic-bezier(.65, 0, .35, 1)',
    text: [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
    textMs: 520
  };
  var CAS = {        // časová osa (ms od stisku kroku); ladí se po zkoušce s řečí
    zoomMs: 14000,   // jen fotka: pomalé přiblížení 1,000 → 1,025 (bible kap. 7); u modelu není (REZIE s1.5)
    popisPul: 90,    // po dopsání ½
    akcent: 0, akcentMs: 600,
    kruh: 430, kruhMs: 640,
    // 28 % (REZIE2 R2-s1.1, 06:00): vynoří se až po „tři čtvrtiny bílkovin“. Čas bere z NASTAVENI.s1cislo_ms
    // (výchozí 4800 ms; 1800 = stav V2, REZIE s1.3). Vynoření 700 ms (G6), popis a zdroj o 70 a 140 ms později
    // (ostatní text podle bible: 520 ms, 18 px, rozestup 70 ms)
    cislo: 4800, cisloMs: 700, popisPo: 70, zdrojPo: 140,
    // úvodní jízda (G8): časy se ODVOZUJÍ z délky klipu (casyUvodu), vedoucí v 04:34 délku U2 změnil (3,2–3,5 s pohybu + 0,5 s stání)
    uvodKlid: 0.5,       // stání na konci klipu v s (G8: 15 snímků při 30 fps; vedoucí 04:34: + 0,5 s); přepíše ho data-klid na <video>
    uvodStrihPo: 0.2,    // tvrdý střih na still 0,2 s po konci pohybu, tedy už v klidové části klipu (video = still)
    uvodTextPred: 0.2,   // štítek a nadpis začnou 0,2 s před koncem pohybu (podnos je na ≥ 96 % dráhy, vpravo od x 1000 nic), příchod 400 ms
    uvodTextMs: 400,
    uvodDelka: 3.0,      // záloha, když klip ještě nezná délku: 90 snímků (G8) → střih 2,7 s, text 2,3 s
    // příběh 'pokoj': krok 1 talíř do karty (560 ms), vybarvení půlky (od 600 ms, 640 ms), ½ ve sloupci od 1240 ms;
    // krok 2 maso do akcentu (0 ms), kruh 28 % kolem talíře (700 ms, 800 ms), číslo 28 % při „28 procent“
    // (NASTAVENI.s1pokoj_cislo_ms, výchozí 2100 ms); film: v pokoji (před rozplynutím světa 13,3 s) se od 13,0 s
    // během 700 ms prolne do stillu pokoje
    karta: 0, kartaMs: 320, kresba: 200,          // karta přijde se stiskem kroku 1, fixa začne o 200 ms později
    kartaTalirMs: 560, kartaPulka: 600, kartaPulkaMs: 720, pulkaSl: 1300,
    kruh28: 700, kruh28Ms: 800, cisloPokoj: 2100,
    filmStrih: 13.0, filmProlnutiMs: 700
  };

  // ---------------------------------------------------------------- ruka (zákon 2/3)
  function catmull(body, krok) {
    var P = [body[0]].concat(body, [body[body.length - 1]]), out = [];
    for (var i = 1; i < P.length - 2; i++) {
      var p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
      var n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / krok));
      for (var j = 0; j < n; j++) {
        var t = j / n, t2 = t * t, t3 = t2 * t, b = [];
        for (var k = 0; k < 2; k++) {
          b.push(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
        }
        out.push(b);
      }
    }
    out.push(body[body.length - 1].slice());
    return out;
  }

  // tah = {seg:[[body]...]} → husté body [x, y, t] s rychlostním profilem; trvani v ms
  function casujTah(seg, trvani, prodleva) {
    var b = [], rohy = [];
    seg.forEach(function (s, i) {
      var h = catmull(s, 1.6);
      if (i > 0) { h.shift(); rohy.push(b.length - 1); }
      b = b.concat(h);
    });
    var n = b.length, ds = [0], L = 0;
    for (var i = 1; i < n; i++) { var d = Math.hypot(b[i][0] - b[i - 1][0], b[i][1] - b[i - 1][1]); ds.push(d); L += d; }
    // zakřivení z úhlu otočení
    var kap = new Array(n).fill(0);
    for (i = 1; i < n - 1; i++) {
      var a1 = Math.atan2(b[i][1] - b[i - 1][1], b[i][0] - b[i - 1][0]);
      var a2 = Math.atan2(b[i + 1][1] - b[i][1], b[i + 1][0] - b[i][0]);
      var da = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)));
      kap[i] = da / Math.max(0.5, (ds[i] + ds[i + 1]) / 2);
    }
    // vyhlazení zakřivení (okno 7)
    var kv = kap.map(function (_, i) { var s = 0, c = 0; for (var j = -3; j <= 3; j++) { if (kap[i + j] !== undefined) { s += kap[i + j]; c++; } } return s / c; });
    var s = 0, t = [0];
    for (i = 1; i < n; i++) {
      s += ds[i];
      var u = s / L;
      var obalka = Math.max(0.18, Math.min(1, Math.sin(Math.PI / 2 * Math.min(1, u / 0.16, (1 - u) / 0.14))));
      var v = Math.pow(Math.max(kv[i], 0.004), -1 / 3);      // zákon 2/3
      v = Math.min(v, 6.5) * obalka;
      t.push(t[i - 1] + ds[i] / v);
    }
    rohy.forEach(function (r) { for (var j = r; j < n; j++) t[j] += prodleva; });
    var k = trvani / t[n - 1];
    return b.map(function (p, i) { return [p[0], p[1], t[i] * k]; });
  }

  function elipsaRukou(m, trvani) {
    // kroužek fixou: začne vpravo nahoře, jde proti směru hodinových ručiček, přetáhne o ~34° a mírně se rozevře
    var body = [], th0 = -0.62, rozsah = 2 * Math.PI + 0.6, n = 140;
    var rot = (m.rot || 0) * Math.PI / 180, c = Math.cos(rot), sn = Math.sin(rot);
    for (var i = 0; i <= n; i++) {
      var u = i / n, th = th0 - rozsah * u;
      var f = 0.965 + 0.075 * u + 0.012 * Math.sin(3 * th + 0.7) + 0.008 * Math.sin(5 * th + 2.1);
      var x = m.rx * f * Math.cos(th), y = m.ry * f * Math.sin(th);
      body.push([m.x + x * c - y * sn, m.y + x * sn + y * c]);
    }
    return casujTah([body], trvani, 0);
  }

  // vybarvení půlky talíře v kartě: fixa jede cik-cak skoro svisle přes pravou půlku (15 tahů, rozestup ≈ půl šířky fixy),
  // jako když sestra rychle vybarvuje; rychlost podle zákona 2/3 (v ostrých obratech zpomalí)
  function pulkaKarty(m, trvani) {
    var n = 15, body = [], seg = [];
    for (var i = 0; i <= n; i++) {
      var x = m.x + 6 + i * (m.rx - 14) / n, h = Math.sqrt(Math.max(0, m.rx * m.rx - (x - m.x) * (x - m.x))) * 0.88;
      body.push([x, i % 2 ? m.y + h : m.y - h]);
    }
    for (i = 1; i < body.length; i++) seg.push([body[i - 1], body[i]]);
    return casujTah(seg, trvani, 0);
  }
  // oblouk kruhu bílkovin: od 12 hodin po směru hodinových ručiček, podíl 0–1 (pathLength 1 v index.html)
  function obloukKruhu(k) {
    var a = 2 * Math.PI * Math.min(0.999, k.podil), x1 = k.x + k.r * Math.sin(a), y1 = k.y - k.r * Math.cos(a);
    return 'M' + k.x.toFixed(1) + ' ' + (k.y - k.r).toFixed(1) + 'A' + k.r + ' ' + k.r + ' 0 ' + (k.podil > 0.5 ? 1 : 0) + ' 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1);
  }

  function umisti(tahy, box, cil) {
    // body z boxu ½ do cíle (x, y = levý horní roh, výška, otočení kolem středu)
    var k = cil.vyska / box.h, cx = box.w / 2, cy = box.h / 2, r = (cil.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    return tahy.map(function (tah) {
      return tah.map(function (p) {
        var x = (p[0] - cx) * k, y = (p[1] - cy) * k;
        return [cil.x + cx * k + x * c - y * s, cil.y + cy * k + x * s + y * c, p[2]];
      });
    });
  }

  function pulkaTahy(bezNahravky) {
    // skutečná nahrávka (data/s1-pulka.js → window.S1_PULKA = {box, tahy:[[[x,y,t_ms],…],…]}) má přednost,
    // kromě varianty s1tah:'cisty' (vždy zástupný vektorový tah)
    var N = bezNahravky ? null : window.S1_PULKA;
    if (N && N.tahy && N.tahy.length && N.tahy[0].length) {
      var t0 = N.tahy[0][0][2], posl = N.tahy[N.tahy.length - 1], delka = posl[posl.length - 1][2] - t0;
      // bible kap. 7: ½ trvá 0,9–1,3 s; mimo rozsah se nahrávka stejnoměrně přeškáluje (profil rychlosti zůstane)
      var k = delka < 900 ? 900 / Math.max(1, delka) : delka > 1300 ? 1300 / delka : 1;
      return {
        box: N.box || { w: 210, h: 240 }, synteticka: false,
        tahy: N.tahy.filter(function (tah) { return tah.length > 1; }).map(function (tah) {
          // lehké vyhlazení chvění ukazatele (klouzavý průměr ze 3 bodů, konce zůstanou)
          var out = tah.map(function (p, i) {
            if (i === 0 || i === tah.length - 1) return [p[0], p[1], (p[2] - t0) * k];
            var a = tah[i - 1], c = tah[i + 1];
            return [(a[0] + 2 * p[0] + c[0]) / 4, (a[1] + 2 * p[1] + c[1]) / 4, (p[2] - t0) * k];
          });
          for (var i = 1; i < out.length; i++) if (out[i][2] < out[i - 1][2]) out[i][2] = out[i - 1][2];
          return out;
        })
      };
    }
    return {
      box: PULKA_SYNT.box, synteticka: true,
      tahy: PULKA_SYNT.tahy.map(function (tah) {
        return casujTah(tah.seg, tah.trvani, 26).map(function (p) { return [p[0], p[1], p[2] + tah.start]; });
      })
    };
  }

  // ---------------------------------------------------------------- rámování (souřadnice obrazu → px plátna)
  function ramovani(obraz) {
    if (obraz !== 'model') return { k: 1, dx: 0, dy: 0, nativni: true };
    var P0 = MODEL.podnos, v = P0[3] - P0[1];
    var k = Math.max(0.8, Math.min(1.2, RAM_CIL.vyska / Math.max(1, v)));
    var dx = RAM_CIL.x - k * (P0[0] + P0[2]) / 2, dy = RAM_CIL.y - k * (P0[1] + P0[3]) / 2;
    // render CAM_S1B v2 je zarámovaný už v Blenderu: ukázat 1 : 1 (úvodní jízda na něm končí pixel na pixel)
    if (Math.abs(k - 1) < 0.04 && Math.abs(dx) < 16 && Math.abs(dy) < 16) return { k: 1, dx: 0, dy: 0, nativni: true };
    return { k: k, dx: dx, dy: dy, nativni: false };
  }
  function bod(r, x, y) { return [r.dx + r.k * x, r.dy + r.k * y]; }
  function elipsa(r, m) { var p = bod(r, m.x, m.y); return { x: p[0], y: p[1], rx: m.rx * r.k, ry: m.ry * r.k, rot: m.rot || 0 }; }
  function cestaNaPlatno(r, d) {
    if (r.k === 1 && !r.dx && !r.dy) return d;
    var i = 0;
    return d.replace(/-?\d+(?:\.\d+)?/g, function (n) { var v = +n, o = (i++ % 2) ? r.dy + r.k * v : r.dx + r.k * v; return o.toFixed(1); });
  }

  // ---------------------------------------------------------------- SVG
  var NS = 'http://www.w3.org/2000/svg';
  function cesta(body) {
    return 'M' + body.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
  }
  function delka(body) { var L = 0; for (var i = 1; i < body.length; i++) L += Math.hypot(body[i][0] - body[i - 1][0], body[i][1] - body[i - 1][1]); return L; }

  // keyframy stroke-dashoffset podle skutečného času bodů (pathLength = 1)
  function keyframy(body) {
    var T = body[body.length - 1][2] - body[0][2], L = delka(body), kf = [{ offset: 0, strokeDashoffset: 1.01 }];
    var cum = [0];
    for (var i = 1; i < body.length; i++) cum.push(cum[i - 1] + Math.hypot(body[i][0] - body[i - 1][0], body[i][1] - body[i - 1][1]));
    var N = 36, j = 0;
    for (var q = 1; q <= N; q++) {
      var tq = body[0][2] + T * q / N;
      while (j < body.length - 2 && body[j + 1][2] < tq) j++;
      var a = body[j], b2 = body[j + 1], w = b2[2] > a[2] ? (tq - a[2]) / (b2[2] - a[2]) : 1;
      var sq = cum[j] + (cum[j + 1] - cum[j]) * Math.max(0, Math.min(1, w));
      kf.push({ offset: q / N, strokeDashoffset: +(1 - sq / L).toFixed(5) });
    }
    kf[1].strokeDashoffset = Math.min(kf[1].strokeDashoffset, 0.9999);
    kf[kf.length - 1].strokeDashoffset = 0;
    return kf;
  }

  // kapky inkoustu: kde fixa stojí (začátek, pomalá místa a rohy, konec), tam je inkoust sytější
  function kapkyTahu(body, sirka) {
    var n = body.length, v = [], out = [];
    for (var i = 1; i < n; i++) {
      var dt = Math.max(0.001, body[i][2] - body[i - 1][2]);
      v.push(Math.hypot(body[i][0] - body[i - 1][0], body[i][1] - body[i - 1][1]) / dt);
    }
    var serazene = v.slice().sort(function (a, b) { return a - b; }), med = serazene[Math.floor(serazene.length / 2)] || 1;
    out.push({ x: body[0][0], y: body[0][1], t: body[0][2], r: sirka * 0.56, o: 0.26 });
    var posledni = body[0];
    for (i = 3; i < v.length - 3; i++) {
      var p = body[i];
      if (v[i] < 0.3 * med && v[i] <= v[i - 1] && v[i] <= v[i + 1] && Math.hypot(p[0] - posledni[0], p[1] - posledni[1]) > sirka * 2) {
        out.push({ x: p[0], y: p[1], t: p[2], r: sirka * 0.53, o: 0.16 }); posledni = p;
      }
    }
    var e = body[n - 1];
    out.push({ x: e[0], y: e[1], t: e[2], r: sirka * 0.51, o: 0.12 });
    return out;
  }

  function nakresli(g, tahy, sirka) {
    while (g.firstChild) g.removeChild(g.firstChild);
    var plan = [];
    tahy.forEach(function (body, i) {
      var kapky = kapkyTahu(body, sirka);
      kapky.forEach(function (kp, j) {
        var k = document.createElementNS(NS, 'circle');
        k.setAttribute('class', 's1-kapka');
        k.setAttribute('cx', kp.x.toFixed(1)); k.setAttribute('cy', kp.y.toFixed(1));
        k.setAttribute('r', kp.r.toFixed(1));
        k.setAttribute('fill-opacity', String(kp.o));
        k.setAttribute('data-i', String(i)); k.setAttribute('data-j', String(j));
        g.appendChild(k);
      });
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('class', 's1-tah');
      p.setAttribute('pathLength', '1');
      p.setAttribute('d', cesta(body));
      p.setAttribute('data-i', String(i));
      g.appendChild(p);
      plan.push({ start: body[0][2], trvani: Math.max(40, body[body.length - 1][2] - body[0][2]), kf: keyframy(body),
        kapky: kapky.map(function (kp) { return kp.t; }) });
    });
    return plan;
  }

  // cubic-bezier(x1, y1, x2, y2) pro dopočet rozjetého přiblížení fotky (krok 2 navazuje bez skoku)
  function bezier(x1, y1, x2, y2) {
    function f(a, b, t) { return ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t; }
    return function (x) {
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) { t = (lo + hi) / 2; if (f(x1, x2, t) < x) lo = t; else hi = t; }
      return f(y1, y2, t);
    };
  }
  var presunKrivka = bezier(0.65, 0, 0.35, 1);

  // ---------------------------------------------------------------- stav
  var stav = { postaveno: null, plan: {}, konecPulky: 0, vzdy: false, prstenec: false, zoomOd: 0 };

  function nastaveni(ctx) { return (ctx && ctx.nastaveni) || window.NASTAVENI || {}; }
  // čas vynoření 28 % v kroku 2 v ms od stisku (REZIE2 R2-s1.1): NASTAVENI.s1cislo_ms, mimo 0–15 000 ms platí výchozí 4800
  function casCisla(N) {
    var v = N && N.s1cislo_ms != null && N.s1cislo_ms !== '' ? Number(N.s1cislo_ms) : NaN;
    return isFinite(v) && v >= 0 && v <= 15000 ? Math.round(v) : CAS.cislo;
  }
  function sekce() { return document.querySelector('section.s1'); }
  // příběh snímku: 'pokoj' (výchozí, i když klíč chybí) | 'podnos' (dnešní podoba: podnos zblízka, ½ na talíři); fotka = 'podnos'
  function pribeh(N) { return N && (N.s1pribeh === 'podnos' || N.s1 === 'foto') ? 'podnos' : 'pokoj'; }
  // čas čísla 28 % v příběhu 'pokoj' (ms od stisku kroku 2): NASTAVENI.s1pokoj_cislo_ms, jinak 2100 (při „28 procent“)
  function casCislaPokoj(N) {
    var v = N && N.s1pokoj_cislo_ms != null && N.s1pokoj_cislo_ms !== '' ? Number(N.s1pokoj_cislo_ms) : NaN;
    return isFinite(v) && v >= 0 && v <= 15000 ? Math.round(v) : CAS.cisloPokoj;
  }
  // ½ na talíři potřebuje volný bílý talíř: u modelu vždy, u fotky jen se sobotní fotkou s polohou ½ a popisu z umisťovače
  // (fotka z 23. 11. je plný podnos při výdeji, popis by na jídle nebyl čitelný → rozvržení z vlny 1)
  // Příběh 'pokoj': ½ a 28 % vedle sebe ve sloupci (kreslí se do karty, ne na render).
  function rozvrzeni(N) {
    if (pribeh(N) === 'pokoj') return 'sloupec';
    if (N.s1pulka === 'sloupec') return 'sloupec';
    if (N.s1 === 'foto') { var F = window.S1_FOTO; return F && F.src && F.pulka && F.popis ? 'na-talir' : 'sloupec'; }
    return 'na-talir';
  }

  function postav(ctx) {
    var N = nastaveni(ctx), sec = sekce();
    if (!sec) return;
    var obraz = N.s1 === 'foto' ? 'foto' : 'model';
    var F = window.S1_FOTO;
    var klic = (F ? 'F' : '') + obraz + '|' + rozvrzeni(N) + '|' + (N.s1fixa || 'fixa') + '|' + (N.s1maso || '') + '|' + (N.s1tah || '') + '|' + (N.s1kruh || '') + '|' + (window.S1_PULKA ? 'nahravka' : 'synt') + '|' + pribeh(N) + '|' + (N.texty || '');
    if (stav.postaveno === klic) return;
    sec.setAttribute('data-s1-obraz', obraz);
    // příběh 'pokoj': render pokoje (src v index.html), karta; 'podnos': dnešní render podnosu zblízka z data-podnos
    var pokoj = obraz === 'model' && pribeh(N) === 'pokoj';
    stav.pokoj = pokoj;
    sec.classList.toggle('s1-pokoj', pokoj);
    // texty 'navrh' (72 % = podíl masa na bílkovinách oběda): kruh 28 % by s číslem nesouhlasil, karta je bez kruhu
    sec.classList.toggle('s1-bez-kruhu', pokoj && N.texty === 'navrh');
    Array.prototype.forEach.call(sec.querySelectorAll('.s1-model img'), function (img) {
      if (!img.hasAttribute('data-pokoj')) { img.setAttribute('data-pokoj', img.getAttribute('src')); img.setAttribute('data-pokoj-alt', img.getAttribute('alt') || ''); }
      var src = pokoj ? img.getAttribute('data-pokoj') : (img.getAttribute('data-podnos') || img.getAttribute('data-pokoj'));
      if (src && img.getAttribute('src') !== src) img.setAttribute('src', src);
      var alt = pokoj ? img.getAttribute('data-pokoj-alt') : img.getAttribute('data-podnos-alt');
      if (alt != null && img.getAttribute('alt') !== alt) img.setAttribute('alt', alt);
    });
    // foto: SVG kresby jen přes oblast fotky (css/s1.css), uživatelské jednotky dál = px plátna (při přiblížení 1,025 nepřesáhne plátno)
    var svgK = sec.querySelector('.s1-kresba');
    if (svgK) svgK.setAttribute('viewBox', obraz === 'foto' ? '24 24 1020 1026' : '0 0 1920 1080');
    sec.classList.toggle('s1-cista', N.s1fixa === 'cista');
    sec.classList.toggle('s1-sloupec', rozvrzeni(N) === 'sloupec');
    // bez neutrální verze renderu (oba obrázky stejné) je maso v akcentu už v klidu → chová se jako s1maso:'vzdy'
    var zaklad = sec.querySelector('.s1-model-zaklad'), akc = sec.querySelector('.s1-model-akcent');
    var bezNeutralni = !!(zaklad && akc && zaklad.getAttribute('src') === akc.getAttribute('src'));
    stav.vzdy = obraz === 'model' && (N.s1maso === 'vzdy' || bezNeutralni);
    sec.classList.toggle('s1-maso-vzdy', stav.vzdy);

    // rámování renderu: obálku podnosu posadit do RAM_CIL (render v2 je už zarámovaný → 1 : 1)
    var r = pokoj ? { k: 1, dx: 0, dy: 0, nativni: true } : ramovani(obraz);   // render pokoje je zarámovaný v Blenderu (1 : 1)
    if (obraz === 'model' && !r.nativni) sec.style.setProperty('--s1-ram', 'translate(' + r.dx.toFixed(2) + 'px, ' + r.dy.toFixed(2) + 'px) scale(' + r.k.toFixed(4) + ')');
    else sec.style.removeProperty('--s1-ram');
    stav.ram = r;

    // karta (příběh 'pokoj'): talíř a vybarvená půlka fixou, oblouk kruhu 28 %
    var gKa = sec.querySelector('.s1-karta-tahy');
    if (gKa) {
      stav.plan.karta = pokoj ? nakresli(gKa, [elipsaRukou(KARTA.talir, CAS.kartaTalirMs),
        pulkaKarty(KARTA.talir, CAS.kartaPulkaMs).map(function (p) { return [p[0], p[1], p[2] + CAS.kartaPulka]; })], KARTA.tah) : nakresli(gKa, [], KARTA.tah);
    }
    var krK = sec.querySelector('.s1-karta-kruh');
    if (krK) krK.setAttribute('d', obloukKruhu(KARTA.kruh));

    // varianta B: odsazený prstenec podle obrysu masa z renderu (jen model; fotka nemá obrys, zůstane fixa)
    var prstenec = !pokoj && N.s1kruh === 'prstenec' && obraz === 'model' && !!MODEL.obrys;
    sec.classList.toggle('s1-kruh-prstenec', prstenec);
    if (prstenec) {
      var dP = cestaNaPlatno(r, MODEL.obrys);
      Array.prototype.forEach.call(sec.querySelectorAll('.s1-prstenec, .s1-prstenec-vnitrek'), function (el) { el.setAttribute('d', dP); });
    }
    stav.prstenec = prstenec;

    // sobotní fotka po jídle: data/s1-pulka.js → window.S1_FOTO = { src, stitek, alt, maso:{x,y,rx,ry,rot}, pulka:{x,y,vyska,rot}, popis:{x,y} }
    // (vyrobí umisťovač kontrola/ts1/umistovac-s1.html); bez něj zůstane fotka z 23. 11. se štítkem „při výdeji“
    if (obraz === 'foto' && F && F.src) {
      var img = sec.querySelector('.s1-foto'), sv = sec.querySelector('.s1-svet-foto');
      if (img && img.getAttribute('src') !== F.src) { img.setAttribute('src', F.src); if (F.alt) img.setAttribute('alt', F.alt); }
      if (sv && F.stitek) sv.textContent = F.stitek;
    }
    // maso: ztlumení a díra jsou v souřadnicích obrazu (uvnitř .s1-ram), kresba v px plátna
    var mObr = (obraz === 'foto' && F && F.maso) ? F.maso : MASO[obraz];
    sec.style.setProperty('--s1-dira-x', mObr.x + 'px');
    sec.style.setProperty('--s1-dira-y', mObr.y + 'px');
    sec.style.setProperty('--s1-dira-rx', Math.round(mObr.rx * 1.22) + 'px');
    sec.style.setProperty('--s1-dira-ry', Math.round(mObr.ry * 1.30) + 'px');
    var m = obraz === 'model' ? elipsa(r, mObr) : mObr;
    sec.style.setProperty('--s1-ohnisko', m.x.toFixed(1) + 'px ' + m.y.toFixed(1) + 'px');

    var P = pulkaTahy(N.s1tah === 'cisty');
    stav.synteticka = P.synteticka;
    var gSl = sec.querySelector('.s1-pulka-tahy');
    if (gSl) stav.plan.sloupec = nakresli(gSl, umisti(P.tahy, P.box, PULKA_SLOUPEC), 16);

    // ½ přímo na talíři: u modelu z geometrie talíře, u sobotní fotky z umisťovače, u fotky z 23. 11. pevně
    var cilObraz, popis = null;
    if (obraz === 'model') {
      var T = elipsa(r, MODEL.talir);
      var vyska = NA_TALIRI.vyska, sirka = vyska * P.box.w / P.box.h;
      cilObraz = { x: T.x + NA_TALIRI.x * T.rx, y: T.y + NA_TALIRI.y * T.ry, vyska: vyska, rot: NA_TALIRI.rot };
      // pojistka proti překryvu ½ a popisu: popis aspoň 10 px za 86 % šířky boxu ½ (pravý konec „2“ leží pod popisem, ne vedle něj)
      popis = { x: Math.max(T.x + NA_TALIRI.popisX * T.rx, cilObraz.x + 0.86 * sirka + 10), uc: T.y + NA_TALIRI.popisUc * T.ry };
    } else if (F && F.pulka) {
      cilObraz = F.pulka; popis = F.popis || null;
    } else cilObraz = PULKA_OBRAZ.foto;
    if (!popis) popis = { x: cilObraz.x + cilObraz.vyska * 0.95, uc: cilObraz.y + cilObraz.vyska * 0.42 };
    // popis: první účaří (52 px, řádkování 1,15 → účaří 48,8 px pod horní hranou řádku)
    sec.style.setProperty('--s1-pp-x', popis.x.toFixed(1) + 'px');
    sec.style.setProperty('--s1-pp-y', (popis.uc - 48.8).toFixed(1) + 'px');
    var gOb = sec.querySelector('.s1-pulka-obraz');
    if (gOb) stav.plan.obraz = nakresli(gOb, umisti(P.tahy, P.box, cilObraz), 14);
    var gK = sec.querySelector('.s1-kruh');
    if (gK) stav.plan.kruh = nakresli(gK, [elipsaRukou(m, CAS.kruhMs)], 14);
    var last = stav.plan.obraz && stav.plan.obraz[stav.plan.obraz.length - 1];
    stav.konecPulky = last ? last.start + last.trvani : 1000;
    sec.classList.add('s1-pulka-hotova');
    // Zástupná (vektorová) ½ je podle PLAN přípustný konečný stav, takže nedává odznak DOPLNIT;
    // skutečný tah je vylepšení (nahrávač). Informace jde do logu.
    Array.prototype.forEach.call(sec.querySelectorAll('.s1-pulka'), function (el) { el.removeAttribute('data-doplnit'); });
    if (ctx && ctx.log) ctx.log(P.synteticka ? '½: zástupný vektorový tah (data/s1-pulka.js je null)' : '½: nahraný tah z data/s1-pulka.js');
    stav.postaveno = klic;
  }

  function animuj(ctx, sel, kf, o) {
    if (ctx && typeof ctx.animuj === 'function') return ctx.animuj(sel, kf, o);
    var els = typeof sel === 'string' ? document.querySelectorAll(sel) : [sel];
    var kfs = Array.isArray(kf) ? kf : [Object.assign({ offset: 0 }, kf)];
    Array.prototype.forEach.call(els, function (el) {
      el.animate(kfs, { duration: o.duration || K.textMs, delay: o.delay || 0, easing: o.easing || K.prichod, fill: 'backwards' });
    });
  }
  function text(ctx, sel, delay) {
    animuj(ctx, sel, (ctx && ctx.K && ctx.K.textPrichod) || K.text, { duration: K.textMs, delay: delay, easing: K.prichod });
  }
  function prehrajTahy(ctx, koren, plan, t0) {
    (plan || []).forEach(function (tah, i) {
      animuj(ctx, koren + ' .s1-tah[data-i="' + i + '"]', tah.kf, { duration: tah.trvani, delay: t0 + tah.start, easing: 'linear' });
      tah.kapky.forEach(function (tk, j) {
        animuj(ctx, koren + ' .s1-kapka[data-i="' + i + '"][data-j="' + j + '"]', { opacity: 0 }, { duration: 60, delay: t0 + tk, easing: 'linear' });
      });
    });
  }
  // vynoření z účaří (REZIE G6): číslo vyjede zpod spodní hrany svého obalu (overflow: clip), bez průhlednosti, 700 ms
  // (pomocník enginu ctx.vynor obal vloží a hranu ořezu změří sám; bez něj obyčejný příchod textu)
  function vynor(ctx, sel, delay) {
    if (ctx && typeof ctx.vynor === 'function') return ctx.vynor(sel, { delay: delay, duration: CAS.cisloMs, easing: K.prichod });
    text(ctx, sel, delay);
  }
  function konecUvodu() { var sec = sekce(); if (sec) { sec.classList.remove('s1-uvod-bezi'); sec.classList.remove('s1-film-bezi'); sec.classList.remove('s1-film-prolni'); } }
  // co přichází s nadpisem na konci úvodu (karta v příběhu 'pokoj' přijde až s krokem 1)
  function selUvodu() { return '.s1 .s1-text > .stitek, .s1 .s1-text > h1'; }
  // SESTRA-s1 (28. 11.): úvodní film „Cesta podnosu ve FNUSA“ (klip s1-3d, 15 s, 3D svět) místo dosavadní jízdy s1-uvod.
  // NASTAVENI.s1film: 'ano' (výchozí, platí i když klíč v nastaveni.js chybí) | 'ne' (záloha: dosavadní jízda s1-uvod).
  function filmUvodu(N) { var f = N ? N.s1film : undefined; return f === undefined || f === null || f === true || f === 'ano'; }
  function klipUvodu(N, sec) {
    return filmUvodu(N) && sec && sec.querySelector('video.klip[data-klip="s1-3d"]') ? 's1-3d' : 's1-uvod';
  }
  // REZIE2 R2-s1.3 · úvod bez klipu: engine přešel na zálohu (klip se nenačetl, nemá data po 300 ms, play() selhal)
  // nebo stisk jízdu dokončil → štítek a nadpis hned, ne až v čase jízdy (dřív zůstaly skryté ≈ 3,6 s nad statickým k0).
  // Příchod, který ještě nezačal, se zruší (prvek je hned ve stavu z CSS) a nahradí krátkým příchodem 400 ms od teď.
  // Při dokončování kroku engine nové animace nevytvoří a všechno dokončí sám, takže stisk dál ukáže konečný stav.
  function textUvoduHned(ctx) {
    var l = stav.uvodText || [];
    stav.uvodText = null;
    var cekaji = l.filter(function (a) {
      if (!a || a.playState === 'finished' || a.playState === 'idle') return false;
      var d = a.effect && a.effect.getTiming ? +a.effect.getTiming().delay || 0 : 0;
      return (+a.currentTime || 0) < d;
    });
    if (!cekaji.length) return;
    cekaji.forEach(function (a) { try { a.cancel(); } catch (_) { /* nic */ } });
    animuj(ctx, selUvodu(), { opacity: 0 }, { duration: CAS.uvodTextMs, delay: 0, easing: K.presun });
    if (ctx && ctx.log) ctx.log('úvod: záloha nebo dokončení, štítek a nadpis hned');
  }
  // Časy úvodní jízdy z délky klipu (kontrolor s1 04:47, bod 2): klip = pohyb + stání (CAS.uvodKlid nebo data-klid na <video>).
  // Konec pohybu = délka − stání; střih na still = konec pohybu + 0,2 s; štítek a nadpis od konce pohybu − 0,2 s.
  // 90 snímků (3,0 s) → střih 2,7 s, text 2,3 s (jako dosud); 120 snímků (3,5 + 0,5 s) → 3,7 s a 3,3 s; 111 snímků → 3,4 s a 3,0 s.
  function casyUvodu(ovl) {
    var st = ovl && typeof ovl.stav === 'function' ? ovl.stav() : null;
    var znama = !!(st && isFinite(st.delka) && st.delka > 1);
    var dz = ovl && ovl.el ? parseFloat(ovl.el.getAttribute('data-delka')) : NaN;   // záloha délky z HTML (film s1-3d: 15 s)
    var d = znama ? st.delka : (isFinite(dz) && dz > 1 ? dz : CAS.uvodDelka);
    var a = ovl && ovl.el ? parseFloat(ovl.el.getAttribute('data-klid')) : NaN;
    var klid = isFinite(a) && a >= 0.25 && a < d - 1 ? a : CAS.uvodKlid;
    var pohyb = Math.max(1, d - klid);
    return { znama: znama, delka: d, pohyb: pohyb,
      strih: Math.min(d - 0.05, pohyb + CAS.uvodStrihPo),
      text: Math.max(0, Math.round((pohyb - CAS.uvodTextPred) * 1000)) };
  }

  (window.SNIMKY = window.SNIMKY || {}).s1 = {
    kroky: 2,
    krokMin: 0,                 // výchozí stav po načtení je krok 0 (klid)
    media: [],
    podklady: { krok1_ms: 3900, krok2_ms: 9400, dalsi_ms: 18500 },
    casovaOsa: [
      { krok: 0, t_ms: 0, akce: 'jen s1uvod:"opona" po zrušení zatemnění nebo R: úvodní film „Cesta podnosu“ (klip s1-3d, 15 s, s1film:"ano"; štítek a nadpis 14,35 s, střih 14,75 s) nebo jízda kamery (klip s1-uvod, s1film:"ne"); časy z délky klipu: štítek a nadpis od konce pohybu − 0,2 s, střih na still konec pohybu + 0,2 s (90 snímků: 2,3 s a 2,7 s)' },
      { krok: 0, t_ms: 0, akce: 'příběh "pokoj" (výchozí): film se od 13,0 s v pokoji prolne do stillu pokoje (700 ms), s nadpisem přijde karta' },
      { krok: 1, t_ms: 0, akce: 'pokoj: do karty fixou talíř (560 ms) a vybarvená půlka (od 600 ms); podnos: ½ fixou přímo na talíř (3 tahy, ~1,1 s); u fotky přiblížení 1,000 → 1,025 za 14 s' },
      { krok: 1, t_ms: CAS.pulkaSl, akce: 'pokoj: ½ fixou ve sloupci (~1,1 s), pak popis „talíře zapíše sestra“' },
      { krok: 1, t_ms: 1170, akce: 'podnos: popis „talíře zapíše sestra“ na talíři' },
      { krok: 2, t_ms: CAS.akcent, akce: 'maso do akcentu (model) / ztlumení okolí (foto, model s1maso:vzdy)' },
      { krok: 2, t_ms: CAS.kruh28, akce: 'pokoj: kolem nakresleného talíře kruh 28 % bílkovin (800 ms); podnos: kroužek fixou kolem masa (430 ms)' },
      { krok: 2, t_ms: CAS.cisloPokoj, akce: 'pokoj: 28 % se vynoří z účaří při „28 procent“ (NASTAVENI.s1pokoj_cislo_ms, výchozí 2100), popis +70 ms, zdroj +140 ms' },
      { krok: 2, t_ms: casCisla(window.NASTAVENI), akce: 'podnos: 28 % (návrh: 72 %) se vynoří z účaří až po „tři čtvrtiny bílkovin“ (NASTAVENI.s1cislo_ms, výchozí 4800; 1800 = V2), popis +70 ms, zdroj +140 ms' }
    ],

    pripravit: function (ctx) {
      postav(ctx);
      var sec = sekce(); if (!sec) return;
      var imgs = Array.prototype.filter.call(sec.querySelectorAll('img'), function (i) { return i.offsetParent !== null || i.closest('.s1-model'); });
      return Promise.all(imgs.map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; }));
    },

    // Úvodní jízda kamery (REZIE G8): engine ji volá na s1 v k0 po zrušení zatemnění (B/.) nebo klávesou R,
    // jen když NASTAVENI.s1uvod === 'opona'. Stisk → během jízdy ji dokončí (still) a spustí krok 1.
    uvod: function (ctx) {
      var N = nastaveni(ctx), sec = sekce();
      if (!sec || N.s1uvod !== 'opona' || N.s1 === 'foto' || (ctx && ctx.okamzite)) return false;
      var nazev = klipUvodu(N, sec);
      if (!sec.querySelector('video.klip[data-klip="' + nazev + '"]') || !ctx || !ctx.video) { if (ctx && ctx.log) ctx.log('úvod: klip ' + nazev + ' není'); return false; }
      postav(ctx);
      var ovl = ctx.video(nazev), st0 = typeof ovl.stav === 'function' ? ovl.stav() : null;
      // film s1-3d se nenačetl (chybí soubor, pomalé video) → dosavadní jízda s1-uvod, když je v prezentaci
      if ((!st0 || st0.chyba) && nazev === 's1-3d' && sec.querySelector('video.klip[data-klip="s1-uvod"]')) {
        if (ctx.log) ctx.log('úvod: film s1-3d se nenačetl' + (st0 && st0.chyba ? ' (' + st0.chyba + ')' : '') + ', záloha s1-uvod');
        nazev = 's1-uvod'; ovl = ctx.video(nazev); st0 = typeof ovl.stav === 'function' ? ovl.stav() : null;
      }
      // R2-s1.3: klip se nenačetl (webm ani mp4) → bez jízdy: statický k0, štítek a nadpis jsou vidět hned, opona se zvedne
      if (!st0 || st0.chyba) { if (ctx.log) ctx.log('úvod: klip ' + nazev + ' se nenačetl' + (st0 && st0.chyba ? ' (' + st0.chyba + ')' : '') + ', statický k0'); return false; }
      var T = casyUvodu(ovl);
      // příběh 'pokoj': film skončí v pokoji (před rozplynutím světa do stránky 13,3 s) a prolne se do stillu pokoje
      var prolni = !!stav.pokoj && nazev === 's1-3d';
      if (prolni) {
        T.strih = Math.min(T.delka - 1, CAS.filmStrih);
        // štítek a nadpis až v půlce prolnutí: film je přes celé plátno, sazba nesmí ležet na rozjetém obraze
        T.text = Math.max(0, Math.round((T.strih + 0.45) * 1000));
        T.prolni = true;
      }
      stav.uvod = T;
      if (ctx.log) ctx.log('úvod: klip ' + nazev + ' ' + T.delka.toFixed(2) + ' s' + (T.znama ? '' : ' (délka zatím neznámá, záloha)') + ', pohyb do ' + T.pohyb.toFixed(2) + ' s, text od ' + (T.text / 1000).toFixed(2) + ' s, střih ' + T.strih.toFixed(2) + ' s');
      // still schovat, klip ukázat hned (stojí na 1. snímku); štítek MODEL je vidět celou dobu
      sec.classList.add('s1-uvod-bezi');
      if (nazev === 's1-3d') sec.classList.add('s1-film-bezi');
      ovl.hraj(0);
      // střih na still; okamzite = záloha enginu (chyba, pomalé video) nebo stisk → i štítek a nadpis hned (R2-s1.3)
      var konecJizdy = function (okamzite) { konecUvodu(); if (okamzite) textUvoduHned(ctx); };
      if (prolni) {
        // od střihu 700 ms průhlednost videa 1 → 0 (pod ním je still pokoje), posledních 200 ms drží 0, pak úklid tříd
        ovl.naCase(T.strih, function (okamzite) {
          if (okamzite) { konecJizdy(true); return; }
          sec.classList.add('s1-film-prolni');
          animuj(ctx, '.s1 .klip[data-klip="s1-3d"]', [{ opacity: 1 }, { opacity: 0, offset: 0.78 }, { opacity: 0 }],
            { duration: CAS.filmProlnutiMs + 200, delay: 0, easing: 'linear' });
        });
        ovl.naCase(T.strih + CAS.filmProlnutiMs / 1000, konecJizdy);
      } else if (T.znama) ovl.naCase(T.strih, konecJizdy);
      else {
        // délka ještě není (metadata dobíhají): střih podle skutečné délky z času videa, úklid na konci klipu nebo při stisku
        ovl.kazdySnimek(function (t) { var U = casyUvodu(ovl); if (U.znama && t + 1e-3 >= U.strih) konecUvodu(); });
        ovl.naCase(1e6, konecJizdy);
      }
      // štítek a nadpis: skryté během jízdy, od konce pohybu − 0,2 s tichý příchod (jen průhlednost, 400 ms)
      stav.uvodText = animuj(ctx, selUvodu(), { opacity: 0 }, { duration: CAS.uvodTextMs, delay: T.text, easing: K.presun }) || null;
      return true;
    },

    vstup: function (krok, ctx) {
      postav(ctx);
      var N = nastaveni(ctx), navrh = N.texty === 'navrh', foto = N.s1 === 'foto', vzdy = !foto && stav.vzdy;
      var naTalir = navrh || rozvrzeni(N) === 'na-talir';
      if (stav.pokoj) {
        // příběh 'pokoj': krok 1 talíř a půlka do karty, pak ½ ve sloupci a popis; krok 2 maso do akcentu, kruh 28 %, číslo
        if (krok === 1) {
          konecUvodu();
          animuj(ctx, '.s1 .s1-karta', [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: CAS.kartaMs, delay: CAS.karta, easing: K.prichod });
          prehrajTahy(ctx, '.s1 .s1-karta-tahy', stav.plan.karta, CAS.kresba);
          if (!navrh) {
            var ls = stav.plan.sloupec && stav.plan.sloupec[stav.plan.sloupec.length - 1];
            prehrajTahy(ctx, '.s1 .s1-pulka-tahy', stav.plan.sloupec, CAS.pulkaSl);
            text(ctx, '.s1 .s1-popis-pul', CAS.pulkaSl + (ls ? ls.start + ls.trvani : 1000) + CAS.popisPul);
          }
        }
        if (krok === 2) {
          animuj(ctx, '.s1 .s1-model-akcent', { opacity: 0 }, { duration: CAS.akcentMs, delay: CAS.akcent, easing: K.presun });
          animuj(ctx, '.s1 .s1-karta-stopa', { opacity: 0 }, { duration: 300, delay: CAS.kruh28, easing: K.presun });
          animuj(ctx, '.s1 .s1-karta-kruh', [{ strokeDashoffset: 1.01 }, { strokeDashoffset: 0 }], { duration: CAS.kruh28Ms, delay: CAS.kruh28, easing: K.kresba });
          var korP = navrh ? '.s1 .s1-navrh' : '.s1 .s1-pct', tp = casCislaPokoj(N);
          vynor(ctx, korP + ' .s1-cislo', tp);
          text(ctx, korP + ' .s1-popis', tp + CAS.popisPo);
          text(ctx, '.s1 .s1-zdroj', tp + CAS.zdrojPo);
        }
        return;
      }
      if (krok === 1) {
        konecUvodu();
        if (foto) {
          stav.zoomOd = ctx && !ctx.okamzite ? Date.now() : 0;
          animuj(ctx, '.s1 .s1-zoom', { scale: 1 }, { duration: CAS.zoomMs, delay: 0, easing: K.presun });
        }
        if (naTalir) prehrajTahy(ctx, '.s1 .s1-pulka-obraz', stav.plan.obraz, 0);
        else prehrajTahy(ctx, '.s1 .s1-pulka-tahy', stav.plan.sloupec, 0);
        if (!navrh) text(ctx, naTalir ? '.s1 .s1-pulka-popis' : '.s1 .s1-popis-pul', stav.konecPulky + CAS.popisPul);
      }
      if (krok === 2) {
        // fotka: rozjeté přiblížení z kroku 1 doběhne bez skoku (stisk ho dokončil, tady pokračuje z dopočtené hodnoty)
        if (foto && stav.zoomOd && ctx && !ctx.okamzite) {
          var p = (Date.now() - stav.zoomOd) / CAS.zoomMs;
          if (p > 0 && p < 1) animuj(ctx, '.s1 .s1-zoom', { scale: 1 + 0.025 * presunKrivka(p) }, { duration: (1 - p) * CAS.zoomMs, delay: 0, easing: 'cubic-bezier(.3, .25, .35, 1)' });
        }
        stav.zoomOd = 0;
        if (foto || vzdy) animuj(ctx, '.s1 .s1-tlum', { opacity: 0 }, { duration: CAS.akcentMs, delay: CAS.akcent, easing: K.presun });
        else animuj(ctx, '.s1 .s1-model-akcent', { opacity: 0 }, { duration: CAS.akcentMs, delay: CAS.akcent, easing: K.presun });
        if (stav.prstenec) animuj(ctx, '.s1 .s1-prstenec', [{ strokeDashoffset: 1.01 }, { strokeDashoffset: 0 }], { duration: 600, delay: 600, easing: K.kresba });
        else prehrajTahy(ctx, '.s1 .s1-kruh', stav.plan.kruh, CAS.kruh);
        // 28 % (návrh 72 %) až po „tři čtvrtiny bílkovin“ (REZIE2 R2-s1.1); mezitím nese „nechal maso“ rozsvícené maso s kroužkem
        var kor = navrh ? '.s1 .s1-navrh' : '.s1 .s1-pct', tc = casCisla(N);
        vynor(ctx, kor + ' .s1-cislo', tc);
        text(ctx, kor + ' .s1-popis', tc + CAS.popisPo);
        text(ctx, '.s1 .s1-zdroj', tc + CAS.zdrojPo);
      }
    },

    konec: function (krok, ctx) { postav(ctx); konecUvodu(); },
    reset: function () { konecUvodu(); stav.zoomOd = 0; stav.uvodText = null; },
    odchod: function () { konecUvodu(); stav.zoomOd = 0; stav.uvodText = null; },

    // pro nástroje a režim zkouška
    _info: function () { return { synteticka: stav.synteticka, konecPulky: stav.konecPulky, plan: stav.plan, ram: stav.ram, uvod: stav.uvod || null }; }
  };
})();
