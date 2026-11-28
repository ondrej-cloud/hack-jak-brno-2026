# Prezentace do finále (v3): stavíme od nuly

> **POZOR, ZMĚNA STYLU (28. 11. odpoledne): Dosyta má vlastní vzhled z jídla, ne tmavý vzhled Světla na míru.**
> Světlé porcelánové pozadí, rajčatová červená = zbytky, bylinková zelená = snězeno a Dosyta, modrošedá podnosů FNUSA, čísla jako displej kuchyňské váhy (`.lcd`). Žádná tma, žádná zářící světla, žádné animace Světla.
> **3D svět, modely a ilustrace dělejte podle FOTEK Z FNUSA v `podklady/fotky-fnusa/`** (pokoje na JIP, podnos, talíře, vozík, kuchyně, vážení), ne podle představy.
> **Celý příběh se odehrává v prostředí, které jsme nafotili ve FNUSA:** pokoj na JIP → podnos na stolku u lůžka → vozík na chodbě → jídelna oddělení se stanicí (váha, kbelík, 3D kamera) → kuchyně. Pozadí slajdů jsou rendery tohohle prostředí, ne abstraktní plochy. Společné 3D modely a záběry staví Ondra do `podklady/3d/svet/` (průběžně). Kdo potřebuje záběr, vezme ho odtud. Honzovy rendery talíře a váhy (`podklady/3d/ZADANI-RENDER.md`) jsou detaily ve stejném stylu.
> **Dane, tvoje zadání je `podklady/3d/ZADANI-DAN-PRIBEH.md`** (3D příběh v denním porcelánovém stylu, náhledy do 19:15, klipy do 20:30).
> **Slajdy 1–4 od 18:00 předělává Ondra** (styl Dosyty nad 3D světem, jméno Dosyta, kroky na stisk). Dane, na soubory slajdů 1–4 už prosím nesahej, ať nevzniknou konflikty. Tvoje 3D záběry zůstávají v repu.
> **Velký text, jen to podstatné.** Na slajdu jen to, co je v `KOSTRA-PREZENTACE.md` u „Na plátně“, obří čísla a nadpisy čitelné z konce sálu. Žádné dlouhé popisky, seznamy s podtitulky ani drobné ilustrace okolo.
> **Prezentace stojí na 3D světě FNUSA** (videa a záběry `prezentace/v3/media/svet-*`, staví Ondra), text jen přes video. Kde se 3D nehodí, nemusí být. **Začátek a konec ale musí být ve 3D, úderně:**
> - slajd 1 (Dan): `media/svet-uvod.mp4`, pohled pacienta z lůžka na JIP na napůl snědený oběd, přes něj obří „½“ a „28 % bílkovin“,
> - slajd 10 (Ondra): `media/svet-konec.mp4`, stejný pohled, talíř snědený, kamera vyjede ven z nemocnice.
> - Vložení: `<video class="svet-video" muted playsinline preload="auto" src="media/svet-uvod.mp4">` absolutně 1920 × 1080 pod textem, při vstupu přehrát od začátku, při skoku nebo zpět skočit na konec. Poslední snímek je i jako `.jpg`.
> **Každý další prvek až na stisk, nic podle času.** Žádné časované odhalování (`setTimeout`, zpožděné animace). Každá hodnota, štítek nebo věta přijde na vlastní stisk mezerníku jako krok 3.1, 3.2, 3.3… (`data-kroky` = počet stisků, prvky `data-krok="n"`). Animace smí běžet jen jako reakce na stisk a pak obraz stojí. V poznámkách řečníka je řeč rozdělená podle kroků („[mezerník] …“). Tempo si řídí řečník.
> Barvy jen z `prezentace/v3/css/00-tema.css` (nové názvy `--porcelan`, `--rajce`, `--bylinka`, `--tuzka`, `--podnos`, `--maslo`), pravidla v `prezentace/v3/README.md` oddíl Vzhled. Kdo už má slajd ve tmavém stylu, předělá ho.


Stav 28. 11. odpoledne. **Starou v2 ani první verzi neberte v úvahu, nic z nich nepřebírejte.** Každý staví svoje slajdy úplně od nuly tady ve `v3`.

- **Obsah:** `KOSTRA-PREZENTACE.md` v kořeni repa, oddíl „Slajdy a co říkáme“. Texty, čísla a řeč jsou povinné.
- **Rozdělení:** Dan 1–4, Honza 5–7, Ondra 8–10 a záložní slajdy.
- **Styl:** vlastní styl Dosyty z jídla a zbytků (níže a ve `VIZUALY.md`). Od Světla na míru jen úroveň zpracování, ne barvy ani animace.

