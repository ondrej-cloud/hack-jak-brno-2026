# Dosyta · napojení na NIS přes InterSystems IRIS for Health (FHIR)

Když stanice v jídelně uloží jídlo k pacientovi, server Dosyty ho hned zapíše do FHIR serveru **InterSystems IRIS for Health** jako **R4 Observation** a navíc jako **R5 NutritionIntake**. Záložka **NIS (napojení)** v aplikaci čte záznam živě z IRIS, stejně jako by ho četl nemocniční systém. Pole „snědeno ¼ · ½ · ¾ · celá“ z požadavku P.1146 nového NIS FNUSA vyplní Dosyta. Vedle něj ukáže změřené procento, energii a bílkoviny.

Celé to běží lokálně: IRIS v Dockeru, server Dosyty v Pythonu (jen standardní knihovna). Pacienti jsou smyšlení.

**Ověřeno 29. 11. 2026** na InterSystems IRIS for Health Community 2026.1 (Build 235U, Health 10.1.0, arm64): FHIR R4 4.0.1 i R5 5.0.0 běží, `test_fhir.py` prošel (7 testů), uložení na stanici je v IRIS za 0,2–0,6 s a druhé okno NIS ho ukáže samo do 5 s.

## Architektura

```
 Stanice v jídelně / telefon        Server Dosyty                    InterSystems IRIS for Health        „NIS“
 (prohlížeč, aplikace/app.js)       (aplikace/server.py)             (Docker, integrace/iris/)           (záložka NIS v aplikaci)

 fotka talíře ── POST /api/analyza ──► Claude API (jen fotka jídla, nic o pacientovi)

 Uložit k pacientovi                 mapování                         /fhir/r4
 (kód z lístečku + čísla,  ── POST ──► integrace/dosyta_fhir.py ─PUT──► Patient, Encounter,
  bez fotky)    /api/fhir/zapis                                        Observation (jídlo, hmotnost)
                                                                 ─PUT──► /fhir/r5
                                                                        Patient, NutritionIntake

                                     GET /api/fhir/pacient/<kód> ◄─GET── Observation?subject=…&code=…  ◄── karta pacienta,
                                     GET /api/fhir/r4/<Typ>/<id>  (proxy, jen čtení)                      obnova každých 5 s
```

- **Prohlížeč s IRIS nemluví přímo.** Server Dosyty je proxy: prohlížeč nemá CORS problém a heslo k FHIR serveru zůstává na serveru. Proxy jen čte a pouští jen typy Patient, Encounter, Observation a NutritionIntake.
- **Do IRIS jde kód z lístečku a čísla z měření**, nikdy fotka. Do Clauda jde jen fotka jídla.
- **Zápis je opakovatelný.** Každé jídlo má identifikátor `urn:dosyta:zaznam|<kód>-<den>-<chod>`. Když sestra jídlo opraví a uloží znovu, vznikne nová verze stejného Observation, ne duplikát.
- **Když IRIS neběží**, jídlo se uloží v prohlížeči a čeká. Zapíše se samo, až obrazovka NIS uvidí spojení.

