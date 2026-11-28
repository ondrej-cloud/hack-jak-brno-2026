# Vizuály do finále: jeden 3D svět a co je na každém slajdu

Stav 28. 11. odpoledne. Řeč je v `KOSTRA-PREZENTACE.md` a ve v2 (`<aside class="poznamky">`), neměnit ji. Co umí aplikace: `APLIKACE.md`.

## Princip
- **Jeden 3D svět FNUSA** podle fotek z oddělení, celou prezentaci. Pokoj na JIP, chodba s vozíkem, kuchyně s tabletovým pásem, jídelna s kamerou a kbelíkem na váze. Pořád stejný podnos, stejná sestra a pacient (porcelánové figurky bez obličeje). Mezi slajdy se jen přesouvá kamera, žádný střih do jiného stylu.
- **Texty a čísla leží nad světem** a objevují se na konkrétní slova v řeči (sloupec „kdy“). Velké číslo = hlavní věc slajdu, zbytek je obraz.
- **Dva předměty nesou příběh:** karta sestry s nakresleným talířem „½“ (dnes) a 3D kamera s váhou (Dojezeno). Na konci je karta prázdná.
- **3D kamera (LiDAR) je návrh stanice**, ne funkční ukázka. Na slajdech se štítkem MODEL · ilustrace principu. Vizuálně: nad talířem se rozprostře jemná síť bodů, která obkreslí objem jídla.
- **Pravidla:** předrenderované obrázky a krátké klipy, žádné živé 3D. Každý slajd má klidnou statickou podobu. Animace jedou pod řečí, nejvýš 2–3 s na krok. Čísla jen z `data/*.js` nebo z kostry. Oranžová = problém, zelená = náš výsledek. Žádní skuteční pacienti, obličeje ani čitelná jména.

## Styl animací: jako úvodní film Světla na míru
Předloha: `podklady/styl/svetlo-uvodni-film.jpg` (Danův úvodní film Světla). Takhle má vypadat celá prezentace:
- **Zjednodušené 3D bez textur,** budovy, nábytek a figurky jako z hlíny, ale **filmové světlo**: světla svítí v jemné mlze, lesklá podlaha je odráží, okolí je v šeru.
- **Noc nebo šero,** chladná modrá tma a teplá světla. Svítí jen to podstatné: lampička nad lůžkem, podnos, karta, kamera stanice, displej váhy, obrazovka aplikace.
- **Hloubka ostrosti** (popředí a dálka rozostřené), **pomalá jízda kamery**, filmové černé pruhy nahoře a dole.
- **Jeden svět, jedna jízda kamery přes celou prezentaci:**

| # | Záběr |
|---|---|
| 1 | Budova FNUSA v noci jako ulice ve Světle, kamera najede k oknu do pokoje na JIP. Pacient, podnos pod lampičkou, sestra ho odnáší. |
| 2 | Stejný pokoj, za oknem se střídá den a noc, karta na stolku. |
| 3 | Pokoj ztmavne, svítí jen talíř, přes to velká čísla. |
| 4 | Chodba s lesklou podlahou, vozík s přikrytými podnosy odjíždí. Jídelna: kužel světla kamery, body LiDARu na talíři, svítící displej váhy. |
| 5–7 | Obrazovka aplikace na tabletu nebo telefonu v šeru, její světlo dopadá na okolí. Na 7 video z měření v rámečku. |
| 8 | Jídelna zblízka. Výřez talíře odletí oknem do noci jako bod světla (VEN), lísteček zůstane na pultu. |
| 9 | Kamera vystoupá nad noční mapu, stanice se rozsvěcují v dalších nemocnicích a školách jako světla města ve Světle. |
| 10 | Body světla z talíře se složí v nápis Dojezeno. |

- **Výroba:** Dan renderuje v Blenderu stejně jako úvodní film Světla. Ke každému záběru krátký klip (2–6 s) a jeho poslední snímek jako statická záloha (Safari v úsporném režimu videa nespouští). Honza a Ondra si záběry pro svoje slajdy řeknou Danovi a texty, čísla a obrazovky aplikace dávají přes ně.

