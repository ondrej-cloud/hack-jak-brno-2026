# Vizuály do finále: jeden 3D svět a co je na každém slajdu

> **POZOR, ZMĚNA STYLU (28. 11. odpoledne): Dosyta má vlastní vzhled z jídla, ne tmavý vzhled Světla na míru.**
> Světlé porcelánové pozadí, rajčatová červená = zbytky, bylinková zelená = snězeno a Dosyta, modrošedá podnosů FNUSA, čísla jako displej kuchyňské váhy (`.lcd`). Žádná tma, žádná zářící světla, žádné animace Světla.
> **3D svět, modely a ilustrace dělejte podle FOTEK Z FNUSA v `podklady/fotky-fnusa/`** (pokoje na JIP, podnos, talíře, vozík, kuchyně, vážení), ne podle představy.
> **Celý příběh se odehrává v prostředí, které jsme nafotili ve FNUSA:** pokoj na JIP → podnos na stolku u lůžka → vozík na chodbě → centrální jídelna se stanicí (váha, kbelík, 3D kamera), jedna pro celou FNUSA → kuchyně. Pozadí slajdů jsou rendery tohohle prostředí, ne abstraktní plochy. Společné 3D modely a záběry staví Ondra do `podklady/3d/svet/` (průběžně). Kdo potřebuje záběr, vezme ho odtud. Honzovy rendery talíře a váhy (`podklady/3d/ZADANI-RENDER.md`) jsou detaily ve stejném stylu.
> **Dane, tvoje zadání je `podklady/3d/ZADANI-DAN-PRIBEH.md`** (3D příběh v denním porcelánovém stylu, náhledy do 19:15, klipy do 20:30).
> **Slajdy 1–4 od 18:00 předělává Ondra** (styl Dosyty nad 3D světem, jméno Dosyta, kroky na stisk). Dane, na soubory slajdů 1–4 už prosím nesahej, ať nevzniknou konflikty. Tvoje 3D záběry zůstávají v repu.
> **Velký text, jen to podstatné.** Na slajdu jen to, co je v `KOSTRA-PREZENTACE.md` u „Na plátně“, obří čísla a nadpisy čitelné z konce sálu. Žádné dlouhé popisky, seznamy s podtitulky ani drobné ilustrace okolo.
> **Prezentace stojí na 3D světě FNUSA** (videa a záběry `prezentace/v3/media/svet-*`, staví Ondra), text jen přes video. Kde se 3D nehodí, nemusí být. **Začátek a konec ale musí být ve 3D, úderně:**
> - slajd 1 (Dan): `media/svet-uvod.mp4`, pohled pacienta z lůžka na JIP na napůl snědený oběd, přes něj obří „½“ a „28 % bílkovin“,
> - slajd 10 (Ondra): `media/svet-konec.mp4`, stejný pohled, talíř snědený, kamera vyjede ven z nemocnice.
> - Vložení: `<video class="svet-video" muted playsinline preload="auto" src="media/svet-uvod.mp4">` absolutně 1920 × 1080 pod textem, při vstupu přehrát od začátku, při skoku nebo zpět skočit na konec. Poslední snímek je i jako `.jpg`.
> **Každý další prvek až na stisk, nic podle času.** Žádné časované odhalování (`setTimeout`, zpožděné animace). Každá hodnota, štítek nebo věta přijde na vlastní stisk mezerníku jako krok 3.1, 3.2, 3.3… (`data-kroky` = počet stisků, prvky `data-krok="n"`). Animace smí běžet jen jako reakce na stisk a pak obraz stojí. V poznámkách řečníka je řeč rozdělená podle kroků („[mezerník] …“). Tempo si řídí řečník.
> Barvy jen z `prezentace/v3/css/00-tema.css` (nové názvy `--porcelan`, `--rajce`, `--bylinka`, `--tuzka`, `--podnos`, `--maslo`), pravidla v `prezentace/v3/README.md` oddíl Vzhled. Kdo už má slajd ve tmavém stylu, předělá ho.


Stav 28. 11. odpoledne. Řeč je v `KOSTRA-PREZENTACE.md` a ve v2 (`<aside class="poznamky">`), neměnit ji. Co umí aplikace: `APLIKACE.md`.

## Princip
- **Jeden 3D svět FNUSA** podle fotek z oddělení, celou prezentaci. Pokoj na JIP, chodba s vozíkem, kuchyně s tabletovým pásem, jídelna s kamerou a kbelíkem na váze. Pořád stejný podnos, stejná sestra a pacient (porcelánové figurky bez obličeje). Mezi slajdy se jen přesouvá kamera, žádný střih do jiného stylu.
- **Texty a čísla leží nad světem** a objevují se na konkrétní slova v řeči (sloupec „kdy“). Velké číslo = hlavní věc slajdu, zbytek je obraz.
- **Dva předměty nesou příběh:** karta sestry s nakresleným talířem „½“ (dnes) a 3D kamera s váhou (Dosyta). Na konci je karta prázdná.
- **3D kamera (LiDAR) je návrh stanice**, ne funkční ukázka. Na slajdech se štítkem MODEL · ilustrace principu. Vizuálně: nad talířem se rozprostře jemná síť bodů, která obkreslí objem jídla.
- **Pravidla:** předrenderované obrázky a krátké klipy, žádné živé 3D. Každý slajd má klidnou statickou podobu. Animace jedou pod řečí, nejvýš 2–3 s na krok. Čísla jen z `data/*.js` nebo z kostry. Oranžová = problém, zelená = náš výsledek. Žádní skuteční pacienti, obličeje ani čitelná jména.

