# Co je předem existující a co vzniklo na Hack jak Brno 2026

Sepsáno 28. 11. 2026 během hackathonu. Slouží k licenční smlouvě s pořadatelem (Insane Business Ideas s.r.o.), článek 1, odst. 3: licence se vztahuje **jen na výstupy vytvořené při Hack jak Brno v rámci výzvy „Kolik toho pacient snědl“**, ne na **předem existující podklady či nástroje**. Licence je nevýhradní (článek 3, odst. 1), všechna práva autorům zůstávají.

## 1. Předem existující, licence se na ně nevztahuje

### Dojezeno
- **Co to je:** projekt měření zbytků jídla ve školních jídelnách. Kamera nad talíři před vysypáním, kbelík na váze, odhad zbytků po složkách pomocí AI, přehled pro jídelnu.
- **Kdo:** Ondřej Novotný a Tobias Chlápek.
- **Kdy a kde vzniklo:** Hack Prague 2026, 30. 10.–1. 11. 2026, 1. místo.
- **Doklady:**
  - repozitář `ondrej-cloud/dojedeno-hack-prague-2026`, první commit 31. 10. 2026, 82 commitů,
  - prezentace a ukázka na dojezeno.netlify.app,
  - výsledek a certifikáty od pořadatele Hack Prague,
  - podklady k mini-grantu Kokoza a pilot ve školní jídelně (měření od prosince 2026).
- **Patří sem:** název a značka Dojezeno, koncept měření zbytků kamerou a váhou, kód, prezentace, 3D model sestavy, rozpočet a podklady ke grantu.
- **Tady na hackathonu z Dojezena není žádný kód.** Repozitář Dojezena zůstává samostatný a do tohoto repa se nekopíruje.

### Prezentační kostra ze Světla na míru
- **Co to je:** soubory `prezentace/v3/spolecne/` (ovládání, základní styl, šablona), `prezentace/v3/build.py`, `prezentace/v3/css/00-tema.css`, `00-sazba.css`, `00-pismo.css`, `prezentace/v3/js/00-pismo.js`.
- **Kdo:** tým cdn, tedy Ondřej Novotný, Daniel Piech a Honza Chrastecký.
- **Kdy a kde vzniklo:** Hackathon Olomouckého kraje, 20.–22. 11. 2026.
- **Doklady:** repozitář `ondrej-cloud/hackathon-upol-2026`, první commit 21. 11. 2026, 284 commitů.
- Do tohoto repa jsou zkopírované 28. 11. 2026 jako nástroj. Barvy jsou upravené.

### Cizí díla s vlastní licencí
- písmo Inter (licence SIL OFL, `prezentace/v3/pisma/Inter-LICENCE.txt`),
- Claude API od Anthropic (služba, ne součást výstupu),
- studie a čísla citovaná v `KOSTRA-PREZENTACE.md` (patří autorům studií, uvádíme zdroje).

## 2. Vzniklo na Hack jak Brno 2026 (27.–29. 11. 2026), nevýhradní licence pořadateli
Řešení **Dosyta** pro výzvu FNUSA „Kolik toho pacient snědl“. Název Dosyta vznikl tady, aby se nemíchal s Dojezenem.
- scénář a texty prezentace (`KOSTRA-PREZENTACE.md`), zadání (`VIZUALY.md`, `APLIKACE.md`), test přesnosti (`podklady/test-api/`),
- prezentace `prezentace/index.html`, `prezentace/v2/` a slajdy ve `prezentace/v3/slajdy/` (bez převzaté kostry z bodu 1),
- návrh stanice pro nemocniční jídelnu (spojení lístečku s pacientem, váha a 3D kamera v jídelně, napojení na FHIR a InterSystems IRIS), aplikace Dosyta a 3D scény FNUSA vytvořené tady.

Historie tohoto repa začíná 27. 11. 2026 ve 23:11 (první commit), dřív v něm nic není.

## 3. E-mail pořadateli (poslat před podpisem smluv)
> Dobrý den,
>
> před podpisem licenční smlouvy k výzvě „Kolik toho pacient snědl“ (FNUSA) bychom rádi pro pořádek uvedli, co do hackathonu přinášíme jako předem existující. Podle článku 1, odst. 3 smlouvy se licence na tyto věci nevztahuje:
>
> 1. Projekt Dojezeno (měření zbytků jídla ve školních jídelnách kamerou a váhou), včetně názvu, konceptu, kódu a podkladů. Vznikl na Hack Prague 2026 (30. 10.–1. 11. 2026, 1. místo). Repozitář má první commit 31. 10. 2026.
> 2. Prezentační kostru z našeho projektu Světlo na míru (Hackathon Olomouckého kraje, 20.–22. 11. 2026).
>
> Řešení, které tady stavíme, se jmenuje Dosyta. Licenci na něj podle smlouvy rádi poskytneme.
>
> Děkujeme a hezký den,
> tým Dosyta

## 4. Co to nezaručí
Tenhle dokument je **doklad a oznámení**, ne smlouva. Rozhoduje podepsaná licenční smlouva. Nejsilnější ochrana Dojezena je, že:
- jeho kód sem nepatří,
- existuje datovaná historie,
- pořadatel dostane výše uvedený e-mail.

Pro jistotu do budoucna: ochranná známka na název Dojezeno a konzultace s někým, kdo se vyzná v duševním vlastnictví (například ICOK).
