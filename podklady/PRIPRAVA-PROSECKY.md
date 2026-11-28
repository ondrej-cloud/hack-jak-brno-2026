# Příprava na rozhovor s MUDr. Proseckým (sobota 28. 11. odpoledne)

Proseckému patří **výzva 01** a **zítra mezi 11:00 a 12:30 sám vybere vítěze výzvy**. Jen vítěz jde do finále. Cílem rozhovoru je, aby nápad považoval za svůj a aby nás neměl čím překvapit.

## Cíl rozhovoru (do 10 minut, má málo času)
1. **Potvrdit koncept** (stanice v jídelně + telefon jako záloha) a slyšet jeho námitky dnes, ne zítra.
2. **Vyjasnit čísla a data**, která jdou na slajdy.
3. **Zeptat se, podle čeho zítra vybírá.**
4. **Domluvit souhlasy písemně na Slacku** (Claude a výřez talíře, zmínka o pilotu).

## Otevření (60 s, mluví jeden)
> „Dosyta: v jídelně, kde se dnes zbytky stejně vysypávají, stanice přečte čárový kód na štítku přikrytého podnosu, kamera nasnímá zbytky a ty padnou do kbelíku na váze. Váha řekne kolik, fotka čeho. Sestra nepíše nic. Výsledek po složkách, energie a bílkoviny jde rovnou terapeutovi a lékaři. Kde stanice není, stačí telefon a dvě fotky. Dnes jsme to změřili na obědě: podnos rozdělený po složkách a zvážený. Na jednom podnosu: [čísla jen pokud budou hotová]. Chceme se zeptat na pár věcí, ať to sedí s tím, jak to u vás opravdu chodí.“

## Musíme se zeptat (podle priority)
1. **Podle čeho zítra vybírá vítěze výzvy?** Funkční demo, přesnost, nasaditelnost, nebo kombinace? Chce vidět něco konkrétního?
2. **Stanice vs. telefon:** v zadání chtěl „aplikaci do mobilu, dvě fotky“, my stavíme stanici s váhou (lístečky navrhl on).
   - Vadí mu to, nebo je to plus?
   - **Víme:** jídelna je jedna centrální pro celou FNUSA, vozíky se vracejí tam a tam se škrábou zbytky. Proto stačí **jedna stanice pro celou nemocnici** (asi 600 porcí denně).
   - Ověřit: kolik podnosů se po obědě vrací za hodinu a kolik lidí škrábe? Stanice přidá k dnešnímu škrábání jen sken a fotku, tempo dál určuje škrábání. Při velkém provozu se dají dát dvě stanice vedle sebe.
   - Ověřit: je u místa, kde se škrábe, prostor a zásuvka pro váhu pod koš a rameno s kamerou?
3. **Cloud:** na svém slajdu má „open-source model, lokálně, bez cloudu“, ústně nám dovolil Clauda s výřezem talíře.
   - Potvrdí to **písemně na Slacku**?
   - Stačí mu věta „ven jde jen výřez talíře bez štítku a metadat, s pacientem spojí nemocnice“?
4. **Gramy porcí:** jídelníček dává energii a bílkoviny **na porci, ne gramy**.
   - Příklad: u špeclí je v podkladech „120 g“, jeho vážená porce měla 250 g a naše 272 g.
   - Na kolik gramů hotového jídla platí hodnoty receptury? Mění se gramáže podle diety?
5. **Číslo „30 %“:** na jeho slajdu je to podíl jídla, který se vrací (Padova, Libanon). Ověřit, jestli tím myslel i něco o přesnosti fotky, ať ho nepoužijeme špatně.

## Co jsme o FNUSA zjistili z veřejných zdrojů (rešerše 28. 11. v noci, ověřeno proti zdrojům)
- **Kuchyně:**
  - Podnosy se kompletují centrálně v budově V (Pekařská 53) na 8m tabletovém pásu.
  - Ve specifikaci pásu je „otočný stolek na kartičky“, takže kartičky se na podnosy dávají na jednom místě.
  - Zdroj: smlouva Tsm/2022/702/Lt, zakázka „Tabletovací výdejní pás“.
- **Podnosy Temp-Royal:**
  - Spodek Euronorm 530 × 370 mm a samostatný izolační kryt.
  - Podle katalogu výrobce patří jídelní kartička na křídlo spodku, které zůstává odkryté, nebo do omyvatelného držáku na spodku. Nepatří na kryt.
  - Jak to dělá FNUSA, veřejně není.
