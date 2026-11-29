# Hack jak Brno 2026 – výzva 01 „Kolik toho pacient snědl“ (FNUSA)

Finále v neděli 29. 11.: **3 minuty prezentace + 4 minuty otázek**.
Zadavatel: MUDr. Robert Prosecký, II. interní klinika FNUSA (Slack: mentor - FNUSA).
Všechno s **X** doplníme po sobotním měření proti kuchyňské váze (28. 11. ve 12:00).
Claude smíme použít, pokud ven posíláme jen fotku jídla na talíři.

## Linka příběhu (příběh od 28. 11. odpoledne)
Produkt se jmenuje **Dosyta**. Dojezeno je náš předchozí projekt (školní jídelny, Hack Prague) a do licence hackathonu nepatří, proto jiný název.
1. **Představte si:** jste pacient na interně, maso necháte, sestra zakreslí půlku, bílkovin jste ale snědli 28 %.
2. **Nikdo si toho nevšimne:** obrázek se ručně přepisuje, s váhou sedí v 61 %.
3. **Proč na tom záleží:** 2× vyšší riziko úmrtí při čtvrtině porce, včasná podpora 10 % → 7 %.
4. **Řešení:** Dosyta to změří samo, bez psaní a přepisování, rovnou do systému lékaře.
5. **Přínos 1:** víme, kolik pacient potřebuje a kolik dostal.
6. **Přínos 2:** víme, co mu chutná, a navrhneme jídlo, které bude jíst. Kuchyně ví, co se vrací.
7. **Důkaz:** měření proti váze a ukázka.
8. **Technika a soukromí stručně:** 3D kamera, váha, paměť v InterSystems IRIS, ven jde jen anonymní výřez talíře.
9. **Škálovatelnost:** jedna stanice na jídelnu, FHIR do každé nemocnice, stejný princip ve školách.
10. **Konec:** až o polovinu delší pobyt podvyživených, „Snědl půlku? Teď to víme.“, pilot.

## Pravidla pro prezentaci
- Mluvený text má 309 slov, to je asi 2 min 23 s (při 130 slovech za minutu; při klidnějších 120 asi 2 min 34 s), a v ukázce je navíc asi 10 s ticha. Zbytek je rezerva, víc textu nepřidávat.
- Nadpisy slajdů jsou krátké věty, které obstojí i bez řečníka.
- Na každém slajdu jedna myšlenka a jedno velké číslo nebo fotka.
- Ukázka nejvýš 45 s, vždy mít záložní video.
- Jen čísla ze zadání, z dohledaných zdrojů na konci kostry (vždy se zdrojem) a z vlastního měření. Žádné vlastní přepočty na peníze, kila ani zachráněné životy.

## Slajdy a co říkáme
Platí od 28. 11. odpoledne. Staví se od nuly ve `prezentace/v3/` (návod `prezentace/v3/README.md`). Řeč patří do `<script type="application/json" class="poznamky-data">` na konci sekce slajdu. ▸ = stisk klikátka.

### 1 · 0:00–0:16 · Představte si (Dan)
**Obraz:** 3D pokoj na JIP z pohledu pacienta. Přijde oběd, maso zůstane.
**Na plátně:** **½** a vedle **28 % bílkovin**. Zdroj: oběd dieta 3, FNUSA 23. 11.: maso nese 28 z 39 g bílkovin (72 %).
**Řeč:** „Představte si, že ležíte na interně. Přinesou vám oběd, ▸ sníte brambory, maso necháte. ▸ Jenže bílkovin jste snědli jen 28 procent.“

### 2 · 0:16–0:38 · Nikdo si toho nevšimne (Dan)
**Obraz:** sestra podnos odnese a v kolečku na archu vybarví půlku talíře. Dny se střídají, karta pořád ukazuje ½, na talíři zůstává víc. Někdo obrázek čte a přepisuje do počítače.
**Na plátně:** **61 %** zápisů sedí s váhou, řetěz „obrázek → přepis → systém“. Zdroj: Favaretto et al., Nutrients 2026.
**Řeč:** „Sestra podnos odnese ▸ a v kolečku na archu vybarví půlku. Ten obrázek pak někdo čte ▸ a přepisuje do systému. ▸ S váhou sedí jen v šedesáti procentech a příjem spíš nadhodnocuje. Na kartě jíte půlku, ve skutečnosti den po dni míň.“

