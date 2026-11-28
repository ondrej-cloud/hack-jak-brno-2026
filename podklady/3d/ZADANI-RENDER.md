# Zadání renderu pro slajdy 5–7 (Honza), styl Dosyta (aktualizováno 28. 11. v 15:55)

Pro: Claude v session „RDP Session Render“ na Honzově PC (GTX 1660 SUPER, 6 GB VRAM).
Řídí: Claude z Honzova notebooku, který slajdy 5–7 staví a rendery do nich zapojí.
**Předchozí verze tohohle zadání (noc, mlha, sesterna, tablet) NEPLATÍ.** Styl prezentace se změnil na světlý vzhled Dosyty z jídla.
**Nečti `prezentace/index.html` (v1) ani `prezentace/v2/` a nepřebírej vzhled Světla na míru.**
Platí tenhle soubor, `prezentace/v3/README.md` (oddíl Vzhled), `VIZUALY.md`, barvy z `prezentace/v3/css/00-tema.css` a **fotky z FNUSA v `podklady/fotky-fnusa/`**, podle kterých se modeluje.

## Styl Dosyty (povinný)
- **Světlý, porcelánový, matný, jako z hlíny nebo porcelánu.** Žádná tma, záře, mlha ani světla v mlze.
- **Barvy podle `00-tema.css`:**
  - porcelán `#f6f2ea` a bílá `#ffffff`,
  - modrošedá podnosu FNUSA `#5f7a97`,
  - jídlo ve skutečných barvách, mírně zjednodušené (špecle žluté, omáčka krémová, hrášek zelený, mrkev oranžová, maso světle hnědé),
  - nerez šedý.
- **Světlo:** měkké, denní, zleva shora. Jemný kontaktní stín pod předměty, žádné tvrdé stíny.
- **V renderu nesmí být text, logo, lidé, ruce ani čitelné lístečky.** Pozadí průhledné (PNG s alfou), na stránce leží porcelánové pozadí prezentace.
- **Modeluj podle fotek z FNUSA**, ne podle představy:
  - talíř: `podklady/fotky-fnusa/talir-*.jpg`, `podnos-*.jpg`,
  - váha a kbelík: `podklady/fotky-fnusa/vazeni-kuchyne-*.jpg`, `miska-polevka-na-vaze.jpg`.

## Co vyrenderovat
### R1 · talíř shora, jídlo mizí po soustech až na třetinu (slajd 6, číslo ⅓)
- Bílý porcelánový talíř přesně shora (jako `podnos-shora-cely-obed.jpg`), 1200 × 1200 px, PNG s alfou, talíř uprostřed, průměr asi 1000 px.
- **Na talíři dnešní oběd:** krůtí frikasé (krémová omáčka s kousky masa, hráškem, mrkví a fazolkami) a špecle. Podle fotek `podnos-po-jidle-zbytky.jpg` a `talir-snedeny.jpg`.
- **12 snímků** `prezentace/v3/media/s06-talir-00.png` až `s06-talir-11.png`. Snímek 00 je plná porce, každý další ubere sousto, snímek 11 je **přesně třetina jídla**.
  - Zbylá třetina drží pohromadě v jedné výseči talíře, asi 120°, nahoře vpravo, aby se dala číst jako ⅓.
  - Na talíři zůstanou drobky a šmouhy omáčky.
- Velikost: každý PNG ideálně ≤ 500 kB (zmenšit, nebo uložit s kompresí).

### R2 · kuchyňská váha s kbelíkem (slajd 7, displej s čísly)
- Nerezová kuchyňská váha jako ESW na fotkách `vazeni-kuchyne-*.jpg`, na ní šedý plastový kbelík na zbytky.
- **Pohled zepředu mírně shora (3/4)**, 1400 × 1050 px, PNG s alfou → `prezentace/v3/media/s07-vaha.png`.
- **Displej váhy prázdný a tmavý** (`#1f2b31`), čísla na něj dám v HTML.
- **Poloha displeje** v pixelech obrázku do `prezentace/v3/media/s07-vaha-displej.json`: `{"x": …, "y": …, "w": …, "h": …}`.

### R3 · podnos FNUSA shora (slajd 5, volitelné, až po R1 a R2)
- Modrošedý podnos FNUSA s přihrádkami shora jako `podnos-shora-cely-obed.jpg`, na něm talíř s obědem a miska polévky.
- 1600 × 1100 px, PNG s alfou → `prezentace/v3/media/s05-podnos.png`.

## Technika
- **Blender:** `D:\Tools\blender-4.5.15\blender.exe` (4.5 LTS, není v PATH). Pouštěj na pozadí: `"D:\Tools\blender-4.5.15\blender.exe" -b -P podklady\3d\scena_5_7.py -- <volby>`.
- **Engine:** pro statické snímky Cycles (CUDA, 64–128 vzorků, denoise) nebo EEVEE. Film transparentní, color management AgX, look střední kontrast.
- **Kamera:** ortografická nebo dlouhé ohnisko shora pro R1 a R3.

## Postup
1. `git pull` v `D:\hack-jak-brno-2026` na větvi `honza`.
2. Napiš `podklady/3d/scena_5_7.py` (postaví scénu a vyrenderuje, aby šla zopakovat).
3. **Nejdřív náhledy:**
   - R1: snímky 00 a 11,
   - R2: celá váha,
   - vše v polovičním rozlišení do `podklady/3d/nahled-*.png`.

   Commitni a pushni je do `honza` a napiš do chatu, že jsou nahoře. **Pak počkej na odpověď.**
4. Po OK plné rendery R1 a R2 (a R3, jestli zbude čas). Commitni a pushni do `honza`.
5. **Commituj jen** `prezentace/v3/media/s05-*`, `s06-*`, `s07-*` a `podklady/3d/*`. Nic jiného neměň. Zprávy commitů česky.
6. Když tě bezpečnostní filtr zastaví u pushe, nech commity lokálně a napiš to. Honza je pushne ručně.

## Termíny
- Náhledy co nejdřív, ideálně do 17:00.
- Plné rendery do 18:30.
- Ve 20:00 slučuje Ondra, ve 21:00 se mrazí.

## Tým
Art director je Dan (3D a jednotný vzhled). Honza mu dá vědět, že tyhle dvě až tři věci renderujeme tady podle fotek z FNUSA.