- **Mytí:** centrálně v budově V, pásová myčka „pro mytí stávajícího pacientského tablet systému“ (smlouva Tsm/2020/576/Lt).
- **Stravovací systém je Anete KREDIT.**
  - S dnešním NIS (AKORD) má jen modul „počty diet“.
  - Kuchyně tedy dnes nejspíš nezná pacienta, jen oddělení a dietu, a pacient se k podnosu přiřazuje až na oddělení.
- **Nový NIS od STAPRO (smlouva Tsm/2026/060, podepsáno 19. 12. 2025 a 9. 1. 2026):**
  - **P.1145:** napojení na KREDIT „s objednáváním diet až na úroveň pacienta“ (etapa D-II, pilot).
  - **P.1146:** v záznamu ošetřovatelské péče se zadává, kolik pacient snědl: ¼, ½, ¾ nebo celá porce. NIS z toho přes KREDIT spočítá energii a složky. **Přesně tohle pole Dosyta vyplní změřeným číslem místo odhadu sestry.**
  - **P.162–165:** tisk a čtení čárových a QR kódů (náramky, tiskárny štítků pro „další označované komodity“).
- **Jinde:**
  - FN Brno tiskne jeden štítek na podnos (60 × 39 mm, Zebra) a od roku 2022 chce na každém kód GS1 2D s identifikátorem pacienta.
  - Papírové kartičky na podnosech se podle literatury ztrácejí nebo zaměňují. V jednom americkém auditu se asi 5 % podnosů vrátilo bez kartičky.
  - Robustní vzor je Rieber CHECK TRACE: trvalý laserový QR kód na nádobě, sken při nakládce i při vrácení.

- **NIS dnes:**
  - FNUSA má vlastní NIS („systém vlastní tvorby“, Odbor vývoje a správy NIS).
  - Podle specifikace se většina dokumentace zatím tiskne na papír.
- **Nový NIS:**
  - Produkt FONS Enterprise od STAPRO, smlouvy z 9. 1. 2026 za asi 94,8 mil. Kč bez DPH.
  - Zavádí se postupně: prováděcí projekt, pilot, interní obory s urgentním příjmem, pak zbytek. Celé zhruba do začátku roku 2028.
  - Na finále tedy většina oddělení jede ve starém NIS.
  - **V pitchi produkt nejmenovat a nenapodobovat jeho vzhled.**
- **InterSystems ve FNUSA:**
  - Integrační platforma eHealth (sběrnice, index pacientů, FHIR server) běží na **InterSystems HealthShare a IRIS for Health**.
  - Dodává ji CleverTech, smlouva Tsm/2025/650/Lt ze srpna 2025, termín 31. 5. 2026.
  - Nový NIS se napojuje přes ni. Pro nás je to přesná cesta: Dosyta → integrační platforma (InterSystems) → NIS.
- **Pozor na verzi FHIR:**
  - Sběrnice podle smlouvy nativně podporuje FHIR STU3 a R4. NutritionIntake existuje až v R5.
  - IRIS for Health umí R5 od verze 2023.3.
  - Odpověď na otázku: „Záznam posíláme jako R5 NutritionIntake. Kdyby sběrnice chtěla R4, stejná data pošleme jako R4 Observation.“

**Co z toho plyne pro identifikaci podnosů:**
1. **Pilot hned:** štítek s čárovým kódem tiskne nový NIS (umí tiskárny štítků). Sestra ho nalepí jako dnešní lísteček a stanice v centrální jídelně ho přečte.
   - Když chybí, stanice pípne, pracovník ho naskenuje ručně, a pokud to nejde, záznam jde do „nepřiřazeno“.
2. **Robustně:** trvalý kód na každém spodku Temp-Royal, buď NFC štítek odolný myčce (asi 1–1,6 € za kus), nebo laserový QR.
   - Spáruje se s objednávkou na stolku na kartičky, až NIS pošle objednávky po pacientech.
   - Na papíře pak nezáleží.
3. **Výstup:** změřená porce jde do pole ¼–celá z P.1146, plus přesná procenta a gramy přes FHIR.

## Dobré se zeptat, když bude čas
- **Nový NIS:** kdy poběží objednávky po pacientech (etapa D-II)? Které pracoviště je v pilotu? Smlouva jmenuje chirurgické obory, ARK a KZM, takže náš pilot by mohl jít s nimi.
- **Kartička na podnosu:** tiskne ji KREDIT (oddělení a dieta), nebo je na ní pacient? Je na křídle spodku, nebo v držáku?
- **Čárový kód na štítku přikrytého podnosu** (bude tam). Doptat se:
  - **Co kód nese?** Ideálně neprůhledné ID objednávky nebo podnosu, ne rodné číslo ani jméno. Převod na pacienta pak zná jen nemocnice (GDPR).
  - **Kdo ho tiskne a v jakém formátu?** Stravovací systém, nový NIS? Čárový kód (Code 128), nebo QR či Data Matrix? Jak velký?
  - **Kde je štítek a z čeho je víko?** Lesklé víko odráží světlo, kód se pak hůř čte.
  - **Vrací se lísteček s podnosem do jídelny?** Tohle je nejdůležitější otázka, Ondra ověřil jen cestu k pacientovi.
    - Je lísteček nalepený na podnosu, nebo na víku?
    - Nesundává ho sestra při podávání?
    - Pokud se nevrací: lepit ho přímo na podnos, ne na víko. Nebo dvoudílný lísteček: jeden díl pro sestru, díl s kódem zůstane na podnosu.
  - **Od kdy?** Platí to pro pilot, nebo až s novým NIS?
