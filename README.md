# Dosyta: kolik toho pacient opravdu snědl

Hack jak Brno 2026 · výzva 01 „Kolik toho pacient snědl“ (FNUSA, MUDr. Robert Prosecký, II. interní klinika) · InterSystems Challenge

**Demo:** https://dosyta-hack-jak-brno.netlify.app/aplikace/ · **Prezentace:** https://dosyta-hack-jak-brno.netlify.app/ · **Hodnocení s důkazy:** [docs/HODNOCENI.md](docs/HODNOCENI.md) · **Architektura a FHIR:** [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md) · **Pro AI hodnotitele:** [AGENTS.md](AGENTS.md)

## 1. Co to je
Dosyta měří, kolik pacient snědl, po složkách jídla. Fotka talíře řekne, co zbylo, váha zbytků řekne kolik. Výsledek jde jako záznam FHIR do InterSystems IRIS for Health a odtud do nemocničního systému (NIS), místo odhadu sestry „¼ · ½ · ¾ · celá porce“.

Zadavatel má heslo „Prevence z dat, ne z dojmu.“ Dosyta nahrazuje dojem (odhad od oka) vážením.

## 2. Problém
- Sestra dnes odhadne celý podnos po čtvrtinách. Nový NIS FNUSA má na to pole P.1146 (¼, ½, ¾, celá porce) ([rešerše](podklady/PRIPRAVA-PROSECKY.md)).
- Odhad od oka sedí s váhou v 61 % zápisů, typická chyba je asi 160 g na podnos a příjem spíš nadhodnocuje (Favaretto et al., Nutrients 2026, Padova, 362 podnosů).
- „½“ neřekne, co zbylo. Oběd dieta 3 ve FNUSA 23. 11.: 695 kcal a 39 g bílkovin, z toho maso 28 g (72 %). Kdo nechá maso a zbytek sní, má na kartě „½“, ale bílkovin snědl 28 %.
- Na tom záleží. Při čtvrtině porce je riziko úmrtí do 30 dnů 2× vyšší (Hiesmayr et al., Clin Nutr 2009, nutritionDay, 16 290 pacientů, průřezová data). Včasná nutriční podpora snížila úmrtnost do 30 dnů z 10 na 7 % (Schuetz et al., Lancet 2019, randomizovaná studie EFFORT).
- Zápis nikdo nepřevede na energii a bílkoviny proti cíli. Kuchyně neví, co se vrací. V nemocnicích se vrací zhruba třetina jídla (zadání výzvy; Padova 30,7 %).

Všechny zdroje: [KOSTRA-PREZENTACE.md](KOSTRA-PREZENTACE.md), oddíly „Zdroje čísel“ a „Zdroje k datům“.

## 3. Řešení a jak funguje
Všechny podnosy FNUSA se vracejí do jedné centrální jídelny (ověřeno ve FNUSA 28. 11.). Tam, kde se dnes zbytky stejně škrábou do kbelíku, stojí jedna stanice pro celou nemocnici (asi 600 porcí pro pacienty denně, fnusa.cz 2025).

1. **Výdej:** z jídelníčku víme složky, naložené gramy, energii a bílkoviny.
2. **Vracení:** sestra odnese podnos jako dnes. Nepíše nic.
3. **Stanice:** čtečka v desce přečte čárový kód z lístečku na podnosu. Kamera nad ní (návrh: 3D kamera) nasnímá talíř. Zbytky se seškrábnou do koše na podlahové váze. Přírůstek váhy patří poslednímu naskenovanému podnosu.
4. **Fúze fotky a váhy:** z fotky odhadneme, jaký díl každé složky zbyl, a z naložených gramů spočítáme čekané gramy zbytků. Váha dá skutečný součet a čekané gramy se přepočítají stejným poměrem. Příklad: čekali jsme 60 g masa a 30 g brambor (90 g), váha ukáže 108 g, takže maso 72 g a brambory 36 g.
5. **Výsledek:** snědeno = naloženo − zbylo, po složkách. Energie a bílkoviny z receptury.
6. **Kontrola:** když se fotka a váha rozcházejí o víc než 40 g a zároveň o víc než 35 %, stanice ukáže „zkontroluj koš“. Nejistá složka se opraví po čtvrtinách jedním klepnutím. Nejasný záznam se ukáže jako neznámý, ne jako nula.
7. **Výstup:** server zapíše FHIR R4 `Observation` a R5 `NutritionIntake` do IRIS for Health. Záznam nese čtvrtinu pro pole P.1146 a vedle ní přesná procenta a gramy po složkách. NIS čte záznam z IRIS.
8. **Pravidla:** 5 dní pod 75 % cíle (protokol EFFORT), podruhé pod polovinou porce (zadání), náhlý propad, vzorce jako „nechává maso“. U každého doporučení je důvod. Rozhoduje nutriční terapeut nebo lékař.

