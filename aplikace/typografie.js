/* Dosyta · česká typografie po každém vykreslení (aplikace přepisuje obrazovky přes innerHTML, proto MutationObserver).
   - jednopísmenné předložky a spojky (v, k, s, z, o, u, a, i) nezůstanou na konci řádku,
   - číslo se nerozdělí od jednotky (74 g, 2 000 kcal, 75 %, 5. den, pokoj 12, 78 let).
   Mění jen textové uzly, ne skripty, kód, pole formulářů ani SVG. Bez knihoven. */
(function () {
  'use strict';
  const NBSP = '\u00A0';
  const PREDLOZKY = /(?<=^|[\s(„"'\u00A0])([kKsSvVzZoOuUaAiI])\s+(?=\S)/g;   /* lookbehind: „a v kuchyni“ spojí obě */
  const JEDNOTKY = /(\d)\s+(%|g|kg|mg|ml|l|kcal|kJ|let|dní|dnů|dny|den|min|h|ks|×)(?=$|[\s.,;:!?)·/–-])/g;
  const PORADI = /(\d\.)\s+(den|dne|dni|dny|dní|týden)/g;
  const DATUM = /(\d{1,2}\.)\s+(?=\d{1,2}\.)/g;                      /* 29. 11. se nerozdělí */
  const POPISKY = /\b(pokoj|lísteček|stůl|dieta|podnos|dnes)\s+(\d)/gi;
  const PRESKOCIT = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'SVG', 'svg', 'TEXT', 'text']);

  function uprav(text) {
    return text
      .replace(PREDLOZKY, '$1' + NBSP)
      .replace(JEDNOTKY, '$1' + NBSP + '$2')
      .replace(PORADI, '$1' + NBSP + '$2')
      .replace(DATUM, '$1' + NBSP)
      .replace(POPISKY, '$1' + NBSP + '$2');
  }

  function projdi(koren) {
    if (!koren) return;
    if (koren.nodeType === 3) {
      const t = koren.nodeValue, n = uprav(t);
      if (n !== t) koren.nodeValue = n;
      return;
    }
    if (koren.nodeType !== 1 || PRESKOCIT.has(koren.nodeName) || koren.closest && koren.closest('svg, pre, code, script, style')) return;
    const chodec = document.createTreeWalker(koren, NodeFilter.SHOW_TEXT, {
      acceptNode: u => (u.parentElement && u.parentElement.closest('svg, pre, code, script, style, textarea') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const uzly = [];
    while (chodec.nextNode()) uzly.push(chodec.currentNode);
    for (const u of uzly) { const t = u.nodeValue, n = uprav(t); if (n !== t) u.nodeValue = n; }
  }

  function start() {
    projdi(document.body);
    new MutationObserver(zmeny => {
      for (const z of zmeny) z.addedNodes.forEach(projdi);
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