### 3 · 0:38–0:55 · Proč na tom záleží (Dan)
**Obraz:** dva sloupce. Vlevo talíř snědený celý a talíř snědený na ¼ (3D talíře ze slajdu 6), pruh rizika u ¼ je dvojnásobný. Vpravo 100 teček = 100 pacientů: 10 se vyplní, 3 z nich přejdou do zelené.
**Na plátně:** **2×** vyšší riziko úmrtí do 30 dnů při čtvrtině porce · **10 % → 7 %** úmrtnost, když nutriční podpora přijde včas. Zdroje: Hiesmayr 2009 (průřezová data), Schuetz 2019 (EFFORT).
**Řeč:** „A kdo sní jen čtvrtinu porce, má dvakrát vyšší riziko, že do měsíce zemře. Včasná nutriční podpora přitom snížila úmrtnost z deseti na sedm procent. Jenže včas to jde, jen když víme, kolik pacient opravdu snědl.“

### 4 · 0:55–1:15 · Dosyta to změří samo (Dan)
**Obraz:** cesta podnosu ve zkratce: přikrytý podnos s lístečkem → vozík → jídelna → 3D kamera → kbelík na váze → data letí na obrazovku lékaře. Dan může použít svou panoramu ze stávajícího slajdu 4.
**Na plátně:** **0 psaní**.
**Řeč:** „Dosyta to změří samo. Sestra podnos jen odnese jako dnes. V jídelně ho nasnímá 3D kamera, zbytky zváží váha a výsledek po složkách jde rovnou do systému lékaře. Bez psaní a bez přepisování.“

### 5 · 1:15–1:30 · Víme, co potřebujete (Honza)
**Obraz:** obrazovka aplikace: kruhy energie a bílkovin proti cíli s ryskou na 75 %, pět dní pod ryskou, upozornění terapeutovi.
**Na plátně:** cíl **1 900 kcal · 70 g bílkovin** (pacient 70 kg, příklad podle ESPEN: 27 kcal a 1 g bílkovin na kilo) · **< 75 % 5 dní → nutriční terapeut** (protokol EFFORT). Štítek UKÁZKOVÁ DATA.
**Řeč:** „Zaprvé víme, kolik energie a bílkovin pacient potřebuje a kolik opravdu dostal. Když pět dní po sobě nedosáhne tří čtvrtin, nutriční terapeut to ví hned.“

### 6 · 1:30–1:52 · Víme, co vám chutná (Honza)
**Obraz:** profil pacienta z aplikace podle talířů za týden: vepřové nechává, vejce a tvaroh sní. Návrh z jídelníčku FNUSA se stejnými bílkovinami. Vedle graf kuchyně, co se vrací.
**Na plátně:** **Nechává: vepřové ✗ · Sní: vejce, tvaroh ✓** · **⅓ jídla se vrací**. Zdroj: zadání výzvy (studie z Itálie a Libanonu), Favaretto 2026 (31 %). Štítek UKÁZKOVÁ DATA.
**Řeč:** „Zadruhé víme, co mu chutná. Každý talíř ukáže, co nechává a co sní, a aplikace z jídelníčku navrhne jídlo, které bude jíst a které mu bílkoviny dodá. Rozhoduje terapeut. A kuchyně vidí, co se vrací. V nemocnicích je to zhruba třetina jídla.“

### 7 · 1:52–2:12 · Funguje to (Honza)
**Obraz:** stolek shora: vytištěná fotka z vážení ve FNUSA, talíř pod kamerou (hledáček a obrysy složek) a talíř na váze.
**Na plátně:** **Přesnost odhadu** (do ±10 %): **od oka 28 %** (Padova, 362 podnosů, Favaretto 2026) · **jen fotka 33 %** (náš test 28. 11., 4 z 12 nádob, u malých zbytků aspoň ±10 g) · **3D kamera 90 %** (ODHAD týmu, ověří pilot), pod tím **bez 3D kamery o 10 % méně** (fotka + váha 80 %, měření týmu po složkách).
**Řeč:** „Jak přesný je odhad, kolik pacient snědl? ▸ Sestra od oka: jen 28 procent odhadů sedí. ▸ Samotná fotka v našem testu: 33 procent. ▸ S 3D kamerou čekáme 90 procent. Bez ní, jen s fotkou a váhou, jsme v našem měření na 80.“

