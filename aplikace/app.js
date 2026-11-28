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

    /* návrh jídla z jídelníčku: dost bílkovin, nic z toho, co nechává */
    const nechavaSet = new Set(nechava.map(c => c.chut));
    if (dnyMasa >= 2) ['vepřové', 'kuřecí', 'uzenina', 'šunka'].forEach(c => { if (podleChuti[c] && prumer(podleChuti[c]) < 0.5) nechavaSet.add(c); });
    const sniSet = new Set(chute.filter(c => c.dil >= 0.75).map(c => c.chut));
    const navrhy = D.NABIDKA
      .filter(n => n.bilkoviny_g >= 22 && !n.chut.some(c => nechavaSet.has(c)))
      .map(n => {
        const libi = n.chut.filter(c => sniSet.has(c));
        return { ...n, libi, skore: n.bilkoviny_g + 6 * libi.length + (dnyMasa >= 2 && n.uprava ? 4 : 0) };
      })
      .sort((a, b) => b.skore - a.skore)
      .slice(0, 2);

    /* riziko pro řazení přehledu */
    const vysoke = upozorneni.filter(u => u.uroven === 'vysoka').length;
    const stredni = upozorneni.filter(u => u.uroven === 'stredni').length;
    const riziko = serie * 12 + (serie >= 5 ? 25 : 0) + vysoke * 12 + stredni * 6 +
      Math.max(0, 0.75 - (posledni ? Math.min(posledni.pctE, posledni.pctB) : 1)) * 60 + (trend < 0 ? 8 : 0) +
      Math.max(0, 1.6 - (posledni ? Math.min(posledni.pctE, posledni.pctB) : 1)) * 4;   /* při shodě dřív ten, kdo jí méně */

    return { serie, upozorneni, vzorce, doporuceni, trend, riziko, posledni, chute: { sni, nechava }, navrhy, sippingDil };
  }

  function velke(t) { return t ? t[0].toUpperCase() + t.slice(1) : t; }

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
    module.exports = { okno, sestavPacienta, vyhodnot, fhirZaznam, posledniJidlo };
  }
  if (typeof document === 'undefined') return;

  /* ================================================================ rozhraní */
  const $ = (sel, el) => (el || document).querySelector(sel);
  const IKONY = {
    sipka: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    zpet: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    nahoru: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 13 10 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    dolu: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    rovne: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10h11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    fajfka: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    krizek: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    pozor: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.2 18 17H2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 8v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.6" r="1" fill="currentColor"/></svg>',
    talir: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#fff" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="17" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".5"/></svg>',
  };

  const stav = {
    jidloId: D.JIDLA[0].id,
    foto: null,         /* { b64, src, nahled, ukazka, pred, popis } */
    vaha: null,
    bezVahy: false,
    vysledek: null,
    nacita: false,
    chyba: null,
    ulozeno: null,
    rezim: null,        /* 'claude' | 'ukazka' | 'bez-serveru' */
    otevreneCtvrtiny: new Set(),
    zaznamy: Uloziste.nacti(),
    cerstvy: null,
    zadaneAkce: new Set(),
    celyTyden: false,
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

  /* ---------------------------------------------------------------- režim (klíč API) */
  async function zjistiRezim() {
    try {
      const odp = await fetch('/api/stav', { cache: 'no-store' });
      const data = await odp.json();
      stav.rezim = data.rezim === 'claude' ? 'claude' : 'ukazka';
    } catch (e) {
      stav.rezim = 'bez-serveru';
    }
    const el = $('#rezim');
    el.hidden = false;
    el.className = `rezim rezim-${stav.rezim}`;
    el.textContent = stav.rezim === 'claude' ? 'Claude · živě' : stav.rezim === 'ukazka' ? 'Ukázkový režim' : 'Bez serveru';
    el.title = stav.rezim === 'claude' ? 'Fotky vyhodnocuje Claude přes API.'
      : stav.rezim === 'ukazka' ? 'Bez klíče API: odhady z ukázkových fotek jsou předpočítané, výpočet s váhou běží živě.'
        : 'Aplikace neběží přes server. Spusť python3 aplikace/server.py.';
  }

  /* ================================================================ obrazovka 1: snímání */
  function naplnJidla() {
    const vyber = $('#vyber-jidla');
    vyber.innerHTML = D.JIDLA.map(j => `<option value="${h(j.id)}">${h(j.nazev)}</option>`).join('');
    vyber.value = stav.jidloId;
    vykresliJidlo();
    $('#ukazky').innerHTML = D.UKAZKY.map(u => `
      <button type="button" class="ukazka" data-ukazka="${h(u.id)}" aria-pressed="false">
        <img src="${h(u.soubor)}" alt="" loading="lazy" width="120" height="48">
        <span>${h(u.popis)}</span>
      </button>`).join('');
  }

  function vykresliJidlo() {
    const j = jidloPodleId(stav.jidloId);
    const radky = j.slozky.map(s => `<tr><td>${h(s.nazev)}</td><td>${cislo(s.nalozeno_g)}\u00a0g</td><td>${cislo(s.kcal)}</td><td>${cislo(s.bilkoviny_g)}\u00a0g</td></tr>`).join('');
    $('#slozky-jidla').innerHTML = `
      <table class="tabulka-slozek">
        <thead><tr><th scope="col">Naloženo</th><th scope="col">g</th><th scope="col">kcal</th><th scope="col">bílkoviny</th></tr></thead>
        <tbody>${radky}</tbody>
        <tfoot><tr><td>Celkem</td><td>${cislo(soucet(j.slozky, 'nalozeno_g'))}\u00a0g</td><td>${cislo(soucet(j.slozky, 'kcal'))}</td><td>${cislo(soucet(j.slozky, 'bilkoviny_g'))}\u00a0g</td></tr></tfoot>
      </table>`;
    $('#puvod-jidla').innerHTML = `${j.ukazkova_data ? '<span class="stitek stitek-ukazka">Ukázková data</span> ' : ''}${h(j.puvod)}`;
  }

  function vykresliFoto() {
    const el = $('#foto');
    const f = stav.foto;
    document.querySelectorAll('.ukazka').forEach(b => b.setAttribute('aria-pressed', String(!!(f && f.ukazka === b.dataset.ukazka))));
    if (!f) {
      el.className = 'foto foto-prazdne';
      el.innerHTML = `<div class="foto-vyzva">${IKONY.talir}<p>Zatím bez fotky</p><p class="drobne">Vyfoť talíř shora, celý, bez lístečku.</p></div>`;
      return;
    }
    el.className = 'foto';
    el.innerHTML = `
      <figure class="foto-po"><img src="${h(f.src)}" alt="Talíř po jídle${f.popis ? ': ' + h(f.popis) : ''}"><figcaption>po jídle</figcaption></figure>
      ${f.pred ? `<figure class="foto-pred"><img src="${h(f.pred)}" alt="Stejný talíř při výdeji"><figcaption>při výdeji</figcaption></figure>` : ''}
      <button type="button" class="foto-zrusit" id="zrusit-foto" aria-label="Odebrat fotku">${IKONY.krizek}</button>`;
  }

  /* ---------- displej kuchyňské váhy: dováží, pak STABILNÍ ---------- */
  let animaceVahy = null, zobrazenaVaha = 0;
  function vazit(cil) {
    const lcd = $('#lcd');
    const cisloEl = $('.lcd-cislo', lcd), stavEl = $('.lcd-stav', lcd);
    if (animaceVahy) cancelAnimationFrame(animaceVahy.raf), clearTimeout(animaceVahy.t);
    lcd.classList.toggle('bez', cil == null && stav.bezVahy);
    if (cil == null) {
      lcd.classList.remove('stabilni');
      cisloEl.textContent = stav.bezVahy ? '– – –' : '0';
      stavEl.textContent = stav.bezVahy ? 'BEZ VÁHY' : 'NULA';
      zobrazenaVaha = 0;
      return;
    }
    lcd.classList.remove('stabilni');
    stavEl.textContent = 'VÁŽÍ…';
    const od = zobrazenaVaha, start = performance.now(), delka = snizenyPohyb() ? 0 : 950;
    const rozkmit = Math.min(14, Math.abs(cil - od) * 0.06);
    const krok = ted => {
      const t = delka ? Math.min(1, (ted - start) / delka) : 1;
      const k = 1 - Math.pow(1 - t, 3);
      const hodnota = od + (cil - od) * k + Math.sin(t * Math.PI * 3) * (1 - t) * rozkmit;
      zobrazenaVaha = Math.max(0, Math.round(hodnota));
      cisloEl.textContent = String(zobrazenaVaha);
      if (t < 1) { animaceVahy = { raf: requestAnimationFrame(krok) }; return; }
      zobrazenaVaha = cil;
      cisloEl.textContent = String(Math.round(cil));
      animaceVahy = { t: setTimeout(() => { lcd.classList.add('stabilni'); stavEl.textContent = 'STABILNÍ'; }, delka ? 260 : 0) };
    };
    animaceVahy = { raf: requestAnimationFrame(krok) };
  }

  function nastavVahu(hodnota, { zdroj } = {}) {
    stav.vaha = hodnota;
    $('#vstup-vaha').value = hodnota == null ? '' : String(hodnota);
    $('#zdroj-vahy').textContent = zdroj || '';
    vazit(hodnota);
  }

  function aktualizujTlacitko() {
    const b = $('#analyzovat');
    b.disabled = !stav.foto || stav.nacita;
    $('#analyzovat-napoveda').textContent = !stav.foto ? 'Nejdřív přidej fotku talíře.' : '';
  }

  /* ---------- fotka: zmenšit a převést na JPEG v prohlížeči ---------- */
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

  function vymazVysledek() {
    stav.vysledek = null; stav.chyba = null; stav.ulozeno = null; stav.otevreneCtvrtiny.clear();
    vykresliVysledek();
  }

  async function pouzijUkazku(id) {
    const u = D.UKAZKY.find(x => x.id === id) || D.UKAZKY[0];
    try {
      const img = await nactiObrazek(u.soubor);
      const dataUrl = naJpeg(img, 1568, 0.88);
      stav.foto = { b64: dataUrl.split(',')[1], src: u.soubor, nahled: u.soubor, ukazka: u.id, pred: u.pred || null, popis: u.popis };
      if (stav.jidloId !== u.jidlo) { stav.jidloId = u.jidlo; $('#vyber-jidla').value = u.jidlo; vykresliJidlo(); }
      stav.bezVahy = false;
      $('#bez-vahy').checked = false;
      $('#vstup-vaha').disabled = false;
      vykresliFoto();
      nastavVahu(u.vaha_g, { zdroj: `Z měření 28. 11.: ${u.zdroj}.` });
      vymazVysledek();
      aktualizujTlacitko();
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
      vymazVysledek();
      aktualizujTlacitko();
    } catch (e) {
      ukazHlasku('Tuhle fotku prohlížeč neumí otevřít. Zkus JPEG nebo PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /* ---------- analýza ---------- */
  function teloPozadavku(navic) {
    const j = jidloPodleId(stav.jidloId);
    return {
      jidlo: j.nazev,
      slozky: j.slozky.map(s => ({ id: s.id, nazev: s.nazev, nalozeno_g: s.nalozeno_g, kcal: s.kcal, bilkoviny_g: s.bilkoviny_g })),
      vaha_g: stav.bezVahy ? null : stav.vaha,
      ...navic,
    };
  }

  async function posli(adresa, telo, casovac) {
    const ovladac = new AbortController();
    const limit = setTimeout(() => ovladac.abort(), casovac);
    try {
      const odp = await fetch(adresa, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo), signal: ovladac.signal });
      let data = null;
      try { data = await odp.json(); } catch (e) { /* prázdná odpověď */ }
      if (!odp.ok) throw new Error((data && data.chyba) || `Server odpověděl chybou ${odp.status}.`);
      return data;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Analýza trvá moc dlouho. Zkus to znovu.');
      if (e instanceof TypeError) throw new Error('Server neodpovídá. Běží python3 aplikace/server.py?');
      throw e;
    } finally {
      clearTimeout(limit);
    }
  }

  let casovacAnalyzy = null;
  async function analyzuj({ vynutitUkazku = false } = {}) {
    if (!stav.foto || stav.nacita) return;
    stav.nacita = true; stav.chyba = null; stav.vysledek = null; stav.ulozeno = null; stav.otevreneCtvrtiny.clear();
    const start = performance.now();
    vykresliVysledek();
    aktualizujTlacitko();
    casovacAnalyzy = setInterval(() => {
      const el = $('#cas-analyzy');
      if (el) el.textContent = `${Math.floor((performance.now() - start) / 1000)} s`;
    }, 250);
    try {
      const telo = teloPozadavku({ obrazek: stav.foto.b64, ukazka: stav.foto.ukazka, vynutit_ukazku: vynutitUkazku || undefined });
      const data = await posli('/api/analyza', telo, 150000);
      if (data.rezim === 'ukazka') await new Promise(r => setTimeout(r, Math.max(0, 700 - (performance.now() - start))));
      data.trvani_klient_ms = Math.round(performance.now() - start);
      stav.vysledek = data;
      data.slozky.forEach(s => { if (s.jistota === 'nizka') stav.otevreneCtvrtiny.add(s.id); });
    } catch (e) {
      stav.chyba = e.message || 'Analýza se nepovedla.';
    } finally {
      clearInterval(casovacAnalyzy);
      stav.nacita = false;
      vykresliVysledek();
      aktualizujTlacitko();
      const cil = $('#vysledek');
      if (cil && window.innerWidth < 900) cil.scrollIntoView({ behavior: snizenyPohyb() ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* přepočet bez Clauda: jiná váha nebo ruční oprava po čtvrtinách */
  async function prepocitej(podily, jistoty) {
    const v = stav.vysledek;
    if (!v) return;
    try {
      const data = await posli('/api/prepocet', teloPozadavku({ podily, jistoty }), 15000);
      stav.vysledek = { ...v, slozky: data.slozky, souhrn: data.souhrn, kontrola: data.kontrola };
      stav.ulozeno = null;
      vykresliVysledek();
    } catch (e) {
      ukazHlasku(e.message);
    }
  }
  function podilyVysledku() {
    const p = {}, j = {};
    for (const s of stav.vysledek.slozky) { p[s.id] = s.podil_zbylo_foto; j[s.id] = s.jistota; }
    return { p, j };
  }

  /* ---------- výsledek ---------- */
  function pruh(snedeno, popis) {
    const sn = omez(proc(snedeno), 0, 100);
    return `<div class="pruh" role="img" aria-label="${h(popis || '')}snědeno ${sn}\u00a0%, zbylo ${100 - sn}\u00a0%">
      ${sn > 0 ? `<span class="pruh-snedeno" style="width:${sn}%"></span>` : ''}${sn < 100 ? `<span class="pruh-zbylo" style="width:${100 - sn}%"></span>` : ''}</div>`;
  }

  function vychoziKod() {
    const dnes = OKNO[6].iso;
    for (const p of D.PACIENTI) {
      const ceka = (p.ceka || []).some(([d, k]) => d === 6 && k === jidloPodleId(stav.jidloId).kdy);
      const hotovo = stav.zaznamy.some(z => z.pacient === p.id && z.den === dnes);
      if (ceka && !hotovo) return p.id;
    }
    return D.PACIENTI[1].id;
  }

  function vykresliVysledek() {
    const el = $('#vysledek');
    if (stav.nacita) {
      el.innerHTML = `<div class="karta vysledek nacita">
        <div class="nacitani"><span class="tocitko" aria-hidden="true"></span>
          <div><p class="nacitani-titulek">${stav.rezim === 'claude' ? 'Claude odhaduje zbytky po složkách' : 'Počítám ukázkový výsledek'}</p>
          <p class="drobne">Do analýzy jde jen fotka jídla. <span id="cas-analyzy">0 s</span></p></div></div>
        <div class="kostra"><span></span><span></span><span></span></div></div>`;
      return;
    }
    if (stav.chyba) {
      el.innerHTML = `<div class="karta vysledek chyba" role="alert">
        <div class="chyba-hlava">${IKONY.pozor}<h2>Analýza se nepovedla</h2></div>
        <p>${h(stav.chyba)}</p>
        <div class="tlacitka"><button type="button" class="tlacitko hlavni" data-akce="znovu">Zkusit znovu</button>
        <button type="button" class="tlacitko druhotne" data-akce="ukazkovy">Ukázat ukázkový výsledek</button></div></div>`;
      return;
    }
    const v = stav.vysledek;
    if (!v) {
      el.innerHTML = `<div class="karta vysledek prazdny">
        <div class="prazdny-talir">${IKONY.talir}</div>
        <h2>Výsledek po složkách</h2>
        <p>Kolik pacient snědl z každé složky, v gramech, energii a bílkovinách.</p>
        <ol class="postup"><li><b>Fotka</b> řekne, jaký díl každé složky zbyl.</li><li><b>Váha</b> řekne, kolik gramů zbytků opravdu je.</li><li><b>Jídelníček</b> dodá energii a bílkoviny porce.</li></ol></div>`;
      return;
    }
    const s = v.souhrn;
    const j = jidloPodleId(stav.jidloId);
    const sekundy = (v.trvani_klient_ms / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
    const znacka = v.rezim === 'claude'
      ? `<span class="znacka znacka-claude">Claude ${h((v.info && v.info.model) || '')} · ${sekundy} s</span>`
      : `<span class="znacka znacka-ukazka">Ukázkový výsledek</span>`;
    const vysvetleni = v.rezim === 'claude' ? '' : `<p class="drobne vysvetleni">${v.ukazka_obecna
      ? 'Bez klíče API se vlastní fotka nevyhodnotí: díly jsou obecný ukázkový odhad.'
      : 'Bez klíče API: díly z fotky jsou předpočítané (test na stejné fotce), přepočet s váhou proběhl teď.'}</p>`;

    const slozky = v.slozky.map(sl => {
      const otevreno = stav.otevreneCtvrtiny.has(sl.id);
      const ctvrtiny = [[0, 'nic'], [0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, 'vše']].map(([hodnota, popis]) =>
        `<button type="button" class="ctvrtina${Math.abs(sl.podil_zbylo_foto - hodnota) < 0.01 ? ' vybrana' : ''}" data-ctvrtina="${hodnota}" data-slozka="${h(sl.id)}">${popis}</button>`).join('');
      return `<li class="slozka">
        <div class="slozka-hlava"><span class="slozka-nazev">${h(sl.nazev)}</span>
          <span class="slozka-naloz">naloženo ${cislo(sl.nalozeno_g)} g${sl.jistota === 'nizka' ? ' · <span class="nejiste">nejisté</span>' : sl.jistota === 'rucne' ? ' · <span class="rucne">opraveno ručně</span>' : ''}</span></div>
        ${pruh(sl.podil_snedeno, sl.nazev + ': ')}
        <div class="slozka-cisla"><span class="snedeno">snědeno <b>${proc(sl.podil_snedeno)}\u00a0%</b> · ${cislo(sl.snedeno_g)}\u00a0g</span>
          <span class="zbylo">zbylo <b>${cislo(sl.zbylo_g)}\u00a0g</b></span></div>
        <div class="slozka-pata"><span class="drobne">${cislo(sl.kcal_snedeno)}\u00a0kcal · ${cislo(sl.bilkoviny_snedeno_g, 1)}\u00a0g bílkovin</span>
          <button type="button" class="odkaz" data-upravit="${h(sl.id)}" aria-expanded="${otevreno}">${otevreno ? 'Hotovo' : 'Upravit'}</button></div>
        <div class="ctvrtiny" ${otevreno ? '' : 'hidden'}><span class="drobne">Zbylo z porce:</span>${ctvrtiny}</div>
      </li>`;
    }).join('');

    const podilyText = v.slozky.map(sl => `${sl.nazev.toLowerCase()} ${proc(sl.podil_zbylo_foto)}\u00a0%`).join(', ');
    const metoda = s.vaha_g == null
      ? `Z fotky zbylo: ${h(podilyText)}, asi ${cislo(s.odhad_foto_g)}\u00a0g. Bez váhy jsou gramy jen odhad z fotky.`
      : s.faktor
        ? `Z fotky zbylo: ${h(podilyText)}, tedy asi ${cislo(s.odhad_foto_g)}\u00a0g. Váha ukázala ${cislo(s.vaha_g)}\u00a0g, odhad se přepočítal ×${cislo(s.faktor, 2)} podle hmotnosti.`
        : `Z fotky zbylo asi ${cislo(s.odhad_foto_g)}\u00a0g, váha ukázala ${cislo(s.vaha_g)}\u00a0g.`;

    const kontrola = (v.kontrola || []).map(k => `<div class="kontrola" role="alert">${IKONY.pozor}<p><b>Zkontroluj koš.</b> ${h(k)}</p></div>`).join('');
    const poznamka = v.poznamka ? `<p class="poznamka">${h(v.poznamka)}</p>` : '';

    const kod = stav.ulozeno ? stav.ulozeno.pacient : vychoziKod();
    const ulozeni = stav.ulozeno
      ? (() => {
        const p = pacientPodleId(stav.ulozeno.pacient);
        return `<div class="ulozeno" role="status">${IKONY.fajfka}<div><p><b>Uloženo k pacientovi ${h(p.id)}</b> · ${h(p.jmeno)}, ${NAZVY[j.kdy].toLowerCase()} dnes.</p>
          <p class="odkazy"><a href="#/pacient/${h(p.id)}">Detail pacienta</a><a href="#/oddeleni">Přehled oddělení</a></p></div></div>`;
      })()
      : `<form class="ulozit" id="ulozit-form" autocomplete="off">
          <h3>Uložit k pacientovi</h3>
          <label class="pole"><span class="pole-popis">Kód z lístečku</span>
            <input id="kod-pacienta" name="kod" inputmode="numeric" list="seznam-kodu" value="${h(kod)}" required></label>
          <datalist id="seznam-kodu">${D.PACIENTI.map(p => `<option value="${h(p.id)}">${h(p.jmeno)}, pokoj ${h(p.pokoj)}</option>`).join('')}</datalist>
          <p class="kod-shoda" id="kod-shoda"></p>
          <button type="submit" class="tlacitko hlavni">Uložit k pacientovi</button>
          <p class="drobne">Kód spojí jídlo s pacientem jen tady v nemocnici. Do analýzy nejde.</p>
        </form>`;

    el.innerHTML = `<div class="karta vysledek hotovo">
      <div class="vysledek-hlava"><h2>Snědeno</h2>${znacka}</div>
      ${vysvetleni}
      <div class="souhrn">
        <div class="souhrn-polozka"><span class="velke-cislo">${cislo(s.kcal_snedeno)}<small> kcal</small></span>
          <span class="souhrn-popis">energie z ${cislo(s.kcal)}\u00a0kcal · ${proc(s.podil_kcal || 0)}\u00a0%</span></div>
        <div class="souhrn-polozka"><span class="velke-cislo">${cislo(s.bilkoviny_snedeno_g)}<small> g</small></span>
          <span class="souhrn-popis">bílkovin z ${cislo(s.bilkoviny_g)}\u00a0g · ${proc(s.podil_bilkovin || 0)}\u00a0%</span></div>
        <div class="souhrn-polozka zbytky"><span class="velke-cislo">${cislo(s.zbylo_g)}<small> g</small></span>
          <span class="souhrn-popis">zbytky ${s.vaha_g == null ? 'z fotky' : 'z váhy'}</span></div>
      </div>
      ${kontrola}
      <h3 class="mezititulek">Po složkách</h3>
      <ul class="slozky">${slozky}</ul>
      <p class="metoda">${metoda}</p>
      ${poznamka}
      ${ulozeni}
    </div>`;
    if (!stav.ulozeno) ukazShoduKodu();
  }

  function ukazShoduKodu() {
    const vstup = $('#kod-pacienta'), el = $('#kod-shoda');
    if (!vstup || !el) return;
    const p = pacientPodleId(vstup.value.trim());
    const j = jidloPodleId(stav.jidloId);
    if (!vstup.value.trim()) { el.textContent = ''; el.className = 'kod-shoda'; return; }
    if (!p) { el.textContent = 'Kód nepatří žádnému pacientovi na oddělení.'; el.className = 'kod-shoda spatne'; return; }
    const uz = stav.zaznamy.some(z => z.pacient === p.id && z.den === OKNO[6].iso && z.kdy === j.kdy);
    el.textContent = `${p.jmeno}, pokoj ${p.pokoj} · ${NAZVY[j.kdy].toLowerCase()} dnes${uz ? ' · nahradí dřívější záznam' : ''}`;
    el.className = 'kod-shoda dobre';
  }

  function ulozKPacientovi(kod) {
    const p = pacientPodleId(kod);
    if (!p || !stav.vysledek) { ukazShoduKodu(); return; }
    const j = jidloPodleId(stav.jidloId);
    const v = stav.vysledek;
    const zaznam = {
      pacient: p.id, den: OKNO[6].iso, kdy: j.kdy, jidlo_id: j.id, nazev: j.nazev,
      slozky: v.slozky.map(s => {
        const zaklad = j.slozky.find(x => x.id === s.id) || {};
        return { id: s.id, nazev: s.nazev, typ: zaklad.typ || 'hlavni', chut: zaklad.chut || [], nalozeno_g: s.nalozeno_g, kcal: s.kcal,
          bilkoviny_g: s.bilkoviny_g, podil_snedeno: s.podil_snedeno, snedeno_g: s.snedeno_g, zbylo_g: s.zbylo_g,
          kcal_snedeno: s.kcal_snedeno, bilkoviny_snedeno_g: s.bilkoviny_snedeno_g, jistota: s.jistota };
      }),
      vaha_g: v.souhrn.vaha_g, rezim: v.rezim, kontrola: (v.kontrola || []).length > 0,
      foto: stav.foto.ukazka ? stav.foto.src : stav.foto.nahled, pred: stav.foto.pred, cas: isoCas(new Date()),
    };
    stav.zaznamy = stav.zaznamy.filter(z => !(z.pacient === p.id && z.den === zaznam.den && z.kdy === zaznam.kdy));
    stav.zaznamy.push(zaznam);
    if (!Uloziste.uloz(stav.zaznamy)) ukazHlasku('Uloženo jen do zavření stránky (prohlížeč nedovolil trvalé uložení).');
    stav.ulozeno = { pacient: p.id };
    stav.cerstvy = p.id;
    vykresliVysledek();
  }

  /* ================================================================ obrazovka 2: přehled oddělení */
  function kruh(hodnota, popis, neuplne) {
    const r = 29, obvod = 2 * Math.PI * r;
    const v = omez(hodnota, 0, 1);
    const trida = neuplne ? 'neuplne' : hodnota >= 0.75 ? 'dobre' : 'pod';
    return `<div class="kruh kruh-${trida}">
      <svg viewBox="0 0 76 76" width="76" height="76" aria-hidden="true">
        <circle cx="38" cy="38" r="${r}" class="kruh-stopa"/>
        ${v > 0.005 ? `<circle cx="38" cy="38" r="${r}" class="kruh-hodnota" stroke-dasharray="${(v * obvod).toFixed(1)} ${obvod.toFixed(1)}" transform="rotate(-90 38 38)"/>` : ''}
        <line x1="5" y1="38" x2="16" y2="38" class="kruh-zarez"/>
        <path d="M0 33.2 L5.6 38 L0 42.8 Z" class="kruh-ryska"/>
      </svg>
      <span class="kruh-cislo${proc(hodnota) >= 100 ? ' tri' : ''}"><span>${proc(hodnota)}<small>%</small></span></span>
      <span class="kruh-popis">${popis}</span>
    </div>`;
  }

  function trendHtml(t) {
    const [ikona, text, trida] = t > 0 ? [IKONY.nahoru, 'zlepšuje se', 'nahoru'] : t < 0 ? [IKONY.dolu, 'zhoršuje se', 'dolu'] : [IKONY.rovne, 'stabilní', 'rovne'];
    return `<span class="trend trend-${trida}">${ikona}${text}</span>`;
  }

  function dnyHtml(pac) {
    return `<div class="dny" aria-label="Posledních 7 dní">${pac.dny.map(d => {
      const t = d.stav === 'nezname' ? `${d.popis}: chybí jídlo, zatím ${proc(d.pctE)}\u00a0% energie`
        : `${d.popis}: energie ${proc(d.pctE)}\u00a0%, bílkoviny ${proc(d.pctB)}\u00a0%`;
      return `<span class="den den-${d.stav}" title="${h(t)}"><i></i><b>${h(d.kratce)}</b></span>`;
    }).join('')}</div>`;
  }

  function upozorneniHtml(u) {
    const dodatek = u.uroven === 'vysoka' && u.kratce ? ` <span class="sipka-k">→</span> ${h(u.kratce)}` : '';
    return `<span class="stitek stitek-${u.uroven}">${h(u.text)}${dodatek}</span>`;
  }

  function vykresliOddeleni() {
    const pacienti = vsichniPacienti();
    const naEffort = pacienti.filter(p => p.v.serie >= 5).length;
    const pod = pacienti.filter(p => p.v.posledni && p.v.posledni.stav === 'pod').length;
    const ceka = pacienti.reduce((a, p) => a + p.dny[6].ceka.length, 0);
    const upoz = pacienti.filter(p => p.v.upozorneni.length).length;

    const karty = pacienti.map((p, poradi) => {
      const dnes = p.dny[6];
      const neuplne = dnes.stav === 'nezname';
      const cekaText = dnes.ceka.length ? `<span class="stitek stitek-ceka">${dnes.ceka.map(k => NAZVY[k]).join(', ')} čeká na snímání</span>` : '';
      const serie = p.v.serie;
      return `<li><a class="pacient-karta${stav.cerstvy === p.id ? ' cerstvy' : ''}${p.v.upozorneni.some(u => u.uroven === 'vysoka') ? ' riziko-vysoke' : ''}" href="#/pacient/${h(p.id)}">
        <div class="pk-kdo">
          <span class="pk-poradi" aria-hidden="true">${poradi + 1}</span>
          <div><h2>${h(p.jmeno)}</h2>
          <p class="drobne">${p.vek} let · ${p.kg} kg · pokoj ${h(p.pokoj)} · lísteček ${h(p.id)}</p>
          <p class="drobne">cíl ${cislo(p.cil_kcal)}\u00a0kcal · ${p.cil_b}\u00a0g bílkovin</p></div>
        </div>
        <div class="pk-kruhy" aria-label="Dnes: energie ${proc(dnes.pctE)}\u00a0%, bílkoviny ${proc(dnes.pctB)}\u00a0% cíle${neuplne ? ', chybí jídlo' : ''}">
          ${kruh(dnes.pctE, neuplne ? 'energie zatím' : 'energie', neuplne)}${kruh(dnes.pctB, neuplne ? 'bílkoviny zatím' : 'bílkoviny', neuplne)}
        </div>
        <div class="pk-dny">
          ${dnyHtml(p)}
          <p class="pk-serie">${serie ? `<b class="${serie >= 5 ? 'zle' : serie >= 2 ? 'pozor' : ''}">${serie} ${tvar(serie, 'den', 'dny', 'dní')}</b> pod 75 % po sobě` : '<b class="ok">0 dní</b> pod 75 %'}${neuplne ? ' · dnes neúplné' : ''}</p>
        </div>
        <div class="pk-stav">
          ${trendHtml(p.v.trend)}
          <div class="pk-stitky">${p.v.upozorneni.map(upozorneniHtml).join('')}${cekaText}${!p.v.upozorneni.length && !cekaText ? '<span class="stitek stitek-klid">bez upozornění</span>' : ''}</div>
        </div>
        <span class="pk-sipka" aria-hidden="true">${IKONY.sipka}</span>
      </a></li>`;
    }).join('');

    $('#obr-oddeleni').innerHTML = `
      <div class="hlavicka hlavicka-radek">
        <div><p class="nad">${h(D.ODDELENI)} · ${h(OKNO[6].popis)} ${h(OKNO[6].datumText)}</p>
          <h1>Přehled oddělení</h1>
          <p class="pod">Seřazeno podle rizika. Kruhy ukazují dnešní energii a bílkoviny proti cíli, ryska je na 75 %.</p></div>
        <span class="stitek stitek-ukazka velky" title="Pacienti a jejich jídla jsou vymyšlení. Skutečná je jen analýza fotek a vážení.">Ukázková data</span>
      </div>
      <div class="prehled-cisla">
        <div><b>${pacienti.length}</b><span>pacientů</span></div>
        <div><b class="${pod ? 'zle' : ''}">${pod}</b><span>${tvar(pod, 'je', 'jsou', 'je')} pod 75 % cíle</span></div>
        <div><b class="${naEffort ? 'zle' : ''}">${naEffort}</b><span>k nutričnímu terapeutovi</span></div>
        <div><b>${upoz}</b><span>s upozorněním</span></div>
        <div><b class="${ceka ? 'ceka' : ''}">${ceka}</b><span>${tvar(ceka, 'podnos čeká', 'podnosy čekají', 'podnosů čeká')} na snímání</span></div>
      </div>
      <ul class="pacienti">${karty}</ul>
      <div class="legenda">
        <span><i class="tecka dobre"></i>den nad 75 % cíle</span><span><i class="tecka pod"></i>den pod 75 %</span><span><i class="tecka nezname"></i>jídlo čeká, zatím neznámé</span>
        <button type="button" class="odkaz" data-akce="obnovit">Obnovit ukázková data</button>
      </div>`;
    stav.cerstvy = null;
  }

  /* ================================================================ obrazovka 3: detail pacienta */
  function graf(pac, sirka) {
    const vyska = 250, vlevo = 40, vpravo = 8, nahore = 18, dole = 46;
    const sirkaPlochy = sirka - vlevo - vpravo, vyskaPlochy = vyska - nahore - dole;
    const max = Math.max(1.25, Math.ceil(Math.max(...pac.dny.flatMap(d => [d.pctE, d.pctB])) * 4) / 4);
    const y = v => nahore + vyskaPlochy * (1 - Math.min(v, max) / max);
    const sirkaDne = sirkaPlochy / 7;
    const sloupec = Math.min(22, sirkaDne * 0.3), mezera = Math.min(5, sirkaDne * 0.06);
    const popisky = sirkaDne >= 56;
    let svg = '';
    for (const hodnota of [0, 0.5, 1]) {
      svg += `<line x1="${vlevo}" x2="${sirka - vpravo}" y1="${y(hodnota)}" y2="${y(hodnota)}" class="g-mrizka${hodnota === 1 ? ' g-cil' : ''}"/>`;
      svg += `<text x="${vlevo - 8}" y="${y(hodnota) + 4}" class="g-osa" text-anchor="end">${proc(hodnota)}\u00a0%</text>`;
    }
    svg += `<line x1="${vlevo}" x2="${sirka - vpravo}" y1="${y(0.75)}" y2="${y(0.75)}" class="g-ryska"/>`;
    svg += `<text x="${vlevo - 8}" y="${y(0.75) + 4}" class="g-osa g-osa-ryska" text-anchor="end">75 %</text>`;
    pac.dny.forEach((d, i) => {
      const stred = vlevo + sirkaDne * (i + 0.5);
      if (d.stav === 'pod') svg += `<rect x="${vlevo + sirkaDne * i + 2}" y="${nahore}" width="${sirkaDne - 4}" height="${vyskaPlochy}" rx="8" class="g-pod"/>`;
      const tridaDne = d.stav === 'nezname' ? ' g-nezname' : '';
      [[d.pctE, 'g-energie', -1], [d.pctB, 'g-bilkoviny', 1]].forEach(([v, trida, strana]) => {
        const x = strana < 0 ? stred - mezera / 2 - sloupec : stred + mezera / 2;
        const vrch = y(v), vyskaSl = Math.max(0, y(0) - vrch);
        svg += `<rect x="${x.toFixed(1)}" y="${vrch.toFixed(1)}" width="${sloupec.toFixed(1)}" height="${vyskaSl.toFixed(1)}" rx="${Math.min(5, sloupec / 2).toFixed(1)}" class="${trida}${tridaDne}"><title>${h(d.popis)}: ${trida === 'g-energie' ? 'energie' : 'bílkoviny'} ${proc(v)}\u00a0% cíle</title></rect>`;
        if (popisky) svg += `<text x="${(x + sloupec / 2).toFixed(1)}" y="${(vrch - 5).toFixed(1)}" class="g-hodnota" text-anchor="middle">${proc(v)}</text>`;
      });
      const popis = i === 6 ? 'dnes' : d.kratce;
      svg += `<text x="${stred}" y="${vyska - dole + 20}" class="g-den${d.stav === 'pod' ? ' g-den-pod' : ''}${i === 6 ? ' g-den-dnes' : ''}" text-anchor="middle">${h(popis)}</text>`;
      if (sirkaDne >= 44) svg += `<text x="${stred}" y="${vyska - dole + 36}" class="g-datum${d.stav === 'pod' ? ' g-den-pod' : ''}" text-anchor="middle">${d.stav === 'nezname' ? '?' : h(d.datumText)}</text>`;
    });
    return `<svg class="graf" width="${sirka}" height="${vyska}" viewBox="0 0 ${sirka} ${vyska}" role="img" aria-label="Energie a bílkoviny za 7 dní v procentech cíle">${svg}</svg>`;
  }

  function jidloHtml(j) {
    if (j.stav === 'ceka') {
      return `<li class="jidlo jidlo-ceka"><div class="jidlo-hlava"><span class="jidlo-kdy">${NAZVY[j.kdy]}</span><span class="jidlo-nazev">${h(j.nazev)}</span>
        <span class="stitek stitek-ceka">čeká na snímání</span></div>
        <p class="drobne">Dokud se podnos nezmeří, počítá se jako neznámé, ne jako nula, a samo nespustí upozornění.</p></li>`;
    }
    const fotky = j.foto ? `<div class="jidlo-fotky">${j.pred ? `<figure><img src="${h(j.pred)}" alt="Při výdeji" loading="lazy"><figcaption>výdej</figcaption></figure>` : ''}
      <figure><img src="${h(j.foto)}" alt="Po jídle" loading="lazy"><figcaption>po jídle</figcaption></figure></div>` : '';
    const zdroj = j.zdroj === 'dosyta'
      ? `<span class="stitek stitek-dosyta">${j.vaha_g != null ? 'fotka + váha' : 'jen fotka'} · ${casText(j.cas)}${j.rezim === 'ukazka' ? ' · ukázkový režim' : ''}</span>${j.kontrola ? '<span class="stitek stitek-stredni">ke kontrole</span>' : ''}`
      : '';
    const slozky = j.slozky.map(s => `<li><span class="js-nazev">${h(s.nazev)}</span>${pruh(s.podil_snedeno, s.nazev + ': ')}
      <span class="js-cisla"><b class="${s.podil_snedeno < 0.5 ? 'zle' : ''}">${proc(s.podil_snedeno)}\u00a0%</b><span class="zbylo">zbylo ${cislo(s.zbylo_g)}\u00a0g</span></span></li>`).join('');
    return `<li class="jidlo${j.zdroj === 'dosyta' ? ' jidlo-dosyta' : ''}">
      <div class="jidlo-hlava"><span class="jidlo-kdy">${NAZVY[j.kdy]}</span><span class="jidlo-nazev">${h(j.nazev)}</span>
        <span class="jidlo-souhrn${j.podil_kcal < 0.5 ? ' zle' : ''}">${proc(j.podil_kcal)}\u00a0% energie</span></div>
      ${zdroj ? `<div class="jidlo-zdroj">${zdroj}</div>` : ''}
      <div class="jidlo-telo">${fotky}<ul class="jidlo-slozky">${slozky}</ul></div>
    </li>`;
  }

  function vykresliPacienta(id) {
    const vsichni = vsichniPacienti();
    const pac = vsichni.find(p => p.id === id);
    const el = $('#obr-pacient');
    if (!pac) {
      el.innerHTML = `<a class="zpet" href="#/oddeleni">${IKONY.zpet}Přehled oddělení</a><div class="karta"><h1>Pacient nenalezen</h1><p>Kód ${h(id)} na oddělení není.</p></div>`;
      return;
    }
    const v = pac.v;
    const dnes = pac.dny[6];
    const dnyKZobrazeni = stav.celyTyden ? pac.dny.slice().reverse() : pac.dny.slice(-3).reverse();
    const jidla = dnyKZobrazeni.map(d => `
      <section class="den-jidel"><h3>${h(velke(d.popis))}${d.i >= 5 ? ` <span class="drobne">${h(d.datumText)}</span>` : ''}
        <span class="den-souhrn den-souhrn-${d.stav}">${d.stav === 'nezname' ? 'neúplné' : `${proc(d.pctE)}\u00a0% energie · ${proc(d.pctB)}\u00a0% bílkovin`}</span></h3>
        <ul class="jidla">${d.jidla.map(jidloHtml).join('')}</ul></section>`).join('');

    const upozorneni = v.upozorneni.length
      ? `<ul class="upozorneni">${v.upozorneni.map(u => `<li class="upoz upoz-${u.uroven}">${IKONY.pozor}<div><b>${h(u.text)}</b>${u.dodatek ? `<span>${h(u.dodatek)}</span>` : ''}</div></li>`).join('')}</ul>`
      : '<p class="klid">Bez upozornění.</p>';
    const doporuceni = v.doporuceni.map((d, i) => `<li class="doporuceni">
      <h3>${h(d.nazev)}</h3><p class="navrh">${h(d.navrh)}</p><p class="duvod"><span>Proč:</span> ${h(d.duvod)}</p>
      ${d.akce.length ? `<div class="akce">${d.akce.map(a => {
        const klic = `${pac.id}|${a}`;
        const hotovo = stav.zadaneAkce.has(klic);
        return `<button type="button" class="tlacitko male${hotovo ? ' zadano' : ''}" data-akce-pacienta="${h(klic)}" aria-pressed="${hotovo}">${hotovo ? IKONY.fajfka + 'Zadáno' : h(a)}</button>`;
      }).join('')}</div>` : ''}</li>`).join('');
    const vzorce = v.vzorce.length ? v.vzorce.map(z => `<span class="vzorec${z.zle ? ' zle' : ' dobre'}">${h(z.text)}</span>`).join('') : '<span class="drobne">Zatím žádný výrazný vzorec.</span>';
    const chut = (seznam, zle) => seznam.length
      ? `<ul class="chute">${seznam.map(c => `<li>${zle ? IKONY.krizek : IKONY.fajfka}<span>${h(velke(c.chut))}</span><b>${proc(c.dil)}\u00a0%</b></li>`).join('')}</ul>`
      : '<p class="drobne">Nic výrazného.</p>';
    const navrhy = v.navrhy.length ? v.navrhy.map((n, i) => `<div class="navrh-jidla${i ? ' druhy' : ''}">
      <p class="nj-nazev">${h(n.nazev)}</p>
      <p class="nj-cisla"><b>${n.bilkoviny_g}\u00a0g bílkovin</b> · ${n.kcal} kcal${n.uprava ? ` · ${h(n.uprava)}` : ''}</p>
      <p class="drobne">${n.libi.length ? `Obsahuje, co sní: ${h(n.libi.join(', '))}.` : 'Dost bílkovin.'}${v.chute.nechava.length ? ` Bez toho, co nechává.` : ''}</p></div>`).join('')
      : '<p class="drobne">V jídelníčku teď není vhodná náhrada.</p>';
    const posl = posledniJidlo(pac);

    el.innerHTML = `
      <a class="zpet" href="#/oddeleni">${IKONY.zpet}Přehled oddělení</a>
      <div class="hlavicka hlavicka-radek">
        <div><p class="nad">Lísteček ${h(pac.id)} · pokoj ${h(pac.pokoj)} · dieta 3</p>
          <h1>${h(pac.jmeno)}</h1>
          <p class="pod">${pac.vek} let · ${pac.kg} kg · cíl ${cislo(pac.cil_kcal)}\u00a0kcal a ${pac.cil_b}\u00a0g bílkovin denně
            <span class="drobne">(výchozí odhad podle ESPEN: 27 kcal a 1 g bílkovin na kg, upraví terapeut)</span></p></div>
        <div class="hlavicka-akce"><span class="stitek stitek-ukazka velky">Ukázková data</span>
          <button type="button" class="tlacitko druhotne" data-akce="fhir" ${posl ? '' : 'disabled'}>Export FHIR</button></div>
      </div>
      <div class="detail">
        <div class="detail-hlavni">
          <section class="karta k-graf">
            <div class="karta-hlava"><h2>Posledních 7 dní</h2>
              <div class="legenda-grafu"><span><i class="l-energie"></i>energie</span><span><i class="l-bilkoviny"></i>bílkoviny</span><span><i class="l-ryska"></i>75 % cíle</span></div></div>
            <div class="graf-obal" id="graf-obal"></div>
            <p class="drobne pod-grafem">Dnes ${dnes.stav === 'nezname' ? 'zatím' : ''} ${proc(dnes.pctE)}\u00a0% energie (${cislo(dnes.kcal)}\u00a0kcal) a ${proc(dnes.pctB)}\u00a0% bílkovin (${cislo(dnes.b)}\u00a0g).${dnes.ceka.length ? ` ${dnes.ceka.map(k => NAZVY[k]).join(', ')} čeká na snímání.` : ''}</p>
          </section>
          <section class="karta k-jidla">
            <div class="karta-hlava"><h2>Jídla a zbytky</h2>
              <button type="button" class="odkaz" data-akce="tyden">${stav.celyTyden ? 'Jen poslední 3 dny' : 'Celý týden'}</button></div>
            ${jidla}
          </section>
        </div>
        <aside class="detail-bok">
          <section class="karta karta-upozorneni"><h2>Upozornění</h2>${upozorneni}
            <div class="vzorce"><h3>Vzorce z talířů</h3><div class="vzorce-seznam">${vzorce}</div></div></section>
          <section class="karta k-navrhy"><h2>Návrhy pro terapeuta</h2><ul class="doporuceni-seznam">${doporuceni}</ul>
            <p class="rozhoduje">Návrh je podklad, ne rozhodnutí. Rozhoduje nutriční terapeut nebo lékař.</p></section>
          <section class="karta k-profil"><h2>Profil chutí</h2>
            <div class="profil"><div><h3 class="sni">Sní</h3>${chut(v.chute.sni, false)}</div><div><h3 class="nechava">Nechává</h3>${chut(v.chute.nechava, true)}</div></div>
            <h3 class="mezititulek">Návrh z jídelníčku</h3>${navrhy}</section>
        </aside>
      </div>`;
    vykresliGraf(pac);
    el.dataset.pacient = pac.id;
  }

  function vykresliGraf(pac) {
    const obal = $('#graf-obal');
    if (!obal) return;
    const sirka = Math.max(280, Math.floor(obal.clientWidth));
    obal.innerHTML = graf(pac, sirka);
  }

  /* ---------- FHIR ---------- */
  function ukazFhir(pacId) {
    const pac = vsichniPacienti().find(p => p.id === pacId);
    const posl = pac && posledniJidlo(pac);
    if (!posl) return;
    const json = JSON.stringify(fhirZaznam(pac, posl.den, posl.j), null, 2);
    const dlg = $('#fhir');
    $('#fhir-popis').textContent = `${NAZVY[posl.j.kdy]} ${posl.den.popis} · ${posl.j.nazev}${posl.j.zdroj === 'dosyta' ? ' · změřeno Dosytou' : ' · ukázková data'}`;
    $('#fhir-json').textContent = json;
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
    hlaskaCasovac = setTimeout(() => { el.hidden = true; }, 4200);
  }

  let aktualniObrazovka = null;
  function trasa() {
    const hash = location.hash || '#/snimani';
    const shoda = hash.match(/^#\/pacient\/([\w-]+)/);
    const obrazovka = shoda ? 'pacient' : hash.startsWith('#/oddeleni') ? 'oddeleni' : 'snimani';
    OKNO = okno();
    for (const o of ['snimani', 'oddeleni', 'pacient']) $(`#obr-${o}`).hidden = o !== obrazovka;
    if (obrazovka === 'oddeleni') vykresliOddeleni();
    if (obrazovka === 'pacient') { stav.celyTyden = false; vykresliPacienta(shoda[1]); }
    document.querySelectorAll('[data-nav]').forEach(a => {
      const aktivni = a.dataset.nav === (obrazovka === 'pacient' ? 'oddeleni' : obrazovka);
      if (aktivni) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = obrazovka === 'snimani' ? 'Snímání · Dosyta' : obrazovka === 'oddeleni' ? 'Oddělení · Dosyta' : 'Pacient · Dosyta';
    if (aktualniObrazovka !== null && (aktualniObrazovka !== obrazovka || obrazovka === 'pacient')) window.scrollTo(0, 0);
    aktualniObrazovka = obrazovka;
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
      vymazVysledek();
      aktualizujTlacitko();
    });
    $('#vstup-foto').addEventListener('change', e => { nahrajSoubor(e.target.files && e.target.files[0]); e.target.value = ''; });
    $('#ukazkova-foto').addEventListener('click', () => {
      const proJidlo = D.UKAZKY.find(u => u.jidlo === stav.jidloId);
      pouzijUkazku((proJidlo || D.UKAZKY[0]).id);
    });
    $('#ukazky').addEventListener('click', e => { const b = e.target.closest('[data-ukazka]'); if (b) pouzijUkazku(b.dataset.ukazka); });
    $('#foto').addEventListener('click', e => {
      if (e.target.closest('#zrusit-foto')) { stav.foto = null; vykresliFoto(); vymazVysledek(); aktualizujTlacitko(); }
    });

    let vahaCasovac = null;
    $('#vstup-vaha').addEventListener('input', e => {
      clearTimeout(vahaCasovac);
      const t = e.target.value.trim().replace(',', '.');
      const n = t === '' ? null : Number(t);
      if (n != null && (!isFinite(n) || n < 0 || n > 5000)) return;
      $('#zdroj-vahy').textContent = '';
      vahaCasovac = setTimeout(() => {
        stav.vaha = n == null ? null : Math.round(n);
        vazit(stav.vaha);
        if (stav.vysledek) { const { p, j } = podilyVysledku(); prepocitej(p, j); }
      }, 380);
    });
    $('#bez-vahy').addEventListener('change', e => {
      stav.bezVahy = e.target.checked;
      $('#vstup-vaha').disabled = stav.bezVahy;
      vazit(stav.bezVahy ? null : stav.vaha);
      if (stav.vysledek) { const { p, j } = podilyVysledku(); prepocitej(p, j); }
    });
    $('#analyzovat').addEventListener('click', () => analyzuj());

    $('#vysledek').addEventListener('click', e => {
      const akce = e.target.closest('[data-akce]');
      if (akce && akce.dataset.akce === 'znovu') return analyzuj();
      if (akce && akce.dataset.akce === 'ukazkovy') return analyzuj({ vynutitUkazku: true });
      const upravit = e.target.closest('[data-upravit]');
      if (upravit) {
        const id = upravit.dataset.upravit;
        if (stav.otevreneCtvrtiny.has(id)) stav.otevreneCtvrtiny.delete(id); else stav.otevreneCtvrtiny.add(id);
        return vykresliVysledek();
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
      const b = e.target.closest('[data-akce="obnovit"]');
      if (!b) return;
      if (!window.confirm('Smazat uložená snímání a vrátit ukázková data?')) return;
      stav.zaznamy = [];
      Uloziste.uloz([]);
      stav.ulozeno = null;
      vykresliOddeleni();
      vykresliVysledek();
      ukazHlasku('Ukázková data jsou zpět.');
    });

    $('#obr-pacient').addEventListener('click', e => {
      const id = $('#obr-pacient').dataset.pacient;
      const b = e.target.closest('[data-akce], [data-akce-pacienta]');
      if (!b) return;
      if (b.dataset.akce === 'fhir') return ukazFhir(id);
      if (b.dataset.akce === 'tyden') { stav.celyTyden = !stav.celyTyden; return vykresliPacienta(id); }
      if (b.dataset.akcePacienta) {
        const klic = b.dataset.akcePacienta;
        if (stav.zadaneAkce.has(klic)) stav.zadaneAkce.delete(klic); else stav.zadaneAkce.add(klic);
        vykresliPacienta(id);
        if (stav.zadaneAkce.has(klic)) ukazHlasku('Zadáno (ukázka, nic se neodesílá).');
      }
    });

    const dlg = $('#fhir');
    $('#fhir-zavrit').addEventListener('click', () => dlg.close ? dlg.close() : dlg.removeAttribute('open'));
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

    let zmenaVelikosti = null;
    window.addEventListener('resize', () => {
      clearTimeout(zmenaVelikosti);
      zmenaVelikosti = setTimeout(() => {
        const id = $('#obr-pacient').dataset.pacient;
        if (!$('#obr-pacient').hidden && id) {
          const pac = vsichniPacienti().find(p => p.id === id);
          if (pac) vykresliGraf(pac);
        }
      }, 150);
    });
  }

  function init() {
    naplnJidla();
    vykresliFoto();
    vazit(null);
    vykresliVysledek();
    aktualizujTlacitko();
    napojUdalosti();
    trasa();
    zjistiRezim();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