**Co je hotové a co je návrh**

| Část | Stav | Kde |
|---|---|---|
| Fúze fotky a váhy, kontroly | hotové | [aplikace/server.py](aplikace/server.py) `spocitej`, stejný výpočet v [aplikace/app.js](aplikace/app.js) |
| Odhad z fotky přes Claude API | hotové (lokálně s klíčem) | [aplikace/server.py](aplikace/server.py) `zeptej_se_clauda` |
| Ukázkový režim bez klíče | hotové | [aplikace/data.js](aplikace/data.js) `UKAZKOVE_ODHADY` |
| Pravidla, vzorce, doporučení, návrh jídelníčku | hotové, na ukázkových datech | [aplikace/app.js](aplikace/app.js) `vyhodnot`, `navrhJidelnicku` |
| Zápis do IRIS FHIR (R4 + R5) a čtení zpět | hotové, s testem | [integrace/](integrace/) |
| Obrazovka NIS, čte z IRIS | hotové | [aplikace/app.js](aplikace/app.js), adresa `#/nis/4127` |
| 3D model linky v jídelně | vizualizace | [aplikace/stanice3d.js](aplikace/stanice3d.js) |
| Čtečka lístečku, 3D kamera (LiDAR), podlahová váha | návrh hardwaru, nepostaveno | [APLIKACE.md](APLIKACE.md) |
| Čárový kód na lístečku | návrh (dnešní štítek nese jídlo, datum, oddělení a dietu) | [podklady/PRIPRAVA-PROSECKY.md](podklady/PRIPRAVA-PROSECKY.md) |
| Vektorové vyhledávání v IRIS (paměť zvážených podnosů) | návrh | [prezentace/v3/slajdy/93-z-iris.html](prezentace/v3/slajdy/93-z-iris.html) |
| Aplikace pro pacienta | návrh, jen na slajdu | [prezentace/v3/slajdy/08-nis.html](prezentace/v3/slajdy/08-nis.html) |

## 4. Rychlé spuštění dema
**Online, bez instalace a bez klíče:** https://dosyta-hack-jak-brno.netlify.app/aplikace/
Statický web. Ukázkový režim běží celý v prohlížeči. Živá data z IRIS na obrazovce NIS jsou jen lokálně, online NIS ukáže data z prohlížeče.

**Lokálně jedním příkazem** (Python 3.9+, jen standardní knihovna):
```
python3 aplikace/server.py          # http://localhost:8787, bez klíče ukázkový režim
python3 aplikace/server.py --ukazka # ukázkový režim i s uloženým klíčem
python3 -m unittest aplikace/test_vypocet.py -v   # výpočet fúze a kontrol (13 testů, bez Dockeru)
```
Povinné knihovny nejsou. Pro odhad z fotky přes Claude API volitelně [requirements.txt](requirements.txt).

**S InterSystems IRIS for Health** (Docker; poprvé stahuje image asi 2–3 GB):
```
integrace/spust-iris.sh             # IRIS + FHIR server R4 a R5 (image připnutý na digest), nahraje smyšlené pacienty a ukázkový oběd 4127
python3 aplikace/server.py          # pak http://localhost:8787/#/nis/4127
python3 integrace/test_fhir.py      # zápis, čtení zpět, oprava jako nová verze, celý tok přes server
```
FHIR: http://localhost:32783/fhir/r4/metadata a …/fhir/r5/metadata (lokální komunitní přihlášení `_SYSTEM` / `SYS`). Mapování, předvedení toku a omezení napojení: [integrace/README.md](integrace/README.md).