### 8 · 2:12–2:34 · Jak to děláme (Ondra)
**Obraz:** jen stručně, čtyři ikony nad jídelnou: 3D kamera · váha · InterSystems IRIS · kód z lístečku. Pak kruh talíře přeletí čárkovanou hranici VEN, lísteček s identifikátorem zůstane v nemocnici. Podrobnosti jsou až v záložních slajdech.
**Na plátně:** **Ven jde jen talíř. Pacienta zná jen nemocnice.**
**Řeč:** „Technicky: 3D kamera změří objem, váha gramy a každý zvážený podnos se zapíše do InterSystems IRIS. Další krok je, aby se z té paměti odhad zpřesňoval. Ven jde jen fotka talíře, bez jména. S pacientem ji spojí až nemocnice uvnitř, podle kódu z lístečku.“

### 9 · 2:34–2:46 · Škálovatelnost (Ondra)
**Obraz:** z jedné jídelny FNUSA se kamera vzdálí na mapu: další nemocnice a domovy pro seniory. V každé se rozsvítí stejná stanice.
**Na plátně:** **1 stanice = celá nemocnice** (jedna centrální jídelna pro celou FNUSA) · **~600 porcí pro pacienty denně jen ve FNUSA** (fnusa.cz, 2025) · tři ikony: nemocnice (výstup ve FHIR, nasazení v další nemocnici bez psaní propojení na míru), domovy pro seniory, školní jídelny (náš projekt Dojezeno, pilot od prosince).
**Řeč:** „A škáluje se to snadno. ▸ Jedna stanice obslouží celou nemocnici, ▸ stejně tak další nemocnice a domovy pro seniory, ▸ a výstup ve standardu FHIR přečte každá nemocnice.“

### 8b · 2:34–2:47 · Paměť podnosů (Ondra, hned za „Jak to děláme“)
**Obraz:** vlevo tmavý panel IRIS Vector Search: 30 skutečných 3D talířů, nový podnos se čarami napojí na 5 nejpodobnějších (podobnost 0,999–0,995). Vpravo tři výhody s ikonami.
**Na plátně:** **Čím víc podnosů, tím víc umíme.** · Celá nemocnice a skutečné porce · Další nemocnice od prvního dne · Fotka nemusí ven. Dole: platí, až bude zvážených podnosů dost; paměť plní váha z pilotu, ne odhad.
**Řeč:** „Každý zvážený podnos zůstává v IRIS. K novému talíři najde nejpodobnější, a čím víc jich je, tím víc umíme. ▸ Kuchyně vidí, co se vrací napříč nemocnicí. A z tisíců zvážených zbytků se IRIS naučí skutečnou porci každého jídla, takže už nepotřebujeme tabulku z jídelníčku. Ta nesedí, sami jsme v kuchyni FNUSA zvážili 338 gramů místo 500. Konkrétní porci jednoho podnosu doladí 3D kamera na výdeji. ▸ Další nemocnice nezačínají od nuly, ▸ a až bude podnosů dost, zvládne odhad samotné vyhledávání v IRIS, fotka nemusí ven. Začínáme ale vážením, ne odhadem.“

### 10 · 2:46–3:00 · Snědl půlku? Teď to víme. (Ondra)
**Obraz:** prázdný talíř, kruh kolem něj se zavře a vznikne nápis Dosyta, vedle prázdná karta.
**Na plátně:** **až 1,5× delší pobyt** podvyživených (Favaretto 2026, přehled literatury) · nadpis **Snědl půlku? Teď to víme.** · pilot: 1 oddělení · 4 týdny · každý den proti váze · jména.
**Řeč:** „Podvyživení pacienti leží v nemocnici až o polovinu déle. Snědl půlku? Teď to víme. Chceme to vyzkoušet na jednom oddělení druhé interní kliniky, čtyři týdny proti váze. Děkujeme.“