## Styl: vlastní, z jídla a zbytků (oprava 28. 11. odpoledne)
Od Světla na míru bereme jen **úroveň zpracování**, ne tmu, světla ani jeho animace. Dosyta má vlastní jazyk:
- **Kvalita jako Světlo na míru, ale barvy a pohyb vlastní, z jídla.** Barvy, písmo ani animace Světla nepřebírat.
- **Barvy jen z `prezentace/v3/css/00-tema.css`** (nové názvy):
  - `--porcelan` pozadí jako talíř, `--bila` karty a talíře, `--inkoust` text, `--inkoust-2` popisky,
  - `--rajce` zbytky, nesnězené, problém,
  - `--bylinka` snězeno, změřeno, Dosyta,
  - `--tuzka` dnešní stav (tužka sestry, odhad od oka),
  - `--podnos` modrošedá podnosů FNUSA (struktura, data, nemocnice),
  - `--maslo` jedno zvýraznění na slajdu.
  - Žádné zářící stíny, jen jemný stín `--stin-j`.
- **Písmo:** nadpisy a velká čísla kulatě (`--pismo-nadpis`, na Macu SF Pro Rounded), text systémově. Dílky `.sz-nad`, `.sz-nadpis`, `.sz-pod`, `.sz-cislo`, `.sz-popis`, `.sz-zdroj` z `00-sazba.css`.
- **Změřená čísla jako displej kuchyňské váhy:** třída `.lcd` (tmavý displej, číslo se „dováží“ a naskočí STABILNÍ), viz komentář v `00-tema.css`.
- **Motivy:** porcelánové talíře shora, modrošedý podnos FNUSA, kousky jídla (maso, brambory, hrášek, mrkev), drobky, kbelík na váze, karta sestry s tužkou nakreslenou „½“, lístečky napíchnuté na bodci jako v kuchyni.
- **Pohyb:**
  - slajdy přijíždějí zprava jako podnos po pásu (už nastavené),
  - jídlo mizí po soustech, drobky padají do kbelíku, displej váhy dováží,
  - lísteček se vytiskne a napíchne.
  - Krok nejvýš 2–3 s, na nic se nečeká.
- Danovy 3D scény ve světlém porcelánovém stylu (jako jeho dřívější porcelánový podnos), ne v noci.

## Stavíme od nuly ve `prezentace/v3/` (povinné pro všechny)
- **Starou v1 (`prezentace/index.html`) ani v2 (`prezentace/v2/`) neotevírejte a nic z nich nepřebírejte**, ani texty, ani kód, ani obrázky. Nová prezentace vzniká od nuly ve `prezentace/v3/`.
- **Jednotný styl je hotový ve v3** (vzhled jídla, ne Světla) a je stejný pro všechny:
  - barvy: `prezentace/v3/css/00-tema.css`,
  - písmo, velikosti a dílky: `prezentace/v3/css/00-sazba.css` (`.sz-nad`, `.sz-nadpis`, `.sz-pod`, `.sz-cislo`, `.sz-popis`, `.sz-zdroj`),
  - písmo Inter: `prezentace/v3/pisma/`,
  - ovládání a skládání slajdů: `prezentace/v3/spolecne/`, `prezentace/v3/build.py`.
- **Jak stavět:** `prezentace/v3/README.md`. Každý slajd má vlastní tři soubory, takže se nikdo nikomu neplete.
- **Svému Claudovi dej:** `prezentace/v3/README.md`, `VIZUALY.md`, svoje slajdy z `KOSTRA-PREZENTACE.md`. Výslovně mu napiš, ať nečte v1 ani v2 a nepřebírá vzhled Světla na míru.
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
| 4 | Dosyta to změří samo | Dan | cesta podnosu ve zkratce (Danova panorama ze stávajícího slajdu 4), data letí lékaři | **0 psaní** |
| 5 | Víme, co potřebujete | Honza | obrazovka aplikace, kruhy proti cíli, 5 dní pod 75 %, upozornění | **1 900 kcal · 70 g** (příklad) |
| 6 | Víme, co vám chutná | Honza | profil pacienta: vepřové ✗, vejce a tvaroh ✓, návrh jídla, graf kuchyně | **⅓** jídla se vrací |
| 7 | Funguje to | Honza | video z měření a záznam aplikace | chyba **od oka · jen fotka · s váhou** |
| 8 | Jak to děláme | Ondra | 4 ikony (3D kamera, váha, IRIS, kód), talíř přeletí hranici VEN | **Ven jde jen talíř** |
| 9 | Škálovatelnost | Ondra | kamera se z jídelny vzdálí na mapu, stanice se rozsvítí v dalších nemocnicích, domovech pro seniory a školních jídelnách | **1 stanice = 1 jídelna** · **~600 porcí denně** jen ve FNUSA |
| 10 | Snědl půlku? Teď to víme. | Ondra | prázdný talíř, kruh se zavře v nápis Dosyta | **1,5×** delší pobyt |

Za slajdem 10 jsou **záložní slajdy Z1–Z7** s technikou (stanice, váha + fotka, kolik se naložilo, IRIS a FHIR, soukromí, test přesnosti, zdroje). Jen na otázky, staví Ondra.

## Kdy
- **Do 18:00:** každý svoje tři slajdy v hrubé podobě.
- **Do 20:00:** doladit, Honza doplní čísla z měření na slajd 7 (Funguje to).
- **Do 21:00:** zmrazit. Neděle ráno jen zkoušení.
