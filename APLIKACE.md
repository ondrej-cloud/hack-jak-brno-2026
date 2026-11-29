# Aplikace Dosyta pro nemocnici: co umí

Stav 28. 11. dopoledne. Popisuje, co aplikace dělá a pro koho, ne v čem je napsaná. Prezentace a otázky jsou v `KOSTRA-PREZENTACE.md`.

## Jak vzniká číslo (kamera a váha)
1. **Výdej:** kuchyně vyfotí plný podnos na tabletovém pásu. Z jídelníčku víme, co na podnosu je, kolik gramů každé složky se naložilo a kolik má energie a bílkovin.
2. **Vracení:** sestra podnos po jídle zasune do vozíku, bez víka. Lísteček s identifikátorem na něm leží už od výdeje. Vozík se vrací do jídelny.
   - **V jídelně jde podnos po lince:** vozík s naskládanými podnosy → stanice (čtečka v desce a 3D kamera nad ní) → pracovní stůl → koš na zemi na podlahové váze.
   - Pracovník vytáhne podnos z vozíku a projede s ním stanicí: čtečka přečte čárový kód na lístečku a kamera nasnímá talíř. Pak podnos položí na stůl a zbytky seškrábne do koše.
   - **Lísteček stanice jen přečte**, jako pokladna čte zboží. Kvůli čtení se nic neodlepuje ani nepřepisuje.
   - **Co s lístečkem potom** (ověřit u FNUSA, jak ho sundávají dnes):
     - *Rozhodnuto:* lísteček je **samorozpouštěcí** (etiketa pro jídelny). Po přečtení zůstane na podnosu a v myčce se sám rozpustí, nikdo nic neodlepuje. Kuchyně jen vymění roli v tiskárně.
     - *Záloha:* když rozpustné etikety nepůjdou, pracovník lísteček strhne do koše na papír mimo váhu.
     - *Do budoucna:* trvalý kód na podnosu (natištěný QR nebo čip). Při výdeji se spojí s objednávkou a papír úplně odpadne.
   - Kód nese jen identifikátor objednávky. S pacientem ho spojí až server nemocnice, ven nejde.
   - Když kód nejde přečíst (zmačkaný, mokrý, odlepený), stanice pípne a pracovník ho naskenuje ruční čtečkou. Když lísteček chybí úplně, záznam jde do „nepřiřazeno“.
3. **Koš na váze:** zbytky se seškrábnou do koše na podlahové váze. Přírůstek na váze patří poslednímu naskenovanému podnosu. Stanice jede v pořadí: fotka, vysypání, ustálená váha, zelená kontrolka, další podnos. Přírůstek bez skenu jde do fronty „nepřiřazeno“, výměnu kbelíku váha pozná podle velkého poklesu. Polévka se vylije do stejného kbelíku.
4. **Spojení váhy a fotky:** z fotky odhadneme, jaký díl z každé složky zbyl, a z naložených gramů spočítáme čekané gramy zbytků. Váha řekne skutečný součet a čekané gramy se tím poměrem přepočítají.
   - Příklad: čekali jsme 60 g masa a 30 g brambor, celkem 90 g. Váha ukáže 108 g, takže maso má 72 g a brambory 36 g.
   - Dělí se podle hmotnosti, ne podle plochy na fotce, protože čtvrtina talíře masa váží jinak než čtvrtina brambor.
5. **Výsledek:** snědeno = naloženo − zbylo, po složkách. Energie a bílkoviny se dopočítají z receptury.
6. **Kontrola:** když se odhad z fotky a váha hodně rozcházejí, aplikace podnos označí k ruční kontrole. Obvykle to znamená ubrousek nebo obal v koši, nebo jídlo schované pod něčím.

Ubrousky, obaly a příbory do koše nepatří, stanice má na ně vlastní místo. Váha potřebuje krok pár gramů, velká skladová váha s krokem 20 g nestačí. Kde stanice není, stačí telefon: fotka před a po, bez váhy, s menší přesností.

## 3D kamera (LiDAR), návrh stanice
Zpřesní dvě věci, které fotka neumí: kolik se doopravdy naložilo (objem porce na tabletovém pásu, převedený na gramy podle denně vážených vzorových porcí) a jak se zbytky dělí na složky (objem každé složky místo plochy). Do neděle ji nestavíme, ukázka běží s fotkou a váhou.

