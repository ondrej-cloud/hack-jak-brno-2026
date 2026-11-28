# Sobota 28. 11.: co tým doplní po měření

Postup krok za krokem pro tým Dojezeno po měření s kuchyní FNUSA (12:00). **Nic se nerenderuje.** Mění se jen soubory v `prezentace/v2/data/`, `img/` a `video/`, texty na snímcích zůstávají.

Cesty platí v repu: prezentace je v `prezentace/v2/`, nástroje v `podklady/sobota/`. Příkazy se pouštějí z kořene repa.

**Platí vždy (poctivost):**
- Fotky smí projít jen technickými úpravami: ořez, narovnání, vyvážení bílé, expozice ±0,5 EV. Nic se nedomalovává ani neretušuje.
- Štítek podnosu se zakryje viditelným blokem, nikdy se nevymaže. Na fotkách nesmí být ruce, obličeje ani čitelné štítky.
- „Měření“ patří váze, aplikace „odhaduje“.
- Každé číslo je z dat. Prezentace sama počítá jen n a průměrné chyby na s6.

## Ranní rozhodnutí o textech (rozhoduje vlastník textů)
Noční tým žádný text nezměnil. Všechny návrhy jsou v `prezentace/v2/NAVRHY-TEXTU.md` a na plátně jen ve variantě `"texty": "navrh"`. Rozhodnout před předáním (REZIE2 R2-B2):

1. **s1, rozpor řeči a plátna:** řeč „skoro tři čtvrtiny bílkovin“ × plátno „28 % bílkovin snědl“. Možnosti:
   - (a) řeč „Bílkovin tak snědl jen 28 procent, ne polovinu.“,
   - (b) `"texty": "navrh"` se 72 % na plátně,
   - (c) beze změny. 28 % teď přijde až ve 4,8 s, tedy po „tři čtvrtiny“, rozpor ale zůstává.
2. **s1, řeč:** „Takový podnos sestra právě odnáší.“ místo „Tenhle podnos…“. Na plátně je MODEL, ne skutečný podnos.
3. **s5:** řádek „Živě v telefonu. Záloha: video.“ je pokyn pro tým a nad běžícím záznamem tvrdí „živě“. Vypustit, dát návrh, nebo nechat. Návrh „Hodnoty v kartě: týž běh aplikace jako na záznamu“ se ukáže jen se záznamem, posoudit proto s `index.html?data=test&texty=navrh` (TS5).
4. **s7:** „štítek“ místo „štítek oříznut“ (štítek je zakrytý, ne oříznutý).
5. **s4:** legenda „průhledné = snědeno“ (návrh), nebo to jen říct v řeči.
6. **s6, řeč:** „u bílkovin o X procent“ nemá na plátně oporu. Buď drobně pod číslo Dojezena (návrh), nebo vypustit z řeči.
7. **s3:** studie 10 % → 7 % při vstupu (výchozí), časem (`"s3studie": "cas"`, v `"s3studie_ms"` = 16 500, postavené), nebo na stisk (`"s3kroky": 2`, 12 stisků). Rozhodnout po zkoušce s řečí. Tři varianty vedle sebe ve 3 / 6 / 14 / 17,5 / 23 s řeči: `vyroba/kontrola/ts3/vlna3/snimky/volba-studie/volba-studie-s3.jpg`.
8. **s5, řeč:** „Za 8,4 sekundy“ (tvar slova podle čísla; s desetinným číslem ne „sekund“).
9. **s2, zdroj:** „Padova“ na začátek, jde jen o pořadí slov.

## Pokyny řečníkovi k časování (slova se nemění, jen pauzy a stisky)
Podle REZIE2 R2-B3, změřeno v reálném čase. Platí s výchozím `"s1uvod": "opona"`.

- **Start:**
  - před nástupem stisknout B (nebo tečku na klikátku): obrazovka zčerná,
  - na první slovo znovu B: opona se roztmí (700 ms) a pod ní už jede úvodní jízda kamery (4 s). Kdyby se klip nenačetl, ukáže se rovnou klidný obraz se štítkem a nadpisem, bez čekání,
  - **▸ až když stojí nadpis:** nadpis přichází od 3,33 s a dosedne v 3,73 s, ve 3,73 s se klip vymění za ostrý obrázek. Stisk dřív jízdu dokončí skokem na obrázek (nic se nerozbije, jen přijde o pohyb).