## Záložní slajdy za koncem (jen na otázky, Ondra)
Nepromítají se v pitchi. Klávesou End nebo čísly se na ně dá skočit při otázkách.
- **Z1 · Stanice v jídelně:** podnos se odkryje pod 3D kamerou (LiDAR), kamera přečte kód z lístečku, zbytky do kbelíku na váze. Přírůstek váhy patří poslednímu skenu, pojistky „naskenuj podnos“ a „zkontroluj koš“ (otázky 28 a 30).
- **Z2 · Váha + fotka:** váha řekne kolik, 3D snímek čeho. Příklad 108 g → maso 72 g, brambory 36 g. Dělí se podle objemu, ne plochy (otázka 26).
- **Z3 · Kolik se naložilo:** denně vážené vzorové porce a 3D snímek z tabletového pásu, přesnější varianta: vážit podnos při výdeji i vracení (otázka 34).
- **Z4 · InterSystems IRIS a FHIR:** za každý podnos záznam o jídle ve FHIR pro lékaře, paměť zvážených podnosů ve vektorovém vyhledávání, co se ukládá kam.
- **Z5 · Soukromí:** fotka celého podnosu a identifikátor zůstávají v nemocnici, ven jde jen výřez talíře, spojení s pacientem dělá server nemocnice.
- **Z6 · Test přesnosti:** 12 nádob, jen fotka 61 g chyba na nádobu (26 %), do ±10 % jen 1 z 12 (do ±10 g 4 z 12, z toho 3 skoro prázdné); s váhou přesné celkové gramy. Proč: fotka se drží porce z jídelníčku (338 g naloženo, odhad 480 g).
- **Z7 · Zdroje čísel:** seznam z konce kostry.

## Otázky (4 minuty) – připravené odpovědi
Odpovídat krátce, nejvýš 30 sekund. Rozdělit si předem, kdo bere techniku a kdo provoz.

