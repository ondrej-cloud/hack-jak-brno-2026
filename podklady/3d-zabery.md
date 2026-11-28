# 3D záběry pro v3 (od Dana)

Ke každému záběru: soubory v `prezentace/v3/media/`, délka, volné místo pro text a obrazovku (px plochy 1920 × 1080) a úryvek HTML/JS pro v3. Každý tým píše jen do svého oddílu mezi značkami.

<!-- zabery-05-07 -->
## Záběry 5–7 · telefon v sesterně v noci (pro Honzu)

Stav 17:26. Dělá tým zabery-05-07 (Danova 3D), zdroje `vyroba/3d/svet/zabery-05-07/`, stav `vyroba/kontrola/stav/V3-zabery-05-07.md`.

- **Svět:** sesterna oddělení ve stejné noci jako snímky 1–4 (noc.py N-4). Na stole stojí telefon ve stojánku, displej je **prázdný a svítí** teple (`--svetlo-jadro`) a jeho světlo dopadá na stůl, stojánek a desky. Okolí je v modrém šeru, vzadu teplé podlinkové světlo linky v mlze. Ve všech třech záběrech je stejný telefon, mění se jen poloha kamery.
- **Obsah displeje dáváš v HTML** přes poslední snímek: kamera na konci stojí kolmo na displej, takže je v obraze přesný obdélník se zaoblenými rohy. Souřadnice jsou v px plochy 1920 × 1080 (±1 px), obsah je dobré mít neprůhledný (třeba pozadí `var(--karta)`), ať svítivý displej pod ním neprosvítá.
- **Filmové pruhy** nejsou v klipu: dej je v CSS, 54 px nahoře a dole v `var(--stranka)` (jako snímek 4, úryvek níž). Obraz mezi pruhy je y 54–1026.
- **Štítky:** u renderu `MODEL · ilustrace principu`, k obsahu aplikace `UKÁZKOVÁ DATA` (5, 6) a `ZÁZNAM OBRAZOVKY` (7) podle kostry.
- **Bez videa** (Safari v úsporném režimu, návrat zpět, tisk, omezený pohyb) zůstane statický `-konec.webp` a obsah displeje se ukáže hned.
- Úryvky používají jména tříd `z3d-*` a id podle názvu slajdu; id a jméno souboru si uprav podle svého slajdu. Vyzkoušené v decku v3 v Chrome (`vyroba/3d/svet/zabery-05-07/over-zabery.mjs`): klip se spustí na `vstup`, ve 3,0 s se rozsvítí obsah displeje, návrat zpět ukáže hned konečný stav, v konzoli bez chyb.
- **Pozor na `css/00-sazba.css`:** chybí v něm řádek `:root {` i proměnná `--sz-x`, takže prohlížeč zahodí první pravidlo (`.sz-nadpis`) a `left: var(--sz-x)` neplatí. Dokud to vedoucí neopraví, dej si do svého CSS jako s01: `#s-… { --sz-x: var(--okraj-x); --sz-nadpis-y: 84px; --sz-nad-y: 44px; --sz-pod-y: 186px; --sz-zdroj-dole: 34px; }` a pro nadpis `#s-… .sz-nadpis { position: absolute; left: var(--sz-x); top: var(--sz-nadpis-y); }`.

### s05 · Víme, co potřebujete
Kamera přijede zleva a zastaví kolmo na telefon. Telefon stojí vpravo, displej svítí, jeho teplé světlo dopadá na stůl a desky.

- **Soubory** (`prezentace/v3/media/`): `s05-3d-telefon.webm` (0,10 MB), `s05-3d-telefon.mp4` (0,49 MB), plakát `s05-3d-telefon-start.webp`, konec `s05-3d-telefon-konec.webp` a `s05-3d-telefon-konec.jpg`.
- **Délka:** 4,0 s (120 snímků, 30 fps). Kamera jede do f90 a od 3,0 s stojí, poslední snímek = `-konec`.
- **Displej telefonu v posledním snímku:** left 1215 · top 180 · 351 × 760 px, poloměr rohu 48 px. Je to přesný obdélník (kamera stojí kolmo na displej). Poměr 393 × 852: obsah navržený na 393 × 852 CSS px zmenši `transform: scale(0.893)`.
- **Telefon celý i se stojánkem:** left 1168 · top 171 · 444 × 887 px.
- **Volné místo pro text:** vlevo od telefonu: x 150–1128, y 54–1026 (celý levý sloupec je tmavé šero).

