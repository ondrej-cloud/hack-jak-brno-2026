# Společný modul pro klipy se sestrou (`pribeh_spolecne.py`)

Modul pro klipy `pribeh-1-prinasi`, `pribeh-2-odnasi` a `pribeh-3-papir`.
- Postaví Ondrův pokoj na JIP ze `svet.py`, který se jen importuje a nemění.
- Přidá oběd na podnosu FNUSA bez víka.
- Načte hliněné figuríny z `figuriny.blend`: sestru v bílém s kostrou a akcemi, pacienta v lůžku.
- Ručí za stejné světlo, barvy a render jako Ondrovy klipy.

Test: `blender -b -P podklady/3d/pribeh/pribeh_spolecne.py -- --test`. Uloží dva stilly do `podklady/3d/pribeh/_prace/spolecne/`.
Spouštění a cesty: viz README.md v této složce (Blender spouštěj přímo, z kořene repa). Zmínky o `vyroba/` níž jsou ze stavby na Danově PC.

## Kostra skriptu klipu

```python
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # podklady/3d/pribeh
import pribeh_spolecne as ps

a = ps.argumenty()                       # --nahled / --animatik / --final, --vystup, --procenta, --vzorky, --jen-snimky
sv = ps.postav_jip_pribeh(vzorky=64)     # svět + render jako svet.py (EEVEE, AgX Medium High Contrast, expozice -0.25)
M, kol = sv['M'], sv['kol']
p = ps.pacient(kol, M)                   # pacient polosedí v Ondrově lůžku pod přikrývkou
s = ps.sestra(kol, M)                    # sestra stojí u stolku (SESTRA_U_STOLKU)
o = ps.obed(kol, None, M, 'plny')        # podnos s obědem; o['koren'] je empty podnosu

v = ps.rychlost_chuze(s, 'nese_podnos')  # 1.25 m/s, chodidla pak neklouzají
d = ps.Drah([(2.05, 1.25), (1.72, 0.45), (1.55, -0.2), (1.42, -0.45)], f0=1, rychlost=v, rotz_konec=-90)
f_stop = int(round(d.f1))
ps.akce(s, [('nese_podnos', 1, f_stop + 2), ('poklada_vozik', f_stop - 3)])
f_pusti = f_stop - 3 + 30                # v poklada_vozik pouští podnos na 30. snímku akce
ps.zapec(s, 1, 210, poloha=d.poloha, podnos=o,
         nese=lambda f: 1 - ps.faze(f, f_pusti - 16, f_pusti),     # podnos dosedne na stolek
         ruce=lambda f: 1 - ps.faze(f, f_pusti + 1, f_pusti + 9),  # ruce se pak pustí
         polozeny=ps.mat_podnosu(*ps.PODNOS_STOLEK))
ps.pacient_pohyb(p, 1, 210)              # jemný pohyb hlavy
ps.kamera((-0.95, 1.55, 1.58), (1.45, -0.2, 1.0), lens=27, f=1)   # klíče kamery: kamera(..., f=snímek)
```

Plný funkční příklad je `_test()` na konci modulu.

Klip 2 v malém je `_test_bere()` (`-- --bere`): sestra vezme podnos po obědě, otočí se a odnáší ho.

```python
po = ps.obed(kol, None, M, 'po_obede', seed=3)
f_chyt = 1 + 29                                   # bere_vozik chytí podnos na 30. snímku akce
d = ps.Drah([ps.SESTRA_U_STOLKU[:2], (1.62, -0.05), (1.78, 0.6), (2.0, 1.3)], f0=53, rychlost=v,
            rotz_zacatek=ps.SESTRA_U_STOLKU[2])   # otočí se od pacienta a jde ke dveřím
konec = int(round(d.f1)) + 10
ps.akce(s, [('bere_vozik', 1), ('nese_podnos', 53, konec)])
ps.zapec(s, 1, konec, poloha=lambda f: d.poloha(f) if f >= d.f0 else ps.SESTRA_U_STOLKU, podnos=po,
         nese=lambda f: ps.faze(f, f_chyt, f_chyt + 15),       # zvedne ze stolku
         ruce=lambda f: ps.faze(f, f_chyt - 12, f_chyt - 1),   # ruce dosednou na podnos
         polozeny=ps.mat_podnosu(*ps.PODNOS_STOLEK))
```

## Funkce

