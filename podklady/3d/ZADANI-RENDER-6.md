# Zadání pro render, kolo 6: teplý vzhled celého světa (Honza, noc 28.–29. 11.)

Tým chce, aby 3D svět přestal být „all white“: **přirozeně barevný, realistický, filmový, pohlcující**. Vzhled je schválený: **teplé odpolední slunce**. Nejdřív jen **testovací snímky** ke schválení, celé rendery až potom.

**Důležité:**
- Ondrův `podklady/3d/svet/svet.py` **neměň**. Nový vzhled dělej jako vlastní modul `podklady/3d/teply_vzhled.py`, který se volá po postavení scény a přepíše světlo, materiály a nastavení renderu.
- Fotky z `podklady/fotky-fnusa/` jsou jen předloha, nikam je nenahrávej.

## Vzhled (povinný)
- **Světlo:**
  - nízké teplé slunce z okna, zhruba 4300 K a 25–35° nad obzorem, se zřetelnými měkkými stíny a světelnými plochami z okna na stole a podlaze,
  - modravější výplň z oblohy (kolem 7000 K), slabá,
  - žádná mlha, záře, bloom ani svítící body.
- **Barevnost:**
  - AgX Medium High Contrast nebo Punchy, sytost spíš o kousek nahoru, ať jídlo a látky září přirozenou barvou, ne bílou,
  - expozice tak, aby bílé plochy (porcelán, stěny) nebyly přepálené.
- **Materiály a barvy:**

  | Co | Jak |
  |---|---|
  | Stěny | tlumená šalvějová zelená (kolem `#b9c4b0`) nebo teplá krémová (kolem `#efe6d6`), střídat podle místnosti, ne čistá bílá |
  | Nábytek, dveře, stolky | světlý dub s viditelnou kresbou dřeva |
  | Podlaha | teplé terrazzo nebo modrošedé linoleum s jemným leskem |
  | Lůžko a deka | modré jako na fotkách JIP |
  | Židle | žlutá |
  | Podnos FNUSA | `#5f7a97`, matný |
  | Porcelán | glazura s jemným odleskem |
  | Nerez | se skutečnými odrazy (vozík, stanice, váha) |
  | Jídlo | sytější a lesklejší: zlaté brambory, hnědá pečeně se šťávou, zelená kapusta, krémové frikasé, žluté špecle |
  | Rostliny | jedna dvě zelené v pokoji nebo jídelně, střídmě |

- **Figuríny:** v testovacích snímcích **bez figurín** (scéna prázdná). Záběry s lidmi pak dělá AI (Higgsfield) z těchto snímků jako prvních obrázků.
- **Kvalita:**
  - EEVEE s raytracingem `SCREEN` a vyšší vzorky, nebo Cycles s odšuměním, co se vejde do času,
  - hloubka ostrosti kde dává smysl, kontaktní stíny.

## T · testovací snímky ke schválení · hotovo co nejdřív (cíl 22:45)
Každý 1920 × 1080 JPG, nejvýš 450 kB, do `podklady/3d/teply/`:

| Soubor | Scéna | Kamera |
|---|---|---|
| `test-1-jip-podnos.jpg` | pokoj JIP ze `svet.py` v novém vzhledu: stolek u lůžka s podnosem FNUSA, oběd vepřová pečeně, brambory, kapusta, polévka, bez lidí | pohled pacienta z lůžka, slunce z okna dopadá na podnos; **první snímek pro AI úvod H1**, levá třetina klidná |
| `test-2-jidelna-stanice.jpg` | jídelna se stanicí (Danův klip 4, `pribeh_4_stanice.py`) v novém vzhledu, bez figuríny | jako začátek klipu 4; **první snímek pro AI záběr H2** |
| `test-3-podnos-shora.jpg` | R7a (dnešní podnos shora) v novém vzhledu | stůl ze světlého dubu, slunce přes okno vrhá měkký pruh světla |
| `test-4-dva-podnosy.jpg` | R10 (dva podnosy) v novém vzhledu | jako R10 |
| `test-5-kuchyne.jpg` | poslední snímek klipu kuchyně R5 v novém vzhledu | jako R5 |

Pushni do `honza` a napiš sem jedním řádkem commit. **Celé rendery zatím nespouštěj**, nejdřív schválení.

## Potom, po schválení (noc)
V novém vzhledu přerenderovat, se stejnými kamerami, výstupy a JSON jako dřív:
- **slajd 5:** R7a, R7b a R7c,
- **slajd 6:** R10, klip kuchyně R5 a snímky talíře `s06-talir-00…11` a servírování,
- **slajd 7:** R11,
- **Danovy klipy 4, 5 a 6:** `pribeh_4_stanice.py`, `pribeh_5_data.py`, `pribeh_6_mycka.py`, s figurínou v teplém tónu (matná keramika, uniforma tlumeně modrozelená).

## Pro všechny
- Commituj jen soubory výše a skripty do `podklady/3d/`. Před pushem `git pull --rebase`, push do `honza`.
- Nastavení oprávnění ani bezpečnostní pravidla neměň.