```html
<!-- slajdy/05-….html: 3D obraz jako první dítě sekce, pod textem -->
<div class="z3d bez-vstupu" aria-hidden="true">
  <img class="z3d-konec" src="media/s05-3d-telefon-konec.webp" alt="" decoding="async">
  <video class="z3d-klip" muted playsinline preload="auto" poster="media/s05-3d-telefon-start.webp">
    <source src="media/s05-3d-telefon.webm" type="video/webm"><source src="media/s05-3d-telefon.mp4" type="video/mp4">
  </video>
  <i class="z3d-pruh"></i><i class="z3d-pruh z3d-dole"></i>
</div>
<div class="z3d-displej bez-vstupu"><!-- obsah aplikace 393 × 852 --></div>
<p class="sz-zdroj z3d-model bez-vstupu">MODEL · ilustrace principu</p>
```
```css
/* css/s05-….css */
#s-vime-co-potrebujete .z3d img, #s-vime-co-potrebujete .z3d video { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
#s-vime-co-potrebujete .z3d-klip { opacity: 0; }
#s-vime-co-potrebujete.z3d-jede .z3d-klip { opacity: 1; }
#s-vime-co-potrebujete.z3d-jede .z3d-konec { opacity: 0; }
#s-vime-co-potrebujete .z3d-pruh { position: absolute; left: 0; top: 0; width: 1920px; height: 54px; background: var(--stranka); }
#s-vime-co-potrebujete .z3d-pruh.z3d-dole { top: auto; bottom: 0; }
#s-vime-co-potrebujete .z3d-displej { position: absolute; left: 1215px; top: 180px; width: 351px; height: 760px; border-radius: 48px;
  overflow: hidden; opacity: 0; transition: opacity 600ms ease; }
#s-vime-co-potrebujete .z3d-displej > * { width: 393px; height: 852px; transform: scale(0.893); transform-origin: 0 0; }
#s-vime-co-potrebujete.z3d-stoji .z3d-displej { opacity: 1; }
#s-vime-co-potrebujete.z3d-hned .z3d-displej { transition: none; }
#s-vime-co-potrebujete .z3d-model { position: absolute; left: auto; right: var(--okraj-x, 150px); bottom: 34px; text-align: right; z-index: 3; }   /* štítek renderu vpravo v dolním pruhu jako s01–s03 */
@media print { #s-vime-co-potrebujete .z3d-klip { display: none; } #s-vime-co-potrebujete .z3d-konec { opacity: 1 !important; } }
```
```js
/* js/s05-….js: klip na vstup, obsah displeje se rozsvítí, až kamera zastaví */
(function () {
  'use strict';
  const s = document.getElementById('s-vime-co-potrebujete');
  if (!s) return;
  const v = s.querySelector('.z3d-klip');
  const STOJI = 3000;                  // ms: kamera stojí od f90
  let beh = 0, hlidac = 0;
  const zastav = () => { beh++; clearTimeout(hlidac); try { v.pause(); } catch (e) {} };
  function konec() {                     // konečný stav hned: statický snímek, obsah displeje svítí
    zastav();
    s.classList.add('z3d-hned'); s.classList.remove('z3d-jede'); s.classList.add('z3d-stoji');
    s.getBoundingClientRect(); s.classList.remove('z3d-hned');
  }
  s.addEventListener('vstup', e => {
    if (!(e.detail && e.detail.dopredu) || matchMedia('(prefers-reduced-motion: reduce)').matches) return konec();
    zastav();
    const id = beh;
    s.classList.remove('z3d-stoji'); s.classList.add('z3d-jede');
    try { v.currentTime = 0; } catch (x) {}
    const p = v.play();
    (p && p.then ? p : Promise.resolve()).then(() => {
      if (id === beh) hlidac = setTimeout(() => { if (id === beh) s.classList.add('z3d-stoji'); }, STOJI);
    }).catch(() => { if (id === beh) konec(); });   // Safari v úsporném režimu: hned statický konec
  });
  s.addEventListener('odchod', zastav);
  s.addEventListener('tisk', konec);
  konec();                               // výchozí podoba (bez decku, tisk) = konečný stav
})();
```

