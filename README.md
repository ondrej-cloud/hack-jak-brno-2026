# Dosyta – Hack jak Brno 2026 (navazuje na náš projekt Dojezeno z Hack Prague)

> **POZOR, ZMĚNA STYLU (28. 11. odpoledne): Dosyta má vlastní vzhled z jídla, ne tmavý vzhled Světla na míru.**
> Světlé porcelánové pozadí, rajčatová červená = zbytky, bylinková zelená = snězeno a Dosyta, modrošedá podnosů FNUSA, čísla jako displej kuchyňské váhy (`.lcd`). Žádná tma, žádná zářící světla, žádné animace Světla.
> **Celý příběh se odehrává v prostředí, které jsme nafotili ve FNUSA:** pokoj na JIP → podnos na stolku u lůžka → vozík na chodbě → centrální jídelna se stanicí (váha, kbelík, 3D kamera), jedna pro celou FNUSA → kuchyně. Pozadí slajdů jsou rendery tohohle prostředí, ne abstraktní plochy. Společné 3D modely a záběry staví Ondra do `podklady/3d/svet/` (průběžně). Kdo potřebuje záběr, vezme ho odtud. Honzovy rendery talíře a váhy (`podklady/3d/ZADANI-RENDER.md`) jsou detaily ve stejném stylu.
> **Dane, tvoje zadání je `podklady/3d/ZADANI-DAN-PRIBEH.md`** (3D příběh v denním porcelánovém stylu, náhledy do 19:15, klipy do 20:30).
> **Slajdy 1–4 od 18:00 předělává Ondra** (styl Dosyty nad 3D světem, jméno Dosyta, kroky na stisk). Dane, na soubory slajdů 1–4 už prosím nesahej, ať nevzniknou konflikty. Tvoje 3D záběry zůstávají v repu.
> **Velký text, jen to podstatné.** Na slajdu jen to, co je v `KOSTRA-PREZENTACE.md` u „Na plátně“, obří čísla a nadpisy čitelné z konce sálu. Žádné dlouhé popisky, seznamy s podtitulky ani drobné ilustrace okolo.
> **Prezentace stojí na 3D světě FNUSA** (videa a záběry `prezentace/v3/media/svet-*`, staví Ondra), text jen přes video. Kde se 3D nehodí, nemusí být. **Začátek a konec ale musí být ve 3D, úderně:**
> - slajd 1 (Dan): `media/svet-uvod.mp4`, pohled pacienta z lůžka na JIP na napůl snědený oběd, přes něj obří „½“ a „28 % bílkovin“,
> - slajd 10 (Ondra): `media/svet-konec.mp4`, stejný pohled, talíř snědený, kamera vyjede ven z nemocnice.
> - Vložení: `<video class="svet-video" muted playsinline preload="auto" src="media/svet-uvod.mp4">` absolutně 1920 × 1080 pod textem, při vstupu přehrát od začátku, při skoku nebo zpět skočit na konec. Poslední snímek je i jako `.jpg`.
> **Každý další prvek až na stisk, nic podle času.** Žádné časované odhalování (`setTimeout`, zpožděné animace). Každá hodnota, štítek nebo věta přijde na vlastní stisk mezerníku jako krok 3.1, 3.2, 3.3… (`data-kroky` = počet stisků, prvky `data-krok="n"`). Animace smí běžet jen jako reakce na stisk a pak obraz stojí. V poznámkách řečníka je řeč rozdělená podle kroků („[mezerník] …“). Tempo si řídí řečník.
> Barvy jen z `prezentace/v3/css/00-tema.css` (nové názvy `--porcelan`, `--rajce`, `--bylinka`, `--tuzka`, `--podnos`, `--maslo`), pravidla v `prezentace/v3/README.md` oddíl Vzhled. Kdo už má slajd ve tmavém stylu, předělá ho.


**Duševní vlastnictví:** co je předem existující (Dojezeno, kostra ze Světla na míru) a co vzniklo tady, je v `DUSEVNI-VLASTNICTVI.md`.

Výzva 01 „Kolik toho pacient snědl“ (FNUSA). Finále v neděli 29. 11.: 3 minuty prezentace + 4 minuty otázek.

## Co tu je
- `KOSTRA-PREZENTACE.md` – slajdy s časy, mluvený text, připravené odpovědi na otázky, zdroje čísel a plán práce.
- `prezentace/v2/` – prezentace do finále (Danova verze, návod v `prezentace/v2/JAK-UPRAVIT.md`). Hlavní adresa webu vede sem.
- `prezentace/index.html` – starší jednoduchá verze (MVP), už se neupravuje.
- `prezentace/Dojezeno - Hack jak Brno (MVP).pdf` – záloha v PDF.
- `podklady/` – zadání výzvy od FNUSA.
- `aplikace/` – aplikace Dosyta (snímání, přehled oddělení, detail pacienta). Spuštění `python3 aplikace/server.py` → http://localhost:8787, návod v `aplikace/README.md`.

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
