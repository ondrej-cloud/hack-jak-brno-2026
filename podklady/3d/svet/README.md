# 3D svět Dosyty (podle fotek z FNUSA)

Jeden společný svět pro celou prezentaci: pokoj na JIP, chodba s vozíkem, jídelna oddělení se stanicí a kuchyně.
Modelováno podle `podklady/fotky-fnusa/` (bílé stěny, šedá litá podlaha, lůžko s modrým potahem, okna s bílými žaluziemi,
žlutá židle, nerezový vozík s modrošedými podnosy, tmavomodrá miska, váha ESW, dlažba jídelny a kuchyně).
Bez lidí, textů a log. Práci na stanici dělá stylizovaná hliněná figurína bez obličeje. Lísteček na podnosu je prázdný papírek s čárovým kódem.

Všechno staví a renderuje jeden skript `svet.py`. Barvy jsou z `prezentace/v3/css/00-tema.css`
(porcelán `#f6f2ea`, podnos `#5f7a97`, bylinka `#2f7a4c`), světlo měkké denní z oken, look AgX Medium High Contrast.

## Videa pro slajdy (hlavní výstup)

| Soubor v `prezentace/v3/media/` | Slajd | Co se děje | Klidné místo na text |
|---|---|---|---|
| `svet-uvod.mp4` (7 s) + `svet-uvod.jpg` (poslední snímek) + `svet-uvod-zacatek.jpg` (první snímek) | 1 Představte si | Otevření očí na JIP: z porcelánové bílé se zaostří okno se žaluziemi, pohled sklouzne na stolek u lůžka, pomalý nájezd na talíř. Maso zůstalo celé, brambory napůl. Konec stojí. | vlevo (x < 860), bílý stolek a modré lůžko v neostrosti, tam obří „½“ |
| `svet-konec.mp4` (8 s) + `svet-konec.jpg` | 10 Snědl půlku? Teď to víme. | Stejný pohled z lůžka, talíř snědený do čista, teplejší světlo. Kamera se zvedne, otočí se čelem do pokoje a pozpátku vycouvá spodní tabulkou okna ven. Pak se vzdálí a vystoupá: bílá budova nemocnice, okna s modrošedým sklem a za nimi stejné pokoje s lůžkem a podnosem. Naše okno je jediné otevřené a světlé. Konec stojí. | vlevo, světlá plocha nebe a terénu (budova je vpravo, x > 900) |
| `svet-stanice.mp4` (9 s) + `svet-stanice.jpg` | 8 Jak to děláme | Linka v jídelně oddělení, zleva: vozík s podnosy bez vík → stanice (krátký nerezový stolek s nízkou bránou, 3D kamera a čtečka lístečku na příčce, malý koš na papír na rohu stolku) → pracovní stůl se stěrkou → koš na zbytky na podlahové váze s displejem na sloupku. Práci dělá hliněná figurína (bílé pracovní oblečení, bez obličeje). Děj: vytáhne podnos z vozíku, projede s ním pod bránu, čtečka zeleně blikne, lísteček odletí do koše na papír, kamera obtáhne talíř čárkovanou linkou, posune podnos na stůl, vezme talíř a stěrku, nad košem zbytky seškrábne, displej dováží 0 → 108 a rozsvítí se tečka ustálení, talíř vrátí na podnos. Kamera pomalu krouží zepředu zprava. | levá třetina (stěna a dlažba) |

K `svet-stanice` je `svet-stanice.json` s polohou 3D kamery, čtečky a displeje váhy v posledním snímku (px plochy 1920 × 1080) pro štítky.
Ve skriptu je připravený i klip `--animace stanice-detail` (oblouk kolem brány a displeje, zapíše `svet-stanice-detail.json`), ale nerenderoval se.

Náhledy posledních snímků jsou v `nahledy/` (960 × 540).

Všechna videa: H.264, yuv420p, 30 fps, 1920 × 1080, `+faststart`, bez zvuku. Poslední snímek videa = stejnojmenné `.jpg`.

## Fotky záběrů (statické pozadí)

| Soubor | Slajd | Klidné místo |
|---|---|---|
| `svet-chodba-vozik.jpg` | 4 cesta podnosu | vlevo chodba do dálky |
| `svet-jip-z-luzka.jpg` | 1 pohled pacienta, celý oběd na stolku, okno | vlevo stěna a okno |
| `svet-jip-podnos-zbytky.jpg` | 1–2 podnos shora z 3/4, maso zůstalo, brambory napůl | vlevo modré lůžko a bílý stolek |
| `svet-jip-pokoj.jpg` | 2–3 pokoj na JIP celkově (slajd 3 si ho ztmaví) | vlevo okna a stěna |
| `svet-jidelna-stanice.jpg` | 4, Z1 celá linka v jídelně | vlevo stěna a dlažba |
| `svet-stanice-detail.jpg` | 7–8, Z1 brána s 3D kamerou a čtečkou, talíř s čárkovaným obrysem, figurína drží podnos | vlevo okraj vozíku a stěna |
| `svet-kuchyne.jpg` | 6 kuchyně vidí, co se vrací; 9 škálování | vlevo podlaha a obklad |

Pozor: `svet-jidelna-stanice.jpg`, `svet-stanice-detail.jpg` a `svet-kuchyne.jpg` jsou ze starší verze jídelny (stanice na jednom pultu
s vahou na stole). V kódu je jídelna už nová (linka s figurínou), stačí je přerenderovat příkazem níže.