## Když něco nesedí
Nic se tiše nehádá, neznámé je lepší než špatné.
- **Váha přibude bez skenu:** stanice hned pípne „naskenuj podnos“. Pracovník naskenuje víko podnosu, který právě vysypal, a je to.
- **Fotka a váha se hodně rozcházejí:** stanice ukáže „zkontroluj koš“ (většinou ubrousek nebo víčko). Po vyndání se váha opraví sama.
- **Co se na místě nevyřeší:** záznam dostane štítek nejisté. U pacienta se jídlo ukáže jako neznámé, ne jako nula, a samo nespustí upozornění. Do statistik kuchyně se započítá dál.
- **Sken bez váhy a váha bez skenu ze stejné chvíle:** stanice nabídne spárovat jedním klepnutím.

## Navíc z dat
- **Model se učí sám:** každý zvážený podnos je kontrola i trénovací příklad. Odhad složení na jídlech FNUSA se zpřesňuje bez ručního značkování.
- **Porce na míru:** kdo tři dny nechává půlku přílohy, tomu aplikace navrhne kuchyni poloviční přílohu a bílkovinu navíc. Méně zbytků, víc bílkovin (první krok protokolu EFFORT: úprava jídla a obohacení).
- **Náhlý propad:** pokles příjmu proti vlastnímu průměru pacienta je důvod, aby se sestra podívala, co se děje.
- **Sipping (rozšíření):** lahvičku na podnosu kamera pozná, zbytek se zváží zvlášť.

## Kdo co vidí
**Stanice nebo telefon (kuchyně, sanitář):** naskenovat kód, vyfotit, vysypat, objeví se zelená fajfka. Nic se nepíše. Když si AI není jistá (kaše, polévka), nabídne jedno klepnutí po čtvrtinách. Tlačítko „jídlo z domova“.

**Přehled oddělení (sestra, nutriční terapeut):** pacienti seřazení podle rizika. U každého:
- dnešní kruhy energie a bílkovin proti cíli s ryskou na 75 %,
- kolik dní po sobě je pod 75 %,
- šipka trendu,
- červený štítek u upozornění.

**Detail pacienta (terapeut, lékař):**
- graf energie a bílkovin po dnech za celý pobyt,
- každé jídlo: fotka před a po, gramy zbytků po složkách z váhy,
- vzorce, třeba „maso nechává 4 dny po sobě“,
- upozornění „podruhé pod polovinou porce“ (zadání) a „4. den pod 75 % cíle“ (pravidlo studie EFFORT),
- doporučení s důvodem, rozhoduje terapeut:

| Co data ukazují | Návrh |
|---|---|
| nechává maso, sní přílohu | málo bílkovin: obohatit jídlo, jiný zdroj bílkovin, prověřit kousání, zvážit mletou úpravu |
| nechává všechno | nechutenství nebo nevolnost: menší porce, sipping mezi jídly, zjistit příčinu |
| 5 dní pod 75 % cíle i se sippingem | zvážit výživu sondou (protokol EFFORT) |
| nechává pořád stejné jídlo | vyměnit jídlo |
| sipping nedopíjí | jiná příchuť nebo jiná doba podání |
| jí dobře | nic, případně ubrat podporu |

- akce na jedno klepnutí: objednat sipping, změnit dietu nebo úpravu v kuchyni, naplánovat návštěvu terapeuta,
- export: týdenní souhrn do zprávy, příjem pro screening NRS 2002 a kritérium GLIM, zápis do nemocničního systému přes FHIR NutritionIntake.

**Kuchyně (bez jmen):** co se vrací podle jídel, složek, diet a oddělení, nejhorší jídla týdne, jestli úprava receptury snížila zbytky.

## Pravidla
- Doporučení jsou podklad, ne rozhodnutí. U každého je vidět proč a rozhoduje terapeut nebo lékař.
- Do Clauda jde jen fotka jídla (ve stanici výřez talíře, zatím návrh) a seznam složek. Data pacienta ne, souhrny a doporučení počítají pravidla a šablony v aplikaci.
- Vymyšlení pacienti v ukázce mají viditelný štítek „ukázková data“. Skutečná je jen analýza fotek a vážení.

## Do neděle stačí
1. **Snímání:** fotka, váha, výsledek po složkách (skutečné, z dnešních podnosů).
2. **Přehled oddělení:** 6–8 ukázkových pacientů s kruhy a upozorněními.
3. **Detail pacienta:** graf týdne, „nechává maso“, upozornění a doporučení s důvodem.