- **s1 krok 2:** druhý ▸ přesně na „Jenže“. Číslo 28 % se vynoří ve 4,8 s po stisku, tedy po „tři čtvrtiny bílkovin“.
- **s5:**
  - po „Vyfotíme podnos po jídle.“ mlčet, dokud se stopky v nadpisu nezastaví a v kartě nenaskočí čísla. Teprve pak „Za … sekund to máme…“,
  - „Za den…“ říkat s řádkem Dnes, „Podruhé…“ s upozorněním,
  - se zkušebním záznamem je to asi 10 s ticha a řeč skončí v ≈ 28 s z 36 s. Bez pauzy slyší porota čísla nad prázdnou kartou (hodnoty naskočí v 13,9–14,9 s, „maso X procent“ by zaznělo už v 6–8,8 s),
  - „Za 8,4 sekundy“ (ne „sekund“).
- **s7:** po stisku asi 3 s počkat, až se na fotce začne obtahovat talíř, pak „Ven posíláme jen výřez talíře“. Let v 5,0–5,9 s pak padne na „výřez talíře“. Bez pauzy přijde let 3–4 s po své větě.

## 0. Příprava (jednou, 10 min, před 12:00)
1. Na Macu je Chrome, Node 20 nebo novější a ffmpeg (`brew install ffmpeg`). Pro volitelnou výměnu fotky na s7 navíc Python 3 s `numpy` a `Pillow`.
2. V `podklady/sobota/` jednou `npm install` (nainstaluje `sharp` na úpravu fotek).
3. Seznam záběrů na měření:
   - podnos před jídlem a po jídle ze stejného místa, shora, asi z 55 cm, hlavní fotoaparát, bez blesku, podnos rovnoběžně s okrajem záběru,
   - podnos na kuchyňské váze s čitelným displejem (pro s6),
   - záznam obrazovky aplikace na tomtéž podnosu (pro s5, viz krok 3).
4. Na papír se za každý podnos zapíše: id, gramy snědeného podle váhy, podle aplikace a podle odhadu od oka. Odhaduje člen týmu po čtvrtinách porce a váhu nezná.

## Pořadí po měření (asi 1,5 h ve dvou)
| # | Snímek | Co | Soubor | Nástroj | Čas |
|---|---|---|---|---|---|
| 1 | s6 | výsledky měření proti váze | `data/mereni.js` | textový editor, návod je v hlavičce souboru | 15 min |
| 2 | s6 | fotka podnosu na váze | `img/s6-foto-vaha.jpg` | `priprav-foto.mjs`, `vyber-oblasti.html` | 10 min |
| 3 | s5 | záznam obrazovky aplikace | `video/s5-ukazka.mp4` (+ plakát a konec) | `pripravit-zaznam.mjs` | 15 min |
| 4 | s5 | časy a hodnoty ze záznamu | `data/ukazka.js` | `znacky.html` | 15 min |
| 5 | s8 | jména a kontakt | `data/tym.js` | textový editor | 2 min |
| 6 | s8 | nadpis, když měření nepotvrdí „Přesnější než od oka.“ | `data/zaver.js` | textový editor, rozhodne vlastník repa | 5 min |
| 7 | s1 | volitelně fotka po jídle, jen když je oběd stejný jako 23. 11. | `img/s1-foto-po-jidle.jpg`, `data/s1-pulka.js` | `priprav-foto.mjs`, `umistovac-s1.html` | 15 min |
| 8 | s2 | volitelně citát sestry, jen se souhlasem a bez jména | `data/citat-s2.js` | textový editor | 2 min |
| 9 | s7 | volitelně lepší originál fotky z 23. 11. | `img/s7-podnos-23-11.jpg` | `s7-fotka.py` | 10 min |
| 10 | vše | kontrola dat a přepnutí na `"kontrola": "final"` | `data/nastaveni.js` | panel Data (Z, D) nebo `over-data.mjs` | 5 min |
| 11 | vše | zkouška na Macu (seznam K4 níže) | | | 15 min |

## 1. s6: měření (`data/mereni.js`)
1. Otevřít `prezentace/v2/data/mereni.js` v textovém editoru. Do `"podnosy"` přidat za každý podnos jeden řádek:
   `{ "id": "A", "snedeno_vaha_g": 412, "snedeno_dojezeno_g": 398, "snedeno_oko_g": 460 },`
   (gramy SNĚDENÉHO jídla, za posledním řádkem bez čárky).