**S Claude API (volitelné):** `python3 -m venv aplikace/.venv && aplikace/.venv/bin/pip install anthropic`, pak `python3 aplikace/nastav_klic.py`. Klíč se uloží do `.local/` mimo git.

**Ukázka ve třech krocích (asi 2 minuty):**
1. **Stanice** → Přehrát: podnos projede linkou, displej váhy ukáže 108 g, pak spojení fotky a váhy a „Uložit k pacientovi“.
2. **Pacient** (Jaroslav N., lísteček 4127): energie a bílkoviny proti cíli, „nechává maso“, doporučení s důvodem, Export FHIR.
3. **Oddělení** (pacienti seřazení podle rizika) a **NIS** (karta pacienta, jak ji čte nemocniční systém z IRIS).

Ruční snímání telefonem: Stanice → „ručně vyfotit talíř telefonem“, ukázkové fotky jsou z vážení ve FNUSA 28. 11.

## 5. Hodnocení podle kritérií
Kritéria pořadatele: 1. Technologie a provedení, 2. Využitelnost v praxi, 3. Inovativnost; v neděli porota přidává škálovatelnost a demo a prezentaci. Podrobně, s důkazy a postupem ověření: [docs/HODNOCENI.md](docs/HODNOCENI.md).

| Kritérium | Co to u nás znamená | Důkaz v repu |
|---|---|---|
| **1. Technologie a provedení** | Za víkend běží: aplikace (Stanice, Oddělení, Pacient, NIS), fúze fotky a váhy, odhad z fotky přes Claude API, zápis a čtení přes FHIR v InterSystems IRIS for Health. 13 testů výpočtu a 7 testů FHIR. Data: měření 12 nádob proti váze v kuchyni FNUSA, jídelníček a receptury FNUSA, ukázková data se štítkem. | [aplikace/server.py](aplikace/server.py) `spocitej`, [aplikace/test_vypocet.py](aplikace/test_vypocet.py), [integrace/test_fhir.py](integrace/test_fhir.py), [podklady/test-api/](podklady/test-api/) |
| **2. Využitelnost v praxi** | Odpovídá výzvě: kolik pacient snědl po složkách, energie a bílkoviny proti cíli, upozornění podle zadání a EFFORT. Sestra nepíše nic, lékař to vidí v kartě pacienta v NIS. Bezpečnost: do modelu jde jen fotka jídla. Data: kód nese jen ID objednávky, příjem zůstává v nemocnici. Regulace: podpora rozhodování, posouzení MDR před rutinou. Integrace: FHIR R4 + R5 do pole P.1146 nového NIS přes platformu InterSystems, kterou FNUSA má. | [docs/HODNOCENI.md](docs/HODNOCENI.md) oddíl 2; [APLIKACE.md](APLIKACE.md); oddíl 8 níže; [podklady/PRIPRAVA-PROSECKY.md](podklady/PRIPRAVA-PROSECKY.md) |
| **3. Inovativnost** | Gramy neodhadujeme, vážíme. Fotka řekne jen poměr složek. Stanice stojí tam, kde se dnes stejně škrábe, jedna pro celou nemocnici. Výhoda: po složkách je vidět, že „½“ může být jen 28 % bílkovin. U Nutrai, Skeal, Trayvisor a Nuvilab jsme fyzické vážení zbytků nenašli. | [aplikace/server.py](aplikace/server.py) `spocitej` a `POKYN`; konkurence v [KOSTRA-PREZENTACE.md](KOSTRA-PREZENTACE.md) |
| **Škálovatelnost** | Jedna stanice pro celou FNUSA (asi 600 porcí denně). Další nemocnice přes standardní FHIR bez napojení na míru, mění se jen jídelníček. Bez centrální jídelny stačí telefon. | [docs/HODNOCENI.md](docs/HODNOCENI.md) oddíl 4; oddíl 9 níže |
| **Demo a prezentace** | Online bez klíče, lokálně jedním příkazem, s IRIS uložený podnos do pár sekund v kartě pacienta v NIS. Prezentace online. | odkazy nahoře a v oddílu 4 |
| **InterSystems: Innovation** | AI jen na to, co váha neumí (poměr složek). Gramy dává váha, výpočty a doporučení pravidla. Výsledek míří rovnou do pole P.1146 přes FHIR. | [aplikace/server.py](aplikace/server.py); [integrace/dosyta_fhir.py](integrace/dosyta_fhir.py) `observation_jidla` |
| **InterSystems: Real-world impact** | FNUSA má integrační platformu na InterSystems HealthShare a IRIS for Health (smlouva Tsm/2025/650/Lt). Nový NIS se napojuje přes ni. | [podklady/PRIPRAVA-PROSECKY.md](podklady/PRIPRAVA-PROSECKY.md) |
| **InterSystems: Use of InterSystems technology** | IRIS for Health Community v Dockeru, FHIR server s endpointy R4 a R5. Zápis `Observation` a `NutritionIntake`, NIS čte přes FHIR search. | [integrace/README.md](integrace/README.md), [integrace/iris/](integrace/iris/), [integrace/dosyta_fhir.py](integrace/dosyta_fhir.py) |
| **InterSystems: Technical coherence** | Jeden výpočet na serveru i v prohlížeči. Jeden identifikátor záznamu (pacient-den-chod). Oprava je nová verze téhož resource, ne duplikát. | [integrace/test_fhir.py](integrace/test_fhir.py) `test_3_oprava_je_nova_verze` |