### s06 · Víme, co vám chutná
Kamera opíše oblouk zprava (35 mm) a zastaví kolmo na telefon uprostřed obrazu. Vlevo i vpravo zůstává tmavé místo.

- **Soubory** (`prezentace/v3/media/`): `s06-3d-telefon.webm` (0,10 MB), `s06-3d-telefon.mp4` (0,49 MB), plakát `s06-3d-telefon-start.webp`, konec `s06-3d-telefon-konec.webp` a `s06-3d-telefon-konec.jpg`.
- **Délka:** 4,0 s (120 snímků, 30 fps). Kamera jede do f90 a od 3,0 s stojí, poslední snímek = `-konec`.
- **Displej telefonu v posledním snímku:** left 789 · top 230 · 341 × 740 px, poloměr rohu 47 px. Je to přesný obdélník (kamera stojí kolmo na displej). Poměr 393 × 852: obsah navržený na 393 × 852 CSS px zmenši `transform: scale(0.868)`.
- **Telefon celý i se stojánkem:** left 758 · top 222 · 404 × 874 px.
- **Volné místo pro text:** vlevo: x 150–718, y 54–1026; vpravo (graf kuchyně): x 1202–1770, y 54–1026; nad telefonem: y 54–210 (nadpis na y 84 se vejde).

```html
<!-- slajdy/06-….html: 3D obraz jako první dítě sekce, pod textem -->
<div class="z3d bez-vstupu" aria-hidden="true">
  <img class="z3d-konec" src="media/s06-3d-telefon-konec.webp" alt="" decoding="async">
  <video class="z3d-klip" muted playsinline preload="auto" poster="media/s06-3d-telefon-start.webp">
    <source src="media/s06-3d-telefon.webm" type="video/webm"><source src="media/s06-3d-telefon.mp4" type="video/mp4">
  </video>
  <i class="z3d-pruh"></i><i class="z3d-pruh z3d-dole"></i>
</div>
<div class="z3d-displej bez-vstupu"><!-- obsah aplikace 393 × 852 --></div>
<p class="sz-zdroj z3d-model bez-vstupu">MODEL · ilustrace principu</p>
```
```css
/* css/s06-….css */
#s-vime-co-vam-chutna .z3d img, #s-vime-co-vam-chutna .z3d video { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
#s-vime-co-vam-chutna .z3d-klip { opacity: 0; }
#s-vime-co-vam-chutna.z3d-jede .z3d-klip { opacity: 1; }
#s-vime-co-vam-chutna.z3d-jede .z3d-konec { opacity: 0; }
#s-vime-co-vam-chutna .z3d-pruh { position: absolute; left: 0; top: 0; width: 1920px; height: 54px; background: var(--stranka); }
#s-vime-co-vam-chutna .z3d-pruh.z3d-dole { top: auto; bottom: 0; }
#s-vime-co-vam-chutna .z3d-displej { position: absolute; left: 789px; top: 230px; width: 341px; height: 740px; border-radius: 47px;
  overflow: hidden; opacity: 0; transition: opacity 600ms ease; }
#s-vime-co-vam-chutna .z3d-displej > * { width: 393px; height: 852px; transform: scale(0.868); transform-origin: 0 0; }
#s-vime-co-vam-chutna.z3d-stoji .z3d-displej { opacity: 1; }
#s-vime-co-vam-chutna.z3d-hned .z3d-displej { transition: none; }
#s-vime-co-vam-chutna .z3d-model { position: absolute; left: auto; right: var(--okraj-x, 150px); bottom: 34px; text-align: right; z-index: 3; }   /* štítek renderu vpravo v dolním pruhu jako s01–s03 */
@media print { #s-vime-co-vam-chutna .z3d-klip { display: none; } #s-vime-co-vam-chutna .z3d-konec { opacity: 1 !important; } }
```
```js
/* js/s06-….js: klip na vstup, obsah displeje se rozsvítí, až kamera zastaví */
(function () {
  'use strict';
  const s = document.getElementById('s-vime-co-vam-chutna');
  if (!s) return;
  const v = s.querySelector('.z3d-klip');
  const STOJI = 3000;                  // ms: kamera stojí od f90
  let beh = 0, hlidac = 0;
  const zastav = () => { beh++; clearTimeout(hlidac); try { v.pause(); } catch (e) {} };
  function konec() {                     // konečný stav hned: statický snímek, obsah displeje svítí
    zastav();
    s.classList.add('z3d-hned'); s.classList.remove('z3d-jede'); s.classList.add('z3d-stoji');
    s.getBoundingClientRect(); s.classList.remove('z3d-hned');
  }
  s.addEventListener('vstup', e => {
    if (!(e.detail && e.detail.dopredu) || matchMedia('(prefers-reduced-motion: reduce)').matches) return konec();
    zastav();
    const id = beh;
    s.classList.remove('z3d-stoji'); s.classList.add('z3d-jede');
    try { v.currentTime = 0; } catch (x) {}
    const p = v.play();
    (p && p.then ? p : Promise.resolve()).then(() => {
      if (id === beh) hlidac = setTimeout(() => { if (id === beh) s.classList.add('z3d-stoji'); }, STOJI);
    }).catch(() => { if (id === beh) konec(); });   // Safari v úsporném režimu: hned statický konec
  });
  s.addEventListener('odchod', zastav);
  s.addEventListener('tisk', konec);
  konec();                               // výchozí podoba (bez decku, tisk) = konečný stav
})();
```