2. Vyplnit `"bilkoviny_chyba_pct"` (smí mít desetinu), `"cas_na_podnos_s"`, `"odhad_oko_kdo"` (role, ne jméno), `"odhad_oko_vedel"` a `"vyrazeno"` (0 = nic se nevyřadilo, jinak důvod do `"vyrazeno_proc"`).
3. Čísla bez uvozovek, desetinná **tečka**, texty v "uvozovkách". `null` = zatím nevyplněno (na plátně čárkované X).
4. Kontrola: otevřít `prezentace/v2/index.html?rezim=zkouska&s6tabulka=ano`, klávesa 6. Dva lidé porovnají tabulku s papírem a přečtou varování vpravo dole a panel Data (klávesa D).
5. **Když od oka vyjde stejně nebo lépe:** barvy na s6 se přepnou samy (řídí je data). Panel Data a kontrola hlásí „nadpis s8 neodpovídá datům“, pak krok 6. O řeči na s6 rozhodne tým.

## 2. s6: fotka na váze
**Soukromí:** web je veřejný. Když je v záběru štítek podnosu, musí být zakrytý blokem **přímo v souboru** fotky (`--blok`). Údaj `"foto_stitek"` v `mereni.js` je jen překryv na plátně, soubor by štítek ukázal.
1. První průchod bez bloku: `node podklady/sobota/priprav-foto.mjs --vstup <fotka.jpg> --vystup prezentace/v2/img/s6-foto-vaha.jpg --ram 972x1080 --hustota 2 [--wb x,y]`
   - `--wb` = bod na čistém bílém talíři (vyvážení bílé). Skript dělá jen povolené technické úpravy a zapíše jejich log vedle sebe.
2. V `podklady/sobota/vyber-oblasti.html` (otevřít v Chromu) načíst upravenou fotku a tažením označit štítek podnosu a displej váhy. Stránka vypíše hotový řádek `--blok x1,y1,…` (v px rámu 972 × 1080) a řádky `"foto_displej"` a `"foto_stitek"`.
3. **Je-li štítek v záběru:** `priprav-foto.mjs` pustit znovu **z originálu** s vypsaným `--blok …`. Pak zkontrolovat, že ve výsledném souboru štítek přečíst nejde.
4. Do `mereni.js` zapsat `"foto": "img/s6-foto-vaha.jpg"`, `"foto_zastupna": false`, `"foto_podnos_id"` (id podnosu na fotce) a řádky z kroku 2.
5. **Bez fotky váhy:** s6 se složí sám, když `"foto"` zůstane `null` (nadpis vlevo, krok 1 = čára „váha“, bez šedé plochy). Podle režie navíc dát v `data/nastaveni.js` `"s6": "bez-fotky"`: zmizí i odznak DOPLNIT. Stejně tak, když fotka je, ale tým ji nechce ukázat.

## 3. s5: záznam obrazovky
1. **Natočit** (3 pokusy, vybrat nejlepší):
   - telefon na výšku, světlý vzhled aplikace, jas naplno, režim Nerušit, na displeji žádná jména ani notifikace,
   - postup: sken kódu → fotka podnosu po jídle (štítek zakrytý nebo mimo záběr, bez rukou) → výsledek po složkách → řádek dne → upozornění,
   - každou obrazovku nechat aspoň 2 s,
   - **záznam začít nejvýš 1 s před skenem kódu a cílit na výsledek do ≈ 12 s od začátku záznamu** (strop 15 s, celý záznam nejvýš 32 s). Každá sekunda zpracování je sekunda ticha řečníka,
   - mezi fotkou a výsledkem nic nestříhat ani nezrychlovat, jinak stopky v nadpisu neběží.
2. Převod: `node podklady/sobota/pripravit-zaznam.mjs ZAZNAM.mov --od <s> --do <s>`
   - Ořízne jen začátek a konec, nic uvnitř. Výstup: `prezentace/v2/video/s5-ukazka.mp4`, `-plakat.webp`, `-konec.webp`.
3. Značky: otevřít `podklady/sobota/znacky.html` v Chromu a přetáhnout do něj `s5-ukazka.mp4`.
   - Krokovat ← →, klávesami označit **K** (kód rozpoznán), **F** (fotka), **V** (výsledek), **D** (řádek dne), **U** (upozornění).
   - Opsat 4 procenta, kcal, cíl a bílkoviny přesně podle displeje.
   - „Stáhnout ukazka.js“ a soubor přepsat v `prezentace/v2/data/ukazka.js`.
