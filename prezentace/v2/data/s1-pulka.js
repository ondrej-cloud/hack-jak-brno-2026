// data/s1-pulka.js — ruční kresba na snímku 1 (vlastník TS1). Mění se jen tento soubor, nic se nerenderuje.
//
// S1_PULKA: nahraný tah ručně psané ½.
//   Kdo: člen týmu v nahrávači vyroba/kontrola/ts1/nahravac-pulky.html (tlačítko „Uložit s1-pulka.js“).
//   null = nahrávka zatím není; js/s1.js použije zástupnou ½ a v režimu zkouška ukáže odznak DOPLNIT.
//   Tvar: { "nahrano": "…", "vstup": "mouse|touch|pen", "box": {"w": 210, "h": 240},
//           "tahy": [ [[x, y, t_ms], …], … ] }   // 3 tahy: 1, lomítko, 2; t od začátku prvního tahu
//
// S1_FOTO: sobotní fotka po jídle pro variantu NASTAVENI.s1 = 'foto' (jen stejný oběd, štítek říká, kdo jedl).
//   Kdo: tým v umisťovači vyroba/kontrola/ts1/umistovac-s1.html (kroužek kolem masa, štítek, „Uložit“).
//   null = varianta 'foto' ukáže fotku z 23. 11. se štítkem „při výdeji“.
//   Tvar: { "src": "img/s1-foto-po-jidle.jpg", "stitek": "FOTO · měření, kuchyně FNUSA · 28. 11. 2026 · …",
//           "alt": "…", "maso": {"x": 0, "y": 0, "rx": 0, "ry": 0, "rot": 0} }   // px v rámu 972 × 1080
window.S1_PULKA = null;
window.S1_FOTO = null;
