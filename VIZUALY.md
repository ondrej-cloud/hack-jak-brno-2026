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
| 4 | Kamera a váha | **Cesta podnosu**, viz samostatný oddíl níž. |
| 8 | Soukromí | Je hotové. Přes čárkovanou hranici přeletí jen kruh talíře, štítek zůstane v nemocnici. |
| 9 | Závěr | Prázdný, dojezený podnos, kruh kolem talíře se zavře na 100 % a vznikne nápis Dojezeno. Vedle prázdná karta s fajfkou (sestra nepíše nic). Pod tím pilot a jména. |

Rendery z Blenderu: panorama pro slajd 4 (viz níž) a prázdný talíř shora pro slajd 9. Na slajd 1 stačí přidat kruh nad stávající render.

## Slajd 4: cesta podnosu (Dan)
Porota musí na vlastní oči vidět, jak to funguje. Celý slajd je jeden dlouhý porcelánový diorama ve stejném stylu jako podnos: kuchyně → pokoj → vozík → jídelna s kamerou a kbelíkem na váze. Kamera po něm na stisk přejíždí zleva doprava.

**Jak to vyrobit, aby to bylo spolehlivé:** jeden široký render z Blenderu (panorama asi 5760 × 1080, tedy tři obrazovky vedle sebe), prohlížeč po něm jen posouvá (CSS translate). Přes render jsou SVG vrstvy: záblesk kamery, štítky, displej váhy, čísla. Žádné video, které by mohlo utéct řeči.

**Postavy:** porcelánové figurky bez obličeje, jednoduché jako figurky ze hry (tělo, hlava, ruce). Sestra a pacient na lůžku. Nic realistického, ať to sedí ke stylu MODEL · ILUSTRACE PRINCIPU.

Předlohy z oddělení FNUSA (fotil Ondra 28. 11.): `podklady/fotky-oddeleni/` (podnos po jídle s lístečkem „d3“, nerezový vozík s přikrytými podnosy).

| Zastávka | Co je vidět | Na kterou část řeči |
|---|---|---|
| 1 | Tabletový pás v kuchyni, nad ním kamera, záblesk, podnos s plným talířem | „Kuchyně vyfotí podnos na tabletovém pásu.“ |
| 2 (stisk) | Pokoj: pacient podává sestře podnos, maso zůstalo. Sestra ho přikryje víkem, nalepí lísteček s kódem a zasune do vozíku. Nic nepíše | „Sestra ho po jídle přikryje a nalepí lísteček jako dnes.“ |
| 3 (stisk) | Jídelna: podnos se vytáhne z vozíku a pod kamerou se odkryje víko, záblesk, kód na lístku se rozsvítí. Zbytky padnou do kbelíku na váze, displej naběhne na **108 g** a rozdělí se na pruhy **maso 72 g · brambory 36 g**. Vedle rozložené složky s hodnotami z receptury | „V jídelně ho odkryjí pod kamerou a zbytky vysypou do koše na váze… Váha zváží zbytky a fotka řekne, jak je rozdělit…“ |

Slajd 4 tak bude mít 3 kroky místo 2, celkem 13 stisků (stávající stisk před „My ale z jídelníčku víme“ odpadne, rozložené složky přijdou se zastávkou 3). Až to bude hotové, přidej do řeči v `index.html` (a v kostře) značku ▸ před „Sestra ho po jídle přikryje“ a před „V jídelně ho odkryjí“. Seznam kroků 1–4 vlevo zmizí, místo něj u každé zastávky jen krátký štítek (Výdej, Vracení, Koš na váze).

**Když figurky nebudou do 18:00 hotové:** stejná panorama bez postav, jen podnos, který putuje (pás → vozík → stanice → koš). Funguje to i tak.

## Honza: aplikace, slajdy 5, 6 a 7
| # | Slajd | Co uvidí porota |
|---|---|---|
| 5 | Ukázka | Vlevo skutečné video z měření: podnos pod telefonem na stojanu, zbytky do misky na kuchyňské váze (natočit dnes ve 12:00). Vpravo záznam obrazovky Honzovy aplikace v rámečku telefonu, asi 30 s: fotka zbytků → výsledek po složkách → pacient v přehledu oddělení zčervená → detail s doporučením „nechává maso → bílkoviny“. Postup záznamu je v `podklady/sobota/SOBOTA.md` (kroky 3 a 4). |
| 6 | Proti váze | Čísla z dnešního měření do `data/mereni.js` (postup v SOBOTA.md, krok 1). Dva velké pruhy chyby proti sobě a Danův graf chyb po podnosech. |
| 7 | Každé číslo má adresáta | Tři výřezy z aplikace místo tří sloupců textu: přehled terapeuta s 5 dny kruhů pod ryskou 75 % a upozorněním, týdenní souhrn pro zprávu s vyplněným příjmem, graf kuchyně s nejčastěji vracenými složkami (maso nahoře). Nadpisy sloupců (Nutriční terapeut, Lékař, Kuchyně) zůstávají. |

Aplikace stačí ve třech obrazovkách z `APLIKACE.md` (snímání, přehled oddělení, detail pacienta). Kruhy v aplikaci mají vypadat stejně jako na slajdech, ať je to jeden jazyk. Vymyšlení pacienti mají štítek UKÁZKOVÁ DATA.

## Ondra
- Slučuje větve do `main` a kontroluje, že prezentace jde projít bez chyb.
- Po měření doplní čísla a jména (`data/tym.js`), u kuchyně zjistí, kde se vysypávají zbytky.
- Večer celá prezentace třikrát na stopky.

## Časový plán
- **Do 12:00:** Dan slajdy 1 a 3 a začne panoramu pro slajd 4, Honza obrazovky aplikace.
- **12:00–15:00:** měření (natočit podnos pod telefonem a vážení pro slajd 5), Honza čísla na 6 a záznam na 5, Dan panorama a slajd 2.
- **Do 20:00:** Dan slajd 9, Honza slajd 7. Pak zmrazit, už jen opravy.
- **Neděle ráno:** nic nového, zkoušení.
