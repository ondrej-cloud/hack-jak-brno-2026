# Zadání pro render, kolo 5 (Honza, slajd 7, 28. 11. kolem 21:30)

Slajdy 5 a 6 jsou ve 3D (R7a–c, R10) a fungují skvěle. Slajd 7 („Funguje to.“) dostane stejný svět: stolek shora, stejné světlo a kamera jako R7a. Čísla jdou z testu proti váze: **jen fotka se plete o 61 g na nádobu, s váhou máme gramy přesně**. Na scéně ukážeme dva stejné talíře, jeden „jen fotka“, druhý „s váhou“, a vlevo jako důkaz vytištěnou skutečnou fotku z vážení.

**Styl a kvalita jako R7a:** Cycles s odšuměním, měkké denní světlo, kontaktní stíny, porcelán s glazurou. Žádné texty ani lidé.

## R11 · stolek se dvěma talíři a fotkou z vážení (slajd 7) · priorita 1
Kamera stejná jako R7a (shora, sklon nejvýš 12°), výstup 1920 × 1080:
- **Vlevo, vytištěná fotka:** leží na stole, mírně natočená (asi −5°), jako fotka z instantního fotoaparátu s bílým okrajem.
  - Obraz je skutečná fotka `prezentace/v3/media/s07-vazeni.jpg` (poměr 3 : 4), namapovaná jako textura, nepřebarvená.
  - Velikost v obraze asi 400 × 530 px včetně okraje, střed kolem x 360, y 600.
  - Papír lehce matný, jemný kontaktní stín.
- **Uprostřed, talíř A „jen fotka“:** náš talíř se zbytky ve stavu `s06-talir-06`, leží přímo na stole. Střed kolem x 930, y 590, průměr asi 430 px.
- **Vpravo, talíř B „s váhou“:** stejný talíř ve stejném stavu, ale stojí na plošině nerezové váhy ESW z `podklady/3d/svet/vaha-esw-kbelik.blend` (bez kbelíku). Střed talíře kolem x 1480, y 560. Plošina je vidět kolem talíře, tělo váhy s panelem displeje směřuje ke kameře dolů.
- **Nahoře** (y < 240) klidný stůl na nadpis, **dole** pod talíři (y 800–1000) místo na popisky a displeje.
- **Výstup:**
  - `prezentace/v3/media/s07-stul.jpg`, 1920 × 1080, nejvýš 450 kB,
  - `prezentace/v3/media/s07-stul.json`:
    ```
    {"fotka": [x, y, w, h, uhel_st],
     "talirA": [cx, cy, rx, ry],
     "talirB": [cx, cy, rx, ry],
     "displej": [x, y, w, h] nebo null,
     "slozkyA": {"specle": [cx, cy, rx, ry], "frikase": [cx, cy, rx, ry]}}
    ```
    - `fotka` = obdélník vytištěné fotky včetně okraje a její natočení ve stupních,
    - `displej` = displej váhy, pokud je vidět,
    - `slozkyA` = elipsy kolem zbytku špeclí a zbytku frikasé na talíři A (na ně v HTML nakreslím „odhad z fotky“).

## Pro všechny
- Výstup si před pushem prohlédni (fotka čitelná a nepřebarvená, talíře stejné, ořezy).
- Commituj jen soubory výše a skripty do `podklady/3d/`. Před pushem `git pull --rebase`, push do `honza`.
- Po hotovém úkolu napiš sem jedním řádkem commit a velikosti.
- Nastavení oprávnění ani bezpečnostní pravidla neměň.
