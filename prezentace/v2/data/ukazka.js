// data/ukazka.js: ukázka aplikace (snímek 5 „Za X s po složkách.“ a poznámky řečníka).
// Kdo vyplní: tým Dojezeno (TS5 připraví stránku na značkování časů). Kdy: sobota odpoledne, po natočení záznamu.
// Všechny hodnoty musí být z TÉHOŽ běhu aplikace, který je na záznamu obrazovky "video".
//
//   "video"             záznam obrazovky, H.264 MP4, v sobotu "video/s5-ukazka.mp4" (převod: pripravit-zaznam.mjs, zapíše značkovač znacky.html)
//                       null = záznam ještě není (rámeček prázdný, v režimu Z DOPLNIT), prezentace pak nic nenačítá
//   "plakat", "konec"   první a poslední snímek záznamu jako WebP; null = video/s5-ukazka-plakat.webp a video/s5-ukazka-konec.webp
//   "datum"             datum natočení záznamu pro štítek ZÁZNAM OBRAZOVKY, text "D. M. RRRR" (null = 28. 11. 2026)
//   "t_kod"             sekunda záznamu, kdy aplikace načte kód podnosu (nepovinné, null = nepoužít)
//   "t_foto"            sekunda záznamu, kdy aplikace vyfotí podnos (start stopek)
//   "t_vysledek"        sekunda záznamu, kdy se na displeji objeví výsledek (konec stopek)
//   "cas_zpracovani_s"  čas zpracování v sekundách, jak ho řekne řečník („Za X s“); má sedět s t_vysledek − t_foto
//   "nestrihano"        true = úsek od t_foto do t_vysledek není stříhaný ani zrychlený (jen pak běží stopky), false = je stříhaný
//   "slozky"            snědeno po složkách v procentech (0–100) a "t" = sekunda záznamu, kdy hodnota naskočí na displeji
//   "den"               denní součet: "kcal" snědeno, "cil_kcal" denní cíl, "bilkoviny_g" snědeno, "t" = kdy naskočí
//   "upozorneni_t"      sekunda záznamu, kdy se ukáže upozornění „Podruhé pod polovinou“
//
// Pravidla zápisu: čísla bez uvozovek, desetinná TEČKA (3.5), texty v "uvozovkách". Časy rostou a jsou kratší než záznam (nejvýš 40 s; režie doporučuje záznam do 32 s a výsledek do 15 s).
// null = ještě nevyplněno → prezentace ukáže čárkované X (v režimu Z s odznakem DOPLNIT).
// Ověření: v prezentaci klávesa Z (panel Data), nebo node vyroba/nastroje/over-data.mjs (v repu: node podklady/sobota/over-data.mjs).
window.UKAZKA = {
  "video": null,
  "plakat": null,
  "konec": null,
  "datum": null,
  "t_kod": null,
  "t_foto": null,
  "t_vysledek": null,
  "cas_zpracovani_s": null,
  "nestrihano": null,
  "slozky": [
    { "nazev": "Maso", "snedeno_pct": null, "t": null },
    { "nazev": "Brambory", "snedeno_pct": null, "t": null },
    { "nazev": "Kapusta", "snedeno_pct": null, "t": null },
    { "nazev": "Polévka", "snedeno_pct": null, "t": null }
  ],
  "den": { "kcal": null, "cil_kcal": null, "bilkoviny_g": null, "t": null },
  "upozorneni_t": null
};
