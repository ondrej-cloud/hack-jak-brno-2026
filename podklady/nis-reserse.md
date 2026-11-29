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

## Co z toho slajd bere (přestavba 29. 11. ráno, podle skutečných snímků)

Ondra chtěl, aby obrazovka vypadala přesně jako karta pacienta, kterou si otevře lékař. Proto jsme stáhli obrázky přímo z výše uvedených stránek (Confluence REST API `/wiki/rest/api/content/<id>/child/attachment`, jen do dočasné složky, do repa ne) a podle nich změřili barvy, rozměry a rozložení. Použité snímky:

- **Sledování nutrice WFE** (30147218): `image-20250521-075335.png` (záložky, lišta, řádek s datem, tabulka), `image-20250521-073914.png` (celá tabulka „Příjem nutričních složek“ se sloupcem Snědl). Text stránky: tři sbalitelné sekce Energetický výdej, Příjem nutričních složek, Nutriční souhrn (denní plán, deficit/přebytek); u diet „0/25/50/100 %“.
- **Ordinace WFE** (25198778): `image-20250625-161634.png` (celá karta pacienta lékaře: lišta, záhlaví, sbalené levé menu s ikonami, záložky, **oranžový pruh upozornění**), `image-20240826-132232.png` a `-133819.png` (sekce, „Poslední změna: … dnes 13:18“ vpravo v řádku s datem, přeškrtnuté hodnoty v buňkách, barevné růžky buněk).
- **Ambulance WFE** (76054595): `image-20241122-152340.png` (dvouřádkové záhlaví: diagnóza jako kód „S934“ bez tečky, „hosp: … - datum“).
- **Pacientská dieta WFE** (749961235): `image-20260429-065421.png` (záhlaví 2026: červený štítek, lůžko, dieta s příborem).
- **Druhá vrstva WFE RDG** (608010266): `image-20250904-074652.png` (celá obrazovka 1 : 1, podle ní velikosti písma a lišt).
- **Hospitalizace / Karta pacienta WFE** (27492481): `image-20240828-052834.png` (levé menu s ikonami, štítek pracoviště, zvonek s modrým číslem).

Změřené hodnoty (`--ns-*` v `css/s08-nis.css`): okno #546e7a, tmavý štítek #455a64 s textem #cfd8dc, pruh záložek #eceff1, aktivní záložka bílá, text #455a64 tučně, podtržení #4caf50 4 px, hlavička sekce #f5f7f9, hlavička tabulky #e4eaec, linky #cfd8dc, buňky jen ke čtení (Typ, Položka) #eceff1, vybraný řádek #e8f5e9, zapnutý kcal #43a047, upozornění #ffe4ca s okrajem #e8750a, zvýrazněná buňka #f2cccc (jako „ANG“), ♂ #6b93e0. Řádek tabulky 24 px, hlavička 22 px, horní lišta 52 px, záhlaví pacienta 74 px, písmo 13–15 px, jméno 30 px. Písmo Open Sans (OFL) je vložené v CSS slajdu.

Co je na obrazovce:

