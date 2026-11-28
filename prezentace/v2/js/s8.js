// s8.js — snímek 7 „Ven jde jen fotka jídla.“ (TS7). Smlouva: zdroj/sablona/sN.js, spec skládání kap. 5.3.
// Jeden krok (vstup na snímek). Konečný stav je v css/s8.css (.s8.k1), tady je jen pohyb do něj (ctx.animuj)
// a geometrie: umístění fotky na spad, tvar výřezu, cíl a dráha letu se počítají do proměnných --s8-* na sekci.
// Obraz zóny NEMOCNICE (NASTAVENI.s8obraz): 'stanice' (výchozí od 28. 11. odpoledne, DAN-s8) = 3D stanice v jídelně
// (img/s8-stanice.webp) místo fotky, se stejnou mechanikou řezu a letu; 'foto' = fotka podnosu (záloha).
//
// Rozvržení (NASTAVENI.s8rozvrzeni, režie s8.1–s8.3):
//   'zed' = hranice je pravá hrana fotky (čárkovaná linka x 1000, y 112–984); NEMOCNICE = fotka (čip vlevo nahoře,
//           řádky nemocnice 52/40 px na ztlumené fotce nad blokem štítku); VEN = pravý sloupec: výřez Ø 460 vlevo dole,
//           „Bez jména, diagnózy i štítku“ 52 px pod nadpisem, obrysový čip VEN vpravo nahoře (zrcadlo čipu NEMOCNICE:
//           stejná řádka, horní hrana verzálek y 112, pravá hrana na okraji 1792). Výřez jen talíř (miska ořezaná rámem = úlomek).
//   'pas' = pásma NEMOCNICE | VEN pod nadpisem (hranice x 1470), výřez Ø 330 ve VEN (záloha, dnešní stav s opravami).
//
// Choreografie (ms od vstupu; řeč podle kostry, 2,17 slova/s):
//   0      štítek a nadpis (příchod textu), 300 hranice se nakreslí shora dolů, 500 popisky pásem (jen 'pas')
//   3320   fotka stála 3 s beze změny i po prolnutí (bible 1.3) → linka řezu obtáhne talíř „…ořízneme“
//   3900   zbytek podnosu se ztlumí (jas 0,72, sytost 0,15), blok štítku zůstane plný            „Štítek z podnosu ořízneme,“
//   5000   výřez se JEDNÍM pohybem (posun po oblouku i měřítko řídí tentýž průběh, 900 ms) přesune ven, bez zvednutí
//                                                                                     „jméno ani diagnóza nikam neodchází.“
//   6150   „Bez jména, diagnózy i štítku“; ve 'zed' s ním čip VEN a v 6220 čip NEMOCNICE: obě zóny se pojmenují jako
//          dvojice, až výřez dosedl (REZIE2 R2-s8.1; čip NEMOCNICE tak nikdy neleží přes vybraný talíř)
//   7600   „S pacientem ji spojí nemocnice“; ve 'zed' s ním clona pod řádky (pás patří k textu)  „S pacientem fotku spojí až nemocnice…“
//   11200  „Kuchyně uvidí, co se vrací“                                               „A kuchyně poprvé uvidí…“
// Stisk během osy = engine dokončí krok (konečný stav z CSS) a jde dál. Nic se neopakuje.
(function () {
  'use strict';

  // ---------- DATA snímku (po sobotě se mění jen tady, bez renderu) ----------
  // Souřadnice v px zpracované fotky img/s7-podnos-23-11.jpg (991 × 1101, kontrola/ts7/s7_fotka.py).
  var D = window.S8 = window.S8 || {
    foto: { w: 991, h: 1101 },
    // talíř: elipsa proložená obrysem okraje (OpenCV fitEllipse) + 12 px tmavé prohlubně podnosu, aby měl výřez hranu
    talir: { cx: 437.4, cy: 413.2, rx: 407.4, ry: 376.1, uhel: -17.7 },
    // miska: obrys tmavého okraje misky po rám fotky (vpravo a dole ji ořezává fotka), +5 px ven
    miska: [[991, 681], [951, 679], [900, 679], [849, 678], [799, 677], [773, 683], [748, 699], [722, 722], [697, 743],
            [676, 762], [662, 787], [657, 830], [648, 860], [643, 891], [643, 921], [646, 952], [657, 983], [673, 1013],
            [684, 1044], [701, 1075], [711, 1101]],
    // co jde ven: 'talir' (výchozí: opravy po kritice a řeč „Ven posíláme jen výřez talíře“) | 'talir-miska' (PLAN:
    // aplikace odhaduje i polévku; pak do NAVRHY „výřez jídla“). Přepíše NASTAVENI.s8vyrez nebo ?s8vyrez= v adrese.
    vyrez: 'talir',
    stitek: { x: 219, y: 858, w: 286, h: 236 },   // HTML blok; o 4 px větší než blok zapečený v souboru
    // rozvržení: hranice (x px plátna), cíl výřezu = rámeček {x, y, w, h} px plátna (výřez se do něj vejde, zarovnaný
    // vlevo nahoru) a tvar dráhy: kubický Bézierův oblouk, řídicí body jako podíl cesty start → cíl [a1, b1, a2, b2]
    // (C1 = start + (a1·dx, b1·dy), C2 = start + (a2·dx, b2·dy)); mer = jak moc měřítko předbíhá posun (1 = stejný průběh).
    // Dráhy jsou spočítané tak, aby výřez nikdy nepřejel text (kontrola/ts7/v2/drahy.py, ověření kontrola/ts7/v2/let.mjs).
    rozvrzeni: {
      zed: { hranice: 1000, dok: { x: 1068, y: 503, w: 460, h: 432 }, draha: [0.4, 0.2, 0.1, 0.8], mer: 1 },
      pas: { hranice: 1470, dok: { x: 1502, y: 500, w: 330, h: 310 }, draha: [0.2, 0, 0.1, 2], mer: 1.3 }
    },
    // rez ≥ 3320: fotka je plně vidět až po prolnutí ze s6 (320 ms), pak 3 s beze změny (bible 1.3)
    // zony: popisky pásem jen v 'pas'. Ve 'zed' se obě zóny pojmenují jako dvojice až po dosednutí výřezu (5900):
    // ven = čip VEN spolu s „Bez jména…“ (REZIE2 R2-s8.1), nemocnice = čip NEMOCNICE o rozestup 70 ms později
    casy: { stitek: 0, nadpis: 70, hranice: 300, zony: 500, rez: 3320, tlumeni: 3900, odjezd: 5000, let: 900,
            bod1: 6150, ven: 6150, nemocnice: 6220, bod2: 7600, bod3: 11200 },
    // 'zed': část clony (scaleY od horní hrany pásu) mezi řádkem 2 a 3; ≥ 0,64, aby řádek 2 ležel na plném pásu i na 16 : 10
    clonaCast: 0.66
  };
  // obraz 'model' (NASTAVENI.s8obraz, výchozí; SESTRA-s8 28. 11.): klip s8-3d (120 f, 30 fps) se spustí s krokem.
  // Talíř z okna pavilonu H protne hranici zóny x 990 v f97 (3,2 s) ve výšce y ≈ 520 a průměru ≈ 73 px; od x 900
  // ho maska zony.py ztrácí do stránky. Výřez fotky se tam v `vyrez` ms objeví (střed x, y, průměr d px plátna)
  // a za `let` ms dosedne do cíle 'zed' (dráha = kubický oblouk jako v rozvržení, podíly cesty).
  var M3 = D.model || (D.model = {
    klip: 's8-3d', vyrez: 3300, let: 900, objev: 160, x: 1040, y: 540, d: 73, draha: [0.45, 0.25, 0.8, 0.75],
    model: 0, modelDelka: 400, stitek: 400,
    vychozi: 'stanice'       // bez klíče s8obraz (DAN-s8 28. 11. odpoledne); 'model' jen s klipem s8-3d, 'foto' = záloha
  });
  // obraz 'stanice' (výchozí; DAN-s8 28. 11. odpoledne, VIZUALY.md ř. 8): 3D stanice v jídelně místo fotky podnosu.
  // Stejná stanice jako snímek 4 (jidelna.blend, DAN-jidelna): pult v jídelně, odkrytý podnos pod telefonem na stojanu,
  // poklop vedle. Render vyroba/3d/svet/s8stanice/zaber_s8_jidelna.py ve 3× rámu fotky (2973 × 3303, průhledné pozadí),
  // geometrie je ve stejných px fotky 991 × 1101, takže dál platí celá mechanika fotky (řez, ztlumení, let do VEN).
  // talir = elipsa okraje talíře z kamery Blenderu + 5 px, listek = lísteček s kódem (zůstane v nemocnici, ztlumení ho
  // obejde), cocka = objektiv telefonu (záblesk `zablesk` ms před linkou řezu).
  var ST = D.stanice || (D.stanice = {
    obr: 'img/s8-stanice.webp',
    talir: { cx: 503.3, cy: 415.3, rx: 106.6, ry: 92.6, uhel: -0.2 },
    listek: [[438.4, 521.6], [504.9, 532.5], [495.0, 582.7], [427.3, 571.4]],
    cocka: [521.0, 140.4],
    zablesk: 500
  });

  var geo = null;

  function cislo(v) { return Math.round(v * 100) / 100; }

  // křivka cubic-bezier(x1, y1, x2, y2) jako funkce času 0–1 (pro husté klíčové snímky letu)
  function krivka(x1, y1, x2, y2) {
    function b(a1, a2, u) { return 3 * (1 - u) * (1 - u) * u * a1 + 3 * (1 - u) * u * u * a2 + u * u * u; }
    return function (t) {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      var lo = 0, hi = 1, u = t;
      for (var i = 0; i < 40; i++) { u = (lo + hi) / 2; if (b(x1, x2, u) < t) lo = u; else hi = u; }
      return b(y1, y2, u);
    };
  }
  var PRESUN = krivka(0.65, 0, 0.35, 1);    // --krivka-presun (bible kap. 7)

  // elipsa jako dva oblouky (x-axis-rotation), ve stejném smyslu jako obrys misky
  function cestaElipsy(e) {
    var u = e.uhel * Math.PI / 180, c = Math.cos(u), s = Math.sin(u);
    var ax = e.cx + e.rx * c, ay = e.cy + e.rx * s, bx = e.cx - e.rx * c, by = e.cy - e.rx * s;
    return 'M' + cislo(ax) + ' ' + cislo(ay) +
      'A' + e.rx + ' ' + e.ry + ' ' + e.uhel + ' 1 0 ' + cislo(bx) + ' ' + cislo(by) +
      'A' + e.rx + ' ' + e.ry + ' ' + e.uhel + ' 1 0 ' + cislo(ax) + ' ' + cislo(ay) + 'Z';
  }
  // hladká křivka přes body (Catmull-Rom → kubické Bézierovy úseky)
  function cestaKrivky(b) {
    var d = 'M' + b[0][0] + ' ' + b[0][1];
    for (var i = 0; i < b.length - 1; i++) {
      var p0 = b[Math.max(0, i - 1)], p1 = b[i], p2 = b[i + 1], p3 = b[Math.min(b.length - 1, i + 2)];
      d += 'C' + cislo(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + cislo(p1[1] + (p2[1] - p0[1]) / 6) + ' ' +
                 cislo(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + cislo(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + p2[0] + ' ' + p2[1];
    }
    return d;
  }
  function obrysMisky(px, py) {
    // okraj misky + uzavření po rámu fotky (dolní a pravá hrana); px, py = posun (pro box kopie ve vrstvě letu)
    px = px || 0; py = py || 0;
    var b = D.miska.map(function (q) { return [cislo(q[0] + px), cislo(q[1] + py)]; }), posl = b[b.length - 1], prvni = b[0];
    return cestaKrivky(b) + 'L' + cislo(D.foto.w + px) + ' ' + posl[1] + 'L' + cislo(D.foto.w + px) + ' ' + prvni[1] + 'Z';
  }
  // tvar výřezu (talíř, ve variantě i miska) posunutý o px, py
  function tvarVyrezu(px, py) {
    var t = D.talir, e = { cx: t.cx + px, cy: t.cy + py, rx: t.rx, ry: t.ry, uhel: t.uhel };
    return D.vyrez === 'talir' ? cestaElipsy(e) : cestaElipsy(e) + obrysMisky(px, py);
  }
  // obdélník, který opisuje tvar výřezu (px fotky)
  function obrysVyrezu() {
    var e = D.talir, u = e.uhel * Math.PI / 180;
    var hx = Math.sqrt(Math.pow(e.rx * Math.cos(u), 2) + Math.pow(e.ry * Math.sin(u), 2));
    var hy = Math.sqrt(Math.pow(e.rx * Math.sin(u), 2) + Math.pow(e.ry * Math.cos(u), 2));
    var r = { x0: e.cx - hx, y0: e.cy - hy, x1: e.cx + hx, y1: e.cy + hy };
    if (D.vyrez !== 'talir') D.miska.forEach(function (p) {
      r.x0 = Math.min(r.x0, p[0]); r.y0 = Math.min(r.y0, p[1]); r.x1 = Math.max(r.x1, p[0]); r.y1 = Math.max(r.y1, p[1]);
    });
    if (D.vyrez !== 'talir') { r.x1 = Math.max(r.x1, D.foto.w); r.y1 = Math.max(r.y1, D.foto.h); }
    return r;
  }
  function rozvrzeni(sekce) {
    var v = sekce.getAttribute('data-s8rozvrzeni') === 'zed' ? 'zed' : 'pas';
    return D.rozvrzeni[v];
  }

  // Umístění fotky do okna .spad (sahá do pruhů na 16 : 10): pokrýt okno, ukotvit vlevo (talíř je u levé hrany),
  // svisle na střed. Stejné umístění dostane kopie fotky ve vrstvě letu, takže výřez sedí na pixel.
  function spocitej(sekce, bezPresahu) {
    var ram = sekce.querySelector('.s8-ram');
    if (!ram) return null;
    var R = rozvrzeni(sekce);
    var W = bezPresahu ? 972 : (ram.offsetWidth || 972), H = bezPresahu ? 1080 : (ram.offsetHeight || 1080);
    var px = Math.max(0, W - 972), py = Math.max(0, (H - 1080) / 2);
    var F = D.foto, k = Math.max(W / F.w, H / F.h);
    var ox = 0, oy = (H - F.h * k) / 2;              // v souřadnicích okna .spad
    var vx = -px + ox, vy = -py + oy;                // tentýž bod v souřadnicích plátna
    // viditelné okno fotky v px fotky (kopie fotky ve vrstvě letu se na něj ořízne)
    var okno = { x0: 0, y0: Math.max(0, -oy / k), x1: Math.min(F.w, W / k), y1: Math.min(F.h, (H - oy) / k) };
    var r = obrysVyrezu();
    r = { x0: Math.max(r.x0, okno.x0), y0: Math.max(r.y0, okno.y0), x1: Math.min(r.x1, okno.x1), y1: Math.min(r.y1, okno.y1) };
    var b = { x: vx + r.x0 * k, y: vy + r.y0 * k, w: (r.x1 - r.x0) * k, h: (r.y1 - r.y0) * k };
    // cíl: výřez se celý vejde do rámečku R.dok, zarovnaný vlevo nahoru
    var kd = Math.min(R.dok.w / b.w, R.dok.h / b.h);
    var cil = { cx: R.dok.x + b.w * kd / 2, cy: R.dok.y + b.h * kd / 2 };
    return {
      k: k, ox: ox, oy: oy, vx: vx, vy: vy, kd: kd,
      bx: b.x + b.w / 2, by: b.y + b.h / 2,
      dx: cil.cx - (b.x + b.w / 2), dy: cil.cy - (b.y + b.h / 2),
      okno: 'inset(' + cislo(okno.y0) + 'px ' + cislo(F.w - okno.x1) + 'px ' + cislo(F.h - okno.y1) + 'px ' + cislo(okno.x0) + 'px)',
      dno: R.dok.y + b.h * kd, prava: R.dok.x + b.w * kd,
      draha: R.draha, mer: R.mer || 1,
      r: r                                           // obdélník výřezu v px fotky (jen ten nese kopie fotky ve vrstvě letu)
    };
  }
  function zapis(sekce, bezPresahu) {
    var g = spocitej(sekce, bezPresahu);
    if (!g) return;
    geo = g;
    var st = sekce.style;
    st.setProperty('--s8-k', String(g.k));
    st.setProperty('--s8-ox', cislo(g.ox) + 'px'); st.setProperty('--s8-oy', cislo(g.oy) + 'px');
    st.setProperty('--s8-vx', cislo(g.vx) + 'px'); st.setProperty('--s8-vy', cislo(g.vy) + 'px');
    st.setProperty('--s8-bx', cislo(g.bx) + 'px'); st.setProperty('--s8-by', cislo(g.by) + 'px');
    st.setProperty('--s8-dx', cislo(g.dx) + 'px'); st.setProperty('--s8-dy', cislo(g.dy) + 'px');
    st.setProperty('--s8-kd', String(Math.round(g.kd * 10000) / 10000));
    st.setProperty('--s8-okno', g.okno);
    // kopie fotky ve vrstvě letu má box jen v obdélníku výřezu (menší vrstva, nic mimo plátno); tvar posunutý do něj
    st.setProperty('--s8-rx0', cislo(g.r.x0) + 'px'); st.setProperty('--s8-ry0', cislo(g.r.y0) + 'px');
    st.setProperty('--s8-rw', cislo(g.r.x1 - g.r.x0) + 'px'); st.setProperty('--s8-rh', cislo(g.r.y1 - g.r.y0) + 'px');
    st.setProperty('--s8-tvar-vyrez', 'path("' + tvarVyrezu(-g.r.x0, -g.r.y0) + '")');
    // 'pas': řádek „Bez jména…“ stojí 32 px pod výřezem v cíli (horní hrana verzálek), ať je výřez jakkoli vysoký
    st.setProperty('--s8-bod1-y', cislo(g.dno + 32 - 8.2) + 'px');
  }

  // Dráha letu: posun po kubickém oblouku a měřítko řídí jediný průběh p = presun(t) (režie s8.2: „jedním pohybem,
  // měřítko i posun na stejné křivce, oblouk dovolen“). Husté klíčové snímky (lineárně mezi nimi), konec = stav v CSS.
  function klicoveLetu(g, n, zvednuti, podil) {
    var a = g.draha || [0.3, 0.3, 0.7, 1], dx = g.dx, dy = g.dy;
    var c1 = [a[0] * dx, a[1] * dy], c2 = [a[2] * dx, a[3] * dy];
    var x = [], y = [], s = [];
    var s0 = zvednuti ? 1.02 : 1;
    if (zvednuti) {           // varianta B: 250 ms zvednutí (měřítko 1 → 1,02, stín), pak let
      x.push({ transform: 'translateX(0px)', offset: 0 });
      y.push({ transform: 'translateY(0px)', offset: 0 });
      s.push({ transform: 'scale(1)', offset: 0, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
    for (var i = 0; i < n; i++) {
      var t = i / n, p = PRESUN(t), q = 1 - p;
      var bx = 3 * q * q * p * c1[0] + 3 * q * p * p * c2[0] + p * p * p * dx;
      var by = 3 * q * q * p * c1[1] + 3 * q * p * p * c2[1] + p * p * p * dy;
      var ps = 1 - Math.pow(1 - p, g.mer || 1);
      var off = zvednuti ? podil + t * (1 - podil) : t;
      x.push({ transform: 'translateX(' + cislo(bx) + 'px)', offset: off });
      y.push({ transform: 'translateY(' + cislo(by) + 'px)', offset: off });
      s.push({ transform: 'scale(' + (Math.round((s0 + (g.kd - s0) * ps) * 100000) / 100000) + ')', offset: off });
    }
    return { x: x, y: y, s: s };
  }

  // 'model': výřez se objeví na hranici (M3.x, M3.y) velký jako talíř v modelu (M3.d) a jedním pohybem (posun po
  // oblouku i měřítko na tomtéž průběhu; náběh s rychlostí letu z modelu, doběh do klidu) dosedne do cíle. Konec = CSS.
  var DOJEZD = krivka(0.3, 0.45, 0.3, 1);
  function klicoveVen(g, n, v) {
    var bw = (g.r.x1 - g.r.x0) * g.k;
    var x0 = v.x - g.bx, y0 = v.y - g.by, s0 = v.d / Math.max(1, bw);
    var DX = g.dx - x0, DY = g.dy - y0, a = v.draha || [0.3, 0.3, 0.7, 0.7];
    var x = [], y = [], s = [];
    for (var i = 0; i < n; i++) {
      var t = i / n, p = DOJEZD(t), q = 1 - p;
      var bx = 3 * q * q * p * a[0] * DX + 3 * q * p * p * a[2] * DX + p * p * p * DX;
      var by = 3 * q * q * p * a[1] * DY + 3 * q * p * p * a[3] * DY + p * p * p * DY;
      x.push({ transform: 'translateX(' + cislo(x0 + bx) + 'px)', offset: t });
      y.push({ transform: 'translateY(' + cislo(y0 + by) + 'px)', offset: t });
      s.push({ transform: 'scale(' + (Math.round((s0 + (g.kd - s0) * p) * 100000) / 100000) + ')', offset: t });
    }
    return { x: x, y: y, s: s };
  }

  // ---------- obraz 'stanice' ----------
  var SVGNS = 'http://www.w3.org/2000/svg';
  function cestaMnohouhelniku(b) {
    return 'M' + b.map(function (q) { return cislo(q[0]) + ' ' + cislo(q[1]); }).join('L') + 'Z';
  }
  // mnohoúhelník rozšířený od těžiště o d px (lísteček je skoro obdélník)
  function rozsir(b, d) {
    var cx = 0, cy = 0;
    b.forEach(function (q) { cx += q[0] / b.length; cy += q[1] / b.length; });
    return b.map(function (q) {
      var dx = q[0] - cx, dy = q[1] - cy, l = Math.sqrt(dx * dx + dy * dy) || 1;
      return [q[0] + dx / l * d * 1.41, q[1] + dy / l * d * 1.41];
    });
  }
  // kužel záběru: od čočky k tečnám elipsy talíře a po vzdálenější straně okraje zpět (jeden obrys, bez díry)
  function cestaKuzele() {
    var e = ST.talir, u = e.uhel * Math.PI / 180, c = Math.cos(u), s = Math.sin(u), o = ST.cocka, N = 120, b = [];
    for (var i = 0; i < N; i++) {
      var t = i / N * 2 * Math.PI, ex = e.rx * Math.cos(t), ey = e.ry * Math.sin(t);
      b.push([e.cx + ex * c - ey * s, e.cy + ex * s + ey * c]);
    }
    var uh = b.map(function (q) { return Math.atan2(q[1] - o[1], q[0] - o[0]); });
    var iMin = 0, iMax = 0;
    uh.forEach(function (a, i) { if (a < uh[iMin]) iMin = i; if (a > uh[iMax]) iMax = i; });
    function oblouk(krok) {
      var r = [], i = iMin;
      for (var k = 0; k <= N; k++) { r.push(b[i]); if (i === iMax) break; i = (i + krok + N) % N; }
      return r;
    }
    function vzd(r) { var v = 0; r.forEach(function (q) { v += Math.hypot(q[0] - o[0], q[1] - o[1]); }); return v / r.length; }
    var a1 = oblouk(1), a2 = oblouk(-1);
    return cestaMnohouhelniku([o].concat(vzd(a1) > vzd(a2) ? a1 : a2));
  }
  function pripravStanici(ctx) {
    // render stanice místo fotky podnosu (fotka zůstává v HTML jako záloha 'foto')
    ctx.$$('.s8-foto, .s8-vyrez').forEach(function (i) { if (i.getAttribute('src') !== ST.obr) i.setAttribute('src', ST.obr); });
    // ztlumená kopie má díru na lísteček: lísteček s kódem zůstane plný, zůstává v nemocnici
    var tl = ctx.$('.s8-tlumena');
    if (tl) tl.style.clipPath = 'path(evenodd, "M0 0H' + D.foto.w + 'V' + D.foto.h + 'H0Z' + cestaMnohouhelniku(rozsir(ST.listek, 3)) + '")';
    var svg = ctx.$('.s8-stopa');
    if (!svg || svg.querySelector('.s8-listek')) return;
    // kužel záběru a záblesk kamery (jen průchod, konečný stav = nic), obrys lístečku (konečný stav, s řádkem nemocnice)
    var kuzel = document.createElementNS(SVGNS, 'path');
    kuzel.setAttribute('class', 's8-kuzel');
    kuzel.setAttribute('d', cestaKuzele());
    svg.insertBefore(kuzel, svg.firstChild);
    var li = document.createElementNS(SVGNS, 'path');
    li.setAttribute('class', 's8-listek');
    li.setAttribute('d', cestaMnohouhelniku(rozsir(ST.listek, 9)));
    svg.appendChild(li);
    var zab = document.createElementNS(SVGNS, 'g');
    zab.setAttribute('class', 's8-zablesk');
    [[44, 's8-zablesk-zare'], [12, 's8-zablesk-jadro']].forEach(function (k) {
      var c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('cx', ST.cocka[0]); c.setAttribute('cy', ST.cocka[1]); c.setAttribute('r', k[0]);
      c.setAttribute('class', k[1]);
      zab.appendChild(c);
    });
    svg.appendChild(zab);
  }

  (window.SNIMKY = window.SNIMKY || {}).s8 = {
    kroky: 1,
    media: [],

    pripravit: function (ctx) {
      var sekce = ctx.sekce, n = ctx.nastaveni || {};
      var q = (location.search.match(/[?&]s8vyrez=([a-z-]+)/) || [])[1];
      if (n.s8vyrez === 'talir' || n.s8vyrez === 'talir-miska') D.vyrez = n.s8vyrez;
      if (q === 'talir' || q === 'talir-miska') D.vyrez = q;
      var zed = n.s8rozvrzeni === 'zed';
      // ve 'zed' jde ven jen talíř: miska je v cíli useknutá rovnými hranami rámu fotky a čte se jako úlomek
      // (kontrolor s8, bod 6). Varianta 'talir-miska' platí jen v 'pas'.
      if (zed && D.vyrez !== 'talir') { ctx.log('s8: s8vyrez ' + D.vyrez + ' platí jen v rozvržení pas, ve zed talir'); D.vyrez = 'talir'; }
      sekce.setAttribute('data-s8rozvrzeni', zed ? 'zed' : 'pas');
      sekce.setAttribute('data-s8vyrez', D.vyrez);
      // ve 'zed' leží řádky nemocnice na místě talíře: díra v barvě pozadí by jim vzala kontrast, platí jen obrys
      sekce.setAttribute('data-s8stopa', n.s8stopa === 'dira' && !zed ? 'dira' : 'obrys');
      sekce.setAttribute('data-s8pohyb', n.s8pohyb === 'zvednuti' ? 'zvednuti' : 'posun');
      // obraz zóny NEMOCNICE: 'stanice' = 3D stanice v jídelně (výchozí, když klíč chybí; DAN-s8 28. 11. odpoledne),
      // 'model' = 3D areál FNUSA s klipem s8-3d (jen když je klip ve fragmentu), 'foto' = fotka podnosu se štítkem (záloha).
      var obraz = n.s8obraz || M3.vychozi;
      if (obraz !== 'model' && obraz !== 'foto') obraz = 'stanice';
      if (obraz === 'model' && (!zed || !sekce.querySelector('video.klip[data-klip="' + M3.klip + '"]'))) {
        ctx.log('s8: s8obraz model jen v rozvržení zed s klipem ' + M3.klip + ', beru stanici'); obraz = 'stanice';
      }
      if (obraz === 'stanice' && !zed) { ctx.log('s8: s8obraz stanice jen v rozvržení zed, beru foto'); obraz = 'foto'; }
      sekce.setAttribute('data-s8obraz', obraz);
      if (!D._talirFoto) D._talirFoto = D.talir;
      D.talir = obraz === 'stanice' ? ST.talir : D._talirFoto;
      if (obraz === 'stanice') pripravStanici(ctx);

      var talir = cestaElipsy(D.talir), miska = obrysMisky();
      var tvar = D.vyrez === 'talir' ? talir : talir + miska;
      sekce.style.setProperty('--s8-tvar', 'path("' + tvar + '")');
      ctx.$$('.s8-dira-tvar, .s8-dira-vypln, .s8-dira-stin').forEach(function (el) { el.setAttribute('d', tvar); });
      var stin = ctx.$('.s8-stin-tvar'); if (stin) stin.setAttribute('d', tvar);
      var rt = ctx.$('.s8-rez-talir'); if (rt) rt.setAttribute('d', talir);
      var rm = ctx.$('.s8-rez-miska');
      if (rm) { if (D.vyrez === 'talir') rm.remove(); else rm.setAttribute('d', cestaKrivky(D.miska)); }

      var s = D.stitek;
      if (s) {
        sekce.style.setProperty('--s8-blok-x', s.x + 'px'); sekce.style.setProperty('--s8-blok-y', s.y + 'px');
        sekce.style.setProperty('--s8-blok-w', s.w + 'px'); sekce.style.setProperty('--s8-blok-h', s.h + 'px');
      }

      zapis(sekce);
      // okno .spad mění velikost s přesahem (16 : 10, celá obrazovka): přepočítat umístění fotky a cíl letu
      if (window.ResizeObserver && !sekce._s7Hlidac) {
        var ram = sekce.querySelector('.s8-ram');
        sekce._s7Hlidac = new ResizeObserver(function () { zapis(sekce); });
        if (ram) sekce._s7Hlidac.observe(ram);
      }
      // tisk do PDF: plátno je bez přesahu (tisk.css), takže geometrie pro 972 × 1080; po tisku zpět podle okna
      if (!sekce._s7Tisk) {
        sekce._s7Tisk = true;
        window.addEventListener('beforeprint', function () { zapis(sekce, true); });
        window.addEventListener('afterprint', function () { zapis(sekce); });
      }
      // dekódovat fotku předem, aby první snímek letu nečekal
      ctx.$$('img').forEach(function (i) { if (i.decode) i.decode().catch(function () {}); });
      ctx.log('s8 pripraveno: rozvrzeni ' + sekce.getAttribute('data-s8rozvrzeni') + ', vyrez ' + D.vyrez +
        ', stopa ' + sekce.getAttribute('data-s8stopa') + ', pohyb ' + sekce.getAttribute('data-s8pohyb'));
    },

    vstup: function (krok, ctx) {
      if (krok !== 1) return;
      var K = ctx.K, T = D.casy, sekce = ctx.sekce;
      var zed = sekce.getAttribute('data-s8rozvrzeni') === 'zed';
      var model = sekce.getAttribute('data-s8obraz') === 'model';
      zapis(sekce);              // snímek je teď vidět: změřit skutečné okno .spad (při pripravit mohl být skrytý)

      if (model) {
        // 3D areál: klip s krokem, jednou; obal se prolne ze stránky (první snímek videa), konec = konec klipu (engine)
        ctx.animuj('.s8 .s8-model', K.prolnuti, { delay: M3.model, duration: M3.modelDelka, easing: K.presun });
        ctx.video(M3.klip).hraj(M3.model);
        ctx.animuj('.s8 .s8-model-stitek', K.textPrichod, { delay: M3.stitek });
      }
      if (sekce.getAttribute('data-s8obraz') === 'stanice') {
        // 3D stanice: štítek MODEL; kamera nad podnosem blikne (kužel záběru a záblesk) těsně před linkou řezu kolem talíře
        ctx.animuj('.s8 .s8-model-stitek', K.textPrichod, { delay: M3.stitek });
        var tz = Math.max(0, T.rez - ST.zablesk);
        ctx.animuj('.s8 .s8-zablesk', [{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 0 }],
          { delay: tz, duration: 560, easing: 'linear' });
        ctx.animuj('.s8 .s8-kuzel', [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }],
          { delay: tz, duration: 1000, easing: 'linear' });
        // lísteček s kódem zůstane v nemocnici: obrys přijde s řádkem „S pacientem ji spojí nemocnice / podle kódu podnosu“
        ctx.animuj('.s8 .s8-listek', K.prolnuti, { delay: T.bod2, duration: K.d.text, easing: K.prichod });
      }

      // 0 ms: štítek a nadpis, pak se nakreslí hranice; ve 'pas' přijdou popisky pásem v 500 ms
      ctx.animuj('.s8 .s8-stitek', K.textPrichod, { delay: T.stitek });
      ctx.animuj('.s8 .s8-nadpis', K.textPrichod, { delay: T.nadpis });
      ctx.animuj('.s8 .s8-hranice', [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }],
        { delay: T.hranice, duration: K.d.linka, easing: K.kresba });
      if (zed) {
        // R2-s8.1: VEN až s „Bez jména…“ po dosednutí výřezu, jako dvojice s čipem NEMOCNICE (níže, casy.nemocnice).
        // Do té doby nese pravý sloupec jen nadpis a hranici (žádný osamocený čip). Náhrada bod1 pro starší window.S8.
        ctx.animuj('.s8 .s8-zona-ven', K.textPrichod, { delay: T.ven != null ? T.ven : T.bod1 });
      } else {
        ctx.animuj('.s8 .s8-zona', K.textPrichod, { delay: T.zony, stagger: K.d.rozestup });
      }

      // ≥ 3 s: linka řezu obtáhne talíř, ve variantě i misku (fotka do té doby stála beze změny)
      if (!model) ctx.kresli('.s8 .s8-rez', { delay: T.rez, duration: 700, stagger: 150 });
      // ztlumení zbytku podnosu (statický filtr na druhé kopii fotky, animuje se jen opacity)
      if (!model) ctx.animuj('.s8 .s8-tlumena', K.prolnuti, { delay: T.tlumeni, duration: K.d.ztlumeni, easing: K.presun });
      if (model) {
        // čip NEMOCNICE nad modelem jako dvojice s VEN (beze změny času); řádek nemocnice stojí na stránce pod modelem
        ctx.animuj('.s8 .s8-zona-nem', K.textPrichod, { delay: T.nemocnice });
      } else if (zed) {
        // fotka je teď nemocnice. Čip NEMOCNICE přijde až po dosednutí výřezu (do té doby by ležel přes vybraný talíř),
        // clona pod řádky nemocnice až s prvním řádkem (sama by se četla jako chyba expozice; ztlumení zůstává 0,72 / 0,15)
        ctx.animuj('.s8 .s8-zona-nem', K.textPrichod, { delay: T.nemocnice });
        // clona kryje jen pás řádku 2 (px fotky 470–737; dřív scaleY 0,66 do příchodu řádku 3) a přijde s ním.
        // Řádek 3 (kuchyně) je od 28. 11. na snímku 7 „Každé číslo má adresáta.“ Konec = stav v CSS.
        ctx.animuj('.s8 .s8-clona', K.prolnuti, { delay: T.bod2, duration: K.d.text, easing: K.prichod });
      }

      // odjezd výřezu přes hranici: jeden pohyb po oblouku (A); varianta B nejdřív zvedne výřez o 2 % se stínem
      var zvednuti = sekce.getAttribute('data-s8pohyb') === 'zvednuti';
      if (geo && model) {
        // výřez fotky převezme talíř z modelu na hranici x 1000 (do té doby není vidět), FOTO štítek přijde s dosednutím
        var kv = klicoveVen(geo, 36, M3);
        var ov = { delay: M3.vyrez, duration: M3.let, easing: 'linear' };
        ctx.animuj('.s8 .s8-let', kv.x, ov);
        ctx.animuj('.s8 .s8-let-y', kv.y, ov);
        ctx.animuj('.s8 .s8-let-s', kv.s, ov);
        ctx.animuj('.s8 .s8-let-y', [{ opacity: 0 }, { opacity: 1 }], { delay: M3.vyrez, duration: M3.objev, easing: 'linear' });
        ctx.animuj('.s8 .s8-svet', K.textPrichod, { delay: M3.vyrez + M3.let });
      } else if (geo) {
        var delka = T.let + (zvednuti ? 250 : 0);
        var kf = klicoveLetu(geo, 36, zvednuti, 250 / delka);
        var o = { delay: T.odjezd, duration: delka, easing: 'linear' };
        ctx.animuj('.s8 .s8-let', kf.x, o);
        ctx.animuj('.s8 .s8-let-y', kf.y, o);
        ctx.animuj('.s8 .s8-let-s', kf.s, o);
        if (zvednuti) {
          // stín naroste se zvednutím a při dosednutí zmizí (fotka v klidu stín nemá, bible kap. 1)
          ctx.animuj('.s8 .s8-stin', [
            { opacity: 0, offset: 0 }, { opacity: 1, offset: 250 / (delka + 220) },
            { opacity: 1, offset: delka / (delka + 220) }, { opacity: 0, offset: 1 }
          ], { delay: T.odjezd, duration: delka + 220, easing: 'linear' });
        }
      }
      // stopa: linka řezu zeslábne na obrys (A), nebo zmizí a zůstane díra (B)
      var start = T.odjezd + (zvednuti ? 250 : 0);
      if (!model) {
        ctx.animuj('.s8 .s8-rez', { opacity: 1 }, { delay: start + 300, duration: 600, easing: K.presun });
        ctx.animuj('.s8 .s8-dira', K.prolnuti, { delay: start + 150, duration: 450, easing: K.presun });
      }

      // řádky týmu podle řeči
      ctx.animuj('.s8 .s8-bod1', K.textPrichod, { delay: T.bod1 });
      ctx.animuj('.s8 .s8-bod2', K.textPrichod, { delay: T.bod2 });
    },

    konec: function (krok, ctx) { zapis(ctx.sekce); },
    reset: function (ctx) { /* nic: všechny změny jsou ve třídě k1 a v animacích */ },
    odchod: function (ctx) { /* nic: animace dokončí engine */ }
  };
})();
