# Zadání pro render, kolo 7: kotevní snímky pro AI záběry a noční fronta (Honza, noc 28.–29. 11.)

Navazuje na kolo 6 (`ZADANI-RENDER-6.md`, teplý vzhled). Styl celého decku se jmenuje **Teplé odpoledne**: dokumentární realita, kamera je pacient, nízké teplé slunce z okna. Pravidla kola 6 (světlo, barvy, materiály, žádné figuríny v testech) platí dál.

**Pořadí:**
1. Dokonči testovací snímky T1–T5 z kola 6.
2. Hned k nim přidej snímky z části A.
3. Pushni a **počkej na schválení**. Napíšu ti zprávou, pak spusť noční frontu B.

## A · kotevní snímky pro AI záběry (hned s T1–T5)
AI video (Higgsfield, model Hailuo 2.3) dostane **první i poslední snímek** z Blenderu a dopočítá jen pohyb mezi nimi.

**Proto u každé dvojice musí platit:**
- naprosto stejná kamera, světlo, materiály a čas slunce,
- liší se jen to, co je v tabulce,
- v záběru žádné lidi, texty ani loga,
- formát: 1920 × 1080 JPG, kvalita 92, nejvýš 600 kB, složka `podklady/3d/teply/`.

| Soubor | Co v něm je |
|---|---|
| `test-1-jip-podnos.jpg` (z kola 6, doplnit) | **konec AI úvodu:** podnos FNUSA s celým obědem na stolku přes lůžko. Úpravy oproti kolu 6 viz pod tabulkou. |
| `test-1a-jip-prazdny.jpg` | **začátek AI úvodu:** totéž co `test-1`, jen stolek přes lůžko je **prázdný** (bez podnosu). Do tohoto snímku AI vloží sestru, která podnos nese. |
| `test-2b-stanice-konec.jpg` | **konec záběru stanice:** stejná kamera jako `test-2-jidelna-stanice.jpg`, ale ve stavu z konce Danova klipu 4: podnos pod 3D kamerou, zbytky vyškrabané v koši na váze. Displej váhy může ukazovat číslo, jinak žádný text. |

**Úpravy `test-1` oproti kolu 6:**
- Kamera je **stejná jako na začátku Ondrova klipu `svet-uvod`**; najdeš ji v `svet/svet.py`, soubor neměň. Střih z AI úvodu (krok 1.0) do `svet-uvod` (krok 1.1) tak zůstane na místě.
- Spodních zhruba 12 % záběru tvoří **modrá deka přes nohy a okraj lůžka**, ať je jasné, že se díváme očima pacienta.
- Pokud už je `test-1` hotový bez deky, přerenderuj ho. Je to jen snímek.

## B · noční fronta (až po schválení A a T1–T5)
Ve vzhledu z kola 6, **se stejnými kamerami, délkami, fps, výstupy a JSON jako dosud**. Na kamerách závisí překryvy v prezentaci, proto je neměň. Postupuj v tomto pořadí a po každé skupině pushni.

1. **Slajdy 5–7:**
   - R7a, R7b a R7c,
   - R10,
   - klip kuchyně R5,
   - snímky talíře `s06-talir-00…11` a servírování,
   - R11.

   Je to stejný seznam jako v kole 6.
2. **Danovy klipy, které prezentace opravdu používá:**
   - `pribeh_2_odnasi`, `pribeh_3_papir` (slajd 2),
   - `pribeh_4_stanice`, `pribeh_5_data` (slajd 4),
   - nakonec `pribeh_1_prinasi` jako **záloha** za AI úvod.

   Figurína:
   - matná keramika v teplém tónu, uniforma tlumeně modrozelená,
   - držet ji v měkké ostrosti nebo na kraji záběru,
   - nikdy detail obličeje.

   Klip 6 (myčka) **vynech**, prezentace ho nikde nepoužívá.
3. **Ondrovy klipy:**
   - `svet-uvod`, `svet-konec` a `svet-stanice`,
   - včetně plakátů `svet-uvod.jpg`, `svet-uvod-zacatek.jpg`, `svet-konec.jpg`, `svet-stanice.jpg`,
   - a `svet-stanice.json` (kamera beze změny).

   Výstup jde **do `podklady/3d/teply/svet/` pod stejnými názvy**. Do `prezentace/v3/media/` nesahej, výměnu udělá Ondra po svém souhlasu. Zdroj je `svet/svet.py` beze změny plus `teply_vzhled.py`.

**Když nebude čas:** nejdřív vynech skupinu 3, potom zálohu `pribeh_1_prinasi`. Skupiny 1 a 2 mají přednost.

## Styl pro nové a volné záběry
Platí jen tam, kde kamera není daná dřívějším renderem.
- **Pokoj:** objektiv 35 mm ve výšce očí pacienta.
- **Detail jídla:** 85 mm, clona kolem f/2.8, ostrost na jídle.
- **Pohyb:** jeden pomalý pohyb na záběr (nájezd nebo jemný posun), žádné kroužení ani průlety.
- **Konec záběru:** poslední snímek drž aspoň 1 s. Z něj je plakát.
- **Prolínačky:** přes porcelán `#f6f2ea`, nikdy přes černou.
- **Jemné zrno na všechny výsledné MP4 klipy příběhu a světa:**
  ```
  ffmpeg -i vstup.mp4 -vf "noise=alls=4:allf=t" -c:v libx264 -crf 20 -preset slow -pix_fmt yuv420p -movflags +faststart -an vystup.mp4
  ```
  - Stejný filtr dostanou i AI klipy, aby obojí mělo stejnou texturu.
  - Plakáty (poslední a první snímky) vytáhni až z klipu se zrnem.
  - Statické snímky s JSON překryvy (R7a, R10, R11, talíře) **bez zrna**.

