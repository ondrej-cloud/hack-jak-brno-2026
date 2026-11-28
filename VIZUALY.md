# Vizuály do finále: jeden 3D svět a co je na každém slajdu

Stav 28. 11. odpoledne. Řeč je v `KOSTRA-PREZENTACE.md` a ve v2 (`<aside class="poznamky">`), neměnit ji. Co umí aplikace: `APLIKACE.md`.

## Princip
- **Jeden 3D svět FNUSA** podle fotek z oddělení, celou prezentaci. Pokoj na JIP, chodba s vozíkem, kuchyně s tabletovým pásem, jídelna s kamerou a kbelíkem na váze. Pořád stejný podnos, stejná sestra a pacient (porcelánové figurky bez obličeje). Mezi slajdy se jen přesouvá kamera, žádný střih do jiného stylu.
- **Texty a čísla leží nad světem** a objevují se na konkrétní slova v řeči (sloupec „kdy“). Velké číslo = hlavní věc slajdu, zbytek je obraz.
- **Dva předměty nesou příběh:** karta sestry s nakresleným talířem „½“ (dnes) a 3D kamera s váhou (Dojezeno). Na konci je karta prázdná.
- **3D kamera (LiDAR) je návrh stanice**, ne funkční ukázka. Na slajdech se štítkem MODEL · ilustrace principu. Vizuálně: nad talířem se rozprostře jemná síť bodů, která obkreslí objem jídla.
- **Pravidla:** předrenderované obrázky a krátké klipy, žádné živé 3D. Každý slajd má klidnou statickou podobu. Animace jedou pod řečí, nejvýš 2–3 s na krok. Čísla jen z `data/*.js` nebo z kostry. Oranžová = problém, zelená = náš výsledek. Žádní skuteční pacienti, obličeje ani čitelná jména.

## Slajdy (13 stisků, asi 2:40 i s ukázkou)

### 1 · Snědl půlku. Od oka. (0:00–0:16, 2 kroky) · Dan
- **Svět:** pokoj na JIP. Pacient na lůžku, sestra bere podnos, maso na talíři zůstalo.
- **Na plátně:** nadpis vpravo. „Do karty zakreslí“ → karta s nakresleným talířem se vybarví do půlky, **½**. „Jenže nechal maso“ → kolem talíře se rozsvítí kruh bílkovin a zastaví na **28 %**.

### 2 · Nepřesné. Navíc. Nezměřené. (0:16–0:34) · Dan
- **Svět:** kamera vyjede na chodbu, sestra u vozíku kreslí do karty, za ní mizí přikryté podnosy ve vozíku.
- **Na plátně:** tři slova nadpisu po sobě. **61 %** (mřížka 100 nakreslených talířů, 39 oranžových) · **Ručně** (hromádka karet) · **?** (přikrytý podnos zajede do vozíku).

### 3 · Nepřesný zápis = pozdní pomoc. (0:34–0:55) · Dan
- **Svět:** pokoj, světlo za oknem se střídá den a noc, dny 1 až 9. Na podnosu zůstává den po dni víc jídla, karta pořád ukazuje „½“.
- **Na plátně:** počítadlo dní, mezera mezi kartou a skutečností se plní oranžovou. „dvakrát vyšší riziko“ → **2×**. „z deseti na sedm procent“ → **10 % → 7 %**.

### 4 · 3D kamera a váha. Žádné psaní. (0:55–1:22, 3 kroky) · Dan
- **Krok 1, kuchyně:** podnos jede po tabletovém pásu pod 3D kamerou, síť bodů obkreslí jídlo, nad ním **naloženo 320 g**.
- **Krok 2, pokoj:** sestra podnos přikryje, lísteček s identifikátorem se rozsvítí, podnos zajede do vozíku. Karta zůstane prázdná.
- **Krok 3, jídelna:** odkrytí pod 3D kamerou, síť bodů, zbytky do kbelíku, displej **108 g**. Rozdělí se na **maso 72 g · brambory 36 g**. Na konci vedle sebe nakreslená „½“ a gramy.
- Vlevo zůstává seznam 4 kroků (kód na lístku, 3D při výdeji, 3D po odkrytí, koš na váze). Čísla jsou ilustrační, štítek MODEL.

### 5 · Ukázka: Za X s po složkách. (1:22–1:54) · Honza
- **Na plátně:** vlevo skutečné video z dnešního měření (podnos pod telefonem, zbytky na kuchyňskou váhu), vpravo záznam aplikace v rámečku telefonu. Stopky v nadpisu, pak procenta po složkách, kruh dne proti cíli, pacient v přehledu zčervená, upozornění. Štítek ZÁZNAM OBRAZOVKY.

### 6 · Proti váze. (1:54–2:12, 2 kroky) · Honza čísla, Dan vzhled
- **Svět:** jídelna, kbelík na váze.
- **Na plátně:** tři velká čísla vedle sebe, průměrná chyba **od oka · jen fotka · fotka + váha** (z dnešního měření, `data/mereni.js`), pod tím chyba u bílkovin. Záloha, kdyby oficiální měření nevyšlo: náš test přes API, jen fotka 61 g na nádobu (12 nádob, `podklady/test-api/`).

### 7 · Každé číslo má adresáta. (2:12–2:37) · Honza
- **Svět:** kamera vyjede z jídelny nahoru, data letí třemi proudy ke třem obrazovkám.
- **Na plátně:** tři výřezy z aplikace. Terapeut: 5 dní pod ryskou 75 % a upozornění. Lékař: týdenní souhrn pro zprávu. Kuchyně: graf nejčastěji vracených složek. Pod tím „nechává maso → chybí hlavně bílkoviny“. Malý štítek FHIR · InterSystems IRIS.

### 8 · Ven jde jen fotka jídla. (2:37–2:48) · Dan
- **Svět:** jídelna, kamera vyřízne jen talíř, kruh talíře přeletí čárkovanou hranici VEN, lísteček s identifikátorem zůstane v nemocnici.

### 9 · Přesnější než od oka. A sestra nepíše nic. (2:48–3:00) · Dan
- **Svět:** prázdný dojezený talíř, kruh kolem něj se zavře a vznikne nápis Dojezeno. Vedle prázdná karta.
- **Na plátně:** nadpis, pilot (1 oddělení · 4 týdny · každý den proti váze), jména týmu.

## Kdo co
- **Dan:** svět a slajdy 1, 2, 3, 4, 8, 9 a vzhled šestky. Na slajdu 4 přidat 3D kameru se sítí bodů a „naloženo 320 g“ v kroku 1.
- **Honza:** aplikace (3 obrazovky podle `APLIKACE.md`), slajdy 5 a 7, čísla na slajd 6. Dnes při měření natočit video a zvážit každou složku zvlášť.
- **Ondra:** při měření se ptát v jídelně (polévka, pořadí, místo, lísteček), poslat jména, večer třikrát na stopky. Volitelně: naskenovat talíř LiDARem v iPhonu (třeba aplikace na 3D skenování) a dát Danovi jako předlohu sítě bodů.

## Kdy
- **Do 17:00:** Dan slajd 4 s 3D kamerou, Honza aplikace a video.
- **Do 20:00:** Honza slajdy 5, 6, 7, Dan doladí ostatní.
- **Do 21:00:** zmrazit, už jen opravy. Neděle ráno jen zkoušení.