## Jak záběr vložit do slajdu

Video nebo fotka leží pod textem přes celé plátno 1920 × 1080, text je v HTML nad ním:

```html
<section class="slajd">
  <video class="platno" src="media/svet-uvod.mp4" poster="media/svet-uvod-zacatek.jpg"
         muted playsinline preload="auto"
         style="position:absolute; left:0; top:0; width:1920px; height:1080px; object-fit:cover; z-index:0"></video>
  <div style="position:relative; z-index:1"> … text vlevo … </div>
</section>
```

- Video spouštět při vstupu na slajd (`video.currentTime = 0; video.play()`), na konci zůstane stát na posledním snímku (bez `loop`).
- Pro statické pozadí stačí `<img class="platno" src="media/svet-kuchyne.jpg">` se stejným stylem.
- Úvod začíná porcelánovou barvou pozadí `#f6f2ea`, takže navazuje na stránku bez bliknutí.

## Jak přerenderovat

Mac (Blender 5.3), z kořene repa:

```sh
# videa (každé zvlášť, ~6 s na snímek na M1)
/opt/homebrew/bin/blender -b -P podklady/3d/svet/svet.py -- --animace uvod
/opt/homebrew/bin/blender -b -P podklady/3d/svet/svet.py -- --animace konec
/opt/homebrew/bin/blender -b -P podklady/3d/svet/svet.py -- --animace stanice
# náhled animace: jen vybrané snímky v polovičním rozlišení
/opt/homebrew/bin/blender -b -P podklady/3d/svet/svet.py -- --animace uvod --procenta 50 --jen-snimky 1,100,210 --vystup /tmp/nahled
# fotky záběrů + náhledy 960 × 540
/opt/homebrew/bin/blender -b -P podklady/3d/svet/svet.py -- --zaber chodba-vozik,kuchyne,stanice-detail,jidelna-stanice --nahledy
# export modelů
/opt/homebrew/bin/blender -b -P podklady/3d/svet/svet.py -- --bez-renderu --glb
/opt/homebrew/bin/blender -b -P podklady/3d/svet/svet.py -- --stanice-glb aplikace/modely/stanice.glb
```

Windows (Blender 4.5 LTS u Honzy): stejné volby, jen
`"D:\Tools\blender-4.5.15\blender.exe" -b -P podklady\3d\svet\svet.py -- --animace uvod`.
Skript si sám vybere název enginu (`BLENDER_EEVEE_NEXT` ve 4.5, `BLENDER_EEVEE` v 5.x). Video skládá `ffmpeg`;
když není v PATH, snímky zůstanou v dočasné složce a skript napíše kde.

Další volby: `--rozliseni 1920x1080`, `--vzorky 64` (fotky), `--vzorky-video 32`, `--engine CYCLES`,
`--blend svet.blend` (uloží postavenou scénu), `--vystup ADRESAR`.

Kde co ladit v `svet.py`:
- `ZABERY` (fotky): poloha kamery, cíl, ohnisko, který podnos je na stolku,
- `anim_uvod`, `KLICE_KONEC`, `anim_stanice` (videa): dráha kamery a časování,
- `postav_linku`, `linka_stav`, `postava` a `_POSTAVA_KLICE` (linka v jídelně): rozložení, figurína a celý děj stanice v čase (`L_*` konstanty jsou polohy v metrech),
- `jidlo_obed` (maso a brambory pro úvod a konec), `jidlo` (frikasé se špeclemi jako u Honzy),
- `materialy()`: všechny barvy.

## Modely `.glb`

`modely/` obsahuje místa (`JIP_pokoj.glb`, `Chodba_vozik.glb`, `Jidelna_stanice.glb`, `Kuchyne.glb`) a předměty
(`Podnos_plny`, `Podnos_zbytky`, `Podnos_prikryty`, `Talir_plny`, `Talir_zbytky`, `Miska_polevka`, `Pribor`, `Listek`,
`Vaha_s_kbelikem`, `Kamera_3d`, `Tablet`, `Vozik_s_podnosy`). Metry, osa Y nahoru, bez Draco a bez textur
(jen barvy materiálů), každé místo má počátek ve svém středu.
Linka pro aplikaci je zvlášť v `aplikace/modely/stanice.glb` (počátek na zemi uprostřed linky, linka podél osy X)
s pojmenovanými uzly `vozik`, `podnosy_vozik`, `stanice`, `kamera`, `ctecka`, `vicka`, `kos_papir`, `stul`, `podnos`,
`vicko`, `listek`, `talir`, `zbytky`, `sterka`, `kos`, `vaha`, `vaha_displej` (v něm číslice ze 7 segmentů
`segment_<pozice><a–g>` a tečka `ustaleno`, zapínají se přes scale). Stav v souboru je jako ve 2,25 s první verze animace
(s víky). Aplikace si víka skrývá a figurínu staví sama, proto se soubor po přechodu na verzi bez vík už znovu
neexportoval. Pozor: `--stanice-glb` teď vyexportuje novou linku bez vík a s figurínou a na jiných místech (koš na papír
je na stolku stanice).

three.js:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture; // jinak je nerez tmavý
new GLTFLoader().load('podklady/3d/svet/modely/Podnos_plny.glb', (gltf) => scene.add(gltf.scene));
```

Blender 4.5: File › Import › glTF 2.0 (.glb/.gltf), nebo
`bpy.ops.import_scene.gltf(filepath="podklady/3d/svet/modely/Vaha_s_kbelikem.glb")`.
