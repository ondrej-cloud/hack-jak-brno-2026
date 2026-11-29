#!/usr/bin/env python3
"""Dosyta · video, krok 2: snímky z natáčení (ramce/*.jpg s časovými značkami) → surové video s konstantními 30 fps.

JPEG z prohlížeče má plný rozsah a matici BT.601, video je BT.709 s omezeným rozsahem (jako běžné HD).
Snímek z prohlížeče přijde, jen když se obraz změní. Každý snímek proto trvá do příchodu dalšího (demuxer concat s délkami),
a filtr fps z toho udělá přesně 30 snímků za sekundu. Video začíná značkou „zacatek“ a končí 0,4 s po značce „konec“.

Použití: python3 surove.py <složka záznamu>      → <složka záznamu>/surove.mp4 a casy.json (časy značek od začátku videa)
"""
import json
import os
import subprocess
import sys

FPS = 30


def main():
    zaznam = sys.argv[1]
    ramce = json.load(open(os.path.join(zaznam, 'ramce.json')))
    znacky = json.load(open(os.path.join(zaznam, 'znacky.json')))
    z = {x['nazev']: x['t'] for x in znacky}
    start, konec = z['zacatek'], z['konec'] + 0.4
    # poslední snímek před začátkem drží obraz od času 0
    pred = [r for r in ramce if r['t'] <= start]
    po = [r for r in ramce if start < r['t'] < konec]
    pouzite = ([pred[-1]] if pred else []) + po
    radky = ['ffconcat version 1.0']
    for i, r in enumerate(pouzite):
        t0 = max(r['t'], start)
        t1 = pouzite[i + 1]['t'] if i + 1 < len(pouzite) else konec
        radky.append(f"file 'ramce/{r['soubor']}'")
        radky.append(f'duration {max(0.001, t1 - t0):.6f}')
    radky.append(f"file 'ramce/{pouzite[-1]['soubor']}'")   # concat potřebuje poslední soubor ještě jednou
    seznam = os.path.join(zaznam, 'ramce.ffconcat')
    open(seznam, 'w').write('\n'.join(radky) + '\n')
    vystup = os.path.join(zaznam, 'surove.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', seznam,
                    '-vf', f'fps={FPS}:round=near,scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
                    '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                    '-r', str(FPS), '-t', f'{konec - start:.3f}', vystup], check=True)
    casy = {k: round(v - start, 3) for k, v in z.items()}
    casy['delka'] = round(konec - start, 3)
    json.dump(casy, open(os.path.join(zaznam, 'casy.json'), 'w'), indent=1, ensure_ascii=False)
    print(f'{vystup}: {konec - start:.2f} s, {len(pouzite)} snímků z prohlížeče')
    print(json.dumps(casy, ensure_ascii=False))


if __name__ == '__main__':
    main()
