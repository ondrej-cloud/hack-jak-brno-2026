# Architektura, tok dat a FHIR mapování

Popisuje stav kódu v [aplikace/](../aplikace/) a [integrace/](../integrace/). Co je jen návrh, je tak označené. Návod k napojení na IRIS, předvedení toku a rozhodnutí R4 nebo R5: [integrace/README.md](../integrace/README.md).

## Komponenty
| Komponenta | Co dělá | Kód | Stav |
|---|---|---|---|
| Stanice v jídelně | čtečka kódu z lístečku, kamera nad podnosem, koš na podlahové váze | návrh v [APLIKACE.md](../APLIKACE.md), 3D model v [aplikace/stanice3d.js](../aplikace/stanice3d.js) | hardware nepostavený; v ukázce tablet nebo telefon a gramy zadané ručně |
| Aplikace (prohlížeč) | snímání, přehled oddělení, detail pacienta, obrazovka NIS; pravidla a doporučení | [aplikace/index.html](../aplikace/index.html), [aplikace/app.js](../aplikace/app.js), [aplikace/data.js](../aplikace/data.js) | hotové |
| Server Dosyta | statické soubory, volání Claude API, fúze s váhou, zápis a čtení FHIR | [aplikace/server.py](../aplikace/server.py) | hotové; Python 3.9, standardní knihovna, volitelně SDK `anthropic` |
| Claude API | z fotky odhadne díl každé složky, který zbyl, a jistotu | `zeptej_se_clauda` v [server.py](../aplikace/server.py) | hotové; jen s klíčem lokálně |
| FHIR mapování a klient | záznam jídla → R4 `Observation` a R5 `NutritionIntake`, upsert podle identifikátoru, mapování zpět pro NIS | [integrace/dosyta_fhir.py](../integrace/dosyta_fhir.py) | hotové |
| InterSystems IRIS for Health | FHIR server, endpointy `/fhir/r4` a `/fhir/r5` | [integrace/iris/](../integrace/iris/), [integrace/spust-iris.sh](../integrace/spust-iris.sh) | hotové, lokálně v Dockeru |
| Obrazovka NIS | karta pacienta, jak ji čte nemocniční systém z IRIS | oddíl „NIS“ v [app.js](../aplikace/app.js), adresa `#/nis/<kód>` | hotové; bez IRIS ukazuje data z prohlížeče |
| Aplikace pro pacienta | pacient vidí, co snědl | [prezentace/v3/slajdy/08-nis.html](../prezentace/v3/slajdy/08-nis.html) | návrh, jen na slajdu |

## Tok dat
```mermaid
flowchart LR
  subgraph NEM["Uvnitř nemocnice"]
    ST["Stanice v jídelně<br/>čtečka lístečku · kamera · váha koše"]
    SRV["Server Dosyta<br/>server.py"]
    FUZ["Fúze fotky a váhy<br/>spocitej()"]
    IRIS[("InterSystems IRIS for Health<br/>/fhir/r4 + /fhir/r5")]
    NIS["NIS: karta pacienta<br/>pole P.1146"]
    PAC["Aplikace pro pacienta<br/>(návrh)"]
  end
  CL["Claude API"]
  ST -->|"fotka, kód lístečku, gramy z váhy"| SRV
  SRV -->|"jen fotka jídla + složky z jídelníčku"| CL
  CL -->|"díl, který zbyl, a jistota"| SRV
  SRV --> FUZ
  FUZ -->|"R4 Observation + R5 NutritionIntake"| IRIS
  IRIS -->|"FHIR search přes server"| NIS
  IRIS -.-> PAC
```

```mermaid
sequenceDiagram
  participant A as Aplikace na stanici (app.js)
  participant D as Server Dosyta (server.py)
  participant C as Claude API
  participant I as IRIS for Health (FHIR)
  participant N as Obrazovka NIS
  A->>D: POST /api/analyza (fotka, složky z jídelníčku, gramy z váhy)
  D->>C: fotka jídla + složky a naložené gramy
  C-->>D: díl, který zbyl, a jistota po složkách (JSON schéma)
  D->>D: spocitej(): fúze s váhou, kontroly
  D-->>A: snědeno po složkách, energie, bílkoviny, kontrola
  A->>D: POST /api/fhir/zapis (kód lístečku a čísla, bez fotky)
  D->>I: hledá Patient podle kódu z lístečku a aktivní Encounter
  D->>I: upsert Observation (R4) a NutritionIntake (R5)
  N->>D: GET /api/fhir/pacient/4127
  D->>I: Observation podle subject a kódu snedeno-porce
  D-->>N: hlavička pacienta, cíl, záznamy jídla
```