4. Když zpracování trvá přes 5 s (`"cas_zpracovani_s"`), zvážit v `nastaveni.js` `"s5stopky": "konec"` (číslo jen naskočí na konci místo běžících stopek).
5. Kontrola: klávesa 5, režim Z bez DOPLNIT na s5, jedno přehrání s řečí na stopky. Jakmile je záznam v `ukazka.js`, objeví se na s5 telefon se záznamem sám (do té doby je na s5 jen karta výsledku uprostřed, `"s5bezzaznamu": "karta"`).
6. **Natáčí se jindy než 28. 11.?** Do `data/ukazka.js` doplnit `"datum": "29. 11. 2026"` (štítek ZÁZNAM OBRAZOVKY), jinak zůstane 28. 11. 2026.
7. **Bez záznamu (`"s5": "zive"`):** v `data/ukazka.js` vyplnit `"cas_zpracovani_s"` z měření (nadpis „Za X s“), ostatní smí zůstat `null`. Karta je skrytá, ukázka běží naživo na telefonu. Bez `"zive"` by hodnoty karty zůstaly X a nešlo by přepnout `"kontrola": "final"`.

## 4. s8: tým a nadpis
1. `data/tym.js`: `"jmena": "Jméno Příjmení · Jméno Příjmení"`, `"kontakt"` (e-mail nebo web, žádný osobní telefon; `""` = bez kontaktu).
2. `data/zaver.js`: když měření **nepotvrdí** „Přesnější než od oka.“, vlastník repa rozhodne o prvním řádku nadpisu, např. `"nepotvrzeno": ["Po složkách, ne od oka.", null]`. Když potvrdí, nic se nemění. Řeč v poznámkách se mění zvlášť.

## 5. s1: volitelná fotka po jídle (jen stejný oběd jako 23. 11.)
1. `node podklady/sobota/priprav-foto.mjs --vstup <fotka> --vystup prezentace/v2/img/s1-foto-po-jidle.jpg --blok …` (štítek zakrýt v souboru, souřadnice bloku vypíše `vyber-oblasti.html` jako u s6).
2. `podklady/sobota/umistovac-s1.html`: posunout ½ a kroužek kolem masa na fotku, štítek „FOTO · měření, kuchyně FNUSA · 28. 11. 2026“ a kdo jedl. Uložit `s1-pulka.js` a přepsat jím `prezentace/v2/data/s1-pulka.js`.
3. `nastaveni.js`: `"s1": "foto"`. Úvodní jízda kamery patří k modelu, u fotky se sama nespustí.
4. Kdykoli (2 min): skutečný tah ½ rukou v `podklady/sobota/nahravac-pulky.html` uloží `data/s1-pulka.js`.
5. Jinak zůstává porcelánový model (je hotový).

## 6. Volitelné: s2 a s7
- **s2, citát sestry:** `data/citat-s2.js`, jen se souhlasem a bez jména. Prázdný soubor = citát se neukáže.
- **s7, lepší fotka:** `python3 podklady/sobota/s7-fotka.py --src <originál> --stitek x0,y0,x1,y1 --orez x0,y0,x1,y1`. Postup je v hlavičce skriptu. Vypsaná čísla se vloží do `S7` v `prezentace/v2/js/s7.js`.

## 7. Kontrola dat a přepnutí na final
1. **Bez Node (Mac):** otevřít prezentaci, klávesa Z a pak D. Panel Data musí být bez červených řádků a bez X.
2. **S Node:** `node podklady/sobota/over-data.mjs --kontrola final` (exit 0 = v pořádku).
3. V `data/nastaveni.js` přepnout `"kontrola": "noc"` → `"kontrola": "final"`. Pak už každé X hlásí chybu.

## 8. Rozhodnutí podle situace
| Situace | Nastavení v `data/nastaveni.js` |
|---|---|
| nemáme fotku váhy (nebo ji nechceme ukázat) | `"s6": "bez-fotky"` |
| nemáme záznam aplikace | `"s5": "zive"` |
| zpracování v aplikaci trvá přes 5 s | zvážit `"s5stopky": "konec"` |
| na Macu je s1 krok 2 pod 50 fps | `"s1fixa": "cista"` |
| VP9 s průhledností na Macu nejede (šedý obdélník kolem podnosu na s4) | `"video": "h264"` |
| řečník nacvičil 12 stisků (s3 ve dvou krocích) | `"s3kroky": 2`, jinak nechat 1 |
| úvodní jízdu na s1 nechceme (výchozí je `"opona"`) | `"s1uvod": "ne"` |
| Mac má zapnuté „Omezit pohyb“ a nejde vypnout | `"pohyb": "plny"` |
| opona se má odkrýt hned, ne roztmíváním 700 ms | `"opona_ms": 0` |
| 28 % na s1 má přijít dřív (původně 1,8 s po stisku) | `"s1cislo_ms": 1800` (výchozí 4800) |
| studie na s3 má přijít časem místo při vstupu | `"s3studie": "cas"` a `"s3studie_ms"` podle zkoušky s řečí (výchozí `"vstup"`) |
| vynořit z účaří jen čísla na s2 (bez „Ručně“) | `"s2vynor": "cisla"` (výchozí `"vse"`) |

