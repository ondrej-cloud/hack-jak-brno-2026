# Hodnocení podle kritérií: důkazy a jak si je ověřit

U každého kritéria: co Dosyta dělá, důkaz v repu, jak si to ověřit a co zatím chybí. Co v repu není, je označené jako návrh nebo pilot.

Kritéria:
- **Hlavní soutěž Hack jak Brno 2026:** 1. Technologie a provedení, 2. Využitelnost v praxi, 3. Inovativnost; v neděli porota přidává škálovatelnost a demo a prezentaci (úvodní prezentace pořadatele).
- **InterSystems Challenge:** Innovation, Real-world impact, Use of InterSystems technology, Technical coherence (developer.intersystems.com, stránka InterSystems Challenge at Hack jak Brno 2026). Pořadatel hledá: jasně definovaný zdravotnický problém, chytré použití AI nebo HL7 FHIR, dobře navržený datový model a architekturu, realistickou cestu k MVP a jasně vysvětlený dopad.

Zadavatel výzvy, MUDr. Robert Prosecký (II. interní klinika FNUSA), má heslo „Prevence z dat, ne z dojmu.“ Dosyta měří vážením to, co se dnes odhaduje od oka.

## Jak si to ověřit
Všechny příkazy se pouštějí z kořene repa. Python 3.9+ bez instalace knihoven; příkaz D potřebuje Node 18+, body 8 a 9 Docker.

| # | Co ověřuje | Příkaz nebo krok | Čekaný výsledek |
|---|---|---|---|
| 1 | demo běží bez klíče | otevřít https://dosyta-hack-jak-brno.netlify.app/aplikace/ | průvodce Stanice → Pacient → Oddělení, štítek „Ukázková data“ |
| 2 | server lokálně | `python3 aplikace/server.py --ukazka`, pak http://localhost:8787 | stejná aplikace, `GET /api/stav` vrátí `"rezim": "ukazka"` |
| 3 | fúze fotky a váhy | příkaz A níže, nebo `python3 -m unittest aplikace/test_vypocet.py -v` | maso zbylo 72 g, brambory 36 g, poměr 1,2; 13 testů OK (hranice kontroly, váha 0 g, strop porce) |
| 4 | celý výpočet přes API serveru | příkaz B níže (běží server z bodu 2) | snědeno 482 kcal a 24,8 g bílkovin z 695 kcal a 39 g |
| 5 | test přes Claude API | příkaz C níže | jen fotka: průměr 61 g, do ±10 g 4 z 12 |
| 6 | pravidla na ukázkových pacientech | příkaz D níže | např. Jaroslav N.: „Nechává maso 4 dny po sobě“, doporučení „Málo bílkovin“ |
| 7 | mapování na FHIR bez serveru | `python3 integrace/test_fhir.py Mapovani` | 3 testy OK (P.1146, tam a zpět, špatný záznam) |
| 8 | zápis do IRIS a čtení zpět | `integrace/spust-iris.sh`, pak `python3 integrace/test_fhir.py` | testy `Iris` projdou: metadata, zápis a čtení, oprava jako nová verze, tok přes server aplikace |
| 9 | NIS čte z IRIS | po bodě 8 `python3 aplikace/server.py`, http://localhost:8787/#/nis/4127; postup v [integrace/README.md](../integrace/README.md), „Jak předvést tok“ | „Připojeno k IRIS FHIR“, vybraná čtvrtina P.1146, změřené %, kcal a bílkoviny, tlačítko FHIR JSON se surovým resource z IRIS |
| 10 | žádné klíče v repu | `git grep -nE "sk-ant-[A-Za-z0-9_-]{8,}" $(git rev-list --all)` | nic |

**A · fúze fotky a váhy** ([aplikace/server.py](../aplikace/server.py), funkce `spocitej`)
```
DOSYTA_BEZ_VENV=1 python3 -c "
import sys; sys.path.insert(0, 'aplikace'); import server as S
v = S.spocitej([{'id':'maso','nazev':'maso','nalozeno_g':150,'kcal':390,'bilkoviny_g':28},
                {'id':'brambory','nazev':'brambory','nalozeno_g':170,'kcal':122,'bilkoviny_g':4}],
               {'maso':0.4, 'brambory':30/170}, 108)
print([(s['id'], s['zbylo_g']) for s in v['slozky']], v['souhrn']['faktor'])"
```