1. **Jak je to přesné?** Sobotní čísla, po složkách. Pro srovnání: v Padově měla AI chybu asi 40 g na podnos (zadání).
2. **Proč ne prostě váha?** Váha řekne gramy celého podnosu, ne kolik masa a kolik brambor. Maso přitom nese 72 % bílkovin oběda. A vážit každý podnos zdržuje.
3. **Posíláte fotky do cloudu?** Jen výřez talíře se jídlem, bez štítku, kódu a lidí. Spojení s pacientem zůstává v nemocnici. Kdyby nemocnice chtěla všechno u sebe, dá se model vyměnit za lokální.
4. **Kolik to stojí?** Cena za jednu fotku podle skutečné spotřeby z testu (změřit v sobotu a říct číslo). Telefony už nemocnice má.
5. **Kdo fotí a kolik času to zabere?** Kuchyně při výdeji, ten, kdo podnos odnáší, při sběru. Čas na podnos změřit v sobotu.
6. **Polévka, omáčka, mletá strava?** Polévka podle hladiny v misce. Když si AI není jistá, zeptá se jedním klepnutím po čtvrtinách. *(Říct jen to, co opravdu postavíme.)*
7. **Co když jídlo sní návštěva, nebo pacient jí vlastní?** Měříme, co se vrátí. Stejné omezení má i zápis sestry. Tlačítko „jídlo z domova“.
8. **Je to zdravotnický prostředek?** Upozornění je jen podpora, rozhodnutí dělá nutriční terapeut nebo lékař. Před rutinním provozem to musí posoudit nemocnice podle MDR. Netvrdit, do jaké třídy to spadá.
9. **Napojení na nemocniční systém?** Výstup přes FHIR (NutritionIntake, ověřit s technickým partnerem). Kód podnosu spojí s pacientem objednávka stravy.
10. **Čím se lišíte od Nuvilabu, Skealu, Trayvisoru nebo Nutrai?** Podobné systémy ve Francii, Švýcarsku a USA existují, a to potvrzuje, že nemocnice tohle potřebují a platí za to. My (1) zbytky opravdu vážíme, ostatní gramy odhadují z fotky nebo objemu, (2) stanici dáváme tam, kde FNUSA dnes stejně vysypává, s lístečkem, který už existuje, takže sestry nedělají nic navíc, (3) stavíme na českých jídlech, standardu FHIR a InterSystems IRIS, který FNUSA má, (4) navrhujeme jídlo podle toho, co pacientovi chutná. Netvrdit, že jsme první, ani že jsme přesnější nebo levnější: jejich ceny ani nezávislé ověření přesnosti neznáme.
11. **Sipping a sonda?** Rozšíření: sken kódu lahvičky a zbytek po čtvrtinách, sonda podle pumpy. *(Jen pokud stihneme.)*
12. **Opravdu kvůli tomu pacienti umírají?** Studie nutritionDay ukazuje souvislost, ne příčinu. Ale randomizovaná studie EFFORT ukázala, že včasná nutriční podpora úmrtnost snižuje. My dodáváme první krok: včas vědět, kdo nejí.
13. **Je to Dojezeno?** Dosyta stojí na zkušenosti z našeho projektu Dojezeno (měření zbytků ve školních jídelnách, 1. místo Hack Prague 2026). Nemocniční řešení (stanice v jídelně, napojení na pacienta, nutriční výstupy) vzniklo tady na hackathonu.
14. **Odkud znáte cíl pacienta?** Nastaví ho nutriční terapeut. Dokud ho nemá, bereme výchozí odhad podle ESPEN: 27 kcal na kilo u pacientů nad 65 let a aspoň 1 g bílkovin na kilo. Váhu si vezme server nemocnice, ven nejde.
15. **Jak „přesná“ jsou ta čísla?** Kuchyně zná hodnoty porce z receptury, my měříme, kolik z každé složky zmizelo. Chyba má tři zdroje: odhad podílu (ten jsme změřili proti váze), receptura je výpočet, ne rozbor, a porce se liší od normy (proto fotka při výdeji). Pořád jde o odhad, ale po složkách a se známou chybou, ne po čtvrtinách z paměti.
16. **Co přesně dostane lékař?** Průměrný příjem za týden v procentech cíle. To je přesně otázka screeningu NRS 2002 (příjem za poslední týden v pásmech 50–75, 25–50 a 0–25 % potřeby) a jedno z kritérií diagnózy podvýživy podle GLIM (nejvýš 50 % potřeby déle než týden). Rozhoduje dál lékař, my dodáváme změřené číslo místo odhadu.
17. **Co když pacient dostává sipping nebo sondu?** Sečteme všechny tři cesty proti dennímu cíli, jak to chce zadání: talíř z fotek, sipping z kódu lahvičky, sondu z pumpy. *(Jen pokud to stihneme ukázat, jinak říct jako další krok.)*
18. **Co si necháváte za data?** Za každý podnos: čas, kód, dieta, procento snědeného u každé složky, energie, bílkoviny, sacharidy, tuky. Fotky jídla jen na kontrolu přesnosti, jak dlouho, rozhodne nemocnice.
19. **Sestry to přece zapisují, co je nového?** Zapisují celý podnos po polovinách nebo čtvrtinách. V Padově to sedělo s váhou v 61 %, typická chyba byla kolem 160 g na podnos a „snědl všechno“ často neplatilo. Hlavně ale nikdo ten zápis nepřevede na energii a bílkoviny proti cíli, a to po nás chce zadání. A „½“ neřekne, že pacient nechal maso.
20. **Proč by přesnější čísla něco změnila?** Rozhoduje se podle hranic: pod 75 % cíle se výživa posiluje. Nejhorší chyba je, když pacient vypadá v pořádku, a zápis přitom příjem nadhodnocuje. Upřímně: EFFORT dokazuje, že pomáhá nutriční podpora, ne že pomáhá lepší měření. Že díky nám přijde podpora dřív, musí ukázat pilot. Proto ho navrhujeme.
21. **Šetří to sestře čas?** Vyfotit podnos trvá podobně jako napsat „½“. Ušetří se zápis, přepočet a přepisování do dokumentace. Kolik přesně, změříme v sobotu (čas na podnos), do té doby neslibovat.
22. **Zadání chtělo aplikaci do telefonu, proč stanice?** Princip je stejný: fotka před jídlem a po něm, odhad po složkách. Stanice stojí tam, kde se podnosy vracejí, takže sestra nedělá nic navíc. Kde stanice není, stačí telefon, ten jste viděli v ukázce.
23. **Jak spojíte podnos s pacientem?** Na lístečku, který sestra lepí na přikrytý podnos, je identifikátor pacienta už dnes (ověřil Ondra na oddělení 28. 11.). Kamera v jídelně ho přečte, když se odkryje víko. Kód se čte ve stanici, k pacientovi ho přiřadí server nemocnice, ven jde jen výřez talíře.
24. **Proč ne druhá kamera z boku kvůli hloubce talíře?** Hloubku řeší váha pod košem: zváží, kolik se vrátilo. Kamera jen rozdělí zbytek na složky. V Padově měli čtyři kamery a chybu asi 40 g na podnos, víc kamer tedy samo nestačí. Kdyby bylo potřeba víc, vezmeme jednu hloubkovou kameru místo dvou obyčejných.
25. **Kde přesně stanice stojí?** V jídelně, kam se vozíky s přikrytými podnosy vracejí a kde se dnes zbytky vysypávají do kbelíku. Sestry nedělají nic navíc, jen lísteček s kódem místo lístečku s dietou. *(Ověřil Ondra na oddělení 28. 11.)*
28. **Jak víte, které vážené zbytky patří kterému podnosu?** Stanice jede v pořadí: odkrytí a fotka, vysypání, ustálená váha, zelená kontrolka, další podnos. Přírůstek na váze patří poslednímu naskenovanému podnosu. Když přibude váha bez skenu, jde do fronty „nepřiřazeno“. Když se odhad z fotky a váha hodně rozcházejí, podnos se označí ke kontrole. Výměnu kbelíku váha pozná podle velkého poklesu a vynuluje se.
30. **Co když se podnos označí ke kontrole, nebo váha přibude bez skenu?** Nic se tiše nehádá. Stanice hned pípne a ukáže, co je špatně: „naskenuj podnos“, nebo „zkontroluj koš“ (většinou ubrousek nebo víčko). Pracovník to opraví na místě. Co se nevyřeší, dostane štítek nejisté: u pacienta se jídlo ukáže jako neznámé, ne jako nula, a samo nespustí upozornění. Do statistik kuchyně se započítá dál. Sken bez váhy a váha bez skenu ze stejné chvíle stanice nabídne spárovat jedním klepnutím.
31. **Co je na tom nového?** (1) Váha a fotka dohromady: váha dá přesné gramy zbytků, fotka jejich složení. Ostatní systémy (Skeal, Trayvisor, Nuvilab, Nutrai) gramy odhadují z fotky nebo 3D objemu, fyzickou váhu zbytků jsme u nich nenašli. (2) Stanice stojí tam, kde se dnes stejně vysypává, takže sestry nedělají nic nového. (3) Nehádáme, co je na talíři, víme to z jídelníčku. (4) Každý zvážený podnos je zároveň kontrola i trénovací příklad, takže se model na jídlech FNUSA zpřesňuje sám, bez ručního značkování. (5) Výstup nekončí číslem, ale návrhem, co změnit.
32. **Co dalšího z dat?** Porce na míru: kdo tři dny nechává půlku přílohy, tomu aplikace navrhne kuchyni poloviční přílohu a k ní bílkovinu navíc. Méně zbytků a víc bílkovin, první krok podle protokolu EFFORT. Dál náhlý propad příjmu proti vlastnímu průměru pacienta jako důvod podívat se, co se děje. A sipping: lahvičku na podnosu kamera pozná a zbytek se zváží zvlášť (rozšíření, ne do neděle).
33. **Je ta 3D kamera (LiDAR) hotová?** Ne. Do neděle máme fotku a váhu, 3D kamera je navržená do stanice. Řeší dvě věci, které fotka neumí: kolik se doopravdy naložilo (objem porce na pásu; gramy podle denně vážených vzorových porcí) a jak se zbytky dělí na složky (objem každé složky, ne jen plocha). Zkušenost ze zadání: v Bernu s hloubkovou kamerou chyba živin kolem 15 %. Přesnost u nás ukáže až pilot, neslibovat čísla.
34. **Kolik se naložilo, když se při výdeji neváží?** Dnes to bereme z jídelníčku, a ten se v našem testu lišil od skutečné porce až o třetinu. Řešení bez práce navíc: kuchyně denně zváží pár vzorových porcí od každého jídla a 3D snímek z pásu odchylku konkrétní porce doladí. Přesnější varianta pro pilot: zvážit celý podnos při výdeji i při vracení, rozdíl je přesně to, co pacient snědl.
35. **Jak rychle to nasadíte v další nemocnici?** Stanice je kamera, váha a malý počítač u jídelny. Výstup jde ve FHIR, takže napojení na nemocniční systém se nepíše pokaždé znovu. Model se na nová jídla učí z vážení sám. Nejvíc času zabere domluva s kuchyní a s IT nemocnice, ne technika.
29. **A polévka?** Vylít do stejného kbelíku, pak ji zváží váha. Kdyby šla do výlevky, máme ji jen z fotky podle hladiny v misce.
26. **Jak přesně spojíte váhu s fotkou?** Z jídelníčku a fotky při výdeji víme, kolik gramů každé složky se naložilo. Z fotky po jídle odhadneme, jaký díl z každé složky zbyl, a z toho čekané gramy zbytků. Váha pak řekne, kolik zbytků opravdu je, a čekané gramy všech složek tím poměrem přepočítáme. Příklad: čekali jsme 60 g masa a 30 g brambor, tedy 90 g, váha ukáže 108 g, takže maso 72 g a brambory 36 g. Dělí se podle hmotnosti, ne podle plochy na fotce, protože čtvrtina talíře masa váží jinak než čtvrtina brambor. Snědeno = naloženo − zbylo, a z receptury energie a bílkoviny.
27. **Co ubrousky, obaly a příbory?** Do koše nepatří, stanice má na ně vedle vlastní místo. Váha se před každým podnosem vynuluje, takže se počítá jen rozdíl za jeden podnos. Polévka se vylije do stejného koše a zváží se taky. Váha musí mít krok pár gramů, velká skladová váha s krokem 20 g by nestačila.

