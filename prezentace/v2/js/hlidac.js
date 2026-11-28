// hlidac.js — načte se jako první skript (TSK-A). Zachytí chybějící nebo rozbitý datový soubor dřív,
// než se data načtou, aby engine mohl v režimu zkouška ukázat, který soubor je vadný (spec kap. 10.5).
// Chybějící soubor: událost error na <script>. Chyba zápisu (syntaxe): window error.
// Z file:// prohlížeč u chyby syntaxe neprozradí soubor ani řádek („Script error.“), proto se vadný soubor
// pozná podle toho, který <script> parser právě zpracovává (poslední skript v dokumentu).
(function () {
  'use strict';
  var zaznam = window.CHYBY_NACTENI = window.CHYBY_NACTENI || [];
  function jmeno(url) {
    var u = String(url || '');
    var i = u.search(/(data|js|css|img|video|svg|fonts)\//);
    return i >= 0 ? u.slice(i).split(/[?#]/)[0] : u;
  }
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && t.tagName) {
      var src = t.src || t.href || t.currentSrc || '';
      zaznam.push({ druh: 'chybi', soubor: jmeno(src), prvek: t.tagName.toLowerCase(), cas: Date.now() });
      return;
    }
    var soubor = jmeno(e.filename);
    if (!soubor && document.readyState === 'loading') {
      var s = document.scripts;
      var posledni = s.length ? s[s.length - 1] : null;
      if (posledni && posledni.src) soubor = jmeno(posledni.src);
    }
    zaznam.push({ druh: 'chyba', soubor: soubor, radek: e.lineno || 0, zprava: String(e.message || ''), cas: Date.now() });
  }, true);
})();
