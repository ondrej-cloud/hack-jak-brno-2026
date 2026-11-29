# Formulář odevzdání: co kam vložit

Hotové texty pro odevzdani.hackjakbrno.cz (uzávěrka 29. 11. v 10:00). Délky jsou ověřené proti limitům formuláře. Podrobnější podklady a zdroje: [ODEVZDANI.md](ODEVZDANI.md).

## 1 · Projekt
- **Píšu:** česky
- **Název projektu:** Dosyta
- **Krátký popis (121 / 140):**

```
Místo odhadu od oka: stanice v jídelně zváží a vyfotí vrácený podnos a lékař v NIS vidí, kolik pacient snědl po složkách.
```

- **Delší popis (2943 / 3 000, Markdown):**

```
**Problém.** Kolik pacient snědl, dnes sestra odhaduje od oka po čtvrtinách porce. S váhou takový zápis sedí jen v 61 % (Favaretto et al., Nutrients 2026) a nikdo ho nepřepočítá na energii a bílkoviny. „Snědl půlku“ přitom může znamenat jen 28 % bílkovin, když zůstane maso. Kdo sní čtvrtinu porce, má 2× vyšší riziko úmrtí do 30 dnů (Hiesmayr 2009). Včasná nutriční podpora snížila úmrtnost z 10 na 7 % (EFFORT, Lancet 2019).

**Jak to funguje.**
1. Podnosy FNUSA se vracejí do jedné centrální jídelny. Stanice tam přečte kód z lístečku, kamera vyfotí talíř a zbytky se seškrábnou do koše na váze.
2. AI z fotky určí, jaký díl každé složky zbyl. Složení a naložené gramy známe z jídelníčku. Váha dá skutečné gramy a ty se rozdělí podle fotky.
3. Výsledek po složkách, energie a bílkoviny jde přes FHIR do InterSystems IRIS a odtud do karty pacienta v NIS, do pole „snědeno ¼–celá“ (P.1146 nového NIS FNUSA).
4. Pravidla protokolu EFFORT upozorní nutričního terapeuta (5. den pod 75 % cíle) a navrhnou jídlo, které pacient opravdu sní. Rozhoduje terapeut.

**Co za víkend běží.** Aplikace (stanice, oddělení, pacient, karta v NIS) online i lokálně. Fúze fotky a váhy s kontrolami, odhad z fotky přes Claude API, zápis FHIR R4 Observation a R5 NutritionIntake do IRIS for Health, čtení zpět a verze. 13 testů výpočtu a 7 testů FHIR. V kuchyni FNUSA jsme vážili: samotná fotka se na 12 nádobách spletla průměrně o 61 g (26 %), proto gramy dává váha. Po složkách vychází fotka + váha v našem měření na 80 %, s 3D kamerou čekáme 90 %.

**Využitelnost v praxi.**
- Sestra nic nepíše, obsluha jídelny podnos vysype jako dnes. Lékař výsledek vidí v kartě pacienta, kterou zná.
- Bezpečnost a data: do AI jde jen fotka jídla a seznam složek, bez jména a údajů pacienta. Kód na lístečku nese jen ID objednávky, s pacientem ho spojí až nemocnice. Data o příjmu zůstávají v nemocnici.
- Regulace: podpora rozhodování, rozhoduje terapeut nebo lékař. U každého čísla je vidět, odkud je. Před rutinním provozem posouzení podle MDR.
- Integrace: standardní FHIR přes integrační platformu InterSystems, kterou FNUSA už má.

**Co je nové.** Gramy neodhadujeme, vážíme. AI dělá jen to, co váha neumí: pozná, co zbylo. Stanice stojí tam, kde se dnes zbytky stejně škrábou, jedna pro celou nemocnici.

**Zpřesňuje se provozem (další krok).** Každý zvážený podnos uložíme do IRIS jako vektor fotky se skutečnými gramy po složkách. K nové fotce najde IRIS Vector Search nejpodobnější zvážené podnosy a model se podle nich zpřesní, bez ručního značkování. Cíl: až se naučí jídla nemocnice, bude stačit fotka a váha zůstane jen jako kontrola.

**Škálování a další krok.** Jedna stanice pokryje celou FNUSA (asi 600 porcí denně). Další nemocnice se napojí přes FHIR bez programování na míru. Pilot: 1 oddělení II. interní kliniky, 4 týdny, každý den proti váze.

Prezentace: https://dosyta-hack-jak-brno.netlify.app/prezentace/v3/ · důkazy: README a docs/HODNOCENI.md.
```

- **Co jste měli už předtím? (724 / 1 500):**

```
Jen nápad technického principu: měřit zbytky jídla kamerou a váhou. Vymysleli jsme ho pro školní jídelny v našem projektu Dojezeno (Hack Prague 2026). Kód z Dojezena jsme nepoužili, jeho repozitář je samostatný. Z dřívějšího hackathonu jsme převzali jen ovládání prezentace (přepínání slajdů).

Na Hack jak Brno jsme udělali od nuly:
- postup pro nemocnici: cesta podnosu z pokoje do centrální jídelny, spojení lístečku s pacientem, stanice s kamerou a váhou,
- aplikaci Dosyta: stanice, přehled oddělení, detail pacienta, karta pacienta v NIS,
- fúzi fotky a váhy a pravidla podle protokolu EFFORT,
- zápis do InterSystems IRIS přes FHIR R4 a R5 a testy,
- test přesnosti s vážením v kuchyni FNUSA,
- 3D scény a prezentaci.
```

