# konec-teply: závěrečný klip (slajd 10)

Pointa: změříme → víme → dáme mu, co sní → sní všechno. Stejný pohled pacienta z lůžka jako `test-1-jip-podnos.jpg`
(kamera ze začátku `svet-uvod`, sklopená na stolek, deka dole), jen na podnosu je návrh Dosyty ze slajdu 6:
dvě tvarohové palačinky s ovocem (modely z `jidla.py`) a jogurt s ovocem v misce.

## Děj (časosběr 12 snímků/s, 8,1 s)
- 0–0,5 s: plný podnos, odpolední slunce jako v test-1 (azimut 8°, elevace 20°, ~4300 K).
- 0,5–1,6 s: zmizí ovoce z jogurtu, hladina klesne ke dnu, zbudou šmouhy a kapky. Lžíce mezitím chybí (je v ruce).
- 1,75–3,35 s: bližší palačinka po šesti soustech, náplň vylézá z nakousnutého konce.
- 3,5–5,1 s: zadní palačinka, pod ní se ukážou drobky a šmouhy tvarohu a marmelády.
- od 5,2 s: vidlička leží na talíři.
- Slunce se celou dobu posouvá a zlátne (~2700 K) a světelné plochy z oken sjedou po podlaze na levou stěnu.
- 6,5–8,1 s: poslední snímek drží 1,5 s.

Světlo jsou dvě slunce se stejným začátkem, oddělená přes light linking. Slunce místnosti dojde na azimut 40° a elevaci 12°,
aby plochy z oken dopadly na levou stěnu. Slunce stolku dojde na azimut 12° a elevaci 11° a svítí jen na lůžko, deku,
stolek a podnos, takže talíř zůstane až do konce ve slunci. S jedním sluncem by se okna na levou stěnu a světlo
na talíři v tomhle pokoji vyloučily.

## Spuštění (z kořene repa)
```
blender -b --factory-startup -P podklady/3d/teply/konec_teply.py -- --nahledy        # 3 náhledy v 50 %
blender -b --factory-startup -P podklady/3d/teply/konec_teply.py -- --final --prace /tmp/konec-teply
blender -b --factory-startup -P podklady/3d/teply/konec_teply.py -- --jen-video --prace /tmp/konec-teply
```
- Cycles s Metal GPU, OIDN.
- 12 vzorků na snímek, poslední snímek 48 (drží se a je z něj plakát).
- Hotové snímky se při `--final` přeskočí, render jde přerušit a pustit znovu.

## Výstup do `prezentace/v3/media/`
- `konec-teply.mp4`: H.264 yuv420p, 30 fps (opakováním snímků z 12/s), `+faststart`, bez zvuku, zrno `noise=alls=4:allf=t`, crf 20.
- `konec-teply.jpg`: poslední snímek, vytažený z klipu se zrnem.
- `konec-teply-zacatek.jpg`: první snímek, vytažený z klipu se zrnem.
- Elipsa okraje talíře v posledním snímku se vypíše do logu a uloží do `<prace>/elipsa.json`
  (střed, celé osy a náklon v px plochy 1920 × 1080).

`svet.py`, `teply_vzhled.py`, `teply_testy.py` ani `jidla.py` se nemění, jen se importují.
Deka je zkopírovaná z `teply_testy.py`.
