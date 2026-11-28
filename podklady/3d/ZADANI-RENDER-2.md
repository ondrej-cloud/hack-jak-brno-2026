# Zadání pro render, kolo 2 (Honza, slajdy 5–7, 28. 11. kolem 19:00)

Rendery z kola 1 (`s06-talir-00…11.png`, `s07-vaha.png`) jsou v prezentaci a fungují. Teď dvě věci navíc, aby slajdy 5 a 6 měly stejný 3D svět jako zbytek prezentace. Styl Dosyty: den, porcelán, měkké světlo, AgX Medium High Contrast, žádná tma, záře, texty ani lidé.

## R4 · prázdný talíř shora (slajd 5) · priorita 1 · hotovo do 19:25
Na slajdu 5 jsou dva talíře shora a jejich okraj je kruh cíle (1 900 kcal, 70 g bílkovin). Teď jsou kreslené, chci tam stejný 3D talíř jako na slajdu 6.
- Stejná scéna, kamera a světlo jako `s06-talir` (`podklady/3d/scena_5_7.py`), stejný talíř FNUSA. Bez jídla, drobků i šmouh, čistý porcelán.
- Talíř se v prezentaci při příjezdu otáčí, proto ať je stín měkký a skoro soustředný (světlo spíš shora) a končí aspoň 20 px před okrajem obrázku.
- Výstup: `prezentace/v3/media/s05-talir-prazdny.png`, 1200 × 1200, průhledné pozadí, talíř přesně ve stejné poloze a velikosti jako na `s06-talir-00.png`, nejvýš 350 kB.
- K tomu `prezentace/v3/media/s05-talir-prazdny.json`: `{"stred": [x, y], "r_okraj": R, "r_dno": r}` v px obrázku 1200 × 1200. Je to střed talíře, poloměr vnějšího okraje a poloměr hrany dna (kde začíná okraj). Spočítej je z geometrie a projekce kamery, ne od oka.

## R5 · kuchyně: kamera najede k vozíku s vrácenými podnosy (slajd 6) · priorita 2 · hotovo do 20:10, jinak vynech
Na kroku „A kuchyně vidí, co se vrací“ se teď prolne statický snímek `prezentace/v3/media/svet-kuchyne.jpg` (rozostřený, vlevo porcelánový závoj). Chci místo něj krátký klip ve stejném světě.
- **Svět:** `podklady/3d/svet/` (Ondrův `svet.py` a `modely/Kuchyne.glb`). Nejdřív `git pull origin main`.
- **Děj (3,0 s, 90 snímků, 30 fps):**
  - pomalý nájezd kamery (dolly in, lehce zleva doprava) od celkového pohledu jako na `svet-kuchyne.jpg` k nerezovému vozíku s modrošedými podnosy,
  - na podnosech talíře se zbytky: náš talíř z `podklady/3d/svet/talir-frikase-specle.blend`, stav 11 (zbylá třetina), u některých podnosů méně,
  - posledních 0,5 s kamera stojí.
- **Kompozice:** levých 45 % obrazu (x < 860) ať je klidných (stěna, dlažba), je tam karta s textem.
- **Výstup:**
  - `prezentace/v3/media/s06-kuchyne.mp4`: 1920 × 1080, 30 fps, H.264 yuv420p, `+faststart`, bez zvuku, nejvýš 6 MB,
  - poslední snímek `prezentace/v3/media/s06-kuchyne.jpg`, nejvýš 300 kB.
- **Render:** Cycles s odšuměním, nebo EEVEE, ať to stihneš do 20:10. Když import světa nebo render do 20:10 nepůjde, nech to být a napiš proč.

## R6 · talíř se naservíruje (přechod ze slajdu 5 na 6) · hotovo do 19:55, jinak vynech
Slajd 5 končí prázdným talířem (kruh cíle), slajd 6 začíná plným talířem. Chci, aby při příjezdu slajdu 6 na prázdný talíř přistálo jídlo. Talíř pak projde celým příběhem: cíl → naservírováno → dojedeno → třetina se vrací.
- Stejná scéna, kamera a světlo jako `s06-talir` (ne jako R4, tady má být stín stejný jako u snímků 00–11).
- 8 snímků `prezentace/v3/media/s06-servirovani-00.png` … `07.png`, 1200 × 1200, průhledné pozadí, každý nejvýš 400 kB:
  - 00 = prázdný čistý talíř,
  - 01–03: naběračkou přistanou špecle (hromádka roste, mírně dosedne),
  - 04–06: vedle se nalije frikasé (omáčka se rozlije, pak maso a zelenina),
  - 07 = plná porce, **pixelově stejná jako `s06-talir-00.png`**, ať navazuje na dojídání bez skoku.
- Bez drobků a šmouh, porce jako na 00.

## Pro všechny
- Hotový obrázek si před pushem prohlédni (stín useknutý o hranu, artefakty, šum).
- Commituj jen soubory výše a případně skript do `podklady/3d/`. Před pushem `git pull --rebase`, push do `honza`.
- Po každém hotovém úkolu napiš jedním řádkem commit a velikosti souborů.
- Nastavení oprávnění ani bezpečnostní pravidla neměň.
