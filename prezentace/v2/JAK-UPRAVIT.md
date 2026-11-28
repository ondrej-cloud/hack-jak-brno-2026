# Jak upravit prezentaci v2

Návod pro vlastníka repa. Nová prezentace leží v `prezentace/v2/`, dnešní `prezentace/index.html` zůstává beze změny, dokud ji vlastník nepřepne. Vercel soubory `*.md` ani složku `podklady/` nenasazuje.

- **Sobota po měření:** postup krok za krokem je v `podklady/sobota/SOBOTA.md`, nástroje leží vedle něj.
- **Návrhy textů:** `NAVRHY-TEXTU.md` vedle tohoto souboru. Na plátně jsou jen ve variantě `"texty": "navrh"`.
- **Spuštění:** `prezentace/v2/index.html` v Chromu z disku nebo z Vercelu (`…/prezentace/v2/`), F = celá obrazovka. Funguje i bez sítě, písmo, data a videa jsou ve složce.

## Co je kde
| Chci změnit | Kde | Poznámka |
|---|---|---|
| text na snímku nebo poznámky řečníka | `index.html`, sekce `<section class="slajd sN">` | Texty jsou doslova texty týmu. Návrhy úprav mají `data-texty="navrh"` a ukážou se jen ve variantě `navrh` |
| číslo z měření nebo ukázky | `data/mereni.js`, `data/ukazka.js` | Do HTML se čísla nepíšou: prvky s `data-hodnota="…"` si je berou z dat. `null` = čárkované X |
| jména a kontakt | `data/tym.js` | |
| znění nadpisu s8 podle výsledku měření | `data/zaver.js` | `null` = text týmu |
| citát sestry na s2 | `data/citat-s2.js` | nepovinné, jen se souhlasem a bez jména |
| tah ½ a sobotní fotka na s1 | `data/s1-pulka.js` | nahrávač a umisťovač jsou v `podklady/sobota/` |
| varianty (téma, barvy, kroky, video…) | `data/nastaveni.js` | každá jde vyzkoušet i v adrese, např. `index.html?texty=navrh&video=h264` |
| vzhled snímku | `css/sN.css` | barvy jen `var(--…)` ze `css/zaklad.css` |
| pohyb snímku | `js/sN.js` | časová osa je pole na začátku souboru |
| společný vzhled, písmo, paleta, velikosti písma | `css/zaklad.css` (tokeny `--t-*`), `fonts/` | |
| ovládání, kroky, přechody, video | `js/engine.js` | |
| rendery a klipy (porcelánový model) | `img/model-*.webp`, `img/s1-model*.webp`, `video/s4-*`, `video/s1-uvod*` | vyrobené v Blenderu, v sobotu se nemění |

**Datové soubory** jsou JavaScript s čistým JSON uvnitř:
- čísla bez uvozovek, desetinná **tečka**, texty v "uvozovkách", čárka mezi položkami, za poslední ne,
- chyba v jednom souboru prezentaci neshodí: zůstane X a režim Z ukáže, který soubor je vadný a na kterém řádku.

## Ovládání
- **→, mezerník, PageDown, Enter, klik:** další krok. Stisk během animace ji dokončí a jde dál, na nic se nečeká.
- **←, PageUp, Backspace:** konečný stav předchozího kroku, bez animace.
- **1–8:** skok na snímek. **Home / End:** začátek / konec.
- **B nebo tečka:** zatemnění (tlačítko na klikátku). **Na s1 na začátku:** zrušení zatemnění spustí úvodní jízdu kamery, když je `"s1uvod": "opona"`. Proto před začátkem B a na start znovu B.
- **F:** celá obrazovka. **N:** poznámky řečníka. **O:** samostatné okno řečníka (poznámky, co přijde dál, stopky).
- **Z:** režim zkouška (odznaky DOPLNIT, číslo kroku, stopky). **D** v režimu Z otevře panel Data.
- **R:** přehraje aktuální snímek znovu. **K:** simulace projektoru. **T:** tmavé téma. **M:** mřížka. **P:** samočinný průchod.
- **F5** je zachycené (klikátka ho posílají omylem).
- Celkem je **11 stisků**: s1, s4 a s6 mají po dvou krocích, ostatní snímky jeden (s `"s3kroky": 2` je to 12).
- Adresa: `#4.2` = snímek 4 v konečném stavu kroku 2, `?klíč=hodnota` dočasně přepíše `data/nastaveni.js`.