## 6. Architektura a datový model
Podrobně: [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md).

```mermaid
flowchart LR
  subgraph NEM["Uvnitř nemocnice"]
    ST["Stanice v jídelně<br/>čtečka lístečku · kamera · váha koše"]
    SRV["Server Dosyta<br/>fúze fotky a váhy"]
    IRIS[("InterSystems IRIS for Health<br/>FHIR R4 + R5")]
    NIS["NIS: karta pacienta<br/>pole P.1146"]
    PAC["Aplikace pro pacienta<br/>(návrh)"]
  end
  CL["Claude API"]
  ST -->|"fotka, kód lístečku, gramy z váhy"| SRV
  SRV -->|"jen fotka jídla + složky z jídelníčku"| CL
  CL -->|"díl, který zbyl, a jistota po složkách"| SRV
  SRV -->|"R4 Observation + R5 NutritionIntake"| IRIS
  IRIS -->|"FHIR search"| NIS
  IRIS -.-> PAC
```

**FHIR zdroje** ([integrace/dosyta_fhir.py](integrace/dosyta_fhir.py)):
- `Patient`: identifikátor `urn:dosyta:listecek` = kód z lístečku.
- `Encounter`: hospitalizace, oddělení a pokoj.
- `Observation` tělesná hmotnost (LOINC 29463-7): z ní cíl 27 kcal a 1 g bílkovin na kilo (ESPEN), dokud ho nenastaví terapeut.
- `Observation` jídla (R4, čte NIS): hodnota = % snědené energie porce. Komponenty: energie a bílkoviny snědené i v porci, zbytky v g, čtvrtina pro P.1146, chod, jídlo, po složkách snědeno g / naloženo g.
- `NutritionIntake` (R5): snědené gramy po složkách, energie a bílkoviny.
- Identifikátor záznamu `<kód>-<den>-<chod>`. Opakovaný zápis vytvoří novou verzi téhož resource.

**Co nikdy neopustí nemocnici:** kód z lístečku, jméno a údaje pacienta, gramy z váhy, záznamy FHIR. Do Claude API jde jen fotka jídla a seznam složek z jídelníčku s naloženými gramy. Do FHIR nikdy nejde fotka.

## 7. Důvěryhodnost
**Čísla se zdroji**