**B · výpočet přes API serveru** (ukázkový režim, 3D talíř, váha 108 g)
```
curl -s -X POST localhost:8787/api/analyza -H 'Content-Type: application/json' -d '{"jidlo":"pecene","ukazka":"model3d","vaha_g":108,"slozky":[
 {"id":"polevka","nazev":"Polévka","nalozeno_g":200,"kcal":65,"bilkoviny_g":5},
 {"id":"maso","nazev":"Vepřová pečeně","nalozeno_g":150,"kcal":390,"bilkoviny_g":28},
 {"id":"brambory","nazev":"Brambory","nalozeno_g":170,"kcal":122,"bilkoviny_g":4},
 {"id":"kapusta","nazev":"Dušená kapusta","nalozeno_g":150,"kcal":118,"bilkoviny_g":2}]}'
```

**C · přepočet testu přes Claude API z uložených výsledků** ([podklady/test-api/](../podklady/test-api/))
```
cd podklady/test-api && python3 -c "
import json; s = json.load(open('sada.json')); v = json.load(open('vysledky.json'))
e = [abs(v[k]['A']['celkem_g'] - x['pravda_g']) for k, x in s.items()]
b = [abs(v[k]['B']['celkem_g'] - x['pravda_g']) for k, x in s.items()]
print('jen fotka', round(sum(e)/len(e)), 'g, do 10 g', sum(i <= 10 for i in e), 'z', len(e), '| s vahou', sum(b), 'g')"
```
Zopakovat volání API jde skriptem [test_api.py](../podklady/test-api/test_api.py) s vlastním klíčem. Potřebuje složky s fotkami `A/` a `B/`, které v repu nejsou celé. Šest fotek ze sady je v [aplikace/ukazky/](../aplikace/ukazky/).

**D · pravidla na ukázkových pacientech** ([aplikace/app.js](../aplikace/app.js), funkce `vyhodnot`, Node 18+)
```
cd aplikace && node -e "
global.window = {}; require('./data.js'); const A = require('./app.js'), D = window.DOSYTA_DATA, O = A.okno();
for (const p of D.PACIENTI) { const v = A.vyhodnot(A.sestavPacienta(p, O, []));
  console.log(p.id, p.jmeno, '|', v.upozorneni.map(u => u.text).join('; '), '|', v.vzorce.map(x => x.text).join('; '), '|', v.doporuceni.map(d => d.nazev).join('; ')); }"
```

## Hlavní soutěž

Kritéria pořadatele (úvodní prezentace Hack jak Brno 2026):
1. **Technologie a provedení:** jak dobře řešení skutečně funguje a co tým za víkend reálně postavil, včetně práce s technologiemi a daty.
2. **Využitelnost v praxi:** odpovídá výzvě a potřebám uživatele? Dá se reálně nasadit s ohledem na bezpečnost, data, regulaci a integrace?
3. **Inovativnost:** přistupuje tým k problému novým nebo neočividným způsobem a přináší to skutečnou výhodu?

V neděli porota přidává **škálovatelnost** a **demo a prezentaci** (oddíly 4 a 5).

### 1. Technologie a provedení
**Co jsme za víkend postavili a běží**
- **Aplikace Dosyta** (online i lokálně): Stanice (fotka + váha → výsledek po složkách), Oddělení (pacienti podle rizika), Pacient (týden, vzorce, doporučení s důvodem), NIS (karta pacienta, jak ji otevře lékař).
- **Server v Pythonu:** fúze fotky a váhy (`spocitej`), kontroly „zkontroluj koš“ a strop naložené porce, odhad z fotky přes Claude API s výstupem jako JSON schéma (`zeptej_se_clauda`), ukázkový režim bez klíče.
- **InterSystems IRIS for Health** v Dockeru: FHIR R4 `Observation` a R5 `NutritionIntake`, zápis, čtení zpět, oprava jako nová verze. Obrazovka NIS čte kartu pacienta živě z IRIS.
- **Testy:** 13 testů výpočtu bez Dockeru (`aplikace/test_vypocet.py`), 7 testů FHIR (3 bez serveru, 4 proti IRIS včetně celého toku přes server).
- **3D návrh stanice** v jídelně a prezentace.

