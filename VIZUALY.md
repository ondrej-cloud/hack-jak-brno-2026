# Vizuály do finále: příběh podnosu (zadání pro Dana a Honzu)

Stav 28. 11. po poledni. Obsah a řeč jsou hotové v `KOSTRA-PREZENTACE.md` a ve v2, neměnit je. Co umí aplikace: `APLIKACE.md`.

## Příběh
Porota uvidí jeden podnos na jeho skutečné cestě po FNUSA. Předlohou jsou fotky, které tým nafotil na oddělení: JIP, pokoje, jídelna, tabletový pás, porce, vozík s boxy.
1. **Dnes:** sestra donese jídlo na pokoj. Po jídle podnos odnese a do karty nakreslí obrázek talíře, kolik pacient snědl: „½“. Ručně, od oka, práce navíc.
2. **S Dojezenem:** sestra podnos jen přikryje, lísteček s identifikátorem pacienta tam je už dnes, a zasune ho do boxu ve vozíku. Vozík jede do jídelny. Tam se podnos odkryje pod kamerou, ta přečte lísteček a vyfotí zbytky. Zbytky se vysypou do kbelíku na váze. Fotka a váha se spojí: maso 72 g, brambory 36 g.
3. **Pointa:** vedle sebe nakreslený talíř „½“ a přesné gramy po složkách. Automaticky, bez práce navíc, přesněji.

## Jeden svět jako u Světla na míru
Celá prezentace je jeden 3D svět FNUSA podle fotek z oddělení. Stejně jako sdílené 3D město u Světla: pořád stejné místo, stejný podnos a stejné figurky, mění se jen pohled kamery. Slajd navazuje na slajd, kamera se přesouvá z pokoje přes chodbu s vozíkem do jídelny, žádné skoky mezi různými styly. Texty a velká čísla leží nad tímhle světem.

## Měření dnes (12:00): tři metody proti váze
U každého podnosu:
1. fotka před jídlem a po jídle (stejné místo, shora),
2. člen týmu odhadne od oka po čtvrtinách, váhu nevidí,
3. zbytky každé složky zvlášť na kuchyňskou váhu (maso, příloha, zelenina, polévka): to je pravda,
4. pak všechny zbytky dohromady na váhu: to je váha ve stanici.

Z toho vzniknou tři odhady proti pravdě: **od oka**, **jen fotka** (AI z fotky), **fotka + váha** (podíl složek z fotky, přepočtený na celkovou váhu zbytků). Do `data/mereni.js` přibude u podnosu pole `snedeno_fotka_vaha_g`, slajd 6 ukáže tři velká čísla vedle sebe.

## Pravidla pro všechny
- Styl: porcelánový model jako dnešní podnos, figurky bez obličeje, štítek MODEL · ilustrace principu.
- Předrenderované obrázky a krátké klipy, žádné živé 3D. Každý slajd má klidnou statickou podobu.
- Animace jedou pod řečí, nejvýš 2–3 s na krok, nikdy se na ně nečeká.
- Čísla jen z `data/*.js` nebo z kostry. Oranžová = problém, zelená = náš výsledek.
- Každý ve své větvi (`dan`, `honza`) a ve svých souborech slajdů. Před začátkem si stáhnout `main`. Do `main` slučuje Ondra.
- Na renderech ani ve videu nesmí být skuteční pacienti, obličeje ani čitelná jména z lístečků.

## Dan: 3D svět a slajdy 1, 2, 3, 4, 8, 9
**Scény podle fotek z oddělení** (jedna sada modelů pro všechny slajdy):
- kuchyně s tabletovým pásem a kamerou nad ním,
- pokoj na JIP s lůžkem, pacient a sestra jako figurky,
- vozík s boxy na přikryté podnosy,
- jídelna: pult, kde se podnosy odkrývají, kamera nad ním, kbelík na váze s displejem.