## Kontrolní seznam na Macu (15 min, Chrome, celá obrazovka)
Úplný seznam K4 i se zkouškou s řečí je ve `vyroba/predani/K4.md` (předání v 10:00); tady je jeho část pro Mac.
1. **Spuštění:** `prezentace/v2/index.html` z disku i z náhledu Vercelu. F = celá obrazovka. Pak znovu bez Wi-Fi z disku.
2. **„Omezit pohyb“ vypnuté:** Nastavení systému → Zpřístupnění → Monitor → Omezit pohyb. Jinak se ukazují jen konečné stavy.
3. **Zatemnění a úvodní jízda** (jen při `"s1uvod": "opona"` a na s1 v kroku 0):
   - před začátkem B nebo tečka na klikátku = černá opona (lišta Z i okno řečníka ukazují „ZATEMNĚNO · B = úvodní jízda“),
   - na start znovu B nebo tečka = opona se roztmí (700 ms) a pod ní už jede jízda kamery (4,03 s); nadpis od 3,33 s, dosedne a střih na ostrý obrázek v 3,73 s,
   - Esc, šipky a klik zatemnění jen zruší bez jízdy; R na s1 jízdu přehraje znovu,
   - → během jízdy ji dokončí a spustí krok 1, ← nechá klidový stav,
   - při zapnutém „Omezit pohyb“ se jízda nepustí vůbec (v liště Z svítí BEZ POHYBU), proto bod 2.
4. **Plynulost s1 krok 2:** DevTools (⌥⌘I) → ⋮ → More tools → Rendering (česky Další nástroje → Vykreslování) → zapnout Frame Rendering Stats. Projít s1 krok 2 („Jenže pacient nechal maso“). Pod 50 fps → `"s1fixa": "cista"`. Stejně se podívat na s4 krok 2 (konec klipů).
5. **Video s4:** krok 2 na s4. Kolem podnosu nesmí být šedý obdélník, konec klipů bez bliknutí. Jinak `"video": "h264"`.
   - **Zásek a odezva (rozhodnutí vedoucího 05:20, TS4 05:06):** v Chromu bez GPU stojí obraz v kroku 2 asi 0,26 s v oknech 4,4–5,0 s (odlepení 2. fotky) a 9,6–10,2 s (příchod jmen). Na Macu s Frame Rendering Stats ověřit ≥ 50 fps v obou oknech a že stisk → během kroku 2 reaguje hned (konečný stav bez prodlevy).
6. **11 stisků** od s1 do s8 bez zadrhnutí. ← kdekoli ukáže konečný stav předchozího kroku. Stisk během animace ji dokončí a jde dál.
7. **Zalomení řádků** stejné jako na snímcích z Windows (`kontrola/arch.jpg` v předání). Písmo je přibalené.
8. **Režim Z:** žádný odznak DOPLNIT. Panel Data (D) bez chyb a bez X. V `nastaveni.js` je `"kontrola": "final"`.
9. **Poctivost:** render má štítek `MODEL · ilustrace principu`, fotka FOTO, záznam ZÁZNAM OBRAZOVKY. Žádná TESTOVACÍ data.
10. **Commit:** jen `prezentace/v2/data/`, `img/` a `video/` podle dohody s vlastníkem repa. Nic se nerenderuje.

## Co je v datech dnes X (stav 08:29, 24 míst)

- `data/mereni.js`: `podnosy (zatím žádný podnos)`, `bilkoviny_chyba_pct`, `cas_na_podnos_s`, `foto`, `odhad_oko_kdo`, `odhad_oko_vedel`, `vyrazeno`
- `data/ukazka.js`: `video`, `t_foto`, `t_vysledek`, `cas_zpracovani_s`, `slozky[0].snedeno_pct`, `slozky[0].t`, `slozky[1].snedeno_pct`, `slozky[1].t`, `slozky[2].snedeno_pct`, `slozky[2].t`, `slozky[3].snedeno_pct`, `slozky[3].t`, `den.kcal`, `den.cil_kcal`, `den.bilkoviny_g`
- `data/tym.js`: `jmena`, `kontakt`

Po doplnění musí být tento seznam prázdný (panel Data bez X, `over-data.mjs --kontrola final` bez chyby).
