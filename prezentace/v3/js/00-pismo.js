/* Které písmo prezentace opravdu kreslí: zapíše to na <html data-pismo="…">, aby styly (css/00-pismo.css) mohly srovnat rozdíly.
     sf         systémové SF na zařízeních Applu
     sf-mistni  SF Pro nainstalované v počítači (Windows; appka-src/nastroje/sf-pro-windows.ps1)
     inter      přibalený Inter (počítač bez SF Pro)
   Pro zkoušení: adresa s ?pismo=inter vynutí Inter i tam, kde SF je (takhle prezentace vypadá na cizím Windows).
   S ?pismo=… nebo ?kontrola=1 přibude funkce __pismoKontrola(): vypíše texty právě ukázaného snímku (řádky, velikost, přetečení). */
(function () {
  var koren = document.documentElement, dotaz = location.search;
  var INTER = '"Inter", "Helvetica Neue", Helvetica, Arial, sans-serif';
  if (/[?&]pismo=inter\b/.test(dotaz)) { koren.style.setProperty('--pismo', INTER); koren.dataset.pismo = 'inter'; }
  else {
    var je = false;
    try {
      var c = document.createElement('canvas').getContext('2d'), vzorek = 'Světlo na míru 13 362 gqfi';
      c.font = '72px monospace'; var bez = c.measureText(vzorek).width;
      c.font = '72px -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", monospace'; je = Math.abs(c.measureText(vzorek).width - bez) > 1;
    } catch (e) { /* bez plátna zůstane inter */ }
    var apple = /Mac|iPhone|iPad|iPod/.test(navigator.platform || '') || /Macintosh|iPhone|iPad/.test(navigator.userAgent || '');
    koren.dataset.pismo = je ? (apple ? 'sf' : 'sf-mistni') : 'inter';
  }
  if (!/[?&](pismo|kontrola)=/.test(dotaz)) return;

  /* zkouška sazby: texty aktivního snímku v souřadnicích plochy 1920 × 1080 */
  window.__pismoKontrola = function () {
    var slajd = document.querySelector('.slajd.aktivni'), plocha = document.querySelector('.plocha');
    if (!slajd || !plocha) return null;
    var p = plocha.getBoundingClientRect(), m = p.width / 1920, vysledek = [];
    var uzly = document.createTreeWalker(slajd, NodeFilter.SHOW_TEXT), u;
    var videne = new Set();
    while ((u = uzly.nextNode())) {
      var text = u.nodeValue.replace(/\s+/g, ' ').trim(), e = u.parentElement;
      if (!text || !e || videne.has(e) || e.closest('script, style, [hidden]')) continue;
      var s = getComputedStyle(e);
      if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.05) continue;
      var r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
      var skryty = false, rodic = e;
      while (rodic && rodic !== slajd) { var rs = getComputedStyle(rodic); if (+rs.opacity < 0.05 || rs.visibility === 'hidden') { skryty = true; break; } rodic = rodic.parentElement; }
      if (skryty) continue;
      videne.add(e);
      var rozsah = document.createRange(); rozsah.selectNodeContents(e);
      var radky = new Set(); Array.prototype.forEach.call(rozsah.getClientRects(), function (q) { if (q.width > 0.5) radky.add(Math.round(q.top / m / 4)); });
      var x = (r.left - p.left) / m, y = (r.top - p.top) / m, w = r.width / m, h = r.height / m;
      vysledek.push({
        kdo: e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''),
        text: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 48), px: Math.round(parseFloat(s.fontSize)), vaha: s.fontWeight, radku: radky.size,
        x: Math.round(x), y: Math.round(y), s: Math.round(w), v: Math.round(h),
        ven: x < -1 || y < -1 || x + w > 1921 || y + h > 1081, oriznuto: e.scrollWidth > e.clientWidth + 1 && s.overflowX !== 'visible',
      });
    }
    return { snimek: slajd.id, krok: window.deck ? window.deck.krok : null, pismo: koren.dataset.pismo, texty: vysledek };
  };
})();