### s07 · Funguje to
Kamera odjede od telefonu a odkryje vlevo vedle něj rámeček 16:9 ve stejné rovině: vlevo video z měření, vpravo záznam aplikace.

- **Soubory** (`prezentace/v3/media/`): `s07-3d-telefon.webm` (0,15 MB), `s07-3d-telefon.mp4` (0,48 MB), plakát `s07-3d-telefon-start.webp`, konec `s07-3d-telefon-konec.webp` a `s07-3d-telefon-konec.jpg`.
- **Délka:** 4,0 s (120 snímků, 30 fps). Kamera jede do f90 a od 3,0 s stojí, poslední snímek = `-konec`.
- **Displej telefonu v posledním snímku:** left 1342 · top 200 · 263 × 570 px, poloměr rohu 36 px. Je to přesný obdélník (kamera stojí kolmo na displej). Poměr 393 × 852: obsah navržený na 393 × 852 CSS px zmenši `transform: scale(0.669)`.
- **Rámeček pro video z měření:** left 315 · top 250 · 836 × 470 px, poměr 16 : 9, rohy ostré (poloměr 0). Video dej `object-fit: cover`.
- **Telefon celý i se stojánkem:** left 1295 · top 193 · 346 × 660 px; rámeček se stojánkem left 292 · top 226 · 885 × 611 px.
- **Volné místo pro text:** nahoře: x 150–1770, y 54–180 (nadpis); dole pod obrazovkami: x 150–1770, y 800–1022; stojánky a stůl jsou tam v tmavém šeru, text přes ně jde (se stínem .sz-nad-mestem); mezi rámečkem a telefonem: x 1163–1330 (úzký pruh).