**Práce s daty**
- **Měření v kuchyni FNUSA 28. 11.:** 12 nádob s jídlem proti kuchyňské váze, odhad přes Claude API ([podklady/test-api/](../podklady/test-api/), metodika níže).
- **Jídelníček FNUSA:** oběd dieta 3 z 23. 11. (695 kcal, 39 g bílkovin, maso 28 g). Z receptur se dopočítá energie a bílkoviny snědeného.
- **Ukázková data jsou oddělená:** smyšlení pacienti mají v aplikaci štítek „Ukázková data“, ve FHIR `meta.tag` `ukazkova-data`. Karta NIS na slajdech je simulace bez loga a názvu dodavatele.
- **Každé číslo má zdroj:** [KOSTRA-PREZENTACE.md](../KOSTRA-PREZENTACE.md), oddíly „Zdroje čísel“ a „Zdroje k datům“. Žádné vlastní přepočty na peníze, kila ani zachráněné životy.

**Jak dobře to funguje**
- Samotná fotka: průměrná chyba 61 g na nádobu (26 %), do ±10 % jen 1 z 12. Proto gramy dává váha.
- S váhou jsou celkové gramy dané váhou. Po složkách: v měření týmu fotka + váha bez 3D kamery 80 % složek do ±10 %, s 3D kamerou čekáme 90 % (odhad, ověří pilot).
- Nic se tiše nehádá: když fotka a váha nesedí, záznam jde ke kontrole (`status: preliminary`). Nejasné jídlo se u pacienta ukáže jako neznámé, ne jako nula ([APLIKACE.md](../APLIKACE.md), „Když něco nesedí“).

**Ověření:** tabulka „Jak si to ověřit“ nahoře (body 1–9).

**Co chybí:** hardware stanice (čtečka, 3D kamera, podlahová váha) je návrh. Čas na podnos v provozu jsme nezměřili.

### 2. Využitelnost v praxi
**Odpovídá výzvě** „Kolik toho pacient snědl“ (FNUSA, II. interní klinika)
- U každého jídla dá snědené gramy po složkách, energii a bílkoviny, proti dennímu cíli pacienta. Cíl, dokud ho nenastaví terapeut: 27 kcal a 1 g bílkovin na kilo (ESPEN, Gomes 2018).
- Upozornění: „podruhé pod polovinou porce“ (zadání FNUSA), „5. den pod 75 % cíle → nutriční terapeut“ (protokol EFFORT), náhlý propad proti vlastnímu průměru.
- Vzorce z talířů („nechává maso“, „pokaždé nechá stejné jídlo“, „sipping nedopíjí“) a doporučení s důvodem podle tabulky v [APLIKACE.md](../APLIKACE.md). Rozhoduje terapeut.
- Příklad z dema: oběd 695 kcal a 39 g bílkovin, zbytky 108 g. Snědeno 482 kcal (69 %, v poli P.1146 „¾“), ale bílkovin jen 24,8 g (64 %), protože zbylo maso. Odhad po čtvrtinách tohle neukáže.

**Potřeby uživatelů**
- **Sestra:** odnese podnos jako dnes, nic nepíše.
- **Obsluha v jídelně:** podnos projede stanicí (sken a fotka), zbytky seškrábne do koše na váze. Chyby obsluhy hlídá stanice: váha bez skenu → „naskenuj podnos“, velký rozdíl → „zkontroluj koš“, chybí lísteček → „nepřiřazeno“.
- **Nejistá složka** (kaše, polévka): oprava po čtvrtinách jedním klepnutím, bez nového volání modelu (`/api/prepocet`).
- **Nutriční terapeut:** oddělení seřazené podle rizika, u pacienta jedno číslo a důvod.
- **Lékař:** v kartě pacienta v NIS, záložka Sledování nutrice, kterou už zná.
- **Kuchyně:** co se vrací podle jídel a složek, bez jmen (návrh obrazovky v [APLIKACE.md](../APLIKACE.md)).

**Bezpečnost**
- Do Claude API jde jen fotka jídla a seznam složek z jídelníčku. Nejde kód z lístečku, jméno ani údaje pacienta (`zeptej_se_clauda`). Model se dá vyměnit za lokální, kdyby nemocnice chtěla všechno u sebe.
- Klíč API mimo git (proměnná nebo `.local/`, práva 600), online verze žádný klíč nemá. IRIS poslouchá jen na 127.0.0.1.
- Server kontroluje velikost a typ fotky a tvar každého záznamu před zápisem do FHIR (`over_zaznam`).

**Data (GDPR)**
- Kód na lístečku nese jen identifikátor objednávky. S pacientem ho spojí až server nemocnice, ven nejde.
- Data o příjmu zůstávají v nemocnici: v IRIS a v NIS. Prohlížeč fotku před odesláním překóduje, tím odpadnou metadata jako poloha.
- Před pilotem: posouzení vlivu (DPIA) a smlouva o zpracování s poskytovatelem modelu, nebo lokální model.