- **Polévka:** vylévá se do stejného kbelíku, nebo do výlevky?
- **Kdo nastavuje cíl** energie a bílkovin (nutriční terapeut)? Jaký screening používají (NRS 2002)? Kóduje se podvýživa jako diagnóza (E43, E44)? Na tom stojí argument pro vedení.
- **Pilot:** podpořil by 1 oddělení II. interní na 4 týdny, každý den proti váze? Smíme to v pitchi říct jako návrh, ne jako jeho slib?
- **Napojení:** počítá nový NIS se stravovacím modulem (čárové kódy)? Kdo je kontakt na IT? FHIR R5 a InterSystems: FNUSA platformu InterSystems používá, je to cesta?
- **Sipping a sonda:** chce je mít v rozsahu hned, nebo jako další krok?

## Co mu ukázat (max. 3 věci, notebook připravený předem)
1. **Slajd 4 a 7** (stanice a měření proti váze), případně záložní slajd se stanicí.
2. **Aplikace (Ondra):** fotka → složky → energie a bílkoviny → upozornění.
3. **Měření P01** (dnešní oběd rozvážený po složkách) a co z něj plyne. **Říct poctivě, že je to zatím 1–2 podnosy.**

## Na co se nás může zeptat (mít odpověď do 30 s)
| Otázka | Odpověď |
|---|---|
| Jak přesné to je? | Celek měří váha. Fotka dělí složky, na našem podnosu ±20–30 g na složku. Kalorie z receptury jsou tak přesné jako receptura (proto se ptáme na gramy). |
| Proč ne jen telefon, jak bylo v zadání? | Telefon funguje taky, ale u rozmazaných zbytků se samotná fotka spletla až o 40 %. Váha to vyřeší a sestra nedělá nic navíc. |
| Kolik to stojí a kdo to obsluhuje? | Kamera, váha a malý počítač na jídelnu. Obsluha jako dnes: vysypat zbytky. Čísla ceny neslibovat, pokud je nemáme. |
| GDPR? | Čárový kód na víku nese jen ID objednávky, s pacientem ho spojí server nemocnice. Ven jde jen výřez talíře bez štítku a metadat. |
| Jak se kód přečte? | Podnos se vrací bez víka a lísteček na něm leží od výdeje. Pracovník s podnosem projede stanicí a čtečka kód přečte jako pokladna zboží. Nic se neťuká ani neodlepuje. |
| Co s lístečkem potom? | Je samorozpustný (etikety pro jídelny), v myčce zmizí sám. Kuchyně jen vymění roli v tiskárně. Záloha: pracovník ho strhne do koše na papír mimo váhu. Do budoucna trvalý kód přímo na podnosu. |
| Co když kód nejde přečíst nebo lísteček chybí? | Stanice pípne a pracovník ho naskenuje ruční čtečkou. Bez lístečku jde záznam i s fotkou do „nepřiřazeno“ a oddělení ho přiřadí. |
| Je to zdravotnický prostředek? | Podpora rozhodování, rozhoduje terapeut. Posouzení podle MDR dělá nemocnice před provozem. Netvrdit třídu. |
| Co hygiena v jídelně? | Váha omyvatelná (nerez), kamera nad pultem, nic se nedotýká jídla. |

## Nesmíme zapomenout
- **Licenční smlouvu podepsat do 17:00, každý člen týmu.** Bez ní nemáme data ani výhru výzvy FNUSA.
- **Neříkat, že s pilotem souhlasí**, dokud to výslovně neřekne.
- **Žádné fotky pacientů ani lístečků se jménem**, ani v ukázce.
- Po rozhovoru **zapsat jeho odpovědi do kostry** (otázky 1–35) a opravit čísla na slajdech.

## Po rozhovoru: co upravit
- Gramy porcí → energie a bílkoviny na slajdech a v aplikaci.
- Jeho kritéria výběru → co zvýraznit v pitchi a v demu.
- Souhlas s cloudem písemně → věta na slajdu 8 a odpověď na otázku 3.