## Co musí být hotové
- **Dnes do půlnoci:** zapsat výzvu 01 a podepsat licenční smlouvu na data (bez ní data nedostanete).
- **Sobota do 12:00:** odhad po složkách na jejich fotkách, oříznutí štítku, vlastní odhad od oka na stejných podnosech, změřený čas na podnos a cena za fotku.
- **Sobota:** zeptat se sestry z FNUSA na jednu větu, jak se jim teď příjem zapisuje (na slajd 2).
- **Sobota odpoledne:** ukázka, záložní video, čísla do slajdů 5 a 6.
- **Do ukázky (podle priority):** 1) výsledek po složkách, 2) denní pruh proti cíli s počítadlem „den 4 pod 75 %“, 3) přehled oddělení seřazený podle rizika, 4) zápis výsledku jako FHIR NutritionIntake (R5) do FHIR serveru InterSystems. FNUSA jejich platformu používá a za její použití je bonusová cena napříč výzvami. Zeptat se jejich mentora na Slacku, jestli stačí FHIR server z jejich připraveného repozitáře.
- **Zeptat se kuchyně při měření ve 12:00:** kde se zbytky z podnosů vysypávají (na oddělení, nebo v kuchyni u myčky), jak se tisknou štítky na podnosy a jestli na ně jde přidat kód, kolik podnosů projde za hodinu.
- **Zeptat se Proseckého:** jaký screening FNUSA používá (NRS 2002?), kdo nastavuje cíl energie a bílkovin, a jestli se u nich podvýživa kóduje jako vedlejší diagnóza (E43/E44). Kdyby ano, je to argument i pro vedení nemocnice. Bez ověření to neříkat.
- **Neděle ráno:** třikrát celou prezentaci na stopky a jedno kolo otázek nanečisto.