## Varianty v `data/nastaveni.js`
Výchozí hodnoty jsou doporučené. Úplný seznam klíčů s významem je v patičce souboru.

| Klíč | Výchozí | Jiná hodnota | K čemu |
|---|---|---|---|
| `texty` | `tym` | `navrh` | návrhy textů z `NAVRHY-TEXTU.md` |
| `video` | `vp9` | `h264`, `staticke` | `h264`, když VP9 s průhledností na Macu nejede (šedý obdélník na s4) |
| `kontrola` | `noc` | `final` | v sobotu po doplnění: každé X je chyba |
| `rezim` | `prezentace` | `zkouska` | odznaky DOPLNIT, stopky (klávesa Z) |
| `pohyb` | `auto` | `plny`, `omezeny` | `auto` respektuje „Omezit pohyb“ v systému |
| `s1` | `model` | `foto` | sobotní fotka po jídle (jen stejný oběd) |
| `opona_ms` | `700` | `0` | roztmívání opony po zrušení zatemnění (0 = okamžité odkrytí) |
| `s1uvod` | `opona` | `ne` | úvodní jízda kamery na s1 po zrušení zatemnění (B) |
| `s1cislo_ms` | `4800` | `1800` | kdy se po stisku na „Jenže“ vynoří 28 % (po „tři čtvrtiny bílkovin“) |
| `s1pulka` | `na-talir` | `sloupec` | ½ fixou přímo na talíř, nebo v pravém sloupci (stav do 03:45) |
| `s1fixa` | `fixa` | `cista` | `cista`, když je s1 krok 2 na Macu pod 50 fps |
| `s1cislo` | `tym` | `72` | 28 % týmu, nebo 72 % ze zadání |
| `s2vynor` | `vse` | `cisla` | z účaří se vynoří 61 %, „Ručně“ i 0 jednou vlnou, nebo jen čísla |
| `s3kroky` | `1` | `2` | dva kroky jen po nácviku 12 stisků |
| `s3studie` | `vstup` | `cas` | studie 10 % → 7 % při vstupu, nebo časem (`s3studie_ms`, výchozí 16 500, ladit podle zkoušky s řečí, nejdřív 1 959) |
| `s4popisky` | `v-klidu` | | popisky složek v klidovém stavu |
| `s4stitek` | `vpravo` | `vlevo` | štítek MODEL u pravého okraje, nebo u levé hrany obrazu |
| `s4usazeni` | `ano` | `ne` | podnos při vstupu na s4 dosedne z měřítka 1,04 |
| `s5` | `zaznam` | `zive` | bez záznamu: karta skrytá, ukázka naživo |
| `s5stopky` | `nadpis` | `konec` | `konec`, když zpracování trvá přes 5 s |
| `s5barvy` | `jedna` | `reseni` | hodnoty inkoustem (aplikace odhaduje), nebo zeleně |
| `s5displej` | `tmavy` | `svetly`, `prazdny` | displej telefonu, dokud není záznam |
| `s6` | `s-fotkou` | `bez-fotky` | bez fotky váhy začne s6 rovnou grafem |
| `s6spojka` | `ne` | `ano` | spojka z dlaždice a šedý pás |
| `s7rozvrzeni` | podle noční brány | `zed`, `pas` | „zeď“ (výřez Ø 480) nebo pás |
| `s8barva` | `tym` | `porota` | barvy nadpisu s8 |
| `s8pohyb` | `rec` | `klid` | závěr podle řeči (rozsvícení 2,2 s, pilot 4,4 s, tým 11,0 s), nebo vše do 2 s, když řečník časy nedrží |

## Kontrola po úpravě
1. **Bez Node (třeba na Macu):** otevřít `index.html`, stisknout Z a pak D. Panel Data musí být bez červených řádků. Při `"kontrola": "final"` nesmí zůstat žádné X.
2. **S Node:** `node podklady/sobota/over-data.mjs` (data, stejný kód jako panel Data), v sobotu `--kontrola final`.
3. **Mac:** Chrome, celá obrazovka, z disku i bez Wi-Fi. Seznam K4 je na konci `podklady/sobota/SOBOTA.md`.