## Jak to funguje
Kostra je převzatá ze Světla na míru. Každý slajd jsou tři vlastní soubory, takže se nikdo nikomu neplete do práce:
- `slajdy/NN-nazev.html`: jedna `<section class="slajd" id="s-nazev" data-nazev="…" data-kroky="K">`. Pořadí určuje číslo NN (01–10, záložní 90+ s atributem `data-zaloha`; Z na klávesnici skočí na první záložní).
- `css/sNN-nazev.css`: styl jen pro `#s-nazev`.
- `js/sNN-nazev.js`: animace. Slajd poslouchá události na své sekci: `vstup` {dopredu}, `krok` {k, hned}, `odchod`.
- **Kroky:** `data-kroky` je **počet stisků uvnitř slajdu**. `data-kroky="0"`: žádný, další stisk jde na další slajd. `data-kroky="1"`: stav 0 po příchodu, stav 1 po prvním stisku, další stisk jde dál. Prvek s `data-krok="1"` se objeví od kroku 1, s `data-jen-krok="0"` je vidět jen v kroku 0.
- **Řeč řečníka** (klávesa N, se stopkami): na konec sekce dej `<script type="application/json" class="poznamky-data">["0:00–0:20 · Dan", "text řeči z kostry"]</script>`.
- **Společné soubory** (neměnit bez domluvy): `spolecne/` (ovládání, základní styl, šablona), `css/00-tema.css` (barvy), `css/00-sazba.css` (písmo a dílky), `css/00-pismo.css` a `pisma/` (Inter).
- **Média** (rendery, klipy od Dana): `media/`.

## Sestavení a náhled
```
python3 prezentace/v3/build.py          # složí index.html ze všech slajdů
python3 prezentace/v3/build.py 08 09    # nahled-08-09.html jen s vybranými slajdy (cizí rozpracované ho nerozbijí)
```
Otevři `prezentace/v3/index.html` v Chromu. Šipky a mezerník = další, F = celá obrazovka, N = řeč se stopkami, B = černá.
Do gitu patří i složený `index.html`, ať to běží na Vercelu. Náhledy `nahled-*.html` necommitovat.

## Vzhled (povinné, ať to vypadá jako jedna prezentace)
- **Kvalita jako Světlo na míru, ale barvy a pohyb vlastní, z jídla.** Barvy, písmo ani animace Světla nepřebírat.
- **Barvy jen z `prezentace/v3/css/00-tema.css`** (nové názvy):
  - `--porcelan` pozadí jako talíř, `--bila` karty a talíře, `--inkoust` text, `--inkoust-2` popisky,
  - `--rajce` zbytky, nesnězené, problém,
  - `--bylinka` snězeno, změřeno, Dosyta,
  - `--tuzka` dnešní stav (tužka sestry, odhad od oka),
  - `--podnos` modrošedá podnosů FNUSA (struktura, data, nemocnice),
  - `--maslo` jedno zvýraznění na slajdu.
  - Žádné zářící stíny, jen jemný stín `--stin-j`.
- **Písmo:** nadpisy a velká čísla kulatě (`--pismo-nadpis`, na Macu SF Pro Rounded), text systémově. Dílky `.sz-nad`, `.sz-nadpis`, `.sz-pod`, `.sz-cislo`, `.sz-popis`, `.sz-zdroj` z `00-sazba.css`.
- **Změřená čísla jako displej kuchyňské váhy:** třída `.lcd` (tmavý displej, číslo se „dováží“ a naskočí STABILNÍ), viz komentář v `00-tema.css`.
- **Motivy:** porcelánové talíře shora, modrošedý podnos FNUSA, kousky jídla (maso, brambory, hrášek, mrkev), drobky, kbelík na váze, karta sestry s tužkou nakreslenou „½“, lístečky napíchnuté na bodci jako v kuchyni.
- **Pohyb:**
  - slajdy přijíždějí zprava jako podnos po pásu (už nastavené),
  - jídlo mizí po soustech, drobky padají do kbelíku, displej váhy dováží,
  - lísteček se vytiskne a napíchne.
  - Krok nejvýš 2–3 s, na nic se nečeká.
- **3D a rendery jen od Dana**, žádné fotky z internetu ani obrázky z generátorů. Vymyšlená data se štítkem UKÁZKOVÁ DATA.

## Postup
1. Stáhni `main`, pracuj ve své větvi (`dan`, `honza`) jen ve svých souborech.
2. Před pushem si slajd projdi v náhledu: žádná chyba v konzoli, vejde se do svého času.
3. Pushni do své větve. Do `main` slučuje Ondra, ten sestaví `index.html` a zkontroluje celou prezentaci.
