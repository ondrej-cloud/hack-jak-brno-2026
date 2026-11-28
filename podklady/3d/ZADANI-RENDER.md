# Zadání renderu: pozadí pro slajdy 5–7 (Honza)

Pro: Claude v session „RDP Session Render“ na Honzově PC (GTX 1660 SUPER, 6 GB VRAM).
Řídí: Claude z Honzova notebooku, který slajdy 5–7 staví a rendery do nich zapojí.
**Nečti `prezentace/index.html` (v1) ani `prezentace/v2/`.** Platí jen tenhle soubor, `VIZUALY.md`, `prezentace/v3/README.md`, `prezentace/v3/css/00-tema.css` a předloha `podklady/styl/svetlo-uvodni-film.jpg`.

## O co jde
Hackathon Hack jak Brno 2026, tým Dojezeno. Pitch má 3 minuty a prezentace je jeden noční 3D svět ve stylu úvodního filmu „Světlo na míru“. Slajdy 5–7 ukazují obrazovku aplikace na tabletu v šeru, jejíž světlo dopadá na okolí. Na slajdu 7 je to jídelna se stanicí, tedy váhou, kbelíkem a kamerou na rameni. Texty a rozhraní aplikace dávám přes render já v HTML. **V renderu nesmí být žádný text, logo, UI ani lidé** (nanejvýš vzdálená figurka bez obličeje).

## Styl (povinný, podle předlohy)
- Zjednodušené 3D bez textur. Předměty jako z hlíny, matné, jednobarevné.
- **Filmové světlo:**
  - noc, chladná modrá tma (pozadí kolem `#030509` až `#0a101c`),
  - teplá světla kolem 3000 K (`#ffc27a`, jádro `#fff1d6`),
  - jemná mlha (volumetrie), ve které světla svítí.
- **Lesklá podlaha nebo deska**, která světla odráží. Okolí je v šeru a svítí jen to podstatné.
- **Hloubka ostrosti** (popředí a dálka rozostřené), pomalá plynulá jízda kamery a na konci 0,5–1 s klidu.
- **Bez filmových pruhů** (pruhy si případně dá prezentace) a bez šumu.

## Tři záběry
Rozlišení 1920 × 1080. Souřadnice jsou v pixelech posledního snímku.

### S5 · sesterna v noci, tablet vpravo (slajd 5)
- Stůl sesterny, na něm tablet (rámeček tmavý, displej 4 : 3) šikmo opřený nebo na stojánku, **čelně ke kameře v posledním snímku**.
- **Displej** = rovná plocha s emisí: tmavě modrošedá `#0d121c`, mírně svítí. Je to hlavní zdroj světla scény: světlo padá na lesklou desku a do okolí (přidej skryté plošné světlo za displej).
- **Cílová poloha displeje v posledním snímku:** obdélník x 1004–1764, y 220–790 (760 × 570). Odchylka do ±20 px nevadí, skutečné rohy zapíšeš do JSON.
- **Levá polovina (x < 940) tmavá a klidná**, je tam text. V pozadí rozostřená chodba se 2–3 teplými lampami, police, vypnutý monitor, židle, studené světlo z okna.
- **Kamera:** 35–50 mm, pomalý nájezd 4–5 s, konec stojí.

### S6 · stejná scéna, tablet vlevo (slajd 6)
- Stejný stůl, tablet a světlo. Kamera se posune nebo otočí, aby byl tablet **vlevo čelně**.
- **Cílová poloha displeje:** x 166–934, y 252–828 (768 × 576).
- **Pravá polovina (x > 1000) tmavá**, jen rozostřená světla chodby. Vpravo dám přes render číslo ⅓ a talíř.
- Pohyb 4–5 s, konec stojí.