## Zdroje čísel (všechna ze zadání FNUSA)
- Víc než 50 % nedojí porci; při čtvrtině porce 2× (při ničem 3×) vyšší riziko úmrtí do 30 dnů: Hiesmayr et al., Clin Nutr 2009 (nutritionDay, 16 290 pacientů). Průřezová data, příčina se z nich vyčíst nedá.
- 61 % zápisů sester souhlasí s váhou, zápis příjem spíš nadhodnocuje: Favaretto et al., Nutrients 2026 (Padova, 362 jídel).
- Oběd dieta 3, 23. 11.: 695 kcal, 39 g bílkovin, maso 28 g (72 %): jídelníček kuchyně FNUSA.
- Včasná nutriční podpora: úmrtnost do 30 dnů z 10 na 7 %: Schuetz et al., Lancet 2019 (EFFORT, randomizovaná studie; zadavatel ji uvádí na závěrečném slajdu výzvy).
- Kuchyně dnes neví, která jídla a složky se vracejí: zadavatel ve výzvě (slajd 9).
- Padova chyba asi 40 g na podnos; Bern chyba odhadu živin kolem 15 %: Favaretto 2026; Lu 2019, Papathanail 2021.

## Zdroje k datům (dohledané navíc, ne ze zadání)
- **Konkurence** (dohledáno 28. 11., údaje z webů firem, nezávisle neověřené):
  - Nutrai FoodScanner (Švýcarsko, nutrai.ch): 3D kamera nad výdejem a vracením, čárový kód podnosu a ID pacienta, data do nemocničního systému, výrobce uvádí ±10 % proti ručnímu vážení,
  - Skeal (Monako, skeal.co): fotka před a po v telefonu, pilot na geriatrii CHPG,
  - Trayvisor / TrayHealth a Foodintech (Francie, z CHU Dijon): fotka před a po, telefon na vozíku,
  - Nuvilab Nutri-Guard (nuvilab.com): fotky před a po, kalorie a bílkoviny, firma uvádí 35+ nemocnic v USA,
  - Winnow, Leanpath, Orbisk: chytré koše s kamerou a váhou, měří odpad kuchyně, ne příjem pacienta.