## Poctivost (platí i při úpravách)
- **Barevné je jen skutečné:** fotky (štítek FOTO) a záznam aplikace (ZÁZNAM OBRAZOVKY). Rendery jsou porcelánový model se štítkem `MODEL · ilustrace principu`.
- **Každé číslo má zdroj na stejném snímku.** „Měření“ patří váze, aplikace „odhaduje“. Prezentace sama počítá jen n a průměrné chyby na s6.
- Barvy na s6 a s8 se řídí daty: když odhad od oka vyjde stejně nebo lépe, zelená barva řešení se u výsledku neobjeví.
- **Zkušební data** (`data/test/`, soubory s „testovaci“ v názvu) do repa nepatří. Prezentace je pozná podle vodoznaku TESTOVACÍ.

## Vrácení nočních změn
Noční změny po revizi režie jdou vrátit bez renderu:
| Změna | Návrat |
|---|---|
| štítek snímku 32 px, štítek světa 28 px, druhotný řádek 44 px | tokeny `--t-stitek`, `--t-svet`, `--t-druhotny` v `css/zaklad.css` |
| ½ na talíři (s1) | `"s1pulka": "sloupec"` |
| úvodní jízda (s1) | `"s1uvod": "ne"` |
| roztmívání opony | `"opona_ms": 0` |
| 28 % ve 4,8 s místo 1,8 s (s1) | `"s1cislo_ms": 1800` |
| vynoření i „Ručně“ (s2) | `"s2vynor": "cisla"` |
| hodnoty na s5 inkoustem | `"s5barvy": "reseni"` |
| bez spojky a pásu (s6) | `"s6spojka": "ano"` |
| rozvržení „zeď“ (s7) | `"s7rozvrzeni": "pas"` |
| větší obraz s1 a nový konec s4 (rendery) | soubory z nočního vydání V1 (`img/`, `video/`, `data/kotvy-s4.js`), dostane je vlastník od týmu |

## Příloha: všechny klíče v `data/nastaveni.js` (stav 08:29)

Výchozí hodnota je doporučená. Význam vlastních klíčů snímků popisuje i hlavička `js/sN.js`.

