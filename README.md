# Dosyta – Hack jak Brno 2026 (navazuje na náš projekt Dojezeno z Hack Prague)

> **POZOR, ZMĚNA STYLU (28. 11. odpoledne): Dosyta má vlastní vzhled z jídla, ne tmavý vzhled Světla na míru.**
> Světlé porcelánové pozadí, rajčatová červená = zbytky, bylinková zelená = snězeno a Dosyta, modrošedá podnosů FNUSA, čísla jako displej kuchyňské váhy (`.lcd`). Žádná tma, žádná zářící světla, žádné animace Světla.
> **Celý příběh se odehrává v prostředí, které jsme nafotili ve FNUSA:** pokoj na JIP → podnos na stolku u lůžka → vozík na chodbě → jídelna oddělení se stanicí (váha, kbelík, 3D kamera) → kuchyně. Pozadí slajdů jsou rendery tohohle prostředí, ne abstraktní plochy. Společné 3D modely a záběry staví Ondra do `podklady/3d/svet/` (průběžně). Kdo potřebuje záběr, vezme ho odtud. Honzovy rendery talíře a váhy (`podklady/3d/ZADANI-RENDER.md`) jsou detaily ve stejném stylu.
> Barvy jen z `prezentace/v3/css/00-tema.css` (nové názvy `--porcelan`, `--rajce`, `--bylinka`, `--tuzka`, `--podnos`, `--maslo`), pravidla v `prezentace/v3/README.md` oddíl Vzhled. Kdo už má slajd ve tmavém stylu, předělá ho.


**Duševní vlastnictví:** co je předem existující (Dojezeno, kostra ze Světla na míru) a co vzniklo tady, je v `DUSEVNI-VLASTNICTVI.md`.

Výzva 01 „Kolik toho pacient snědl“ (FNUSA). Finále v neděli 29. 11.: 3 minuty prezentace + 4 minuty otázek.

## Co tu je
- `KOSTRA-PREZENTACE.md` – slajdy s časy, mluvený text, připravené odpovědi na otázky, zdroje čísel a plán práce.
- `prezentace/v2/` – prezentace do finále (Danova verze, návod v `prezentace/v2/JAK-UPRAVIT.md`). Hlavní adresa webu vede sem.
- `prezentace/index.html` – starší jednoduchá verze (MVP), už se neupravuje.
- `prezentace/Dojezeno - Hack jak Brno (MVP).pdf` – záloha v PDF.
- `podklady/` – zadání výzvy od FNUSA.

## Ovládání prezentace
Šipky nebo mezerník = další a předchozí slajd, kliknutí vpravo/vlevo taky. **F** = celá obrazovka, **N** = mluvený text dole (na zkoušení).

## Přechody
Jako v prezentaci Dojezena z Hack Prague: nový slajd se rozsvítí a jeho části nastoupí jedna po druhé (po 70 ms, v pořadí z HTML). Zapnuté „Omezit pohyb“ v systému pohyb vypne.

## Úpravy
- Každý slajd je v `index.html` jeden blok `<section class="slajd">`, mluvený text je v `<aside class="poznamky">`.
- Čárkovaná **X** jsou čísla, která doplníme po sobotním měření proti váze (slajdy 5 a 6), a jména týmu na posledním slajdu.
- Používat jen čísla ze zadání, z dohledaných zdrojů (oboje je v kostře) nebo z vlastního měření.
- PDF znovu vyrobíš v Chromu: Tisk → Uložit jako PDF, okraje žádné. Nebo z terminálu:
  `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer --print-to-pdf="prezentace/Dojezeno - Hack jak Brno (MVP).pdf" "file://$PWD/prezentace/index.html"`