## Pro všechny
- **Fotky FNUSA:** z `podklady/fotky-fnusa/` jsou jen předloha, nikam je nenahrávej.
- **svet.py:** Ondrův `svet/svet.py` neměň.
- **Commity:**
  - Commituj jen výstupy do `podklady/3d/teply/` a skripty do `podklady/3d/`.
  - Před pushem `git pull --rebase`, push do `honza`.
  - Po každé hotové skupině připiš sem dolů jeden řádek: co je hotové a v jakém commitu.
- **Nastavení:** oprávnění ani bezpečnostní pravidla neměň.

## Hotovo
<!-- render PC: sem jeden řádek na každou hotovou skupinu -->
- **Časy (GTX 1660 SUPER):** EEVEE s raytracingem, 64 vzorků, 1920 × 1080: 3,4–4,5 s na snímek (R7b 3,4 s, kuchyně 4,5 s). Cycles stilly 25–45 s. Odhad: skupina 2 (klipy 2–5, 913 snímků) asi 60–75 min, záloha klip 1 (180) asi 15 min, skupina 3 (720 snímků) asi 50–60 min.
- **Skupina 1 hotová** (commit `2bb6c16`), výstupy v `podklady/3d/teply/media/` pod stejnými názvy jako v `prezentace/v3/media/` (výměnu dělá koordinátor):
  - slajd 5 v EEVEE: R7a, R7b, R7c; JSON beze změny, R7b začíná a R7c končí na R7a,
  - slajd 6: R10 (Cycles, vrstvy bez stínu okna, ať jdou posouvat), kuchyně R5 (EEVEE, se zrnem), talíře 00–11 a servírování 00–07 (Cycles),
  - slajd 7: R11 (Cycles).
- **Skupina 2, klipy 1 a 2 hotové** (commit `4cf7bcc`): `pribeh-1-prinasi` (úvod prezentace) a `pribeh-2-odnasi`, .mp4 + plakát .jpg v `podklady/3d/teply/media/`. EEVEE se zrnem, figurína matná keramika v teplém tónu a tlumeně modrozelená uniforma, bez obličeje. Skutečný čas Danových klipů je 5,2–5,3 s na snímek (klip 1: 933 s, klip 2: 954 s). Klipy 3, 4 a 5 se renderují, odhad asi 65 min, pak skupina 3 asi 65 min.
- **Klipy 1 a 2 přerenderované světleji** (commit `def3619`), stejné názvy v `podklady/3d/teply/media/`. Slunce z okna zůstává hlavní, k tomu velká teplá výplň ~4000 K zezadu a shora za kamerou, připnutá ke kameře a bez stínů. Expozice: klip 1 +0,75, klip 2 +0,55. Jas šedi (průměr / p90): klip 1 0,45 / 0,57–0,62, klip 2 0,39–0,46 / 0,62–0,70. Klip 3 měl 0,39–0,42, renderuje se znovu se slabší výplní (15 W); klipy 4 a 5 mají výplň 30 W a expozici +0,45. Danův klip trvá asi 5,3 s na snímek, klip 3 (detail na chodbě) asi 9 s. Odhad: klipy 3–5 asi 80 min, pak skupina 3.
- **Skupina 2 hotová, klipy 3, 4 a 5** (commit `df5c1c7`): `pribeh-3-papir`, `pribeh-4-stanice` a `pribeh-5-data` (.mp4 + plakát .jpg, u klipu 5 i .json beze změny) v `podklady/3d/teply/media/`. Kamery, délky a fps jsou stejné, kompozice sedí s originály snímek po snímku. Jas šedi (průměr / p90): klip 3 0,45–0,48 / 0,64–0,66, klip 4 0,42 / 0,54–0,55, klip 5 0,42–0,43 / 0,55–0,57; p90 klipů 4 a 5 drží níž krémové stěny jídelny. Čas: klip 3 2147 s, klip 4 1846 s, klip 5 2017 s. Dál jen `svet-uvod` (svet-stanice a svet-konec vynechané).
- **Skupina 3, jen `svet-uvod`** (commit `3e898e8`), v `podklady/3d/teply/svet/`: `svet-uvod.mp4`, `svet-uvod.jpg` (poslední snímek) a `svet-uvod-zacatek.jpg` (první snímek, porcelán). Dráha kamery, 210 snímků, 30 fps a prolnutí jsou stejné jako v `svet/svet.py`, talíř na konci vpravo se středem kolem x 1260. Teplá výplň 10 W za kamerou a expozice plynule z +0,55 v pokoji na +0,05 u bílého stolku (3,0–6,5 s), kamera se nemění. Jas šedi (průměr / p90): pokoj 0,42 / 0,57, přechod 0,39–0,40, konec a plakát 0,43–0,44 / 0,74–0,75. Render 1082 s (5,2 s na snímek). `svet-stanice` a `svet-konec` vynechané podle koordinátora.
