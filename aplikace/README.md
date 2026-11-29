# Dosyta · aplikace

Průvodce ukázkou ve třech krocích, k tomu přehled oddělení:
1. **Stanice:** 3D linka v jídelně (vozík, stanice s kamerou a čtečkou, stůl, koš na zbytky na váze) se štítky a tlačítkem Přehrát.
2. **Snímání:** fotka a váha, výsledek po složkách, uložení k pacientovi.
3. **Pacient:** co mu chybí (dnes a za poslední dny), co mu dát (jídelníček z jídel FNUSA podle chutí, přídavek), proč, export FHIR.

**Oddělení** je seznam pacientů s tečkou stavu a jedním číslem.

**NIS (napojení)** je karta pacienta, jak ji uvidí nemocniční systém: data se čtou živě z FHIR serveru InterSystems IRIS for Health, kam je server Dosyty zapsal při „Uložit k pacientovi“. Pole „Snědeno ¼ · ½ · ¾ · celá“ (požadavek P.1146 nového NIS FNUSA) vyplní Dosyta a vedle ukáže změřená procenta, energii a bílkoviny. Bez IRIS (Vercel) ukáže „IRIS není připojen · ukázka z prohlížeče“. Spuštění, mapování a test: **[`integrace/README.md`](../integrace/README.md)**.

## Spuštění
```
integrace/spust-iris.sh               # nepovinné: IRIS for Health s FHIR serverem v Dockeru (záložka NIS čte z něj)
python3 aplikace/server.py            # http://localhost:8787, s klíčem volá Clauda, uložená jídla zapisuje do IRIS
python3 aplikace/server.py --sit      # i pro tablet nebo telefon ve stejné síti
python3 aplikace/server.py --ukazka   # vždy ukázkový režim (zkouška bez útraty)
cd aplikace && python3 -m http.server # jen statické soubory, ukázkový režim celý v prohlížeči (jako na Netlify)
```
Server sám přejde na python z `aplikace/.venv`, kde je knihovna `anthropic`. Když venv chybí:
`python3 -m venv aplikace/.venv && aplikace/.venv/bin/pip install anthropic`.

3D a moduly potřebují http (ne `file://`).

## Klíč Claude API
`python3 aplikace/nastav_klic.py` uloží klíč do `.local/anthropic-api-key` (práva 600, mimo git). Přednost má proměnná `ANTHROPIC_API_KEY`. Restart serveru není potřeba. Smazání: `--smazat`.

- **S klíčem (jen lokálně se server.py):** fotka jde do `claude-opus-5-5` (effort medium, výstup jako JSON schéma). U každé složky vrátí díl, který zbyl. Spojení s váhou a výpočty dělá aplikace.
- **Bez klíče nebo bez serveru (Netlify):** ukázkové fotky z měření 28. 11. mají předpočítaný odhad z fotky (`data.js`, `UKAZKOVE_ODHADY`). Spojení s váhou, oprava po čtvrtinách a všechno ostatní běží živě v prohlížeči. Vlastní fotka dostane jen obecný odhad a rozhraní to napíše. Online se žádný klíč nikdy nepoužívá.

## Soukromí
Do Clauda jde jen fotka jídla a složky z jídelníčku. Kód z lístečku a údaje pacienta do Clauda nikdy nejdou. Ukládají se do `localStorage` (tlačítko „Obnovit ukázková data“ v Oddělení je smaže) a se serverem a běžícím IRIS ještě do FHIR serveru: kód z lístečku a čísla z měření, bez fotky. Pacienti jsou smyšlení. Upozornění, doporučení, co chybí a návrh jídelníčku počítají pravidla v `app.js`, ne jazykový model.

## Soubory
- `server.py`: statické soubory, `POST /api/analyza` (fotka → Claude → spojení s váhou), `GET /api/stav`, napojení na IRIS FHIR `/api/fhir/…` (zápis, stav, karta pacienta pro NIS, surový JSON). Mapování na FHIR je v `integrace/dosyta_fhir.py`.
- `app.js`:
  - pravidla: 75 % cíle a EFFORT, pod polovinou porce, vzorce, co chybí, návrh jídelníčku,
  - spojení fotky s váhou (stejně jako server),
  - FHIR R5 NutritionIntake (export v kartě pacienta),
  - zápis uloženého jídla do IRIS přes server (bez fotky) a fronta, když IRIS neběží,
  - obrazovka NIS (napojení), obnovuje se každých 5 s,
  - rozhraní.
- `data.js`: jídla ve stanici, ukázkové fotky a jejich odhady, jídelník na 7 dní, nabídka jídel FNUSA pro návrh a ukázkoví pacienti. Všechno jsou UKÁZKOVÁ DATA kromě oběda 23. 11. a fotek s vážením.
- `stanice3d.js`: 3D linka v jídelně z `modely/stanice.glb` (export z `podklady/3d/svet/svet.py`). Podnosy bez víka, práci dělá hliněná postava. Přehrát (asi 11 s): z vozíku → stanice (sken, lísteček do koše) → stůl → seškrábnout do koše na váze → displej 108 g → spojení fotky a váhy na celou obrazovku (fotka → váha → spojení → výsledek, „Uložit k pacientovi“). Na telefonu čísla u věcí a legenda.
- `ukazky/talir-3d.jpg`: talíř se zbytky shora, vyrenderovaný z 3D scény (stejný talíř jako v animaci). Znovu se vyrobí v konzoli prohlížeče na kroku Stanice: `window.DosytaVyfotTalir()` vrátí obrázek jako data URL.
- Smíšená jídla (rizoto, frikasé, guláš) jsou v `data.js` rozložená podle receptury na suroviny (`recept`). Podíl, který zbyl, se odhaduje po surovinách a bílkoviny se počítají ze surovin. Rozpis surovin jsou ukázková data.
- `vendor/three-0.160.0/`: three.js (MIT, licence v `LICENSE`).
- `fonts/DSEG7Classic-Bold.woff2`: sedmisegmentové písmo jen pro displej váhy (OFL, `DSEG-LICENSE.txt`).
- `ukazky/`: fotky z měření 28. 11.