| Funkce | Co dělá |
|---|---|
| `postav_jip_pribeh(engine='EEVEE', vzorky=64, rozliseni='1920x1080', procenta=100, podnosy_ondry=False)` | `svet.postav_svet()` (s `svet.materialy()` a AO). Ostatní místa vyřadí z view layeru (nevyhodnocují se), Ondrovy 4 podnosy schová pod podlahu. Nastaví render (`svet.nastav_pozadi` + `svet.nastav_render`, JPEG q 92, 30 fps). Vrací `M`, `koreny`, `kol` (kolekce `Pribeh` na vlastní objekty), `jip`, `kamera` a souřadnice. |
| `obed(kol, rodic, M, stav='plny', loc=(0,0,0), rotz=0, seed=1, nazev=…)` | Podnos FNUSA bez víka: polévka v tmavomodré misce, 3 plátky pečeně ve šťávě, 5 brambor s petrželkou, dušená kapusta (zelenošedá kupka) a malá miska se salátem jako u Ondry. Dál příbor a `svet.listek` (čárový kód, bez údajů). Stavy: `plny`; `po_obede` (pečeně celá, brambory napůl, kapusta trochu ujedená, polévka snědená, na dně zbytek a kousky); `cisty`. Vrací `koren, talir, jidlo, kapusta, miska, listek, pribor`. |
| `kapusta(kol, rodic, M, stav, seed, loc)` | Samotná kapusta na talíř (v souřadnicích talíře). |
| `sestra(kol, M, loc=None, rotz=None, desky=False, pero=False, nazev='sestra')` | Načte sestru bez telefonu. Je v bílém (halena a kalhoty `#f2f0ec`, světle šedé boty), kůže hliněná `#e6d8c6` s drsností 0.85, vlasy `#c9b8a2`. `desky` a `pero` zapnou desky s papírem v levé ruce a pero v pravé (klip 3). Na kostech `IK_RUKA.L/R` přidá vazbu `cil` (Copy Location) na empty `…_cil_ruka.L/R`. Vrací `rig, site, desky, pero, akce, ik, cile`. |
| `akce(s, [(název, od[, do]), …], prolnuti=8)` | Akce přes NLA, každá další se prolne. Cyklické (`chuze`, `nese_podnos`) se opakují do `do`. Ostatní hrají 1:1 a drží poslední snímek; s `do` se zkrátí. |
| `rychlost_chuze(s, 'nese_podnos')` | Rychlost kořene, při které chodidla neklouzají. `nese_podnos` i `chuze` mají 1.25 m/s. |
| `Drah(body, f0, rychlost, rozjezd=10, dojezd=16, rotz_zacatek=None, rotz_konec=None)` | Hladká cesta po podlaze (Catmull-Rom) s rozjezdem a dojezdem. `poloha(f) → (x, y, rotz°)`, konec v `d.f1`. `rotz_konec` dotočí figurínu během dojezdu. |
| `umisti_sestru(s, x, y, rotz, f=None)` | Postaví sestru, s `f` i s klíčem. |
| `zapec(s, f0, f1, poloha, podnos, nese, ruce, polozeny)` | Klíč na každém snímku: kořen sestry podle `poloha(f)` a podnos. Při `nese=1` sleduje podnos kost `DRZAK_PODNOSU`, při 0 leží na `polozeny` (Matrix světa), mezi tím je hladký přechod. Zápěstí drží IK cíle na bocích podnosu (vliv `ruce(f)`, výchozí = `nese`). Držení i pokládání tak opravdu sedí. |
| `drz_podnos(s, podnos)` | Jen přivěsí IK cíle rukou k podnosu (`zapec` to dělá sám). |
| `pacient(kol, M, varianta='PACIENT', prikryvka=True)` | Pacient polosedí v Ondrově lůžku. Pod zády je zvednutá zádová část v modrém potahu (40°), dál polštář a bílá přikrývka přes nohy. Pyžamo `#dfe6ee`. Varianty `PACIENT`, `PACIENT_B` (hlava natočená), `PACIENT_C` (jiná poloha rukou). Vrací `koren, krk, site, prikryvka`. |
| `pacient_pohyb(p, f0, f1, kyv=3, otoc=5, perioda=170)` | Pomalý jemný pohyb hlavy (klíče na empty krku). |
| `pacient_otoc_hlavu(p, f, x=0, z=0)` | Jeden klíč natočení hlavy ve stupních, třeba pohled na sestru. |
| `kamera(loc, cil, lens=28, fstop=0, fokus=None, f=None)` | Kamera `Kamera_zaber` (senzor 36 mm). S `f=` vloží klíče, takže kamerovou jízdu stavíš voláním na každém snímku. |
| `render_still(cesta, f=None)`, `zmensi(cesta, cil, 960, 540)` | Render jednoho snímku a náhled 960 × 540. |
| `sloz_video(adr, mp4, jpg, nahled, crf=20)` | Složí `f_%04d.jpg` na H.264 yuv420p, 30 fps, `+faststart`, bez zvuku. Poslední snímek uloží jako `.jpg` (q ≈ 90) a náhled 960 × 540. |
| `faze(f, a, b)`, `mezi_matice(A, B, w)`, `mat_podnosu(loc, rotz)` | Hladký přechod 0→1 (smootherstep), prolnutí matic, matice podnosu na místě. |

