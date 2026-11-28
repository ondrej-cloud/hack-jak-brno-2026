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

## H2: stanice na slajdu 4, kuchař zasouvá podnos pod kameru (připraveno na ráno)
Klíčový snímek je `h2-klicovy-snimek.jpg`.
- Model GPT Image 2.6 medium 1K, 1 kredit. Na Seedream už nezbyly kredity.
- Vstupy: `../test-2-jidelna-stanice.jpg` jako základ a `../test-3-podnos-shora.jpg` jako předloha podnosu.

**Pozor:** model posunul záběr, stanice je menší a vzdálenější než na `test-2`. S posledním snímkem `test-2b` by AI dopočítala i pohyb kamery.

**Ráno (druhý účet) jsou dvě možnosti:**
- Kling 3.0 Omni (Frames) jen s prvním snímkem. Kuchař zvedne talíř, seškrábne zbytky do koše na váze, displej naskočí a podnos odloží na stůl.
- Nový klíčový snímek přes Seedream z `test-2` (ten drží záběr přesně) a pak Kling s posledním snímkem `test-2b`.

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
