// sazba.js — česká sazba textů na plátně (TSK-A, bible kap. 4). Klasický skript, bez modulů.
// Mění jen mezery a typografické znaky, nikdy slova: texty týmu zůstávají doslova stejné.
//  - nezlomitelná mezera za jednopísmennými slovy a i k o s u v z (i velkými),
//  - úzká nezlomitelná mezera U+202F u procent, jednotek a tisíců („61 %“, „28 g“, „16 290“),
//  - nezlomitelná mezera mezi číslem a slovem („4 týdny“, „362 jídel“),
//  - „české uvozovky“, výpustka …, pomlčka – mezi slovy, minus − u záporných čísel,
//  - oddělovač · = – → se váže k předchozímu slovu (řádek jím nikdy nezačíná).
// Prvek s data-sazba="ne" (a vše uvnitř) se nechá být. Engine volá SAZBA.uprav(plátno) po načtení dat.
(function () {
  'use strict';
  var NBSP = '\u00A0', NNBSP = '\u202F';
  var JEDNOTKY = '%|‰|kcal|kJ|g|kg|mg|ml|l|s|ms|min|h|mm|cm|m|km|Kč|°C|px|fps|MB|kB|GB';
  var RE_JEDNOTKA = new RegExp('(\\d)[ \\u00A0](' + JEDNOTKY + ')(?![\\p{L}\\d])', 'gu');
  var RE_TISICE = /(\d)[ \u00A0](\d{3})(?!\d)/g;
  var RE_CISLO_SLOVO = /(\d)[ ](?=\p{L})/gu;
  var RE_PREDLOZKA = /(^|[\s\u00A0(\u201E"'\[\u2013\u2014-])([aiksouvzAIKSOUVZ]) /g;
  var RE_MINUS = /(^|[\s\u00A0(])-(?=\d)/g;
  var RE_POMLCKA = / - /g;
  var RE_VYPUSTKA = /\.\.\./g;
  var RE_ODDELOVAC = / ([\u00B7=\u2013\u2014\u2192]) /g;
  var PRESKOC = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 1, NOSCRIPT: 1, TITLE: 1 };

  function uvozovky(t) {
    // rovné " → „ … “ (otevírací na začátku nebo po mezeře či závorce)
    return t.replace(/(^|[\s\u00A0(\[])"/g, '$1\u201E').replace(/"/g, '\u201C');
  }

  function upravText(t) {
    if (!t || !/[\s"\-.\d]/.test(t)) return t;
    var p = t;
    p = p.replace(RE_VYPUSTKA, '\u2026');
    if (p.indexOf('"') >= 0) p = uvozovky(p);
    p = p.replace(RE_POMLCKA, ' \u2013 ');
    // řádek nikdy nezačíná oddělovačem: · = – → se váže k předchozímu slovu
    p = p.replace(RE_ODDELOVAC, NBSP + '$1 ');
    p = p.replace(RE_MINUS, '$1\u2212');
    p = p.replace(RE_JEDNOTKA, '$1' + NNBSP + '$2');
    // tisíce dvakrát kvůli 1 234 567
    p = p.replace(RE_TISICE, '$1' + NNBSP + '$2').replace(RE_TISICE, '$1' + NNBSP + '$2');
    p = p.replace(RE_CISLO_SLOVO, '$1' + NBSP);
    // předložky dvakrát kvůli „a v nemocnici“
    p = p.replace(RE_PREDLOZKA, '$1$2' + NBSP).replace(RE_PREDLOZKA, '$1$2' + NBSP);
    return p;
  }

  function uprav(koren) {
    koren = koren || document.body;
    if (!koren) return 0;
    var zmen = 0;
    var w = document.createTreeWalker(koren, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        for (var e = n.parentNode; e && e !== koren.parentNode; e = e.parentNode) {
          if (e.nodeType !== 1) continue;
          if (PRESKOC[e.nodeName]) return NodeFilter.FILTER_REJECT;
          if (e.getAttribute && e.getAttribute('data-sazba') === 'ne') return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = w.nextNode())) {
      var nova = upravText(n.data);
      if (nova !== n.data) { n.data = nova; zmen++; }
    }
    return zmen;
  }

  // Formát čísla pro data-hodnota (spec kap. 10.3). null/undefined → null (engine ukáže X).
  //   cele: celé číslo, tisíce U+202F, minus U+2212
  //   des1: jedno desetinné místo s čárkou
  //   pct:  celé procento (znak % je v HTML za </span>)
  //   znam: celé číslo se znaménkem (+12, −35)
  //   text: hodnota jako text beze změny
  function formatuj(v, format) {
    if (v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v))) return null;
    format = format || 'cele';
    if (format === 'text') return String(v);
    var x = Number(v);
    if (!isFinite(x)) return String(v);
    var des = format === 'des1' ? 1 : 0;
    var s = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: des, maximumFractionDigits: des, useGrouping: true }).format(Math.abs(x));
    s = s.replace(/[\u00A0\s]/g, NNBSP);
    if (/^0(,0)?$/.test(s)) return s;
    if (x < 0) s = '\u2212' + s;
    else if (format === 'znam' && x > 0) s = '+' + s;
    return s;
  }

  window.SAZBA = { uprav: uprav, upravText: upravText, formatuj: formatuj, NBSP: NBSP, NNBSP: NNBSP };
})();
