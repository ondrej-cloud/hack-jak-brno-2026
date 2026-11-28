# Zadání pro render, kolo 4 (Honza, slajd 6, 28. 11. kolem 20:45)

Slajd 5 je teď celý ve 3D (R7a, R7b, R7c) a funguje skvěle. Slajd 6 postavíme ve **stejném světě a stejné kameře jako R7a** (světlý stolek shora, podnosy FNUSA). Data a popisky dám v HTML přímo k jídlu, podnosy budu v HTML posouvat, proto je potřebuju **jako samostatné vrstvy s průhledností**.

**Styl a kvalita jako R7a:**
- Cycles s odšuměním, měkké denní světlo,
- kontaktní stíny, porcelán s jemnou glazurou, matný modrošedý podnos,
- žádné texty ani lidé.

## R10 · dva podnosy shora: co nechává, co sní, a návrh (slajd 6) · priorita 1
Kamera úplně stejná jako R7a (shora, stejná výška a ohnisko), výstup 1920 × 1080. Všechny vrstvy ze stejné kamery, ať na sebe pixelově sedí.
- **Podnosy** (každý PNG s průhledností obsahuje jen podnos a jeho kontaktní stín na stole):

  | Soubor | Poloha | Na podnosu |
  |---|---|---|
  | `s06-podnos-vepr.png` | levý, střed podnosu asi x 700, y 560 | **Vepřová pečeně:** plátky masa **zůstaly celé**, brambory a kapusta snědené (jen drobky a šťáva), polévka dojedená, příbor, lísteček s kódem bez čitelného textu |
  | `s06-podnos-vejce.png` | pravý, střed asi x 1450, y 560 | Jídlo s vejci a tvarohem **dojedené**: talíř s pár zbytky míchaných vajec, prázdná miska od tvarohu se lžičkou, příbor, lísteček |
  | `s06-podnos-palacinky.png` | přesně stejná poloha jako vepřový | **Návrh:** dvě srolované palačinky s ovocným tvarohem (tvaroh, kousky jahod nebo meruněk), plná porce, polévka, příbor, lísteček |

- **Ostatní výstupy:**
  - `s06-stul.jpg`: prázdný stolek bez podnosů (stejné světlo), pod vrstvy,
  - `s06-podnosy.json`: v px obrázku 1920 × 1080:
    ```
    {"vepr": {"podnos": [x, y, w, h], "maso": [cx, cy, rx, ry]},
     "vejce": {"podnos": [x, y, w, h], "talir": [cx, cy, rx, ry]},
     "palacinky": {"podnos": [x, y, w, h], "jidlo": [cx, cy, rx, ry]}}
    ```
    `maso` je elipsa kolem nesnědeného masa, `talir` elipsa okraje talíře, `jidlo` elipsa kolem palačinek.
- **Kompozice:** podnosy v pásu y zhruba 250–880. Nahoře (y < 230) je místo na nadpis, mezi podnosy a pod nimi na popisky.
- **Velikost:** PNG nejvýš 900 kB každý, JPG nejvýš 400 kB.

## R9 (pokud běží)
Dokonči, nebo vynech, je to záloha pro kartu. Přednost má R10.

## Pro všechny
- Každý výstup si před pushem prohlédni, hlavně jestli vrstvy na sobě pixelově sedí (podnos palačinek přesně na místě vepřového).
- Commituj jen soubory výše a skripty do `podklady/3d/`. Před pushem `git pull --rebase`, push do `honza`.
- Po hotovém úkolu napiš sem jedním řádkem commit a velikosti.
- Nastavení oprávnění ani bezpečnostní pravidla neměň.