**Regulace**
- Dosyta je podpora rozhodování: ukáže čísla a důvod, rozhoduje nutriční terapeut nebo lékař. U každého výsledku je vidět, odkud je (fotka, váha, jistota modelu, ruční oprava).
- Upozornění a doporučení v rutinním provozu musí nemocnice předem posoudit podle MDR. Třídu netvrdíme.
- Pilot proti váze (měření přesnosti, bez vlivu na léčbu) se dá udělat před tímto posouzením.

**Integrace**
- Výstup je standardní FHIR: R4 `Observation` pro dnešní integrační sběrnici FNUSA (InterSystems) a R5 `NutritionIntake`.
- Záznam nese čtvrtinu pro pole P.1146 nového NIS FNUSA („snědeno ¼–celá“), vedle ní přesná procenta a gramy po složkách.
- Štítek s čárovým kódem umí tisknout nový NIS (požadavky P.162–165). Fakta: [podklady/PRIPRAVA-PROSECKY.md](../podklady/PRIPRAVA-PROSECKY.md).

**Co chybí:** export pro screening NRS 2002 a kritérium GLIM (plán). Přínos pro pacienty musí ukázat pilot.

### 3. Inovativnost
**Neočividný přístup**
- **Neodhadujeme gramy, vážíme je.** Váha zbytků dá gramy, fotka jen poměr složek. U Nutrai, Skeal, Trayvisor/TrayHealth a Nuvilab jsme fyzické vážení zbytků nenašli, gramy odhadují z fotky nebo 3D objemu (údaje z webů firem, nezávisle neověřené).
- **Stanice tam, kde se dnes škrábe.** Všechny podnosy FNUSA se vracejí do jedné centrální jídelny. Jedna stanice obslouží celou nemocnici a na oddělení nepřibude žádná práce.
- **Nehádáme, co je na talíři.** Složení a naložené gramy známe z jídelníčku. Model odhaduje jen díl, který zbyl.
- **Výsledek do pole, které NIS už má** (P.1146), a vedle přesná čísla po složkách.

**Skutečná výhoda**
- Po složkách je vidět, co dnešní zápis skryje: „½“ může znamenat jen 28 % bílkovin, když zůstane maso.
- Sestra nepíše nic, lékař to vidí tam, kde pracuje.
- Návrh jídla, které pacient opravdu sní: z nabídky vybere jídla bez toho, co nechává, s nejvyšším čekaným příjmem bílkovin (`navrhJidelnicku`, nabídka v ukázce je ukázková).

**Co netvrdíme:** že jsme první, přesnější nebo levnější než konkurence. Jejich ceny ani nezávislé ověření přesnosti neznáme.

### 4. Škálovatelnost (nedělní porota)
- **Jedna nemocnice:** jedna stanice v centrální jídelně pro celou FNUSA, asi 600 porcí pro pacienty denně (fnusa.cz 2025). Při špičce dvě vedle sebe.
- **Další nemocnice:** výstup je standardní FHIR, napojí se přes integrační platformu bez programování na míru. Mění se jen jídelníček a receptury.
- **Bez stanice:** tam, kde centrální jídelna není, stačí telefon (fotka a volitelně váha) s menší přesností.
- **Zpřesňuje se provozem:** každý zvážený podnos je kontrola i trénovací příklad. Návrh: vektorové vyhledávání v IRIS jako paměť zvážených podnosů ([slajd 93](../prezentace/v3/slajdy/93-z-iris.html)), zatím nepostavené.
- **Další provozy:** domovy pro seniory, kde se příjem taky odhaduje od oka.

### 5. Demo a prezentace
- **Demo online:** https://dosyta-hack-jak-brno.netlify.app/aplikace/ (statický web, ukázkový režim v prohlížeči, bez klíče).
- **Lokálně s IRIS:** `integrace/spust-iris.sh`, pak `python3 aplikace/server.py` a http://localhost:8787/#/nis/4127. Uložení podnosu na Stanici se do pár sekund objeví v kartě pacienta v NIS.
- **S Claude API:** skutečný odhad z vlastní fotky (`claude-opus-5-5`).
- **Prezentace:** https://dosyta-hack-jak-brno.netlify.app/prezentace/v3/ (zdroj v [prezentace/v3/](../prezentace/v3/)), 3D linka v jídelně a karta NIS.