- Podvyživení pacienti leží v nemocnici až 1,5× déle a stojí o 24 % víc: přehled literatury v úvodu Favaretto et al., Nutrients 2026 (jejich zdroj č. 5). Říkat „až o polovinu déle“, ne jako náš výsledek.
- Vrací se zhruba třetina nemocničního jídla: zadání výzvy (slajd 9, studie z Itálie a Libanonu); Padova 30,7 % (Favaretto 2026).
- Kuchyně FNUSA: podnosy pacientů se kompletují na tabletovém pásu, kuchaři a nutriční terapeutky, kolem 80 diet (rozhovor s vedoucí stravovacího provozu, fnusa.cz, 30. 7. 2025). Vozíky na podnosy euronorm 530 × 370 mm pro 20 a 30 podnosů (zakázka FNUSA 2026).
- Identifikační náramek má každý hospitalizovaný pacient FNUSA (nemocniční řád). Kód na náramku uvádí zadání výzvy (snímek 5). Nový NIS FNUSA počítá s identifikací pacientů čárovým kódem a se stravovacím modulem (smlouva na NIS, 2026).
- Štítek na podnosu (fotka ze zadání, 23. 11.): jídlo, datum, oddělení, číslo diety. Kód na něm zatím není.
- Pravidlo 75 % za 5 dní: protokol EFFORT. Příjem přehodnotit každých 24–48 h. Když pacient ústy do 5 dní nedosáhne aspoň 75 % cíle energie a bílkovin, přejít na sondu, případně parenterální výživu. Před tím úprava jídla podle chuti, obohacení, svačiny, sipping. Bílkoviny 1,2–1,5 g/kg. Schuetz et al., Lancet 2019; protokol Int J Clin Trials 2018.
- Cíl bez kalorimetrie: 27 kcal/kg u polymorbidních pacientů nad 65 let, bílkoviny aspoň 1,0 g/kg za den. Gomes et al., ESPEN guideline, Clin Nutr 2018.
- NRS 2002: příjem za poslední týden 50–75 % potřeby = 1 bod, 25–50 % = 2 body (v původní tabulce 25–60 %), 0–25 % = 3 body. Při skóre pod 3 se screening opakuje každý týden. Kondrup et al., Clin Nutr 2003.
- GLIM: příjem nejvýš 50 % potřeby déle než týden, nebo jakékoli snížení déle než 2 týdny. Je to jedno z etiologických kritérií, k diagnóze je potřeba ještě fenotypové (úbytek váhy, BMI, svaly). Cederholm et al., Clin Nutr 2019, potvrzeno v aktualizaci 2025.
- FHIR NutritionIntake: zdroj v R5 (zatím trial use), umí snědené položky v procentech i součty živin. InterSystems FHIR Server podporuje R5.
- Padova podrobně (Favaretto et al., Nutrients 2026, 362 podnosů): zápis sester na škále 0 / ½ / celé sedí s váhou v 60,8 %, chyba RMSE asi 160 g na podnos, jen 28 % odhadů do ±10 %, „snědl všechno“ často nadhodnocuje. Jejich AI se 4 pevnými kamerami: chyba asi 40 g, ale jen na 23 podnosech a systematicky podhodnocuje. Autoři sami píšou, že převahu AI nad zápisem sester zatím prokázat nelze. Hůř to šlo u kaší, pyré a polévek.
- Skotsko (Bartkowiak et al., 2015, 27 pacientů, malá studie): třetina jídel v záznamech chyběla, večeře skoro vždy. Záznamy podhodnotily energii o 200–400 kcal za den. Všechny porce správně jen v 17–20 % záznamů.
- ESPEN (doporučení 55, nemocniční výživa): u pacientů v riziku podvýživy hodnotit příjem každý den.