## Proč FHIR a proč IRIS
- **FNUSA už na InterSystems je.** Integrační platforma eHealth (sběrnice, index pacientů, FHIR server) běží na InterSystems HealthShare a IRIS for Health (smlouva Tsm/2025/650/Lt). Nový NIS se napojuje přes ni. Dosyta tedy mluví jazykem, kterým nemocnice už mluví: Dosyta → integrační platforma (InterSystems) → NIS.
- **FHIR je standard.** Záznam nese pacienta, čas, jednotky (UCUM) a původ. Stejný zápis jde použít v další nemocnici bez zakázkového rozhraní.
- **IRIS for Health Community** je zdarma v Dockeru a FHIR server se nastaví skriptem. Postupujeme podle šablony [`intersystems-community/iris-fhir-template`](https://github.com/intersystems-community/iris-fhir-template), kterou doporučil workshop InterSystems na Hack jak Brno (předkonfigurovaná autentizace, „keep it simple“).

## R4, nebo R5: rozhodnutí
- **NIS čte R4 Observation.** Sběrnice FNUSA podle smlouvy nativně podporuje FHIR STU3 a R4. Zdroj pro příjem stravy (NutritionIntake) ale existuje až v R5. Observation s kategorií výživa je v R4 nejbližší standardní cesta a sběrnice ji přijme beze změny.
- **Totéž jídlo zapisujeme i jako R5 NutritionIntake** do druhého endpointu na stejném IRIS (`/fhir/r5`). IRIS for Health umí R5, takže je to zadarmo a ukazuje cílový stav, až sběrnice R5 podpoří. R5 zápis je navíc: když selže, R4 platí.
- Odpověď porotě: „Posíláme R4 Observation, protože to sběrnice FNUSA umí dnes. Stejná data zapisujeme i jako R5 NutritionIntake. Oba záznamy spojuje jeden identifikátor.“

## Mapování

### Pacient (seed skript, smyšlení pacienti z `aplikace/data.js`)
| FHIR R4 | Hodnota |
|---|---|
| `Patient.identifier` | `urn:dosyta:listecek` = kód z lístečku (např. `4127`) |
| `Patient.name`, `birthDate` | jméno a rok narození z věku, `meta.tag` = ukázková data |
| `Encounter` | probíhající hospitalizace, `location` = „Interna · oddělení B · pokoj 12“ |
| `Observation` hmotnost | LOINC 29463-7 (Body weight) v kg. NIS z ní počítá cíl: 27 kcal/kg, 1 g bílkovin/kg (stejné pravidlo jako aplikace) |

### Jídlo → R4 Observation a pole P.1146
| Prvek Observation | Co v něm je | V NIS (P.1146) |
|---|---|---|
| `identifier` | `urn:dosyta:zaznam` = `<kód>-<den>-<chod>` | jeden záznam na jídlo, oprava = nová verze |
| `status` | `final`, nebo `preliminary`, když se fotka a váha rozcházejí | štítek „ke kontrole“ |
| `category` / `code` | výživa · „Snědeno z porce“ (`urn:dosyta:kod|snedeno-porce`) | ošetřovatelský záznam, příjem stravy |
| `subject`, `encounter` | Patient a Encounter z IRIS | hlavička pacienta |
| `effectiveDateTime` / `issued` | čas jídla podle rozpisu oddělení / kdy stanice zapsala | |
| `valueQuantity` | **% snědené energie porce** (UCUM `%`) | **přesné číslo místo odhadu ¼–celá** |
| `component` p1146 | ¼ · ½ · ¾ · celá porce, změřené % zaokrouhlené na nejbližší čtvrtinu (pod 12,5 % „méně než ¼“) | **přesně pole P.1146**, NIS ho může vyplnit beze změny |
| `component` energie a bílkoviny | snědeno a v porci, kcal a g | dnes NIS energii odhaduje z čtvrtin přes KREDIT, tady je změřená |
| `component` zbytky | gramy zbytků z váhy | |
| `component` chod, jídlo | oběd, název z jídelníčku | |
| `component` po složkách | `valueRatio`: snědeno g / naloženo g (maso 78 g ze 150 g) | „nechává maso“ |
| `method`, `device`, `performer`, `note` | fotka + váha, stanice v jídelně, souhrn větou | odkud číslo je |

### Totéž jídlo → R5 NutritionIntake
`consumedItem` po složkách (`nutritionProduct`, snědené gramy, `notConsumed`), `ingredientLabel` energie a bílkoviny, `occurrenceDateTime`, `recorded`, `performer`, `note`, stejný `identifier`.

Kódy jsou zatím lokální (`urn:dosyta:…`). Pro ostrý provoz se s nemocnicí dohodnou kódy LOINC nebo SNOMED CT a profil. Číselník kategorií Observation v HL7 kategorii pro výživu nemá, proto vlastní kategorie.

## Jak spustit
```
integrace/spust-iris.sh          # Docker → sestaví a spustí IRIS, počká na FHIR, nahraje 7 smyšlených pacientů a ukázkový oběd 4127
python3 aplikace/server.py       # http://localhost:8787 · záložka NIS: http://localhost:8787/#/nis/4127
```
Poprvé se stahuje image `intersystemsdc/irishealth-community` (1,6 GB staženo, asi 4 GB na disku) a při sestavení se instaluje FHIR server: namespace asi 1,5 min, R4 2 min, R5 2,5 min, export image 2 min. Když image už je sestavený, spuštění i s nahráním pacientů trvá asi minutu. Když Docker Desktop neběží, skript ho spustí.

| Co | Adresa |
|---|---|
| FHIR R4 (čte NIS) | http://localhost:32783/fhir/r4/metadata |
| FHIR R5 (NutritionIntake) | http://localhost:32783/fhir/r5/metadata |
| Portál IRIS | http://localhost:32783/csp/sys/UtilHome.csp |
| Přihlášení | `_SYSTEM` / `SYS` (výchozí komunitní image) |
| Aplikace | http://localhost:8787 |

Porty IRIS jsou jen na tomto počítači (`127.0.0.1`). Tablet ve stejné síti (`server.py --sit`) mluví se serverem Dosyty, ne s IRIS.

Ruční kontrola:
```
curl -u _SYSTEM:SYS http://localhost:32783/fhir/r4/metadata
curl -u _SYSTEM:SYS 'http://localhost:32783/fhir/r4/Observation?code=urn:dosyta:kod|snedeno-porce'
```

Ostatní:
```
python3 integrace/nahraj-pacienty.py              # pacienty a ukázkový oběd znovu (opakovatelné, existující se jen aktualizují)
python3 integrace/nahraj-pacienty.py --bez-obeda  # jen pacienti, karta NIS začne prázdná
python3 integrace/nahraj-pacienty.py --smazat     # smazat všechno, co Dosyta do IRIS zapsala
integrace/spust-iris.sh zastav                    # zastavit kontejner (data zůstanou)
integrace/spust-iris.sh smaz                      # smazat kontejner (příště načisto, pacienti se nahrají znovu)
```

## Jak předvést tok
1. Otevři dvě okna: **Stanice** (http://localhost:8787/#/stanice, klidně na tabletu přes `--sit`) a **NIS** (http://localhost:8787/#/nis/4127). Karta už ukazuje ukázkový oběd ze seed skriptu. Uložení oběda 4127 na Stanici 29. 11. ho přepíše novou verzí a NIS ji zvýrazní. Prázdnou kartu dá `nahraj-pacienty.py --smazat` a pak `--bez-obeda`.
2. Na Stanici: **Fotka + váha** → Další → **Uložit k pacientovi**. Hláška: „Uloženo k pacientovi 4127 · v IRIS FHIR jako Observation/…“.
3. Okno NIS se samo obnoví (každých 5 s): nahoře „Připojeno k IRIS FHIR · R4 4.0.1 · N záznamů“, v ošetřovatelském záznamu je vybraná čtvrtina, změřené %, kcal a bílkoviny a zdroj „IRIS FHIR · Observation/…“.
4. **FHIR JSON** ukáže surový resource přímo z IRIS, **R5 NutritionIntake** totéž jídlo v R5.
5. Ruční snímání (telefon) funguje stejně: Stanice → ručně vyfotit talíř → Analyzovat → lísteček → Uložit k pacientovi.

## Jak otestovat
```
python3 integrace/test_fhir.py
```
Jen standardní knihovna (`unittest`), potřebuje běžící IRIS. Test:
1. ověří mapování bez serveru (čtvrtiny P.1146, čísla v Observation a zpět, odmítnutí nesmyslného záznamu),
2. zkontroluje metadata R4 (FHIR 4.0.1, Patient, Observation, Encounter),
3. vytvoří testovacího pacienta (kód `TEST-…`), zapíše jídlo (oběd 23. 11., váha 108 g), přečte ho zpět stejným dotazem jako NIS a porovná procenta, kcal, bílkoviny, zbytky, čtvrtinu i gramy po složkách (72 g masa ze 108 g zbytků), v R5 energii v NutritionIntake,
4. zapíše stejné jídlo znovu s jinou váhou: musí vzniknout nová verze téhož Observation, ne druhý záznam,
5. projde celý tok přes server aplikace: `POST /api/fhir/zapis` → `GET /api/fhir/pacient/<kód>` → surový JSON přes proxy,
6. po sobě smaže všechno, co vytvořil. Ukázkoví pacienti a ukázkový oběd zůstanou.

## Bez IRIS
- **Statický web (Netlify):** záložka NIS ukáže „IRIS není připojen · ukázka z prohlížeče“ a data uložená v prohlížeči (a ukázková data). Nic se neposílá. Tlačítko FHIR JSON ukáže, jak by záznam vypadal.
- **Server běží, IRIS ne:** uložení funguje jako dřív, hláška řekne „IRIS nedostupný, zapíše se po připojení“. Po spuštění IRIS se čekající jídla dopíšou při otevření záložky NIS.
- **Napojení úplně vypnout:** `DOSYTA_FHIR_URL=ne python3 aplikace/server.py`.

## Konfigurace
| Proměnná | Výchozí | Význam |
|---|---|---|
| `DOSYTA_FHIR_URL` | `http://localhost:32783/fhir/r4` | FHIR R4 endpoint. `ne` = napojení vypnuté |
| `DOSYTA_FHIR_R5_URL` | stejná adresa s `/r5` | R5 endpoint pro NutritionIntake. `ne` = jen R4 |
| `DOSYTA_FHIR_USER` | `_SYSTEM` | uživatel FHIR serveru |
| `DOSYTA_FHIR_PASS` | `SYS` | heslo (výchozí komunitní, jiné heslo do repa nepatří) |

Proti jinému FHIR serveru (třeba testovací sběrnice) stačí změnit tyto proměnné, kód zůstává.

## Soubory
- `iris/Dockerfile`, `iris/merge.cpf`, `iris/instalace.script`: image z `intersystemsdc/irishealth-community`, při sestavení vytvoří namespace FHIRSERVER a endpointy `/fhir/r4` (hl7.fhir.r4.core 4.0.1) a `/fhir/r5` (hl7.fhir.r5.core 5.0.0), úložiště JsonAdvSQL. Postup ze šablony iris-fhir-template, bez ukázkových pacientů Synthea a bez ZPM.
- `iris/docker-compose.yml`: kontejner `dosyta-iris`, porty 32782 (superserver) a 32783 (web, FHIR).
- `spust-iris.sh`: jedním příkazem Docker, sestavení, čekání na FHIR, pacienti.
- `dosyta_fhir.py`: konfigurace, FHIR klient (urllib), mapování tam a zpět. Používá ho server, seed i test.
- `nahraj-pacienty.py`: pacienti z `aplikace/data.js` do IRIS (R4 Patient, Encounter, hmotnost; R5 Patient) a ukázkový oběd, aby karta NIS nebyla po spuštění prázdná: Jaroslav N. (4127) 29. 11. 2026, stejný příklad jako Stanice → Přehrát (váha 108 g → maso 72 g, brambory 36 g, snědl 69 %, 482 kcal, 24,8 g bílkovin, P.1146 ¾). Čísla počítá `spocitej()` ze serveru, zápis jde přes `zapis_jidla()` jako ze Stanice (R4 Observation + R5 NutritionIntake), se štítkem `meta.tag` `ukazkova-data` a se stejným identifikátorem `4127-2026-11-29-obed`: opakované spuštění i uložení na Stanici vytvoří novou verzi, ne duplikát.
- `test_fhir.py`: test proti běžícímu IRIS.

## Omezení
- **Kódy a profily:** lokální kódy `urn:dosyta:…`, bez validace proti profilu. Před nasazením dohodnout s nemocnicí terminologii (LOINC, SNOMED CT) a profil Observation.
- **Přihlášení:** Basic auth s výchozím heslem komunitní image, bez TLS, jen na localhostu. V nemocnici by zápis šel přes sběrnici s jejím zabezpečením (OAuth 2.0 / SMART Backend Services, TLS).
- **Identita pacienta:** v ukázce je kód z lístečku rovnou identifikátor pacienta. V provozu kód nese jen ID objednávky a pacienta k němu přiřadí nemocnice (index pacientů na sběrnici).
- **Fronta:** když IRIS neběží, čekající záznamy drží prohlížeč (localStorage), ne server. Pro stanici v provozu patří fronta na server, nebo do produkce IRIS Interoperability.
- **Data v kontejneru** nejsou na svazku. `spust-iris.sh smaz` je smaže, seed je opakovatelný.
- **Obrazovka NIS** je náhled, jak by data vypadala v kartě pacienta. Nenapodobuje žádný konkrétní nemocniční systém.
- **Připnutý image:** `iris/Dockerfile` staví z `intersystemsdc/irishealth-community@sha256:833e0f08c78576ea258429e499955f14c477153da64758161cb9e2ddcd6a3677` (IRIS for Health 2026.1.0.235.2com), se kterým je to ověřené. Novější verzi jde zkusit přes `docker compose build --build-arg IMAGE=intersystemsdc/irishealth-community:latest`.
- **Přihlášení u IRIS:** na špatné heslo IRIS vrací 404 „Not Found“, ne 401. Aplikace pak hlásí „FHIR endpoint nenalezen, nebo nesedí přihlášení“. `metadata` je veřejná, data jen s heslem (bez hesla 401).
- **Hesla v image:** šablona odemyká výchozí hesla příkazem po startu kontejneru (`-a …UnExpireUserPasswords`). V IRIS 2026.1 ten příkaz při prvním startu skončil chybou a kontejner se restartoval, proto to dělá `instalace.script` už při sestavení.

## Paměť zvážených podnosů (vektorové vyhledávání v IRIS)

`integrace/pamet_iris.py`: každý podnos zvážený po složkách je v IRIS řádek tabulky `Dosyta.Podnos` s vektorem „co zbylo“
po 8 kategoriích (maso, příloha, zelenina, omáčka, polévka, pečivo, mléčné, ostatní). U nového podnosu IRIS najde
nejpodobnější zvážené podnosy (`VECTOR_COSINE`, index HNSW) a podle jejich skutečných gramů zpřesní, jak se gramy
z váhy rozdělí na složky (fotka vidí plochu, ne hmotnost). Aplikace to ukáže jako návrh v panelu „Paměť zvážených podnosů“
a čísla změní až tlačítko „Použít zpřesnění“. SQL jde přes REST API IRIS (`/api/atelier/v1/USER/action/query`)
se stejnou adresou a přihlášením jako FHIR.

```
python3 integrace/pamet_priprav.py   # tabulka + HNSW, 48 ukázkových podnosů, ověření dotazu, záznam aplikace/pamet-zaznam.json
```

Data v paměti jsou zatím ukázková (`Zdroj = 'ukazka'`) a aplikace je tak označí. V pilotu se paměť plní vážením po složkách.
Statická ukázka (Netlify, bez serveru a IRIS) přehraje skutečnou odpověď IRIS z `aplikace/pamet-zaznam.json` se štítkem
„Záznam skutečného dotazu z IRIS“. Vypnutí: `DOSYTA_PAMET=ne`.