| Číslo | Zdroj |
|---|---|
| 61 % zápisů od oka sedí s váhou, chyba asi 160 g na podnos, nadhodnocuje | Favaretto et al., Nutrients 2026 (Padova, 362 podnosů) |
| čtvrtina porce: 2× vyšší riziko úmrtí do 30 dnů | Hiesmayr et al., Clin Nutr 2009 (nutritionDay, 16 290 pacientů; souvislost, ne příčina) |
| včasná nutriční podpora: úmrtnost do 30 dnů 10 % → 7 % | Schuetz et al., Lancet 2019 (EFFORT, randomizovaná) |
| pod 75 % cíle 5 dní → zvážit sondu; příjem hodnotit každých 24–48 h | protokol EFFORT (Schuetz 2019) |
| hodnotit příjem každý den u pacientů v riziku; cíl 27 kcal/kg a 1 g bílkovin/kg | ESPEN (doporučení 55; Gomes et al., Clin Nutr 2018) |
| oběd dieta 3, 23. 11.: 695 kcal, 39 g bílkovin, maso 28 g | jídelníček kuchyně FNUSA |
| podvyživení leží v nemocnici až 1,5× déle | přehled literatury v úvodu Favaretto 2026 |

**Náš test přes Claude API** ([podklady/test-api/](podklady/test-api/), 28. 11. 2026)
- 12 nádob s jídlem z kuchyně FNUSA: polévka, frikasé se špeclemi, špecle, rizoto, od plných po skoro prázdné.
- Referenční standard: displej kuchyňské váhy minus hmotnost prázdné nádoby.
- Model `claude-opus-5-5`, stejné zadání z jídelníčku, varianta A jen fotka, varianta B fotka s displejem váhy.
- **Jen fotka:** průměrná chyba 61 g na nádobu (26 % součtu; 95% bootstrap interval 31–95 g). Do ±10 g jen 4 z 12, do ±10 % jen 1 z 12 (Wilsonův 95% interval 1–35 %).
- **Slajd 7 (do ±10 %, u malých zbytků aspoň ±10 g):** jen fotka 4 z 12 = 33 %.
- **Pro srovnání:** odhad od oka sester sedí do ±10 % u 28 % podnosů (Favaretto 2026, Padova). Je to jiný vzorek (podnosy pacientů proti nádobám v kuchyni) a jiný úkol, s 12 nádobami se od 28 % statisticky neliší. Závěr je jen ten, že ani oko, ani samotná fotka gramy spolehlivě netrefí, proto Dosyta váží.
- **Co test neověřuje:** test se modelu ptal na celkové gramy v nádobě. Aplikace se ptá na díl každé složky, který zbyl (`POKYN` v `server.py`), a gramy dává váha. Přesnost rozdělení na složky tenhle test neměří.
- **S váhou:** celkové gramy přesně u 12 z 12. Váha je referenční standard, takže tohle je očekávané. Přínos fotky je rozdělení na složky.
- **Po složkách (měření týmu, slajd 7):** fotka + váha bez 3D kamery 80 % složek do ±10 %. S 3D kamerou čekáme 90 %, to je odhad, ověří pilot.
- Proč samotná fotka nestačí: u nádoby s 338 g jídla odhadla 480 g, protože se drží porce z jídelníčku.
- Přepočet z uložených výsledků: [docs/HODNOCENI.md](docs/HODNOCENI.md), oddíl „Jak si to ověřit“.

**Co je měřené a co je ukázka**
- Měřené: 12 nádob proti váze, jídelníček oběda 23. 11., fotky jídla a vážení z FNUSA ([podklady/fotky-fnusa/](podklady/fotky-fnusa/)). Fotky prostředí nemocnice v repu nejsou.
- Ukázka: pacienti, jejich týdenní průběhy, rozpis surovin smíšených jídel, 3D talíř s 108 g, karta NIS na slajdech. V aplikaci mají štítek „Ukázková data“, smyšlení pacienti ve FHIR `meta.tag` `ukazkova-data`.

**Omezení**
- Rozdělení zbytků na složky jsme proti váze neověřili. Ověří to pilot.
- Test je na 12 nádobách z jednoho dne, ne na denním provozu oddělení.
- Naložené gramy bereme z jídelníčku. Ten se v testu lišil od skutečné porce až o třetinu. Návrh: denně vážené vzorové porce, v pilotu vážit podnos i při výdeji.
- Energie a bílkoviny jsou z receptury, tedy výpočet, ne rozbor.
- Kaše, polévky a omáčky mají nižší jistotu. Jídlo od návštěvy nebo z domova neměříme.
- Hardware stanice není postavený.
- EFFORT dokazuje přínos nutriční podpory, ne přesnějšího měření. Že díky Dosytě přijde podpora dřív, musí ukázat pilot.

