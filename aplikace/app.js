/* Dosyta · aplikace (vanilla JS, bez knihoven a bez build kroku).
   Upozornění, vzorce, doporučení a souhrny počítají pravidla v tomhle souboru, ne jazykový model.
   Na server (a dál do Clauda) jde jen fotka jídla a složky z jídelníčku. Údaje pacienta zůstávají v prohlížeči. */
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
    const dnyMasa = dnyVse >= 2 ? 0 : seriePodle(dny, ['maso'], x => x < 0.5);   /* kdo nechává všechno, nechává i maso */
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
      : s.faktor ? `Z fotky ${kc(s.odhad_foto_g)} g zbytků, váha ${kc(s.vaha_g)} g. Odhad se přepočítal ×${cislo(s.faktor, 2)} podle hmotnosti.`
        : `Z fotky ${kc(s.odhad_foto_g)} g, váha ${kc(s.vaha_g)} g.`;
    const kontrola = (v.kontrola || []).map(k => `<p class="kontrola" role="alert"><b>Zkontroluj koš.</b> ${h(k)}</p>`).join('');
    const kod = vychoziKod();
    const p = pacientPodleId(kod);
    const fotoMini = stav.foto ? `<img src="${h(stav.foto.nahled || stav.foto.src)}" alt="Vyfocený talíř">` : '';

    vys.innerHTML = `
      <div class="vys-vstup">${fotoMini}<span class="lcd-mini">${s.vaha_g == null ? 'bez váhy' : `<span class="d">${Math.round(s.vaha_g)}</span> g`}</span>
        <button type="button" class="tlacitko text" data-akce="zpet-vstup">Upravit fotku nebo váhu</button></div>
      <div class="velka-cisla">
        <div><span class="obri zelene">${kc(s.kcal_snedeno)}</span><span class="jednotka">kcal</span><span class="pod-cislem">snědl z ${kc(s.kcal)} kcal · ${proc(s.podil_kcal || 0)} %</span></div>
        <div><span class="obri zelene">${kc(s.bilkoviny_snedeno_g)}</span><span class="jednotka">g bílkovin</span><span class="pod-cislem">z ${kc(s.bilkoviny_g)} g · ${proc(s.podil_bilkovin || 0)} %</span></div>
        <div><span class="obri rajce">${kc(s.zbylo_g)}</span><span class="jednotka">g zbytků</span><span class="pod-cislem">${s.vaha_g == null ? 'z fotky' : 'z váhy'}</span></div>
      </div>
      ${kontrola}
      <h2 class="nadpis-sekce">Po složkách</h2>
      <ul class="skupina slozky">${slozky}</ul>
      <p class="poznamka-pod">${metoda} ${h(puvod)}${v.poznamka ? ` ${h(v.poznamka)}` : ''}</p>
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

  function ulozVysledek(p, j, v, foto, pred) {
    const zaznam = {
      pacient: p.id, den: OKNO[6].iso, kdy: j.kdy, jidlo_id: j.id, nazev: j.nazev,
      slozky: v.slozky.map(s => {
        const zaklad = j.slozky.find(x => x.id === s.id) || {};
        return { id: s.id, nazev: s.nazev, typ: zaklad.typ || 'hlavni', chut: zaklad.chut || [], nalozeno_g: s.nalozeno_g, kcal: s.kcal,
          bilkoviny_g: s.bilkoviny_g, podil_snedeno: s.podil_snedeno, snedeno_g: s.snedeno_g, zbylo_g: s.zbylo_g,
          kcal_snedeno: s.kcal_snedeno, bilkoviny_snedeno_g: s.bilkoviny_snedeno_g, jistota: s.jistota };
      }),
      vaha_g: v.souhrn.vaha_g, rezim: v.rezim, kontrola: (v.kontrola || []).length > 0,
      foto, pred: pred || null, cas: isoCas(new Date()),
    };
    stav.zaznamy = stav.zaznamy.filter(z => !(z.pacient === p.id && z.den === zaznam.den && z.kdy === zaznam.kdy));
    stav.zaznamy.push(zaznam);
    if (!Uloziste.uloz(stav.zaznamy)) ukazHlasku('Uloženo jen do zavření stránky (prohlížeč nedovolil trvalé uložení).');
    stav.pacient = p.id;
    ukazHlasku(`Uloženo k pacientovi ${p.id}`);
    location.hash = `#/pacient/${p.id}`;
  }

  /* ================================================================ 3 · pacient: co mu chybí → co mu dát */
  function grafTydne(pac, klic, cil, jednotka) {
    const max = Math.max(1.25, ...pac.dny.map(d => (klic === 'E' ? d.pctE : d.pctB)));
    const vyska = 120;
    const y = v => vyska - (Math.min(v, max) / max) * vyska;
    const sloupce = pac.dny.map((d, i) => {
      const v = klic === 'E' ? d.pctE : d.pctB;
      const trida = d.stav === 'nezname' ? 'nezname' : proc(v) >= 75 ? 'ok' : 'pod';
      const hodnota = klic === 'E' ? `${kc(d.kcal)} kcal` : `${kc(d.b)} g`;
      return `<div class="g-sloupec g-${trida}" title="${h(d.popis)}: ${hodnota}, ${proc(v)} % cíle">
        <span class="g-bar" style="height:${Math.max(2, vyska - y(v)).toFixed(0)}px"></span>
        <span class="g-den">${i === 6 ? 'dnes' : h(d.kratce)}</span></div>`;
    }).join('');
    return `<div class="graf" role="img" aria-label="${klic === 'E' ? 'Energie' : 'Bílkoviny'} za 7 dní v procentech cíle ${cil} ${jednotka}">
      <div class="g-plocha" style="height:${vyska}px">
        <span class="g-linka g-cil" style="bottom:${(vyska - y(1)).toFixed(0)}px"><i>cíl</i></span>
        <span class="g-linka g-ryska" style="bottom:${(vyska - y(0.75)).toFixed(0)}px"><i>75 %</i></span>
        ${sloupce}
      </div></div>`;
  }

  function stavPacienta(pac) {
    const u = pac.v.upozorneni;
    const vysoke = u.filter(x => x.uroven === 'vysoka');
    if (vysoke.length) return { barva: 'rajce', text: vysoke[0].text + (vysoke[0].kratce ? ` → ${vysoke[0].kratce}` : '') };
    if (u.length) return { barva: 'rajce', text: u[0].text };
    if (pac.dny[6].ceka.length) return { barva: 'seda', text: `${pac.dny[6].ceka.map(k => NAZVY[k]).join(', ')} čeká na snímání` };
    if (pac.v.vzorce.some(z => z.zle)) return { barva: 'seda', text: pac.v.vzorce.find(z => z.zle).text };
    return { barva: 'zelena', text: pac.v.vzorce.some(z => z.klic === 'zlepseni') ? 'Příjem se zlepšuje' : 'Jí dobře' };
  }

  function jidloHtml(j) {
    if (j.stav === 'ceka') {
      return `<li class="jidlo"><div class="jidlo-hlava"><span class="jidlo-kdy">${NAZVY[j.kdy]}</span><span class="jidlo-nazev">${h(j.nazev)}</span>
        <span class="jidlo-souhrn sede">čeká na snímání</span></div></li>`;
    }
    const slozky = j.slozky.map(s => `<li><span class="js-nazev">${h(s.nazev)}</span>${pruh(s.podil_snedeno, s.nazev + ': ')}
      <span class="js-cisla">${proc(s.podil_snedeno)} %</span></li>`).join('');
    return `<li class="jidlo">
      <div class="jidlo-hlava"><span class="jidlo-kdy">${NAZVY[j.kdy]}</span><span class="jidlo-nazev">${h(j.nazev)}${j.zdroj === 'dosyta' ? ' <span class="zmereno">změřeno teď</span>' : ''}</span>
        <span class="jidlo-souhrn${j.podil_kcal < 0.5 ? ' rajce' : ''}">${proc(j.podil_kcal)} %</span></div>
      <ul class="jidlo-slozky">${slozky}</ul></li>`;
  }

  function vykresliPacienta(id) {
    const vsichni = vsichniPacienti();
    const pac = vsichni.find(p => p.id === id);
    const el = $('#obr-pacient');
    if (!pac) {
      el.innerHTML = `<header class="titul"><h1>Pacient nenalezen</h1><p class="podtitul">Kód ${h(id)} na oddělení není.</p></header>
        <a class="tlacitko druhotne" href="#/oddeleni">Oddělení</a>`;
      return;
    }
    stav.pacient = pac.id;
    const v = pac.v, ch = chybi(pac);
    const navrh = navrhJidelnicku(pac, v, 2);
    const den = navrh[Math.min(stav.denNavrhu, navrh.length - 1)];
    const dorovnat = navrh[0].pridavky;

    const upozorneni = v.upozorneni.length
      ? `<ul class="upozorneni">${v.upozorneni.map(u => `<li><i class="tecka rajce"></i><span><b>${h(u.text)}</b>${u.dodatek ? ` → ${h(u.dodatek)}` : ''}</span></li>`).join('')}</ul>` : '';

    const chybiNic = ch.dnesE < 1 && ch.dnesB < 1;
    const radkyNavrhu = [...den.polozky, ...den.pridavky].map(x => `
      <li class="${x.slot === 'pridavek' ? 'navic' : ''}">
        <span class="n-slot">${h(x.popis)}</span>
        <span class="n-jidlo"><b>${h(x.nazev)}${x.pocet > 1 ? ` ${x.pocet}×` : ''}</b><span>${h(x.duvod)}${x.uprava ? ` · ${h(x.uprava)}` : ''}</span></span>
        <span class="n-bilk">+${kc(x.expB)} g</span>
      </li>`).join('');
    const pokryto = den.covE >= 0.95 && den.covB >= 0.95;
    const pokryti = (popis, cov) => `<div class="pokryti-radek"><span>${popis}</span>
      <div class="pokryti-pruh"><span class="${proc(cov) >= 95 ? 'ok' : proc(cov) >= 75 ? 'skoro' : 'pod'}" style="width:${Math.min(100, proc(cov) / 1.3).toFixed(1)}%"></span><i style="left:${(100 / 1.3).toFixed(1)}%"></i></div>
      <b>${proc(cov)} %</b></div>`;

    const doporuceni = v.doporuceni.map(d => `<li><b>${h(d.nazev)}</b><span>${h(d.navrh)}</span><span class="duvod">${h(d.duvod)}</span>
      ${d.akce.length ? `<span class="akce">${d.akce.map(a => {
        const klic = `${pac.id}|${a}`, hotovo = stav.zadaneAkce.has(klic);
        return `<button type="button" class="tlacitko text male${hotovo ? ' zadano' : ''}" data-akce-pacienta="${h(klic)}">${hotovo ? IKONY.fajfka + 'Zadáno' : h(a)}</button>`;
      }).join('')}</span>` : ''}</li>`).join('');
    const chutRadek = (seznam, zle) => seznam.length ? seznam.map(c => `<span>${h(c.chut)} <b>${proc(c.dil)} %</b></span>`).join('') : '<span class="sede">nic výrazného</span>';

    el.innerHTML = `
      <header class="titul titul-pacient">
        <p class="krok">Krok 3 ze 3 · co z toho má lékař a terapeut</p>
        <h1>${h(pac.jmeno)}</h1>
        <p class="podtitul">Lísteček ${h(pac.id)} · pokoj ${h(pac.pokoj)} · ${pac.vek} let · ${pac.kg} kg · cíl ${kc(pac.cil_kcal)} kcal a ${pac.cil_b} g bílkovin <span class="ukazkova">Ukázková data</span></p>
      </header>
      ${upozorneni}
      <div class="pacient-mrizka">
        <section class="sekce sekce-chybi" aria-labelledby="h-chybi">
          <h2 id="h-chybi">Co mu chybí</h2>
          ${chybiNic ? `<p class="obri-radek"><span class="obri zelene">0</span><span class="jednotka">dnes nic nechybí</span></p>` : `
          <p class="cap">${ch.neuplne ? 'Dnes zatím chybí' : 'Dnes chybí'}</p>
          <div class="obri-radek">
            <span><span class="obri rajce">${kc(ch.dnesE)}</span><span class="jednotka">kcal</span></span>
            <span><span class="obri rajce">${kc(ch.dnesB)}</span><span class="jednotka">g bílkovin</span></span>
          </div>`}
          <p class="pod-cislem">${ch.dnu ? `Posledních ${ch.dnu} ${tvar(ch.dnu, 'den', 'dny', 'dní')} průměrně ${kc(ch.prumE)} kcal a ${kc(ch.prumB)} g denně.` : ''}${ch.neuplne ? ` ${pac.dny[6].ceka.map(k => NAZVY[k]).join(', ')} čeká na snímání.` : ''}</p>
          <div class="grafy">
            <div><h3>Energie</h3>${grafTydne(pac, 'E', pac.cil_kcal, 'kcal')}</div>
            <div><h3>Bílkoviny</h3>${grafTydne(pac, 'B', pac.cil_b, 'g')}</div>
          </div>
          ${dorovnat.length ? `<p class="dorovnat"><b>Dorovnat:</b> ${dorovnat.map(x => `${h(x.nazev.replace(' mezi jídly', ''))}${x.pocet > 1 ? ` ${x.pocet}×` : ''} (+${kc(x.kcal * x.pocet)} kcal, +${kc(x.bilkoviny_g * x.pocet)} g)`).join(', ')}</p>`
            : '<p class="dorovnat"><b>Dorovnat:</b> není potřeba, jídelníček cíl pokryje.</p>'}
        </section>
        <section class="sekce sekce-dat" aria-labelledby="h-dat">
          <div class="sekce-hlava"><h2 id="h-dat">Co mu dát</h2>
            <div class="segment" role="tablist" aria-label="Den návrhu">${navrh.map((d, i) => `<button type="button" role="tab" aria-selected="${i === stav.denNavrhu}" data-den="${i}">${d.popis}</button>`).join('')}</div></div>
          <p class="cap">Jídelníček z jídel FNUSA podle toho, co sní</p>
          <ul class="skupina navrh">${radkyNavrhu}</ul>
          <div class="pokryti">${pokryti('Energie', den.covE)}${pokryti('Bílkoviny', den.covB)}</div>
          <p class="pokryti-text ${pokryto ? 'zelene' : 'rajce'}">${pokryto ? 'Návrh pokryje cíl.' : `Ještě chybí ${den.chybiE >= 1 ? `${kc(den.chybiE)} kcal` : ''}${den.chybiE >= 1 && den.chybiB >= 1 ? ' a ' : ''}${den.chybiB >= 1 ? `${kc(den.chybiB)} g bílkovin` : ''}${Math.min(den.covE, den.covB) < 0.75 && v.serie >= 5 ? '. Zvážit výživu sondou (EFFORT).' : '.'}`}</p>
          <p class="rozhoduje">Návrh je podklad, rozhoduje nutriční terapeut. Hodnoty jídel: ukázková data.</p>
        </section>
      </div>

      <section class="sekce" aria-labelledby="h-proc">
        <h2 id="h-proc">Proč</h2>
        <ul class="skupina proc">${doporuceni}</ul>
        <div class="chute"><p><span class="chute-popis zelene">Sní</span>${chutRadek(v.chute.sni)}</p><p><span class="chute-popis rajce">Nechává</span>${chutRadek(v.chute.nechava, true)}</p></div>
      </section>

      <div class="dalsi">
        <button type="button" class="tlacitko druhotne" data-akce="fhir">Zapsat do systému nemocnice (FHIR)</button>
        <a class="tlacitko hlavni" href="#/oddeleni">Celé oddělení ${IKONY.vpred}</a>
      </div>

      <details class="sekce tyden">
        <summary>Jídla a zbytky za týden</summary>
        ${pac.dny.slice().reverse().map(d => `<h3>${h(velke(d.popis))} <span class="sede">${d.stav === 'nezname' ? 'neúplné' : `${proc(d.pctE)} % energie · ${proc(d.pctB)} % bílkovin`}</span></h3>
          <ul class="skupina jidla">${d.jidla.map(jidloHtml).join('')}</ul>`).join('')}
      </details>`;
    el.dataset.pacient = pac.id;
  }

  /* ================================================================ oddělení: čistý seznam */
  function vykresliOddeleni() {
    const pacienti = vsichniPacienti();
    const radky = pacienti.map(p => {
      const dnes = p.dny[6];
      const nizsi = Math.min(dnes.pctE, dnes.pctB);
      const co = dnes.pctE <= dnes.pctB ? 'energie' : 'bílkoviny';
      const st = stavPacienta(p);
      return `<li><a href="#/pacient/${h(p.id)}">
        <i class="tecka ${st.barva}" aria-hidden="true"></i>
        <span class="r-kdo"><b>${h(p.jmeno)}</b><span>${h(st.text)}</span></span>
        <span class="r-cislo ${dnes.stav === 'nezname' ? 'sede' : proc(nizsi) < 75 ? 'rajce' : ''}">${proc(nizsi)}<small> %</small><span>${dnes.stav === 'nezname' ? 'zatím' : co}</span></span>
        <span class="r-sipka">${IKONY.vpred}</span>
      </a></li>`;
    }).join('');
    $('#obr-oddeleni').innerHTML = `
      <header class="titul">
        <h1>Oddělení</h1>
        <p class="podtitul">${h(D.ODDELENI)} · ${h(OKNO[6].popis)} ${h(OKNO[6].datumText)} · seřazeno podle rizika <span class="ukazkova">Ukázková data</span></p>
      </header>
      <ul class="skupina seznam">${radky}</ul>
      <p class="poznamka-pod">Číslo je dnešní příjem proti cíli (nižší z energie a bílkovin). Červená tečka: upozornění, šedá: čeká nebo sledovat, zelená: v pořádku.</p>
      <p class="poznamka-pod"><button type="button" class="tlacitko text male" data-akce="obnovit">Obnovit ukázková data</button></p>`;
  }

  /* ---------- FHIR ---------- */
  function ukazFhir(pacId) {
    const pac = vsichniPacienti().find(p => p.id === pacId);
    const posl = pac && posledniJidlo(pac);
    if (!posl) return;
    const dlg = $('#fhir');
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
    const obrazovka = shoda ? 'pacient' : hash.startsWith('#/oddeleni') ? 'oddeleni' : hash.startsWith('#/snimani') ? 'snimani' : 'stanice';
    OKNO = okno();
    for (const o of ['stanice', 'snimani', 'pacient', 'oddeleni']) $(`#obr-${o}`).hidden = o !== obrazovka;
    if (obrazovka === 'oddeleni') vykresliOddeleni();
    if (obrazovka === 'pacient') vykresliPacienta((shoda && shoda[1]) || vychoziPacient());
    $$('[data-nav]').forEach(a => {
      if (a.dataset.nav === obrazovka) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (a.dataset.nav === 'pacient') a.setAttribute('href', `#/pacient/${vychoziPacient()}`);
    });
    document.title = { stanice: 'Stanice', snimani: 'Snímání', pacient: 'Pacient', oddeleni: 'Oddělení' }[obrazovka] + ' · Dosyta';
    if (aktualniObrazovka !== null && aktualniObrazovka !== obrazovka) window.scrollTo(0, 0);
    if (obrazovka === 'pacient' && aktualniObrazovka === 'pacient') window.scrollTo(0, 0);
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

    $('#obr-pacient').addEventListener('click', e => {
      const id = $('#obr-pacient').dataset.pacient;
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

  function otevriSpojeni() {
    const el = $('#spojeni');
    const { j, v } = spVysledek();
    sp.vysledek = { j, v };
    const sZbytky = v.slozky.filter(s => s.cekano_g > 0.5);
    const kratce = s => (j.slozky.find(x => x.id === s.id) || {}).kratce || s.nazev.toLowerCase();
    const zlomek = s => `${proc(s.podil_zbylo_foto)} %`;
    const obl = D.SPOJENI.oblasti;
    const obrysy = sZbytky.map(s => obl[s.id] ? `<ellipse cx="${obl[s.id].x}" cy="${obl[s.id].y}" rx="${obl[s.id].rx}" ry="${obl[s.id].ry}" pathLength="100"/>` : '').join('');
    const stitky = sZbytky.map(s => obl[s.id] ? `<span class="sp-stitek${obl[s.id].dole ? ' dole' : ''}" data-id="${h(s.id)}" style="left:${obl[s.id].x}%;top:${obl[s.id].dole ? obl[s.id].y + obl[s.id].ry + 2 : obl[s.id].y - obl[s.id].ry - 2}%">${h(kratce(s))} · zbylo <b data-zdroj="${h(s.id)}">${zlomek(s)}</b></span>` : '').join('');
    const cekano = soucet(sZbytky, 'cekano_g');
    const radky = sZbytky.map(s => `<li><span class="sp-nazev">${h(kratce(s))}</span>
        <span class="sp-cip sp-z-fotky" data-cil="${h(s.id)}">${kc(s.cekano_g)} g</span>
        <span class="sp-krat">× ${cislo(v.souhrn.faktor, 1)}</span>
        <span class="sp-cip sp-vysl">${kc(s.zbylo_g)} g</span></li>`).join('');
    const vysl = v.slozky.map(s => `<li><span class="sp-nazev">${h(kratce(s))}</span>${pruh(s.podil_snedeno, s.nazev + ': ')}
        <span class="sp-snedl">snědl ${kc(s.snedeno_g)} g z ${kc(s.nalozeno_g)} g</span><b>${proc(s.podil_snedeno)} %</b></li>`).join('');
    const p = pacientPodleId(D.SPOJENI.pacient);
    $('#sp-plocha').innerHTML = `
      <div class="sp-foto-obal">
        <figure class="sp-foto">
          <img src="${h(D.SPOJENI.foto)}" alt="Talíř se zbytky shora (ukázka z 3D modelu)">
          <svg class="sp-obrysy" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${obrysy}</svg>
          ${stitky}
        </figure>
        <p class="sp-pod">fotka shora · ukázka z 3D modelu</p>
      </div>
      <div class="sp-vaha">
        <div class="lcd sp-lcd"><span class="lcd-stav">NULA</span><span class="lcd-cislo" data-zdroj="vaha">0</span><span class="lcd-jednotka">g</span></div>
        <p class="sp-pod">koš na zbytky na váze</p>
      </div>
      <div class="sp-spoj">
        <ul class="sp-radky">${radky}
          <li class="sp-soucet"><span class="sp-nazev">celkem</span><span class="sp-cip">${kc(cekano)} g</span><span class="sp-krat">→</span><span class="sp-cip sp-vaha-cip">${kc(v.souhrn.vaha_g)} g</span></li>
        </ul>
        <p class="sp-pod">Z fotky čekáme ${sZbytky.map(s => `${kc(s.cekano_g)} g`).join(' + ')} = ${kc(cekano)} g. Váha ukázala ${kc(v.souhrn.vaha_g)} g, každá složka tedy × ${cislo(v.souhrn.faktor, 1)}.</p>
      </div>
      <div class="sp-vysledek">
        <p class="sp-velke"><span class="sp-cislo"><span class="obri zelene">${kc(v.souhrn.kcal_snedeno)}</span><span class="jednotka">kcal</span></span>
          <span class="sp-cislo"><span class="obri zelene">${kc(v.souhrn.bilkoviny_snedeno_g)}</span><span class="jednotka">g bílkovin</span></span>
          <span class="sp-cislo jednotka">snědl</span></p>
        <p class="sp-pod">${h(j.nazev)} · z ${kc(v.souhrn.kcal)} kcal a ${kc(v.souhrn.bilkoviny_g)} g bílkovin. Energie a bílkoviny: jídelníček FNUSA 23. 11.</p>
        <ul class="sp-vysl-radky">${vysl}</ul>
        <button type="button" class="tlacitko hlavni velke" data-sp="ulozit">Uložit k pacientovi ${IKONY.vpred}</button>
        <p class="sp-pod">${p ? `${h(p.jmeno)}, lísteček ${h(p.id)} · oběd dnes` : ''}</p>
      </div>`;
    sp.predtim = document.activeElement;
    el.hidden = false;
    sp.otevreno = true;
    document.body.classList.add('bez-posunu');
    requestAnimationFrame(() => el.classList.add('otevreno'));
    nastavFazi(0);
    $('[data-sp="dalsi"]', el).focus({ preventScroll: true });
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
    if (f === 3) { const b = $('[data-sp="ulozit"]', el); if (b) b.focus({ preventScroll: true }); }
  }

  function spVazit() {
    const lcd = $('.sp-lcd'), cisloEl = $('.lcd-cislo', lcd), stavEl = $('.lcd-stav', lcd);
    const cil = D.SPOJENI.vaha_g, start = performance.now(), delka = snizenyPohyb() ? 0 : 1100;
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
    const p = pacientPodleId(D.SPOJENI.pacient);
    if (!p || !sp.vysledek) return;
    ulozVysledek(p, sp.vysledek.j, sp.vysledek.v, D.SPOJENI.foto, null);
    zavriSpojeni();
  }

  function napojSpojeni() {
    const el = $('#spojeni');
    window.addEventListener('dosyta:spojeni', otevriSpojeni);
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
    window.addEventListener('hashchange', () => { if (sp.otevreno && !location.hash.startsWith('#/stanice')) zavriSpojeni(); });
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