**Důkaz:** [aplikace/README.md](../aplikace/README.md), [integrace/README.md](../integrace/README.md) („Jak předvést tok“), body 1–9 v tabulce „Jak si to ověřit“.

## InterSystems Challenge

### Innovation
- AI dělá jen to, co váha neumí: poměr složek na talíři. Gramy dává váha, výpočty a doporučení deterministická pravidla.
- Výsledek míří přes FHIR rovnou do ošetřovatelského pole P.1146 (komponenta `p1146` v `Observation`), místo odhadu od oka.
- Návrh: vektorové vyhledávání v IRIS jako paměť zvážených podnosů (k nové fotce najde podobné zvážené vzory). Není postavené ([slajd 93](../prezentace/v3/slajdy/93-z-iris.html)).

### Real-world impact
- Jasný problém: odhad od oka sedí s váhou v 61 % a nikdo ho nepřevede na energii a bílkoviny (Favaretto 2026).
- FNUSA má integrační platformu (sběrnice, index pacientů, FHIR server) na InterSystems HealthShare a IRIS for Health (smlouva Tsm/2025/650/Lt). Nový NIS se napojuje přes ni.
- Rozsah: jedna stanice pro celou FNUSA, asi 600 porcí pro pacienty denně.
- Zdroj: [podklady/PRIPRAVA-PROSECKY.md](../podklady/PRIPRAVA-PROSECKY.md).

### Use of InterSystems technology
- InterSystems IRIS for Health Community v Dockeru, FHIR server se dvěma endpointy: `/fhir/r4` (4.0.1) a `/fhir/r5` (5.0.0) ([integrace/iris/](../integrace/iris/)).
- Zápis: R4 `Observation` (čte NIS) a R5 `NutritionIntake` (cílový zdroj pro příjem stravy). Seed: `Patient`, `Encounter`, `Observation` hmotnosti.
- Čtení: NIS hledá `Observation?subject=…&code=urn:dosyta:kod|snedeno-porce`.
- Proč R4 i R5: sběrnice FNUSA podle smlouvy nativně podporuje STU3 a R4, `NutritionIntake` existuje až v R5.
- Kód: [integrace/dosyta_fhir.py](../integrace/dosyta_fhir.py), [integrace/nahraj-pacienty.py](../integrace/nahraj-pacienty.py), [integrace/spust-iris.sh](../integrace/spust-iris.sh). Návod a mapování: [integrace/README.md](../integrace/README.md).

### Technical coherence
- Jeden výpočet: `spocitej` v [server.py](../aplikace/server.py) a stejný v [app.js](../aplikace/app.js) (offline režim).
- Jeden identifikátor záznamu `urn:dosyta:zaznam|<kód>-<den>-<chod>`. Zápis je upsert: oprava vytvoří novou verzi téhož resource, ne duplikát (`test_3_oprava_je_nova_verze`).
- Kontrola vstupu před zápisem (`over_zaznam`): rozsahy čísel, snědeno nesmí být víc než naloženo.
- Když IRIS neběží, aplikace záznam podrží a dozapíše ho, až spojení bude (`dozapisCekajici` v app.js).
- Architektura a mapování: [docs/ARCHITEKTURA.md](ARCHITEKTURA.md).

### Co pořadatel hledá
| Bod | Kde |
|---|---|
| jasně definovaný zdravotnický problém | [README.md](../README.md), oddíl 2 |
| chytré použití AI nebo HL7 FHIR | model jen na poměr složek ([server.py](../aplikace/server.py) `zeptej_se_clauda`); FHIR R4 a R5 ([dosyta_fhir.py](../integrace/dosyta_fhir.py)) |
| datový model a architektura | [docs/ARCHITEKTURA.md](ARCHITEKTURA.md) |
| realistická cesta k MVP | [README.md](../README.md), oddíl 9 |
| jasně vysvětlený dopad | [README.md](../README.md), oddíly 2 a 7 |

## Metodika měření a validace
Osnova podle bodů TRIPOD+AI. Není to úplná zpráva podle TRIPOD+AI, je to popis toho, co jsme změřili a co ověří pilot.

