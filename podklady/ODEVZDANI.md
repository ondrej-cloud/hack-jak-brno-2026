# Odevzdání do 10:00: návrh textů do formuláře

Formulář je na odevzdani.hackjakbrno.cz/submit, uzávěrka **29. 11. v 10:00**. Odevzdává kapitán.
Pole pro prezentaci (PDF ani PPTX) formulář nemá. **Povinný je titulní obrázek.**
Texty jsou návrh. Čísla jsou jen ta, co máme ve slajdech se zdrojem v `KOSTRA-PREZENTACE.md`. Co je v [hranatých závorkách], musí potvrdit Ondra.

> **Repozitář nezveřejňovat, jak je.** Obsahuje fotky z FNUSA (`podklady/fotky-fnusa/`, `aplikace/ukazky/`) a zadání v pptx. Licence FNUSA zakazuje je šířit mimo tým. Pole „Repozitář“ je nepovinné: buď ho nechat prázdné, nebo dát odkaz na veřejnou kopii bez podkladů FNUSA.

## Projekt

**Píšu:** česky

**Název projektu:** Dosyta

**Krátký popis (do 140 znaků):** 131 znaků
> Stanice v centrální jídelně zváží a vyfotí každý vrácený podnos. Lékař vidí, kolik pacient opravdu snědl, a podvýživu zachytí včas.

**Delší popis (Markdown, do 3 000 znaků):**

```markdown
**Problém.** Kolik pacient snědl, dnes sestra odhaduje od oka po čtvrtinách porce. S váhou takový zápis sedí jen v 61 % případů (Favaretto et al., Nutrients 2026) a na energii a bílkoviny ho nikdo nepřepočítá. Kdo sní jen čtvrtinu porce, má dvakrát vyšší riziko úmrtí do 30 dnů (nutritionDay, Hiesmayr 2009). Včasná nutriční podpora přitom snížila úmrtnost z 10 na 7 % (EFFORT, Schuetz 2019).

**Řešení.** Dosyta změří, kolik pacient opravdu snědl, a sestry přitom nic nepíšou.
- Podnosy se ve FNUSA vracejí do jedné centrální jídelny. Tam stanice přečte kód z lístečku, kamera vyfotí talíř a zbytky se seškrábnou do koše na váze.
- AI z fotky rozdělí zbytek na složky (maso, příloha, zelenina), váha dá skutečné gramy. Energii a bílkoviny dopočítáme z receptur kuchyně.
- Lékař a nutriční terapeut vidí u karty pacienta, co jedl a co nechal. Když je pacient 5 dní pod 75 % cíle, dostane nutriční terapeut upozornění (protokol EFFORT).
- Aplikace navrhne jídla z jídelníčku FNUSA, která pacient opravdu sní.

**Soukromí.** Do AI jde jen fotka jídla a seznam složek z jídelníčku, bez jména a bez údajů pacienta. Stanice fotku ořízne na talíř, aby na ní nebyl lísteček (zatím návrh). S pacientem výsledek spojí až nemocnice podle kódu.

**Škálování.** Jedna stanice v centrální jídelně obslouží celou FNUSA, asi 600 porcí denně. Výstup je standardní FHIR (NutritionIntake), takže se dá napojit i v dalších nemocnicích bez programování na míru.

**Pilot.** Jedno oddělení II. interní kliniky, 4 týdny, každý den proti váze.
```

**Co jste měli už předtím?**
> Koncept měření zbytků kamerou a váhou z našeho projektu Dojezeno pro školní jídelny (Hack Prague 2026). Kód z Dojezena tu není, jeho repozitář je samostatný. Ovládání prezentace jsme převzali z našeho dřívějšího hackathonu. Na Hack jak Brno vzniklo: návrh stanice pro nemocniční jídelnu (spojení lístečku s pacientem, váha, kamera), aplikace Dosyta (snímání, přehled oddělení, detail pacienta, výstup FHIR), test přesnosti na fotkách z vážení ve FNUSA, 3D scény a prezentace.

## Tým a výzva

- **Město:** Brno
- **Výzva:** 01 Kolik toho pacient snědl (FNUSA)
- **Název týmu:** [Dosyta? jak je zapsaný při „Tým a výzva“]
- **Kontaktní e-mail a členové:** vyplní kapitán. Jména a e-maily sem do repa nepíšeme.

