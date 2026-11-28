// data/tym.js: jména a kontakt týmu (snímek 8, řádek pod nadpisem).
// Kdo vyplní: tým Dojezeno. Kdy: sobota, před finálním PDF.
//
//   "jmena"    jména členů týmu jako jeden text, oddělená tečkou uprostřed s mezerami („Jméno Příjmení · Jméno Příjmení“)
//   "kontakt"  e-mail nebo web, jak se má ukázat na plátně
//
// Texty v "uvozovkách". null = ještě nevyplněno → prezentace ukáže čárkované X (v režimu Z s odznakem DOPLNIT).
// Ověření: v prezentaci klávesa Z (panel Data), nebo node vyroba/nastroje/over-data.mjs (v repu: node podklady/sobota/over-data.mjs).
window.TYM = {
  "jmena": null,
  "kontakt": null
};