```html
<!-- slajdy/07-….html: 3D obraz jako první dítě sekce, pod textem -->
<div class="z3d bez-vstupu" aria-hidden="true">
  <img class="z3d-konec" src="media/s07-3d-telefon-konec.webp" alt="" decoding="async">
  <video class="z3d-klip" muted playsinline preload="auto" poster="media/s07-3d-telefon-start.webp">
    <source src="media/s07-3d-telefon.webm" type="video/webm"><source src="media/s07-3d-telefon.mp4" type="video/mp4">
  </video>
  <i class="z3d-pruh"></i><i class="z3d-pruh z3d-dole"></i>
</div>
<div class="z3d-displej bez-vstupu"><!-- obsah aplikace 393 × 852 --></div>
<video class="z3d-video bez-vstupu" muted playsinline preload="auto" src="media/s07-mereni.mp4"></video>  <!-- video z měření (Honza) -->
<p class="sz-zdroj z3d-model bez-vstupu">MODEL · ilustrace principu</p>
```
```css
/* css/s07-….css */
#s-funguje-to .z3d img, #s-funguje-to .z3d video { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
#s-funguje-to .z3d-klip { opacity: 0; }
#s-funguje-to.z3d-jede .z3d-klip { opacity: 1; }
#s-funguje-to.z3d-jede .z3d-konec { opacity: 0; }
#s-funguje-to .z3d-pruh { position: absolute; left: 0; top: 0; width: 1920px; height: 54px; background: var(--stranka); }
#s-funguje-to .z3d-pruh.z3d-dole { top: auto; bottom: 0; }
#s-funguje-to .z3d-displej { position: absolute; left: 1342px; top: 200px; width: 263px; height: 570px; border-radius: 36px;
  overflow: hidden; opacity: 0; transition: opacity 600ms ease; }
#s-funguje-to .z3d-displej > * { width: 393px; height: 852px; transform: scale(0.669); transform-origin: 0 0; }
#s-funguje-to .z3d-video { position: absolute; left: 315px; top: 250px; width: 836px; height: 470px; object-fit: cover;
  opacity: 0; transition: opacity 600ms ease; }
#s-funguje-to.z3d-stoji .z3d-video { opacity: 1; }
#s-funguje-to.z3d-stoji .z3d-displej { opacity: 1; }
#s-funguje-to.z3d-hned .z3d-displej, #s-funguje-to.z3d-hned .z3d-video { transition: none; }
#s-funguje-to .z3d-model { position: absolute; left: auto; right: var(--okraj-x, 150px); bottom: 34px; text-align: right; z-index: 3; }   /* štítek renderu vpravo v dolním pruhu jako s01–s03 */
@media print { #s-funguje-to .z3d-klip { display: none; } #s-funguje-to .z3d-konec { opacity: 1 !important; } }
```
```js
/* js/s07-….js: klip na vstup, obsah displeje se rozsvítí, až kamera zastaví */
(function () {
  'use strict';
  const s = document.getElementById('s-funguje-to');
  if (!s) return;
  const v = s.querySelector('.z3d-klip');
  const STOJI = 3000;                  // ms: kamera stojí od f90
  let beh = 0, hlidac = 0;
  const zastav = () => { beh++; clearTimeout(hlidac); try { v.pause(); } catch (e) {} };
  function konec() {                     // konečný stav hned: statický snímek, obsah displeje svítí
    zastav();
    s.classList.add('z3d-hned'); s.classList.remove('z3d-jede'); s.classList.add('z3d-stoji');
    s.getBoundingClientRect(); s.classList.remove('z3d-hned');
  }
  s.addEventListener('vstup', e => {
    if (!(e.detail && e.detail.dopredu) || matchMedia('(prefers-reduced-motion: reduce)').matches) return konec();
    zastav();
    const id = beh;
    s.classList.remove('z3d-stoji'); s.classList.add('z3d-jede');
    try { v.currentTime = 0; } catch (x) {}
    const p = v.play();
    (p && p.then ? p : Promise.resolve()).then(() => {
      if (id === beh) hlidac = setTimeout(() => { if (id === beh) s.classList.add('z3d-stoji'); }, STOJI);
    }).catch(() => { if (id === beh) konec(); });   // Safari v úsporném režimu: hned statický konec
  });
  s.addEventListener('odchod', zastav);
  s.addEventListener('tisk', konec);
  konec();                               // výchozí podoba (bez decku, tisk) = konečný stav
})();
```
Video z měření v rámečku a záznam obrazovky v telefonu spusť ve stejné chvíli, kdy se přidá `z3d-stoji` (třeba `s.querySelector('.z3d-video').play()` ve stejném `setTimeout`).

<!-- /zabery-05-07 -->

<!-- zabery-08-10 -->
## Záběry 8–10 · jídelna, mapa a nápis (pro Ondru)