## Stavíme od nuly ve `prezentace/v3/` (povinné pro všechny)
- **Starou v1 (`prezentace/index.html`) ani v2 (`prezentace/v2/`) neotevírejte a nic z nich nepřebírejte**, ani texty, ani kód, ani obrázky. Nová prezentace vzniká od nuly ve `prezentace/v3/`.
- **Jednotný styl je hotový ve v3** a je stejný pro všechny:
  - barvy: `prezentace/v3/css/00-tema.css`,
  - písmo, velikosti a dílky: `prezentace/v3/css/00-sazba.css` (`.sz-nad`, `.sz-nadpis`, `.sz-pod`, `.sz-cislo`, `.sz-popis`, `.sz-zdroj`),
  - písmo Inter: `prezentace/v3/pisma/`,
  - ovládání a skládání slajdů: `prezentace/v3/spolecne/`, `prezentace/v3/build.py`.
- **Jak stavět:** `prezentace/v3/README.md`. Každý slajd má vlastní tři soubory, takže se nikdo nikomu neplete.
- **Svému Claudovi dej:** `prezentace/v3/README.md`, `VIZUALY.md`, svoje slajdy z `KOSTRA-PREZENTACE.md` a předlohu `podklady/styl/svetlo-uvodni-film.jpg`. Výslovně mu napiš, ať nečte v1 ani v2.
- **3D a rendery jen od Dana** (do `prezentace/v3/media/`). Ve 20:00 Ondra udělá náhled všech slajdů vedle sebe a Dan řekne, co srovnat.

## Volnost a co je povinné
- **Nápad je na každém, styl ne.** Sloupec „Obraz“ je jen základní myšlenka, co na slajdu bude, si každý vymyslí sám. Jak to vypadá, určují pravidla výš.
- **Povinný je obsah:** texty a čísla na plátně, řeč a zdroje přesně podle `KOSTRA-PREZENTACE.md`. Čísla neměnit a nepřidávat nová bez zdroje.
- Každý slajd musí sedět do svého času z kostry a navazovat na sousední (jeden svět, stejný podnos a postavy).

## Slajdy a kdo je dělá (od 28. 11. odpoledne)
Přesné texty na plátně a řeč jsou v `KOSTRA-PREZENTACE.md`, oddíl „Slajdy a co říkáme“. Kdo staví slajd, přepíše podle kostry i řeč v `<aside class="poznamky">`.

| # | Slajd | Kdo | Obraz | Velké číslo |
|---|---|---|---|---|
| 1 | Představte si | Dan | 3D pokoj na JIP z pohledu pacienta, maso zůstane, sestra zakreslí půlku | **½** a **28 %** bílkovin |
| 2 | Nikdo si toho nevšimne | Dan | dny se střídají, karta pořád ½, talíř plnější, někdo obrázek přepisuje | **61 %** |
| 3 | Proč na tom záleží | Dan | ztmavený pokoj | **2×** a **10 % → 7 %** |
| 4 | Dojezeno to změří samo | Dan | cesta podnosu ve zkratce (Danova panorama ze stávajícího slajdu 4), data letí lékaři | **0 psaní** |
| 5 | Víme, co potřebujete | Honza | obrazovka aplikace, kruhy proti cíli, 5 dní pod 75 %, upozornění | **1 900 kcal · 70 g** (příklad) |
| 6 | Víme, co vám chutná | Honza | profil pacienta: vepřové ✗, vejce a tvaroh ✓, návrh jídla, graf kuchyně | **⅓** jídla se vrací |
| 7 | Funguje to | Honza | video z měření a záznam aplikace | chyba **od oka · jen fotka · s váhou** |
| 8 | Jak to děláme | Ondra | 4 ikony (3D kamera, váha, IRIS, kód), talíř přeletí hranici VEN | **Ven jde jen talíř** |
| 9 | Škálovatelnost | Ondra | kamera se z jídelny vzdálí na mapu, stanice se rozsvítí v dalších nemocnicích, domovech pro seniory a školních jídelnách | **1 stanice = 1 jídelna** · **~600 porcí denně** jen ve FNUSA |
| 10 | Snědl půlku? Teď to víme. | Ondra | prázdný talíř, kruh se zavře v nápis Dojezeno | **1,5×** delší pobyt |

Za slajdem 10 jsou **záložní slajdy Z1–Z7** s technikou (stanice, váha + fotka, kolik se naložilo, IRIS a FHIR, soukromí, test přesnosti, zdroje). Jen na otázky, staví Ondra.

## Kdy
- **Do 18:00:** každý svoje tři slajdy v hrubé podobě.
- **Do 20:00:** doladit, Honza doplní čísla z měření na slajd 7 (Funguje to).
- **Do 21:00:** zmrazit. Neděle ráno jen zkoušení.
