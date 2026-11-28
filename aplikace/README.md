# Dosyta · aplikace

Tři obrazovky: **Snímání** (stanice v jídelně, fotka + váha → snědeno po složkách), **Oddělení** (pacienti podle rizika) a **Detail pacienta** (7 dní, zbytky, upozornění, návrhy pro terapeuta, export FHIR).

## Spuštění
```
python3 aplikace/server.py            # http://localhost:8787
python3 aplikace/server.py --sit      # i pro tablet nebo telefon ve stejné síti
python3 aplikace/server.py --ukazka   # vždy ukázkový režim (zkouška bez útraty)
```
Server sám přejde na python z `aplikace/.venv`, kde je knihovna `anthropic`. Když venv chybí:
`python3 -m venv aplikace/.venv && aplikace/.venv/bin/pip install anthropic`

## Klíč Claude API
`python3 aplikace/nastav_klic.py` uloží klíč do `.local/anthropic-api-key` (práva 600, mimo git). Přednost má proměnná `ANTHROPIC_API_KEY`. Restart serveru není potřeba. Smazání: `python3 aplikace/nastav_klic.py --smazat`.

- **Bez klíče (ukázkový režim):** ukázkové fotky z měření 28. 11. mají předpočítaný odhad z fotky, přepočet s váhou a všechno ostatní běží živě. Vlastní fotka dostane jen obecný odhad (polovina každé složky) a rozhraní to napíše.
- **S klíčem:** fotka jde do `claude-opus-5-5` (effort medium, výstup jako JSON schéma): u každé složky díl, který zbyl. Server ho spojí s váhou a spočítá snědeno, energii a bílkoviny.

## Soukromí
Do Clauda jde jen fotka jídla a složky z jídelníčku. Kód z lístečku a údaje pacienta zůstávají v prohlížeči (ukládá se do `localStorage` tohoto prohlížeče, tlačítko „Obnovit ukázková data“ v přehledu je smaže). Upozornění, vzorce a doporučení počítají pravidla v `app.js`, ne jazykový model.

## Soubory
- `server.py`: statické soubory, `POST /api/analyza` (fotka → Claude → spojení s váhou), `POST /api/prepocet` (jiná váha nebo ruční oprava po čtvrtinách, bez Clauda), `GET /api/stav`.
- `app.js`: rozhraní a pravidla (75 % cíle, EFFORT, pod polovinou porce, vzorce, profil chutí, FHIR R5 NutritionIntake).
- `data.js`: jídla ve stanici, ukázkové fotky, jídelníček na 7 dní a ukázkoví pacienti (UKÁZKOVÁ DATA kromě oběda 23. 11. a fotek s vážením).
- `ukazky/`: fotky z měření 28. 11.