## Souřadnice pokoje (metry)

Kořen `JIP_pokoj` je v počátku světa, takže místní souřadnice pokoje jsou zároveň světové.

| Co | Kde |
|---|---|
| Pokoj | x −2.3 … 2.3, y −3.2 (stěna u vstupu) … 3.0 (stěna se dvěma okny), strop 3.0 |
| Okna (`OKNA`) | středy x −1.25 a 1.15 v y = 3.0, šířka 1.35, parapet 0.9, horní hrana 2.6, žaluzie nahoře |
| Lůžko (`LUZKO`) | střed (0.55, −0.55). Hlava je v −y (čelo y = −1.61), nohy v +y (čelo y = 0.51). Šířka x 0.05 … 1.05, matrace nahoře z = 0.79. Postranice jsou sklopené. |
| Stolek u lůžka | sloup (1.2, −0.45) vpravo od lůžka. Deska je přes lůžko: x 0.47 … 1.27, y −0.71 … −0.19, horní plocha z = 0.98 (`STOLEK_DESKA`). Podnož jde pod lůžko. |
| Podnos na stolku (`PODNOS_STOLEK`) | (1.0, −0.45, 0.98), rotz 180°. Dlouhá osa je napříč lůžkem, talíř na straně pacienta. Sem ho sestra dosáhne. |
| Podnos u Ondry (`PODNOS_ONDRA`) | (0.82, −0.45, 0.98), rotz −90° (dlouhá osa podél lůžka, talíř u (0.816, −0.515)). Sestra na něj z boku nedosáhne, protože jí překáží sloup stolku. |
| Sestra u stolku (`SESTRA_U_STOLKU`) | (1.42, −0.45), rotz −90° (čelem k pacientovi, do −x). Špičky jsou 2 cm před sloupem stolku, podnos 0.42 m před kořenem. |
| Pacient | oči zhruba (0.55, −1.08, 1.36), dívá se k oknům (+y). Hlava a ramena jsou nad zádovou částí, nohy pod deskou stolku. |
| Další | dveře v pravé stěně (2.3, 1.8), zavřené křídlo. Žlutá židle (1.75, 2.2). Infuzní stojan (1.75, −1.25), nohy r 0.28. Stropní lišta s monitorem (1.35, −1.75). Noční stolek (−0.25, −1.6). Skříňka (−2.02, −0.4). Hodiny nad okny (−0.05, 3.0, 2.15). |

## Sestra: kostra a akce

- Figurína stojí na počátku a dívá se do **−y**, levá strana (`.L`) je **+x**. Natočení rotz: 0 = dívá se do −y, −90 = do −x, 90 = do +x, 180 = do +y. Vzorec: `rotz = atan2(dx, −dy)`.
- Akce jsou **na místě** (ROOT se nehýbe), chůzi dělá `Drah` + `zapec` posunem objektu `rig`.
- Výška figuríny je 1.71 m (temeno).
- Kosti (32): `ROOT, PANEV, PATER, HRUDNIK, KRK, HLAVA, RAMENO.L/R, PAZE.L/R, PREDLOKTI.L/R, RUKA.L/R, STEHNO.L/R, LYTKO.L/R, CHODIDLO.L/R`.
  - IK ovladače: `IK_RUKA.L/R`, `IK_NOHA.L/R`, `POLE_LOKET.L/R`, `POLE_KOLENO.L/R`.
  - Nosiče: `DRZAK_PODNOSU` (dno podnosu, v nesení 0.36 m před ROOT ve výšce 1.0), `DESKY` (v levé ruce), `PERO` (v pravé), `TELEFON` (nepoužívat).
  - IK: `PREDLOKTI.*` na `IK_RUKA.*` (řetěz 2, póly `POLE_LOKET.*`), `LYTKO.*` na `IK_NOHA.*`. `RUKA.*` kopíruje rotaci `IK_RUKA.*`.

