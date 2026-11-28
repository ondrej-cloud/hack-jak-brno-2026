# Vizuály do finále: jeden 3D svět a co je na každém slajdu

Stav 28. 11. odpoledne. Řeč je v `KOSTRA-PREZENTACE.md` a ve v2 (`<aside class="poznamky">`), neměnit ji. Co umí aplikace: `APLIKACE.md`.

## Princip
- **Jeden 3D svět FNUSA** podle fotek z oddělení, celou prezentaci. Pokoj na JIP, chodba s vozíkem, kuchyně s tabletovým pásem, jídelna s kamerou a kbelíkem na váze. Pořád stejný podnos, stejná sestra a pacient (porcelánové figurky bez obličeje). Mezi slajdy se jen přesouvá kamera, žádný střih do jiného stylu.
- **Texty a čísla leží nad světem** a objevují se na konkrétní slova v řeči (sloupec „kdy“). Velké číslo = hlavní věc slajdu, zbytek je obraz.
- **Dva předměty nesou příběh:** karta sestry s nakresleným talířem „½“ (dnes) a 3D kamera s váhou (Dojezeno). Na konci je karta prázdná.
- **3D kamera (LiDAR) je návrh stanice**, ne funkční ukázka. Na slajdech se štítkem MODEL · ilustrace principu. Vizuálně: nad talířem se rozprostře jemná síť bodů, která obkreslí objem jídla.
- **Pravidla:** předrenderované obrázky a krátké klipy, žádné živé 3D. Každý slajd má klidnou statickou podobu. Animace jedou pod řečí, nejvýš 2–3 s na krok. Čísla jen z `data/*.js` nebo z kostry. Oranžová = problém, zelená = náš výsledek. Žádní skuteční pacienti, obličeje ani čitelná jména.

## Jednotný vzhled (povinné pro všechny)
Aby to nevypadalo jako tři prezentace, staví všichni ze stejných dílků, které už jsou ve v2.

**Než začneš, dej svému Claudovi tohle:**
> Přečti `prezentace/v2/JAK-UPRAVIT.md`, `prezentace/v2/css/zaklad.css` a hotové slajdy 1–4 (`index.html`, `css/s1–s4.css`, `js/s1–s4.js`). Můj slajd musí vypadat, jako by ho dělal stejný člověk: jen tokeny a třídy ze `zaklad.css`, stejná mřížka, stejné animace. Nic vlastního nevymýšlej.

**Pravidla:**
- **Barvy jen z tokenů:** `--inkoust` (text), `--inkoust-2` (druhotný text), `--problem` (oranžová, problém), `--reseni` (zelená, náš výsledek), `--studie` (čísla ze studií), `--pozadi`, `--linka`. Žádná vlastní barva ani přechod.
- **Písmo a velikosti jen z tokenů:** `--pismo`, nadpis `--t-h1`, velké číslo `--t-cislo`, popis `--t-popis`, zdroj `--t-zdroj`, štítek `--t-stitek`. Žádné jiné písmo ani velikost.
- **Mřížka a okraje:** `--okraj-x` (128 px), `--okraj-h`, `--okraj-d`, sloupce `--sloupec` a `--zlab`. Nadpis a štítek vždy na stejném místě jako na slajdech 1–4.
- **Dílky:** `.stitek` (malý štítek nad nadpisem), `h1`, `.cislo` + `.jednotka` (velké číslo s jednotkou), `.zdroj` (zdroj dole), `.stitek-svet` (MODEL · ilustrace principu). Velké číslo vypadá všude stejně.
- **3D a obrázky jen od Dana** (`img/`, `video/`). Kdo potřebuje scénu, vezme hotovou nebo si řekne Danovi. Žádné fotky z internetu, žádné obrázky z generátorů, žádné vlastní 3D.
- **Pohyb jako na slajdech 1–4:** stejné křivky a délky z `js/engine.js` (třeba `ctx.vynor`, `K.prichod`), jeden krok nejvýš 2–3 s. Vzor si vezmi z `js/s1.js`.
- **Dan je art director.** Když si někdo není jistý, zeptá se Dana. Ve 20:00 Ondra udělá náhled všech slajdů vedle sebe a Dan řekne, co srovnat.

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