## 2 · Tým a výzva
- **Výzva:** Kolik toho pacient snědl (Fakultní nemocnice u sv. Anny v Brně)
- **Název týmu:** Dosyta
- **Kontaktní e-mail a členové:** vyplní kapitán (jména a e-maily do repa nepíšeme).

## 3 · Technologie a dopad
- **Jak to funguje technicky a kde používáte AI? (920 / 1 000):**

```
Stack: aplikace v JavaScriptu bez frameworku (3D stanice v three.js), server v Pythonu, InterSystems IRIS for Health s FHIR R4 a R5 v Dockeru.
Data: jídelníček a receptury FNUSA, vlastní vážení 12 nádob v kuchyni FNUSA, veřejné studie. Pacienti v demu jsou smyšlení a označení.
AI: multimodální model Claude (Anthropic) dostane fotku jídla a seznam složek z jídelníčku. Vrátí jen díl každé složky, který zbyl, a jistotu. Gramy nedává AI, ale váha.
Jak hlídáme chyby: když fotka a váha nesedí (o víc než 40 g a 35 %), záznam jde ke kontrole. Nejistou složku obsluha opraví jedním klepnutím po čtvrtinách. Upozornění a doporučení počítají pevná pravidla, ne model, a rozhoduje terapeut. Samotná fotka měla v testu chybu 61 g na nádobu, proto vážíme.
Testy: 13 testů výpočtu a 7 testů zápisu a čtení přes FHIR v IRIS.
Další krok: paměť zvážených podnosů v IRIS Vector Search, model se z ní zpřesňuje bez ručního značkování.
```

- **Jaký dopad může projekt mít? (668 / 1 000):**

```
Přesnost: dnešní zápis od oka sedí s váhou jen v 61 % (Favaretto 2026). Dosyta dává zvážené gramy po složkách, energii a bílkoviny.
Dřív zachycená podvýživa: terapeut dostane upozornění podle protokolu EFFORT (5. den pod 75 % cíle) bez čekání na zápis. Včasná nutriční podpora ve studii EFFORT snížila úmrtnost do 30 dnů z 10 na 7 %.
Méně práce: sestry nemusí jídlo zapisovat ani přepisovat, pole v NIS vyplní Dosyta.
Méně plýtvání: v nemocnicích se vrací zhruba třetina jídla (Padova 30,7 %). Kuchyně uvidí, co se vrací, a upraví porce a jídelníček.
Rozsah: jedna stanice pokryje celou FNUSA (asi 600 porcí denně) a výstup ve FHIR jde napojit i v dalších nemocnicích.
```

- **Komu projekt pomůže nejvíc:** Pacienti a jejich blízcí · Lékaři a sestry · Nemocnice a poskytovatelé péče
- **Chcete projekt dál rozvíjet s partnery?** Ano
- **Používáte technologie InterSystems?** Ano (FHIR server v IRIS for Health)
- **Jak je používáte? (800 znaků):**

```
Běží to. InterSystems IRIS for Health (Docker) slouží jako FHIR server s endpointy R4 a R5. Stanice po uložení podnosu zapíše výsledek jako R4 Observation a zároveň jako R5 NutritionIntake (snědeno po složkách, energie, bílkoviny, čtvrtina pro pole P.1146 nového NIS FNUSA). Oprava se uloží jako nová verze téhož záznamu, ne jako duplikát. Obrazovka NIS v aplikaci čte kartu pacienta živě z IRIS přes FHIR vyhledávání, stejně jako by ji četl nemocniční systém. Ověřuje to 7 testů (zápis, čtení zpět, verze, celý tok přes server). FNUSA staví integrační platformu na InterSystems, takže je to cesta, kudy by data tekla i v pilotu.
Další krok: Vector Search v IRIS jako paměť zvážených podnosů. K nové fotce najde nejpodobnější už zvážené podnosy a model se podle nich zpřesňuje bez ručního značkování.
```

## 4 · Odkazy a obrázek
- **Repozitář:** veřejný a bez citlivých dat (formulář to chce). Týmové repo je privátní a v historii má fotky z FNUSA, proto čistá veřejná kopie.
- **Live demo:** https://dosyta-hack-jak-brno.netlify.app/aplikace/
- **Video:** odkaz na YouTube, až bude nahrané (`podklady/odevzdani/dosyta-pruchod.mp4`).
- **Titulní obrázek:** `podklady/odevzdani/titulni-nahled.jpg`

## 5 · Odeslat
- Zaškrtnout souhlas a odeslat. Odkaz pro úpravy přijde na kontaktní e-mail, projekt jde upravovat do uzávěrky.