| Prvek | Podle skutečného klienta |
|---|---|
| Horní lišta | **místo loga** žlutý štítek „Simulace · ukázková data“, domů, Vyhledat, bílý štítek otevřené karty (zelené oko, **N.** Jaroslav, ×); vpravo „INT-B II. interní klinika ▾“, „lékař · INT-B ▾“ (uživatel bez jména), ?, maják, zvonek s modrým „3“ |
| Záhlaví pacienta | ř. 1: **N.** Jaroslav, ♂ 78 let, červený štítek „NRS 3“ nutriční riziko, „111 ?“; ř. 2: 176 cm/74 kg, lůžko 12/3, příbor „3 - racionální“, „J189“ Pneumonie, „INT-B“ hosp: INT-B - 23.11.2026, 7. den |
| Levé menu | sbalené, jen čárové ikony (zprávy, požadavky, LAB, ordinace, sledování nutrice zvýrazněné, teplotka, Rx, ⋮), dole „ukázat menu“ |
| Záložky panelu | **Sledování nutrice ×** (aktivní), Vše, Dekurzy, Lék. dokumentace, Konzilia, LAB, Ošetřovatelská dokumentace, Ordinace; vpravo zmenšit/zvětšit |
| Lišta nástrojů | Po podáních, Včetně léků bez nutrice, Obnovit, ⋮ (skutečné položky modulu) |
| Upozornění | oranžový pruh: „5. den pod 75 % cíle → nutriční terapeut (protokol EFFORT). Nechává maso 5 dní po sobě.“ + tlačítko „Žádanka o nutriční intervenci“ (P.596) |
| Řádek s datem | 29.11.2026 📅, „09:00 - 30.11.2026 8:59“, neděle, « ‹ 📅 › →|, akt. epizoda, kJ / **kcal**; vpravo „Poslední změna: Dosyta 29.11.2026 12:58“ |
| Příjem nutričních složek | Typ, Položka, **Snědl**, Datum a čas, Energie v kcal, Bílkoviny (proteiny) [g], Akce (ukazatele jsou v modulu nastavitelné, sacharidy, tuky a objem jsme vynechali); diety „č.3 (racionální) - Oběd - …“ |
| Co zapsala Dosyta | v buňce Snědl u oběda přeškrtnutý odhad „50%“ a změřené „**69%**“, zelený růžek u buněk z Dosyty, pod řádkem podrobnost „zdroj: Dosyta · FHIR NutritionIntake · lísteček 4127“ a složky (vepřová pečeně 52 % červeně), kurzor myši nad buňkou |
| Nutriční souhrn | Příjem celkem / Denní plán / Plnění plánu / Deficit/přebytek: energie 1477 z 2000 (74 % v červené buňce, −523), bílkoviny 66 z 74 (90 %, −8) |

Čísla jsou z ukázkových dat aplikace (`aplikace/data.js`, stav po ukázce na slajdu 7): snídaně 82 % (520,00 kcal, 22,60 g), oběd 69 % (482,00 kcal, 24,80 g), svačina 70 % (84,00 kcal, 4,20 g), večeře 71 % (390,50 kcal, 14,75 g), součet 1 476,5 → 1477 kcal a 66,35 → 66 g. Řádek svačiny je nový, ale ze stejných dat (bez něj by součet nesedil). Včerejší řádky (28. 11.) zmizely, modul ukazuje vždy jeden medikační den.

Velikosti: celá obrazovka je ve skutečných px klienta (okno 1188 × 554) a na slajdu zvětšená jako zoom prohlížeče 134 % (`--ns-zoom`), nic se nezvětšuje nepoměrně.

Co jsme nepřevzali přesně: písmo může být jiný řez než u výrobce (odhad Open Sans), ikony jsou vlastní a jen podobné, sekce „Energetický výdej“ se na výšku nevešla (je nad tabulkou, jakoby odscrollovaná), sloupec „Plnění plánu“ v souhrnu je náš doplněk (dokumentace uvádí jen plán a deficit/přebytek), podrobnost se složkami pod řádkem není doložená funkce modulu.

## Co jsme vědomě nepřevzali

- Logo (hvězdička), název produktu ani výrobce, ikony produktu (kreslíme vlastní jednoduché čárové ikony), přihlašovací obrazovku.
- Žádná data ani jména z cizích screenshotů. Pacient je smyšlený, data jsou ukázková z aplikace Dosyta.
- Desktopový vzhled s pásem karet (prospekt) jsme nepoužili, viz výše.

Kdyby se ukázalo, že FNUSA má nového klienta upraveného (jiné barvy nebo vlastní šablona), stačí změnit proměnné `--ns-*` na začátku `css/s08-nis.css`.