Stav 17:38: všechny tři klipy jsou finální (64 vzorků, s08 s rozmazáním pohybu) a leží ve `v3/media`. Úryvek je ověřený ve zkušebním decku v3 (0 chyb). Dělá tým zabery-08-10 (Danova 3D), skripty `vyroba/3d/v3-zabery-08-10/`, stav `vyroba/kontrola/stav/V3-zabery-08-10.md`.

- **Svět:** stejná noc jako snímky 1–7 (`noc.py` N-4, `budova_noc.blend`). Teplé světlo = podnos, stanice Dojezeno a změřené body. Studená bílá je jen plán města na s09. Třetí barva žádná, maso je neutrální.
- **Filmové pruhy** v klipech nejsou. Dej je v CSS: 54 px nahoře a dole v `var(--stranka)`, jako u snímků 4–7 (úryvek níž). Obraz mezi pruhy je y 54–1026.
- **Štítek** `MODEL · ilustrace principu` patří ke každému renderu. Na s09 jsou polohy stanic mimo FNUSA vymyšlené, je to ilustrace principu.
- **Bez videa** (Safari v úsporném režimu, návrat zpět, skok adresou, tisk, omezený pohyb) zůstane statický `-konec.webp`.
- **Úryvky** používají stejná jména tříd `z3d-*` jako záběry 5–7. Id sekce si uprav podle svého slajdu, v příkladech je `#s-jak-to-delame`, `#s-skalovatelnost` a `#s-ted-to-vime`.
- Všechny souřadnice jsou v px plochy 1920 × 1080 (±2 px).

### s08 · Jak to děláme: výřez talíře letí oknem ven
Kamera začne zblízka nad podnosem. Stanice blýskne (fotka), kolem talíře se zavře teplý kruh a fotka talíře (výřez) se zvedne. Pak se smrskne v bod světla a ten odletí přes jídelnu oknem do noci. Kamera mezitím pomalu couvne a otočí se za ním. Lísteček s kódem zůstane svítit na podnosu na pultu.

- **Soubory** (`prezentace/v3/media/`): `s08-3d-vyrez.webm`, `s08-3d-vyrez.mp4`, plakát `s08-3d-vyrez-plakat.webp` (první snímek, podnos zblízka), konec `s08-3d-vyrez-konec.webp` a `s08-3d-vyrez-konec.jpg`.
- **Délka:** 5,0 s (150 snímků, 30 fps). Časy od spuštění:
  - 0,2 s záblesk stanice;
  - 0,4–1,1 s se kolem talíře zavře kruh;
  - 0,8–1,3 s se rozsvítí výřez;
  - 1,3–2,2 s se zvedne;
  - 2,1–2,7 s se smrskne v bod;
  - 2,7–3,7 s bod letí k oknu, ve 3,7 s projde sklem a pak mizí do noci;
  - kamera dojede ve 4,3 s, od 4,3 s klid.
- **Místa v posledním snímku:**
  - **okno** (sklo, hranice VEN): levý horní roh (143, 164), pravý horní (579, 190), pravý dolní (588, 581), levý dolní (164, 595). Obdélník kolem: left 143 · top 164 · 445 × 431. Čárkovanou hranici VEN veď po rámu okna.
  - **bod světla** venku za pravou tabulí skla: (483, 286);
  - **podnos:** talíř (1534, 830), lísteček s kódem (1399, 852);
  - **objektiv 3D kamery stanice:** (1536, 380).
- **Dráha bodu** (pro šipku nebo popisek, střed bodu): 2,2 s (1193, 575) · 2,7 s (1277, 602) · 3,2 s (612, 336) · 3,7 s okno (453, 360) · 4,1 s (484, 329).
- **Volné místo pro text** (konec):
  - nahoře nad oknem: x 150–1770, y 54–160 (nadpis na y 84 se vejde, podtitul na y 186 už zasahuje do horní hrany okna, přes tmavé sklo jde);
  - vpravo nahoře nad stanicí: x 1000–1770, y 54–330 (tmavá stěna, sem se hodí čtyři ikony);
  - vlevo dole na podlaze: x 150–780, y 820–1022.
- **Volné místo na plakátu** (první snímek, než se klip pustí): podnos je uprostřed (x 730–1350, y 525–940). Volno je vlevo nahoře (x 150–850, y 54–270) a vpravo (x 1400–1850, y 54–480), obojí tmavá stěna.

