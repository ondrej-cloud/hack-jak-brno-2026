# Rešerše: jak vypadá NIS, do kterého Dosyta píše (slajd 8n „Rovnou v NISu.“)

Stav 29. 11. 2026 v noci. Podklad pro obrazovku NIS na slajdu `prezentace/v3/slajdy/08-nis.html` (komponenta `.ns` v `css/s08-nis.css`).
Do repa nedáváme žádné cizí screenshoty ani logo, jen tenhle popis. Simulace nemá logo, název produktu ani ochrannou známku, v rohu má štítek „Simulace · ukázková data“.

## Co jsme hledali a co platí

- Nový NIS FNUSA dodává STAPRO (smlouva Tsm/2026/060), produkt FONS Enterprise. Požadavek P.1146 (snědeno ¼–celá v ošetřovatelském záznamu) je v něm. Proto slajd napodobuje **nový NIS**, a to jeho **webového klienta** (WFE). Výrobce ho dnes ukazuje ve všech nových návodech (2024–2026) a na ARO a JIP se podle dokumentace pracuje „téměř výhradně ve webovém klientu“.
- Dnešní NIS (AKORD, starší produkt stejného výrobce) jsme nenapodobovali. Je to klasická desktopová aplikace a pole P.1146 v něm není.
- Pozor, `PRIPRAVA-PROSECKY.md` si v tom protiřečí: řádek 40 píše „dnešní NIS (AKORD)“, řádek 52 „FNUSA má vlastní NIS (systém vlastní tvorby)“.
- Pozor i na to, že `PRIPRAVA-PROSECKY.md` (ř. 58) říká „V pitchi produkt nejmenovat a nenapodobovat jeho vzhled“. Tenhle slajd vzhled napodobuje, protože to Ondra zadal (jen styl, bez loga a názvu). Rozhodnutí je na něm.

## Zdroje

Veřejná dokumentace výrobce (STAPRO infocentrum, Confluence, bez přihlášení) a prospekty:

1. **Sledování nutrice WFE** (aktualizováno 21. 4. 2026): https://stapro.atlassian.net/wiki/spaces/FE/pages/30147218
   - Nejdůležitější zdroj.
   - Na obrázku je záložka „Sledování nutrice ×“: aktivní, tučná, bílá se zeleným podtržením. Za ní šedé záložky Vše, Dekurzy, Lék. dokumentace, Konzilia, LAB, Ošetřovatelská dokumentace, Ordinace.
   - Lišta nástrojů: ikony s popiskem (Po podáních, Obnovit) a tři tečky. Pole data s kalendářem, šipky « ‹ kalendář › », „akt. epizoda“ a přepínač **kJ | kcal**, kde je zapnutý díl zelený.
   - Tabulka „Příjem nutričních složek“ má sloupec **„Snědl“** (dieta, snídaně, 100 %).
   - Text stránky: „Uživatel u každého jídla dne může označit, jakou část pacient snědl (0/25/50/100 %)“ a „U záznamů diet lze editovat procenta konzumované diety ve sloupci Snědl.“
   - Tohle je přesně místo, kam Dosyta píše.
