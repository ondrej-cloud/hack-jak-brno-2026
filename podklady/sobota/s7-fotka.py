# TS7: technická úprava fotky pro snímek 7 (bible 1.2: jen ořez, vyvážení bílé, blok přes štítek).
# Spuštění:  python3 podklady/sobota/s7-fotka.py            (výchozí fotka z 23. 11.; zdroj z repa se jen čte)
#            python3 podklady/sobota/s7-fotka.py --src FOTKA.jpg --dst ...\prezentace\img\s7-podnos-28-11.jpg --stitek x0,y0,x1,y1 --orez x0,y0,x1,y1
# Pořadí: vyvážení bílé podle okraje talíře -> viditelný blok přes štítek (zapečený, aby štítek nebyl čitelný ani
# v souboru) -> ořez 9 : 10. Na konci proloží elipsu okrajem talíře a vypíše hodnoty pro window.S7 v js/s7.js.
# Výměna fotky v sobotu (asi 10 min): 1) spustit s novými --src/--dst/--stitek/--orez, 2) zkontrolovat okem obrázek
# *-kontrola.jpg ve složce skriptu (purpurová = řez talíře, modrá = blok), 3) vypsané talir/stitek/foto vložit do S7 v js/s7.js,
# 4) v prezentace/v2/index.html (sekce s7) vyměnit 3× src a štítek světa (datum), 5) otevřít prezentaci, klávesa 7 a zkontrolovat (Z, K).
import argparse, json, os
import numpy as np
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
TU = os.path.dirname(os.path.abspath(__file__))
ap.add_argument('--src', default=os.path.join(TU, '..', '..', 'prezentace', 'img', 'podnos-23-11-dieta3.jpg'))
ap.add_argument('--dst', default=os.path.join(TU, '..', '..', 'prezentace', 'v2', 'img', 's7-podnos-23-11.jpg'))
ap.add_argument('--stitek', default='242,862,520,1090', help='px zdroje: štítek + 12 px přesah')
ap.add_argument('--orez', default='19,0,1010,1101', help='px zdroje: ořez 9 : 10 bez rohů exportu a stolu')
ap.add_argument('--okraj', type=int, default=12, help='o kolik px fotky přesahuje řez okraj talíře (tmavá prohlubeň dává hranu)')
a = ap.parse_args()
STITEK = tuple(int(v) for v in a.stitek.split(','))
OREZ = tuple(int(v) for v in a.orez.split(','))

im = Image.open(a.src).convert('RGB')
pole = np.asarray(im, np.float32)

def talir_maska(arr, vynech=None):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    m = (r > 185) & (g > 175) & (b > 150) & (np.abs(r - b) < 70) & (np.abs(r - g) < 40)
    if vynech:
        x0, y0, x1, y1 = vynech
        m[max(0, y0):y1, max(0, x0):x1] = False
    return m

# vyvážení bílé: medián okraje talíře (prstenec u obrysu největší světlé plochy)
try:
    import cv2
except ImportError:
    cv2 = None
zisk = np.array([1, 1, 1], np.float32)
if cv2 is not None:
    m = talir_maska(pole, STITEK).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    i = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    kontury, _ = cv2.findContours((lab == i).astype(np.uint8) * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    obal = cv2.convexHull(max(kontury, key=cv2.contourArea))
    plna = np.zeros(m.shape, np.uint8); cv2.drawContours(plna, [obal], -1, 255, -1)
    prsten = (plna > 0) & (cv2.erode(plna, np.ones((61, 61), np.uint8)) == 0) & (lab == i)
    okraj_rgb = np.median(pole[prsten], axis=0)
    zisk = okraj_rgb[1] / okraj_rgb
pole = np.clip(pole * zisk, 0, 255).astype(np.uint8)
im = Image.fromarray(pole)
ImageDraw.Draw(im).rectangle(STITEK, fill=(29, 29, 31))   # viditelný blok, žádné vymazání
im = im.crop(OREZ)
im.save(a.dst, quality=90, subsampling=0, optimize=True, progressive=True)  # bez EXIF

vystup = {'foto': {'w': im.size[0], 'h': im.size[1]}, 'zisk': [round(float(z), 3) for z in zisk]}
ox, oy = OREZ[0], OREZ[1]
vystup['stitek'] = {'x': STITEK[0] - ox - 4, 'y': STITEK[1] - oy - 4, 'w': STITEK[2] - STITEK[0] + 8, 'h': STITEK[3] - STITEK[1] + 8}
if cv2 is not None:
    p = np.asarray(im, np.float32)
    blok = (STITEK[0] - ox, STITEK[1] - oy, STITEK[2] - ox, STITEK[3] - oy)
    m = talir_maska(p, blok).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    i = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    kontury, _ = cv2.findContours((lab == i).astype(np.uint8) * 255, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    (cx, cy), (s1, s2), uhel = cv2.fitEllipse(cv2.convexHull(max(kontury, key=cv2.contourArea)))
    # OpenCV: s1 leží ve směru „uhel“ (po směru hodinových ručiček, y dolů); S7.talir.rx leží ve směru S7.talir.uhel
    if s1 >= s2:
        rx, ry, u = s1 / 2, s2 / 2, uhel
    else:
        rx, ry, u = s2 / 2, s1 / 2, uhel - 90
    while u > 90: u -= 180
    while u < -90: u += 180
    vystup['talir'] = {'cx': round(cx, 1), 'cy': round(cy, 1), 'rx': round(rx + a.okraj, 1), 'ry': round(ry + a.okraj, 1), 'uhel': round(u, 1)}
    kontrola = im.copy(); d = ImageDraw.Draw(kontrola)
    t = np.linspace(0, 2 * np.pi, 360); ur = np.radians(u)
    ex = cx + (rx + a.okraj) * np.cos(t) * np.cos(ur) - (ry + a.okraj) * np.sin(t) * np.sin(ur)
    ey = cy + (rx + a.okraj) * np.cos(t) * np.sin(ur) + (ry + a.okraj) * np.sin(t) * np.cos(ur)
    d.line(list(zip(ex, ey)) + [(ex[0], ey[0])], fill=(255, 0, 255), width=3)
    s = vystup['stitek']; d.rectangle((s['x'], s['y'], s['x'] + s['w'], s['y'] + s['h']), outline=(0, 160, 255), width=3)
    # kontrolní obrázek do složky skriptu (ne do prezentace/img, ať se nedostane do repa)
    kontrola.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.path.basename(a.dst).rsplit('.', 1)[0] + '-kontrola.jpg'), quality=80)
print(json.dumps(vystup, ensure_ascii=False))