| Klíč | Výchozí | Význam a jiné hodnoty |
|---|---|---|
| `tema` | `"svetle"` | 'svetle' (výchozí) \| 'tmave' (jen připravené tokeny, klávesa T) |
| `texty` | `"tym"` | 'tym' (doslova texty týmu) \| 'navrh' (návrhy z bible, NAVRHY-TEXTU.md) |
| `hmota` | `"studena"` |  |
| `video` | `"vp9"` | 'vp9' (WebM s alfou, bez podpory samo MP4) \| 'h264' (MP4 složené na pozadí) \| 'staticke' (jen obrázky) |
| `rezim` | `"prezentace"` | 'prezentace' \| 'zkouska' (klávesa Z: odznaky DOPLNIT, panel Data, stopky) |
| `kontrola` | `"noc"` | 'noc' (X povolená, jen se vypíšou) \| 'final' (sobota po doplnění: X je chyba) |
| `pohyb` | `"auto"` | 'auto' (řídí se systémem: při „Omezit pohyb“ jen konečné stavy, klipy s data-obsah hrají dál) \| 'plny' (plný pohyb vždy, i když má Mac zapnuté „Omezit pohyb“) \| 'omezeny' (vždy jen konečné stavy) |
| `opona_ms` | `700` | 700 (zrušení zatemnění = roztmívání černé opony, REZIE2 R2-A1; 600 ms dávalo skok jasu 32–45 úrovní na 33 ms, 700 ms nejvýš ≈ 26, limit 30) \| 0 (okamžité odkrytí, stav V2) |
| `odskok_ms` | `200` |  |
| `s1` | `"model"` |  |
| `s1fixa` | `"fixa"` |  |
| `s1maso` | `"rozsviti"` |  |
| `s1kruh` | `"fixa"` |  |
| `s1tah` | `"ruka"` |  |
| `s1cislo` | `"tym"` |  |
| `s1pulka` | `"na-talir"` | 'na-talir' (½ fixou přímo na talíř) \| 'sloupec' (½ v pravém sloupci, stav V1) |
| `s1cislo_ms` | `4800` | 4800 (28 % se na s1 vynoří až po „tři čtvrtiny bílkovin“, REZIE2 R2-s1.1) \| 1800 (stav V2, REZIE s1.3) |
| `s1uvod` | `"opona"` | 'opona' (úvodní jízda kamery po zrušení zatemnění B nebo tečkou, nebo klávesou R; výchozí od 06:02, REZIE2 R2-A2: brána úvodu splněna, potvrdil TSK-B 06:01) \| 'ne' (k0 statický, stav V2) |
| `s2linky` | `"ano"` |  |
| `s2cislice` | `"proporcni"` |  |
| `s2nula` | `"inkoust"` |  |
| `s2barva` | `"cislo"` |  |
| `s2vynor` | `"vse"` | 'vse' (61 %, „Ručně“ i 0 se vynoří z účaří jednou vlnou, REZIE2 R2-A3) \| 'cisla' (jen 61 % a 0, stav V2) |
| `s2pruh` | `"popis"` | 'popis' (pruh pod 61 % má 500 px a končí s popisem 1, 66 px před inkoustem „Ručně“, REZIE2 R2-s2.2) \| 'sloupec' (stav V2: pruh přes celý sloupec 533 px, 33 px před „Ručně“) (TS2) |
| `s3kroky` | `1` |  |
| `s3studie` | `"vstup"` | 'vstup' (studie 10 % → 7 % při vstupu, PLAN #4) \| 'cas' (řetěz se v s3studie_ms ztlumí a přijde studie, REZIE2 R2-s3.2) |
| `s3studie_ms` | `16500` |  |
| `s4popisky` | `"v-klidu"` |  |
| `s4hledacek` | `false` |  |
| `s4cisla` | `"tym"` |  |
| `s4rezim` | `"video"` |  |
| `s4zvyrazneni` | `"ano"` |  |
| `s4stitek` | `"vpravo"` | 'vpravo' (štítek MODEL zarovnaný k pravému okraji x 1792, KONEC v2) \| 'vlevo' (u levé hrany obrazu, stav V1) (TS4) |
| `s4usazeni` | `"ano"` | 'ano' (podnos při vstupu na s4 dosedne z měřítka 1,04 na 1,00 za 1 400 ms, režie s4.8) \| 'ne' (TS4) |
| `s4nahledy` | `"odsazene"` | 'odsazene' (náhledy fotek x 626–806, ≥ 32 px od popisu kroku, kontrolor s4) \| 'rezie' (x 610–790, REZIE s4.5) (TS4) |
| `s5` | `"zaznam"` |  |
| `s5ram` | `"ploche"` |  |
| `s5stopky` | `"nadpis"` |  |
| `s5barvy` | `"jedna"` | 'jedna' (hodnoty a pruhy inkoustem, barvu má jen upozornění) \| 'reseni' (hodnoty v --reseni, stav V1) |
| `s5displej` | `"tmavy"` | displej telefonu, dokud není záznam (do soboty): 'tmavy' = vypnutý displej, tmavé sklo v rámu (pokyn vedoucího: žádný prázdný rámeček) · 'svetly' = režie s5.5, pozadí o 4 % tmavší · 'prazdny' = stav vlny 1 (TS5) |
| `s5bezzaznamu` | `"karta"` |  |
| `s6graf` | `"sloupce"` |  |
| `s6fotka` | `"dlazdice"` |  |
| `s6oko` | `"cas"` |  |
| `s6` | `"s-fotkou"` |  |
| `s6barvy` | `"data"` |  |
| `s6cisla` | `"stejne"` |  |
| `s6oko_ms` | `7000` |  |
| `s6tabulka` | `"ne"` |  |
| `s6spojka` | `"ne"` | 'ne' (bez spojky z dlaždice a šedého pásu) \| 'ano' (stav V1) |
| `s7pohyb` | `"posun"` |  |
| `s7stopa` | `"obrys"` |  |
| `s7vyrez` | `"talir"` |  |
| `s7rozvrzeni` | `"zed"` |  |
| `s8barva` | `"tym"` |  |
| `s8pohyb` | `"rec"` |  |