1. Aplikace pošle na server fotku, složky z jídelníčku (id, název, naložené gramy, energie, bílkoviny) a gramy z váhy.
2. Server pošle do Claude API jen fotku a seznam složek s naloženými gramy. Model vrátí u každé složky díl, který zbyl (0–1), odhad gramů a jistotu.
3. `spocitej` spojí odhad s váhou: čekané gramy = díl × naloženo, pak přepočet poměrem na skutečný součet z váhy. Zbytek nesmí být větší než naložená porce.
4. Kontroly: váha 0 g a zbytky na fotce, zbytky jen na váze, rozdíl víc než 40 g a víc než 35 % → záznam ke kontrole.
5. Výsledek: snědeno = naloženo − zbylo po složkách, energie a bílkoviny podle podílu z receptury.
6. Po „Uložit k pacientovi“ aplikace záznam uloží v prohlížeči a pošle ho na `/api/fhir/zapis`. Když IRIS neběží, záznam čeká a zapíše se později (`dozapisCekajici`).
7. Server záznam zkontroluje (`over_zaznam`) a zapíše R4 `Observation` a R5 `NutritionIntake`.
8. Obrazovka NIS čte z IRIS přes server, prohlížeč s IRIS nemluví přímo (bez CORS a bez hesla v prohlížeči).

Bez serveru (statický web na Netlify) běží fúze, pravidla i FHIR export v prohlížeči. Odhad z fotky je předpočítaný pro ukázkové fotky (`UKAZKOVE_ODHADY` v [data.js](../aplikace/data.js) a [server.py](../aplikace/server.py)).

## API serveru
| Metoda a cesta | Co dělá |
|---|---|
| `GET /api/stav` | režim (`claude` nebo `ukazka`), model, jestli je SDK a napojení na FHIR |
| `POST /api/analyza` | fotka, složky a gramy z váhy → výsledek po složkách |
| `POST /api/prepocet` | ruční oprava po čtvrtinách, bez volání modelu |
| `POST /api/fhir/zapis` | záznam jídla → R4 `Observation` (+ R5 `NutritionIntake`) |
| `GET /api/fhir/stav` | spojení s IRIS, verze FHIR, počty záznamů a pacientů |
| `GET /api/fhir/pacienti` | pacienti v IRIS s kódem z lístečku |
| `GET /api/fhir/pacient/<kód>` | hlavička pacienta, pobyt, hmotnost a cíl, záznamy jídla |
| `GET /api/fhir/r4/<Typ>/<id>` a `/r5/…` | surový resource z IRIS, jen čtení, jen `Patient`, `Encounter`, `Observation`, `NutritionIntake` (i `/_history/<verze>`) |

## FHIR mapování
Kód: [integrace/dosyta_fhir.py](../integrace/dosyta_fhir.py). Test tam a zpět: [integrace/test_fhir.py](../integrace/test_fhir.py).

### Identifikátory a kódy
Lokální systémy Dosyty. Pro ostrý provoz se nahradí kódy a profily dohodnutými s nemocnicí (LOINC, SNOMED CT).

| Systém | Význam | Příklad |
|---|---|---|
| `urn:dosyta:listecek` | kód z lístečku na podnosu, identifikátor pacienta v ukázce | `4127` |
| `urn:dosyta:pobyt` | hospitalizace (`Encounter`) | `4127` |
| `urn:dosyta:zaznam` | jeden záznam jídla: `<kód>-<den>-<chod>` | `4127-2026-11-29-obed` |
| `urn:dosyta:vaha-pacienta` | tělesná hmotnost ze seed skriptu | `4127` |
| `urn:dosyta:kod` | co měříme: `snedeno-porce` a kódy komponent | `energie-snedeno` |
| `urn:dosyta:slozka` | složka jídla podle jídelníčku | `maso` |
| `urn:dosyta:chod` | snídaně, oběd, svačina, mezi jídly, večeře | `obed` |
| `urn:dosyta:p1146` | čtvrtina pro pole P.1146 nového NIS FNUSA | `3/4` |
| `urn:dosyta:stitek` | `meta.tag`: `dosyta` (zapsala Dosyta), `ukazkova-data` (smyšlený pacient) | |

