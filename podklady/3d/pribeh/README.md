# 3D příběh Dosyty: předávací dokumentace (klipy `pribeh-1` až `pribeh-6`)

Šest krátkých 3D klipů pro slajdy výzvy FNUSA „Kolik toho pacient snědl“. Vyrobil je Dan 28. 11. 2026 podle `podklady/3d/ZADANI-DAN-PRIBEH.md`. Dál je přebírá Honza.

**Kdo co mění**
- Honza mění jen `podklady/3d/pribeh/*` a `prezentace/v3/media/pribeh-*`.
- Ondra zůstává autorem společného světa `podklady/3d/svet/svet.py` a klipy zapojuje do slajdů.
- `svet.py` se ve skriptech příběhu jen importuje. Když v něm něco potřebuješ změnit, domluv se s Ondrou.

Všechno se staví z kódu, nic 3D není potřeba tvořit znovu. Hotové klipy jsou v `prezentace/v3/media/`, hotové scény v `sceny/`.

## Obsah
1. [Co v balíku je](#1-co-v-balíku-je)
2. [Rychlý start (Windows)](#2-rychlý-start-windows)
3. [Jak je to postavené](#3-jak-je-to-postavené)
4. [Figuríny (`figuriny.blend`)](#4-figuríny-figurinyblend)
5. [Oběd na podnosu](#5-oběd-na-podnosu)
6. [Klipy jeden po druhém](#6-klipy-jeden-po-druhém)
7. [Výstupy a konvence](#7-výstupy-a-konvence)
8. [Známé problémy a otevřené body](#8-známé-problémy-a-otevřené-body)
9. [Jak přidat nový klip](#9-jak-přidat-nový-klip)
10. [Pravidla stylu](#10-pravidla-stylu)

---

## 1. Co v balíku je

### Soubory v `podklady/3d/pribeh/`

| Soubor | K čemu je |
|---|---|
| `pribeh_spolecne.py` | Společný modul. Pokoj JIP ze `svet.py`, oběd na podnosu, sestra a pacient z `figuriny.blend`, IK rukou, akce, dráha chůze, pečení klíčů, kamera a skládání videa. Používají ho klipy 1–3, klip 4 z něj bere sestru, oběd a render. |
| `SPOLECNE.md` | Podrobné API modulu: funkce, souřadnice pokoje, kosti a akce, postup položení a zvednutí podnosu. Psaný pro výrobu, cesty a spouštění ber z tohoto README. |
| `pribeh_1_prinasi.py` … `pribeh_6_mycka.py` | Jeden skript na klip. Postaví scénu, děj zapeče do klíčů a vyrenderuje. |
| `figuriny.blend` | Knihovna hliněných figurín: sestra s kostrou a akcemi, tři pacienti, knihovní lůžko (viz kap. 4). |
| `karta-kresba.svg` | Předloha kresby na kartě (kruh talíře a šrafy přes půlku). Klip 3 z ní kreslí ve 3D, slajdy ji vkládají jako SVG. |
| `nahled-1.jpg` … `nahled-6.jpg` | Poslední snímek každého klipu v 960 × 540. |
| `sceny/pribeh-N-<nazev>.blend` | Hotové scény s celým dějem v klíčích. Otevřou se v Blenderu bez skriptu. Vyrábí je volba `--blend`. |
| `_prace/pribeh-N-<nazev>/` | Pracovní snímky, animatiky a stilly. Git ji ignoruje. |

### Klipy v `prezentace/v3/media/`

Ověřeno přes ffprobe: všechny mají 1920 × 1080, H.264 High, yuv420p, 30 fps, jen video stopu a `+faststart`.

| Klip | Soubor | Délka | Snímky | MB | Slajd (zadání → dnes zapojeno) | Děj v jedné větě |
|---|---|---|---|---|---|---|
| 1 | `pribeh-1-prinasi` | 6,0 s | 180 | 1,19 | 1 → `01-predstavte-si` | Sestra přinese plný oběd bez víka, položí ho na stolek u lůžka a pacient k jídlu otočí hlavu. |
| 2 | `pribeh-2-odnasi` | 6,0 s | 180 | 1,31 | 1→2 → `02-nikdo-si-nevsimne` | Sestra odnáší nedojedený podnos (pečeně celá, brambory napůl) a kamera dojede na talíř v jejích rukou. |
| 3 | `pribeh-3-papir` | 7,83 s | 235 | 1,88 | 2 → `02-nikdo-si-nevsimne` | Dnešní stav: sestra tužkou nakreslí do karty kruh talíře, vyšrafuje půlku a kartu položí na štos. |
| 4 | `pribeh-4-stanice` | 9,0 s | 270 | 2,07 | 4 → `04-dosyta-zmeri-samo` | Figurína projede stanicí tři podnosy za sebou, zbytky padají do koše na váze a displej skončí na „• 108“. |
| 5 | `pribeh-5-data` (+ `.json`) | 7,6 s | 228 | 1,91 | 4→8 → `04-dosyta-zmeri-samo` | Snímek talíře a číslo z váhy se spojí v blok dat, ten odletí do IRIS a po lince na tablet v sesterně. |
| 6 | `pribeh-6-mycka` | 3,0 s | 90 | 0,70 | 8, volitelný → zatím nezapojen | Podnos vjede do pásové myčky a lísteček se ve vodě rozpustí. |

Ke každému `.mp4` patří stejnojmenné `.jpg`: poslední snímek 1920 × 1080 v kvalitě 90. Klip 6 se jmenuje **bez háčku** (`pribeh-6-mycka`), v tabulce zadání je `myčka`.

---

## 2. Rychlý start (Windows)

### Co nainstalovat
- **Blender 5.3 portable** (zip z blender.org), rozbalit třeba do `D:\Tools\blender-5.3`.
  - Scény v `sceny/` jsou uložené v 5.3 a všechno se vyrábělo v 5.3.
  - Ve 4.5 LTS (`D:\Tools\blender-4.5.15`) to nikdo nezkoušel. `svet.py` volí engine podle verze a skripty mají u akcí se sloty náhradní větev pro starší API, ale jistota to není.
- **ffmpeg** v PATH (třeba `winget install Gyan.FFmpeg`). Bez něj se snímky vyrenderují, ale nesloží se do videa.

Všechny příkazy se pouštějí **z kořene repa**. Na Danově PC šly rendery přes frontu GPU, tady ji nepotřebuješ.

### Otevřít hotovou scénu
```bat
"D:\Tools\blender-5.3\blender.exe" podklady\3d\pribeh\sceny\pribeh-4-stanice.blend
```
Mezerník přehraje děj, kamera scény je `Kamera_zaber`. Ctrl+F12 vyrenderuje animaci (viz 3.4).

### Náhled, animatik, finál
```bat
set B="D:\Tools\blender-5.3\blender.exe"
%B% -b -P podklady\3d\pribeh\pribeh_4_stanice.py -- --nahled
%B% -b -P podklady\3d\pribeh\pribeh_4_stanice.py -- --animatik
%B% -b -P podklady\3d\pribeh\pribeh_4_stanice.py -- --final
%B% -b -P podklady\3d\pribeh\pribeh_4_stanice.py -- --blend
```
Mac: `/opt/homebrew/bin/blender -b -P podklady/3d/pribeh/pribeh_4_stanice.py -- --final`.

### Společné volby všech šesti skriptů

| Volba | Co dělá | Kam jde výstup |
|---|---|---|
| `--nahled` | poslední snímek 960 × 540 | `podklady/3d/pribeh/nahled-N.jpg` |
| `--animatik` | celý klip 960 × 540, málo vzorků | `podklady/3d/pribeh/_prace/<nazev>/animatik.mp4` |
| `--final` | celý klip 1920 × 1080 | `prezentace/v3/media/<nazev>.mp4` + `.jpg`, u klipu 5 i `pribeh-5-data.json`; přepíše `nahled-N.jpg` |
| `--blend [CESTA]` | postaví scénu s celým dějem v klíčích a uloží ji | výchozí `podklady/3d/pribeh/sceny/<nazev>.blend` |
| `--prace ADRESAR` | kam jdou pracovní snímky | výchozí `podklady/3d/pribeh/_prace/<nazev>/` |
| `--vzorky N` | vzorky EEVEE (přebije výchozí) | |
| `--procenta P` | rozlišení v % z 1920 × 1080 | |
| `--jen-snimky a,b,c` | jen vybrané snímky jako stilly | `_prace/<nazev>/` |

`<nazev>` je všude celý název klipu, třeba `pribeh-4-stanice`. Volby navíc jednotlivých skriptů jsou u klipů v kap. 6.

### Časy renderu (finál 1920 × 1080, EEVEE)

- **RTX 4050 (Dan):** změřeno z logů finálů, 1,8–3,1 s na snímek.
- **GTX 1660 SUPER 6 GB (Honza):** odhad zhruba 2× pomaleji, tedy 3–6 s na snímek. Změř si to nejdřív jedním snímkem: `--jen-snimky 1`.
- **Mac M1:** Ondrův README uvádí ~6 s na snímek, ale pro jeho videa s 24 vzorky.

| Klip | Snímky | Vzorky finálu | RTX 4050 (změřeno) | GTX 1660 SUPER (odhad) | M1 (6 s/snímek) |
|---|---|---|---|---|---|
| 1 | 180 | 96 | 2,2 s → 6,6 min | 9–18 min | 18 min |
| 2 | 180 | 96 | 2,1 s → 6,2 min | 9–18 min | 18 min |
| 3 | 235 | 64 | 2,0 s → 7,7 min | 12–24 min | 24 min |
| 4 | 270 | 64 + rozmazání pohybu | 1,8 s → 8,1 min | 14–27 min | 27 min |
| 5 | 228 | 64 | 2,1 s → 7,9 min | 11–23 min | 23 min |
| 6 | 90 | 96 | 3,1 s → 4,7 min | 5–9 min | 9 min |
| **celkem** | 1 183 | | **41 min** | **1–2 h** | **2 h** |

- Stavba scény a zapečení klíčů trvá 1–5 s.
- Animatik trval na RTX 4050 30–100 s na klip. Na GTX počítej s 1–3 min.
- Když spěcháš, `--vzorky 32` zkrátí finál, za cenu jemného šumu v neostrých stínech.
- GTX 1660 SUPER nemá hardwarový raytracing. EEVEE ho tu nepotřebuje (`svet.nastav_render` zapíná raytracing metodou `SCREEN`), jen je pomalejší.

---

## 3. Jak je to postavené

### 3.1 Vrstvy

```
svet.py (Ondra, jen import)
 ├─ pribeh_spolecne.py ── figuriny.blend (sestra, pacient)
 │    ├─ pribeh_1_prinasi.py   pokoj JIP (svet.postav_svet, nechá jen JIP_pokoj)
 │    ├─ pribeh_2_odnasi.py    pokoj JIP
 │    ├─ pribeh_3_papir.py     chodba u vozíku (svet.postav_svet, nechá jen Chodba_vozik)
 │    └─ pribeh_4_stanice.py   vlastní kopie jídelny a linky, z modulu jen sestra, obed, render
 ├─ pribeh_5_data.py           svet.postav_jidelnu + svet.linka_stav (Ondrova linka) + vlastní sesterna, IRIS, tablet
 └─ pribeh_6_mycka.py          svet.postav_kuchyni + vlastní myčka, voda a rozpustný lísteček
```

- `svet.py` se jen importuje (`sys.dont_write_bytecode = True`, ať ve `svet/` nevzniká `__pycache__`). Nic se v něm nemění.
- Změna ve `svet.py` se do klipů propíše. Týká se to hlavně:
  - `materialy()` (barvy), `nastav_render()` (AgX Medium High Contrast, expozice −0,25), `nastav_pozadi()`,
  - `jidlo_obed()` (maso a brambory ve všech klipech),
  - `postav_jidelnu()`, `postav_linku()`, `linka_stav()` (klip 5), `postav_kuchyni()` (klip 6).
- Klip 4 má **vlastní kopii** jídelny i linky (`postav_scenu`, `postav_linku`). Změny Ondrovy linky se do něj nepropíšou.

### 3.2 `pribeh_spolecne.py` (podrobně `SPOLECNE.md`)

| Funkce | Co dělá |
|---|---|
| `postav_jip_pribeh(engine, vzorky, rozliseni, procenta, podnosy_ondry=False)` | `svet.postav_svet()`, ostatní místa vyřadí z view layeru, Ondrovy podnosy schová. Nastaví render. Vrací `M` (materiály), `kol` (kolekce `Pribeh`) a souřadnice. |
| `nastav_render(engine, vzorky, rozliseni, procenta)` | `svet.nastav_pozadi` + `svet.nastav_render`, JPEG q 92, 30 fps, bez rozmazání pohybu. |
| `obed(kol, rodic, M, stav, loc, rotz, seed, nazev)` | Podnos FNUSA bez víka s obědem (kap. 5). |
| `sestra(kol, M, loc, rotz, desky, pero, nazev)` | Načte sestru z `figuriny.blend` (bez telefonu), obarví ji a na `IK_RUKA.L/R` přidá vazbu `cil` na empty. |
| `akce(s, [(název, od[, do]), …], prolnuti=8)` | Akce přes NLA s prolnutím. Cyklické se opakují do `do`. |
| `rychlost_chuze(s, akce)` | Rychlost kořene, při které chodidla neklouzají (1,25 m/s). |
| `Drah(body, f0, rychlost, rozjezd, dojezd, rotz_zacatek, rotz_konec)` | Hladká cesta po podlaze. `poloha(f) → (x, y, rotz°)`, konec v `d.f1`. |
| `zapec(s, f0, f1, poloha, podnos, nese, ruce, polozeny)` | Klíč na každý snímek: kořen sestry, podnos (v rukou podle kosti `DRZAK_PODNOSU`, nebo položený) a vliv IK rukou. |
| `pacient(kol, M, varianta)`, `pacient_pohyb`, `pacient_otoc_hlavu` | Pacient polosedí v Ondrově lůžku a hýbe hlavou (klíče na empty `…_KRK`). |
| `kamera(loc, cil, lens, fstop, fokus, f)` | Kamera `Kamera_zaber`, senzor 36 mm. S `f=` vloží klíč. |
| `render_still`, `zmensi`, `sloz_video` | Still, náhled 960 × 540 a video přes ffmpeg. |
| `argumenty()`, `prace(nazev, volba)`, `cesta_blendu(volba, nazev)` | Společné volby a výchozí cesty: `_prace/<nazev>/`, `sceny/<nazev>.blend`. |
| `uloz_scenu(cesta, nazev, f0, f1)` | Uloží scénu s dějem v klíčích (1920 × 1080, 30 fps, výstup renderu `//../_prace/<nazev>/final/f_####`, komprimovaně). |
| `najdi_ffmpeg()` | ffmpeg z PATH, na Macu i z `/opt/homebrew/bin` nebo `/usr/local/bin`. |
| `faze(f, a, b)`, `mezi_matice`, `mat_podnosu` | Smootherstep 0→1, prolnutí matic, matice podnosu. |

Konstanty pokoje (metry, JIP je v počátku světa): `LUZKO`, `STOLEK_DESKA` (horní plocha z 0,98), `PODNOS_STOLEK` (1,0; −0,45; 0,98; rotz 180°), `SESTRA_U_STOLKU` (1,42; −0,45; −90°), `OCI_PACIENTA`, `DVERE`, `OKNA`, `INFUZE`. Tabulka je v `SPOLECNE.md`.

Pozor:
- Sestra nedosáhne na Ondrovo místo podnosu (x 0,82), proto `PODNOS_STOLEK` x 1,0.
- Sestru nedávej do x < 1,38 v pásu y −0,55 … −0,35, projde sloupem stolku.
- Po `ps.akce()` dávej klíče jen do aktivní akce rigu (to dělají `umisti_sestru` a `zapec`), ne do NLA.

### 3.3 Klipové skripty: konvence
- Nahoře docstring s dějem po sekundách. Pod ním konstanty: časy, kamera, polohy, barvy.
- Funkce stavby (`postav`, `postav_scenu`, `priprav`) a děj:
  - klipy 1–3 počítají ve **snímcích** (1 = první snímek, konstanty `F_*`),
  - klipy 4–6 v **sekundách** (`t = (f − 1) / 30`, funkce `stav(t)`).
- Děj se zapéká jako klíč na každý snímek, takže scéna hraje i bez skriptu (`--blend`).
- Pracovní snímky `f_%04d.jpg` → ffmpeg → `.mp4`. Poslední snímek → `.jpg` (q 90) a náhled 960 × 540.

### 3.4 Jak se upravuje
**A) V kódu (doporučeno, změna vydrží):**
1. Změň konstantu nebo funkci (místa jsou v kap. 6).
2. Ověř stilly: `--jen-snimky 1,90,180 --procenta 50`.
3. Pusť `--animatik` a prohlédni `_prace/<nazev>/animatik.mp4`.
4. Pusť `--final`.
5. Volitelně `--blend`, ať je v `sceny/` aktuální scéna.

**B) Rovnou ve scéně `sceny/*.blend` (rychlé ladění kamery nebo materiálu):**
1. Uprav scénu.
2. Render › Render Animation (Ctrl+F12). Uložená scéna má výstup nastavený na `_prace/<nazev>/final/f_####.jpg`.
3. Slož video stejně jako skripty:
```bat
ffmpeg -y -framerate 30 -i f_%04d.jpg -vf "scale=out_range=tv,format=yuv420p" -color_range tv -c:v libx264 -preset slow -crf 20 -g 300 -sc_threshold 0 -pix_fmt yuv420p -movflags +faststart -an prezentace\v3\media\pribeh-4-stanice.mp4
```
- V souboru .bat piš `f_%%04d.jpg`, v příkazové řádce stačí `f_%04d.jpg`.
- Poslední snímek zkopíruj jako `.jpg` a zmenši ho na `nahled-N.jpg`.
- **Pozor:** další běh skriptu s `--blend` scénu přepíše a `--final` ji nečte (staví vše z kódu). Co má vydržet, přenes do kódu.

---

## 4. Figuríny (`figuriny.blend`)

### 4.1 Obsah knihovny
Kolekce `SESTRA`, `PACIENT`, `PACIENT_B`, `PACIENT_C`, `LUZKO`, `POMOCNE`.

**Sestra**
- `SESTRA_RIG`: armatura, 32 kostí, výška figuríny 1,71 m. Na počátku se dívá do **−y** a `.L` je **+x**. Natočení: `rotz = atan2(dx, −dy)`.
- Sítě (děti rigu): `SESTRA_TELO` (kůže), `SESTRA_HALENA`, `SESTRA_KAPSA`, `SESTRA_KALHOTY`, `SESTRA_BOTY`, `SESTRA_VLASY`.
- Rekvizity na kostech: `DESKY` (+ `DESKY_KLIP`, `DESKY_PAPIR`), `PERO`, `TELEFON` (+ `TELEFON_DISPLEJ`), `PODNOS_ZASTUPNY`.
  - Telefon a zástupný podnos se nenačítají.
  - Desky a pero zapne `ps.sestra(…, desky=True, pero=True)`.

| Kosti | Názvy |
|---|---|
| Deformační | `ROOT, PANEV, PATER, HRUDNIK, KRK, HLAVA, RAMENO.L/R, PAZE.L/R, PREDLOKTI.L/R, RUKA.L/R, STEHNO.L/R, LYTKO.L/R, CHODIDLO.L/R` |
| Ovládací | `IK_RUKA.L/R`, `IK_NOHA.L/R`, `POLE_LOKET.L/R`, `POLE_KOLENO.L/R` |
| Nosiče | `DRZAK_PODNOSU` (dno podnosu 0,36 m před ROOT, výška 1,0), `DESKY`, `PERO`, `TELEFON` |

IK:
- `PREDLOKTI.*` jde na `IK_RUKA.*` (řetěz 2, póly `POLE_LOKET.*`), `LYTKO.*` na `IK_NOHA.*`.
- `RUKA.*` kopíruje rotaci `IK_RUKA.*`.

Akce leží v NLA stopách rigu. `ps.sestra` je čte podle **názvu stopy**. Všechny jsou na místě (ROOT se nehýbe), chůzi dělá posun objektu rigu.

| Akce | Snímky | Co | Kde se používá |
|---|---|---|---|
| `chuze` | 1–27, cyklus 26 | chůze bez podnosu, 1,25 m/s | klip 2 (příchod) |
| `nese_podnos` | 1–27, cyklus 26 | chůze s podnosem | klipy 1, 2 |
| `poklada_vozik` / `bere_vozik` | 1–60 | položí / vezme podnos ve výšce 1,0 m; pustí / chytí na 30. snímku | klip 1 / klip 2 |
| `poklada` / `bere` | 1–60 | totéž pro nízký stůl 0,90 m | — |
| `sahne` | 1–56 | sáhne oběma rukama dopředu | — |
| `pise` | 1–128 | stojí a píše do desek | klip 3 (jen stabilní část 22–98) |
| `pise_sedi` | 1–58 | sedí a píše | — |
| `fotografuje`, `fotografuje_vozik` | 1–77 | s telefonem, **nepoužívat** | — |
| `SESTRA_chuze`, `SESTRA_chuze_podnos`, `SESTRA_polozi`, `SESTRA_vozik`, `SESTRA_navrat`, `SESTRA_foti`, `SESTRA_pise` | 27–77 | starší verze, příběh je nepoužívá | — |

Klip 4 akce nepoužívá: rig pózuje po snímcích sám (`poz_figuriny`: kroky, FK páteře, IK rukou).

**Pacient**
- Varianty `PACIENT`, `PACIENT_B` (hlava natočená), `PACIENT_C` (jiná poloha rukou).
- Každá má `…_TELO`, `…_PYZAMO`, `…_KRK` (empty, otočný bod hlavy), `…_HLAVA`, `…_VLASY`.
- Navíc `PRIKRYVKA`, `PRIKRYVKA_LEM` a `POLSTAR`.
- Knihovní lůžko (`LUZKO`: čela, matrace, rám, postranice, kola) se nepoužívá. Pacient leží v Ondrově lůžku přes `PACIENT_KOREN`, zádovou část dělá modrý kvádr `pacient_zada_luzka` pod 40°.

### 4.2 Materiály a barvy
Knihovní materiály `POR-*` se při načtení přepíšou materiály z `ps._materialy_pribeh` (`pribeh_spolecne.py`, ř. 366). Mapování síť → materiál je v `SESTRA_MAT` (ř. 433).

| Materiál | Barva | Drsnost |
|---|---|---|
| `fig_kuze` (sestra i pacient) | `#e6d8c6` | 0,85 |
| `fig_halena` / `fig_kalhoty` / `fig_kapsa` | `#f2f0ec` / `#eeece7` / `#e3e0d9` | 0,8 |
| `fig_boty` | `#e1e2e1` | 0,6 |
| `fig_vlasy` / `fig_vlasy_pacient` | `#c9b8a2` / `#c2b4a2` | 0,85 |
| `fig_pyzamo` | `#dfe6ee` | 0,82 |
| `fig_prikryvka` / `fig_povlak` | `#f3f2ee` / `#f7f6f2` | 0,88 / 0,85 |
| `fig_desky` / `fig_pero` | `#d9cdb8` / `#4a5a6e` | klip 3 má místo pera vlastní tužku `#8a8278` |

Změna oblečení nebo barev:
- Přepiš hex v `_materialy_pribeh`. Platí to najednou pro klipy 1–4 (stejná sestra, stejný pacient).
- `svet.material` vrací materiál podle jména z cache, takže barvu měň jen tady, ne dalším voláním se stejným jménem.
- Kvůli návaznosti měň figurínu vždy pro všechny klipy najednou a přerenderuj 1–4.

### 4.3 Známé limity figurín
- **Ruce jsou palčáky bez prstů** (tak jsou vymodelované). Úchop se dělá IK zápěstí a v detailu je vidět.
- **Bílá na bílé:** halena `#f2f0ec` proti stěně `#f6f1e8` splývá. Pomáhá modré lůžko, pumpy nebo podnos za postavou.
- **„Nahý“ dojem v klipu 4:** zepředu je kůže skoro stejně světlá jako halena a halena těsně kopíruje tělo s výrazným poprsím. Návrh posudku platí pro všechny klipy najednou: kůže `#dcc8ad`, halena a kalhoty `#f7f6f2` s drsností 0,7. Zatím neuděláno.
- **Upnutá halena s výstřihem a kapsa** (při nájezdu v klipu 2 tvar „J)“). Neřešeno.
- **Ploutvička v podpaží:** když jdou ruce dopředu, trčí z haleny cíp (klip 4, hlavně 0,1–0,8 s).
  - Corrective Smooth dělal ve 1080p tečky na ramenou, proto je v klipu 4 vypnutý (`HALENA_VYHLAZENI = False`).
  - Klip 1 ho má jen jako volbu (`--halena obe|halena`).
- **Zubaté švy na ramenou:** klip 1 je opravuje ořezem rubu haleny (backface culling ve `vyhlad_halenu`). Klipy 2–4 ho nemají. Doporučení: dát ho do `ps.sestra`.
- **Hrboly přikrývky u nohou pacienta:** klipy 1 a 2 je stlačují funkcí `uhlad_prikryvku`, klip 1 silou 0,85, klip 2 0,65 (malý rozdíl).
- **Pyžamo splývá s přikrývkou.** Návrh posudku: `fig_pyzamo` `#c8d4e2`, jen pro všechny klipy najednou.

---

## 5. Oběd na podnosu
`ps.obed(kol, rodic, M, stav, loc, rotz, seed)` v `pribeh_spolecne.py` (ř. 388) je kopie `svet.podnos` upravená pro příběh.
- Na podnosu FNUSA `#5f7a97` bez víka je polévka v tmavomodré misce, talíř, miska se salátem, příbor a `svet.listek` (čárový kód bez údajů).
- Počátek je ve středu dna podnosu, dlouhá osa je místní x a talíř je v +x.

| Stav | Talíř (`svet.jidlo_obed`) | Kapusta (`ps.kapusta`) | Polévka |
|---|---|---|---|
| `plny` | 3 plátky pečeně ve šťávě, 5 brambor s petrželkou | plná kupka | plná |
| `po_obede` | stav `pulka`: pečeně celá, brambory napůl, šmouhy a drobky | trochu ujedená | snědená, na dně zbytek a kousky |
| `cisty` | jen šmouhy | šmouha | prázdná |

- **Kde se mění jídlo:**
  - maso a brambory jsou v Ondrově `svet.jidlo_obed` (`svet.py`, ř. 566). Změna se projeví i v jeho `svet-uvod` a `svet-konec`, domluv se s Ondrou.
  - kapusta a polévka po obědě jsou v `ps.kapusta` a `ps.obed`.
- **Seed** mění jen náhodné detaily (tvary hromádek, drobky, lístky kapusty), ne složení. Náš talíř má všude `seed=3`: klipy 2, 3, 4 (třetí podnos) i klip 5 (`svet.jidlo_obed('pulka', seed=3)`). Klip 1 má `plny` se `seed=1`.
- Klip 4 dělá z `ps.obed` další dva obědy (`_podnos`):
  - frikasé `svet.jidlo('zbytky')`, seed 7, 64 g,
  - „maso snědené, brambory nechané“, seed 5, 162 g.
- Klip 5 bere Ondrův podnos z linky a talíř bez kapusty. Klip 6 má `svet.podnos('obed_cisty')`.

---

## 6. Klipy jeden po druhém

Čísla řádků platí pro stav skriptů z 28. 11. ve 21:00. Po úpravách se mohou posunout, proto hledej podle názvu.

### 6.1 Klip 1 `pribeh-1-prinasi` (slajd 1)
**Soubor** `pribeh_1_prinasi.py` · 6,0 s · 180 snímků · finál 96 vzorků.

| Čas | Děj |
|---|---|
| 0,0–1,1 s (sn. 1–34) | Sestra nese plný podnos od dveří podél lůžka ke stolku, 1,0 m/s, podnos o 7 cm výš než deska. |
| 0,6–2,2 s (sn. 20–68) | Pacient pomalu otočí a skloní hlavu k jídlu. |
| 0,8–2,1 s (sn. 26–64) | Sestra se otočí k pacientovi a podnos viditelně spustí na stolek, ve 2,1 s ho pustí. Ruce jsou dole ve 3,3 s (sn. 99). |
| 2,4–3,4 s (sn. 72–104) | Podívá se na pacienta. |
| 3,1–4,9 s (sn. 93–148) | Přenese váhu a nadechne se, aby nestála jako socha. |
| 5,2–6,0 s (sn. 156–180) | Vše stojí. |

**Kamera:** jemný jeřábový nájezd (smootherstep) z celku zleva u nohou lůžka (25,5 mm) na pohled 36° shora na podnos (34 mm), clona f/4,5.

**Levá třetina:** bílá stěna. První ~2 s v ní je zavřené světlé křídlo dveří. Sestra do ní nevstoupí, ale v 1. snímku je pata na x ≈ 652.

**Poslední snímek:** sestra x ≈ 740–1000, talíř ~212 × 124 px, hlava pacienta x ≈ 1620–1800.

**Kde měnit:**
- `F_CHUZE` ř. 60, `CESTA` ř. 61, `MERITKO_CHUZE` ř. 62, `NESE_VYS` ř. 64, `HALENA_REZIM` ř. 66,
- `KAMERA_START` ř. 72, `KAMERA_KONEC` ř. 75, `CLONA` ř. 76, `SILA_PRIKRYVKY` ř. 77, `MONITOR_BARVA` ř. 78, `STAVA_R_MAX` ř. 79,
- `postav` ř. 96, `zapec_vyse` ř. 131, `uhlad_prikryvku` ř. 181, `vyhlad_halenu` ř. 202, `uprav_stavu` ř. 232, `zesvetli_monitor` ř. 264, `dech_sestry` ř. 295, `pohled_sestry` ř. 348, `hlava_pacienta` ř. 377, `nastav_kameru` ř. 394, `main` ř. 483.

**Volby navíc:** `--rozsah A-B` (finál po dílech, díl s posledním snímkem klip složí), `--sloz` (jen složí video z hotových snímků), `--kamera-konec x,y,z,cx,cy,cz,mm`, `--halena bez|obe|halena`, `--engine CYCLES`.

**Posudek opravil:**
- konec kamery výš a víc shora (talíř 2,8× větší plocha),
- zadní stranu monitoru v matně šedé `#7d848c` (jen v tomto klipu),
- zubaté švy ořezem rubu haleny,
- šťávu zmenšenou do dna talíře,
- viditelné spuštění podnosu,
- dech sestry,
- víc stlačené hrboly přikrývky.

**Otevřené:**
- talíř má ~212 px (posudek chtěl 260, ale pak by sestra vylezla z obrazu nebo do levé třetiny),
- závoj slajdu 1 (kap. 8),
- halena a pyžamo (kap. 4.3).

### 6.2 Klip 2 `pribeh-2-odnasi` (slajd 1→2)
**Soubor** `pribeh_2_odnasi.py` · 6,0 s · 180 snímků · finál 96 vzorků.

| Čas | Děj |
|---|---|
| 0,0–0,4 s (sn. 1–12) | Sestra dojde posledním krokem ke stolku, příchod začal už před klipem (`F_CHUZE0 = −45`). Pacient k ní otočí hlavu. |
| 0,3–1,3 s (sn. 9–38) | `bere_vozik`: ruce dosednou na boky podnosu, na sn. 38 ho chytí. |
| 1,3–1,8 s (sn. 38–53) | Zvedne ho ze stolku a přitáhne k sobě. |
| 1,8–2,6 s (sn. 53–80) | Pomalá otočka od pacienta (~0,9 s). Pacient vrací pohled k oknu (sn. 59–104). |
| 1,9–3,0 s (sn. 59–90) | Dva kroky s podnosem ke kameře, pak stojí v nesoucí poloze. |
| 0,4–5,0 s (sn. 14–150) | Kamera plynule sjede obloukem nad nohama lůžka z vysokého celku od oken (30 mm, f/8) na talíř v rukou (40 mm, f/3,5). |
| 5,0–6,0 s (sn. 150–180) | Stojí. Detail shora z 3/4: pečeně celá, brambory napůl, ujedená kapusta, zbytek polévky, lísteček. |

**Levá třetina:** bílá stěna a podlaha po celou dobu. Podnos začíná na x ≈ 785.

**Kde měnit:**
- `N` ř. 49, `F_CHUZE0` ř. 50, `KAM_OD/KAM_DO` ř. 51, `KAM_STRED` ř. 52, `CIL_NIZ` ř. 56,
- `CESTA_PRICHOD` ř. 60, `CESTA_ODCHOD` ř. 62, `KAM0` ř. 67 (začátek), `KAM1` ř. 71 (konec vůči talíři), `ZACATKY` ř. 82,
- `pridej_drzeni` ř. 109, `pacient_hlava` ř. 133, `uhlad_prikryvku` ř. 148, `postav` ř. 171, `nastav_kameru` ř. 244, `main` ř. 365.

**Volby navíc:** `--rozsah A-B`, `--sloz`, `--kandidati` (konec z kamer `KANDIDATI`), `--zacatky [A,B,…]` (začátky ze `ZACATKY`), `--chuze0 N`.

**Posudek opravil:**
- přikrývku (kopie `uhlad_prikryvku` z klipu 1),
- nový úvodní záběr o 31° jinde a o 0,55 m výš než konec klipu 1, ať střih 1→2 není skok na místě,
- sestru v úvodu proti infuznímu stojanu, ne proti holé stěně,
- cíl kamery při nájezdu o 6 cm níž (`CIL_NIZ`).

**Otevřené:**
- v úvodním celku má talíř jen ~130 px, zbytky se čtou až po nájezdu,
- kapsa „J)“ při nájezdu,
- monitor je tu černý, v klipu 1 šedý,
- šťáva pod talířem tu není upravená (`uprav_stavu` z klipu 1 se nevolá); z tohoto úhlu ji ale vidět není.

### 6.3 Klip 3 `pribeh-3-papir` (slajd 2)
**Soubor** `pribeh_3_papir.py` · 7,83 s · 235 snímků (délka se počítá z délky šraf) · finál 64 vzorků.

**Místo:** Ondrova chodba u vozíku. Sestra stojí u bílé skříňky (`svet.skrinka`), na ní je podnos z klipu 2 a štos 26 karet.

| Čas | Děj |
|---|---|
| 0,0–0,4 s (sn. 1–12) | Detail zleva, hlava a rameno jsou mimo záběr. Tužka se snáší na kartu v deskách. |
| 0,4–1,7 s (sn. 12–50) | Jedním tahem nakreslí kruh talíře podle `karta-kresba.svg`, čára roste pod hrotem (IK pravé ruky). |
| 1,9–4,5 s (sn. 58–136) | Vyšrafuje levou půlku kruhu, tahy střídavě tam a zpět, bez „½“ a textu. Kamera pomalu najíždí. |
| 4,5–4,9 s (sn. 137–149) | Tužka přejde k rohu karty. |
| 4,9–6,5 s (sn. 149–195) | Kartu vysune zpod klipu, palčák sevře roh a nese ji bokem kolem desek na štos. Dosedne pootočená. Levá ruka spouští desky. |
| 6,5–7,0 s | Ruka kartu pustí, zvedne se o 9 cm a odejde k boku. |
| 7,0–7,83 s (sn. 211–235) | Kamera stojí, pohled shora na štos s čerstvou kartou, podnos vpravo. |

**Kamera:** z 58 mm a f/2,8 na 40 mm a f/4. Při nesení sleduje roh karty (`SLEDUJ`).

**Světlo:** „unavené“, chladnější bílá (`unavene_svetlo`, expozice +0,05).

**Levá třetina:** na konci čistá. Při psaní (0–4,7 s) v ní je neostré světlé předloktí s deskami (x ~360–860) a desky odjíždějí levou dolní částí obrazu (~6,0–6,4 s).

**Kde měnit:**
- `SESTRA_CHODBA` ř. 58, `SKRINKA` ř. 59, `PODNOS` ř. 60, `HROMADKA` ř. 61 (počet karet), `PERO_KOLMO…PERO_NAKLON` ř. 68–70,
- časy `F_KRUH0` ř. 74, `F_SRAFY0` ř. 76, `RYCHLOST_SRAF` ř. 77, `SKOK_SRAF` ř. 78, `F_KARTA_TRVANI` ř. 80, `VYSUN/ZDVIH/BOK` ř. 81–83, `F_STANI` ř. 84,
- `unavene_svetlo` ř. 337, `uklid_vozik` ř. 361 (schová víka ve vozíku), `postav` ř. 376, `uchop_pera` ř. 470, `roh_uchopu` ř. 536, `animuj` ř. 579,
- `SLEDUJ` ř. 752, `kamera` ř. 755 (`A_loc/A_cil` ř. 767, `B_loc/B_cil` ř. 770), `main` ř. 834.

**Posudek opravil:**
- karta už neprojíždí klipem a deskami,
- tužka je v pěsti,
- kartu nese palčák,
- šedá tužka místo modrého pera,
- světlo jasnější a chladnější,
- čitelnější štos s kresbami na posledních 8 kartách,
- pomalejší šrafování.

**Otevřené:**
- v 5,0–5,9 s (sn. 150–177) je palčák u dolního okraje a úchop je spíš tušený,
- hrot tužky při sevření prochází pod kartu (z kamery to vidět není),
- při psaní je obraz o kus tmavší než Ondrův svět,
- vozík v záběru chybí, místo se čte jen podle skříňky a madla,
- `--final` ukládá `.jpg` přes `ps.sloz_video` (ffmpeg `-q:v 2`), ne přesně v kvalitě 90.

### 6.4 Klip 4 `pribeh-4-stanice` (slajd 4)
**Soubor** `pribeh_4_stanice.py` · 9,0 s · 270 snímků · finál 64 vzorků a rozmazání pohybu 0,35. `--final` má výchozích 64 vzorků (stejně jako hotový klip).

**Místo:** jídelna, vlastní kopie Ondrovy linky upravená pro jednu figurínu. Liší se od Ondry takto:
- vozík je otočený o 90° otevřeným bokem ke stanici,
- **konzolová brána** má jen zadní sloupek a příčka nese 3D kameru a čtečku,
- koš na podlahové váze a displej na sloupku stojí před spojem stanice a stolu,
- koš na papír chybí, lísteček zůstává na podnosu.

Cyklus je 2,85 s na podnos. Při průjezdu bránou další podnos dotlačí ty předchozí na stůl.

| Podnos | Vytáhne | Brána | Čtečka blikne | Zbytky dopadnou | Displej | Tečka ustálení |
|---|---|---|---|---|---|---|
| 1 frikasé (maso zůstalo) | od začátku | 0,19–0,67 s | 0,38 s | 1,57 s | 64 g ve 2,00 s | 2,05 s |
| 2 „brambory nechané“ | 2,52 s | 3,04–3,52 s | 3,23 s | 4,42 s | 162 g ve 4,85 s | 4,90 s |
| 3 **náš** (pečeně celá, brambory napůl) | 5,37 s | 5,89–6,37 s | 6,08 s | 7,27 s | **108 g** v 7,70 s | 7,75 s |

- Mezi podnosy se váha vynuluje: 64 → 0 → 162 → 0 → 108.
- Kolem talíře pod kamerou se na ~0,75 s objeví zelená čárkovaná linka bez záře.
- 7,5–8,2 s: figurína se narovná a dívá se na náš talíř. Od 8,2 s (sn. 247) obraz stojí.

**Kamera:** pomalu krouží zepředu zprava, azimut −31° → −44°, ohnisko 28 → 27 mm, na konci je sklopená, ať je celý rám váhy v obraze.

**Poslední snímek (px):** náš talíř (1177, 480), čtečka (1026, 237), 3D kamera (1071, 231), displej (1383, 572), koš (1171, 721), hlava figuríny (942, 209), konec stolu (1768, 625).

**Levá třetina:** zeď, okno a dlažba. Boční stěna vozíku začíná na x ≈ 668–690, rezerva je jen 30–50 px.

**Kde měnit:**
- rozložení: `VOZIK_ROT` ř. 57, `KOS` ř. 62, `SLOUP` ř. 63, `HALENA_VYHLAZENI` ř. 73,
- `PODNOSY` ř. 81 (pořadí, stav, seed, patro, gramy), `CYKLUS` ř. 86, fáze `F_CHYT…F_TARA` ř. 90–106,
- `postav_linku` ř. 165 (brána: `brana_pricka` ř. 180), `_podnos` ř. 230, `postav_scenu` ř. 263,
- postoje `STANCE` ř. 369 a `PREDKLON` ř. 379, ruce `ruka` ř. 623,
- kamera `KAM_CIL` ř. 681, `KAM_UHEL` ř. 682 (pod ním `KAM_R`, `KAM_Z`, `KAM_LENS`), `kamera` ř. 689,
- `stav` ř. 724 (displej, čtečka, linka), `poz_figuriny` ř. 828, `zapec` ř. 998, `kontrola` ř. 1023, `_ffmpeg_video` ř. 1083, `main` ř. 1099.

**Volby navíc:**
- `--kontrola`: vypíše časy dějů, polohy v obraze, dosahy rukou a nejmenší vůli hlavy od brány, nerenderuje. Po změně postojů musí vyjít vůle ≥ 3 cm, dnes vychází 4,5 cm.
- `--detail`: kamera zblízka na figurínu.
- `--rozmazani S`, `--od N`, `--do N`, `--engine`.

**Posudek opravil:**
- hlava už neprojíždí bránou (konzolová brána a mezikrok `M`),
- náš podnos jde poslední (konec „• 108“),
- zdvojené číslice při rozmazání (klíče o půl snímku dřív),
- pomalejší výsyp,
- ruce nad deskou,
- výraznější čárkovaný obrys,
- jeden klíčový snímek (`-g 300`).

**Otevřené:**
- návaznost na klip 5 (kap. 8),
- vzhled figuríny a ploutvička v podpaží (kap. 4.3),
- zpětná otočka má špičku 275 °/s,
- drobná prolnutí, z kamery většinou skrytá: tělo ve vozíku při sahání (2,2–2,6 s a 5,1–5,5 s), kalhoty v noze stolku, předloktí v misce se salátem.

### 6.5 Klip 5 `pribeh-5-data` (slajd 4→8)
**Soubor** `pribeh_5_data.py` · 7,6 s · 228 snímků · finál 64 vzorků. Scénu staví bez `pribeh_spolecne`, z modulu bere jen cesty, ffmpeg a ukládání scény.

**Místo:**
- Ondrova jídelna (`svet.postav_jidelnu`) s jeho původní linkou ve stavu `linka_stav(4.2)`: podnos pod 3D kamerou, figurína a koš na papír jsou skryté.
- Pravá stěna je nahrazená průchodem do vlastní sesterny (`postav_sesternu`).

| Čas | Děj |
|---|---|
| 0,0–0,35 s | Stanice: talíř (pečeně celá, brambory napůl) v zeleném čárkovaném obrysu, displej „• 108“. |
| 0,35–1,1 s | Z talíře vyroste bílý kotouč (snímek 3D kamery) a zvedne se s obrysem pod kameru. |
| 1,1–2,4 s | Odpoutá se a zploští do karty „fotka“. Nakreslí se na ní obrys talíře, rámeček a obrysy masa a brambor, které se nekříží. |
| 0,9–2,5 s | Z displeje se vysune tmavý dílek „108“ a doletí vedle fotky. |
| 2,4–3,7 s | Z obrysů vyletí 8 dílků masa a 4 dílky brambor. Proletí před dílkem displeje (ten jemně pulzne), za ním dorostou a složí se v blok 3 × 2 × 2 (maso 72 g, brambory 36 g). |
| 3,8–4,95 s | Blok odletí do **InterSystems IRIS**: bílý válec ze tří disků s modrošedými spárami, bez loga. |
| 4,95–5,9 s | Z IRIS vede zelená linka na tablet na pultu sesterny. |
| 5,95–6,85 s | Tablet se rozjasní a naskočí přehled bez textu: kruh 28 % bylinka a zbytek rajče, tři pruhy (polévka, maso, brambory), pět teček dnů. |
| 6,85–7,6 s | Vše stojí. |

**Kamera:** začíná na stanici (44 mm) a plynule couvá na 24 mm, `T_KAMERA` 0–6,8 s.

**Levá třetina:** levá stěna, okno a dlažba. Od ~3,4 s sahá hrana vozíku na x ≈ 620–630, tedy asi 15 px do levé třetiny.

**`pribeh-5-data.json`** uvádí body pro HTML štítky v px posledního snímku 1920 × 1080:
- dnes `{"foto": [850, 350], "displej": [1100, 330], "blok": [1466, 436], "iris": [1440, 712], "tablet": [1719, 819]}`,
- znamenají střed fotky, střed dílku displeje, těžiště bloku dat, střed IRIS a střed obrazovky tabletu,
- počítají se projekcí (`pozice_json`) a zapíše je jen `--final`,
- blok a IRIS leží nad sebou ~275 px od sebe, štítky dej do strany.

**Kde měnit:**
- kamera `K_START` ř. 76, `K_KONEC` ř. 77,
- polohy prvků v px posledního snímku `OBR_FOTO` ř. 81, `OBR_DISP` ř. 82, `OBR_BLOK_A` ř. 83, `IRIS_POLOHA` ř. 86, `TABLET_POLOHA` ř. 89,
- barvy přehledu `TAB_RAJCE/TAB_BYLINKA` ř. 94 (tmavší základ, kalibrováno měřením; po změně světla sesterny změř znovu volbou `--tab-barvy`), obrysy `OBRYS_*` ř. 98–100, velikosti `S_FOTO`, `S_DISP` ř. 102–103 a `KOSTKA` ř. 106, časy `T_*` ř. 110–115,
- `postav_sesternu` ř. 271, `uprav_jidelnu` ř. 310, `postav_iris` ř. 390, `postav_tablet` ř. 443, `postav_data` ř. 485, `materialy_klipu` ř. 547, `stav` ř. 595, `pozice_json` ř. 757, `priprav` ř. 782, `main` ř. 849.

**Volby navíc:** `--cas T` (jeden snímek v čase T), `--media ADRESAR` (zkouška finálu mimo repo), `--nahled-cil SOUBOR`, `--tab-barvy "#r,#b;#r,#b"` (kalibrace barev tabletu), `--engine`.

**Posudek opravil:**
- IRIS už nevypadá jako druhý koš (odsunutý o 0,6 m, tři disky, studená bílá),
- dílky viditelně projdou displejem,
- přesné barvy rajče a bylinka na tabletu,
- obrysy se nekříží,
- lísteček zůstává na podnosu,
- kotouč neproblikne,
- vozík na začátku mimo levou třetinu,
- práh a podlaha sesterny,
- silnější linka,
- tablet se rozjasní až po lince,
- fotka visí v prostoru.

**Otevřené:**
- návaznost na klip 4 (kap. 8),
- sesterna je jen naznačená (štítek to musí dopovědět),
- IRIS má jas skoro jako stěna,
- talíř má na začátku jen ~85 px.

### 6.6 Klip 6 `pribeh-6-mycka` (slajd 8, volitelný)
**Soubor** `pribeh_6_mycka.py` · 3,0 s · 90 snímků · finál 96 vzorků. Scénu staví bez `pribeh_spolecne`, z modulu bere jen cesty, ffmpeg a ukládání scény.

**Místo:** Ondrova kuchyně (`svet.postav_kuchyni`) s vlastní pásovou myčkou u pravé obložené stěny: tunel s ústím v nerezovém rámečku, závěs z průsvitných PVC pásků, sprchová rampa, dva pryžové pásy, vana. Zavřený Ondrův vozík je jen v této scéně odsunutý.

| Čas | Děj |
|---|---|
| 0,0–0,1 s | Klid: podnos (talíř se šmouhami, prázdná miska, příbor, lísteček) na pásu, vpravo ústí se závěsem. |
| 0,1–2,05 s | Pás veze podnos 22 cm k ústí, kamera ho doprovází, objektiv 40 → 44 mm. |
| 0,15–1,8 s | Rampa pustí vodu: řídké průsvitné pruhy bez závoje. Podnos vlhne a leskne se. |
| 0,47–0,96 s | Linie vody přejede lísteček, ten zvlhne, zešedne a zvlní se. |
| 0,65–1,6 s | Lísteček se ztenčuje a rozpadá na kousky a pěnu, čárový kód zmizí poslední. |
| 1,8–1,95 s | Voda plynule zeslábne. |
| 1,95–2,3 s | Pěna praská, zůstane trocha bublinek a kapky. Pravý lem podnosu je 1,5 cm pod závěsem. |
| 2,3–3,0 s | Vše stojí. |

**Kamera:** zepředu zleva pod ~58° k pásu, sleduje podnos (`SLED`), ostří na lísteček.

**Levá třetina:** bílý obklad a světlé pásy. Text dej do horní poloviny levé třetiny, dole je jemné žebrování pásů.

**Kde měnit:**
- `MYCKA_POLOHA` ř. 68, `OTVOR_Y…` ř. 72, `X_RAMPA` ř. 75, `PODNOS_X0, PODNOS_DX` ř. 79, `T_JIZDA` ř. 80, `T_VODA` ř. 81, `LISTEK_XY` ř. 88, `KAM_A/KAM_B` ř. 95–96, `T_KAMERA` ř. 97,
- `obrazek_listku` ř. 220, `material_listku` ř. 252, `material_pasu` ř. 307, `material_vody` ř. 329, `materialy_mycky` ř. 407, `postav_mycku` ř. 452, `postav_podnos` ř. 523, `SIRKA_VEJIRE` ř. 585, `postav_vodu` ř. 593, `postav_rozpad` ř. 634,
- `stav` ř. 719 (`_stav_vody` ř. 744, `_stav_listku` ř. 822, `_stav_rozpadu` ř. 856), `kamera` ř. 888, `nastav` ř. 969 (výchozí vzorky podle režimu), `main` ř. 1046.

**Volby navíc:** `--kamery "lx,ly,lz,cx,cy,cz,lens;…"` se `--snimek N` (zkouška kamer), `--bez-renderu`, `--engine`.

**Opraveno:**
- posudek: vodní clona bez závoje a bez „smyté“ omáčky, myčka je poznat (posun děje o 12 cm a nová kamera), výraznější lísteček a pěna, světlejší nerez a pásy,
- technická kontrola: **blikání (z-fighting)** na vnitřní hraně ústí. Ve `postav_mycku` je vnitřní stěna tunelu `mycka_vnitrek_bok` (ř. 469) o 2 mm dál (`OTVOR_Y + 0.007`) a rámeček `mycka_ram_b` (ř. 477) o 1 mm blíž (`OTVOR_Y + 0.014`). Klip je po opravě přerenderovaný (commit `abd59d3`).

**Otevřené:**
- lísteček je malý (~120–140 px) a rozpouštění je drobné,
- šmouhy omáčky voda schválně nesmyje,
- klip zatím není na žádném slajdu.

---

## 7. Výstupy a konvence
- **Názvy:** `pribeh-N-<nazev>.mp4` a `.jpg` v `prezentace/v3/media/`, skript `pribeh_N_<nazev>.py`, náhled `nahled-N.jpg`, scéna `sceny/pribeh-N-<nazev>.blend`, pracovní složka `_prace/pribeh-N-<nazev>/`. Bez diakritiky.
- **Poslední snímek** videa je zároveň `.jpg` 1920 × 1080 v kvalitě 90 (slajd na něm stojí). Náhled je stejný snímek v 960 × 540.
- **Video:**
  - H.264 High, `yuv420p`, rozsah tv, `-color_range tv` (značky bt470bg jako Ondrova videa), 30 fps,
  - `libx264 -preset slow -crf 20`, `-movflags +faststart`, `-an` (bez zvuku), do 8 MB,
  - animatik má CRF 23.
- **Klíčové snímky:** klipy 1, 2, 4, 5 a 6 mají jediný I-snímek na začátku. Klip 3 má druhý v 6,1 s, při jízdě kamery, takže to není vidět. U klipů nad 250 snímků přidej `-g 300 -sc_threshold 0` jako v klipu 4, jinak x264 vloží klíčový snímek do stojícího konce a kvalita cukne.
- **Konec:** posledních 0,5–1 s obraz stojí, ověřuje se rozdílem snímků. Klipy se pouštějí na stisk a zůstanou stát na posledním snímku.
- **Render:** EEVEE přes `svet.nastav_render`: raytracing, AO (`svet.pridej_ao`), AgX Medium High Contrast, expozice −0,25. Klip 3 má expozici +0,05.

---

## 8. Známé problémy a otevřené body

1. **Návaznost 4 → 5 (rozhoduje Dan nebo Ondra).** Gramy už sedí, oba klipy mají 108 g. Scéna se ale liší:
   - klip 4 má konzolovou bránu, vozík bokem, koš na váze před stolem, displej u stolu, tři podnosy a figurínu,
   - klip 5 má Ondrovu linku: brána na dvou sloupcích, vozík pod 35°, koš a displej na konci stolu, jeden podnos, žádná figurína.

   Když jdou klipy po sobě, skok je vidět. Řešení:
   - (a) klip 5 postavit přes `pribeh_4_stanice.postav_linku`, nebo aspoň převzít `VOZIK_ROT`, `KOS`, `SLOUP`, `DISPLEJ_YAW` a konzolovou bránu; přepočítat `OBR_*`, `IRIS_POLOHA`, `TABLET_POLOHA` a kameru a přerenderovat 5,
   - (b) vrátit do klipu 4 Ondrovu bránu; pak ale znovu hlídat hlavu figuríny v bráně (`--kontrola`),
   - (c) nechat a na slajdu mezi klipy prolnout.
2. **Vzhled figuríny v klipu 4** („nahý“ dojem, ploutvička v podpaží), viz 4.3. Opravuj jen v `ps._materialy_pribeh` pro všechny klipy a přerenderuj 1–4.
3. **Závoj na slajdu 1.** Na `#s-uvod .svet-zavoj` (`css/s01-predstavte-si.css`) je porcelán 90 % u x = 0, 74 % u x = 576 a průhledný je až od x ≈ 998.
   - Sestru z klipu 1 (x ≈ 740–1000) tak zahalí ze 45 až 0 %.
   - Pro `pribeh-1` je potřeba závoj zúžit zhruba na x < 700. CSS mění Ondra.
   - Podobný závoj je na slajdu 4 (`#s-samo`, 82 % u x = 576): fotka z klipu 5 (x 850) pod ním má asi 30 %.
4. **Šťáva přes dno talíře** v Ondrově `svet.jidlo_obed` (`svet.py` ř. 582).
   - Hnědý disk `stava` (r 0,062 × 1,12) je větší než ploché dno talíře (r 0,082) a pod okrajem talíře prosvítá. Je to vidět i v `svet-uvod.jpg`.
   - Klip 1 to obchází po svém (`uprav_stavu`), ostatní klipy ne.
   - Správná oprava je ve `svet.py` (zmenšit nebo posunout `stava`) a udělá ji Ondra.
5. **Hranice levé třetiny:** vozík v klipech 4 a 5 sahá ke x ≈ 625–690. Text na slajdech nedávej až k 640, nech rezervu ~60 px.
6. **Zadní strana monitoru:** v klipu 1 je matně šedá `#7d848c` (`zesvetli_monitor`), v klipu 2 černá (Ondrova). Pro shodu zkopíruj `zesvetli_monitor` do klipu 2, nebo ho dej do `ps.postav_jip_pribeh`.
7. **Úpravy jen v klipu 1:** ořez rubu haleny, šťáva a síla hrbolů 0,85. Klipy 2 a 3 je nemají. Kandidáti do společného modulu.
8. **Blikání v klipu 6 je opravené** (6.6). Kdo bude stavět geometrii s plochami v jedné rovině, ať je posune aspoň o 1–2 mm.
9. `ps.sloz_video` ukládá `.jpg` přes ffmpeg `-q:v 2`, ne v kvalitě 90. Týká se finálu klipu 3.
10. `svet.py` se ve 20:01 změnil (Ondra přidal `hero_*` a stav `hero`).
    - Klipy 2 a 5 jsou vyrenderované s verzí z 18:26, klipy 1, 3, 4 a 6 už s novou.
    - Funkce, které klipy používají, se nezměnily.

---

## 9. Jak přidat nový klip
1. Zkopíruj nejbližší skript jako `pribeh_7_<nazev>.py`:
   - se sestrou v pokoji JIP klip 1 nebo 2,
   - jiné místo ze světa klip 3 (`svet.postav_svet` a nechat jedno místo),
   - bez figuríny klip 5 nebo 6.
2. Nahoře nastav `NAZEV = 'pribeh-7-<nazev>'`, délku a snímky. Docstring napiš jako děj po sekundách.
3. Scénu postav ze `svet.py` a `pribeh_spolecne`. Jídlo dávej přes `ps.obed`, sestru přes `ps.sestra`, kameru přes `ps.kamera(…, f=)` nebo vlastní klíče na každý snímek.
4. Děj napiš jako funkci času nebo snímku a zapeč ho na každý snímek (`ps.zapec` nebo vlastní `stav(t, f)`), ať funguje `--blend`.
5. Převezmi `main()` se společnými volbami (`--nahled`, `--animatik`, `--final`, `--blend`, `--prace`, `--vzorky`, `--procenta`, `--jen-snimky`) a skládání videa z kap. 7.
6. Postupně pusť `--jen-snimky` → `--animatik` → `--final`. Zkontroluj levou třetinu, stojící konec a to, že v obraze není text ani obličej.

---

## 10. Pravidla stylu (ze zadání, povinná)
- **Den, světlo, porcelán:** měkké denní světlo z oken, světlé matné povrchy. Žádná noc, tma, mlha, svítící body ani záře.
- **Barvy z `prezentace/v3/css/00-tema.css`:**
  - porcelán `#f6f2ea`,
  - podnos FNUSA `#5f7a97`,
  - rajče `#d4512b` = zbytky,
  - bylinka `#2f7a4c` = snězeno a Dosyta,
  - tužka `#8a8278` = dnešní stav,
  - modré lůžko a žlutá židle jako na fotkách JIP.
- **Prostředí podle fotek FNUSA a společného světa:** pokoj JIP, chodba s vozíkem, jídelna se stanicí, kuchyně.
- **Lidé:** hliněné figuríny bez obličeje, sestra v bílém, pacient v posteli. Žádné skutečné osoby.
- **Podnosy bez vík.** Lísteček má čárový kód bez čitelných údajů a je samorozpouštěcí: rozpustí se v myčce, nikdo ho neodlepuje ani nevyhazuje.
- **Žádný text v renderu** (jediná výjimka je 7segmentový displej váhy). Čísla a popisky dává HTML přes video.
- **Kompozice:** levá třetina (x < 640) klidná a světlá, tam přijde text. Děj je vpravo.
- **Pohyb:** ease in/out, kamera pomalu, na konci 0,5–1 s stojí. Klip má 5–9 s a nejvýš ~8 MB.