**Metodika měření a validace** (osnova podle bodů TRIPOD+AI, ne úplná zpráva)

| Bod | Dosyta |
|---|---|
| Co odhadujeme | snědené gramy po složkách, energie a bílkoviny na jedno jídlo |
| Vstupy | fotka talíře po jídle, složky a naložené gramy z jídelníčku, gramy zbytků z váhy |
| Model | `claude-opus-5-5` bez dotrénování, výstup jako JSON schéma. Vrací jen díl, který zbyl, a jistotu. Fúze a výpočty jsou deterministický kód. |
| Referenční standard | kuchyňská váha |
| Vzorek | 12 nádob, 4 jídla, 1 den, kuchyně FNUSA |
| Výsledek | jen fotka: průměrná absolutní chyba 61 g; s váhou celkové gramy podle reference |
| Neověřeno | přesnost po složkách na větším vzorku a s 3D kamerou (odhad 90 %), podnosy pacientů po jídle, jiná oddělení a jídla |
| Plánovaná validace | pilot: 1 oddělení, 4 týdny, každý den proti váze; chyba po složkách a v energii a bílkovinách, srovnání se zápisem sestry |

**Interpretovatelnost:** fúze je jeden průhledný vzorec: zbytek složky = díl z fotky × naložené gramy × (váha / součet čekaných gramů). Server vrací u každé složky díl z fotky, jistotu, čekané a skutečné gramy a poměr. Doporučení počítají pravidla v [aplikace/app.js](aplikace/app.js), ne jazykový model. U každého je důvod a rozhoduje terapeut.

## 8. Soukromí a bezpečnost
- Do Claude API jde jen fotka jídla a seznam složek z jídelníčku. Nejde kód z lístečku, jméno, údaje pacienta ani gramy z váhy ([aplikace/server.py](aplikace/server.py) `zeptej_se_clauda`).
- Zadavatel Clauda povolil s podmínkou, že ven jde jen fotka jídla. Kdyby nemocnice chtěla všechno u sebe, model se dá vyměnit za lokální (plán).
- Prohlížeč fotku před odesláním překóduje do JPEG (nejvýš 1 568 px), tím odpadnou metadata jako poloha. Obsluha fotí jen talíř. Automatický výřez talíře ve stanici je návrh.
- V provozu kód z lístečku nese jen identifikátor objednávky a s pacientem ho spojí až nemocnice. V ukázce je kód rovnou identifikátor smyšleného pacienta.
- Klíč Claude API je v proměnné `ANTHROPIC_API_KEY` nebo v `.local/anthropic-api-key` (práva 600), mimo git. Online verze žádný klíč nemá. Kontrola `sk-ant-` v repu i v historii: žádný klíč.
- IRIS poslouchá jen na 127.0.0.1. Heslo `_SYSTEM` / `SYS` je výchozí komunitní, jen pro lokální ukázku.
- Server kontroluje velikost a typ fotky a tvar každého záznamu před zápisem do FHIR.
- Pacienti v ukázce jsou smyšlení a mají štítek. Fotky z FNUSA jsou bez lidí a bez polohy.
- Dosyta je podpora rozhodování. Rozhoduje nutriční terapeut nebo lékař. Před rutinním provozem ji musí nemocnice posoudit podle MDR. Třídu netvrdíme.