### s09 · Škálovatelnost: stanice se rozsvěcují jako světla města
Kamera vystoupá z noční FNUSA (340 m) nad město (4,3 km). Rozsvítí se stanice ve FNUSA a pak jedna po druhé teple stanice v dalších jídelnách (nemocnice, domovy, školy). Město je jen tlumeně ve studené bílé (`--plan`).

- **Soubory:** `s09-3d-mapa.webm`, `s09-3d-mapa.mp4`, plakát `s09-3d-mapa-plakat.webp` (areál zblízka, ještě nesvítí), konec `s09-3d-mapa-konec.webp` a `s09-3d-mapa-konec.jpg`.
- **Délka:** 6,0 s (180 snímků, 30 fps). Časy od spuštění:
  - 0,47 s se rozsvítí stanice FNUSA;
  - 1,3–5,1 s se rozsvěcují další stanice, celkem 17;
  - kamera stoupá celou dobu a od 5,5 s skoro stojí.
- **Místa v posledním snímku:**
  - **FNUSA** (areál a jeho stanice): (1249, 384), sem patří „~600 porcí denně jen ve FNUSA“;
  - **další stanice** (střed světla): (1028, 349) (1124, 624) (1417, 259) (1234, 185) (1563, 406) (1569, 538) (1630, 287) (982, 558) (1241, 826) (1578, 864) (1743, 483) (1702, 679) (1806, 330) (1838, 762) (1128, 988). Každá září v kruhu o poloměru asi 45 px.
- **Volné místo pro text** (celý klip i konec): vlevo x 150–880, y 54–1026. Jsou tam jen tlumené tečky ulic, žádná stanice, nadpis, čísla i tři ikony se vejdou. Stanice leží v x 940–1890.

### s10 · Snědl půlku? Teď to víme.
Prázdný talíř pod kamerou stanice je posetý body skenu. Kolem talíře se zavře teplý kruh, body se zvednou a zleva doprava složí nápis **Dojezeno** nad talířem. Na talíři zůstane jen kruh. Kamera se pomalu přibližuje.

- **Soubory:** `s10-3d-napis.webm`, `s10-3d-napis.mp4`, plakát `s10-3d-napis-plakat.webp` (talíř s body), konec `s10-3d-napis-konec.webp` a `s10-3d-napis-konec.jpg`.
- **Délka:** 5,0 s (150 snímků, 30 fps). Časy od spuštění:
  - 0,3–1,1 s se zavře kruh;
  - 1,2–3,7 s letí body do nápisu;
  - od 3,8 s klid.
- **Místa v posledním snímku:**
  - **nápis Dojezeno:** x 950–1750, y 300–480, střed (1344, 395);
  - **talíř s kruhem:** střed (1356, 830), elipsa asi 450 × 120 px;
  - **lísteček:** (1310, 971).
- **Volné místo pro text:** vlevo x 150–880, y 54–1026 (tmavá stěna a pult, vlevo dole je slabě vidět odložený poklop x 375–675, y 720–910, text přes něj jde). Prázdnou kartu sestry dej v HTML do tohoto sloupce (vpravo dole je miska, x 1440–1700, y 860–1010).