### S7 · jídelna se stanicí (slajd 7)
- Noční jídelna oddělení. Pult, na něm nerezová kuchyňská váha a na ní kbelík na zbytky. Nad pultem rameno s malou kamerou, ze které padá **kužel teplého světla** do mlhy (jako lampy v předloze). Displej váhy svítí.
- Stanice **vpravo uprostřed, mírně rozostřená**.
- **Vlevo x 150–690** dám přes render rámeček s fotkou. **Vpravo x 800–1770** jsou tři vodorovné pruhy s čísly. Obojí musí zůstat dost tmavé, aby bílý a teplý text byl čitelný.
- Pomalý boční pojezd 4–5 s, konec stojí.

## Výstupy (do `prezentace/v3/media/`)
Pro každý záběr `NN` = s05, s06, s07:
- `NN-scena.mp4`: H.264, yuv420p, 1920 × 1080, 30 fps, 4–5 s, bez zvuku, `+faststart`, nejvýš ~8 MB,
- `NN-scena-konec.jpg`: poslední snímek, 1920 × 1080, kvalita ~85,
- jen S5 a S6: `NN-obrazovka.json` = `{"x": …, "y": …, "w": …, "h": …, "rohy": [[x,y],[x,y],[x,y],[x,y]]}`, rohy displeje v posledním snímku (levý horní, pravý horní, pravý dolní, levý dolní), spočítané projekcí z kamery (`bpy_extras.object_utils.world_to_camera_view`).

Dále do `podklady/3d/`:
- `scena_5_7.py`: skript, který scénu postaví a vyrenderuje (aby šla zopakovat),
- `nahled-s05.jpg`, `nahled-s06.jpg`, `nahled-s07.jpg`: poslední snímky v 960 × 540,
- `.blend` jen když má ≤ 50 MB.

## Technika
- **Blender:** `D:\Tools\blender-4.5.15\blender.exe` (4.5 LTS, přenosná verze, není v PATH). Pouštěj na pozadí: `"D:\Tools\blender-4.5.15\blender.exe" -b -P podklady\3d\scena_5_7.py -- <volby>`.
- **Engine EEVEE** (v 4.5 „EEVEE Next“): volumetrie (mlha), raytracing zapnutý, měkké stíny, DOF z kamery. Záře světel přes kompozitor (Glare, Fog Glow). Color management AgX, look střední kontrast. Nejdřív test v 50 % rozlišení. GPU má 6 GB, takže EEVEE, ne Cycles.
- **Video** z Blenderu přímo (FFmpeg, H.264), nebo PNG sekvence a pak ffmpeg, je-li k dispozici.

## Postup
1. Ověř git a přístup k privátnímu repu `https://github.com/ondrej-cloud/hack-jak-brno-2026` (`git ls-remote`). Když přístup chybí, řekni to. Přihlášení dělá jen Honza sám, hesla ani tokeny nepiš.
2. Naklonuj nebo pullni repo, `git checkout honza`, `git pull`.
3. Napiš `podklady/3d/scena_5_7.py` a vyrenderuj **jen tři náhledy posledních snímků** (960 × 540). Commitni a pushni je do `honza` a napiš do chatu, že jsou nahoře. **Pak počkej na odpověď** (posoudím je a napíšu úpravy).
4. Po OK vyrenderuj plné klipy, poslední snímky a JSON s rohy displeje. Commitni a pushni do `honza`.
5. **Commituj jen** `prezentace/v3/media/s05-*`, `s06-*`, `s07-*` a `podklady/3d/*`. Nic jiného neměň (slajdy, CSS a JS staví druhý Claude). Zprávy commitů česky.

## Termíny
- Náhledy do 17:15.
- Plné klipy do 18:30.
- Ve 20:00 slučuje Ondra, ve 21:00 se mrazí.

## Poznámka k týmu
Art director je Dan (3D a jednotný vzhled). Pokud má svůj noční svět FNUSA jako `.blend`, je lepší z něj vyjít. O to se postará Honza. Když nic nepřijde, postav jednoduché hliněné modely podle tohoto zadání.