2. **Druhá vrstva WFE RDG** (9/2025): https://stapro.atlassian.net/wiki/spaces/FE/pages/608010266
   - Celá obrazovka webového klienta 1917 × 1043.
   - Celé okno je modrošedé (#546e7a). Nahoře je logo, domů, Vyhledat a otevřená karta pacienta jako bílý štítek (zelené oko, jméno, ×). Vpravo kód pracoviště v tmavém štítku, název pracoviště ▾, uživatel ▾, nápověda.
   - Pod lištou záhlaví pacienta: velké bílé jméno (příjmení tučně), symbol pohlaví v modrém kolečku, šedé kódové štítky (pojišťovna 111, kód pracoviště), výška a váha, hospitalizace.
   - Panely mají zaoblený horní roh a vlastní záložky. Sekce formuláře jsou karty se šedou hlavičkou (#e4eaec), zkratkou v rámečku („In“, „Dg“, „N“) a šipkou ▾/▴.
   - Pole mají popisek nad sebou, ikonu kalendáře a výběr ze seznamu. Tlačítka „Uložit a zavřít“ (plné) a „Zavřít“ (obrys). Vybraný řádek seznamu má světle zelené pozadí a zelený rámeček.
3. **Pacientská dieta WFE** (4/2026): https://stapro.atlassian.net/wiki/spaces/FE/pages/749961235
   - Záhlaví pacienta se dvěma řádky ikon a štítků: alergie (červený štítek „AA ✓“), CAVE, krevní skupina, výška a váha, číslo lůžka s ikonou postele, **dieta s ikonou příboru („2 - šetřící“)**, diagnóza (štítek s kódem), zvonek s červeným číslem.
   - Dialog „Dieta pacienta“ má zelenou hlavičku (#43a047).
4. **Ambulance WFE a přechod z FE** (11/2024): https://stapro.atlassian.net/wiki/spaces/FE/pages/76054595
   - Hlavní okno se schovatelným levým menu na modrošedé (Zprávy, Požadavky, ⋮, „Schovat menu“).
   - Jméno pacienta má tmavší podklad (#455a64).
   - Druhý řádek záhlaví: kód diagnózy a hospitalizace.
   - Panel se záložkami Nálezy, Vše, Rp., poukazy. Detail vybrané položky má zelený rámeček.
5. **Teplotka WFE** (12/2025): https://stapro.atlassian.net/wiki/spaces/FE/pages/25395202
   - Šedý pruh záložek s oddělovači, aktivní „Teplotka ×“.
   - Řádky sekcí se zkratkou v rámečku (PM, Po, PS, Bi) a šipkou.
   - Tmavá tlačítka « Teď » a menu se seznamem ikon.
6. **Klinická událost – obecné chování** (11/2024): https://stapro.atlassian.net/wiki/spaces/FE/pages/43648717
   - Formulář: popisky vlevo, povinná pole se zeleným ✱.
   - Výběr ze seznamu přes „..“, datum s ikonou kalendáře, hlavička sekce „▲ Hospitalizační zpráva - … stav: Nový nález“.
7. **Flexi režim (volání z NIS Akord)**: https://stapro.atlassian.net/wiki/spaces/FE/pages/29688091
   - Dnešní AKORD umí pro speciální formuláře (mimo jiné ošetřovatelskou dokumentaci) otevřít webový formulář nového systému.
   - I v přechodném období tedy sestra uvidí ošetřovatelský záznam ve vzhledu webového klienta.
8. **Prospekt „Klinický informační systém FONS Enterprise“** (PDF, 3/2026): https://www.stapro.cz/wp-content/uploads/2026/03/FE-KIS-CZ.pdf
   - Screenshoty **desktopového** klienta: pás karet ve stylu Office 2010, tmavý titulek, kontextová skupina „Karta pacienta“, oranžové hlavičky panelů. Vlevo světle modrý panel pacienta (jméno, rodné číslo, alergie červeně, CAVE), dole stavový řádek s pracovištěm a uživatelem.
   - Starší vzhled, pro slajd jsme ho nepoužili. Hodí se, kdyby se na finále ukázalo, že oddělení pojede v desktopovém klientu.
9. Stránky produktů:
   - https://www.stapro.cz/produkty/fons-enterprise/ (ošetřovatelská dokumentace včetně nutričního screeningu),
   - https://www.stapro.cz/produkty/fons-akord/.
10. Učební text SZŠ Považská Bystrica „Elektronické vedenie ošetrovateľskej dokumentácie“ (2022, SK): popisuje cestu „Pacient – dokumentácia → Nová klinická udalosť → Ošetr. dok.“ v desktopovém klientu. https://cloud-c.edupage.org/cloud/ose.anamnezy-ucebny_text.pdf (adresa s podpisem, mohla vypršet).
11. AKORD, jen pro úplnost (nepoužito): bakalářská práce VŠB-TUO 2019 „Klinický informační systém FONS Akord: laboratorní úlohy“ se screenshoty, http://hdl.handle.net/10084/136167.

## Co z toho slajd bere (styl, žádné převzaté grafické prvky)

Barvy jsme změřili ze screenshotů. Je to paleta Material Design: Blue Grey a Green.

| Prvek | Ve skutečném rozhraní | Na slajdu (`.ns`) |
|---|---|---|
| Okno | celé modrošedé #546e7a, panely na něm | `--ns-chrom: #546e7a` |
| Horní lišta | logo, domů, Vyhledat, bílý štítek otevřené karty (zelené oko, ×), vpravo pracoviště ▾, uživatel ▾, ?, zvonek | totéž; **místo loga** je žlutý štítek „Simulace · ukázková data“ |
| Záhlaví pacienta | jméno velké bílé, příjmení tučně, tmavší podklad #455a64; ♂ v modrém kolečku, věk, šedé štítky kódů (#cfd8dc), výška a váha, lůžko, dieta s příborem; druhý řádek diagnóza a hospitalizace | „**N.** Jaroslav“, ♂ 78 let, 111, 176 cm/74 kg, lůžko 12/3, dieta 3; J18.9, INT-B, NRS 3 (červený štítek jako rizikový příznak), lísteček 4127 |
| Levé menu | schovatelné, na modrošedé | schované: jen ⋮ a ikona „ukázat menu“ |
| Panel | bílý, zaoblený horní roh, pruh záložek #eceff1 | `--ns-panel: #eceff1` |
| Aktivní záložka | bílá, tučná, ×, zelené podtržení #4caf50 | „Výživa · Dosyta ×“ se zeleným podtržením (`--ns-akcent: #43a047`) |
| Lišta nástrojů | ikony s popiskem, ⋮, datum, « ‹ 📅 › », kJ / kcal | totéž |
| Sekce formuláře | šedá hlavička #e4eaec, zkratka v rámečku, název, stav, ▴ | „OZ Ošetřovatelský záznam · oběd · stav: Nový záznam“ |
| Přepínač | rámeček #b0bec5, zapnutý díl zelený | ¼ · ½ · ¾ · celá; dnešní odhad ½ šedě (tužka decku) a přeškrtnuté |
| Vybraná položka | světle zelené pozadí #e8f5e9, zelený rámeček | řádek pole „Snědeno“ a řádek oběda v tabulce |
| Povinné pole | zelená ✱ | „Snědeno ✱“ |
| Tabulka | šedá hlavička, husté řádky, sloupec „Snědl“ | „Příjem nutričních složek“ (Datum, Jídlo, Položka, Snědl, Po složkách) |
| Poslední změna | drobně šedě „Poslední změna, kdo, kdy“ | „Poslední změna: Dosyta 29.11.2026 12:58“ |
| Tlačítka | obrysová, tučný text s prostrkáním, ikona | „Žádanka o nutriční intervenci“ |
| Písmo | humanistický bezpatkový font, odhadem Open Sans | `"Open Sans", "Segoe UI", "Noto Sans", Inter`; na Macu bez Open Sans se použije Inter z balíku prezentace |

Co je naše (Dosyta), má barvy decku, ať je vidět rozdíl:
- změřená hodnota „69 % · 482 kcal · 25 g bílkovin“ v rámečku `--bylinka`,
- štítek „změřeno · Dosyta (FHIR)“,
- upozornění „5. den pod 75 % cíle“ v `--rajce`.

Velikosti jsou oproti skutečnosti asi 1,5× větší (písmo 16–18 px místo 12–14 px), aby se dalo číst ze sálu. Pole „Snědeno“ má 30 px.

## Co jsme vědomě nepřevzali

- Logo (hvězdička), název produktu ani výrobce, ikony produktu (kreslíme vlastní jednoduché čárové ikony), přihlašovací obrazovku.
- Žádná data ani jména z cizích screenshotů. Pacient je smyšlený, data jsou ukázková z aplikace Dosyta.
- Desktopový vzhled s pásem karet (prospekt) jsme nepoužili, viz výše.

Kdyby se ukázalo, že FNUSA má nového klienta upraveného (jiné barvy nebo vlastní šablona), stačí změnit proměnné `--ns-*` na začátku `css/s08-nis.css`.
