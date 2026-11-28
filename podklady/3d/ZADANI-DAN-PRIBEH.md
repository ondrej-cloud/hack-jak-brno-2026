# Zadání pro Dana: 3D příběh Dosyty (od Ondry, 28. 11. v 18:30)

Dane, potřebujeme od tebe **jeden pořádný, opravdu kvalitní render celého příběhu**, rozdělený na krátké klipy. Klipy na slajdy zapojí Ondra. Ty měníš jen soubory uvedené níž, slajdy, css ani js neměň.

**Přečti si nejdřív:**
- `prezentace/v3/README.md` (oddíl Vzhled),
- `podklady/fotky-fnusa/` (podle nich se modeluje),
- `podklady/3d/svet/` (společný svět: `svet.py`, `.glb` modely, náhledy),
- hotové klipy `prezentace/v3/media/svet-uvod.mp4`, `svet-stanice.mp4` a `svet-konec.mp4`, ať to navazuje.

## Styl (povinný, jinak to nepoužijeme)
- **Den, světlo, porcelán.** Měkké denní světlo z oken, světlé matné povrchy. Žádná noc, tma, mlha, svítící body ani záře, žádný styl Světla na míru.
- **Barvy z `prezentace/v3/css/00-tema.css`:**
  - porcelán `#f6f2ea`,
  - modrošedý podnos FNUSA `#5f7a97`,
  - rajče `#d4512b` = zbytky,
  - bylinka `#2f7a4c` = snězeno a Dosyta,
  - lůžko s modrým potahem a žlutá židle jako na fotkách JIP.
- **Prostředí přesně podle fotek z FNUSA a společného světa:** pokoj na JIP, stolek u lůžka, nerezový vozík s podnosy, jídelna. Vezmi modely z `podklady/3d/svet/modely/*.glb`, nebo postav scénu přes `svet.py`, ať to vypadá jako jedno místo.
- **Lidé jako hliněné figuríny bez obličeje:** matné, sestra v bílém, pacient v posteli. Žádné skutečné osoby, žádné čitelné texty ani jména.
- **Podnosy bez vík.** Na podnosu leží lísteček s čárovým kódem bez čitelných údajů. Lísteček je **samorozpouštěcí**: v myčce se rozpustí, nikdo ho neodlepuje.
- **Žádný text v renderu.** Čísla a popisky dáváme v HTML přes video.
- **Kompozice:** levá třetina obrazu klidná a světlá (x < 640), tam přijde text. Děj vpravo.

## Příběh: 6 klipů
Každý klip se pouští na stisk. Na konci stojí na posledním snímku, ten ulož i jako `.jpg`.

| Klip | Slajd | Co se děje |
|---|---|---|
| `pribeh-1-prinasi.mp4` | 1 | Sestra přinese pacientovi podnos s obědem (polévka, vepřová pečeně, brambory, kapusta) a položí ho na stolek u lůžka. Pacient leží, jen naznačený pohyb. |
| `pribeh-2-odnasi.mp4` | 1→2 | Po jídle sestra odnáší podnos **nedojedený**: pečeně je celá, brambory napůl. Kamera ukáže talíř zblízka, ať je vidět, co zbylo. |
| `pribeh-3-papir.mp4` | 2 | **Dnešní stav:** sestra má podnos vedle sebe a do papírové karty tužkou vyšrafuje, jak moc je talíř plný (nakreslený kruh talíře, vyšrafovaná půlka). Pak karta putuje na hromádku. Mírně studenější, „unavené“ světlo, aby byl vidět rozdíl. |
| `pribeh-4-stanice.mp4` | 4 | **Jak to děláme my:** v jídelně figurína bere podnosy z vozíku (bez vík) a projede s nimi stanicí. Čtečka přečte lísteček, 3D kamera nad stanicí talíř nasnímá (krátká jemná čárkovaná linka kolem talíře, žádná záře). Figurína zbytky jen vyhodí do koše na podlahové váze. Displej váhy ukáže gramy. **Je vidět, že to jde samo a rychle:** dva tři podnosy za sebou. |
| `pribeh-5-data.mp4` | 4→8 | **Vizualizace dat:** snímek talíře se odpoutá od kamery a zploští se do „fotky“ (obrysy složek maso a brambory), číslo z displeje váhy se odpoutá jako dílek. Obojí se spojí v jeden blok dat po složkách: dílky masa a brambor, každý velký podle gramů. Ten odletí do **InterSystems IRIS**, které ukaž jako čistý bílý válec nebo serverovou skříň v nemocnici, ne logo. Odtud vede tenká linka na tablet v sesterně, kde se rozsvítí přehled pacienta. **Pozice** fotky, displeje, bloku dat, IRIS a tabletu v posledním snímku zapiš do JSON, čísla a názvy tam dám v HTML. |
| `pribeh-6-myčka.mp4` | 8 (volitelné) | Podnos jde do myčky a lísteček se ve vodě rozpustí. 2–3 s, jen když zbude čas. |

## Technika a výstup
- **Video:** 1920 × 1080, 30 fps, H.264 yuv420p, `+faststart`, bez zvuku, 5–9 s na klip, každý nejvýš ~8 MB.
- **Pohyb:** plynulé ease in/out, kamera se pohybuje pomalu, na konci 0,5–1 s stojí.
- **Kam:**
  - klipy do `prezentace/v3/media/`: `pribeh-N-….mp4` a `pribeh-N-….jpg` (poslední snímek),
  - k pátému klipu `pribeh-5-data.json` = `{"foto":[x,y], "displej":[x,y], "blok":[x,y], "iris":[x,y], "tablet":[x,y]}` v px posledního snímku,
  - skript do `podklady/3d/pribeh/`.
- **Kvalita:**
  - Cycles s odšuměním nebo dobře nastavené EEVEE,
  - AO a kontaktní stíny, AgX s vyšším kontrastem, ať to není šedivé,
  - figuríny hezky modelované (proporce, klouby), ne z kostek.

## Termíny a postup
1. **Do 19:15:** náhledy posledních snímků všech klipů (960 × 540) pushni do větve `dan` jako `podklady/3d/pribeh/nahled-N.jpg` a napiš Ondrovi.
2. **Do 20:30:** hotové klipy. Ve 21:00 se mrazí.
3. **Když nestíháš:** přednost mají klipy 4, 5, 2 a 3 (v tomhle pořadí). Klip 1 může nahradit náš `svet-uvod.mp4`.
4. Commituj jen `prezentace/v3/media/pribeh-*` a `podklady/3d/pribeh/*`, nic jiného.
