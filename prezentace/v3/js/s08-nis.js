/* 08n · Kde to uvidí (Ondra). Scénu přestavuje CSS podle data-k (deck ho nastaví při stisku, data-kroky="1"):
   8n.1 monitor s NISem ustoupí doleva a zprava najede telefon s aplikací pro pacienta. Tady jen hlídáme, aby skok,
   cesta zpět a tisk ukázaly konečný stav kroku bez přechodů (jako slajd 8). */
(function () {
  'use strict';
  const s = document.getElementById('s-nis');
  if (!s) return;
  let krok = 0;

  /* cesta zpět: deck už přepnul data-k, přechody se vypnou ještě před vykreslením, takže je hned konečný stav */
  function bezPrechodu() { s.classList.add('nis-ihned'); s.getBoundingClientRect(); s.classList.remove('nis-ihned'); }

  s.addEventListener('krok', e => {
    if (!e.detail.hned && e.detail.k < krok) bezPrechodu();
    krok = e.detail.k;
  });
  s.addEventListener('tisk', () => { s.dataset.k = '1'; bezPrechodu(); });
})();