## Technologie a dopad

**Jak to funguje technicky a kde používáte AI?**
> Stanice v jídelně: čtečka kódu z lístečku, kamera nad podnosem a koš na podlahové váze. AI (multimodální model Claude od Anthropic) dostane jen fotku jídla (ve stanici výřez talíře, zatím návrh) a seznam složek z jídelníčku a odhadne, jaký díl každé složky zbyl. Váha dá skutečné gramy zbytků, ty se rozdělí na složky podle hmotnosti. Snědeno = naloženo − zbylo, energie a bílkoviny z receptur FNUSA. Upozornění, vzorce a návrhy jídel počítají pevná pravidla (75 % cíle za 5 dní podle protokolu EFFORT), ne jazykový model. Výstup jde do InterSystems IRIS jako FHIR R4 Observation (pro dnešní integrační sběrnici) a zároveň jako R5 NutritionIntake. Aplikace je JavaScript bez frameworku (3D stanice přes three.js) a server v Pythonu (standardní knihovna, pro Claude API volitelně SDK anthropic). Test přesnosti: samotná fotka měla na 12 nádobách průměrnou chybu 61 g na nádobu (26 %), proto gramy dává váha. Rozdělení na složky ověří pilot.

**Jaký dopad může projekt mít?**
> Podvyživení pacienti leží v nemocnici až o polovinu déle (přehled ve Favaretto et al., Nutrients 2026) a častěji umírají. Dosyta pozná nedostatečný příjem ze skutečně snědeného jídla, ne z odhadu, a nutriční terapeut se o pacientovi dozví včas. Sestry nemusí psát zápisy o jídle. Kuchyně vidí, co se vrací, a může upravit porce i jídelníček. Jedna stanice pokryje celou FNUSA (asi 600 porcí denně) a výstup ve FHIR jde napojit i v dalších nemocnicích.

**Komu projekt pomůže nejvíc?** Pacienti a jejich blízcí · Lékaři a sestry · Nemocnice a poskytovatelé péče

**Chcete projekt dál rozvíjet s partnery?** Ano [potvrdit]

**Používáte technologie InterSystems?** Ano

**Jak je používáte?**
> Běží to. Stanice po uložení zapíše každý podnos do FHIR serveru InterSystems IRIS for Health (Docker, IRIS for Health Community 2026.1): jako R4 Observation pro dnešní sběrnici a zároveň jako R5 NutritionIntake. Obrazovka NIS v aplikaci čte kartu pacienta živě z IRIS a vyplní pole „Snědeno ¼–celá“, které nový NIS FNUSA požaduje v ošetřovatelském záznamu (P.1146), změřenými procenty, kcal a bílkovinami. Ověřuje to test `integrace/test_fhir.py` (zápis, čtení zpět, oprava jako nová verze, celý tok přes server). FNUSA staví integrační platformu nemocnice na InterSystems, takže je to cesta, kudy by data tekla i v pilotu. Jako další krok navrhujeme vektorové vyhledávání v IRIS: paměť zvážených podnosů, ke kterým se nová fotka porovná. To zatím postavené není.

## Odkazy a obrázek

- **Titulní obrázek (povinný, JPG/PNG/WebP, do 8 MB, 16:9):** návrhy jsou v `podklady/odevzdani/`. Oba jsou z našich renderů, bez fotek z FNUSA:
  - **`titulni-nahled.jpg` (doporučený):** ve stylu náhledů ostatních týmů: název, věta, tři body a produkt (podnos, váha 108 g, výsledek po složkách, NIS),
  - `titulni-stanice.jpg`: stanice v jídelně s váhou, ukazuje, co jsme postavili,
  - `titulni-pokoj.jpg`: pokoj pacienta v odpoledním slunci, jídlo na stolku.
- **Repozitář:** viz upozornění nahoře.
- **Live demo:** https://dosyta-hack-jak-brno.netlify.app (prezentace), https://dosyta-hack-jak-brno.netlify.app/aplikace/ (aplikace v ukázkovém režimu). Pozor: obsahuje ukázkové fotky jídla z FNUSA v `aplikace/ukazky/`, [Ondra: potvrdit, že je smíme ukazovat porotě].
- **Video:** nepovinné.