### Úryvek pro v3 (všechny tři záběry)
HTML: obraz je první dítě sekce, pod textem. Takhle pro s08, u s09 a s10 jen vyměň jméno souboru (`s09-3d-mapa`, `s10-3d-napis`).
```html
<div class="z3d bez-vstupu" aria-hidden="true">
  <img class="z3d-konec" src="media/s08-3d-vyrez-konec.webp" alt="" decoding="async">
  <video class="z3d-klip" muted playsinline preload="auto" poster="media/s08-3d-vyrez-plakat.webp">
    <source src="media/s08-3d-vyrez.webm" type="video/webm"><source src="media/s08-3d-vyrez.mp4" type="video/mp4">
  </video>
  <i class="z3d-pruh"></i><i class="z3d-pruh z3d-dole"></i>
</div>
<p class="sz-zdroj z3d-model">MODEL · ilustrace principu</p>
```
CSS (`css/s08-….css`). Pro s09 a s10 je stejný, jen s id jejich sekce.
```css
#s-jak-to-delame { padding: 0; background: var(--stranka); }
#s-jak-to-delame .z3d { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; z-index: 0; }
#s-jak-to-delame .z3d img, #s-jak-to-delame .z3d video { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; object-fit: cover; }
#s-jak-to-delame .z3d-klip { opacity: 0; }
#s-jak-to-delame.z3d-jede .z3d-klip { opacity: 1; }
#s-jak-to-delame .z3d-pruh { position: absolute; left: 0; top: 0; width: 1920px; height: 54px; background: var(--stranka); }
#s-jak-to-delame .z3d-pruh.z3d-dole { top: auto; bottom: 0; }
#s-jak-to-delame .sz-zdroj { left: var(--sz-x, var(--okraj-x)); right: var(--sz-x, var(--okraj-x)); bottom: var(--sz-zdroj-dole, 34px); z-index: 3; }
#s-jak-to-delame .z3d-model { left: auto; text-align: right; }   /* štítek vpravo v dolním pruhu */
/* texty a ikony nad obrazem: position absolute + z-index 2 a vyšší, přes světla .sz-nad-mestem (stín místo podložky) */
@media print { #s-jak-to-delame .z3d-klip { display: none; } }
```
JS (`js/s08-….js`). Klip se pustí na událost `vstup`, `ZPOZDENI` = kolik ms po vstupu počkat na prvním snímku (plakátu). Pro s08 se hodí asi 9000, ať výřez letí na „Ven jde jen anonymní výřez talíře“. Pro s09 a s10 dej 0.
```js
(function () {
  'use strict';
  const s = document.getElementById('s-jak-to-delame');   // s09: 's-skalovatelnost', s10: 's-ted-to-vime' (id tvého slajdu)
  if (!s) return;
  const v = s.querySelector('.z3d-klip');
  const ZPOZDENI = 0;                    // ms po vstupu, než se klip pustí (s08 asi 9000)
  let beh = 0, cekej = 0;
  const zastav = () => { beh++; clearTimeout(cekej); try { v.pause(); } catch (e) { /* nic */ } };
  const konec = () => { zastav(); s.classList.remove('z3d-jede'); };   // statický poslední snímek
  function pust(id) {
    if (id !== beh) return;
    let p;
    try { v.currentTime = 0; p = v.play(); } catch (e) { return konec(); }
    if (p && p.catch) p.catch(() => { if (id === beh) konec(); });       // Safari v úsporném režimu: statický konec
  }
  s.addEventListener('vstup', e => {
    if (!v || v.dataset.chyba || !(e.detail && e.detail.dopredu) || matchMedia('(prefers-reduced-motion: reduce)').matches) return konec();
    zastav();
    const id = beh;
    try { v.currentTime = 0; } catch (x) { /* metadata ještě nejsou */ }
    s.classList.add('z3d-jede');         // video přes statický konec, do spuštění stojí na prvním snímku
    cekej = setTimeout(() => pust(id), ZPOZDENI);
  });
  s.addEventListener('odchod', zastav);
  s.addEventListener('tisk', konec);
  if (v) v.addEventListener('error', () => { v.dataset.chyba = '1'; konec(); }, true);   // chyba zdroje (i <source>)
  konec();                               // výchozí podoba (bez decku, tisk) = konečný stav
})();
```
Když chceš výřez na s08 pustit stiskem místo času (`data-kroky="2"`), nahraď posluchač `vstup` těmito dvěma řádky:
```js
  s.addEventListener('vstup', e => { if (!v || v.dataset.chyba || !(e.detail && e.detail.dopredu)) return; zastav(); try { v.currentTime = 0; } catch (x) {} s.classList.add('z3d-jede'); });
  s.addEventListener('krok', e => { const d = e.detail || {}; if (d.k >= 1) { if (d.hned) konec(); else { zastav(); s.classList.add('z3d-jede'); pust(beh); } } else if (!d.hned) { zastav(); try { v.currentTime = 0; } catch (x) {} s.classList.add('z3d-jede'); } });
```
<!-- /zabery-08-10 -->
