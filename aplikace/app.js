/* Dosyta · aplikace (vanilla JS, bez knihoven a bez build kroku).
   Upozornění, vzorce, doporučení a souhrny počítají pravidla v tomhle souboru, ne jazykový model.
   Do Clauda jde jen fotka jídla a složky z jídelníčku. Uložené jídlo (kód z lístečku a čísla, bez fotky) pošle
   prohlížeč na server Dosyty a ten ho zapíše do FHIR serveru nemocnice (InterSystems IRIS, integrace/README.md).
   Obrazovka NIS čte z IRIS přes server. Bez serveru (statický web) zůstává všechno v prohlížeči. */
(function () {
  'use strict';
  const D = window.DOSYTA_DATA;

  /* ================================================================ pomocné */
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
  const cislo = (n, des = 0) => Number(n).toLocaleString('cs-CZ', { minimumFractionDigits: des, maximumFractionDigits: des });
  const proc = x => Math.round(x * 100);
  const omez = (x, a, b) => Math.min(b, Math.max(a, x));
  const soucet = (pole, k) => pole.reduce((a, x) => a + (k ? x[k] : x), 0);
  const prumer = pole => (pole.length ? soucet(pole) / pole.length : 0);
  const tvar = (n, jeden, dva, pet) => (n === 1 ? jeden : n >= 2 && n <= 4 ? dva : pet);
  const DEN_MS = 864e5;
  const DNY = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];
  const NAZVY = { snidane: 'Snídaně', obed: 'Oběd', svacina: 'Svačina', vecere: 'Večeře', sipping: 'Mezi jídly' };
  const PORADI = ['snidane', 'obed', 'svacina', 'sipping', 'vecere'];
  const CAS = { snidane: [7, 30], obed: [11, 45], svacina: [14, 30], sipping: [15, 30], vecere: [17, 30] };
  const HLAVNI_JIDLA = ['snidane', 'obed', 'vecere'];
  const snizenyPohyb = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function hash01(text) {
    let x = 2166136261;
    for (let i = 0; i < text.length; i++) { x ^= text.charCodeAt(i); x = Math.imul(x, 16777619); }
    return ((x >>> 0) % 10000) / 10000;
  }
  const dvojmistne = n => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const isoDen = d => `${d.getFullYear()}-${dvojmistne(d.getMonth() + 1)}-${dvojmistne(d.getDate())}`;
  function isoCas(d) {
    const o = -d.getTimezoneOffset();
    return `${isoDen(d)}T${dvojmistne(d.getHours())}:${dvojmistne(d.getMinutes())}:${dvojmistne(d.getSeconds())}` +
      `${o >= 0 ? '+' : '-'}${dvojmistne(o / 60)}:${dvojmistne(o % 60)}`;
  }
  const datumKratce = d => `${d.getDate()}. ${d.getMonth() + 1}.`;
  const casText = iso => { const d = new Date(iso); return `${d.getHours()}:${dvojmistne(d.getMinutes())}`; };

  /* sedm dní: 0 = před 6 dny … 6 = dnes */
  function okno() {
    const dnes = new Date();
    dnes.setHours(12, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(dnes.getTime() - (6 - i) * DEN_MS);
      const popis = i === 6 ? 'dnes' : i === 5 ? 'včera' : `${DNY[d.getDay()]} ${datumKratce(d)}`;
      return { i, datum: d, iso: isoDen(d), popis, kratce: DNY[d.getDay()], datumText: datumKratce(d) };
    });
  }

  /* ================================================================ úložiště (jen v tomto prohlížeči) */
  const KLIC_ULOZISTE = 'dosyta.zaznamy.v1';
  const Uloziste = {
    nacti() {
      try {
        const z = JSON.parse(localStorage.getItem(KLIC_ULOZISTE) || '[]');
        return Array.isArray(z) ? z : [];
      } catch (e) { return []; }
    },
    uloz(zaznamy) {
      try { localStorage.setItem(KLIC_ULOZISTE, JSON.stringify(zaznamy)); return true; } catch (e) { return false; }
    },
  };

  /* ================================================================ pacient: jídla po dnech */
  function dilProfilu(p, d, sl, kdy) {
    let zaklad = 0.9;
    const typ = {}, chut = {};
    for (const krok of p.profil) {
      if (krok.od > d) continue;
      if (krok.zaklad != null) zaklad = krok.zaklad;
      Object.assign(typ, krok.typ || {});
      Object.assign(chut, krok.chut || {});
    }
    const shody = sl.chut.filter(c => c in chut).map(c => chut[c]);
    let dil = shody.length ? prumer(shody) : sl.typ in typ ? typ[sl.typ] : zaklad;
    dil *= p.nasobek ? p.nasobek[d] : 1;
    dil += (hash01(`${p.id}|${d}|${kdy}|${sl.id}`) - 0.5) * 0.14;
    return Math.round(omez(dil, 0, 1) * 20) / 20;
  }

  function slozkaSDilem(sl, dil) {
    const sn = sl.nalozeno_g * dil;
    return { ...sl, chut: sl.chut || [], podil_snedeno: dil, snedeno_g: sn, zbylo_g: sl.nalozeno_g - sn,
      kcal_snedeno: sl.kcal * dil, bilkoviny_snedeno_g: sl.bilkoviny_g * dil };
  }

  function spocitejJidlo(j) {
    const s = j.slozky;
    j.kcal = soucet(s, 'kcal');
    j.bilkoviny_g = soucet(s, 'bilkoviny_g');
    j.nalozeno_g = soucet(s, 'nalozeno_g');
    if (j.stav === 'zmereno') {
      j.kcal_snedeno = soucet(s, 'kcal_snedeno');
      j.bilkoviny_snedeno_g = soucet(s, 'bilkoviny_snedeno_g');
      j.zbylo_g = soucet(s, 'zbylo_g');
      j.podil_kcal = j.kcal ? j.kcal_snedeno / j.kcal : 0;
    }
    return j;
  }

  function jidloZeZaznamu(z) {
    return spocitejJidlo({ kdy: z.kdy, nazev: z.nazev, stav: 'zmereno', zdroj: 'dosyta', rezim: z.rezim, foto: z.foto,
      pred: z.pred, cas: z.cas, vaha_g: z.vaha_g, kontrola: z.kontrola, slozky: z.slozky.map(s => ({ ...s, chut: s.chut || [] })) });
  }

  function sestavPacienta(p, dny, zaznamy) {
    const cil_kcal = Math.round((27 * p.kg) / 10) * 10;
    const cil_b = Math.round(p.kg);
    const ceka = new Set((p.ceka || []).map(([d, k]) => `${d}|${k}`));
    const dnyPac = dny.map(den => {
      const menu = D.JIDELNICEK[den.i];
      const jidla = [];
      for (const kdy of ['snidane', 'obed', 'svacina', 'vecere']) {
        const m = menu[kdy];
        if (ceka.has(`${den.i}|${kdy}`)) {
          jidla.push(spocitejJidlo({ kdy, nazev: m.nazev, stav: 'ceka', zdroj: 'ukazka', slozky: m.slozky.map(s => ({ ...s })) }));
        } else {
          jidla.push(spocitejJidlo({ kdy, nazev: m.nazev, puvod: m.puvod, stav: 'zmereno', zdroj: 'ukazka',
            slozky: m.slozky.map(sl => slozkaSDilem(sl, dilProfilu(p, den.i, sl, kdy))) }));
        }
      }
      if (p.sipping && den.i >= p.sipping.od) {
        const v = p.sipping.vypito[den.i - p.sipping.od];
        const sl = { id: 'sipping', nazev: D.SIPPING.nazev, typ: 'sipping', nalozeno_g: 200, kcal: D.SIPPING.kcal,
          bilkoviny_g: D.SIPPING.bilkoviny_g, chut: [] };
        jidla.push(spocitejJidlo({ kdy: 'sipping', nazev: D.SIPPING.nazev, stav: 'zmereno', zdroj: 'ukazka',
          slozky: [slozkaSDilem(sl, v == null ? 0.5 : v)] }));
      }
      return { ...den, jidla };
    });

    /* záznamy ze snímání přepíšou jídlo v daném dni (pozdější vyhrává) */
    for (const z of zaznamy) {
      if (z.pacient !== p.id) continue;
      const den = dnyPac.find(d => d.iso === z.den);
      if (!den) continue;
      const i = den.jidla.findIndex(j => j.kdy === z.kdy);
      if (i >= 0) den.jidla[i] = jidloZeZaznamu(z); else den.jidla.push(jidloZeZaznamu(z));
    }

    for (const den of dnyPac) {
      den.jidla.sort((a, b) => PORADI.indexOf(a.kdy) - PORADI.indexOf(b.kdy));
      const zm = den.jidla.filter(j => j.stav === 'zmereno');
      den.kcal = soucet(zm, 'kcal_snedeno');
      den.b = soucet(zm, 'bilkoviny_snedeno_g');
      den.pctE = den.kcal / cil_kcal;
      den.pctB = den.b / cil_b;
      den.ceka = den.jidla.filter(j => j.stav === 'ceka').map(j => j.kdy);
      const splneno = proc(Math.min(den.pctE, den.pctB)) >= 75;   /* zaokrouhleně, ať sedí s čísly na obrazovce */
      /* neznámé jídlo se počítá jako neznámé, ne jako nula: samo nespustí upozornění */
      den.stav = splneno ? 'ok' : den.ceka.length ? 'nezname' : 'pod';
    }
    return { ...p, cil_kcal, cil_b, dny: dnyPac };
  }

  /* ================================================================ pravidla */
  function slozkyDne(den, typy) {
    const vysl = [];
    for (const j of den.jidla) {
      if (j.stav !== 'zmereno' || j.kdy === 'sipping') continue;
      for (const s of j.slozky) if (!typy || typy.includes(s.typ)) vysl.push(s);
    }
    return vysl;
  }

  /* kolik dní po sobě (od dneška zpět) platí podmínka; dny bez daných složek se přeskočí */
  function seriePodle(dny, typy, podminka) {
    let n = 0;
    for (let i = dny.length - 1; i >= 0; i--) {
      const sl = slozkyDne(dny[i], typy);
      if (!sl.length) continue;
      if (podminka(prumer(sl.map(s => s.podil_snedeno)), dny[i])) n++; else break;
    }
    return n;
  }

  function vyhodnot(pac) {
    const dny = pac.dny;
    const upozorneni = [], vzorce = [], doporuceni = [];

    /* dny po sobě pod 75 % cíle (protokol EFFORT) */
    let serie = 0;
    for (let i = dny.length - 1; i >= 0; i--) {
      if (dny[i].stav === 'nezname') continue;
      if (dny[i].stav === 'pod') serie++; else break;
    }
    if (serie >= 5) upozorneni.push({ uroven: 'vysoka', text: `${serie}. den pod 75 % cíle`, dodatek: 'nutriční terapeut (protokol EFFORT)', kratce: 'nutriční terapeut' });
    else if (serie >= 2) upozorneni.push({ uroven: 'stredni', text: `${serie}. den pod 75 % cíle` });

    /* pod polovinou porce od včerejška (zadání FNUSA: podruhé → upozornění) */
    const malo = [];
    for (const den of dny.slice(-2)) {
      for (const j of den.jidla) if (j.stav === 'zmereno' && HLAVNI_JIDLA.includes(j.kdy) && j.podil_kcal < 0.5) malo.push(j);
    }
    if (malo.length >= 2) {
      upozorneni.push({ uroven: 'vysoka', text: malo.length === 2 ? 'Podruhé pod polovinou porce' : `${malo.length}× pod polovinou porce od včera` });
    }

    /* náhlý propad proti vlastnímu průměru */
    const zname = dny.filter(d => d.stav !== 'nezname');
    const posledni = zname[zname.length - 1];
    const drive = zname.slice(0, -2);
    let propad = null;
    if (posledni && drive.length >= 2) {
      const pr = prumer(drive.map(d => d.pctE));
      if (pr >= 0.6 && posledni.pctE < 0.7 * pr) {
        propad = { prumer: pr, posledni: posledni.pctE };
        upozorneni.push({ uroven: 'stredni', text: 'Náhlý propad příjmu', dodatek: `${proc(posledni.pctE)}\u00a0% cíle proti průměru ${proc(pr)}\u00a0%` });
      }
    }

    /* trend: poslední 3 dny proti 3 předchozím */
    const e = zname.map(d => d.pctE);
    let trend = 0;
    if (e.length >= 5) {
      const rozdil = prumer(e.slice(-3)) - prumer(e.slice(-6, -3));
      trend = rozdil > 0.08 ? 1 : rozdil < -0.08 ? -1 : 0;
    }

    /* vzorce z talířů */
    const dnyVse = seriePodle(dny, null, x => x < 0.55);
    const dnyMasa = dnyVse >= 2 ? 0 : seriePodle(dny, ['maso'], x => x < 0.6);   /* nechá aspoň 40 % masa */   /* kdo nechává všechno, nechává i maso */
    const prilohaPrumer = prumer(dny.slice(-3).flatMap(d => slozkyDne(d, ['priloha'])).map(s => s.podil_snedeno));
    const masoPrumer = prumer(dny.slice(-3).flatMap(d => slozkyDne(d, ['maso'])).map(s => s.podil_snedeno));
    if (dnyMasa >= 2) vzorce.push({ klic: 'maso', zle: true, text: `Nechává maso ${dnyMasa} ${tvar(dnyMasa, 'den', 'dny', 'dní')} po sobě` });
    const dnyPrilohy = seriePodle(dny, ['priloha'], x => x <= 0.6 && x >= 0.2);
    if (dnyPrilohy >= 2 && masoPrumer >= 0.7) vzorce.push({ klic: 'priloha', zle: false, text: `Přílohu nechává napůl ${dnyPrilohy} ${tvar(dnyPrilohy, 'den', 'dny', 'dní')}` });
    if (dnyVse >= 2) vzorce.push({ klic: 'vse', zle: true, text: `Nechává většinu jídla ${dnyVse} ${tvar(dnyVse, 'den', 'dny', 'dní')} po sobě` });

    /* profil chutí: co sní a co nechává (podle všech změřených talířů) */
    const podleChuti = {};
    for (const den of dny) for (const s of slozkyDne(den, null)) {
      for (const c of s.chut || []) {
        if (c === 'nápoj') continue;
        (podleChuti[c] = podleChuti[c] || []).push(s.podil_snedeno);
      }
    }
    const chute = Object.entries(podleChuti).map(([c, v]) => ({ chut: c, dil: prumer(v), n: v.length }));
    const celkemDil = prumer(dny.flatMap(d => slozkyDne(d, null)).map(s => s.podil_snedeno));
    let sni = chute.filter(c => c.n >= 2 && c.dil >= 0.75).sort((a, b) => b.dil - a.dil || b.n - a.n).slice(0, 4);
    if (!sni.length) sni = chute.filter(c => c.dil >= 0.6).sort((a, b) => b.dil - a.dil || b.n - a.n).slice(0, 3);
    const nechava = chute.filter(c => c.n >= 2 && c.dil <= 0.4).sort((a, b) => a.dil - b.dil || b.n - a.n).slice(0, 4);

    let stejne = null;
    if (!dnyMasa || dnyMasa < 2) {
      const kandidati = chute.filter(c => c.n >= 2 && c.dil < 0.3 && celkemDil >= 0.6).sort((a, b) => a.dil - b.dil);
      if (kandidati.length) {
        stejne = kandidati[0];
        vzorce.push({ klic: 'stejne', zle: true, text: `${velke(stejne.chut)}: nechá pokaždé (${stejne.n}× za týden)` });
      }
    }

    const sipping = dny.flatMap(d => d.jidla.filter(j => j.kdy === 'sipping' && j.stav === 'zmereno'));
    const sippingDil = sipping.length ? prumer(sipping.map(j => j.slozky[0].podil_snedeno)) : null;
    if (sippingDil != null && sippingDil < 0.5) vzorce.push({ klic: 'sipping', zle: true, text: `Sipping vypije jen ${proc(sippingDil)}\u00a0%` });

    const posledniTri = zname.slice(-3);
    const jiDobre = posledniTri.length === 3 && posledniTri.every(d => proc(Math.min(d.pctE, d.pctB)) >= 90);
    if (jiDobre) vzorce.push({ klic: 'dobre', zle: false, text: 'Jí dobře' });
    if (trend > 0) vzorce.push({ klic: 'zlepseni', zle: false, text: 'Příjem se zlepšuje' });

    /* doporučení podle tabulky v APLIKACE.md (rozhoduje terapeut) */
    const pctB = posledni ? proc(posledni.pctB) : 0;
    if (dnyMasa >= 2 && prilohaPrumer >= 0.6) {
      doporuceni.push({ nazev: 'Málo bílkovin', navrh: 'Obohatit jídlo, jiný zdroj bílkovin, prověřit kousání, zvážit mletou úpravu.',
        duvod: `Maso nechává ${dnyMasa} ${tvar(dnyMasa, 'den', 'dny', 'dní')} po sobě, přílohu sní (${proc(prilohaPrumer)}\u00a0%). Bílkoviny ${pctB}\u00a0% cíle.`,
        akce: ['Změnit úpravu v kuchyni', 'Naplánovat návštěvu terapeuta'] });
    }
    if (dnyVse >= 2) {
      doporuceni.push({ nazev: 'Nechutenství nebo nevolnost', navrh: 'Menší porce, sipping mezi jídly, zjistit příčinu.',
        duvod: `${dnyVse} ${tvar(dnyVse, 'den', 'dny', 'dní')} po sobě sní méně než polovinu jídla.`,
        akce: sipping.length ? ['Naplánovat návštěvu terapeuta'] : ['Objednat sipping', 'Naplánovat návštěvu terapeuta'] });
    }
    if (serie >= 5 && sipping.length) {
      doporuceni.push({ nazev: 'Zvážit výživu sondou', navrh: 'Protokol EFFORT: když ústy ani se sippingem nedosáhne 75 % cíle do 5 dní.',
        duvod: `Sipping dostává od ${dny[pac.sipping.od].popis} a ${serie} ${tvar(serie, 'den', 'dny', 'dní')} po sobě je pod 75 % cíle.`,
        akce: ['Naplánovat návštěvu terapeuta'] });
    } else if (serie >= 5) {
      doporuceni.push({ nazev: 'Zahájit nutriční podporu', navrh: 'Protokol EFFORT: úprava jídla podle chuti, obohacení, svačiny, sipping.',
        duvod: `${serie} ${tvar(serie, 'den', 'dny', 'dní')} po sobě pod 75 % cíle energie nebo bílkovin.`,
        akce: ['Objednat sipping', 'Naplánovat návštěvu terapeuta'] });
    }
    if (stejne) {
      doporuceni.push({ nazev: 'Vyměnit jídlo', navrh: `Místo jídel s tím, co nechává (${stejne.chut}), nabídnout jiné z jídelníčku.`,
        duvod: `${velke(stejne.chut)}: snědeno ${proc(stejne.dil)}\u00a0% (${stejne.n}× za týden). Ostatní jídlo sní z ${proc(celkemDil)}\u00a0%.`,
        akce: ['Změnit dietu v kuchyni'] });
    }
    if (sippingDil != null && sippingDil < 0.5) {
      doporuceni.push({ nazev: 'Sipping nedopíjí', navrh: 'Jiná příchuť nebo jiná doba podání.',
        duvod: `Z lahvičky vypije v průměru ${proc(sippingDil)}\u00a0%.`, akce: ['Změnit sipping'] });
    }
    if (dnyPrilohy >= 2 && masoPrumer >= 0.7) {
      doporuceni.push({ nazev: 'Porce na míru', navrh: 'Poloviční příloha a k ní bílkovina navíc. Méně zbytků, víc bílkovin.',
        duvod: `Přílohu nechává napůl ${dnyPrilohy} ${tvar(dnyPrilohy, 'den', 'dny', 'dní')}, maso sní (${proc(masoPrumer)}\u00a0%).`,
        akce: ['Změnit porci v kuchyni'] });
    }
    if (propad) {
      doporuceni.push({ nazev: 'Podívat se, co se děje', navrh: 'Náhlý pokles: nevolnost, bolest, zuby, nálada? Ať se sestra zeptá.',
        duvod: `Příjem klesl na ${proc(propad.posledni)}\u00a0% cíle, jeho průměr byl ${proc(propad.prumer)}\u00a0%.`, akce: ['Upozornit sestru'] });
    }
    if (!doporuceni.length && jiDobre) {
      doporuceni.push({ nazev: 'Jí dobře', navrh: 'Nic neměnit, případně ubrat podporu.',
        duvod: `Poslední 3 dny ${proc(prumer(posledniTri.map(d => d.pctE)))}\u00a0% cíle energie a ${proc(prumer(posledniTri.map(d => d.pctB)))}\u00a0% bílkovin.`, akce: [] });
    }
    if (!doporuceni.length) {
      doporuceni.push({ nazev: 'Sledovat dál', navrh: 'Zatím bez návrhu, příjem se měří u každého jídla.',
        duvod: posledni ? `Naposledy ${proc(posledni.pctE)}\u00a0% cíle energie a ${proc(posledni.pctB)}\u00a0% bílkovin.` : 'Zatím málo dat.', akce: [] });
    }

    /* mapa chutí pro návrh jídelníčku: díl, který z jídel s danou chutí sní */
    const chuteMapa = {};
    for (const c of chute) chuteMapa[c.chut] = c.dil;

    /* riziko pro řazení přehledu */
    const vysoke = upozorneni.filter(u => u.uroven === 'vysoka').length;
    const stredni = upozorneni.filter(u => u.uroven === 'stredni').length;
    const riziko = serie * 12 + (serie >= 5 ? 25 : 0) + vysoke * 12 + stredni * 6 +
      Math.max(0, 0.75 - (posledni ? Math.min(posledni.pctE, posledni.pctB) : 1)) * 60 + (trend < 0 ? 8 : 0) +
      Math.max(0, 1.6 - (posledni ? Math.min(posledni.pctE, posledni.pctB) : 1)) * 4;   /* při shodě dřív ten, kdo jí méně */

    return { serie, upozorneni, vzorce, doporuceni, trend, riziko, posledni, chute: { sni, nechava }, chuteMapa, celkemDil, sippingDil, dnyMasa, dnyVse };
  }

  function velke(t) { return t ? t[0].toUpperCase() + t.slice(1) : t; }

  /* ================================================================ spojení fotky a váhy (stejně jako server.py) */
  const kolo = (x, m = 1) => Math.round(x * 10 ** m) / 10 ** m;
  function spocitej(slozky, podily, vahaG, jistoty) {
    jistoty = jistoty || {};
    const cekano = {};
    for (const s of slozky) cekano[s.id] = omez(podily[s.id] || 0, 0, 1) * s.nalozeno_g;
    const sum = soucet(Object.values(cekano));
    const nalozenoCelkem = soucet(slozky, 'nalozeno_g');
    const kontrola = [];
    let faktor = null, zbylo = {};
    if (vahaG == null) zbylo = { ...cekano };
    else if (vahaG <= 0) {
      for (const k in cekano) zbylo[k] = 0;
      if (sum >= 25) kontrola.push(`Váha ukazuje 0 g, ale na fotce zbytky jsou (odhad ${Math.round(sum)} g). Je kbelík vynulovaný?`);
    } else if (sum < 1) {
      for (const s of slozky) zbylo[s.id] = vahaG * s.nalozeno_g / nalozenoCelkem;
      kontrola.push(`Na fotce zbytky nevidíme, váha ukazuje ${Math.round(vahaG)} g. Zkontroluj koš (ubrousek, obal, víčko).`);
    } else {
      faktor = vahaG / sum;
      for (const k in cekano) zbylo[k] = cekano[k] * faktor;
      if (Math.abs(vahaG - sum) > Math.max(40, 0.35 * Math.max(sum, vahaG))) {
        kontrola.push(`Fotka a váha se hodně rozcházejí (z fotky ${Math.round(sum)} g, váha ${Math.round(vahaG)} g). Zkontroluj koš, většinou je v něm ubrousek nebo víčko.`);
      }
    }
    let preteklo = 0;
    for (const s of slozky) if (zbylo[s.id] > s.nalozeno_g) { preteklo += zbylo[s.id] - s.nalozeno_g; zbylo[s.id] = s.nalozeno_g; }
    if (preteklo >= 10) kontrola.push(`Váha ukazuje o ${Math.round(preteklo)} g víc, než se podle jídelníčku naložilo. Zkontroluj koš nebo porci.`);
    const vysl = slozky.map(s => {
      const z = zbylo[s.id], sn = Math.max(0, s.nalozeno_g - z), p = s.nalozeno_g ? sn / s.nalozeno_g : 0;
      return { id: s.id, nazev: s.nazev, nalozeno_g: s.nalozeno_g, kcal: s.kcal, bilkoviny_g: s.bilkoviny_g,
        podil_zbylo_foto: kolo(podily[s.id] || 0, 3), jistota: jistoty[s.id] || 'stredni', cekano_g: kolo(cekano[s.id]),
        zbylo_g: kolo(z), snedeno_g: kolo(sn), podil_snedeno: kolo(p, 3), kcal_snedeno: kolo(s.kcal * p), bilkoviny_snedeno_g: kolo(s.bilkoviny_g * p) };
    });
    const kcal = soucet(slozky, 'kcal'), bilk = soucet(slozky, 'bilkoviny_g');
    const kcalSn = soucet(vysl, 'kcal_snedeno'), bilkSn = soucet(vysl, 'bilkoviny_snedeno_g');
    return {
      slozky: vysl,
      souhrn: { nalozeno_g: nalozenoCelkem, zbylo_g: kolo(soucet(vysl, 'zbylo_g')), snedeno_g: kolo(soucet(vysl, 'snedeno_g')),
        kcal, kcal_snedeno: kolo(kcalSn), bilkoviny_g: bilk, bilkoviny_snedeno_g: kolo(bilkSn),
        podil_kcal: kcal ? kolo(kcalSn / kcal, 3) : null, podil_bilkovin: bilk ? kolo(bilkSn / bilk, 3) : null,
        odhad_foto_g: kolo(sum), vaha_g: vahaG == null ? null : vahaG, faktor: faktor == null ? null : kolo(faktor, 3) },
      kontrola,
    };
  }

  /* ukázkový výsledek bez serveru: předpočítané díly z fotky + živé spojení s váhou */
  function ukazkovaAnalyza(jidlo, ukazkaId, vahaG) {
    const odhad = D.UKAZKOVE_ODHADY[ukazkaId || ''];
    const ids = jidlo.slozky.map(s => s.id);
    const sedi = odhad && ids.length === Object.keys(odhad.podily).length && ids.every(id => id in odhad.podily);
    let podily, jistoty, poznamka;
    if (sedi) ({ podily, jistoty, poznamka } = odhad);
    else {
      podily = {}; jistoty = {};
      for (const id of ids) { podily[id] = 0.5; jistoty[id] = 'nizka'; }
      poznamka = 'Bez klíče API vlastní fotku nevyhodnotíme. Ukazujeme obecný ukázkový odhad: zbyla polovina každé složky.';
    }
    return { ...spocitej(jidlo.slozky, podily, vahaG, jistoty), rezim: 'ukazka', ukazka_obecna: !sedi, poznamka, info: { model: null }, jidlo: jidlo.nazev };
  }

  /* ================================================================ co mu chybí a co mu dát */
  function chybi(pac) {
    const dnes = pac.dny[6];
    const zname = pac.dny.filter(d => d.stav !== 'nezname' && d.i < 6).slice(-5);
    const defE = zname.map(d => Math.max(0, pac.cil_kcal - d.kcal)), defB = zname.map(d => Math.max(0, pac.cil_b - d.b));
    return {
      dnesE: Math.max(0, pac.cil_kcal - dnes.kcal), dnesB: Math.max(0, pac.cil_b - dnes.b), neuplne: dnes.stav === 'nezname',
      dnu: zname.length, prumE: prumer(defE), prumB: prumer(defB), celkemE: soucet(defE), celkemB: soucet(defB),
    };
  }

  const SLOTY = [['snidane', 'Snídaně'], ['obed', 'Oběd'], ['polevka', 'Polévka'], ['svacina', 'Svačina'], ['vecere', 'Večeře']];
  function navrhJidelnicku(pac, v, pocetDni) {
    const mapa = { ...(v.chuteMapa || {}) };
    if (!('drůbež' in mapa) && 'kuřecí' in mapa) mapa['drůbež'] = mapa['kuřecí'];   /* krůtí bere jako kuřecí */
    /* poslední dva dny proti celému týdnu: kdo teď jí míň, tomu nepočítáme se starou chutí */
    const nedavno = prumer(pac.dny.filter(d => d.stav !== 'nezname').slice(-2).flatMap(d => slozkyDne(d, null)).map(s => s.podil_snedeno));
    const trendDil = v.celkemDil ? omez(nedavno / v.celkemDil, 0.4, 1.05) : 1;
    for (const c in mapa) mapa[c] = omez(mapa[c] * trendDil, 0, 1);
    const zaklad = omez((v.celkemDil || 0.75) * trendDil, 0.2, 1);
    const puvodni = v.chuteMapa || {};
    const nechava = new Set(Object.keys(puvodni).filter(c => puvodni[c] <= 0.4));
    if (nechava.has('kuřecí')) nechava.add('drůbež');
    const ch = chybi(pac);
    const vahaB = 1 + omez(ch.prumB / pac.cil_b, 0, 1), vahaE = 1 + omez(ch.prumE / pac.cil_kcal, 0, 1);
    const odhadDilu = jidlo => {
      const hlavni = jidlo.chut[0];
      const zname = jidlo.chut.filter(c => c in mapa).map(c => mapa[c]);
      const dHlavni = hlavni in mapa ? mapa[hlavni] : zaklad;
      const dVse = zname.length ? prumer(zname) : zaklad;
      return { dHlavni, dVse, znamy: hlavni in mapa, hlavni };
    };
    const ohodnot = (jidlo, dil) => {
      const expE = jidlo.kcal * dil.dVse, expB = jidlo.bilkoviny_g * dil.dHlavni;
      return { expE, expB, skore: vahaB * expB / pac.cil_b + vahaE * expE / pac.cil_kcal };
    };
    const duvodJidla = (dil, expB) => `${dil.znamy ? `${dil.hlavni} sní z ${proc(dil.dHlavni)} %` : `${dil.hlavni}: zatím neznámé, odhad ${proc(dil.dHlavni)} %`}`;
    const dny = [];
    const pouzito = {};
    for (let k = 0; k < pocetDni; k++) {
      const polozky = [], hlavniDnes = new Set();
      for (const [slot, popis] of SLOTY) {
        let kandidati = D.NABIDKA[slot].filter(j => !j.chut.some(c => nechava.has(c)));
        if (!kandidati.length) kandidati = D.NABIDKA[slot].slice();
        const minule = pouzito[slot] || new Set();
        if (kandidati.some(j => !minule.has(j.nazev))) kandidati = kandidati.filter(j => !minule.has(j.nazev));
        let nej = null;
        for (const j of kandidati) {
          const dil = odhadDilu(j);
          const o = ohodnot(j, dil);
          const skore = o.skore * (hlavniDnes.has(dil.hlavni) && slot !== 'polevka' ? 0.85 : 1);
          if (!nej || skore > nej.skore) nej = { j, dil, ...o, skore };
        }
        hlavniDnes.add(nej.dil.hlavni);
        (pouzito[slot] = pouzito[slot] || new Set()).add(nej.j.nazev);
        polozky.push({ slot, popis, nazev: nej.j.nazev, kcal: nej.j.kcal, bilkoviny_g: nej.j.bilkoviny_g, uprava: nej.j.uprava || null,
          expE: nej.expE, expB: nej.expB, dil: nej.dil.dHlavni, duvod: duvodJidla(nej.dil, nej.expB) });
      }
      /* přídavek k jídlu, když jídelníček cíl nepokryje (EFFORT: svačiny, sipping) */
      let expE = soucet(polozky, 'expE'), expB = soucet(polozky, 'expB');
      const pridavky = [];
      for (let n = 0; n < 2 && (expE < 0.97 * pac.cil_kcal || expB < 0.97 * pac.cil_b); n++) {
        let nej = null;
        for (const j of D.NABIDKA.pridavek) {
          const dil = j.sipping ? (v.sippingDil != null ? v.sippingDil : 0.75) : ('tvaroh' in mapa ? mapa.tvaroh : zaklad);
          const o = { expE: j.kcal * dil, expB: j.bilkoviny_g * dil };
          const chybiE = Math.max(0, pac.cil_kcal - expE), chybiB = Math.max(0, pac.cil_b - expB);
          const prinos = Math.min(o.expE, chybiE) / pac.cil_kcal + Math.min(o.expB, chybiB) / pac.cil_b;
          if (!nej || prinos > nej.prinos) nej = { j, dil, ...o, prinos };
        }
        if (!nej || nej.prinos < 0.01) break;
        const duvod = nej.j.sipping
          ? (v.sippingDil != null ? (v.sippingDil < 0.5 ? `vypije jen ${proc(v.sippingDil)} %: zkusit jinou příchuť` : `vypije ${proc(v.sippingDil)} %`) : 'zatím nedostává, odhad 75 %')
          : `tvaroh sní z ${proc(nej.dil)} %`;
        const stejny = pridavky.find(p => p.nazev === nej.j.nazev);
        if (stejny) { stejny.pocet++; stejny.expE += nej.expE; stejny.expB += nej.expB; }
        else pridavky.push({ slot: 'pridavek', popis: 'Navíc', nazev: nej.j.nazev, pocet: 1, kcal: nej.j.kcal, bilkoviny_g: nej.j.bilkoviny_g,
          expE: nej.expE, expB: nej.expB, dil: nej.dil, duvod, sipping: !!nej.j.sipping });
        expE += nej.expE; expB += nej.expB;
      }
      dny.push({ popis: k === 0 ? 'Zítra' : k === 1 ? 'Pozítří' : `Za ${k + 1} dny`, polozky, pridavky, expE, expB,
        covE: expE / pac.cil_kcal, covB: expB / pac.cil_b,
        chybiE: Math.max(0, pac.cil_kcal - expE), chybiB: Math.max(0, pac.cil_b - expB) });
    }
    return dny;
  }

  /* ================================================================ FHIR R5 NutritionIntake */
  function posledniJidlo(pac) {
    const zDosyty = [];
    const vse = [];
    for (const den of pac.dny) for (const j of den.jidla) {
      if (j.stav !== 'zmereno') continue;
      const polozka = { den, j };
      vse.push(polozka);
      if (j.zdroj === 'dosyta') zDosyty.push(polozka);
    }
    if (zDosyty.length) return zDosyty.sort((a, b) => new Date(a.j.cas) - new Date(b.j.cas))[zDosyty.length - 1];
    return vse[vse.length - 1] || null;
  }

  function fhirZaznam(pac, den, j) {
    const ucum = (value, unit) => ({ value, unit, system: 'http://unitsofmeasure.org', code: unit });
    const cas = new Date(den.datum);
    cas.setHours(CAS[j.kdy][0], CAS[j.kdy][1], 0, 0);
    const zaznamenano = j.cas ? new Date(j.cas) : new Date(cas.getTime() + 75 * 60000);
    const casti = j.slozky.map(s => `${s.nazev} ${proc(s.podil_snedeno)} % (${cislo(s.snedeno_g)} z ${cislo(s.nalozeno_g)} g)`);
    const jak = j.zdroj === 'dosyta'
      ? (j.vaha_g != null ? `Zbytky z váhy ${cislo(j.vaha_g)} g, složení z fotky.` : 'Odhad jen z fotky, bez váhy.')
      : 'UKÁZKOVÁ DATA.';
    return {
      resourceType: 'NutritionIntake',
      id: `dosyta-${pac.id}-${den.iso}-${j.kdy}`,
      status: 'completed',
      code: { text: `${NAZVY[j.kdy]}, dieta ${pac.dieta || '3'}` },
      subject: { identifier: { system: 'urn:dosyta:listecek', value: pac.id }, display: 'pacient podle kódu z lístečku' },
      occurrenceDateTime: isoCas(cas),
      recorded: isoCas(zaznamenano),
      performer: [{ actor: { display: j.zdroj === 'dosyta' ? 'Dosyta, stanice v jídelně (fotka a váha)' : 'Dosyta (ukázková data)' } }],
      consumedItem: j.slozky.map(s => {
        const polozka = {
          type: { text: s.typ === 'polevka' || s.typ === 'napoj' || s.typ === 'sipping' ? 'tekutina' : 'jídlo' },
          nutritionProduct: { concept: { text: s.nazev } },
          amount: ucum(Math.round(s.snedeno_g), 'g'),
        };
        if (s.podil_snedeno <= 0.001) polozka.notConsumed = true;
        return polozka;
      }),
      ingredientLabel: [
        { nutrient: { concept: { text: 'Energie' } }, amount: ucum(Math.round(j.kcal_snedeno), 'kcal') },
        { nutrient: { concept: { text: 'Bílkoviny' } }, amount: ucum(Math.round(j.bilkoviny_snedeno_g * 10) / 10, 'g') },
      ],
      note: [{ text: `Snědeno: ${casti.join(', ')}. Energie ${cislo(j.kcal_snedeno)} z ${cislo(j.kcal)} kcal, ` +
        `bílkoviny ${cislo(j.bilkoviny_snedeno_g, 1)} z ${cislo(j.bilkoviny_g, 1)} g. ${jak}` }],
    };
  }

  /* pro test v Node */
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { okno, sestavPacienta, vyhodnot, fhirZaznam, posledniJidlo, spocitej, ukazkovaAnalyza, chybi, navrhJidelnicku };
  }
  if (typeof document === 'undefined') return;


  /* ================================================================ rozhraní: průvodce ukázkou
     1 Stanice (3D, stanice3d.js) → 2 Snímání (fotka + váha → po složkách → uložit) → 3 Pacient (co chybí → co dát) · Oddělení */
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const kc = n => cislo(Math.round(n));
  const IKONY = {
    vpred: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    zpet: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    fotak: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6.5h3l1.4-2h5.2l1.4 2h3v9.5H3Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="10" cy="11" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
    zamek: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4.5" y="8.5" width="11" height="8.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 8.5V6.3a3 3 0 0 1 6 0v2.2" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
    krizek: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    fajfka: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  const stav = {
    jidloId: D.JIDLA[0].id,
    foto: null,            /* { b64, src, nahled, ukazka, pred, popis } */
    vaha: null,
    bezVahy: false,
    vysledek: null,
    nacita: false,
    chyba: null,
    rezim: null,           /* 'claude' (server s klíčem) | 'server' (server bez klíče) | 'staticky' (bez serveru) */
    otevreneCtvrtiny: new Set(),
    zaznamy: Uloziste.nacti(),
    pacient: null,         /* naposledy uložený nebo otevřený pacient */
    denNavrhu: 0,
    zadaneAkce: new Set(),
    pametDotaz: false,     /* panel Paměť IRIS: ukázat SQL dotaz */
    pametPouzito: false,   /* zpřesnění z paměti přijaté tlačítkem */
    pametZaznam: undefined, /* statická ukázka: záznam skutečné odpovědi IRIS (pamet-zaznam.json), null = není */
  };
  let OKNO = okno();

  const jidloPodleId = id => D.JIDLA.find(j => j.id === id);
  const pacientPodleId = id => D.PACIENTI.find(p => p.id === id);
  function vsichniPacienti() {
    return D.PACIENTI.map(p => {
      const pac = sestavPacienta(p, OKNO, stav.zaznamy);
      pac.v = vyhodnot(pac);
      return pac;
    }).sort((a, b) => b.v.riziko - a.v.riziko);
  }
  function vychoziPacient() {
    if (stav.pacient && pacientPodleId(stav.pacient)) return stav.pacient;
    const posledni = stav.zaznamy[stav.zaznamy.length - 1];
    return posledni ? posledni.pacient : '4127';
  }

  /* ---------------------------------------------------------------- režim: server s klíčem, server bez klíče, nebo jen prohlížeč */
  async function zjistiRezim() {
    try {
      const odp = await fetch('api/stav', { cache: 'no-store' });
      const data = odp.ok ? await odp.json() : null;
      stav.rezim = data && data.rezim === 'claude' ? 'claude' : data && data.rezim === 'ukazka' ? 'server' : 'staticky';
    } catch (e) {
      stav.rezim = 'staticky';
    }
    const el = $('#rezim');
    el.hidden = false;
    el.className = `rezim rezim-${stav.rezim === 'claude' ? 'claude' : 'ukazka'}`;
    el.textContent = stav.rezim === 'claude' ? 'Claude · živě' : 'Ukázkový režim';
    el.title = stav.rezim === 'claude' ? 'Fotky vyhodnocuje Claude přes API (jen fotka jídla).'
      : 'Bez klíče API: odhad z ukázkových fotek je předpočítaný, výpočet s váhou běží živě.';
  }

  /* ================================================================ 2 · snímání */
  function naplnJidla() {
    const vyber = $('#vyber-jidla');
    vyber.innerHTML = D.JIDLA.map(j => `<option value="${h(j.id)}">${h(j.nazev)}</option>`).join('');
    vyber.value = stav.jidloId;
    vykresliJidlo();
    $('#ukazky').innerHTML = D.UKAZKY.map(u => `
      <button type="button" class="ukazka" data-ukazka="${h(u.id)}" aria-pressed="false">
        <img src="${h(u.soubor)}" alt="" loading="lazy" width="150" height="60"><span>${h(u.popis)}</span>
      </button>`).join('');
  }

  function vykresliJidlo() {
    const j = jidloPodleId(stav.jidloId);
    $('#jidlo-souhrn').textContent = `naloženo ${kc(soucet(j.slozky, 'nalozeno_g'))} g · ${kc(soucet(j.slozky, 'kcal'))} kcal · ${kc(soucet(j.slozky, 'bilkoviny_g'))} g bílkovin`;
    const recepty = [...new Set(j.slozky.filter(s => s.recept).map(s => s.recept))];
    $('#jidlo-puvod').textContent = (j.ukazkova_data ? 'Energie a bílkoviny: ukázková data' : 'Energie a bílkoviny: jídelníček FNUSA 23. 11.') +
      (recepty.length ? ` · ${recepty.join(', ')}: rozděleno podle receptury` : '');
  }

  function vykresliFoto() {
    const el = $('#foto');
    const f = stav.foto;
    $$('.ukazka').forEach(b => b.setAttribute('aria-pressed', String(!!(f && f.ukazka === b.dataset.ukazka))));
    if (!f) {
      el.className = 'foto foto-prazdne';
      el.innerHTML = '<p>Zatím bez fotky</p>';
      return;
    }
    el.className = 'foto';
    el.innerHTML = `<img src="${h(f.src)}" alt="Talíř po jídle${f.popis ? ': ' + h(f.popis) : ''}" class="${f.model3d ? 'foto-3d' : ''}">
      ${f.model3d ? '<span class="foto-popisek">ukázka z 3D modelu</span>' : ''}
      <button type="button" class="foto-zrusit" id="zrusit-foto" aria-label="Odebrat fotku">${IKONY.krizek}</button>`;
  }

  /* ---------- displej kuchyňské váhy: dováží, pak STABILNÍ ---------- */
  let animaceVahy = null, zobrazenaVaha = 0;
  function vazit(cil) {
    const lcd = $('#lcd');
    const cisloEl = $('.lcd-cislo', lcd), stavEl = $('.lcd-stav', lcd);
    if (animaceVahy) { cancelAnimationFrame(animaceVahy.raf); clearTimeout(animaceVahy.t); }
    lcd.classList.toggle('bez', cil == null && stav.bezVahy);
    lcd.classList.remove('stabilni');
    if (cil == null) {
      cisloEl.textContent = stav.bezVahy ? '---' : '0';
      stavEl.textContent = stav.bezVahy ? 'BEZ VÁHY' : 'NULA';
      zobrazenaVaha = 0;
      return;
    }
    stavEl.textContent = 'VÁŽÍ';
    const od = zobrazenaVaha, start = performance.now(), delka = snizenyPohyb() ? 0 : 1000;
    const rozkmit = Math.min(14, Math.abs(cil - od) * 0.06);
    const krok = ted => {
      const t = delka ? Math.min(1, (ted - start) / delka) : 1;
      const k = 1 - Math.pow(1 - t, 3);
      zobrazenaVaha = Math.max(0, Math.round(od + (cil - od) * k + Math.sin(t * Math.PI * 3) * (1 - t) * rozkmit));
      cisloEl.textContent = String(zobrazenaVaha);
      if (t < 1) { animaceVahy = { raf: requestAnimationFrame(krok) }; return; }
      zobrazenaVaha = cil;
      cisloEl.textContent = String(Math.round(cil));
      animaceVahy = { t: setTimeout(() => { lcd.classList.add('stabilni'); stavEl.textContent = 'STABILNÍ'; }, delka ? 260 : 0) };
    };
    animaceVahy = { raf: requestAnimationFrame(krok) };
  }

  function nastavVahu(hodnota, zdroj) {
    stav.vaha = hodnota;
    $('#vstup-vaha').value = hodnota == null ? '' : String(hodnota);
    $('#zdroj-vahy').textContent = zdroj || '';
    vazit(hodnota);
  }

  function aktualizujTlacitko() {
    $('#analyzovat').disabled = !stav.foto || stav.nacita;
    $('#analyzovat-napoveda').textContent = stav.foto ? '' : 'Nejdřív přidej fotku talíře.';
  }

  function nactiObrazek(src) {
    return new Promise((ok, chyba) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => chyba(new Error('obrázek nejde otevřít'));
      img.src = src;
    });
  }
  function naJpeg(img, maxStrana, kvalita) {
    const k = Math.min(1, maxStrana / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', kvalita);
  }

  function zpetNaVstup() {
    stav.vysledek = null; stav.chyba = null; stav.otevreneCtvrtiny.clear();
    vykresliSnimani();
  }

  async function pouzijUkazku(id) {
    const u = D.UKAZKY.find(x => x.id === id) || D.UKAZKY[0];
    try {
      const img = await nactiObrazek(u.soubor);
      const dataUrl = naJpeg(img, 1568, 0.88);
      stav.foto = { b64: dataUrl.split(',')[1], src: u.soubor, nahled: u.soubor, ukazka: u.id, pred: u.pred || null, popis: u.popis, model3d: !!u.model3d };
      if (stav.jidloId !== u.jidlo) { stav.jidloId = u.jidlo; $('#vyber-jidla').value = u.jidlo; vykresliJidlo(); }
      stav.bezVahy = false;
      $('#bez-vahy').checked = false;
      $('#vstup-vaha').disabled = false;
      vykresliFoto();
      nastavVahu(u.vaha_g, u.model3d ? `Ukázka z 3D modelu: váha ${u.vaha_g} g jako v příkladu (60 + 30 g z fotky).` : `Z měření 28. 11.: ${u.zdroj}.`);
      zpetNaVstup();
    } catch (e) {
      ukazHlasku('Ukázkovou fotku se nepodařilo načíst.');
    }
  }

  async function nahrajSoubor(soubor) {
    if (!soubor) return;
    if (soubor.type && !soubor.type.startsWith('image/')) { ukazHlasku('Vyber fotku (JPEG nebo PNG).'); return; }
    const url = URL.createObjectURL(soubor);
    try {
      const img = await nactiObrazek(url);
      const dataUrl = naJpeg(img, 1568, 0.85);
      stav.foto = { b64: dataUrl.split(',')[1], src: dataUrl, nahled: naJpeg(img, 480, 0.72), ukazka: null, pred: null, popis: '' };
      vykresliFoto();
      $('#zdroj-vahy').textContent = '';
      zpetNaVstup();
    } catch (e) {
      ukazHlasku('Tuhle fotku prohlížeč neumí otevřít. Zkus JPEG nebo PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /* ---------- analýza: Claude přes server, nebo ukázka přímo v prohlížeči ---------- */
  class ServerNeni extends Error {}
  async function analyzaNaServeru(jidlo) {
    const ovladac = new AbortController();
    const limit = setTimeout(() => ovladac.abort(), 150000);
    try {
      const odp = await fetch('api/analyza', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ovladac.signal,
        body: JSON.stringify({ jidlo: jidlo.nazev, obrazek: stav.foto.b64, ukazka: stav.foto.ukazka, vaha_g: stav.bezVahy ? null : stav.vaha,
          slozky: jidlo.slozky.map(s => ({ id: s.id, nazev: s.nazev, nalozeno_g: s.nalozeno_g, kcal: s.kcal, bilkoviny_g: s.bilkoviny_g, recept: s.recept || undefined })) }),
      });
      const typ = odp.headers.get('content-type') || '';
      if (!typ.includes('application/json')) throw new ServerNeni();   /* statický hosting: 404 nebo přesměrování */
      const data = await odp.json();
      if (!odp.ok) throw new Error(data.chyba || `Server odpověděl chybou ${odp.status}.`);
      return data;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Analýza trvá moc dlouho. Zkus to znovu.');
      if (e instanceof TypeError) throw new ServerNeni();
      throw e;
    } finally {
      clearTimeout(limit);
    }
  }

  async function analyzuj({ vynutitUkazku = false } = {}) {
    if (!stav.foto || stav.nacita) return;
    const jidlo = jidloPodleId(stav.jidloId);
    stav.nacita = true; stav.chyba = null; stav.vysledek = null; stav.otevreneCtvrtiny.clear();
    stav.pametDotaz = false; stav.pametPouzito = false;
    const start = performance.now();
    vykresliSnimani();
    try {
      let data = null;
      if (stav.rezim === 'claude' && !vynutitUkazku) {
        try { data = await analyzaNaServeru(jidlo); }
        catch (e) { if (!(e instanceof ServerNeni)) throw e; stav.rezim = 'staticky'; }
      }
      if (!data) {
        data = ukazkovaAnalyza(jidlo, stav.foto.ukazka, stav.bezVahy ? null : stav.vaha);
        const z = await zaznamPameti();   /* bez serveru: přehraje skutečnou odpověď IRIS nahranou předem, se štítkem */
        if (z && z.pamet && stav.foto.ukazka === z.ukazka && !stav.bezVahy && Number(stav.vaha) === Number(z.vaha_g)) data.pamet = { ...z.pamet, zaznam: true };
        await new Promise(r => setTimeout(r, Math.max(0, 650 - (performance.now() - start))));
      }
      data.trvani_klient_ms = Math.round(performance.now() - start);
      stav.vysledek = data;
      data.slozky.forEach(s => { if (s.jistota === 'nizka') stav.otevreneCtvrtiny.add(s.id); });
    } catch (e) {
      stav.chyba = e.message || 'Analýza se nepovedla.';
    } finally {
      stav.nacita = false;
      vykresliSnimani();
      window.scrollTo({ top: 0, behavior: snizenyPohyb() ? 'auto' : 'smooth' });
    }
  }

  /* Paměť zvážených podnosů v IRIS: server vrací v poli pamet návrh zpřesnění (vektorové vyhledávání podobných
     talířů zvážených po složkách, integrace/pamet_iris.py). Čísla výsledku se mění až tlačítkem „Použít zpřesnění“. */
  async function zaznamPameti() {
    if (stav.pametZaznam !== undefined) return stav.pametZaznam;
    try {
      const odp = await fetch('pamet-zaznam.json', { cache: 'no-store' });
      stav.pametZaznam = odp.ok && (odp.headers.get('content-type') || '').includes('json') ? await odp.json() : null;
    } catch (e) { stav.pametZaznam = null; }
    return stav.pametZaznam;
  }
  const NAZVY_KAT = { maso: 'maso', priloha: 'příloha', zelenina: 'zelenina', omacka: 'omáčka', polevka: 'polévka', pecivo: 'pečivo', mlecne: 'mléčné', ostatni: 'ostatní' };
  function pametPanel(v) {
    const m = v.pamet;
    if (!m || !m.pripojeno || !Array.isArray(m.rozdeleni) || !(m.sousede || []).length) return '';
    const profil = Object.entries(m.profil || {}).filter(([, x]) => x > 0).map(([k, x]) => `${NAZVY_KAT[k] || k} ${proc(x)} %`).join(' · ');
    const sousede = m.sousede.map(x => `<li><span class="pm-pod">${cislo(x.podobnost, 3)}</span><span class="pm-jidlo">${h(x.jidlo)}</span>
      <span class="pm-vaha">${kc(x.gramy_vaha)} g</span></li>`).join('');
    const zmeny = m.rozdeleni.filter(r => r.puvodne_g || r.zpresneno_g).map(r => `<li><span class="pm-nazev">${h(r.nazev)}</span>
      <span class="pm-g"><s>${kc(r.puvodne_g)} g</s> → <b>${kc(r.zpresneno_g)} g</b></span>
      <span class="pm-rozdil${r.rozdil_g > 0.4 ? ' plus' : r.rozdil_g < -0.4 ? ' minus' : ''}">${r.rozdil_g > 0 ? '+' : ''}${cislo(r.rozdil_g, 1)} g</span></li>`).join('');
    const sql = h(m.sql || '').replace(/\b(SELECT|TOP|FROM|WHERE|ORDER BY|DESC|AS|IS NOT NULL)\b/g, '<i>$1</i>')
      .replace(/\b(VECTOR_COSINE|TO_VECTOR)\b/g, '<b>$1</b>');
    return `<section class="pamet" aria-label="Paměť zvážených podnosů v InterSystems IRIS">
      <div class="pm-hlava"><span class="pm-znak">IRIS</span><div><h3>Paměť zvážených podnosů</h3>
        <p>${m.zaznam ? 'Záznam skutečného dotazu z IRIS · ' : ''}${kc(m.pocet_podnosu || 0)} podnosů · vektorové vyhledávání · ${cislo(m.ms || 0, 0)} ms</p></div></div>
      <p class="pm-veta">Profil talíře (co zbylo): ${h(profil)}. Nejpodobnější talíře zvážené po složkách:</p>
      <ol class="pm-sousede">${sousede}</ol>
      <p class="pm-veta">Fotka vidí plochu, ne hmotnost. Podle skutečných gramů podobných talířů se váha rozdělí přesněji:</p>
      <ul class="pm-zmeny">${zmeny}</ul>
      <div class="pm-akce">
        <button type="button" class="tlacitko ${stav.pametPouzito ? 'text' : 'hlavni'}" data-pamet="pouzit"${stav.pametPouzito ? ' disabled' : ''}>${stav.pametPouzito ? '✓ Zpřesnění použito' : 'Použít zpřesnění'}</button>
        <button type="button" class="tlacitko text" data-pamet="dotaz" aria-expanded="${stav.pametDotaz}">${stav.pametDotaz ? 'Skrýt dotaz' : 'Ukázat dotaz'}</button>
      </div>
      <pre class="pm-sql"${stav.pametDotaz ? '' : ' hidden'}><code>${sql}</code></pre>
      <p class="pm-stitek">${m.ukazkova_data ? 'Ukázková data: paměť je naplněná vymyšlenými podnosy, v pilotu ji naplní vážení po složkách. ' : ''}${h(m.iris || '')}</p>
    </section>`;
  }
  function ulozDoPameti(zaznam, j) {
    if (stav.rezim === 'staticky') return;
    fetch('api/pamet/uloz', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kod: zaznam.pacient, jidlo: j.nazev, vaha_g: zaznam.vaha_g,
        slozky: zaznam.slozky.map(x => ({ id: x.id, nazev: x.nazev, cekano_g: x.cekano_g || 0 })) }) }).catch(() => {});
  }

  /* kruhy příjmu jako Aktivita v Apple Fitness: vnější energie, vnitřní bílkoviny, volitelně ryska 75 % cíle (protokol EFFORT).
     Vrací SVG; náběh oblouků je v vzhled-ios.css (jedna animace při vykreslení, s omezeným pohybem žádná). */
  function prstence(e, b, { ryska = false, popis = '' } = {}) {
    const kruh = (r, podil, t) => {
      const o = 2 * Math.PI * r, p = Math.max(0, Math.min(1, Number(podil) || 0));
      return `<circle class="pr-stopa ${t}" r="${r}" cx="64" cy="64"/><circle class="pr-oblouk ${t}" r="${r}" cx="64" cy="64" style="--o:${o.toFixed(2)};--p:${(o * (1 - p)).toFixed(2)}"/>`;
    };
    return `<svg class="prstence" viewBox="0 0 128 128" role="img" aria-label="${h(popis)}"><g transform="rotate(-90 64 64)">${kruh(52, e, 'e')}${kruh(34, b, 'b')}</g>${ryska ? '<line class="pr-ryska" x1="3" y1="64" x2="38" y2="64"/>' : ''}</svg>`;
  }

  /* jiná váha nebo ruční oprava po čtvrtinách: přepočet v prohlížeči, bez Clauda */
  function prepocitej(podily, jistoty) {
    const v = stav.vysledek;
    if (!v) return;
    const jidlo = jidloPodleId(stav.jidloId);
    stav.vysledek = { ...v, ...spocitej(jidlo.slozky, podily, stav.bezVahy ? null : stav.vaha, jistoty) };
    vykresliSnimani();
  }
  function podilyVysledku() {
    const p = {}, j = {};
    for (const s of stav.vysledek.slozky) { p[s.id] = s.podil_zbylo_foto; j[s.id] = s.jistota; }
    return { p, j };
  }

  function pruh(snedeno, popis) {
    const sn = omez(proc(snedeno), 0, 100);
    return `<div class="pruh" role="img" aria-label="${h(popis || '')}snědeno ${sn} %, zbylo ${100 - sn} %">
      ${sn > 0 ? `<span class="pruh-snedeno" style="width:${sn}%"></span>` : ''}${sn < 100 ? `<span class="pruh-zbylo" style="width:${100 - sn}%"></span>` : ''}</div>`;
  }

  function vychoziKod() {
    const dnes = OKNO[6].iso, kdy = jidloPodleId(stav.jidloId).kdy;
    for (const p of D.PACIENTI) {
      const ceka = (p.ceka || []).some(([d, k]) => d === 6 && k === kdy);
      if (ceka && !stav.zaznamy.some(z => z.pacient === p.id && z.den === dnes)) return p.id;
    }
    return '4127';
  }

  function vykresliSnimani() {
    const vstup = $('#snimani-vstup'), vys = $('#vysledek');
    const ukazVysledek = stav.nacita || stav.chyba || stav.vysledek;
    vstup.hidden = !!ukazVysledek;
    vys.hidden = !ukazVysledek;
    $('#snimani-podtitul').textContent = ukazVysledek ? 'Kolik pacient snědl z každé složky.' : 'Fotka řekne co, váha kolik.';
    aktualizujTlacitko();
    if (!ukazVysledek) { vys.innerHTML = ''; return; }

    if (stav.nacita) {
      vys.innerHTML = `<div class="nacitani" role="status"><span class="tocitko" aria-hidden="true"></span>
        <p>${stav.rezim === 'claude' ? 'Claude odhaduje zbytky po složkách' : 'Počítám výsledek'}</p></div>`;
      return;
    }
    if (stav.chyba) {
      vys.innerHTML = `<div class="chyba" role="alert"><h2>Analýza se nepovedla</h2><p>${h(stav.chyba)}</p>
        <div class="tlacitka"><button type="button" class="tlacitko hlavni" data-akce="znovu">Zkusit znovu</button>
        <button type="button" class="tlacitko druhotne" data-akce="ukazkovy">Ukázkový výsledek</button>
        <button type="button" class="tlacitko text" data-akce="zpet-vstup">Zpět</button></div></div>`;
      return;
    }
    const v = stav.vysledek, s = v.souhrn;
    const sekundy = (v.trvani_klient_ms / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
    const puvod = v.rezim === 'claude'
      ? `Claude ${h((v.info && v.info.model) || '')} · ${sekundy} s`
      : v.ukazka_obecna ? 'Ukázkový režim: vlastní fotku bez klíče nevyhodnotíme, díly jsou obecný odhad.'
        : 'Ukázkový režim: odhad z fotky je předpočítaný, přepočet s váhou proběhl teď.';

    const jidloVysl = jidloPodleId(stav.jidloId);
    const receptSlozky = id => (jidloVysl.slozky.find(x => x.id === id) || {}).recept;
    let posledniRecept = null;
    const slozky = v.slozky.map(sl => {
      const recept = receptSlozky(sl.id);
      const hlava = recept && recept !== posledniRecept ? `<li class="recept-hlava"><b>${h(recept)}</b><span>rozděleno podle receptury · ukázková data</span></li>` : '';
      posledniRecept = recept || null;
      const otevreno = stav.otevreneCtvrtiny.has(sl.id);
      const ctvrtiny = [[0, 'nic'], [0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, 'vše']].map(([hodnota, popis]) =>
        `<button type="button" class="ctvrtina${Math.abs(sl.podil_zbylo_foto - hodnota) < 0.01 ? ' vybrana' : ''}" data-ctvrtina="${hodnota}" data-slozka="${h(sl.id)}">${popis}</button>`).join('');
      return `${hlava}<li class="slozka${recept ? ' surovina' : ''}">
        <div class="slozka-radek"><span class="slozka-nazev">${h(sl.nazev)}</span><span class="slozka-proc">${proc(sl.podil_snedeno)}<small> %</small></span></div>
        ${pruh(sl.podil_snedeno, sl.nazev + ': ')}
        <div class="slozka-radek drobne"><span>snědeno ${kc(sl.snedeno_g)} g z ${kc(sl.nalozeno_g)} g${sl.jistota === 'nizka' ? ' · nejisté' : sl.jistota === 'rucne' ? ' · opraveno ručně' : ''}</span>
          <span class="zbylo">zbylo ${kc(sl.zbylo_g)} g</span></div>
        <div class="slozka-radek drobne"><span>${kc(sl.kcal_snedeno)} kcal · ${cislo(sl.bilkoviny_snedeno_g, 1)} g bílkovin</span>
          <button type="button" class="tlacitko text male" data-upravit="${h(sl.id)}" aria-expanded="${otevreno}">${otevreno ? 'Hotovo' : 'Opravit'}</button></div>
        <div class="ctvrtiny" ${otevreno ? '' : 'hidden'}><span>Zbylo z porce</span>${ctvrtiny}</div>
      </li>`;
    }).join('');

    const metoda = s.vaha_g == null ? `Bez váhy: gramy jsou jen odhad z fotky (${kc(s.odhad_foto_g)} g).`
      : s.faktor ? `Z fotky ${kc(s.odhad_foto_g)} g zbytků, váha ${kc(s.vaha_g)} g. Váha se rozdělila na složky podle podílů z fotky.`
        : `Z fotky ${kc(s.odhad_foto_g)} g, váha ${kc(s.vaha_g)} g.`;
    const kontrola = (v.kontrola || []).map(k => `<p class="kontrola" role="alert"><b>Zkontroluj koš.</b> ${h(k)}</p>`).join('');
    const kod = vychoziKod();
    const p = pacientPodleId(kod);
    const fotoMini = stav.foto ? `<img src="${h(stav.foto.nahled || stav.foto.src)}" alt="Vyfocený talíř">` : '';

    vys.innerHTML = `
      <div class="vys-vstup">${fotoMini}<span class="lcd-mini">${s.vaha_g == null ? 'bez váhy' : `<span class="d">${Math.round(s.vaha_g)}</span> g`}</span>
        <button type="button" class="tlacitko text" data-akce="zpet-vstup">Upravit fotku nebo váhu</button></div>
      <div class="vys-prehled">${prstence(s.podil_kcal, s.podil_bilkovin, { popis: `Snědl ${proc(s.podil_kcal || 0)} % energie a ${proc(s.podil_bilkovin || 0)} % bílkovin z porce` })}
      <div class="velka-cisla">
        <div><span class="obri zelene">${kc(s.kcal_snedeno)}</span><span class="jednotka">kcal</span><span class="pod-cislem">snědl z ${kc(s.kcal)} kcal · ${proc(s.podil_kcal || 0)} %</span></div>
        <div><span class="obri zelene">${kc(s.bilkoviny_snedeno_g)}</span><span class="jednotka">g bílkovin</span><span class="pod-cislem">z ${kc(s.bilkoviny_g)} g · ${proc(s.podil_bilkovin || 0)} %</span></div>
        <div><span class="obri rajce">${kc(s.zbylo_g)}</span><span class="jednotka">g zbytků</span><span class="pod-cislem">${s.vaha_g == null ? 'z fotky' : 'z váhy'}</span></div>
      </div></div>
      ${kontrola}
      <h2 class="nadpis-sekce">Po složkách</h2>
      <ul class="skupina slozky">${slozky}</ul>
      <p class="poznamka-pod">${metoda} ${h(puvod)}${v.poznamka ? ` ${h(v.poznamka)}` : ''}</p>
      ${pametPanel(v)}
      <form class="ulozit" id="ulozit-form" autocomplete="off">
        <label class="ulozit-kod"><span>Lísteček</span>
          <input id="kod-pacienta" inputmode="numeric" list="seznam-kodu" value="${h(kod)}" required aria-describedby="kod-shoda"></label>
        <datalist id="seznam-kodu">${D.PACIENTI.map(x => `<option value="${h(x.id)}">${h(x.jmeno)}</option>`).join('')}</datalist>
        <p class="kod-shoda" id="kod-shoda">${p ? `${h(p.jmeno)}, pokoj ${h(p.pokoj)} · ${NAZVY[jidloPodleId(stav.jidloId).kdy].toLowerCase()} dnes` : ''}</p>
        <button type="submit" class="tlacitko hlavni velke">Uložit k pacientovi ${IKONY.vpred}</button>
      </form>
      <p class="poznamka-pod">${IKONY.zamek} Kód z lístečku spojí jídlo s pacientem jen tady v nemocnici. Do analýzy nejde.</p>`;
  }

  function ukazShoduKodu() {
    const vstup = $('#kod-pacienta'), el = $('#kod-shoda');
    if (!vstup || !el) return;
    const p = pacientPodleId(vstup.value.trim());
    const j = jidloPodleId(stav.jidloId);
    el.className = 'kod-shoda' + (vstup.value.trim() && !p ? ' spatne' : '');
    el.textContent = !vstup.value.trim() ? '' : !p ? 'Kód nepatří žádnému pacientovi na oddělení.'
      : `${p.jmeno}, pokoj ${p.pokoj} · ${NAZVY[j.kdy].toLowerCase()} dnes`;
  }

  function ulozKPacientovi(kod) {
    const p = pacientPodleId(kod);
    if (!p || !stav.vysledek) { ukazShoduKodu(); return; }
    ulozVysledek(p, jidloPodleId(stav.jidloId), stav.vysledek, stav.foto.ukazka ? stav.foto.src : stav.foto.nahled, stav.foto.pred);
  }

  function ulozVysledek(p, j, v, foto, pred, navigovat) {
    const zaznam = {
      pacient: p.id, den: OKNO[6].iso, kdy: j.kdy, jidlo_id: j.id, nazev: j.nazev,
      slozky: v.slozky.map(s => {
        const zaklad = j.slozky.find(x => x.id === s.id) || {};
        return { id: s.id, nazev: s.nazev, typ: zaklad.typ || 'hlavni', chut: zaklad.chut || [], nalozeno_g: s.nalozeno_g, kcal: s.kcal,
          bilkoviny_g: s.bilkoviny_g, podil_snedeno: s.podil_snedeno, snedeno_g: s.snedeno_g, zbylo_g: s.zbylo_g,
          kcal_snedeno: s.kcal_snedeno, bilkoviny_snedeno_g: s.bilkoviny_snedeno_g, jistota: s.jistota,
          cekano_g: s.cekano_g, podil_zbylo_foto: s.podil_zbylo_foto, kratce: zaklad.kratce || null };
      }),
      vaha_g: v.souhrn.vaha_g, faktor: v.souhrn.faktor, rezim: v.rezim, kontrola: (v.kontrola || []).length > 0, jidlo_fotka: !!(foto && /talir-3d/.test(foto)),
      foto, pred: pred || null, cas: isoCas(new Date()),
    };
    stav.zaznamy = stav.zaznamy.filter(z => !(z.pacient === p.id && z.den === zaznam.den && z.kdy === zaznam.kdy));
    stav.zaznamy.push(zaznam);
    if (!Uloziste.uloz(stav.zaznamy)) ukazHlasku('Uloženo jen do zavření stránky (prohlížeč nedovolil trvalé uložení).');
    stav.pacient = p.id;
    stav.cerstvy = p.id;
    stav.cerstvyPodnos = zaznam.cas;
    ukazHlasku(`Uloženo k pacientovi ${p.id}`);
    ulozDoPameti(zaznam, j);
    zapisDoIris(zaznam).then(vysl => {
      if (vysl) {
        ukazHlasku(`Uloženo k pacientovi ${p.id} · v IRIS FHIR jako ${vysl.observation.ref}`);
        const radek = $('#podnosy li.cerstvy .stav');
        if (radek && !zaznam.kontrola) radek.textContent = '✓ v IRIS';
      }
      else if (zaznam.fhir && zaznam.fhir.stav === 'ceka') ukazHlasku(`Uloženo k pacientovi ${p.id} · IRIS nedostupný, zapíše se po připojení`);
      if (aktualniObrazovka === 'nis') nactiNis();
    });
    if (navigovat !== false) location.hash = `#/pacient/${p.id}`;
  }

  /* ================================================================ zápis do IRIS FHIR (přes server Dosyty)
     Jde jen kód z lístečku a čísla z měření. Fotka ne. Bez serveru (statický web) se nic neposílá. */
  function zaznamProIris(z) {
    return { pacient: z.pacient, den: z.den, kdy: z.kdy, jidlo_id: z.jidlo_id, nazev: z.nazev, vaha_g: z.vaha_g, faktor: z.faktor,
      rezim: z.rezim, kontrola: z.kontrola, cas: z.cas,
      slozky: z.slozky.map(s => ({ id: s.id, nazev: s.nazev, nalozeno_g: s.nalozeno_g, kcal: s.kcal, bilkoviny_g: s.bilkoviny_g,
        podil_snedeno: s.podil_snedeno, snedeno_g: s.snedeno_g, zbylo_g: s.zbylo_g, kcal_snedeno: s.kcal_snedeno,
        bilkoviny_snedeno_g: s.bilkoviny_snedeno_g })) };
  }

  async function zapisDoIris(z) {
    if (stav.rezim === 'staticky') return null;
    try {
      const odp = await fetch('api/fhir/zapis', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zaznam: zaznamProIris(z) }) });
      const data = await odp.json().catch(() => null);
      if (odp.status === 404 && !data) return null;          /* server bez napojení (starší verze) */
      if (!odp.ok || !data || !data.observation) throw new Error((data && data.chyba) || `HTTP ${odp.status}`);
      const ni = data.nutrition_intake || {};
      z.fhir = { stav: 'zapsano', ref: data.observation.ref, verze: data.observation.verze, r5: ni.ref || null, cas: isoCas(new Date()) };
      Uloziste.uloz(stav.zaznamy);
      return data;
    } catch (e) {
      z.fhir = { stav: 'ceka', chyba: String((e && e.message) || e) };
      Uloziste.uloz(stav.zaznamy);
      return null;
    }
  }

  /* záznamy, které se nepovedlo zapsat (IRIS byl vypnutý), se zapíšou, jakmile je spojení */
  let dozapisBezi = false;
  async function dozapisCekajici() {
    if (dozapisBezi) return 0;
    dozapisBezi = true;
    let n = 0;
    try {
      for (const z of stav.zaznamy.filter(x => x.fhir && x.fhir.stav === 'ceka')) if (await zapisDoIris(z)) n++;
    } finally { dozapisBezi = false; }
    if (n) ukazHlasku(`Do IRIS dopsáno ${n} ${tvar(n, 'čekající jídlo', 'čekající jídla', 'čekajících jídel')}.`);
    return n;
  }

  /* ================================================================ stav pacienta: V pořádku / Sledovat / Terapeut */
  function stavPacienta(pac) {
    const v = pac.v, dnes = pac.dny[6];
    if (v.serie >= 5 || v.upozorneni.some(u => u.uroven === 'vysoka')) return { klic: 'terapeut', text: 'Terapeut' };
    if (v.upozorneni.length || v.serie >= 2 || dnes.ceka.length || v.vzorce.some(z => z.zle) || proc(Math.min(dnes.pctE, dnes.pctB)) < 75) return { klic: 'sledovat', text: 'Sledovat' };
    return { klic: 'ok', text: 'V pořádku' };
  }
  function procPacienta(pac) {
    const v = pac.v, casti = [];
    if (v.serie >= 2) casti.push(`${v.serie}. den pod 75 %`);
    const zle = v.vzorce.find(z => z.zle);
    if (zle) casti.push(zle.text.charAt(0).toLowerCase() + zle.text.slice(1));
    else if (v.upozorneni[0] && !casti.length) casti.push(v.upozorneni[0].text.toLowerCase());
    return casti.length ? velke(casti.join(', ')) + '.' : 'Jí dobře.';
  }
  function nahledTaliru(podil) { return podil >= 0.8 ? 'ukazky/104600.jpg' : podil >= 0.45 ? 'ukazky/104437.jpg' : 'ukazky/104304.jpg'; }

  function grafTydne(pac, klic) {
    const max = Math.max(1.25, ...pac.dny.map(d => (klic === 'E' ? d.pctE : d.pctB)));
    const vyska = 130;
    const y = v => vyska - (Math.min(v, max) / max) * vyska;
    const sloupce = pac.dny.map((d, i) => {
      const v = klic === 'E' ? d.pctE : d.pctB;
      const trida = d.stav === 'nezname' ? 'nezname' : proc(v) >= 75 ? 'ok' : 'pod';
      return `<div class="g-sloupec g-${trida}" title="${h(d.popis)}: ${proc(v)} % cíle"><span class="g-bar" style="height:${Math.max(2, vyska - y(v)).toFixed(0)}px"></span><span class="g-den">${i === 6 ? 'dnes' : h(d.kratce)}</span></div>`;
    }).join('');
    return `<div class="graf" role="img" aria-label="${klic === 'E' ? 'Energie' : 'Bílkoviny'} za 7 dní v procentech cíle"><div class="g-plocha" style="height:${vyska}px">
      <span class="g-linka g-cil" style="bottom:${(vyska - y(1)).toFixed(0)}px"><i>cíl</i></span>
      <span class="g-linka g-ryska" style="bottom:${(vyska - y(0.75)).toFixed(0)}px"><i>75 %</i></span>${sloupce}</div></div>`;
  }
  function krivka(pac) {
    const w = 140, vy = 40, max = 1.3;
    const body = pac.dny.map((d, i) => [6 + i * ((w - 12) / 6), vy - 4 - (Math.min(d.pctE, max) / max) * (vy - 8)]);
    const r = vy - 4 - (0.75 / max) * (vy - 8);
    return `<svg class="krivka" viewBox="0 0 ${w} ${vy}" width="${w}" height="${vy}" aria-hidden="true">
      <line x1="0" x2="${w}" y1="${r.toFixed(1)}" y2="${r.toFixed(1)}" class="k-ryska"/>
      <polyline points="${body.map(b => b.map(x => x.toFixed(1)).join(',')).join(' ')}" class="k-cara"/>
      ${body.map((b, i) => `<circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="${i === 6 ? 3.5 : 2.2}" class="${proc(pac.dny[i].pctE) < 75 ? 'k-pod' : 'k-ok'}"/>`).join('')}</svg>`;
  }

  function jidloHtml(j, den) {
    if (j.stav === 'ceka') {
      return `<li class="jidlo jidlo-ceka"><span class="j-nahled prazdny"></span><div class="j-telo"><div class="jidlo-hlava"><span class="jidlo-kdy">${NAZVY[j.kdy]}</span><span class="jidlo-nazev">${h(j.nazev)}</span></div><p class="sede drobne">čeká na snímání</p></div><span class="jidlo-souhrn sede">?</span></li>`;
    }
    const slozky = j.slozky.map(s => `<li><span class="js-nazev">${h(s.kratce || s.nazev)}</span>${pruh(s.podil_snedeno, s.nazev + ': ')}<span class="js-cisla">${proc(s.podil_snedeno)} %</span></li>`).join('');
    const klik = j.zdroj === 'dosyta';
    const foto = j.foto || (HLAVNI_JIDLA.includes(j.kdy) ? nahledTaliru(j.podil_kcal) : null);
    return `<li class="jidlo${klik ? ' jidlo-klik' : ''}" ${klik ? `data-jidlo="${h(den.iso)}|${h(j.kdy)}" tabindex="0" role="button" aria-label="Jak jsme změřili: ${h(j.nazev)}"` : ''}>
      ${foto ? `<img class="j-nahled" src="${h(foto)}" alt="" loading="lazy">` : '<span class="j-nahled prazdny"></span>'}
      <div class="j-telo"><div class="jidlo-hlava"><span class="jidlo-kdy">${NAZVY[j.kdy]}</span><span class="jidlo-nazev">${h(j.nazev)}</span>${klik ? '<span class="zmereno">Jak jsme to změřili ›</span>' : ''}</div>
      <ul class="jidlo-slozky">${slozky}</ul></div>
      <span class="jidlo-souhrn${j.podil_kcal < 0.5 ? ' rajce' : ''}">${proc(j.podil_kcal)} %</span></li>`;
  }

  function vykresliPacienta(id) {
    const pac = vsichniPacienti().find(p => p.id === id);
    const el = $('#obr-pacient');
    if (!pac) { el.innerHTML = `<header class="titul"><h1>Pacient nenalezen</h1></header><a class="tlacitko druhotne" href="#/oddeleni">Oddělení</a>`; return; }
    stav.pacient = pac.id;
    const v = pac.v, ch = chybi(pac), st = stavPacienta(pac);
    const den = navrhJidelnicku(pac, v, 1)[0];
    const chybiNic = ch.dnesE < 1 && ch.dnesB < 1;
    const doporuceni = v.doporuceni.slice(0, 2).map(d => `<li><b>${h(d.nazev)}</b><span>${h(d.navrh)}</span><span class="duvod">${h(d.duvod)}</span></li>`).join('');
    const obed = den.polozky.find(x => x.slot === 'obed'), pol = den.polozky.find(x => x.slot === 'polevka');
    const radky = den.polozky.filter(x => x.slot !== 'polevka').map(x => x.slot === 'obed' && pol
      ? { ...x, nazev: `${x.nazev} + ${pol.nazev.toLowerCase()}`, expB: x.expB + pol.expB } : x).concat(den.pridavky);
    const navrh = radky.map(x => `<li${x.slot === 'pridavek' ? ' class="navic"' : ''}><span class="n-slot">${h(x.popis)}</span>
      <span class="n-jidlo"><b>${h(x.nazev)}${x.pocet > 1 ? ` ${x.pocet}×` : ''}</b><span>${h(x.duvod)}${x.uprava ? ` · ${h(x.uprava)}` : ''}</span></span><span class="n-bilk">+${kc(x.expB)} g</span></li>`).join('');
    const pokryti = (popis, cov) => `<div class="pokryti-radek"><span>${popis}</span><div class="pokryti-pruh"><span class="${proc(cov) >= 95 ? 'ok' : proc(cov) >= 75 ? 'skoro' : 'pod'}" style="width:${Math.min(100, proc(cov) / 1.3).toFixed(1)}%"></span><i style="left:${(100 / 1.3).toFixed(1)}%"></i></div><b>${proc(cov)} %</b></div>`;
    const jidla = pac.dny.slice(-2).reverse().map(d => `<h3 class="den-nadpis">${h(velke(d.popis))}</h3><ul class="skupina jidla">${d.jidla.filter(j => j.kdy !== 'svacina').map(j => jidloHtml(j, d)).join('')}</ul>`).join('');
    el.innerHTML = `
      <header class="titul titul-pacient">
        <p class="krok"><a href="#/oddeleni">‹ Oddělení</a></p>
        <h1>${h(pac.jmeno)} <span class="stav stav-${st.klic}">${st.text}</span></h1>
        <p class="podtitul">Pokoj ${h(pac.pokoj)} · ${pac.vek} let · cíl ${kc(pac.cil_kcal)} kcal a ${pac.cil_b} g bílkovin <span class="ukazkova">Ukázková data</span></p>
      </header>
      <section class="hlavni-karta stav-ram-${st.klic}"><div class="hk-telo">
        ${chybiNic ? `<p class="hk-cisla"><span class="obri zelene">Dnes nic nechybí</span></p>`
          : `<p class="hk-popis">${ch.neuplne ? 'Dnes zatím chybí' : 'Dnes chybí'}</p>
        <p class="hk-cisla"><span class="sp-cislo"><span class="obri rajce">${kc(ch.dnesE)}</span><span class="jednotka">kcal</span></span>
          <span class="sp-cislo"><span class="obri rajce">${kc(ch.dnesB)}</span><span class="jednotka">g bílkovin</span></span></p>`}
        <p class="hk-proc">${h(procPacienta(pac))}</p></div>
        ${(() => { const d = pac.dny[6], e = d.kcal / pac.cil_kcal, b = d.b / pac.cil_b;
          return `<div class="hk-kruhy">${prstence(e, b, { ryska: true, popis: `Dnes ${proc(e)} % energie a ${proc(b)} % bílkovin z cíle` })}
          <p class="pr-legenda"><span class="e">energie ${proc(e)} %</span><span class="b">bílkoviny ${proc(b)} %</span><span class="r">ryska 75 %</span></p></div>`; })()}
      </section>
      <section class="sekce" aria-labelledby="h-udelat">
        <h2 id="h-udelat">Co udělat</h2>
        <ul class="skupina proc">${doporuceni}</ul>
        <div class="udelat-akce"><button type="button" class="tlacitko hlavni" data-akce="terapeut">Poslat nutričnímu terapeutovi</button><span class="sede">Rozhoduje terapeut.</span></div>
      </section>
      <section class="sekce" aria-labelledby="h-zitra">
        <h2 id="h-zitra">Návrh na zítra</h2>
        <ul class="skupina navrh">${navrh}</ul>
        <div class="pokryti">${pokryti('Energie', den.covE)}${pokryti('Bílkoviny', den.covB)}</div>
        <p class="rozhoduje">Jídla FNUSA podle toho, co sní. Rozhoduje terapeut.</p>
      </section>
      <section class="sekce" aria-labelledby="h-tyden">
        <h2 id="h-tyden">7 dní</h2>
        <div class="grafy"><div><h3>Energie</h3>${grafTydne(pac, 'E')}</div><div><h3>Bílkoviny</h3>${grafTydne(pac, 'B')}</div></div>
      </section>
      <section class="sekce" aria-labelledby="h-jidla">
        <h2 id="h-jidla">Jídla</h2>
        ${jidla}
      </section>
      <p class="fhir-odkaz"><button type="button" class="tlacitko text male" data-akce="fhir">Export FHIR (NutritionIntake)</button>
        <a class="tlacitko text male" href="#/nis/${h(pac.id)}">Jak to vidí NIS ${IKONY.vpred}</a></p>`;
    el.dataset.pacient = pac.id;
  }

  /* ================================================================ oddělení */
  function vykresliOddeleni() {
    const pacienti = vsichniPacienti();
    const stavy = pacienti.map(stavPacienta);
    const n = stavy.filter(x => x.klic === 'terapeut').length, m = stavy.filter(x => x.klic === 'sledovat').length;
    const radky = pacienti.map((p, i) => {
      const dnes = p.dny[6], st = stavy[i];
      const cislo2 = (x, popis) => `<span class="o-cislo ${dnes.stav === 'nezname' ? 'sede' : proc(x) < 75 ? 'rajce' : ''}">${proc(x)}<small> %</small><span>${popis}</span></span>`;
      return `<li><a href="#/pacient/${h(p.id)}" class="${stav.cerstvy === p.id ? 'cerstvy' : ''}">
        <span class="o-kdo"><b>${h(p.jmeno)}</b><span>pokoj ${h(p.pokoj)}</span></span>
        ${cislo2(dnes.pctE, dnes.stav === 'nezname' ? 'energie zatím' : 'energie')}${cislo2(dnes.pctB, 'bílkoviny')}
        <span class="o-krivka">${krivka(p)}</span>
        <span class="stav stav-${st.klic}">${st.text}</span>
        <span class="r-sipka">${IKONY.vpred}</span></a></li>`;
    }).join('');
    $('#obr-oddeleni').innerHTML = `
      <header class="titul">
        <p class="krok">${h(D.ODDELENI)} · dnes ${h(OKNO[6].datumText)} <span class="ukazkova">Ukázková data</span></p>
        <h1>${n} ${tvar(n, 'pacient potřebuje', 'pacienti potřebují', 'pacientů potřebuje')} pozornost</h1>
        <p class="podtitul">${m ? `${m} sledovat · ` : ''}seřazeno podle rizika</p>
      </header>
      <ul class="skupina oddeleni">${radky}</ul>
      <p class="poznamka-pod">Čísla: dnešní energie a bílkoviny v % cíle. Křivka: energie 7 dní, ryska 75 %. <button type="button" class="tlacitko text male" data-akce="obnovit">Obnovit ukázková data</button></p>`;
    stav.cerstvy = null;
  }

  /* ================================================================ stanice: dnešní podnosy */
  function podnosyDnes() {
    const dnes = OKNO[6].iso;
    const ulozene = stav.zaznamy.filter(z => z.den === dnes).map(z => {
      const kcal = soucet(z.slozky, 'kcal'), sn = soucet(z.slozky, 'kcal_snedeno');
      return { cas: z.cas, kod: z.pacient, foto: z.foto, podil: kcal ? sn / kcal : 0, kcal: sn, b: soucet(z.slozky, 'bilkoviny_snedeno_g'),
        stav: z.kontrola ? 'kos' : z.fhir && z.fhir.stav === 'zapsano' ? 'iris' : 'ok', nove: true };
    }).sort((a, b) => (a.cas < b.cas ? 1 : -1));
    const zaklad = new Date(Date.now() - 6 * 60000);   /* ukázkové podnosy: posledních pár minut */
    const vzor = D.PACIENTI.map((p, i) => {
      const pac = sestavPacienta(p, OKNO, []);
      const ob = pac.dny[6].jidla.find(j => j.kdy === 'obed');
      if (!ob || ob.stav !== 'zmereno') return null;
      return { kod: p.id, podil: ob.podil_kcal, kcal: ob.kcal_snedeno, b: ob.bilkoviny_snedeno_g, stav: 'ok' };
    }).filter(Boolean);
    vzor.splice(2, 0, { kod: '4410', podil: 0.62, kcal: 398, b: 19, stav: 'kos' });
    vzor.splice(5, 0, { kod: null, podil: 0.81, kcal: 512, b: 26, stav: 'neprirazeno' });
    vzor.forEach((r, i) => { const d = new Date(zaklad.getTime() - i * 4 * 60000); r.cas = isoCas(d); r.foto = nahledTaliru(r.podil); });
    return { ulozene, vzor };
  }

  function vykresliStanici() {
    const { ulozene, vzor } = podnosyDnes();
    const vse = [...ulozene, ...vzor];
    const kontrola = vse.filter(r => r.stav !== 'ok' && r.stav !== 'iris').length;
    const STAV = { ok: ['ok', '✓ uloženo'], iris: ['ok', '✓ v IRIS'], kos: ['sledovat', 'zkontroluj koš'], neprirazeno: ['terapeut', 'nepřiřazeno'] };
    $('#souhrn-dne').innerHTML = `
      <div><span class="obri">${37 + ulozene.length}</span><span class="jednotka">podnosů změřeno</span></div>
      <div><span class="obri zelene">0</span><span class="jednotka">minut psaní</span></div>
      <div><span class="obri ${kontrola ? 'mas' : ''}">${kontrola}</span><span class="jednotka">ke kontrole</span></div>`;
    $('#podnosy').innerHTML = vse.slice(0, 9).map(r => {
      const p = r.kod && pacientPodleId(r.kod);
      const [tr, text] = STAV[r.stav];
      return `<li class="${r.nove && r.cas === stav.cerstvyPodnos ? 'cerstvy' : ''}">
        <span class="p-cas">${casText(r.cas)}</span>
        <img class="p-nahled" src="${h(r.foto)}" alt="" loading="lazy">
        <span class="p-kod"><b>${r.kod ? h(r.kod) : '—'}</b><span>${p ? h(p.jmeno) : r.kod ? 'lísteček' : 'bez kódu'}</span></span>
        <span class="p-pruh">${pruh(r.podil, '')}<b>${proc(r.podil)} %</b><span class="p-zivinny">${kc(r.kcal)} kcal · ${kc(r.b)} g bílkovin</span></span>
        <span class="stav stav-${tr}">${text}</span></li>`;
    }).join('');
  }

  /* ================================================================ NIS (napojení): karta pacienta, jak ji čte nemocniční systém
     Živě z IRIS FHIR přes server Dosyty (R4 Observation). Bez IRIS: ukázka z prohlížeče (localStorage + ukázková data). */
  const CTVRTINY = [[0.125, '0', 'méně než ¼'], [0.375, '1/4', '¼ porce'], [0.625, '1/2', '½ porce'], [0.875, '3/4', '¾ porce'], [9, '1', 'celá porce']];
  const VOLBY_P1146 = [['1/4', '¼'], ['1/2', '½'], ['3/4', '¾'], ['1', 'celá']];
  const ctvrtinaZ = podil => { const c = CTVRTINY.find(([hr]) => podil < hr) || CTVRTINY[4]; return { kod: c[1], text: c[2] }; };
  const OBNOVA_NIS_MS = 5000;
  const nis = { kod: null, nacitaniKod: null, stav: null, data: null, pacienti: null, chyba: null, vybrany: null, den: null, otisk: '', videne: null, cerstve: new Set(), casovac: null, nacitani: null };

  async function ziskejJson(url) {
    try {
      const odp = await fetch(url, { cache: 'no-store' });
      const data = await odp.json().catch(() => null);
      return { ok: odp.ok, status: odp.status, data };
    } catch (e) { return { ok: false, status: 0, data: null }; }
  }

  function kdyText(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const den = isoDen(d);
    const popis = den === OKNO[6].iso ? 'dnes' : den === OKNO[5].iso ? 'včera' : datumKratce(d);
    return `${popis} ${d.getHours()}:${dvojmistne(d.getMinutes())}`;
  }

  /* řádek NIS ze záznamu v prohlížeči nebo z ukázkových dat (stejný tvar, jaký vrací server z Observation) */
  function radekZJidla(pac, den, j) {
    const cas = new Date(den.datum);
    cas.setHours(CAS[j.kdy][0], CAS[j.kdy][1], 0, 0);
    const podil = j.kcal ? j.kcal_snedeno / j.kcal : 0, c = ctvrtinaZ(podil);
    const z = j.zdroj === 'dosyta' && stav.zaznamy.find(x => x.pacient === pac.id && x.den === den.iso && x.kdy === j.kdy);
    return { ref: null, zdroj: j.zdroj === 'dosyta' ? 'prohlizec' : 'ukazka', fhir: z && z.fhir, cas: isoCas(cas), chod: j.kdy, chod_text: NAZVY[j.kdy],
      jidlo: j.nazev, procent: Math.round(podil * 1000) / 10, kcal: j.kcal_snedeno, kcal_porce: j.kcal, bilkoviny: j.bilkoviny_snedeno_g,
      bilkoviny_porce: j.bilkoviny_g, ctvrtina: c.kod, ctvrtina_text: c.text, stav: j.kontrola ? 'preliminary' : 'final',
      slozky: j.slozky.map(s => ({ id: s.id, nazev: s.nazev, snedeno_g: s.snedeno_g, nalozeno_g: s.nalozeno_g, procent: proc(s.podil_snedeno) })),
      den, j, pac };
  }

  function nisZProhlizece(kod) {
    const p = pacientPodleId(kod) || pacientPodleId(vychoziPacient());
    const pac = sestavPacienta(p, OKNO, stav.zaznamy);
    const zaznamy = [];
    for (const den of pac.dny.slice(-2).reverse()) {
      for (const j of den.jidla.slice().reverse()) if (j.stav === 'zmereno' && j.kdy !== 'sipping') zaznamy.push(radekZJidla(pac, den, j));
    }
    zaznamy.sort((a, b) => (a.cas < b.cas ? 1 : -1));
    /* naposledy uložené jídlo ze stanice má přednost před ukázkovými daty */
    const ulozene = zaznamy.filter(x => x.zdroj === 'prohlizec').map(x => ({ x, z: stav.zaznamy.find(y => y.pacient === p.id && y.den === x.den.iso && y.kdy === x.chod) }))
      .filter(o => o.z).sort((a, b) => (a.z.cas < b.z.cas ? 1 : -1))[0];
    return { vychozi: ulozene ? ulozene.x.chod + ulozene.x.cas : null, pacient: { kod: p.id, jmeno: p.jmeno, vek: p.vek, narozen: String(new Date().getFullYear() - p.vek), vaha_kg: p.kg,
      misto: `${D.ODDELENI} · pokoj ${p.pokoj}`, cil_kcal: pac.cil_kcal, cil_bilkoviny: pac.cil_b, ukazkova_data: true }, zaznamy };
  }

  async function nactiNis() {
    if (nis.nacitani) return nis.nacitaniKod === nis.kod ? nis.nacitani : nis.nacitani.then(nactiNis);
    nis.nacitaniKod = nis.kod;
    nis.nacitani = (async () => {
      await null;   /* až po dokončení trasa(), ať aktualniObrazovka už platí */
      const kod = nis.kod;
      const st = stav.rezim === 'staticky' ? { ok: false, status: 0, data: null } : await ziskejJson('api/fhir/stav');
      nis.stav = st.ok && st.data ? st.data : { pripojeno: false, bezServeru: true };
      if (nis.stav.pripojeno) {
        await dozapisCekajici();
        const [pac, seznam] = await Promise.all([ziskejJson(`api/fhir/pacient/${encodeURIComponent(kod)}`), ziskejJson('api/fhir/pacienti')]);
        if (seznam.ok && seznam.data) nis.pacienti = seznam.data.pacienti.filter(x => x.kod);
        nis.data = pac.ok ? pac.data : null;
        nis.chyba = pac.ok ? null : ((pac.data && pac.data.chyba) || 'Data z IRIS se nepodařilo načíst.');
        if (nis.data) for (const z of nis.data.zaznamy) z.zdroj = 'iris';
      } else {
        nis.pacienti = null;
        nis.data = nisZProhlizece(kod);
        nis.chyba = null;
      }
      /* nové nebo změněné záznamy se na chvíli zvýrazní (zápis ze stanice se objeví sám) */
      const klice = new Set((nis.data ? nis.data.zaznamy : []).map(z => `${z.ref || z.chod + z.cas}@${z.verze || ''}`));
      nis.cerstve = new Set(nis.videne && nis.videne.kod === kod ? [...klice].filter(k => !nis.videne.klice.has(k)) : []);
      if (nis.cerstve.size && nis.data && nis.data.zaznamy[0]) { nis.vybrany = null; nis.den = null; }   /* ukaž nejnovější */
      nis.videne = { kod, klice };
      if (aktualniObrazovka !== 'nis' || kod !== nis.kod) return;
      const otisk = JSON.stringify([nis.stav, nis.data && { ...nis.data, nacteno: null }, nis.pacienti, nis.chyba, nis.vybrany, nis.den]);
      if (otisk !== nis.otisk) { nis.otisk = otisk; vykresliNis(); } else aktualizujCasNis();
    })().finally(() => { nis.nacitani = null; });
    return nis.nacitani;
  }

  function aktualizujCasNis() {
    const el = $('#nis-nacteno');
    if (el) el.textContent = `načteno ${casText(new Date().toISOString())}:${dvojmistne(new Date().getSeconds())}`;
  }

  function spustNis(kod) {
    const novy = kod || nis.kod || stav.pacient || vychoziPacient();
    const zmena = novy !== nis.kod;
    if (zmena) { nis.kod = novy; nis.vybrany = null; nis.den = null; nis.otisk = ''; nis.data = null; nis.chyba = null; }
    stav.pacient = pacientPodleId(novy) ? novy : stav.pacient;
    if (!nis.stav || zmena) vykresliNis();   /* hned: výběr pacienta a „načítám“ */
    nactiNis();
    clearInterval(nis.casovac);
    nis.casovac = setInterval(() => { if (document.visibilityState === 'visible' && aktualniObrazovka === 'nis') nactiNis(); }, OBNOVA_NIS_MS);
  }
  function zastavNis() { clearInterval(nis.casovac); nis.casovac = null; }

  function stavSpojeniHtml(st) {
    if (!st) return `<p class="nis-spojeni ceka" role="status"><span class="nis-tecka"></span>Připojuji k IRIS FHIR…</p>`;
    if (st.pripojeno) {
      const r5 = st.r5 && st.r5.pripojeno ? ` · R5 NutritionIntake` : '';
      return `<p class="nis-spojeni ok" role="status" title="${h(st.software || '')} · ${h(st.url || '')}"><span class="nis-tecka"></span>
        <b>Připojeno k IRIS FHIR</b> · R4 ${h(st.verze || '')} · ${cislo(st.pocet_zaznamu || 0)} ${tvar(st.pocet_zaznamu || 0, 'záznam', 'záznamy', 'záznamů')}${r5}</p>`;
    }
    const popis = st.bezServeru ? 'ukázka z prohlížeče' : `ukázka z prohlížeče · ${h(st.duvod || '')}`;
    return `<p class="nis-spojeni vypnuto" role="status"><span class="nis-tecka"></span><b>IRIS není připojen</b> · ${popis}</p>`;
  }

  /* ---------- vzhled: karta pacienta webového klienta NIS, jak ji otevře lékař (kořen .nisw, styly v styl.css pod .nisw) ----------
     Stejně jako slajd 8n prezentace, podle veřejné dokumentace výrobce (podklady/nis-reserse.md): modrošedé okno, horní lišta
     s otevřenými kartami pacientů, záhlaví pacienta se štítky, sbalené levé menu, záložky panelu a modul Sledování nutrice
     s tabulkou „Příjem nutričních složek“ (sloupec Snědl) a „Nutriční souhrn“. Bez loga a názvu výrobce, místo loga štítek
     „Simulace · ukázková data“. Ikony jsou vlastní čárové. Data jsou pořád živě z IRIS (nebo z prohlížeče), jen jinak oblečená. */
  const NWI = {
    domu: '<path d="M3.5 11.2 12 4l8.5 7.2M6 9.6V20h4.4v-5.6h3.2V20H18V9.6"/>',
    hledat: '<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5.3 5.3"/>',
    oko: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3.2"/>',
    zavrit: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    dolu: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
    nahoru: '<path d="m6.5 14.5 5.5-5.5 5.5 5.5"/>',
    uzivatel: '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="10.2" r="3"/><path d="M6.6 18.2c1.3-2 3.1-3 5.4-3s4.1 1 5.4 3"/>',
    napoveda: '<circle cx="12" cy="12" r="8.8"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.9-1.2 1.8v.4M12 16.9v.1"/>',
    alarm: '<path d="M7 17v-4.5a5 5 0 0 1 10 0V17M4.5 17h15v3h-15ZM12 3.5V5M5.2 6.2l1 1M18.8 6.2l-1 1"/>',
    zvonek: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15ZM10 20.5h4"/>',
    luzko: '<path d="M3 6v13M3 15.5h18V19M21 15.5V13a3 3 0 0 0-3-3h-7v5.5"/><circle cx="7" cy="12" r="1.8"/>',
    zpravy: '<path d="M6 3.5h8l4 4v13H6ZM14 3.5v4h4M12 10.5v6M9 13.5h6"/>',
    pozadavky: '<path d="M6 3.5h8l4 4v13H6ZM14 3.5v4h4M9 14h6M12.6 11.4 15.2 14l-2.6 2.6"/>',
    lab: '<path d="M7.5 4v12a2 2 0 0 0 4 0V4M13.5 4v12a2 2 0 0 0 4 0V4M6.2 4h6.6M12.2 4h6.6M7.5 11h4M13.5 13h4"/>',
    ordinace: '<path d="M3.5 6.5h7M3.5 12h5M3.5 17.5h5M13 16.5l5-5a2.6 2.6 0 0 1 3.7 3.7l-5 5a2.6 2.6 0 0 1-3.7-3.7ZM15.5 14l3.7 3.7"/>',
    nutrice: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0ZM9 3.8c-.9 1 .9 2.2 0 3.6M12.5 3.8c-.9 1 .9 2.2 0 3.6M16 3.8c-.9 1 .9 2.2 0 3.6"/>',
    teplotka: '<path d="M4 4v16h16M7 15l3.5-4 3 2.5L19 7"/>',
    rx: '<path d="M6.5 20V4h5a3.5 3.5 0 0 1 0 7h-5M10.5 11l8 9.5M18.5 13.5 12.8 20"/>',
    tecky: '<circle cx="12" cy="5.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.3" fill="currentColor" stroke="none"/>',
    menu: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M9 4v16M12.8 9.4 15.4 12l-2.6 2.6"/>',
    zmensit: '<path d="M14 10l6-6M14 10V5.6M14 10h4.4M10 14l-6 6M10 14v4.4M10 14H5.6"/>',
    zvetsit: '<path d="M14 10l6-6M20 4h-4.4M20 4v4.4M10 14l-6 6M4 20h4.4M4 20v-4.4"/>',
    podani: '<path d="M3.5 15h3l3.5 2h5a1.5 1.5 0 0 0 0-3h-3M6.5 15v5h-3M15.5 15.5l3.6-2.1a1.5 1.5 0 0 1 1.5 2.6l-5.1 3.4-1 .4M12 3.5v7.5M9 6.5l3-3 3 3"/>',
    bezNutrice: '<path d="M3.8 12.6l4.8-4.8a3 3 0 0 1 4.2 4.2L8 16.8a3 3 0 0 1-4.2-4.2ZM6.2 10.2l4.2 4.2"/><circle cx="17" cy="16.5" r="3.8"/><path d="m14.3 19.2 5.4-5.4"/>',
    obnovit: '<path d="M19.5 12a7.5 7.5 0 0 1-13.1 5M4.5 12a7.5 7.5 0 0 1 13.1-5M17.8 3.4V7h-3.6M6.2 20.6V17h3.6"/>',
    kalendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="1.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    kalendarDen: '<rect x="4" y="5.5" width="16" height="14.5" rx="1.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><rect x="10" y="13" width="4" height="3.5" fill="currentColor" stroke="none"/>',
    dvaVlevo: '<path d="m12 6-6 6 6 6M18 6l-6 6 6 6"/>',
    vlevo: '<path d="m14.5 6-6 6 6 6"/>',
    vpravo: '<path d="m9.5 6 6 6-6 6"/>',
    naKonec: '<path d="M4 12h11.5M11.5 8l4 4-4 4M19.5 6v12"/>',
    json: '<path d="M8.5 4.5c-2 0-2.5 1-2.5 2.5v2.2c0 1.3-.7 2.3-2 2.8 1.3.5 2 1.5 2 2.8V17c0 1.5.5 2.5 2.5 2.5M15.5 4.5c2 0 2.5 1 2.5 2.5v2.2c0 1.3.7 2.3 2 2.8-1.3.5-2 1.5-2 2.8V17c0 1.5-.5 2.5-2.5 2.5"/>',
  };
  const nwi = (id, trida) => `<svg class="nwi${trida ? ' ' + trida : ''}" viewBox="0 0 24 24" aria-hidden="true">${NWI[id]}</svg>`;
  const DNY_PLNE = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];
  const klicZaznamu = x => x.ref || x.chod + x.cas;
  const denZaznamu = x => (x && x.cas ? isoDen(new Date(x.cas)) : null);
  const datumNis = d => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
  const datumPoleNis = d => `${dvojmistne(d.getDate())}.${dvojmistne(d.getMonth() + 1)}.${d.getFullYear()}`;
  const casNis = iso => { if (!iso) return ''; const d = new Date(iso); return `${datumNis(d)}&nbsp;&nbsp;${d.getHours()}:${dvojmistne(d.getMinutes())}`; };
  const dvaMista = n => (n == null || Number.isNaN(Number(n)) ? '' : cislo(n, 2));
  /* „Jaroslav N.“ → příjmení tučně napřed, jako v záhlaví NIS: „N. Jaroslav“ */
  function jmenoNis(jmeno, kod) {
    const t = String(jmeno || '').trim().split(/\s+/).filter(Boolean);
    if (!t.length) return h(kod || 'bez jména');
    if (t.length === 1) return `<b>${h(t[0])}</b>`;
    const prijmeni = t.pop();
    return `<b>${h(prijmeni)}</b> ${h(t.join(' '))}`;
  }

  /* odkud záznam je a tlačítka na surový FHIR (IRIS živě, nebo záznam sestavený v prohlížeči) */
  function zdrojNisHtml(z) {
    if (z.zdroj === 'iris') {
      return {
        text: `zdroj: <b>Dosyta</b> · IRIS FHIR R4 ${h(z.ref)}${z.verze && z.verze !== '1' ? ` (verze ${h(z.verze)})` : ''}${z.r5_ref ? ` · R5 ${h(z.r5_ref)}` : ''}`,
        tlacitka: `<button type="button" class="nisw-tl" data-fhir="r4/${h(z.ref)}">${nwi('json')}FHIR JSON</button>${z.r5_ref ? `<button type="button" class="nisw-tl" data-fhir="r5/${h(z.r5_ref)}">${nwi('json')}R5 NutritionIntake</button>` : ''}`,
      };
    }
    const popis = z.zdroj === 'prohlizec' ? 'uloženo na stanici v tomto prohlížeči' : 'ukázková data';
    const fronta = z.fhir && z.fhir.stav === 'ceka' ? ' · čeká na zápis do IRIS' : z.fhir && z.fhir.ref ? ` · v IRIS ${h(z.fhir.ref)}` : '';
    return {
      text: `zdroj: <b>Dosyta</b> · FHIR NutritionIntake · ${popis}${fronta}`,
      tlacitka: `<button type="button" class="nisw-tl" data-fhir-mistni="${h(z.chod)}|${h(z.den.iso)}">${nwi('json')}FHIR JSON</button>`,
    };
  }

  function vykresliNis() {
    const el = $('#obr-nis');
    const st = nis.stav, d = nis.data;
    const zive = !!(st && st.pripojeno);
    const pacienti = zive && nis.pacienti && nis.pacienti.length ? nis.pacienti : D.PACIENTI.map(p => ({ kod: p.id, jmeno: p.jmeno }));
    const hlava = `
      <header class="titul">
        <p class="krok">NIS · napojení na nemocniční systém</p>
        <h1>Karta pacienta v NIS</h1>
        <p class="podtitul">Lékař otevře kartu pacienta a v záložce Sledování nutrice vidí, co zapsala Dosyta. ${zive ? 'Čte se živě z FHIR serveru IRIS, ne z aplikace.' : 'Bez IRIS ukazujeme data uložená v tomto prohlížeči.'}</p>
        ${stavSpojeniHtml(st)}
      </header>`;

    /* výběr pacienta (seznam z IRIS, bez IRIS ukázkoví pacienti): ovládání ukázky nad oknem NIS */
    const vyber = `<div class="nis-vyber" role="group" aria-label="Pacient">${pacienti.map(p =>
      `<a href="#/nis/${h(p.kod)}" class="${p.kod === nis.kod ? 'vybrany' : ''}" ${p.kod === nis.kod ? 'aria-current="true"' : ''}><b>${h(p.jmeno || 'bez jména')}</b><span>${h(p.kod)}</span></a>`).join('')}</div>`;
    /* horní lišta: štítek simulace místo loga, domů, Vyhledat, otevřená karta pacienta, vpravo pracoviště a lékař */
    const aktivniP = pacienti.find(p => p.kod === nis.kod) || { kod: nis.kod, jmeno: d && d.pacient && d.pacient.jmeno };
    const karty = `<span class="nisw-karta aktivni" title="lísteček ${h(aktivniP.kod)}">${nwi('oko', 'nisw-karta-ik')}<span>${jmenoNis(aktivniP.jmeno, aktivniP.kod)}</span>${nwi('zavrit', 'nisw-x')}</span>`;
    const lista = `
      <div class="nisw-lista">
        <span class="nisw-sim">Simulace · ukázková data</span>
        ${nwi('domu', 'nisw-lista-ik')}
        <span class="nisw-hledat">${nwi('hledat', 'nisw-lista-ik')}Vyhledat</span>
        ${karty}
        <span class="nisw-lista-vpravo">
          <span class="nisw-kod-tmavy">INT-B</span><span>${h(D.ODDELENI)}</span>${nwi('dolu', 'nisw-sipka')}
          <span class="nisw-uziv">${nwi('uzivatel')}lékař · INT-B</span>${nwi('dolu', 'nisw-sipka')}
          ${nwi('napoveda', 'nisw-lista-mala')}${nwi('alarm', 'nisw-lista-mala')}${nwi('zvonek', 'nisw-lista-mala')}
        </span>
      </div>`;
    const menu = `
      <div class="nisw-menu" aria-hidden="true">
        ${nwi('zpravy')}${nwi('pozadavky')}${nwi('lab')}${nwi('ordinace')}${nwi('nutrice', 'nisw-menu-aktivni')}${nwi('teplotka')}${nwi('rx')}${nwi('tecky')}
        ${nwi('menu', 'nisw-menu-dole')}
      </div>`;
    const zalozky = `
      <div class="nisw-zalozky" aria-hidden="true">
        <span class="nisw-aktivni">Sledování nutrice${nwi('zavrit', 'nisw-x')}</span>
        <span>Vše</span><span>Dekurzy</span><span>Lék. dokumentace</span><span>Konzilia</span><span>LAB</span><span>Ošetřovatelská dokumentace</span><span>Ordinace</span>
        <span class="nisw-zal-vpravo">${nwi('zmensit')}${nwi('zvetsit')}</span>
      </div>`;
    const nastroje = `
      <div class="nisw-nastroje">
        <span>${nwi('podani')}Po podáních</span>
        <span>${nwi('bezNutrice')}Včetně léků bez nutrice</span>
        <button type="button" class="nisw-nastroj" data-akce="nis-obnovit">${nwi('obnovit')}Obnovit</button>
        ${nwi('tecky')}
        <span class="nisw-nacteno" id="nis-nacteno"></span>
      </div>`;
    const okno = (pacientHtml, telo) => `${hlava}${vyber}
      <div class="nisw-obal"><div class="nisw" role="region" aria-label="Simulace karty pacienta v nemocničním informačním systému">
        ${lista}${pacientHtml}
        <div class="nisw-telo">${menu}<div class="nisw-panel">${zalozky}${nastroje}${telo}</div></div>
      </div></div>`;
    const prazdnaHlava = `<div class="nisw-pacient"><p class="nisw-pac-1"><span class="nisw-jmeno">${h((pacienti.find(p => p.kod === nis.kod) || {}).jmeno || nis.kod || '')}</span></p><p class="nisw-pac-2"><span>lísteček ${h(nis.kod || '')}</span></p></div>`;

    if (!st || (!d && !nis.chyba)) {
      el.innerHTML = okno(prazdnaHlava, `<div class="nisw-hlaska" role="status"><span class="nisw-tocitko" aria-hidden="true"></span>${zive || !st ? 'Načítám z IRIS…' : 'Načítám…'}</div>`);
      return;
    }
    if (!d) {
      el.innerHTML = okno(prazdnaHlava, `<div class="nisw-hlaska nisw-chyba" role="alert"><b>Pacienta se nepodařilo načíst.</b> ${h(nis.chyba || '')}
        <button type="button" class="nisw-tl" data-akce="nis-obnovit">${nwi('obnovit')}Zkusit znovu</button></div>`);
      return;
    }

    const p = d.pacient, zaznamy = d.zaznamy || [];
    /* medikační den: jeden den jako v modulu; výchozí je den vybraného (nebo nejnovějšího) záznamu, šipkami po dnech se záznamy */
    const dny = [...new Set(zaznamy.map(denZaznamu).filter(Boolean))].sort();
    let z = zaznamy.find(x => klicZaznamu(x) === nis.vybrany) || zaznamy.find(x => !x.ref && x.chod + x.cas === d.vychozi) || zaznamy[0];
    const den = nis.den && dny.includes(nis.den) ? nis.den : (denZaznamu(z) || dny[dny.length - 1] || OKNO[6].iso);
    const radkyDne = zaznamy.filter(x => denZaznamu(x) === den)
      .sort((a, b) => (PORADI.indexOf(a.chod) - PORADI.indexOf(b.chod)) || (a.cas < b.cas ? -1 : 1));
    if (!radkyDne.includes(z)) z = radkyDne[radkyDne.length - 1];
    const iDne = dny.indexOf(den);
    const denD = new Date(`${den}T12:00:00`), dalsiD = new Date(denD.getTime() + DEN_MS);
    const posledni = radkyDne.map(x => x.zmeneno || x.zapsano || x.cas).filter(Boolean).sort().pop();

    const refy = [p.ref, p.pobyt_ref].filter(Boolean).map(h).join(' · ');
    const pacientHtml = `
      <div class="nisw-pacient">
        <p class="nisw-pac-1">
          <span class="nisw-jmeno">${jmenoNis(p.jmeno, p.kod)}</span>
          ${p.vek ? `<span>${h(p.vek)} let</span>` : ''}
          <span class="nisw-par"><span class="nisw-stitek">lísteček</span>${h(p.kod)}</span>
          ${p.narozen ? `<span>nar. ${h(p.narozen)}</span>` : ''}
          ${p.ukazkova_data ? '<span class="nisw-stitek">ukázková data</span>' : ''}
        </p>
        <p class="nisw-pac-2">
          ${p.vaha_kg ? `<span>${cislo(p.vaha_kg)} kg</span>` : ''}
          <span class="nisw-par">${nwi('luzko')}${h(p.misto || D.ODDELENI)}</span>
          ${refy ? `<span class="nisw-par"><span class="nisw-stitek">${zive ? 'IRIS FHIR' : 'prohlížeč'}</span>${refy}</span>` : `<span class="nisw-par"><span class="nisw-stitek">prohlížeč</span>ukázka bez IRIS</span>`}
        </p>
      </div>`;

    const sipka = (smer, ik, cil, popis) => `<button type="button" class="nisw-sipka-tl" data-nis-den="${cil == null ? '' : h(cil)}"${cil == null ? ' disabled' : ''} aria-label="${popis}" title="${popis}">${nwi(ik)}</button>`;
    const datumRadek = `
      <div class="nisw-datum-radek">
        <span class="nisw-datum">${datumPoleNis(denD)}${nwi('kalendar')}</span>
        <b>09:00 - ${datumNis(dalsiD)} 8:59</b>
        <b>${DNY_PLNE[denD.getDay()]}</b>
        <span class="nisw-sipky">
          ${sipka('prvni', 'dvaVlevo', iDne > 0 ? dny[0] : null, 'První den se záznamy')}
          ${sipka('predchozi', 'vlevo', iDne > 0 ? dny[iDne - 1] : null, 'Předchozí den')}
          ${sipka('dnes', 'kalendarDen', dny.includes(OKNO[6].iso) && den !== OKNO[6].iso ? OKNO[6].iso : null, 'Dnes')}
          ${sipka('dalsi', 'vpravo', iDne >= 0 && iDne < dny.length - 1 ? dny[iDne + 1] : null, 'Další den')}
          ${sipka('posledni', 'naKonec', iDne >= 0 && iDne < dny.length - 1 ? dny[dny.length - 1] : null, 'Poslední den se záznamy')}
        </span>
        <b>akt. epizoda</b>
        <span class="nisw-prepinac" aria-hidden="true"><i>kJ</i><i class="nisw-zap">kcal</i></span>
        ${posledni ? `<span class="nisw-zmena">Poslední změna: Dosyta&nbsp;&nbsp;${casNis(posledni)}</span>` : ''}
      </div>`;

    /* Příjem nutričních složek: řádek = jídlo ze záznamu FHIR; Snědl = změřený podíl energie (místo odhadu 0/25/50/100 %) */
    const radky = radkyDne.map(x => {
      const klic = klicZaznamu(x), cerstvy = nis.cerstve.has(`${klic}@${x.verze || ''}`), vybrany = x === z;
      const ctvrt = (VOLBY_P1146.find(v => v[0] === x.ctvrtina) || ['', 'méně než ¼'])[1];
      let radek = `<tr class="nisw-radek${vybrany ? ' vybrany' : ''}${cerstvy ? ' cerstvy' : ''}" data-nis-zaznam="${h(klic)}" tabindex="0" aria-label="${h((x.chod_text || NAZVY[x.chod] || '') + ' ' + kdyText(x.cas))}"${vybrany ? ' aria-current="true"' : ''}>
        <td class="ro">Dieta</td>
        <td class="ro">${h(x.chod_text || NAZVY[x.chod] || '')} - ${h(x.jidlo || '')}${cerstvy ? ' <span class="nisw-novy">nový</span>' : ''}${x.stav === 'preliminary' ? ' <span class="nisw-kontrola">ke kontrole</span>' : ''}</td>
        <td class="nisw-snedl" title="P.1146 snědeno: ${h(ctvrt)}"><b>${x.procent == null ? '' : `${cislo(Math.round(x.procent))}%`}</b></td>
        <td>${casNis(x.cas)}</td>
        <td class="c">${dvaMista(x.kcal)}</td>
        <td class="c">${dvaMista(x.bilkoviny)}</td>
        <td class="nisw-akce">${x.zdroj === 'iris'
          ? `<button type="button" class="nisw-ik-tl" data-fhir="r4/${h(x.ref)}" title="FHIR JSON z IRIS" aria-label="FHIR JSON">${nwi('json')}</button>`
          : `<button type="button" class="nisw-ik-tl" data-fhir-mistni="${h(x.chod)}|${h(x.den.iso)}" title="FHIR JSON" aria-label="FHIR JSON">${nwi('json')}</button>`}</td>
      </tr>`;
      if (vybrany) {
        const zdroj = zdrojNisHtml(x);
        const slozky = (x.slozky || []).map(s => `${(s.procent || 0) < 50 ? `<b class="nisw-malo">${h(s.nazev)} ${s.procent == null ? '?' : s.procent} %</b>` : `${h(s.nazev)} ${s.procent == null ? '?' : s.procent} %`}`).join(' · ');
        radek += `<tr class="nisw-detail"><td></td><td colspan="6"><div>
          <span>${zdroj.text} · P.1146 snědeno: ${h(ctvrt)}${x.kcal_porce ? ` · z porce ${kc(x.kcal_porce)} kcal a ${cislo(x.bilkoviny_porce || 0, 1)} g bílkovin` : ''}</span>
          ${slozky ? `<span>${slozky}</span>` : ''}
          <span class="nisw-detail-tl">${zdroj.tlacitka}</span></div></td></tr>`;
      }
      return radek;
    }).join('');
    const prazdne = `<tr class="nisw-prazdny"><td colspan="7"><b>${zaznamy.length ? 'Tento den není žádný záznam jídla.' : `V ${zive ? 'IRIS' : 'prohlížeči'} zatím není žádný záznam jídla tohoto pacienta.`}</b>
      Na Stanici: Naskenovat další podnos → Uložit k pacientovi. Za pár sekund se záznam objeví tady.</td></tr>`;
    const prijem = `
      <div class="nisw-sekce">
        <p class="nisw-sekce-hlava"><b>Příjem nutričních složek</b>${nwi('nahoru')}</p>
        <table class="nisw-tab nisw-prijem">
          <colgroup><col style="width:56px"><col><col style="width:84px"><col style="width:140px"><col style="width:112px"><col style="width:172px"><col style="width:52px"></colgroup>
          <thead><tr><th>Typ</th><th>Položka</th><th>Snědl</th><th>Datum a čas</th><th>Energie v kcal</th><th>Bílkoviny (proteiny) [g]</th><th>Akce</th></tr></thead>
          <tbody>${radky || prazdne}</tbody>
        </table>
      </div>`;

    /* Nutriční souhrn: příjem dne proti dennímu plánu (cíl z hmotnosti, stejné pravidlo jako zbytek aplikace) */
    const sumK = soucet(radkyDne.map(x => x.kcal || 0)), sumB = soucet(radkyDne.map(x => x.bilkoviny || 0));
    const radekSouhrnu = (nazev, prijato, plan) => {
      const pl = plan ? proc(prijato / plan) : null;
      return `<tr><td class="ro">${nazev}</td><td class="c"><b>${kc(prijato)}</b></td><td class="c">${plan ? kc(plan) : ''}</td>
        <td class="c${pl != null && pl < 75 && radkyDne.length ? ' nisw-pod-planem' : ''}">${pl == null ? '' : `${pl} %`}</td><td class="c">${plan ? kc(prijato - plan) : ''}</td><td></td></tr>`;
    };
    const souhrn = `
      <div class="nisw-sekce">
        <p class="nisw-sekce-hlava"><b>Nutriční souhrn</b>${nwi('nahoru')}</p>
        <table class="nisw-tab nisw-souhrn">
          <colgroup><col style="width:236px"><col style="width:150px"><col style="width:150px"><col style="width:150px"><col style="width:160px"><col></colgroup>
          <thead><tr><th>Nutriční složka</th><th>Příjem celkem</th><th>Denní plán</th><th>Plnění plánu</th><th>Deficit/přebytek</th><th></th></tr></thead>
          <tbody>${radekSouhrnu('Energie v kcal', sumK, p.cil_kcal)}${radekSouhrnu('Bílkoviny (proteiny) [g]', sumB, p.cil_bilkoviny)}</tbody>
        </table>
      </div>`;

    const pata = zive
      ? `Dotaz NIS: <code>${h(d.dotaz || '')}</code><br>obnovuje se samo každých ${OBNOVA_NIS_MS / 1000} s · <button type="button" class="tlacitko text male" data-akce="nis-obnovit">Načíst teď</button>`
      : `IRIS FHIR není připojen (statická verze nebo server bez IRIS). Spuštění: <code>integrace/spust-iris.sh</code> a <code>python3 aplikace/server.py</code>.`;

    el.innerHTML = okno(pacientHtml, `${datumRadek}<div class="nisw-obsah">${prijem}${souhrn}</div>`) + `<p class="poznamka-pod nis-pata">${pata}</p>`;
    aktualizujCasNis();
  }

  async function ukazFhirZIris(cesta) {
    const [verze, typ, id] = cesta.split('/');
    const dlg = $('#fhir');
    $('#fhir-cap').textContent = `IRIS FHIR · ${verze.toUpperCase()} · ${typ}`;
    $('#fhir-titulek').textContent = `${typ}/${id}`;
    $('#fhir-popis').textContent = 'Načítám z IRIS…';
    $('#fhir-json').textContent = '';
    $('#fhir-pata').textContent = `Surový záznam živě z IRIS: GET ${(nis.stav && (verze === 'r5' ? (nis.stav.r5 || {}).url : nis.stav.url)) || ''}/${typ}/${id} (přes server Dosyty, prohlížeč heslo k IRIS nemá).`;
    dlg.dataset.soubor = `${typ}-${id}.json`;
    $('#fhir-kopirovat').textContent = 'Kopírovat';
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    const odp = await ziskejJson(`api/fhir/${verze}/${typ}/${encodeURIComponent(id)}`);
    if (!odp.ok || !odp.data) { $('#fhir-popis').textContent = (odp.data && odp.data.chyba) || 'Záznam se nepodařilo načíst.'; return; }
    const meta = odp.data.meta || {};
    $('#fhir-popis').textContent = `verze ${meta.versionId || '1'}${meta.lastUpdated ? ` · změněno ${kdyText(meta.lastUpdated)}` : ''}`;
    $('#fhir-json').textContent = JSON.stringify(odp.data, null, 2);
  }

  function ukazFhirMistni(chod, denIso) {
    const z = nis.data && nis.data.zaznamy.find(x => x.chod === chod && x.den && x.den.iso === denIso);
    if (!z) return;
    const dlg = $('#fhir');
    $('#fhir-cap').textContent = 'Ukázka z prohlížeče · FHIR R5 · NutritionIntake';
    $('#fhir-titulek').textContent = 'Záznam jídla';
    $('#fhir-popis').textContent = `${NAZVY[chod]} ${z.den.popis} · ${z.jidlo}`;
    $('#fhir-json').textContent = JSON.stringify(fhirZaznam(z.pac, z.den, z.j), null, 2);
    $('#fhir-pata').textContent = 'IRIS není připojen. Takový záznam zapíše server Dosyty do FHIR serveru nemocnice (InterSystems IRIS).';
    dlg.dataset.soubor = `NutritionIntake-${z.pac.id}-${denIso}-${chod}.json`;
    $('#fhir-kopirovat').textContent = 'Kopírovat';
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }

  /* ---------- FHIR ---------- */
  function ukazFhir(pacId) {
    const pac = vsichniPacienti().find(p => p.id === pacId);
    const posl = pac && posledniJidlo(pac);
    if (!posl) return;
    const dlg = $('#fhir');
    $('#fhir-cap').textContent = 'FHIR R5 · NutritionIntake';
    $('#fhir-titulek').textContent = 'Záznam posledního jídla';
    $('#fhir-pata').textContent = 'Takový záznam zapíše server nemocnice do FHIR serveru (InterSystems IRIS). Živá data z IRIS: záložka NIS.';
    $('#fhir-popis').textContent = `${NAZVY[posl.j.kdy]} ${posl.den.popis} · ${posl.j.nazev}${posl.j.zdroj === 'dosyta' ? ' · změřeno Dosytou' : ' · ukázková data'}`;
    $('#fhir-json').textContent = JSON.stringify(fhirZaznam(pac, posl.den, posl.j), null, 2);
    dlg.dataset.soubor = `NutritionIntake-${pac.id}-${posl.den.iso}-${posl.j.kdy}.json`;
    $('#fhir-kopirovat').textContent = 'Kopírovat';
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }

  /* ================================================================ navigace a události */
  let hlaskaCasovac = null;
  function ukazHlasku(text) {
    const el = $('#hlaska');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(hlaskaCasovac);
    hlaskaCasovac = setTimeout(() => { el.hidden = true; }, 3200);
  }

  let aktualniObrazovka = null;
  function trasa() {
    const hash = location.hash || '#/stanice';
    const shoda = hash.match(/^#\/pacient(?:\/([\w-]+))?/);
    const shodaNis = hash.match(/^#\/nis(?:\/([\w-]+))?/);
    const obrazovka = shoda ? 'pacient' : shodaNis ? 'nis' : hash.startsWith('#/oddeleni') ? 'oddeleni' : hash.startsWith('#/snimani') ? 'snimani' : 'stanice';
    OKNO = okno();
    for (const o of ['stanice', 'snimani', 'pacient', 'oddeleni', 'nis']) $(`#obr-${o}`).hidden = o !== obrazovka;
    if (obrazovka === 'stanice') vykresliStanici();
    if (obrazovka === 'oddeleni') vykresliOddeleni();
    if (obrazovka === 'pacient') vykresliPacienta((shoda && shoda[1]) || vychoziPacient());
    if (obrazovka === 'nis') spustNis(shodaNis[1]); else zastavNis();
    const zalozka = obrazovka === 'snimani' ? 'stanice' : obrazovka;
    $$('[data-nav]').forEach(a => {
      if (a.dataset.nav === zalozka) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (a.dataset.nav === 'pacient') a.setAttribute('href', `#/pacient/${vychoziPacient()}`);
      if (a.dataset.nav === 'nis') a.setAttribute('href', `#/nis/${nis.kod || vychoziPacient()}`);
    });
    document.title = { stanice: 'Stanice', snimani: 'Ruční snímání', pacient: 'Pacient', oddeleni: 'Oddělení', nis: 'NIS (napojení)' }[obrazovka] + ' · Dosyta';
    if (aktualniObrazovka !== null && (aktualniObrazovka !== obrazovka || obrazovka === 'pacient')) window.scrollTo(0, 0);
    aktualniObrazovka = obrazovka;
    window.dispatchEvent(new CustomEvent('dosyta:obrazovka', { detail: obrazovka }));
  }

  function napojUdalosti() {
    window.addEventListener('hashchange', trasa);

    $('#vyber-jidla').addEventListener('change', e => {
      stav.jidloId = e.target.value;
      vykresliJidlo();
      if (stav.foto && stav.foto.ukazka) {
        const u = D.UKAZKY.find(x => x.id === stav.foto.ukazka);
        if (u && u.jidlo !== stav.jidloId) { stav.foto = null; vykresliFoto(); nastavVahu(null); }
      }
      zpetNaVstup();
    });
    $('#vstup-foto').addEventListener('change', e => { nahrajSoubor(e.target.files && e.target.files[0]); e.target.value = ''; });
    $('#ukazkova-foto').addEventListener('click', () => {
      const proJidlo = D.UKAZKY.find(u => u.jidlo === stav.jidloId);
      pouzijUkazku((proJidlo || D.UKAZKY[0]).id);
    });
    $('#ukazky').addEventListener('click', e => { const b = e.target.closest('[data-ukazka]'); if (b) pouzijUkazku(b.dataset.ukazka); });
    $('#foto').addEventListener('click', e => {
      if (e.target.closest('#zrusit-foto')) { stav.foto = null; vykresliFoto(); zpetNaVstup(); }
    });

    let vahaCasovac = null;
    $('#vstup-vaha').addEventListener('input', e => {
      clearTimeout(vahaCasovac);
      const t = e.target.value.trim().replace(',', '.');
      const n = t === '' ? null : Number(t);
      if (n != null && (!isFinite(n) || n < 0 || n > 5000)) return;
      $('#zdroj-vahy').textContent = '';
      vahaCasovac = setTimeout(() => { stav.vaha = n == null ? null : Math.round(n); vazit(stav.vaha); }, 380);
    });
    $('#bez-vahy').addEventListener('change', e => {
      stav.bezVahy = e.target.checked;
      $('#vstup-vaha').disabled = stav.bezVahy;
      vazit(stav.bezVahy ? null : stav.vaha);
    });
    $('#analyzovat').addEventListener('click', () => analyzuj());

    $('#vysledek').addEventListener('click', e => {
      const akce = e.target.closest('[data-akce]');
      if (akce && akce.dataset.akce === 'znovu') return analyzuj();
      if (akce && akce.dataset.akce === 'ukazkovy') return analyzuj({ vynutitUkazku: true });
      if (akce && akce.dataset.akce === 'zpet-vstup') return zpetNaVstup();
      const upravit = e.target.closest('[data-upravit]');
      if (upravit) {
        const id = upravit.dataset.upravit;
        if (stav.otevreneCtvrtiny.has(id)) stav.otevreneCtvrtiny.delete(id); else stav.otevreneCtvrtiny.add(id);
        return vykresliSnimani();
      }
      const pa = e.target.closest('[data-pamet]');
      if (pa && stav.vysledek && stav.vysledek.pamet) {
        if (pa.dataset.pamet === 'dotaz') { stav.pametDotaz = !stav.pametDotaz; return vykresliSnimani(); }
        if (pa.dataset.pamet === 'pouzit' && !stav.pametPouzito) {
          const { p, j } = podilyVysledku();
          for (const r of stav.vysledek.pamet.rozdeleni) if (r.id in p) p[r.id] = r.podil_zbylo;
          stav.pametPouzito = true;
          return prepocitej(p, j);
        }
      }
      const ctvrtina = e.target.closest('[data-ctvrtina]');
      if (ctvrtina) {
        const { p, j } = podilyVysledku();
        p[ctvrtina.dataset.slozka] = Number(ctvrtina.dataset.ctvrtina);
        j[ctvrtina.dataset.slozka] = 'rucne';
        prepocitej(p, j);
      }
    });
    $('#vysledek').addEventListener('input', e => { if (e.target.id === 'kod-pacienta') ukazShoduKodu(); });
    $('#vysledek').addEventListener('submit', e => {
      if (e.target.id !== 'ulozit-form') return;
      e.preventDefault();
      ulozKPacientovi($('#kod-pacienta').value.trim());
    });

    $('#obr-oddeleni').addEventListener('click', e => {
      if (!e.target.closest('[data-akce="obnovit"]')) return;
      if (!window.confirm('Smazat uložená snímání a vrátit ukázková data?')) return;
      stav.zaznamy = [];
      Uloziste.uloz([]);
      stav.pacient = null;
      vykresliOddeleni();
      ukazHlasku('Ukázková data jsou zpět.');
    });

    $('#naskenovat').addEventListener('click', () => {
      const p = $('#prehrat');
      if (p && !p.disabled) { $('#scena').scrollIntoView({ block: 'center', behavior: snizenyPohyb() ? 'auto' : 'smooth' }); p.click(); }
      else otevriSpojeni();
    });
    const otevriJidlo = cil => {
      const [iso, kdy] = cil.dataset.jidlo.split('|');
      const z = stav.zaznamy.filter(x => x.pacient === $('#obr-pacient').dataset.pacient && x.den === iso && x.kdy === kdy).pop();
      if (z) otevriSpojeni(vstupZeZaznamu(z));
    };
    $('#obr-pacient').addEventListener('keydown', e => { const c = e.target.closest('[data-jidlo]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); otevriJidlo(c); } });
    $('#obr-pacient').addEventListener('click', e => {
      const id = $('#obr-pacient').dataset.pacient;
      const jidlo = e.target.closest('[data-jidlo]');
      if (jidlo) return otevriJidlo(jidlo);
      if (e.target.closest('[data-akce="terapeut"]')) return ukazHlasku('Odesláno nutričnímu terapeutovi (ukázka, nic se neodesílá).');
      const den = e.target.closest('[data-den]');
      if (den) { stav.denNavrhu = Number(den.dataset.den); return vykresliPacienta(id); }
      const b = e.target.closest('[data-akce], [data-akce-pacienta]');
      if (!b) return;
      if (b.dataset.akce === 'fhir') return ukazFhir(id);
      if (b.dataset.akcePacienta) {
        const klic = b.dataset.akcePacienta;
        if (stav.zadaneAkce.has(klic)) stav.zadaneAkce.delete(klic); else stav.zadaneAkce.add(klic);
        const otevreno = $('#obr-pacient details.tyden') && $('#obr-pacient details.tyden').open;
        vykresliPacienta(id);
        if (otevreno) $('#obr-pacient details.tyden').open = true;
        if (stav.zadaneAkce.has(klic)) ukazHlasku('Zadáno (ukázka, nic se neodesílá).');
      }
    });

    $('#obr-nis').addEventListener('click', e => {
      const f = e.target.closest('[data-fhir]');
      if (f) return ukazFhirZIris(f.dataset.fhir);
      const fm = e.target.closest('[data-fhir-mistni]');
      if (fm) { const [chod, den] = fm.dataset.fhirMistni.split('|'); return ukazFhirMistni(chod, den); }
      if (e.target.closest('[data-akce="nis-obnovit"]')) { nis.otisk = ''; return nactiNis(); }
      const r = e.target.closest('[data-nis-zaznam]');
      const dn = e.target.closest('[data-nis-den]');
      if (dn) { if (!dn.disabled && dn.dataset.nisDen) { nis.den = dn.dataset.nisDen; nis.vybrany = null; nis.otisk = ''; vykresliNis(); } return; }
      if (r) { nis.vybrany = r.dataset.nisZaznam; nis.otisk = ''; vykresliNis(); const k = $(`#obr-nis [data-nis-zaznam="${CSS.escape(nis.vybrany)}"]`); if (k) k.focus({ preventScroll: true }); }
    });
    $('#obr-nis').addEventListener('keydown', e => {
      const r = e.target.closest('[data-nis-zaznam]');
      if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); }
    });

    const dlg = $('#fhir');
    $('#fhir-zavrit').addEventListener('click', () => (dlg.close ? dlg.close() : dlg.removeAttribute('open')));
    dlg.addEventListener('click', e => { if (e.target === dlg && dlg.close) dlg.close(); });
    $('#fhir-kopirovat').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('#fhir-json').textContent); $('#fhir-kopirovat').textContent = 'Zkopírováno'; }
      catch (e) { ukazHlasku('Kopírování prohlížeč nepovolil. Označ text a zkopíruj ručně.'); }
    });
    $('#fhir-stahnout').addEventListener('click', () => {
      const blob = new Blob([$('#fhir-json').textContent], { type: 'application/fhir+json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = dlg.dataset.soubor || 'NutritionIntake.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  }


  /* ================================================================ spojení fotky a váhy na celou obrazovku (po 3D ukázce) */
  const SP_TITULKY = ['Fotka řekne, co zbylo.', 'Váha řekne, kolik.', 'Dohromady: přesně po složkách.', 'Výsledek pro pacienta.'];
  const sp = { faze: -1, casovac: null, vysledek: null, otevreno: false, predtim: null };

  function spVysledek() {
    const j = jidloPodleId(D.SPOJENI.jidlo);
    return { j, v: ukazkovaAnalyza(j, D.SPOJENI.ukazka, D.SPOJENI.vaha_g) };
  }

  function vstupZeZaznamu(z) {
    const f = z.faktor || 1;
    const slozky = z.slozky.map(s => ({ ...s, cekano_g: s.cekano_g != null ? s.cekano_g : s.zbylo_g / f,
      podil_zbylo_foto: s.podil_zbylo_foto != null ? s.podil_zbylo_foto : (s.nalozeno_g ? s.zbylo_g / s.nalozeno_g : 0) }));
    const souhrn = { vaha_g: z.vaha_g, faktor: z.faktor || 1, kcal: soucet(slozky, 'kcal'), kcal_snedeno: soucet(slozky, 'kcal_snedeno'),
      bilkoviny_g: soucet(slozky, 'bilkoviny_g'), bilkoviny_snedeno_g: soucet(slozky, 'bilkoviny_snedeno_g') };
    return { j: { nazev: z.nazev, slozky: slozky.map(s => ({ id: s.id, kratce: s.kratce || s.nazev.toLowerCase() })) }, v: { slozky, souhrn },
      foto: z.foto, oblasti: z.jidlo_fotka ? D.SPOJENI.oblasti : null, pacient: z.pacient, ulozit: false };
  }

  function otevriSpojeni(vstup) {
    const el = $('#spojeni');
    if (!vstup || !vstup.v) { const r = spVysledek(); vstup = { ...r, foto: D.SPOJENI.foto, oblasti: D.SPOJENI.oblasti, pacient: D.SPOJENI.pacient, ulozit: true }; }
    const { j, v } = vstup;
    sp.vysledek = vstup;
    const sZbytky = v.slozky.filter(s => s.cekano_g > 0.5);
    const kratce = s => (j.slozky.find(x => x.id === s.id) || {}).kratce || s.nazev.toLowerCase();
    const cekanoVse = soucet(sZbytky, 'cekano_g') || 1;
    /* podíl ze zbytků podle fotky (maso ⅔, brambory ⅓); váha pak řekne, kolik zbytků je celkem */
    const zlomek = s => { const d = s.cekano_g / cekanoVse;
      for (const [x, t] of [[1/2, '½'], [1/3, '⅓'], [2/3, '⅔'], [1/4, '¼'], [3/4, '¾'], [1, 'vše']]) if (Math.abs(d - x) < 0.03) return t;
      return `${proc(d)} %`; };
    const vahaG = v.souhrn.vaha_g;
    const obl = vstup.oblasti || {};
    const obrysy = sZbytky.map(s => obl[s.id] ? `<ellipse cx="${obl[s.id].x}" cy="${obl[s.id].y}" rx="${obl[s.id].rx}" ry="${obl[s.id].ry}" pathLength="100"/>` : '').join('');
    const stitkyBez = sZbytky.filter(s => !obl[s.id]).map(s => `<span class="sp-stitek-r">${h(kratce(s))} · <b data-zdroj="${h(s.id)}">${zlomek(s)}</b> zbytků</span>`).join('');
    const stitky = (stitkyBez ? `<div class="sp-stitky-seznam">${stitkyBez}</div>` : '') + sZbytky.map(s => obl[s.id] ? `<span class="sp-stitek${obl[s.id].dole ? ' dole' : ''}" data-id="${h(s.id)}" style="left:${obl[s.id].x}%;top:${obl[s.id].dole ? obl[s.id].y + obl[s.id].ry + 2 : obl[s.id].y - obl[s.id].ry - 2}%">${h(kratce(s))} · <b data-zdroj="${h(s.id)}">${zlomek(s)}</b> zbytků</span>` : '').join('');
    const cekano = soucet(sZbytky, 'cekano_g');
    const radky = sZbytky.map(s => `<li><span class="sp-nazev">${h(kratce(s))}</span>
        <span class="sp-cip sp-z-fotky" data-cil="${h(s.id)}">${vahaG == null ? `${kc(s.cekano_g)} g` : zlomek(s)}</span>
        <span class="sp-krat">${vahaG == null ? '' : `× ${kc(vahaG)} g =`}</span>
        <span class="sp-cip sp-vysl">${kc(s.zbylo_g)} g</span></li>`).join('');
    const vysl = v.slozky.map(s => `<li><span class="sp-nazev">${h(kratce(s))}</span>${pruh(s.podil_snedeno, s.nazev + ': ')}
        <span class="sp-snedl">snědl ${kc(s.snedeno_g)} g z ${kc(s.nalozeno_g)} g</span><b>${proc(s.podil_snedeno)} %</b></li>`).join('');
    const p = pacientPodleId(vstup.pacient);
    $('#sp-plocha').innerHTML = `
      <div class="sp-foto-obal">
        <figure class="sp-foto">
          <img src="${h(vstup.foto || D.SPOJENI.foto)}" alt="Talíř se zbytky">
          <svg class="sp-obrysy" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${obrysy}</svg>
          ${stitky}
        </figure>
        <p class="sp-pod">${vstup.oblasti ? 'fotka shora · ukázka z 3D modelu' : 'fotka talíře'}</p>
        <div class="sp-pamet" id="sp-pamet" hidden></div>
      </div>
      <div class="sp-vaha">
        <div class="lcd sp-lcd"><span class="lcd-stav">NULA</span><span class="lcd-cislo" data-zdroj="vaha">0</span><span class="lcd-jednotka">g</span></div>
        <p class="sp-pod">koš na zbytky na váze</p>
      </div>
      <div class="sp-spoj">
        <ul class="sp-radky">${radky}
          <li class="sp-soucet"><span class="sp-nazev">celkem</span><span class="sp-cip">vše</span><span class="sp-krat">${vahaG == null ? '' : `× ${kc(vahaG)} g =`}</span><span class="sp-cip sp-vaha-cip">${kc(vahaG == null ? cekano : vahaG)} g</span></li>
        </ul>
        <p class="sp-pod">${vahaG == null ? 'Bez váhy: gramy jen odhadem z fotky.' : `Fotka řekne, jaký díl zbytků je co. Váha řekne, kolik je jich celkem (${kc(vahaG)} g). Díl × váha = gramy každé složky.`}</p>
      </div>
      <div class="sp-vysledek">
        <p class="sp-velke"><span class="sp-cislo"><span class="obri zelene">${kc(v.souhrn.kcal_snedeno)}</span><span class="jednotka">kcal</span></span>
          <span class="sp-cislo"><span class="obri zelene">${kc(v.souhrn.bilkoviny_snedeno_g)}</span><span class="jednotka">g bílkovin</span></span>
          <span class="sp-cislo jednotka">snědl</span></p>
        <p class="sp-pod">${h(j.nazev)} · z ${kc(v.souhrn.kcal)} kcal a ${kc(v.souhrn.bilkoviny_g)} g bílkovin</p>
        <ul class="sp-vysl-radky">${vysl}</ul>
        ${vstup.ulozit ? `<button type="button" class="tlacitko hlavni velke" data-sp="ulozit">Uložit k pacientovi ${IKONY.vpred}</button>
        <p class="sp-pod">${p ? `${h(p.jmeno)}, lísteček ${h(p.id)} · oběd dnes` : ''}</p>` : `<button type="button" class="tlacitko druhotne velke" data-sp="zpet">Zavřít</button>`}
      </div>`;
    if (vstup.oblasti) spPamet();
    sp.predtim = document.activeElement;
    el.hidden = false;
    sp.otevreno = true;
    document.body.classList.add('bez-posunu');
    requestAnimationFrame(() => el.classList.add('otevreno'));
    nastavFazi(0);
    $('[data-sp="dalsi"]', el).focus({ preventScroll: true });
  }

  /* Stanice: fotka jde nejdřív jako dotaz do paměti zvážených podnosů v IRIS (vektorové vyhledávání podobných talířů).
     Ukázka z 3D modelu má skutečnou odpověď IRIS v pamet-zaznam.json (integrace/pamet_priprav.py). */
  async function spPamet() {
    const z = await zaznamPameti(), m = z && z.pamet, box = $('#sp-pamet');
    if (!box || !m || !m.pripojeno || !(m.sousede || []).length) return;
    const top = m.sousede.slice(0, 3).map(x => `<li><span class="spm-pod">${cislo(x.podobnost, 3)}</span>${h(x.jidlo)}<span class="spm-g">${kc(x.gramy_vaha)} g</span></li>`).join('');
    const zm = (m.rozdeleni || []).filter(r => r.puvodne_g || r.zpresneno_g)
      .map(r => `<li>${h(r.nazev)} <s>${kc(r.puvodne_g)} g</s> → <b>${kc(r.zpresneno_g)} g</b></li>`).join('');
    box.innerHTML = `<p class="spm-hlava"><span class="spm-znak">IRIS</span><span><b>Dotaz do paměti zvážených podnosů</b>
        <small>vektorové vyhledávání · <code>VECTOR_COSINE</code> · ${kc(m.pocet_podnosu || 0)} podnosů · ${cislo(m.ms || 0, 0)} ms</small></span></p>
      <ol class="spm-sousede">${top}</ol>
      <ul class="spm-zmeny">${zm}</ul>`;
    box.hidden = false;
  }

  function zavriSpojeni() {
    if (!sp.otevreno) return;
    clearTimeout(sp.casovac);
    const el = $('#spojeni');
    el.classList.remove('otevreno');
    sp.otevreno = false;
    document.body.classList.remove('bez-posunu');
    setTimeout(() => { if (!sp.otevreno) el.hidden = true; }, snizenyPohyb() ? 0 : 320);
    if (sp.predtim && sp.predtim.focus) sp.predtim.focus({ preventScroll: true });
  }

  function nastavFazi(f) {
    const el = $('#spojeni'), plocha = $('#sp-plocha');
    clearTimeout(sp.casovac);
    const predtim = sp.faze;
    sp.faze = f;
    plocha.dataset.faze = String(f);
    $('#sp-titulek').textContent = SP_TITULKY[f];
    $$('.sp-kroky li', el).forEach((li, i) => { li.classList.toggle('hotovo', i < f); if (i === f) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    $('[data-sp="dalsi"]', el).hidden = f >= 3;
    if (f === 1) spVazit();
    if (f === 2 && predtim < 2) spPrelij();
    if (f < 3) sp.casovac = setTimeout(() => nastavFazi(f + 1), snizenyPohyb() ? 4000 : 2600);
    if (f === 3) { const b = $('[data-sp="ulozit"]', el) || $('.sp-vysledek [data-sp="zpet"]', el); if (b) b.focus({ preventScroll: true }); }
  }

  function spVazit() {
    const lcd = $('.sp-lcd'), cisloEl = $('.lcd-cislo', lcd), stavEl = $('.lcd-stav', lcd);
    const cil = Math.round((sp.vysledek && sp.vysledek.v.souhrn.vaha_g) || 0), start = performance.now(), delka = snizenyPohyb() ? 0 : 1100;
    lcd.classList.remove('stabilni');
    stavEl.textContent = 'VÁŽÍ';
    const krok = ted => {
      if (!sp.otevreno) return;
      const t = delka ? Math.min(1, (ted - start) / delka) : 1;
      cisloEl.textContent = String(Math.max(0, Math.round(cil * (1 - Math.pow(1 - t, 3)) + Math.sin(t * Math.PI * 3) * (1 - t) * 8)));
      if (t < 1) return requestAnimationFrame(krok);
      cisloEl.textContent = String(cil);
      setTimeout(() => { lcd.classList.add('stabilni'); stavEl.textContent = 'STABILNÍ'; }, delka ? 250 : 0);
    };
    requestAnimationFrame(krok);
  }

  /* čísla se přelijí z fotky a z váhy do řádků po složkách */
  function spPrelij() {
    if (snizenyPohyb()) return;
    const plocha = $('#sp-plocha');
    requestAnimationFrame(() => {
      $$('.sp-z-fotky', plocha).forEach((cip, i) => {
        const zdroj = $(`[data-zdroj="${cip.dataset.cil}"]`, plocha);
        if (!zdroj) return;
        const a = zdroj.getBoundingClientRect(), b = cip.getBoundingClientRect();
        cip.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }],
          { duration: 700, delay: 120 * i, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
      });
      const vaha = $('[data-zdroj="vaha"]', plocha), cil = $('.sp-vaha-cip', plocha);
      if (vaha && cil) {
        const a = vaha.getBoundingClientRect(), b = cil.getBoundingClientRect();
        cil.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }],
          { duration: 700, delay: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
      }
      $$('.sp-vysl', plocha).forEach((c, i) => c.animate([{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }],
        { duration: 450, delay: 750 + 120 * i, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }));
    });
  }

  function spUlozit() {
    const p = pacientPodleId(sp.vysledek && sp.vysledek.pacient);
    if (!p || !sp.vysledek) return;
    ulozVysledek(p, sp.vysledek.j, sp.vysledek.v, sp.vysledek.foto, null, false);
    zavriSpojeni();
    vykresliStanici();
    const radek = $('#podnosy li');
    if (radek) radek.scrollIntoView({ block: 'center', behavior: snizenyPohyb() ? 'auto' : 'smooth' });
  }

  function napojSpojeni() {
    const el = $('#spojeni');
    window.addEventListener('dosyta:spojeni', () => otevriSpojeni());
    window.addEventListener('dosyta:spojeni-zavrit', zavriSpojeni);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-sp]');
      if (b && b.dataset.sp === 'zpet') return zavriSpojeni();
      if (b && b.dataset.sp === 'ulozit') return spUlozit();
      if (b && b.dataset.sp === 'dalsi') return nastavFazi(Math.min(3, sp.faze + 1));
      if (e.target.closest('button, a, input')) return;
      if (sp.faze < 3) nastavFazi(sp.faze + 1);
    });
    document.addEventListener('keydown', e => {
      if (!sp.otevreno) return;
      if (e.key === 'Escape') { e.preventDefault(); return zavriSpojeni(); }
      const naTlacitku = e.target instanceof Element && e.target.closest('[data-sp="ulozit"], [data-sp="zpet"]');
      if ((e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') && !naTlacitku) {
        e.preventDefault();
        if (sp.faze < 3) nastavFazi(sp.faze + 1);
      }
      if (e.key === 'ArrowLeft' && sp.faze > 0) { e.preventDefault(); nastavFazi(sp.faze - 1); }
    });
    window.addEventListener('hashchange', () => { if (sp.otevreno) zavriSpojeni(); });
  }

  function init() {
    naplnJidla();
    vykresliFoto();
    vazit(null);
    vykresliSnimani();
    napojUdalosti();
    napojSpojeni();
    trasa();
    zjistiRezim();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