### Pacient a pobyt (seed, [nahraj-pacienty.py](../integrace/nahraj-pacienty.py))
| Resource | Obsah |
|---|---|
| `Patient` | identifikátor z lístečku, jméno, rok narození, štítek `ukazkova-data`. Pacienti se berou z [aplikace/data.js](../aplikace/data.js). |
| `Encounter` (R4) | `status: in-progress`, třída `IMP` (hospitalizace), místo „Interna · oddělení B · pokoj N“ |
| `Observation` hmotnost | LOINC 29463-7, kategorie `vital-signs`, kg. Server z ní spočítá výchozí cíl: 27 kcal/kg (zaokrouhleno na 10) a 1 g bílkovin/kg. |

### Záznam jídla: R4 `Observation` (čte NIS)
| Prvek | Hodnota | Příklad z dema (3D talíř, váha 108 g) |
|---|---|---|
| `identifier` | `urn:dosyta:zaznam` | `4127-2026-11-29-obed` |
| `status` | `final`; `preliminary`, když fotka a váha nesedí | `final` |
| `code` | `urn:dosyta:kod` `snedeno-porce` | |
| `subject`, `encounter` | pacient podle kódu z lístečku, aktivní pobyt | `Patient/…` |
| `effectiveDateTime`, `issued` | čas chodu podle rozpisu oddělení, čas zápisu | 11:45 |
| `valueQuantity` | % snědené energie porce (UCUM `%`) | 69,4 % |
| `method` | jak číslo vzniklo | „Fotka talíře (podíl složek) a váha zbytků“ |
| `note` | věta se souhrnem po složkách | „… Zbytky z váhy 108 g, složení z fotky.“ |
| komponenta `energie-snedeno` / `energie-porce` | kcal | 482 / 695 |
| komponenta `bilkoviny-snedeno` / `bilkoviny-porce` | g | 24,8 / 39 |
| komponenta `zbytky` | g z váhy | 108 |
| komponenta `p1146` | `0`, `1/4`, `1/2`, `3/4`, `1` | `3/4` |
| komponenta `chod`, `jidlo` | chod, název jídla z jídelníčku | oběd, „Vepřová pečeně, brambory, kapusta, polévka“ |
| komponenty `urn:dosyta:slozka` | `valueRatio`: snědeno g / naloženo g | maso 78 / 150 g, brambory 134 / 170 g |

Čtvrtina pro P.1146 se počítá z podílu snědené energie: pod 12,5 % „méně než ¼“, pod 37,5 % ¼, pod 62,5 % ½, pod 87,5 % ¾, jinak celá porce (`ctvrtina`).

### Záznam jídla: R5 `NutritionIntake`
| Prvek | Hodnota |
|---|---|
| `identifier` | stejný jako u `Observation` |
| `status`, `code` | `completed`, chod |
| `subject` | `Patient` na endpointu R5 se stejným kódem z lístečku |
| `occurrenceDateTime`, `recorded` | čas chodu, čas zápisu |
| `consumedItem[]` | po složkách: typ (jídlo nebo tekutina), `nutritionProduct.concept` = složka, `amount` = snědené gramy, `notConsumed` u nesnědené složky |
| `ingredientLabel[]` | energie (kcal) a bílkoviny (g) snědené |
| `note` | stejná věta jako v `Observation` |

### Proč R4 i R5
- Sběrnice FNUSA podle smlouvy nativně podporuje FHIR STU3 a R4 ([podklady/PRIPRAVA-PROSECKY.md](../podklady/PRIPRAVA-PROSECKY.md)). Proto `Observation` v R4.
- Zdroj pro příjem stravy `NutritionIntake` existuje až v R5 (zatím trial use). IRIS for Health umí R5, proto oba endpointy vedle sebe.
- Obě verze nesou stejný identifikátor záznamu, takže se dají spárovat (`r5_ref` v odpovědi `/api/fhir/pacient/<kód>`).

### Opravy a verze
Zápis je upsert podle `urn:dosyta:zaznam`: když záznam pro stejného pacienta, den a chod existuje, přepíše se jako nová verze téhož resource. Ověřuje `test_3_oprava_je_nova_verze`.

