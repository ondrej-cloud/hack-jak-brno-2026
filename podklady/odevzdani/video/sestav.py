#!/usr/bin/env python3
"""Dosyta · video, krok 5: střih a hotové video.

úvodní karta (4 s) ─prolnutí 0,6 s→ natočený průchod ─prolnutí 0,8 s→ závěrečná karta (5,2 s)
titulky 1–4 podle značek z natáčení (casy.json), hudba z hudba.py s dozvukem (afir), hlasitost −18 LUFS (dvouprůchodový loudnorm),
náběh 1,5 s a doznění 2 s. Výstup H.264 yuv420p 1920 × 1080 30 fps, +faststart, AAC stereo.

Použití: python3 sestav.py <záznam> <karty> <hudba> <výstup.mp4>
"""
import json
import os
import subprocess
import sys

UVOD, ZAVER = 4.0, 5.2
X1, X2 = 0.6, 0.8
FPS = 30


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=True)


def delka(cesta):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', cesta], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def casova_osa(casy):
    """časy titulků ve výsledném videu"""
    r0 = UVOD - X1                                  # kde v hotovém videu začíná natočený průchod
    L = casy['delka']
    konec_zaznamu = r0 + L - X2
    T = konec_zaznamu + ZAVER
    t = lambda k, d=0.0: r0 + casy[k] + d
    titulky = [
        (1, t('3d', 0.7), t('spojeni', -0.1)),
        (2, t('ulozit', 0.25), t('pacient', -0.25)),
        (3, t('pacient', 0.45), t('nis', -0.25)),
        (4, t('nis', 1.5), min(t('fhir', 0.2), konec_zaznamu - 0.15)),   # u dialogu s JSON už titulek nepřekáží
    ]
    return r0, L, T, titulky


def hudba(slozka, T, vystup):
    """mix s dozvukem → měření hlasitosti → lineární normalizace na −18 LUFS"""
    mix = os.path.join(slozka, 'mix.wav')
    ffmpeg('-i', os.path.join(slozka, 'pad.wav'), '-i', os.path.join(slozka, 'tony.wav'), '-i', os.path.join(slozka, 'ir.wav'),
           '-filter_complex',
           '[2:a]asplit=2[ir1][ir2];'
           '[0:a]asplit=2[pd][pw];[pw][ir1]afir=gtype=none:irnorm=1[pr];'
           '[1:a]asplit=2[td][tw];[tw][ir2]afir=gtype=none:irnorm=1[tr];'
           '[pd][pr][td][tr]amix=inputs=4:weights=0.85 0.5 0.22 0.7:normalize=0,'
           'highpass=f=70,lowpass=f=6500,aresample=48000,'
           f'apad,atrim=0:{T:.3f},afade=t=in:st=0:d=1.5,afade=t=out:st={T - 2.0:.3f}:d=2.0[a]',
           '-map', '[a]', '-c:a', 'pcm_s24le', mix)
    mereni = subprocess.run(['ffmpeg', '-hide_banner', '-i', mix, '-af', 'loudnorm=I=-18:TP=-2:LRA=11:print_format=json', '-f', 'null', '-'],
                            capture_output=True, text=True).stderr
    m = json.loads(mereni[mereni.rindex('{'):mereni.rindex('}') + 1])
    ffmpeg('-i', mix, '-af', f"loudnorm=I=-18:TP=-2:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
           f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample=48000",
           '-c:a', 'pcm_s24le', vystup)
    print(f"hudba: před {m['input_i']} LUFS → −18 LUFS")


def video(zaznam, karty, hudba_wav, vystup, crf):
    casy = json.load(open(os.path.join(zaznam, 'casy.json')))
    r0, L, T, titulky = casova_osa(casy)
    vstupy = ['-i', os.path.join(karty, 'uvod.mp4'), '-i', os.path.join(zaznam, 'surove.mp4'), '-i', os.path.join(karty, 'zaver.mp4')]
    for n, a, b in titulky:
        vstupy += ['-framerate', str(FPS), '-loop', '1', '-t', f'{b - a:.3f}', '-i', os.path.join(karty, f'titulek-{n}.png')]
    vstupy += ['-i', hudba_wav]
    norm = f'fps={FPS},format=yuv420p,setsar=1,settb=AVTB'
    f = [f'[0:v]{norm}[u]', f'[1:v]{norm}[r]', f'[2:v]{norm}[z]',
         f'[u][r]xfade=transition=fade:duration={X1}:offset={UVOD - X1:.3f}[ur]',
         f'[ur][z]xfade=transition=fade:duration={X2}:offset={r0 + L - X2:.3f}[v0]']
    posledni = 'v0'
    for i, (n, a, b) in enumerate(titulky):
        d = b - a
        f.append(f'[{3 + i}:v]format=rgba,fade=t=in:st=0:d=0.4:alpha=1,fade=t=out:st={d - 0.35:.3f}:d=0.35:alpha=1,'
                 f'scale=out_color_matrix=bt709:out_range=tv,format=yuva420p,setpts=PTS-STARTPTS+{a:.3f}/TB[t{n}]')
        # titulek přijede zespodu o 18 px s doběhem
        f.append(f"[{posledni}][t{n}]overlay=x=0:y='if(lt(t-{a:.3f},0.5),18*pow(1-max(0,t-{a:.3f})/0.5,3),0)':eval=frame:enable='between(t,{a:.3f},{b:.3f})'[v{n}]")
        posledni = f'v{n}'
    f.append(f'[{posledni}]format=yuv420p[v]')
    a_vstup = 3 + len(titulky)
    ffmpeg(*vstupy, '-filter_complex', ';'.join(f), '-map', '[v]', '-map', f'{a_vstup}:a',
           '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-g', '60',
           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
           '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-ar', '48000', '-t', f'{T:.3f}', '-movflags', '+faststart', vystup)
    return T, titulky


def main():
    zaznam, karty, slozka_hudby, vystup = sys.argv[1:5]
    casy = json.load(open(os.path.join(zaznam, 'casy.json')))
    _, _, T, titulky = casova_osa(casy)
    hudba_wav = os.path.join(slozka_hudby, 'hudba-48k.wav')
    hudba(slozka_hudby, T, hudba_wav)
    for crf in (19, 21, 23, 25):
        T, titulky = video(zaznam, karty, hudba_wav, vystup, crf)
        mb = os.path.getsize(vystup) / 1e6
        print(f'{vystup}: {T:.2f} s, {mb:.1f} MB (crf {crf})')
        if mb <= 38:
            break
    for n, a, b in titulky:
        print(f'  titulek {n}: {a:.2f}–{b:.2f} s')


if __name__ == '__main__':
    main()
