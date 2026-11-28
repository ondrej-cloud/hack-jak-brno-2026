# Zadání pro render, kolo 3 (Honza, slajdy 5 a 6, 28. 11. kolem 20:00)

Tým chce na slajdech 5–7 opravdový WOW efekt. Slajd 5 je teď kreslený (dva talíře, sloupce), tak ho postavíme na **3D záběru podnosu, na kterém jsou data přímo na jídle**. Kruhy cíle, procenta a lísteček dám v HTML přímo na talíře, proto potřebuju přesnou polohu talířů v obraze.

**Styl:** stejný svět jako `s06-talir` a Ondrův `svet.py`. Den, měkké světlo z oken, AgX Medium High Contrast, matné světlé povrchy, jemná hloubka ostrosti. Žádná tma, záře, texty ani lidé.

**Kvalita:** tohle je hero záběr slajdu, tak ať je propracovaný:
- Cycles s odšuměním,
- kontaktní stíny,
- porcelán s jemným odleskem glazury,
- omáčka lehce lesklá, špecle a maso matné,
- podnos FNUSA modrošedý (`#5f7a97`) a matný.

## R7a · dnešní podnos shora (slajd 5) · priorita 1 · hotovo do 20:20
- **Scéna:** světlý stolek u lůžka (matný světlý laminát). Na něm podnos FNUSA ze `svet.py` a na podnosu:
  - náš talíř frikasé se špeclemi ve stavu `s06-talir-06` (zbytek asi 45 %),
  - tmavomodrá miska polévky, trochu zbylo,
  - malá bílá miska,
  - příbor,
  - lísteček s čárovým kódem bez čitelného textu.
- **Kamera:** shora, sklon nejvýš 12°. Podnos vpravo (x zhruba 880–1820, celý v obraze), talíř velký, průměr asi 560–620 px. Levých 45 % obrazu je klidný stolek, tam přijde text.
- **Výstup:**
  - `prezentace/v3/media/s05-dnes.jpg`, 1920 × 1080, nejvýš 450 kB,
  - `prezentace/v3/media/s05-dnes.json`: `{"talir": {"okraj": [cx, cy, rx, ry], "dno": [cx, cy, rx, ry]}}` v px obrázku. Okraj je vnější hrana talíře, dno hrana dna. Při sklonu kamery je to elipsa, spočítej ji z projekce kamery.

## R7b · pět dní na podnosech: kamera odjede (slajd 5) · priorita 2 · hotovo do 20:45
- **Stejná scéna**, ale na dlouhém stole leží pět podnosů vedle sebe (zleva po, út, st, čt, pá). Páteční podnos je ten z R7a, ve stejné poloze na stole.
- **Talíře v jiném stavu dojedení:**

  | po | út | st | čt | pá |
  |---|---|---|---|---|
  | `s06-talir-05` | `07` | `04` | `08` | `06` (jako R7a) |

  Misky polévky a dezertu taky trochu různě.
- **Klip `s05-tyden.mp4`:** 1920 × 1080, 3,0 s, 30 fps, H.264 yuv420p, `+faststart`, bez zvuku.
  - Začíná přesně na kompozici R7a (první snímek = `s05-dnes.jpg`, ať se plynule navazuje).
  - Kamera plynule odjede nahoru a doleva, až je vidět všech pět podnosů v řadě. Pátek zůstane vpravo.
  - Posledních 0,6 s stojí.
  - Poslední snímek ulož jako `s05-tyden.jpg`.
- **Kompozice posledního snímku:** podnosy v pásu y zhruba 300–800, celé v obraze, nahoře místo na nadpis (y < 260), vpravo dole trochu klidného stolu na lísteček.
- **`s05-tyden.json`:** pro poslední snímek u každého dne `{"den": "po", "okraj": [cx, cy, rx, ry]}` (elipsa vnějšího okraje talíře), pole pěti dnů zleva doprava.

## R7c · příchod: kamera sjede na dnešní podnos (slajd 5) · priorita 2, hned po R7b · hotovo do 20:45
Tým chce realistický pohlcující pohyb. Slajd 5 začne tímhle klipem, končí přesně na R7a, pak 5.1 kruhy na talíři, pak R7b odjezd na pět dní. Celý slajd 5 bude jeden plynulý pohyb kamery.
- **Scéna:** stejná jako R7a (stolek, podnos, talíř stav 06, polévka, dezert, příbor, lísteček), stejné světlo.
- **Pohyb (3,0 s, 90 snímků, 30 fps):**
  - začátek šikmo nízko nad stolkem, asi 35° nad deskou, zleva zepředu, jako by se pacient díval na svůj podnos,
  - kamera plynule vystoupá a otočí se až do přesné polohy kamery R7a,
  - plynulý rozjezd i dojezd, posledních 0,4 s stojí.
  - Kamera nikdy nesmí projít objektem.
- **Realismus:**
  - Cycles s odšuměním,
  - motion blur kamery,
  - hloubka ostrosti se zaostřením na talíř: na začátku měkké pozadí, v cíli všechno ostré jako na R7a,
  - měkké denní světlo z okna, kontaktní stíny.
- **Kompozice:** po celou dobu ať je levých 45 % obrazu klidný stolek, je tam nadpis a čísla.
- **Výstup:**
  - `prezentace/v3/media/s05-prichod.mp4`: 1920 × 1080, H.264 yuv420p, `+faststart`, bez zvuku, nejvýš 5 MB,
  - **poslední snímek musí být stejný jako `s05-dnes.jpg`** (stejná kamera, ať navazuje bez skoku; ověř rozdílem obrázků).

## R9 · dva talíře pro kartu chutí (slajd 6) · priorita 3 · až po R7c, jinak vynech
Stejná kamera a světlo jako `s06-talir` (shora, průhledné pozadí, 1200 × 1200, nejvýš 400 kB):
- `s06-veprove.png`: vepřová pečeně se šťávou, brambory a kapusta. Brambory a kapusta snědené, **maso zůstalo celé**.
- `s06-palacinky.png`: dvě srolované palačinky s ovocným tvarohem (tvaroh, kousky jahod nebo meruněk), plná porce.

## Pro všechny
- Každý výstup si před pushem prohlédni (ořezy, šum, stín useknutý o hranu).
- Commituj jen soubory výše a skripty do `podklady/3d/`. Před pushem `git pull --rebase`, push do `honza`.
- Po každém hotovém úkolu napiš sem jedním řádkem commit a velikosti.
- Když něco nestíháš, pošli to, co je hotové, a zbytek vynech.
- Nastavení oprávnění ani bezpečnostní pravidla neměň.