## Co kde leží
| Údaj | Prohlížeč | Server Dosyta | IRIS (nemocnice) | Claude API |
|---|---|---|---|---|
| fotka talíře | ano, náhled u záznamu (`localStorage`) | jen během analýzy, neukládá ji | ne | ano, jen fotka jídla |
| složky z jídelníčku, naložené gramy | ano | ano | v záznamu | ano |
| gramy z váhy | ano | ano | ano | ne |
| kód z lístečku | ano | ano | ano | ne |
| jméno, věk, hmotnost pacienta | ukázková data | při čtení z IRIS | ano | ne |
| výsledek po složkách, energie, bílkoviny | ano | ano | ano | ne |

**Nikdy neopustí nemocnici:** kód z lístečku, údaje pacienta, gramy z váhy, záznamy FHIR. Fotka nikdy nejde do FHIR.

## Proč InterSystems IRIS for Health
- **FNUSA ji používá.** Integrační platforma FNUSA (sběrnice, index pacientů, FHIR server) běží na InterSystems HealthShare a IRIS for Health, smlouva Tsm/2025/650/Lt. Nový NIS se napojuje přes ni. Cesta Dosyta → platforma → NIS nepotřebuje napojení na míru pro každý systém.
- **Hotový FHIR server.** Vyhledávání podle identifikátoru a pacienta, verze a historie resource, R4 i R5 v jednom namespace. Dosyta nepíše vlastní databázi.
- **Výstup je standard.** Stejný záznam přečte další nemocnice s FHIR serverem.
- **Další krok ve stejné platformě (návrh):** vektorové vyhledávání IRIS jako paměť zvážených podnosů. Do paměti jen změřené, ne odhady ([slajd 93](../prezentace/v3/slajdy/93-z-iris.html)).

## Instalace IRIS (lokálně)
- Image `intersystemsdc/irishealth-community`, postup podle šablony `intersystems-community/iris-fhir-template`, bez ukázkových dat Synthea ([Dockerfile](../integrace/iris/Dockerfile)).
- [merge.cpf](../integrace/iris/merge.cpf) založí databáze a namespace `FHIRSERVER`. [instalace.script](../integrace/iris/instalace.script) nainstaluje endpointy `/fhir/r4` (`hl7.fhir.r4.core@4.0.1`) a `/fhir/r5` (`hl7.fhir.r5.core@5.0.0`).
- Porty jen na 127.0.0.1: 32783 web (FHIR a portál), 32782 superserver ([docker-compose.yml](../integrace/iris/docker-compose.yml)).
- Spuštění, čekání na FHIR a nahrání pacientů: [integrace/spust-iris.sh](../integrace/spust-iris.sh). Zastavení `integrace/spust-iris.sh zastav`, smazání `… smaz`.

## Konfigurace
| Proměnná | Výchozí | Význam |
|---|---|---|
| `DOSYTA_FHIR_URL` | `http://localhost:32783/fhir/r4` | endpoint R4, `ne` = napojení vypnuté |
| `DOSYTA_FHIR_R5_URL` | stejná adresa s `/r5` | endpoint R5, `ne` = bez R5 |
| `DOSYTA_FHIR_USER`, `DOSYTA_FHIR_PASS` | `_SYSTEM`, `SYS` | výchozí komunitní přihlášení, jen lokálně |
| `ANTHROPIC_API_KEY` | žádný | klíč Claude API; nebo soubor `.local/anthropic-api-key` (`python3 aplikace/nastav_klic.py`) |
| `PORT` nebo `--port` | 8787 | port serveru |

## Omezení a další kroky
- Kódy jsou lokální (`urn:dosyta:*`). Pro provoz: profily, LOINC nebo SNOMED CT a dohoda s IT nemocnice.
- Server Dosyty nemá přihlášení uživatelů. Pro provoz: přihlášení podle pravidel nemocnice a vlastní účet do IRIS místo výchozího.
- Image IRIS se bere bez pevné verze (`latest`).
- Spojení kódu z lístečku s pacientem v ukázce dělá `Patient.identifier`. V provozu ho dodá objednávka stravy z NIS (P.1145).
- Když IRIS neběží, čekající záznamy drží prohlížeč, ne server. Pro provoz patří fronta na server.
- Data v kontejneru IRIS nejsou na svazku. Seed pacientů je opakovatelný.
- Hardware stanice a automatický výřez talíře z fotky jsou návrh.
- Další omezení napojení: [integrace/README.md](../integrace/README.md), oddíl „Omezení“.