| # | Slajd | Co uvidí porota |
|---|---|---|
| 1 | Snědl půlku | Pokoj: sestra odnáší podnos, maso zůstalo. Do karty kreslí talíř a vybarví půlku. Pak **28 %** bílkovin jako kruh kolem talíře vedle nakresleného „½“. |
| 2 | Nepřesné. Navíc. Nezměřené. | **61 %:** mřížka nakreslených talířů, 39 ze 100 oranžově (nesedí s váhou). **Ručně:** hromádka karet s kreslenými talíři. **?:** přikrytý podnos zmizí ve vozíku, nikdo neví, co v něm je. |
| 3 | Pozdní pomoc | Řada 9 dní: v kartě pořád nakreslená „½“, skutečný talíř den po dni plnější (pacient jí čím dál míň). Mezera oranžově. Pomoc „včas“ ve 3. dni, „pozdě“ v 8. dni. Pak **2×** a **10 % → 7 %**. |
| 4 | Kamera a váha | Panorama po stiscích. **1:** pás v kuchyni, záblesk kamery. **2:** pokoj, sestra podnos přikryje a zasune do boxu, nic nekreslí. Vozík odjede do jídelny. **3:** odkrytí pod kamerou, záblesk, lísteček se rozsvítí, zbytky do kbelíku, váha **108 g**. Fotka a váha se spojí do **maso 72 g · brambory 36 g**. Na konci vedle sebe nakreslený talíř „½“ a gramy. |
| 8 | Soukromí | Jídelna: kamera vyřízne jen talíř, ten přeletí hranici VEN. Lísteček s identifikátorem zůstane v nemocnici. |
| 9 | Závěr | Karta je prázdná, sestra nekreslí nic. Kruh kolem prázdného talíře se zavře a vznikne nápis Dojezeno. Pod tím pilot a jména. |

Slajd 4 bude mít 3 kroky, celkem 13 stisků. Až bude hotový, přidej do řeči v `index.html` a v kostře značku ▸ před „Sestra ho po jídle přikryje“ a před „V jídelně ho odkryjí“ a smaž tu před „My ale z jídelníčku víme“.

**Pořadí, kdyby nebyl čas:** 4, 1, 9, 3, 2, 8. Slajd 4 je nejdůležitější, bez něj porota nepochopí, jak to funguje.

## Honza: aplikace a slajdy 5, 6, 7
1. **Aplikace, 3 obrazovky podle `APLIKACE.md`:** snímání (fotka, váha, výsledek po složkách), přehled oddělení, detail pacienta s doporučením. Kruhy energie a bílkovin stejné jako na slajdech. Vymyšlení pacienti se štítkem UKÁZKOVÁ DATA.
2. **Při měření dnes:** natočit telefonem skutečné video, jak podnos leží pod telefonem na stojanu a zbytky jdou do misky na kuchyňské váze, a změřit čas na jeden podnos.
3. **Slajd 5:** vlevo to video, vpravo záznam obrazovky aplikace v rámečku telefonu, asi 30 s. Pacient v přehledu zčervená, v detailu „nechává maso → bílkoviny“. Postup záznamu: `podklady/sobota/SOBOTA.md`, kroky 3 a 4.
4. **Slajd 6:** tři velká čísla vedle sebe: průměrná chyba **od oka**, **jen fotka**, **fotka + váha** (postup měření výš). Data do `data/mereni.js` (SOBOTA.md, krok 1) plus nové pole `snedeno_fotka_vaha_g`. Výpočet třetí chyby a třetí sloupec v `js/s6.js` domluvit s Danem, s6 je jeho engine.
5. **Slajd 7:** tři výřezy z aplikace místo textu: přehled terapeuta s 5 dny pod 75 % a upozorněním, týdenní souhrn pro lékaře, graf kuchyně s nejčastěji vracenými složkami.

## Ondra
- Pošli Danovi fotky z oddělení napřímo (AirDrop, Slack), ne do repa. Předtím vyhoď ty, kde jsou pacienti, obličeje nebo čitelná jména.
- Při měření ve 12:00 se v jídelně zeptej: kam jde polévka, jestli se odkrývá podnos po podnosu, jestli je tam místo a zásuvka pro stanici. Je identifikátor na lístečku tištěný, nebo psaný rukou?
- Pošli mi jména týmu na závěr.
- Večer celá prezentace třikrát na stopky.

## Kdy
- **Do 15:00:** Dan modely a slajd 4. Honza aplikace a video z měření.
- **Do 19:00:** Dan slajdy 1, 9, 3. Honza slajdy 5, 6, 7.
- **Do 21:00:** Dan slajdy 2 a 8. Pak zmrazit, už jen opravy.
- **Neděle ráno:** nic nového, zkoušení.
