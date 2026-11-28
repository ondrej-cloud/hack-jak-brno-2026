# Dojezeno – Hack jak Brno 2026

Výzva 01 „Kolik toho pacient snědl“ (FNUSA). Finále v neděli 29. 11.: 3 minuty prezentace + 4 minuty otázek.

## Co tu je
- `KOSTRA-PREZENTACE.md` – slajdy s časy, mluvený text, připravené odpovědi na otázky, zdroje čísel a plán práce.
- `prezentace/index.html` – samotná prezentace. Otevři ji v Chromu.
- `prezentace/Dojezeno - Hack jak Brno (MVP).pdf` – záloha v PDF.
- `podklady/` – zadání výzvy od FNUSA.

## Ovládání prezentace
Šipky nebo mezerník = další a předchozí slajd, kliknutí vpravo/vlevo taky. **F** = celá obrazovka, **N** = mluvený text dole (na zkoušení).

## Přechody
- Každý slajd se rozsvítí a jeho části nastoupí jedna po druhé. Jdou po sobě tak, jak jsou v HTML.
- Mezi některými slajdy přejde přes plátno kresba, jen při cestě vpřed. Kresby jsou v `prezentace/prechody.js`, klíčem je `id` slajdu:
  - na „Dvě fotky“ se zavře a otevře clona fotoaparátu,
  - na ukázku přejede sken,
  - na „Každé číslo má adresáta“ dopadnou tečky na karty,
  - na soukromí se stáhne hledáček na fotku,
  - na závěr se rozběhne obrys talíře.
- Stisk během přechodu ho dokončí. U clony jen dokončí, aby se omylem nepřeskočil slajd.
- `?prechody=0` v adrese vypne kresby. Zapnuté „Omezit pohyb“ v systému vypne pohyb úplně.
- Ladění: `?prechod=zaverka&u=0.3` ukáže stojící snímek kresby.

## Úpravy
- Každý slajd je v `index.html` jeden blok `<section class="slajd">`, mluvený text je v `<aside class="poznamky">`.
- Čárkovaná **X** jsou čísla, která doplníme po sobotním měření proti váze (slajdy 5 a 6), a jména týmu na posledním slajdu.
- Používat jen čísla ze zadání, z dohledaných zdrojů (oboje je v kostře) nebo z vlastního měření.
- PDF znovu vyrobíš v Chromu: Tisk → Uložit jako PDF, okraje žádné. Nebo z terminálu:
  `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer --print-to-pdf="prezentace/Dojezeno - Hack jak Brno (MVP).pdf" "file://$PWD/prezentace/index.html"`
