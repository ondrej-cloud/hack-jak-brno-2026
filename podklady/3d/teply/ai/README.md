# AI záběry (Higgsfield), styl Teplé odpoledne

## H1: úvod slajdu 1, sestra přináší oběd
Výsledek je v `prezentace/v3/media/s01-ai-prinasi.mp4`: 1914 × 1080, 24 fps, 6 s. Štítek „AI vizualizace“ dělá slajd.

**Zvětšení:** Kling dal 1276 × 720. Na 1080p ho zvětšil Bytedance Video Upscale (standard, preset aigc) za 1 kredit.

1. **Klíčový snímek** `h1-klicovy-snimek.jpg`
   - Model Seedream 5.5, úprava obrázku 2K, 1,5 kreditu.
   - Vstupy: `../test-1a-jip-prazdny.jpg` jako základ a `../test-1-jip-podnos.jpg` jako předloha podnosu.
2. **Video**
   - Model Kling 3.0 Omni (Frames), std, 6 s, bez zvuku, 6 kreditů.
   - První snímek je klíčový snímek, poslední je `../test-1-jip-podnos.jpg`.
   - Prompt: „Point of view of a patient lying in a hospital bed in a sunlit room in the late afternoon. The nurse gently lowers the meal tray and sets it down on the overbed table, looks at the patient for a moment with a small, kind smile, then lets go of the tray, turns and walks out of the frame to the right. The camera stays still at the patient's eye level. Natural, unhurried movement, realistic hands and fabric, soft warm window light, no cuts, no text.“

**Poznámky k modelům:**
- Hailuo 2.3 poslední snímek nepodporuje.
- Do Higgsfieldu jdou jen naše Blender rendery, nikdy fotky FNUSA.

## H2: stanice na slajdu 4, kuchař seškrábne zbytky do koše na váze (hotovo, do slajdu zatím nezapojeno)
Výsledek je v `prezentace/v3/media/s04-ai-stanice.mp4`: 1914 × 1080, 24 fps, 6 s.

**Stav:** do slajdu 4 (Ondrův) se dá místo Danova klipu stanice, až to Ondra odsouhlasí. Patří k tomu i štítek „AI vizualizace“.

**Průběh klipu:**
1. Kuchař zasune podnos pod kameru.
2. Zvedne talíř a zbytky seškrábne do koše.
3. Displej váhy naskočí.
4. Podnos odloží na stůl vpravo.

**Vada:** číslo na displeji ke konci trochu skáče (80 → 88 → 83). Je to AI, na plátně to skoro nepoznáš.

**Postup:**
1. **Klíčový snímek** `h2-klicovy-snimek.jpg`
   - Model Seedream 5.5, úprava obrázku 2K, 1,5 kreditu, druhý účet.
   - Vstupy: `../test-2-jidelna-stanice.jpg` jako základ (záběr drží přesně) a `../test-3-podnos-shora.jpg` jako předloha podnosu.
2. **Video**
   - Model Kling 3.0 Omni (Frames), std, 6 s, jen první snímek, 6 kreditů.
   - Prompt: „Hospital kitchen return station in the late afternoon, static camera. The kitchen worker slides the meal tray under the camera arm and pauses for a moment while it is scanned, then lifts the plate and scrapes the leftovers into the grey bin on the scale below with a quick, practiced motion; the scale display shows a new number. He puts the empty plate back on the tray and slides the tray onto the stainless work table to the right. Natural, unhurried movement, realistic hands and fabric, warm window light, no cuts, no text.“
   - Bez posledního snímku, protože `test-2b` ukazuje tři hotové podnosy a AI by je musela vyčarovat.
3. **Zvětšení** na 1080p: Bytedance Video Upscale (standard, preset aigc), 1 kredit.

`h2-klicovy-snimek-gpt.jpg` je starší pokus přes GPT Image 2.6. Model při něm posunul záběr, proto se nepoužil.

## Kredity
- **První účet:** 0,29 z 10.
  - H1 snímek 1,5, video 6, zvětšení 1,21.
  - H2 pokus přes GPT 1.
- **Druhý účet:** asi 1,5 z 10.
  - H2 snímek 1,5, video 6, zvětšení zhruba 1.

Kredity po noci: 0,29 z 10 (H1 snímek 1,5 + video 6 + zvětšení 1,21 + H2 snímek 1).

## Konec: slajd 10, časosběr snědeného oběda (Ondra)
Výsledek: `prezentace/v3/media/konec-ai.mp4` (1920 × 1080, 24 fps, 7,4 s, štítek „AI vizualizace“ dělá slajd).
1. **Klíčový snímek** `konec-klicovy-snimek.jpg`
   - Model Seedream 5.5, úprava obrázku 2K, 1,5 kreditu.
   - Vstup: `../test-1-jip-podnos.jpg`.
   - Úprava: talíř snědený do čista se šmouhami šťávy a vidličkou, prázdná miska a zlaté podvečerní slunce přes žaluzie.
2. **Video**
   - Model Hailuo (variant `minimax`, 02), 6 s, 768p, 6 kreditů. Kling 3.0 na bezplatném plánu nejde.
   - První snímek je `../test-1-jip-podnos.jpg`, poslední je klíčový snímek.
   - Prompt: statická kamera z pohledu pacienta, časosběr odpoledne, jídlo postupně mizí, slunce zezlátne, bez lidí a rukou.
3. **Úprava**
   - ffmpeg: zvětšení na 1080p (lanczos), poslední snímek držený 1,5 s, Honzovo zrno `noise=alls=4:allf=t`, crf 20.