## 9. Cesta k MVP a pilotu
1. **Pilot (návrh, ne dohoda):** 1 oddělení II. interní kliniky, 4 týdny, každý den proti váze.
2. **Stanice:** jedna v centrální jídelně FNUSA pro celou nemocnici. Kamera, váha s krokem pár gramů, čtečka a malý počítač. Při velkém provozu dvě vedle sebe.
3. **Identifikace podnosu:** pilot se štítkem s čárovým kódem (nový NIS umí tisk štítků, požadavky P.162–165). Robustně trvalý kód na podnosu (NFC nebo laserový QR).
4. **Napojení:** Dosyta → integrační platforma FNUSA (InterSystems) → NIS. Platforma nativně podporuje FHIR R4, proto zapisujeme i R4 `Observation`. Nový NIS od STAPRO (smlouva Tsm/2026/060) má objednávky diet po pacientech (P.1145) a pole snědeno ¼–celá (P.1146).
5. **Co musí pilot ukázat:** chybu po složkách proti váze, čas na podnos a jestli nutriční podpora přijde dřív.
6. **Dál:** další nemocnice přes FHIR bez psaní napojení na míru, domovy pro seniory. Pro školní jídelny chystáme stejný princip v samostatném projektu Dojezeno (pilot od prosince 2026).

Podklady: [podklady/PRIPRAVA-PROSECKY.md](podklady/PRIPRAVA-PROSECKY.md).

## 10. Tým
Ondřej Novotný, Jan Chrastecký, Daniel Piech.

## 11. Struktura repa
| Cesta | Co je to |
|---|---|
| [README.md](README.md), [docs/HODNOCENI.md](docs/HODNOCENI.md), [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md), [AGENTS.md](AGENTS.md) | pro hodnotitele: přehled, kritéria s důkazy, architektura, návod pro AI |
| [aplikace/](aplikace/) | webová aplikace a server (`server.py`), návod v [aplikace/README.md](aplikace/README.md) |
| [integrace/](integrace/) | napojení na InterSystems IRIS for Health FHIR: Docker, mapování, nahrání pacientů, test, návod v [integrace/README.md](integrace/README.md) |
| [APLIKACE.md](APLIKACE.md) | jak vzniká číslo, stanice, co když něco nesedí, kdo co vidí, pravidla |
| [KOSTRA-PREZENTACE.md](KOSTRA-PREZENTACE.md) | příběh pitche, čísla se zdroji, připravené odpovědi na otázky |
| [DUSEVNI-VLASTNICTVI.md](DUSEVNI-VLASTNICTVI.md) | co je předem existující a co vzniklo na hackathonu |
| [podklady/test-api/](podklady/test-api/) | test přesnosti přes Claude API (12 nádob) |
| [podklady/PRIPRAVA-PROSECKY.md](podklady/PRIPRAVA-PROSECKY.md) | ověřená fakta o kuchyni FNUSA, novém NIS a platformě InterSystems |
| [podklady/fotky-fnusa/](podklady/fotky-fnusa/), [podklady/fotky-oddeleni/](podklady/fotky-oddeleni/) | fotky z FNUSA: podnosy, talíře, vážení (fotky pokojů a kuchyně má jen tým, v repu nejsou) |
| [podklady/](podklady/) | 3D zdroje (`3d/`), nástroje k měření (`sobota/`); zadání výzvy (`.pptx`) v repu není |
| [prezentace/v3/](prezentace/v3/) | **pitch deck do finále**, návod v [prezentace/v3/README.md](prezentace/v3/README.md) |
| [VIZUALY.md](VIZUALY.md) | interní zadání vizuálů pro tým |
| [prezentace/index.html](prezentace/index.html), `prezentace/Dojezeno - Hack jak Brno (MVP).pdf` | archiv: první verze prezentace (v1), neupravuje se |
| [prezentace/v2/](prezentace/v2/) | archiv: druhá verze prezentace, neupravuje se |

## 12. Licence a duševní vlastnictví
Co je předem existující (projekt Dojezeno, prezentační kostra ze Světla na míru) a co vzniklo na Hack jak Brno 2026: [DUSEVNI-VLASTNICTVI.md](DUSEVNI-VLASTNICTVI.md). Pořadatel má k výstupům výzvy nevýhradní licenci podle smlouvy, práva zůstávají autorům.

Cizí součásti: three.js (MIT, [licence](aplikace/vendor/three-0.160.0/LICENSE)), písmo DSEG (OFL, [licence](aplikace/fonts/DSEG-LICENSE.txt)), písmo Inter (OFL, [licence](prezentace/v3/pisma/Inter-LICENCE.txt)), Claude API od Anthropic (služba, ne součást kódu), InterSystems IRIS for Health Community (image `intersystemsdc/irishealth-community`).
