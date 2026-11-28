// data/mereni.js: výsledky měření proti kuchyňské váze (snímek 6 „Proti váze.“ a poznámky řečníka).
// Kdo vyplní: tým Dojezeno. Kdy: sobota 28. 11. po měření s kuchyní FNUSA ve 12:00.
//
// Za každý změřený podnos přidej do "podnosy" jeden řádek, třeba
//   { "id": "A", "snedeno_vaha_g": 412, "snedeno_dojezeno_g": 398, "snedeno_oko_g": 460 },
// Význam polí (všechno v gramech, kolik pacient z podnosu SNĚDL):
//   "snedeno_vaha_g"      podle kuchyňské váhy (podnos před jídlem − po jídle)
//   "snedeno_dojezeno_g"  podle aplikace Dojezeno
//   "snedeno_oko_g"       podle odhadu od oka (člen týmu po čtvrtinách, na stejném podnosu)
//   "bilkoviny_chyba_pct" průměrná chyba bílkovin v procentech, zapíše tým ručně (prezentace ji nepočítá)
//   "cas_na_podnos_s"     kolik sekund trvá jeden podnos, zapíše tým ručně
//   "foto"                fotka podnosu na kuchyňské váze s čitelným displejem, např. "img/s6-foto-vaha.jpg"
//                         (jen technické úpravy: ořez, narovnání, vyvážení bílé, ±0,5 EV; do 1 MB)
//   "foto_zastupna"       true, dokud je na místě sobotní fotky jen zástupná
//   "foto_podnos_id"      "id" podnosu, který je na fotce (graf k jeho tečce povede tenkou linku)
//   "foto_stitek"         obdélník přes štítek podnosu na fotce, zakryje se blokem: { "x": 0.22, "y": 0.72, "w": 0.26, "h": 0.19 }
//                         (podíly šířky a výšky fotky, levý horní roh a rozměr); null = štítek na fotce není
//   "foto_displej"        obdélník displeje váhy na fotce ve stejném tvaru, dostane obrys; null = bez obrysu
//   "odhad_oko_kdo"       kdo odhadoval od oka (role, ne jméno), např. "člen týmu, po čtvrtinách porce"
//   "odhad_oko_vedel"     co při odhadu věděl, např. "viděl podnos při výdeji i po jídle, váhu neznal"
//   "vyrazeno"            kolik změřených podnosů v "podnosy" NENÍ (0 = nic nevyřazeno); když víc než 0, napiš proč do "vyrazeno_proc"
//
// Pravidla zápisu: čísla bez uvozovek, desetinná TEČKA (12.5), texty v "uvozovkách", čárka mezi řádky, za posledním ne.
// null = ještě nevyplněno → prezentace ukáže čárkované X (v režimu Z s odznakem DOPLNIT).
// Prezentace sama spočítá jen n (podnosy se všemi třemi hodnotami) a průměrnou chybu |odhad − váha| obou metod.
// Ověření: v prezentaci klávesa Z (panel Data), nebo node vyroba/nastroje/over-data.mjs (v repu: node podklady/sobota/over-data.mjs).
window.MERENI = {
  "datum": "28. 11. 2026",
  "podnosy": [],
  "bilkoviny_chyba_pct": null,
  "cas_na_podnos_s": null,
  "foto": null,
  "foto_zastupna": false,
  "foto_podnos_id": null,
  "foto_stitek": null,
  "foto_displej": null,
  "odhad_oko_kdo": null,
  "odhad_oko_vedel": null,
  "vyrazeno": null,
  "vyrazeno_proc": null
};