| Akce | Snímky | Co |
|---|---|---|
| `chuze` | 1–27, cyklus 26 | chůze bez podnosu, 1.25 m/s |
| `nese_podnos` | 1–27, cyklus 26 | chůze s podnosem před sebou, 1.25 m/s; zápěstí po stranách podnosu 0.29 m před ROOT, ve výšce 1.03 |
| `poklada_vozik` | 1–60 | položí podnos do výšky 1.00 (stolek 0.98). Pouští ~30 (podnos 0.42 m před ROOT), ruce stranou ~45, ruce dolů 60. |
| `bere_vozik` | 1–60 | ruce dopředu ~15, chytí ~30 (podnos 0.42 m před ROOT, výška 1.0), přitáhne k sobě 45, nesoucí poloha 60 |
| `poklada` / `bere` | 1–60 | totéž pro nízký stůl: dno podnosu 0.90, víc se předkloní |
| `sahne` | 1–56 | sáhne oběma rukama dopředu a zpět |
| `pise` | 1–128 | stojí a píše perem do desek (zapni `desky=True, pero=True`) |
| `pise_sedi` | 1–57 | sedí (pánev 0.6 m) a píše |
| `fotografuje*`, telefon | — | NEPOUŽÍVAT |

Postup pro **položení**: nech sestru dojít na `SESTRA_U_STOLKU` (podnos je pak přesně nad `PODNOS_STOLEK`) a pusť `poklada_vozik`. `nese` stáhni z 1 na 0 mezi 14. a 30. snímkem akce, `ruce` z 1 na 0 mezi 31. a 39.

Pro **zvednutí** (klip 2) stejně obráceně: postav sestru na `SESTRA_U_STOLKU` a pusť `bere_vozik`.
- `ruce` zvedni z 0 na 1 mezi ~18. a 29. snímkem akce, `nese` z 0 na 1 mezi 30. a 45.
- Pak dej akci `nese_podnos` s `Drah` pryč a `rotz_zacatek=-90`.

## Pacient

- Figurína z knihovny je posazená do Ondrova lůžka transformací `PACIENT_KOREN`: posun (0.55, −0.705, 0.17), rotace 180°.
- Knihovní postel se nepoužívá. Z knihovny jsou jen polštář a přikrývka, protože sedí na tvar figuríny.
- Zvednutou zádovou část dělá modrý kvádr `pacient_zada_luzka` v potahu `M['potah']`.

## Co nefunguje / pozor

- Sestra **nedosáhne** na Ondrovo místo podnosu (0.82) z pravé strany lůžka, stála by ve sloupu stolku. Proto je výchozí `PODNOS_STOLEK` x = 1.0, otočený o 180°. Jinak nastav vlastní `polozeny` a sestru o `DRZAK_DOPREDU` (0.42 m) za něj.
- Sestru nedávej do x < 1.38 v pásu y −0.55 … −0.35, jinak projde sloupem nebo podnoží stolku.
- Dveře jsou zavřené (Ondrova geometrie). Sestra má začínat už v pokoji (třeba (2.05, 1.25)), dveře nech mimo záběr nebo za ní.
- `zapec()` dává klíč na každý snímek. Kořen podnosu po něm drží poslední klíč (stojí na stolku), při změně ho volej znovu pro celý rozsah.
- Po `ps.akce()` nevkládej klíče do NLA, ale jen do aktivní akce rigu (to dělá `umisti_sestru` a `zapec`).
- Pozdní zámek GPU fronty bere zámek až při `bpy.ops.render.render`, stavba scény (~5 s) a zapékání běží bez GPU.
- `svet.ukaz_podnos('zadny')` schová všechny Ondrovy podnosy. Chceš-li jeho talíř, dej `podnosy_ondry=True` a `svet.ukaz_podnos('podnos_pulka')`.
- Ruce figuríny jsou palčáky bez prstů (tak jsou vymodelované v knihovně). V detailu rukou to nevadí, ale prsty nečekej.
- Chodidla pacienta dělají pod přikrývkou dva velké hrboly (tvar knihovní přikrývky). V detailu je nech mimo záběr.
- Halena i kůže jsou podle zadání světlé (`#f2f0ec` a `#e6d8c6`). V celku proti bílé stěně sestra splývá, odliší ji modré lůžko nebo podnos za ní.
- Ověřeno v `vyroba/3d/pribeh/spolecne/`:
  - `test-sestra-podnos.jpg` (sestra s plným podnosem u lůžka s pacientem),
  - `test-ruce-f077.jpg` a `test-ruce-f097.jpg` (ruce na podnosu těsně před položením a po něm),
  - `test-talir-po-obede.jpg` (detail talíře po obědě),
  - `test-bere-f024.jpg`, `test-bere-f050.jpg` a `test-bere-f071.jpg` (zvednutí a odnášení).
- Čas: stavba scény ~5 s, `zapec` ~0.05 s na snímek. Render EEVEE 1920 × 1080 se 40 vzorky trvá ~1–1.5 s na snímek, když je GPU volné, takže 7s klip (210 snímků) zabere ~4–5 min.
