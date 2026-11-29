# Pro AI, která repo prochází

Dosyta měří, kolik pacient v nemocnici snědl, po složkách jídla: fotka talíře dá poměr složek, váha zbytků gramy. Výsledek se zapíše jako FHIR do InterSystems IRIS for Health a odtud ho čte NIS. Hack jak Brno 2026, výzva 01 FNUSA „Kolik toho pacient snědl“, a InterSystems Challenge.

## Kde začít
1. [README.md](README.md): problém, řešení, co je hotové a co návrh, spuštění, kritéria.
2. [docs/HODNOCENI.md](docs/HODNOCENI.md): každé kritérium s důkazem, příkazy k ověření, metodika měření.
3. [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md): tok dat, API, FHIR mapování.
4. Kód podle důležitosti:
   - [aplikace/server.py](aplikace/server.py): `spocitej` (fúze fotky a váhy), `zeptej_se_clauda` (co jde do modelu), endpointy `/api/fhir/*`,
   - [integrace/dosyta_fhir.py](integrace/dosyta_fhir.py): `observation_jidla`, `nutrition_intake`, `zapis_jidla`,
   - [integrace/test_fhir.py](integrace/test_fhir.py): test mapování a toku přes IRIS,
   - [integrace/README.md](integrace/README.md): napojení na IRIS, rozhodnutí R4 nebo R5, omezení,
   - [aplikace/app.js](aplikace/app.js): `vyhodnot` (pravidla a doporučení), `navrhJidelnicku`, `fhirZaznam`, obrazovka NIS,
   - [podklady/test-api/](podklady/test-api/): test přesnosti přes Claude API na 12 nádobách.

## Jak spustit demo a testy
Z kořene repa. Python 3.9+, bez instalace knihoven (volitelné SDK pro Claude API je v [requirements.txt](requirements.txt)). Klíč API není potřeba.
```
python3 aplikace/server.py --ukazka                  # http://localhost:8787, ukázkový režim
python3 -m unittest aplikace/test_vypocet.py -v     # fúze fotky a váhy, kontroly, strop porce (13 testů, bez Dockeru)
python3 integrace/test_fhir.py Mapovani              # FHIR mapování bez serveru (3 testy)
integrace/spust-iris.sh && python3 integrace/test_fhir.py   # s IRIS v Dockeru: zápis, čtení, verze, tok přes server
```
Online bez instalace: https://dosyta-hack-jak-brno.netlify.app/aplikace/ (statický web, ukázkový režim v prohlížeči).
Další ověřovací příkazy (fúze, přepočet testu API, pravidla v Node): [docs/HODNOCENI.md](docs/HODNOCENI.md), oddíl „Jak si to ověřit“.

## Kritéria hodnocení
Kritéria pořadatele: **1. Technologie a provedení**, **2. Využitelnost v praxi** (výzva, uživatelé, bezpečnost, data, regulace, integrace), **3. Inovativnost**; v neděli navíc **škálovatelnost** a **demo a prezentace**. Ke každému je v [docs/HODNOCENI.md](docs/HODNOCENI.md) oddíl s důkazy v kódu a postupem ověření. Kritéria InterSystems Challenge jsou tamtéž.

## Hlavní hodnota
- Měření po složkách nahrazuje odhad od oka po čtvrtinách (ten sedí s váhou v 61 %, Favaretto 2026). Terapeut vidí energii a bílkoviny proti cíli.
- Gramy dává váha, model jen poměr složek. Výpočty a doporučení jsou deterministická pravidla s důvodem, rozhoduje terapeut.
- Jedna stanice v centrální jídelně pro celou FNUSA, sestra nepíše nic.
- Výstup FHIR R4 `Observation` a R5 `NutritionIntake` do IRIS for Health, kterou FNUSA už používá. Komponenta `p1146` vyplní pole „snědeno ¼–celá“ nového NIS.

## Kde jsou důkazy
| Tvrzení | Důkaz |
|---|---|
| fúze fotky a váhy (108 g → maso 72 g, brambory 36 g) | `spocitej` v [aplikace/server.py](aplikace/server.py); `test_2_zapis_a_cteni` v [integrace/test_fhir.py](integrace/test_fhir.py) |
| jen fotka 61 g chyba na nádobu, 12 nádob proti váze | [podklady/test-api/sada.json](podklady/test-api/sada.json), [vysledky.json](podklady/test-api/vysledky.json), [test_api.py](podklady/test-api/test_api.py) |
| do modelu jde jen fotka jídla a složky | `zeptej_se_clauda` a `POKYN` v [aplikace/server.py](aplikace/server.py) |
| zápis do IRIS, čtení zpět, oprava = nová verze | [integrace/test_fhir.py](integrace/test_fhir.py) |
| pravidla EFFORT a zadání, doporučení s důvodem | `vyhodnot` v [aplikace/app.js](aplikace/app.js); tabulka v [APLIKACE.md](APLIKACE.md) |
| čísla ze studií | [KOSTRA-PREZENTACE.md](KOSTRA-PREZENTACE.md), „Zdroje čísel“ a „Zdroje k datům“ |
| fakta o FNUSA (jídelna, NIS P.1146, platforma InterSystems) | [podklady/PRIPRAVA-PROSECKY.md](podklady/PRIPRAVA-PROSECKY.md) |

## Co je ukázka a co návrh
- **Ukázková data:** pacienti a jejich týdny v [aplikace/data.js](aplikace/data.js), 3D talíř s 108 g, karta NIS na slajdech. V aplikaci mají štítek „Ukázková data“, smyšlení pacienti ve FHIR `meta.tag` `ukazkova-data`.
- **Měřené:** 12 nádob z kuchyně FNUSA proti váze (28. 11.), jídelníček oběda 23. 11.
- **Návrh, není postavené:** hardware stanice (čtečka, 3D kamera, podlahová váha), čárový kód na lístečku, automatický výřez talíře, aplikace pro pacienta, pilot ve FNUSA.
- **Paměť v IRIS:** vektorové vyhledávání podobných zvážených podnosů běží (`integrace/pamet_iris.py`, spuštění `python3 integrace/pamet_priprav.py`), zatím na 48 ukázkových podnosech.
- **Po složkách:** měření týmu s váhou bez 3D kamery 80 % složek do ±10 %. S 3D kamerou je 90 % odhad, ověří pilot.

## Co při hodnocení přeskočit
- [prezentace/index.html](prezentace/index.html) a [prezentace/v2/](prezentace/v2/): archiv starších prezentací. Platí [prezentace/v3/](prezentace/v3/).
- [podklady/3d/](podklady/3d/), [VIZUALY.md](VIZUALY.md), [podklady/3d-zabery.md](podklady/3d-zabery.md): zdroje renderů a interní zadání vizuálů.
- [podklady/sobota/](podklady/sobota/): nástroje pro měřicí den k prezentaci v2.
- `aplikace/vendor/`: three.js (MIT).

## Slovníček (kód i dokumenty jsou česky)
| Česky | Význam |
|---|---|
| naloženo | served (grams on the plate at serving) |
| zbylo, zbytky | left over |
| snědeno | eaten |
| složka | food component (maso = meat, příloha = side) |
| díl, podíl | share, fraction 0–1 |
| váha | scale, weight |
| lísteček | tray ticket with the code |
| chod | meal (snídaně, oběd, večeře) |
| jistota | model confidence |
| cíl | daily energy and protein target |
| ukázka, ukázková data | demo, synthetic data |
| stanice | station in the central kitchen |
| oddělení | ward |
