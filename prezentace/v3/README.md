# Prezentace do finále (v3): stavíme od nuly

Stav 28. 11. odpoledne. **Starou v2 ani první verzi neberte v úvahu, nic z nich nepřebírejte.** Každý staví svoje slajdy úplně od nuly tady ve `v3`.

- **Obsah:** `KOSTRA-PREZENTACE.md` v kořeni repa, oddíl „Slajdy a co říkáme“. Texty, čísla a řeč jsou povinné.
- **Rozdělení:** Dan 1–4, Honza 5–7, Ondra 8–10 a záložní slajdy.
- **Styl:** jako Světlo na míru. Předloha `podklady/styl/svetlo-uvodni-film.jpg` a https://svetlo-na-miru.vercel.app (slajdy 1 a 2). Podrobně `VIZUALY.md`.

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
- **Barvy jen z `css/00-tema.css`:**
  - pozadí `--stranka`, text `--text`, druhotný `--text3`,
  - **teplé světlo** `--svetlo`, `--svetlo-jadro`, `--akcent` = skutečnost, změřeno, Dosyta,
  - **studená bílá** `--plan` = dnešní stav (karta sestry, odhad od oka).
  - Třetí barva žádná.
- **Dílky z `css/00-sazba.css`:**
  - `.sz-nad` (štítek verzálkami), `.sz-nadpis` (nadpis 76 px), `.sz-pod` (věta 40 px),
  - `.sz-cislo` (200 px, s `.sz-obri` 360 px, jednotka v `<small>`), `.sz-popis`,
  - `.sz-zdroj` (zdroj dole 20 px), `.sz-stitek`.
  - Levý okraj 150 px.
- **Tma a světlo:** hlavní obraz tvoří svítící body nebo Danovy rendery v šeru. Pomalé, plynulé pohyby, jeden krok nejvýš 2–3 s, na nic se nečeká.
- **3D jen od Dana**, žádné fotky z internetu ani obrázky z generátorů. Vymyšlená data se štítkem UKÁZKOVÁ DATA, rendery se štítkem MODEL · ilustrace principu.
- **Nepoužívat** `data-prechod="prujezd"` (kreslí ho skript Světla, který tu není).

## Postup
1. Stáhni `main`, pracuj ve své větvi (`dan`, `honza`) jen ve svých souborech.
2. Před pushem si slajd projdi v náhledu: žádná chyba v konzoli, vejde se do svého času.
3. Pushni do své větve. Do `main` slučuje Ondra, ten sestaví `index.html` a zkontroluje celou prezentaci.
