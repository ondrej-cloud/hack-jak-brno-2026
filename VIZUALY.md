# Vizuály do finále: zadání pro Dana a Honzu

Stav 28. 11. dopoledne. Obsah a řeč jsou hotové v `KOSTRA-PREZENTACE.md` a ve v2, neměnit je. Tady je, jak má každý slajd vypadat. Co aplikace umí, je v `APLIKACE.md`.

## Myšlenka
Prezentaci nesou dva předměty:
- **Karta** (papírový záznam sestry, „½“): starý svět. Vládne první půlce.
- **Talíř s kruhy** (okraj talíře se rozsvítí jako dva kruhy, energie a bílkoviny, ryska na 75 %): nový svět. Vládne druhé půlce.

Příběh jednoho podnosu a jednoho pacienta: na slajdu 1 sestra píše „½“, na slajdu 3 karta pořád ukazuje „½“, zatímco skutečnost padá. Na konci je karta prázdná (sestra nepíše nic) a kruh se zavře. Dojezeno = zavřený kruh.

Na každém slajdu je jedno velké číslo nebo jeden velký obraz. Text jen ten, co už tam je.

## Pravidla pro všechny
- Animace jedou pod řečí, trvají nejvýš 2–3 s a nikdy se na ně nečeká. Počet stisků zůstává 12 (s1, s4 a s6 mají dva kroky).
- Žádné živé 3D. Všechno předrenderované (webp, mp4) a každý slajd má klidnou statickou podobu (Safari v úsporném režimu, projektor).
- Čísla jen z `data/*.js` nebo z kostry. Štítky poctivosti: MODEL u renderů, UKÁZKOVÁ DATA u vymyšlených pacientů, ZÁZNAM OBRAZOVKY u ukázky.
- Barvy jen z tokenů v `css/zaklad.css`. Oranžová = problém, zelená = náš výsledek.
- Každý pracuje ve svých souborech (`css/sN.css`, `js/sN.js`) a ve své větvi (`dan`, `honza`). Do `main` slučuje Ondra. `index.html` měnit jen uvnitř svého slajdu.

## Dan: slajdy 1, 2, 3, 4, 8, 9 a motiv kruhů
| # | Slajd | Co uvidí porota |
|---|---|---|
| 1 | Snědl půlku | Je hotové. Na krok 2 („Jenže nechal maso“) se okraj talíře rozsvítí jako kruh bílkovin a zastaví se na **28 %**, vedle zůstává „½“ fixou. Rozdíl ½ a 28 % musí být vidět bez čtení. |
| 2 | Nepřesné. Navíc. Nezměřené. | **61 %:** mřížka 10 × 10 malých podnosů, 61 zelených (sedí s váhou), 39 oranžových. **Ručně:** karta se sama popíše čmáranými ½, ¾, ½. **?:** vrácené podnosy na vozíku a otazník. |
| 3 | Pozdní pomoc | Graf přes 9 dní. Karta drží „½“ (šedá čárkovaná), skutečný příjem padá (oranžová), mezera mezi nimi se plní oranžovou, ryska 75 %. Zelená šipka „včas“ ve 3. dni, šedá „pozdě“ v 8. dni. Pak velké **2×** a **10 % → 7 %**. |
| 4 | Kamera a váha | Krok 1: podnos projede pod kamerou, zbytky spadnou do koše, displej váhy naběhne na **108 g**. Krok 2: 108 g se rozdělí na pruhy **maso 72 g · brambory 36 g** (příklad z kostry, otázka 26), vedle rozložený podnos s hodnotami z receptury. |
| 8 | Soukromí | Je hotové. Přes čárkovanou hranici přeletí jen kruh talíře, štítek zůstane v nemocnici. |
| 9 | Závěr | Prázdný, dojezený podnos, kruh kolem talíře se zavře na 100 % a vznikne nápis Dojezeno. Vedle prázdná karta s fajfkou (sestra nepíše nic). Pod tím pilot a jména. |

Render z Blenderu potřebuje jen slajd 9: prázdný talíř shora a podnos ve stanici nad košem na váze, pokud ho slajd 4 nezvládne v SVG. Na slajd 1 stačí přidat kruh nad stávající render.

## Honza: aplikace, slajdy 5, 6 a 7
| # | Slajd | Co uvidí porota |
|---|---|---|
| 5 | Ukázka | Záznam obrazovky Honzovy aplikace v rámečku telefonu, asi 30 s: fotka zbytků → výsledek po složkách → pacient v přehledu oddělení zčervená → detail s doporučením „nechává maso → bílkoviny“. Postup záznamu je v `podklady/sobota/SOBOTA.md` (kroky 3 a 4). |
| 6 | Proti váze | Čísla z dnešního měření do `data/mereni.js` (postup v SOBOTA.md, krok 1). Dva velké pruhy chyby proti sobě a Danův graf chyb po podnosech. |
| 7 | Každé číslo má adresáta | Tři výřezy z aplikace místo tří sloupců textu: přehled terapeuta s 5 dny kruhů pod ryskou 75 % a upozorněním, týdenní souhrn pro zprávu s vyplněným příjmem, graf kuchyně s nejčastěji vracenými složkami (maso nahoře). Nadpisy sloupců (Nutriční terapeut, Lékař, Kuchyně) zůstávají. |

Aplikace stačí ve třech obrazovkách z `APLIKACE.md` (snímání, přehled oddělení, detail pacienta). Kruhy v aplikaci mají vypadat stejně jako na slajdech, ať je to jeden jazyk. Vymyšlení pacienti mají štítek UKÁZKOVÁ DATA.

## Ondra
- Slučuje větve do `main` a kontroluje, že prezentace jde projít bez chyb.
- Po měření doplní čísla a jména (`data/tym.js`), u kuchyně zjistí, kde se vysypávají zbytky.
- Večer celá prezentace třikrát na stopky.

## Časový plán
- **Do 12:00:** Dan slajdy 1 a 3, Honza obrazovky aplikace.
- **12:00–15:00:** měření, Honza čísla na 6 a záznam na 5, Dan slajdy 2 a 4.
- **Do 20:00:** Dan slajd 9, Honza slajd 7. Pak zmrazit, už jen opravy.
- **Neděle ráno:** nic nového, zkoušení.