| Bod | Dosyta |
|---|---|
| Účel | podpora rozhodování: kolik pacient snědl po složkách, energie a bílkoviny. Nerozhoduje o léčbě. |
| Data | 12 nádob s jídlem z kuchyně FNUSA, 28. 11. 2026: polévka, frikasé se špeclemi, špecle, rizoto, od plné po skoro prázdnou ([sada.json](../podklady/test-api/sada.json)) |
| Referenční standard | kuchyňská váha: displej minus hmotnost prázdné nádoby (`pravda_g`) |
| Model | `claude-opus-5-5`, bez dotrénování, effort medium, výstup jako JSON schéma ([test_api.py](../podklady/test-api/test_api.py)) |
| Vstup modelu | fotka a popis jídla z jídelníčku. Varianta A jen fotka. Varianta B fotka s displejem váhy a hmotností nádoby. |
| Rozdíl proti aplikaci | test se ptal na celkové gramy v nádobě. Aplikace se ptá na díl každé složky, který zbyl (`POKYN` v [server.py](../aplikace/server.py)), a gramy bere z váhy. Test proto ukazuje, proč samotná fotka nestačí, ne přesnost rozdělení na složky. |
| Výstup | celkové gramy a gramy po složkách ([vysledky.json](../podklady/test-api/vysledky.json)) |
| Velikost vzorku | 12 nádob, 4 jídla, 1 den, 1 kuchyně. Malý vzorek, bez intervalů spolehlivosti. |
| Výkon, jen fotka | průměrná absolutní chyba 61 g na nádobu (26 % součtu, 95% bootstrap interval 31–95 g). Do ±10 g 4 z 12, do ±10 % 1 z 12 (Wilsonův 95% interval 1–35 %; od oka v Padově 28 %, jiný vzorek, statisticky se neliší). Největší chyba 192 g (špecle: 292 g, odhad 100 g). |
| Výkon, s váhou | celkové gramy u 12 z 12 podle reference. Model v testu přečetl displej. V aplikaci gramy přicházejí z váhy jako číslo a fúzi počítá kód. |
| Systematická chyba | fotka se drží porce z jídelníčku: 338 g jídla odhadla na 480 g |
| Neověřeno | přesnost po složkách na větším vzorku a s 3D kamerou (odhad 90 %), podnosy pacientů po jídle, další jídla a oddělení, čas na podnos |
| Plánovaná validace | pilot: 1 oddělení II. interní kliniky, 4 týdny, každý den proti váze. Měřit chybu snědeného po složkách a v energii a bílkovinách, srovnat se zápisem sestry (P.1146) na stejných podnosech. Přesnější varianta: vážit celý podnos při výdeji i při vracení. Výsledky reportovat podle TRIPOD+AI. |

## Interpretovatelnost
- **Fúze je jeden vzorec:** zbytek složky = díl z fotky × naložené gramy × (váha / součet čekaných gramů). Žádná černá skříňka nad váhou.
- **U každé složky je vidět:** díl z fotky, jistota modelu, čekané gramy, skutečné gramy a poměr (`podil_zbylo_foto`, `jistota`, `cekano_g`, `zbylo_g`, `faktor` ve výstupu `/api/analyza`).
- **Ve FHIR je původ čísla:** `method` („Fotka talíře (podíl složek) a váha zbytků“) a věta v `note` („Zbytky z váhy 108 g, složení z fotky.“). Záznam ke kontrole má `status: preliminary`.
- **Doporučení počítají pravidla, ne model** ([app.js](../aplikace/app.js) `vyhodnot`). U každého je důvod, např. „Maso nechává 4 dny po sobě, přílohu sní.“ Rozhoduje terapeut.
- **Model nevidí pacienta.** Dostane jen fotku jídla a seznam složek. Nemůže tedy „vědět“ nic o pacientovi.

## Otázky „Chci to zítra na oddělení?“
Šablona hodnocení výzev Hack jak Brno klade tyto otázky. Přenesené na Dosytu:

1. **Kde si je AI nejistá a jak to ukáže?** Model u každé složky vrací jistotu (vysoká, střední, nízká). Složka s nízkou jistotou je v aplikaci označená „nejisté“ a oprava po čtvrtinách se otevře sama. Rozpor fotky a váhy jde ke kontrole.
2. **Jak se jedním klepnutím opraví výsledek a proč?** Oprava po čtvrtinách přepočítá výsledek bez nového volání modelu a složka dostane štítek „opraveno ručně“. Když se záznam uloží znovu, vznikne v IRIS nová verze téhož resource a předchozí zůstane v historii.
3. **Jak vypadá pacient, když není čas číst?** Oddělení seřazené podle rizika, u pacienta jedno číslo, kolik dní je pod 75 % cíle, a jeden návrh s důvodem.
