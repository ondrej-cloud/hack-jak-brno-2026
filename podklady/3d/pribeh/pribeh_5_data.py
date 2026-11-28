# -*- coding: utf-8 -*-
"""
Dosyta · příběh, klip 5 „data“ (slajd 4→8). Hack jak Brno 2026, výzva FNUSA „Kolik toho pacient snědl“.

Navazuje na stanici v jídelně ze společného světa (podklady/3d/svet/svet.py se jen importuje, nemění se).
Děj (časy v s, celé 7,6 s, 30 fps):
  0,0–0,35 stanice v jídelně: podnos pod 3D kamerou (lísteček leží na podnosu, koš na papír tu není), talíř se
           zbytky (pečeně celá, brambory napůl) v zeleném čárkovaném obrysu, displej váhy ukazuje 108 a tečku
           ustálení. Figurína tu není (jako ve stanice-detail).
  0,35–1,1 z talíře vyroste a zvedne se bílý snímek (kotouč velký jako talíř) i s čárkovaným obrysem až pod
           3D kameru, tam čárky zmizí.
  1,1–2,4  snímek se odpoutá od kamery, zploští se do tenké bílé karty („fotka“) a doletí do prostoru nad stanicí;
           na kartě se nakreslí obrys talíře, rámeček (podnos) a tenké obrysy masa a brambor (nekříží se).
  0,9–2,5  z displeje váhy se vysune tmavý dílek s číslem 108 a doletí vedle fotky.
  2,4–3,7  z obrysů na fotce vyletí malé dílky masa (8) a brambor (4), proletí těsně před dílkem displeje (ten
           jemně pulzne), teprve za ním dorostou podle gramů (maso 72 g = 8 dílků, brambory 36 g = 4 dílky)
           a složí se v jeden blok dat 3 × 2 × 2.
  3,8–4,95 blok odletí do InterSystems IRIS: štíhlý válec ze tří disků ve studené bílé s modrošedými spárami
           (symbol databáze, bez loga a textu) před pilířem průchodu, 0,6 m od koše. Blok dosedne do horní prohlubně.
  4,95–5,9 z IRIS vede tenká linka (bylinka) obloukem na tablet na pultu sesterny za prahem.
  5,95–6,85 displej tabletu se o kousek rozjasní a objeví se přehled pacienta bez textu: kruh (28 % bylinka,
           zbytek rajče), tři pruhy po složkách (polévka, maso, brambory) a pět teček dnů.
  6,85–7,6 všechno stojí. Na posledním snímku je vidět foto, displej, blok, IRIS a tablet zvlášť.
Kamera: začíná v průchodu sesterny na stanici (44 mm, vozík až za levou třetinou), plynule couvá a oddaluje se
na 24 mm, odhalí IRIS a pult sesterny s tabletem. Levá třetina obrazu = levá stěna, okno a dlažba jídelny.
Místo: jídelna ze svet.postav_jidelnu beze změny, jen pravá stěna je nahrazená širokým průchodem
do sesterny (podhled, pilíř u okna, nerezový práh, šedá litá podlaha jako na JIP, pult, skříňka, okno se žaluziemi).

Spuštění z kořene repa (Blender: Mac /opt/homebrew/bin/blender,
Windows "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"):
  blender -b -P podklady/3d/pribeh/pribeh_5_data.py -- --nahled
  … -- --animatik     celý klip 960 × 540, nízké vzorky → _prace/pribeh-5-data/animatik.mp4
  … -- --final        1920 × 1080 → prezentace/v3/media/pribeh-5-data.mp4, .jpg, .json a podklady/3d/pribeh/nahled-5.jpg
  … -- --blend [CESTA]  scéna s dějem bez renderu → podklady/3d/pribeh/sceny/pribeh-5-data.blend
Další volby: --prace ADRESAR (výchozí podklady/3d/pribeh/_prace/pribeh-5-data), --vzorky N, --procenta P,
--cas T (jeden snímek v čase T do PRACE), --jen-snimky 1,60,228, --engine CYCLES
"""
import bpy
import bmesh
import math
import os
import sys
import json
import time
import shutil
import argparse
import subprocess
from types import SimpleNamespace
from mathutils import Vector, Matrix, Euler, Quaternion

TU = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True     # import svet nesmí zakládat __pycache__ ve složce světa
sys.path.insert(0, os.path.abspath(os.path.join(TU, '..', 'svet')))
if TU not in sys.path:
    sys.path.insert(0, TU)
import svet  # noqa: E402
import pribeh_spolecne as ps  # noqa: E402  (jen cesty, ffmpeg a uložení scény)
from svet import lin, material, kvadr, valec, rotace, torus, trubka, skupina, kolekce, faze, smoother  # noqa: E402

REPO = os.path.abspath(os.path.join(TU, '..', '..', '..'))
MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')
NAZEV = 'pribeh-5-data'
PRACE = ps.prace(NAZEV)          # přepíše --prace
FPS = 30
SEKUNDY = 7.6
N = int(round(SEKUNDY * FPS))          # 228 snímků
T_KONEC = (N - 1) / FPS                 # čas posledního snímku

# ---------------------------------------------------------------- kamera (souřadnice jídelny, kořen v počátku)
def _cil(loc, yaw, pitch, d=4.9):
    return loc + Vector((d * math.cos(math.radians(yaw)), d * math.sin(math.radians(yaw)), -d * math.tan(math.radians(pitch))))


# začátek: stanice s delším ohniskem, natočená tak, aby vozík začínal až za levou třetinou (x ≥ 650) a displej váhy
# zůstal v obraze; konec: oddálení do průchodu sesterny, levá třetina = levá stěna jídelny
K_START = dict(loc=Vector((4.17, -1.04, 2.07)), cil=_cil(Vector((4.17, -1.04, 2.07)), 145.5, 10.5, 5.0), lens=44.0)
K_KONEC = dict(loc=Vector((4.45, -1.45, 2.15)), cil=_cil(Vector((4.45, -1.45, 2.15)), 136.0, 13.5), lens=24.0)
T_KAMERA = (0.0, 6.8)

# polohy na posledním snímku (px plochy 1920 × 1080, hloubka v m od kamery)
OBR_FOTO = (850, 350, 4.3)         # karta visí nad stanicí, pod ní mezera a sloupky brány
OBR_DISP = (1100, 330, 4.7)
OBR_BLOK_A = (1000, 560, 3.9)      # kde se blok složí

# IRIS: štíhlý válec ze tří disků (symbol databáze) 0,6 m od koše na váze, před pilířem průchodu
IRIS_POLOHA = Vector((2.85, 2.10, 0.0))
IRIS_R, IRIS_H = 0.24, 1.5
# tablet na pultu sesterny za prahem průchodu (pult podél osy x, ať je vidět práh a šedá podlaha sesterny)
TABLET_POLOHA = Vector((3.97, 0.59, 0.94))
TABLET_S = 1.15
TABLET_VYSKA = 0.30     # výška desky tabletu nad pultem (vyšší stojan, ať tablet nesedí v rohu obrazu)
# barvy přehledu na tabletu: tmavší základ, protože obrazovka u stropního a doplňkového světla sesterny je
# osvětlená asi 2× víc než jídelna; v renderu pak vyjde rajče #d4512b a bylinka #2f7a4c (ověřeno měřením)
TAB_RAJCE, TAB_BYLINKA = '#9b391d', '#225335'
BLOK_S = 0.88       # měřítko bloku po dosednutí do IRIS

# obrysy složek na fotce: zmenšené kolem středu a od sebe, ať se čáry nekříží (mezera ≥ 8 mm, uvnitř talíře)
OBRYS_ZMENSENI = 0.86
OBRYS_POSUN_MASO = (0.0, -0.008)
OBRYS_POSUN_BRAMBORY = (-0.012, 0.012)

S_FOTO = 2.3        # zvětšení karty fotky
S_DISP = 2.3        # zvětšení dílku displeje
NAKLON_FOTO = (-14.0, 7.0)    # natočení karty vůči kameře (°, svisle a vodorovně), ať je vidět, že visí v prostoru
NAKLON_DISP = (12.0, 5.0)
KOSTKA = 0.125      # hrana dílku dat
ROZTEC = 0.135

# časy děje
T_FOTO = (0.35, 1.1, 2.4)       # zvednutí, odpoutání, dolet
T_DISP = (0.9, 1.45, 2.5)
T_KOSTKY = (2.4, 3.7)
T_BLOK = (3.8, 4.95)
T_LINKA = (4.95, 5.9)
T_TABLET = (5.95, 6.85)         # tablet se rozjasní až po doběhnutí linky

D = {}     # objekty klipu


def argumenty():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(prog='pribeh_5_data.py')
    p.add_argument('--nahled', action='store_true', help='poslední snímek 960 × 540 → podklady/3d/pribeh/nahled-5.jpg')
    p.add_argument('--animatik', action='store_true', help='celý klip 960 × 540, nízké vzorky → PRACE/animatik.mp4')
    p.add_argument('--final', action='store_true', help='celý klip 1920 × 1080 → prezentace/v3/media')
    p.add_argument('--vzorky', type=int, default=0)
    p.add_argument('--cas', type=float, default=-1.0, help='jeden snímek v čase T (s) do PRACE')
    p.add_argument('--jen-snimky', default='', help='jen vybrané snímky (např. 1,90,228) do PRACE')
    p.add_argument('--procenta', type=int, default=0)
    p.add_argument('--blend', nargs='?', const='-', default='')
    p.add_argument('--engine', default='EEVEE', choices=['EEVEE', 'CYCLES'])
    p.add_argument('--prace', default=PRACE)
    p.add_argument('--media', default=MEDIA, help='kam --final uloží .mp4, .jpg a .json (zkouška mimo repo)')
    p.add_argument('--nahled-cil', default=os.path.join(TU, 'nahled-5.jpg'))
    p.add_argument('--tab-barvy', default='', help='kalibrace: poslední snímek pro varianty barev přehledu '
                                                   '"#rajce,#bylinka;#rajce,#bylinka" do PRACE/tab-N.jpg')
    return p.parse_args(argv)


def nastav_barvu(m, barva):
    """Změní základní barvu materiálu i po svet.pridej_ao (tam je barva v uzlu RGB před AO)."""
    nt = m.node_tree
    rgb = next((n for n in nt.nodes if n.type == 'RGB'), None)
    if rgb is not None:
        rgb.outputs[0].default_value = lin(barva)
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    if not bs.inputs['Base Color'].is_linked:
        bs.inputs['Base Color'].default_value = lin(barva)


# ---------------------------------------------------------------- pomocné
def obraz_na_svet(px, py, d, loc=None, cil=None, lens=None):
    """Bod v hloubce d (m, podél osy kamery) pod pixelem (px, py) posledního snímku 1920 × 1080."""
    loc = loc or K_KONEC['loc']
    cil = cil or K_KONEC['cil']
    lens = lens or K_KONEC['lens']
    q = (cil - loc).to_track_quat('-Z', 'Y')
    fx = (px / 1920.0 - 0.5) * 36.0
    fy = (0.5 - py / 1080.0) * 36.0 * 1080.0 / 1920.0
    return loc + q @ (Vector((fx / lens, fy / lens, -1.0)) * d)


def celem_ke(p, k, naklon=None):
    """Natočení, kdy lokální +Z míří od bodu p ke kameře k a +Y nahoru (karta čelem k divákovi).
    naklon = (kolem svislé osy, kolem vodorovné osy) ve stupních."""
    v = (k - p).normalized()
    q = v.to_track_quat('Z', 'Y')
    if naklon:
        q = q @ Quaternion((0, 1, 0), math.radians(naklon[0])) @ Quaternion((1, 0, 0), math.radians(naklon[1]))
    return q


def bezier2(a, m, b, u):
    return a * (1 - u) ** 2 + m * (2 * u * (1 - u)) + b * u * u


def matice(loc, q, s):
    if not isinstance(s, (tuple, list, Vector)):
        s = (s, s, s)
    return Matrix.LocRotScale(Vector(loc), q, Vector(s))


def klic(ob, f, *vl):
    if f is not None:
        for v in vl:
            ob.keyframe_insert(v, frame=f)


def nastav(ob, Mx, f):
    ob.rotation_mode = 'QUATERNION'
    ob.matrix_basis = Mx
    klic(ob, f, 'location', 'rotation_quaternion', 'scale')


def svet_nastav(ob, Mw, f):
    """Nastaví světovou matici objektu bez rodiče."""
    nastav(ob, Mw, f)


def krivka(nazev, body, r, mat, kol, rodic=None, uzavrit=False):
    cu = bpy.data.curves.new(nazev, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    try:
        cu.use_fill_caps = True
    except Exception:
        pass
    sp = cu.splines.new('POLY')
    pts = list(body) + ([body[0]] if uzavrit else [])
    sp.points.add(len(pts) - 1)
    for p, b in zip(sp.points, pts):
        p.co = (b[0], b[1], b[2], 1.0)
    for a in ('bevel_factor_mapping_start', 'bevel_factor_mapping_end'):
        try:
            setattr(cu, a, 'SPLINE')
        except Exception:
            pass
    ob = bpy.data.objects.new(nazev, cu)
    kol.objects.link(ob)
    cu.materials.append(mat)
    ob.parent = rodic
    return ob


def vyhlad(body, k=2):
    n = len(body)
    out = []
    for i in range(n):
        s = Vector((0, 0, 0))
        for j in range(-k, k + 1):
            s += body[(i + j) % n]
        out.append(s / (2 * k + 1))
    return out


def obrys_sjednoceni(elipsy, stred, n=120, okraj=0.006):
    """Obrys sjednocení elips [(cx, cy, a, b, rot)] paprsky ze středu (pro „segmentaci“ složky na fotce)."""
    body = []
    for k in range(n):
        phi = 2 * math.pi * k / n
        dx0, dy0 = math.cos(phi), math.sin(phi)
        tmax = 0.0
        for (cx, cy, a, b, rot) in elipsy:
            c, s = math.cos(-rot), math.sin(-rot)
            ox, oy = stred[0] - cx, stred[1] - cy
            ox, oy = ox * c - oy * s, ox * s + oy * c
            dx, dy = dx0 * c - dy0 * s, dx0 * s + dy0 * c
            A = (dx / a) ** 2 + (dy / b) ** 2
            B = 2 * (ox * dx / a ** 2 + oy * dy / b ** 2)
            C = (ox / a) ** 2 + (oy / b) ** 2 - 1
            disc = B * B - 4 * A * C
            if disc < 0:
                continue
            t2 = (-B + math.sqrt(disc)) / (2 * A)
            tmax = max(tmax, t2)
        r = tmax + okraj
        body.append(Vector((stred[0] + dx0 * r, stred[1] + dy0 * r, 0.0)))
    return vyhlad(body, 3)


# rozložení obědu na talíři (stejné konstanty jako svet.jidlo_obed, stav 'pulka')
MASO_STRED = (0.038, -0.022)
MASO_ELIPSY = [(0.038 - 0.022, -0.022 + 0.016, 0.052, 0.0288, 0.5), (0.038, -0.022, 0.052, 0.0288, 0.25),
               (0.038 + 0.022, -0.022 - 0.016, 0.052, 0.0288, 0.0)]
BRAMBORY_ELIPSY = [(-0.062, 0.028, 0.0312, 0.0221, 0.6), (-0.036, 0.056, 0.0312, 0.0221, 2.0), (-0.03, 0.012, 0.0288, 0.0219, 1.0)]
BRAMBORY_STRED = (-0.043, 0.032)


# ---------------------------------------------------------------- stavba: jídelna ze světa + sesterna vedle
def postav_sesternu(kol, rodic, M):
    """Sesterna vpravo vedle jídelny (místo pravé stěny jídelny široký průchod se stropním podhledem).
    Šedá litá podlaha jako na JIP, okno se žaluziemi, bílý pult s tabletem, skříňka."""
    x0, x1, y0, y1, h = 3.3, 7.3, -3.0, 3.0, 2.9
    kvadr('sesterna_podlaha', (x1 - x0, y1 - y0 + 0.6, 0.1), ((x0 + x1) / 2, 0, -0.05), M['podlaha_jip'], kol, rodic)
    kvadr('sesterna_strop', (x1 - x0, y1 - y0 + 0.6, 0.1), ((x0 + x1) / 2, 0, h + 0.05), M['strop'], kol, rodic)
    kvadr('sesterna_stena_prava', (0.2, y1 - y0 + 0.6, h), (x1 - 0.2, 0, h / 2), M['stena'], kol, rodic)
    kvadr('sesterna_stena_vstup', (x1 - x0, 0.2, h), ((x0 + x1) / 2, y0 - 0.1, h / 2), M['stena'], kol, rodic)
    okna = [(5.75, 1.2, 0.9, 2.5)]
    svet.zadni_stena_s_okny(kol, rodic, 3.4, 6.9, y1, h, okna, M['stena'])
    for (xc, s, p, hh) in okna:
        svet.okno(kol, rodic, xc, y1, s, p, hh, M)
        svet.radiator(kol, rodic, (xc, y1 - 0.06, 0), 1.0, M)
    # podhled nad průchodem a práh, ať je vidět, že jde o dvě místnosti
    kvadr('pruchod_podhled', (0.32, y1 - y0, 0.16), (3.15, 0, h - 0.08), M['stena'], kol, rodic, zkoseni=0.01)
    kvadr('pruchod_pilir', (0.3, 0.42, h), (3.15, y1 - 0.21, h / 2), M['stena'], kol, rodic, zkoseni=0.01)
    kvadr('pruchod_pilir_sokl', (0.312, 0.432, 0.08), (3.15, y1 - 0.21, 0.04), M['luzko_seda'], kol, rodic)
    # nerezová prahová lišta mezi dlažbou jídelny a litou podlahou sesterny
    kvadr('pruchod_prah', (0.08, y1 - y0, 0.008), (3.3, 0, 0.004), M['nerez_mat'], kol, rodic, zkoseni=0.003)
    kvadr('sesterna_soklik_z', (x1 - x0 - 0.2, 0.012, 0.08), ((x0 + x1) / 2 - 0.1, y1 - 0.006, 0.04), M['luzko_seda'], kol, rodic)
    # pult sesterny podél osy x až za prahem (x 3,88–4,68): z kamery je mezi IRIS a pultem vidět práh a šedá podlaha
    pult = skupina('pult_sesterny', kol, rodic, (4.28, 0.625, 0))
    kvadr('pult_telo', (0.74, 0.5, 0.9), (0, 0, 0.45), M['skrinka'], kol, pult, zkoseni=0.012)
    kvadr('pult_deska', (0.8, 0.56, 0.035), (0, 0, 0.92), M['plast'], kol, pult, zkoseni=0.008)
    kvadr('pult_sokl', (0.66, 0.42, 0.08), (0, 0, 0.04), M['luzko_seda'], kol, pult)
    for i, xx in enumerate((-0.185, 0.185)):
        kvadr('pult_dvirka_%d' % i, (0.34, 0.012, 0.62), (xx, -0.255, 0.42), M['skrinka'], kol, pult, zkoseni=0.004)
    svet.skrinka(kol, rodic, (3.95, 2.68, 0), 0, M, sirka=0.9)
    svet.zidle_cerna(kol, rodic, (4.75, 1.3, 0), 90, M)
    svet.hodiny(kol, rodic, (5.0, y1 - 0.02, 2.2), 0, M)
    # světlo sesterny
    svet.svetlo('sesterna_strop', kol, rodic, 'AREA', (5.3, 0.0, h - 0.05), (5.3, 0.0, 0), 240, velikost=(3.6, 5.5), stin=False,
                barva=(1, 0.98, 0.95))
    svet.svetlo('sesterna_okno', kol, rodic, 'AREA', (5.75, y1 + 0.05, 1.7), (5.0, 0, 1.0), 300, velikost=(1.2, 1.6),
                barva=(0.95, 0.97, 1.0))
    svet.svetlo('sesterna_doplnek', kol, rodic, 'AREA', (5.0, y0 + 0.2, 2.3), (3.8, y1, 1.2), 170, velikost=(3.5, 1.5), stin=False,
                barva=(1, 0.98, 0.95))


def uprav_jidelnu(kol):
    """Pravá stěna jídelny pryč (průchod do sesterny); na talíř stanice oběd ze slajdu 1 místo frikasé."""
    for ob in list(kol.objects):
        jm = ob.name.split('.')[0]
        if jm in ('stena_prava', 'soklik_p'):
            ob.hide_render = True
            ob.hide_viewport = True
    L = svet.LINKA
    svet.linka_stav(2.9)                 # podnos právě pod bránou, lísteček ještě leží na podnosu
    m_listek = L['listek'].matrix_basis.copy()
    svet.linka_stav(4.2)                 # podnos pod 3D kamerou, talíř v čárkovaném obrysu
    L['listek'].matrix_basis = m_listek  # lísteček zůstává na podnosu (samorozpouštěcí, nikdo ho nevyhazuje)
    for ob in list(kol.objects):         # koš na papír u brány tu není (stejně jako v klipu 4)
        if ob.name.split('.')[0].startswith('kos_papir'):
            ob.hide_render = True
            ob.hide_viewport = True
    svet.ukaz_cislo(108)
    L['ustaleno'].scale = (1, 1, 1)
    for ob in L['postava'].values():     # figurína je jinde (stanice stojí jako ve stanice-detail)
        ob.hide_render = True
        ob.hide_viewport = True
    for ob in [L['zbytky']] + list(L['zbytky'].children_recursive):
        ob.hide_render = True
        ob.hide_viewport = True
    M = D['M']
    svet.jidlo_obed(kol, L['talir'], M, 'pulka', seed=3)


# ---------------------------------------------------------------- datové předměty
def karta_mesh(nazev, mat, kol, rodic, n=96, a=0.15, e=5.5, tl=0.004, r_disk=0.131, tl_disk=0.024):
    """Tenká bílá karta (zaoblený čtverec) s tvarovým klíčem 'disk' = kotouč velký jako talíř (3D snímek)."""
    def r_sup(th):
        c, s = abs(math.cos(th)), abs(math.sin(th))
        return ((c / a) ** e + (s / a) ** e) ** (-1.0 / e)
    zaklad, disk = [], []
    for z, zd in ((tl / 2, tl_disk / 2), (-tl / 2, -tl_disk / 2)):
        zaklad.append((0, 0, z))
        disk.append((0, 0, zd))
        for k in range(n):
            th = 2 * math.pi * k / n
            r = r_sup(th)
            zaklad.append((r * math.cos(th), r * math.sin(th), z))
            disk.append((r_disk * math.cos(th), r_disk * math.sin(th), zd))
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in zaklad]
    ct, cb = vs[0], vs[n + 1]
    rt, rb = vs[1:n + 1], vs[n + 2:]
    for k in range(n):
        j = (k + 1) % n
        bm.faces.new((ct, rt[k], rt[j]))
        bm.faces.new((cb, rb[j], rb[k]))
        bm.faces.new((rt[k], rb[k], rb[j], rt[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = svet.novy_objekt(nazev, bm, mat, kol, (0, 0, 0), (0, 0, 0), rodic, hladke=True, uhel=40)
    ob.shape_key_add(name='Basis', from_mix=False)
    kb = ob.shape_key_add(name='disk', from_mix=False)
    for i, p in enumerate(disk):
        kb.data[i].co = p
    kb.value = 1.0
    return ob, kb


def dilek_displeje(kol, rodic, M):
    """Tmavý dílek displeje váhy s číslem 108 ze 7 segmentů a tečkou ustálení (lokálně: x vpravo, y nahoru, z k divákovi)."""
    g = skupina('dilek_displeje', kol, rodic)
    kvadr('dilek_skrin', (0.24, 0.12, 0.05), (0, 0, -0.02), M['cerna'], kol, g, zkoseni=0.012)
    kvadr('dilek_plocha', (0.2, 0.08, 0.004), (0, 0, 0.0055), M['displej'], kol, g)
    v, w, t = 0.05, 0.028, 0.006
    poz = {'a': (0, v / 2, w, t), 'g': (0, 0, w, t), 'd': (0, -v / 2, w, t),
           'b': (w / 2, v / 4, t, v / 2), 'c': (w / 2, -v / 4, t, v / 2), 'f': (-w / 2, v / 4, t, v / 2), 'e': (-w / 2, -v / 4, t, v / 2)}
    for i, znak in enumerate('108'):
        cx = -0.03 + i * 0.045
        for k in svet.CIFRY[int(znak)]:
            x, y, sx, sy = poz[k]
            kvadr('dilek_seg_%d%s' % (i, k), (sx * (0.84 if sx > t else 1), sy * (0.84 if sy > t else 1), 0.002), (cx + x, y, 0.0085),
                  M['lcd'], kol, g)
    kvadr('dilek_ustaleno', (0.012, 0.012, 0.002), (-0.078, -0.022, 0.0085), M['lcd'], kol, g, rot=(0, 0, 45))
    return g


def postav_iris(kol, rodic, M):
    """InterSystems IRIS jako symbol databáze: štíhlý válec ze tří zřetelně oddělených disků ve studené bílé,
    ve spárách mezi nimi jádro v barvě podnosu FNUSA (data), na zapuštěném tmavším soklu. Bez loga a textu.
    Horní disk má mělkou prohlubeň, do které dosedne blok dat."""
    g = skupina('iris', kol, rodic, tuple(IRIS_POLOHA))
    R, H = IRIS_R, IRIS_H
    zs = 0.06                                     # zapuštěný sokl (stínová spára u podlahy)
    valec('iris_sokl', R - 0.035, zs + 0.01, (0, 0, 0), M['iris_sokl'], kol, g, seg=64, zaobleni=0.006)
    spara, n, b = 0.016, 3, 0.009                 # spára mezi disky, počet disků, zaoblení hran
    hd = (H - zs - (n - 1) * spara) / n
    for i in range(n):
        za = zs + i * (hd + spara)
        zb = za + hd
        prof = [(0, za), (R - b, za), (R - b * 0.3, za + b * 0.3), (R, za + b), (R, zb - b), (R - b * 0.3, zb - b * 0.3), (R - b, zb)]
        if i < n - 1:
            prof.append((0, zb))
        else:
            prof += [(R - 0.025, zb), (R - 0.03, zb - 0.03), (0, zb - 0.03)]
        rotace('iris_disk_%d' % i, prof, M['iris'], kol, (0, 0, 0), g, seg=96, uhel=50)
    valec('iris_jadro', R - 0.012, H - zs - 0.08, (0, 0, zs + 0.04), M['iris_spara'], kol, g, seg=96)
    D['iris'] = g
    D['iris_vrch'] = IRIS_POLOHA + Vector((0, 0, H - 0.03))
    return g


def vysec(nazev, R1, R2, a0, a1, mat, kol, rodic, loc, seg=72):
    bm = bmesh.new()
    n = max(2, int(seg * abs(a1 - a0) / (2 * math.pi)) + 1)
    vin, vout = [], []
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        vin.append(bm.verts.new((R1 * math.cos(a), R1 * math.sin(a), 0)))
        vout.append(bm.verts.new((R2 * math.cos(a), R2 * math.sin(a), 0)))
    for k in range(n):
        bm.faces.new((vin[k], vout[k], vout[k + 1], vin[k + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    return svet.novy_objekt(nazev, bm, mat, kol, loc, (0, 0, 0), rodic)


def pruh(nazev, delka, vyska, mat, kol, rodic, loc):
    """Pruh s počátkem na levém konci (roste měřítkem x)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0.5, 0, 0)) @ Matrix.Diagonal((1, 1, 1, 1)))
    ob = svet.novy_objekt(nazev, bm, mat, kol, loc, (0, 0, 0), rodic)
    ob.scale = (delka, vyska, 0.0012)
    ob['delka'] = delka
    ob['vyska'] = vyska
    return ob


def postav_tablet(kol, rodic, M):
    """Tablet na stojanu na pultu sesterny, obrazovka čelem ke kameře. Přehled pacienta bez textu:
    kruh (snězeno bylinka / zbylo rajče), tři pruhy po složkách obědu (polévka, maso, brambory) a pět teček dnů."""
    k = K_KONEC['loc']
    smer = (k - TABLET_POLOHA)
    rotz = math.degrees(math.atan2(smer.y, smer.x)) + 90.0     # lokální -y míří ke kameře
    g = skupina('tablet_sesterna', kol, rodic, tuple(TABLET_POLOHA), rotz)
    g.scale = (TABLET_S,) * 3
    valec('tablet_patka', 0.07, 0.012, (0, 0, 0), M['cerna'], kol, g, seg=32, zaobleni=0.004)
    trubka('tablet_krk', (0, 0.0, 0.01), (0, 0.03, TABLET_VYSKA - 0.06), 0.01, M['cerna'], kol, g)
    t = skupina('tablet_deska', kol, g, (0, 0.03, TABLET_VYSKA))
    t.rotation_euler = (math.radians(72), 0, 0)               # lokální +z desky míří k divákovi a mírně nahoru
    kvadr('tablet_ram', (0.27, 0.19, 0.012), (0, 0, 0), M['cerna'], kol, t, zkoseni=0.008)
    kvadr('tablet_obrazovka', (0.25, 0.17, 0.002), (0, 0, 0.0062), M['tab_obrazovka'], kol, t)
    z = 0.0076
    tvary = []
    # kruh: snězeno 28 % (bylinka), zbylo (rajče); začíná nahoře, jde po směru hodin
    c = Vector((-0.07, 0.004, z))
    a_top = math.pi / 2
    tvary.append(vysec('tab_kruh_bylinka', 0.034, 0.05, a_top, a_top - 2 * math.pi * 0.28, M['tab_bylinka'], kol, t, c))
    tvary.append(vysec('tab_kruh_rajce', 0.034, 0.05, a_top - 2 * math.pi * 0.28 - 0.06, a_top - 2 * math.pi + 0.06, M['tab_rajce'],
                       kol, t, c))
    pruhy = []
    L0, x0 = 0.11, -0.008
    for i, (v, podil) in enumerate(((0.045, 1.0), (0.005, 0.0), (-0.035, 0.5))):
        if podil > 0:
            pruhy.append(pruh('tab_pruh_%d_b' % i, L0 * podil - (0.003 if podil < 1 else 0), 0.016, M['tab_bylinka'], kol, t, (x0, v, z)))
        if podil < 1:
            pruhy.append(pruh('tab_pruh_%d_r' % i, L0 * (1 - podil) - (0.003 if podil > 0 else 0), 0.016, M['tab_rajce'], kol, t,
                              (x0 + L0 * podil + (0.003 if podil > 0 else 0), v, z)))
    tecky = []
    for i, mat in enumerate(('tab_bylinka', 'tab_bylinka', 'tab_bylinka', 'tab_rajce', 'tab_rajce')):
        ob = valec('tab_tecka_%d' % i, 0.0055, 0.0012, (x0 + 0.006 + i * 0.022, -0.066, z - 0.0006), M[mat], kol, t, seg=24)
        tecky.append(ob)
    D['tablet'] = g
    D['tablet_deska'] = t
    D['tab_tvary'] = tvary
    D['tab_pruhy'] = pruhy
    D['tab_tecky'] = tecky
    return g


def postav_data(kol, rodic, M):
    # fotka: karta s obrysy
    fg = skupina('foto', kol, None)
    karta, kb = karta_mesh('foto_karta', M['foto_karta'], kol, fg)
    D['foto'] = fg
    D['foto_disk'] = kb
    kk = 0.95                     # talíř → karta
    zf = 0.0031
    obrysy = []
    kruh = [Vector((0.124 * math.cos(2 * math.pi * i / 120), 0.124 * math.sin(2 * math.pi * i / 120), zf)) for i in range(120)]
    obrysy.append(krivka('foto_talir', kruh, 0.0024, M['obrys_talir'], kol, fg, uzavrit=True))
    # obrysy složek jako segmentace z 3D kamery: každý zmenšený kolem svého středu a posunutý od druhého,
    # mezi čarami zůstane ≥ 8 mm a oba leží uvnitř kruhu talíře (spočteno pomocným skriptem mimo repo)
    def obrys_slozky(elipsy, stred, posun):
        body = obrys_sjednoceni(elipsy, stred, okraj=0.004)
        return [Vector(((stred[0] + (p.x - stred[0]) * OBRYS_ZMENSENI + posun[0]) * kk,
                        (stred[1] + (p.y - stred[1]) * OBRYS_ZMENSENI + posun[1]) * kk, zf)) for p in body]
    m = obrys_slozky(MASO_ELIPSY, MASO_STRED, OBRYS_POSUN_MASO)
    obrysy.append(krivka('foto_maso', m, 0.0036, M['obrys_maso'], kol, fg, uzavrit=True))
    b = obrys_slozky(BRAMBORY_ELIPSY, BRAMBORY_STRED, OBRYS_POSUN_BRAMBORY)
    obrysy.append(krivka('foto_brambory', b, 0.0036, M['obrys_brambory'], kol, fg, uzavrit=True))
    # rámeček karty (podnos FNUSA = data a struktura)
    a, e = 0.136, 5.5
    ram = []
    for i in range(160):
        th = 2 * math.pi * i / 160
        c, s = abs(math.cos(th)), abs(math.sin(th))
        r = ((c / a) ** e + (s / a) ** e) ** (-1.0 / e)
        ram.append(Vector((r * math.cos(th), r * math.sin(th), zf)))
    obrysy.append(krivka('foto_ram', ram, 0.0016, M['obrys_ram'], kol, fg, uzavrit=True))
    D['foto_obrysy'] = obrysy
    D['foto_maso_body'] = m
    D['foto_brambory_body'] = b
    # dílek displeje
    D['disp'] = dilek_displeje(kol, None, M)
    # dílky dat: 3 × 2 × 2, maso dva sloupce (8 dílků = 72 g), brambory jeden (4 dílky = 36 g)
    kostky = []
    for ix in range(3):
        for iy in range(2):
            for iz in range(2):
                druh = 'maso' if ix < 2 else 'brambory'
                ob = kvadr('dilek_%s_%d%d%d' % (druh, ix, iy, iz), (KOSTKA, KOSTKA, KOSTKA), (0, 0, 0), M['blok_' + druh], kol, None,
                           zkoseni=0.014, segmenty=3)
                ob['slot'] = ((ix - 1) * ROZTEC, (iy - 0.5) * ROZTEC, (iz - 0.5) * ROZTEC)
                ob['druh'] = druh
                kostky.append(ob)
    D['kostky'] = kostky
    postav_iris(kol, rodic, M)
    postav_tablet(kol, rodic, M)
    # tenká linka IRIS → tablet
    a_ = IRIS_POLOHA + Vector((0, 0, IRIS_H - 0.2))
    tab = TABLET_POLOHA + Vector((0, 0, (TABLET_VYSKA + 0.07) * TABLET_S))
    smer = (tab - a_)
    smer.z = 0
    a_ = a_ + smer.normalized() * (IRIS_R + 0.004)
    tab_bod = tab - smer.normalized() * (0.15 * TABLET_S)
    mid = (a_ + tab_bod) / 2 + Vector((0, 0, 0.42))
    body = [bezier2(a_, mid, tab_bod, i / 80) for i in range(81)]
    D['linka'] = krivka('linka_iris_tablet', body, 0.0085, M['linka_data'], kol, None)
    D['linka'].data.bevel_factor_end = 0.0


def materialy_klipu(M):
    M['foto_karta'] = material('foto_karta', '#fdfcf8', 0.6, lesk=0.25)
    M['obrys_talir'] = material('obrys_talir', '#c4beb3', 0.7)
    M['obrys_maso'] = material('obrys_maso', '#8a5232', 0.65)
    M['obrys_brambory'] = material('obrys_brambory', '#d9a52b', 0.6)
    M['obrys_ram'] = material('obrys_ram', '#5f7a97', 0.6)
    M['blok_maso'] = material('blok_maso', '#8a5232', 0.68, lesk=0.3)
    M['blok_brambory'] = material('blok_brambory', '#e2b33c', 0.62, lesk=0.3)
    M['iris'] = material('iris', '#e6ebef', 0.45, lesk=0.3)            # studenější bílá než teplá stěna
    M['iris_spara'] = material('iris_spara', '#5f7a97', 0.6, lesk=0.25)  # barva podnosu FNUSA = data
    M['iris_sokl'] = material('iris_sokl', '#8f979e', 0.6)
    M['tab_obrazovka'] = material('tab_obrazovka', '#e6e8e4', 0.5, emise=0.3)   # síla záře se animuje 0 → 0,3
    # přehled bez vlastní záře a lesku, ať drží přesné rajče a bylinku z 00-tema.css
    M['tab_bylinka'] = material('tab_bylinka', TAB_BYLINKA, 0.9, lesk=0.05)
    M['tab_rajce'] = material('tab_rajce', TAB_RAJCE, 0.9, lesk=0.05)
    M['linka_data'] = material('linka_data', '#2f7a4c', 0.9, lesk=0.05)


# ---------------------------------------------------------------- děj jako funkce času
def kamera_stav(t):
    u = faze(t, *T_KAMERA)
    loc = K_START['loc'].lerp(K_KONEC['loc'], u)
    cil = K_START['cil'].lerp(K_KONEC['cil'], u)
    lens = K_START['lens'] + (K_KONEC['lens'] - K_START['lens']) * u
    return loc, cil, lens


def body_klipu():
    """Pevné body děje ve světě (počítají se z polohy kamery na posledním snímku)."""
    L = svet.LINKA
    bpy.context.view_layer.update()
    kam = None
    for ob in L['podnos'].parent.children_recursive:
        if ob.name.split('.')[0] == 'kamera':
            kam = ob
            break
    B = {}
    B['talir'] = L['talir'].matrix_world.translation.copy()
    B['kamera3d'] = kam.matrix_world.translation.copy()
    B['displej_M'] = L['displej'].matrix_world.copy()
    B['foto'] = obraz_na_svet(*OBR_FOTO)
    B['disp'] = obraz_na_svet(*OBR_DISP)
    B['blok_a'] = obraz_na_svet(*OBR_BLOK_A)
    # spodní vrstva dílků dosedne na dno prohlubně v horním disku IRIS (blok je pak ve měřítku BLOK_S)
    B['blok_b'] = D['iris_vrch'] + Vector((0, 0, 0.5 * (ROZTEC + KOSTKA) * BLOK_S + 0.002))
    return B


def stav(t, B, f=None):
    kl = K_KONEC['loc']
    t0, t1, t2 = T_FOTO
    p0 = B['talir'] + Vector((0, 0, 0.03))
    p1 = B['kamera3d'] - Vector((0, 0, 0.075))
    # --- čárkovaný obrys 3D kamery se zvedne se snímkem až pod kameru a tam zmizí
    zdvih = (p1 - p0) * faze(t, t0, t1)
    for i, c in enumerate(svet.LINKA['carky']):
        if 'loc0' not in c.keys():
            c['loc0'] = tuple(c.location)
        c.location = Vector(c['loc0']) + zdvih           # kořen linky není natočený, posun ve světě = posun v linky
        v = 1.0 - faze(t, t1 - 0.05 + i * 0.007, t1 + 0.2 + i * 0.007)
        c.scale = (v, v, v)
        klic(c, f, 'location', 'scale')
    # --- fotka
    q_lezi = Quaternion()
    q_celem = celem_ke(B['foto'], kl, NAKLON_FOTO)
    if t < t0:
        Mf = matice(p0, q_lezi, 0.0001)
        disk = 1.0
    elif t < t1:
        u = faze(t, t0, t1)
        z = smoother((t - t0) / 0.3)          # snímek vyroste ze středu talíře, žádné probliknutí
        Mf = matice(p0.lerp(p1, u), q_lezi, (0.08 + 0.92 * z, 0.08 + 0.92 * z, max(0.0001, z)))
        disk = 1.0
    else:
        u = faze(t, t1, t2)
        mid = p1 + Vector((0.45, -0.3, 0.5))
        p = bezier2(p1, mid, B['foto'], u)
        q = q_lezi.slerp(q_celem, faze(t, t1, t1 + 0.85))
        s = 1.0 + (S_FOTO - 1.0) * faze(t, t1 + 0.1, t2)
        Mf = matice(p, q, s)
        disk = 1.0 - faze(t, t1, t1 + 0.6)
    nastav(D['foto'], Mf, f)
    D['foto_disk'].value = disk
    klic(D['foto_disk'], f, 'value')
    for i, ob in enumerate(D['foto_obrysy']):
        a = t1 + 0.5 + (0.0 if ob.name.startswith(('foto_ram', 'foto_talir')) else 0.3)
        v = faze(t, a, a + 0.55)
        ob.data.bevel_factor_end = v
        klic(ob.data, f, 'bevel_factor_end')
        s = 1.0 if v > 0.001 else 0.0
        ob.scale = (s, s, s)
        klic(ob, f, 'scale')
    # --- dílek displeje
    d0, d1, d2 = T_DISP
    Md = B['displej_M']
    q0 = Md.to_quaternion() @ Quaternion((1, 0, 0), math.radians(90))
    pz = Md @ Vector((0, -0.02, 0))
    pv = Md @ Vector((0, -0.17, 0.02))
    if t < d0:
        Mt = matice(pz, q0, 0.0001)
    elif t < d1:
        u = faze(t, d0, d1)
        Mt = matice(pz.lerp(pv, u), q0, 0.92 + 0.08 * min(1.0, (t - d0) / 0.2))
    else:
        u = faze(t, d1, d2)
        mid = pv + Vector((0.0, -0.25, 0.5))
        # jemný puls (bez záře), když dílkem displeje proletí první maso a pak první brambory: váha jim dá velikost
        pulz = 1.0
        for tp in (T_KOSTKY[0] + 0.31, T_KOSTKY[0] + 8 * 0.06 + 0.31):
            x = (t - tp) / 0.15
            if 0.0 < x < 1.0:
                pulz += 0.05 * math.sin(math.pi * x)
        Mt = matice(bezier2(pv, mid, B['disp'], u), q0.slerp(celem_ke(B['disp'], kl, NAKLON_DISP), faze(t, d1, d2 - 0.2)),
                    (1.0 + (S_DISP - 1.0) * faze(t, d1, d2)) * pulz)
    nastav(D['disp'], Mt, f)
    # --- dílky dat a blok
    k0, k1 = T_KOSTKY
    b0, b1 = T_BLOK
    u_b = faze(t, b0, b1)
    # blok: natočení čelem ke kameře, mírně pootočený, ať jsou vidět dvě stěny
    smer = (kl - B['blok_b'])
    smer.z = 0
    # kladné pootočení ukáže boční stěnu masa (dva sloupce), brambory jen čelem: poměr 2 : 1 zůstane čitelný
    q_blok_b = (smer.normalized()).to_track_quat('-Y', 'Z') @ Quaternion((0, 0, 1), math.radians(14))
    smer_a = (kl - B['blok_a'])
    smer_a.z = 0
    q_blok_a = (smer_a.normalized()).to_track_quat('-Y', 'Z') @ Quaternion((0, 0, 1), math.radians(22)) @ \
        Quaternion((1, 0, 0), math.radians(10))
    mid_b = (B['blok_a'] + B['blok_b']) / 2 + Vector((0, 0, 0.42))
    pb = bezier2(B['blok_a'], mid_b, B['blok_b'], u_b)
    qb = q_blok_a.slerp(q_blok_b, u_b)
    sb = 1.0 - (1.0 - BLOK_S) * u_b
    Mb = matice(pb, qb, sb)
    Mfoto = Mf
    maso_i, bram_i = 0, 0
    kostky = D['kostky']
    poradi = sorted(range(len(kostky)), key=lambda i: (kostky[i]['druh'] != 'maso', i))
    # dílky proletí těsně před dílkem displeje (4,5 cm ke kameře), každý trochu jinudy přes jeho plochu;
    # malé (0,3) jsou až k displeji, plnou velikost podle gramů dostanou až za ním (u 0,45–0,7)
    q_disp = celem_ke(B['disp'], kl, NAKLON_DISP)
    p_disp0 = B['disp'] + (kl - B['disp']).normalized() * 0.045
    for n_, i in enumerate(poradi):
        ob = kostky[i]
        slot = Vector(ob['slot'])
        if ob['druh'] == 'maso':
            src = D['foto_maso_body'][(maso_i * 15) % len(D['foto_maso_body'])]
            maso_i += 1
        else:
            src = D['foto_brambory_body'][(bram_i * 30 + 10) % len(D['foto_brambory_body'])]
            bram_i += 1
        start = k0 + n_ * 0.06
        konec = start + 0.62
        p_src = Mfoto @ Vector((src.x, src.y, 0.01))
        p_slot = B['blok_a'] + q_blok_a @ slot
        p_disp = p_disp0 + q_disp @ Vector((((n_ % 4) - 1.5) * 0.06, ((n_ // 4) % 3 - 1) * 0.025, 0.0))
        if t < start:
            Mk = matice(p_src, q_celem, 0.0001)
        elif t < konec:
            tau = (t - start) / (konec - start)
            # u displeje (u = 0,5) zpomalí, ať je průlet vidět; na koncích plynulý rozjezd a dojezd
            dve = 0.5 * smoother(2 * tau) if tau < 0.5 else 0.5 + 0.5 * smoother(2 * tau - 1)
            u = 0.4 * smoother(tau) + 0.6 * dve
            ridici = p_disp * 2 - (p_src + p_slot) / 2        # kvadratická křivka projde bodem p_disp v u = 0,5
            p = bezier2(p_src, ridici, p_slot, u)
            s = 0.3 * faze(u, 0.0, 0.1) + 0.7 * faze(u, 0.45, 0.7)
            q = q_celem.slerp(q_blok_a, faze(u, 0.3, 0.9))
            Mk = matice(p, q, max(s, 0.0001))
        else:
            Mk = Mb @ Matrix.Translation(slot)
        nastav(ob, Mk, f)
    # --- linka IRIS → tablet
    l0, l1 = T_LINKA
    v = faze(t, l0, l1)
    D['linka'].data.bevel_factor_end = v
    klic(D['linka'].data, f, 'bevel_factor_end')
    s = 1.0 if v > 0.001 else 0.0
    D['linka'].scale = (s, s, s)
    klic(D['linka'], f, 'scale')
    # --- tablet: rozjasnění a přehled
    a0, a1 = T_TABLET
    bs = next(n for n in D['M']['tab_obrazovka'].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs['Emission Strength'].default_value = 0.0 + 0.3 * faze(t, a0 - 0.05, a0 + 0.35)
    if f is not None:
        bs.inputs['Emission Strength'].keyframe_insert('default_value', frame=f)
    for i, ob in enumerate(D['tab_tvary']):
        v = faze(t, a0 + 0.1 + 0.08 * i, a0 + 0.5 + 0.08 * i)
        ob.scale = (v, v, 1.0 if v > 0 else 0.0)
        klic(ob, f, 'scale')
    for i, ob in enumerate(D['tab_pruhy']):
        v = faze(t, a0 + 0.25 + 0.07 * i, a0 + 0.7 + 0.07 * i)
        ob.scale = (max(1e-5, ob['delka'] * v), ob['vyska'] if v > 0 else 0.0, 0.0012)
        klic(ob, f, 'scale')
    for i, ob in enumerate(D['tab_tecky']):
        v = faze(t, a0 + 0.45 + 0.05 * i, a0 + 0.7 + 0.05 * i)
        ob.scale = (v, v, 1.0 if v > 0 else 0.0)
        klic(ob, f, 'scale')
    # --- kamera
    cam = D['kamera']
    loc, cil, lens = kamera_stav(t)
    cam.location = loc
    cam.rotation_quaternion = (cil - loc).to_track_quat('-Z', 'Y')
    klic(cam, f, 'location', 'rotation_quaternion')
    cam.data.lens = lens
    klic(cam.data, f, 'lens')
    ostrost = (B['talir'] - loc).length * (1 - faze(t, 1.0, 4.5)) + ((B['blok_b'] + B['disp']) / 2 - loc).length * faze(t, 1.0, 4.5)
    cam.data.dof.focus_distance = ostrost
    if f is not None:
        cam.data.dof.keyframe_insert('focus_distance', frame=f)


def pozice_json(B):
    """Body pro štítky v HTML (px posledního snímku 1920 × 1080)."""
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    cam = D['kamera']
    bpy.context.view_layer.update()
    blok = Vector((0, 0, 0))
    for ob in D['kostky']:
        blok += ob.matrix_world.translation
    blok /= len(D['kostky'])
    body = {
        'foto': D['foto'].matrix_world.translation.copy(),
        'displej': D['disp'].matrix_world.translation.copy(),
        'blok': blok,
        'iris': IRIS_POLOHA + Vector((0, 0, IRIS_H * 0.5)),
        'tablet': D['tablet_deska'].matrix_world @ Vector((0, 0, 0.007)),
    }
    out = {}
    for k, b in body.items():
        p = world_to_camera_view(sc, cam, b)
        out[k] = [int(round(p.x * 1920)), int(round((1 - p.y) * 1080))]
    return out


# ---------------------------------------------------------------- render
def priprav(args):
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    M = svet.materialy()
    materialy_klipu(M)
    D['M'] = M
    hlavni = kolekce('Svet_Dosyta')
    kj = kolekce('Jidelna_stanice', hlavni)
    rj = skupina('Jidelna_stanice', kj, None, (0, 0, 0))
    svet.postav_jidelnu(kj, rj, M)
    uprav_jidelnu(kj)
    ks = kolekce('Sesterna', hlavni)
    postav_sesternu(ks, rj, M)
    kd = kolekce('Data_klip5', hlavni)
    postav_data(kd, rj, M)
    svet.pridej_ao()
    svet.nastav_pozadi()
    cam = svet.kamera_obj()
    cam.data.sensor_width = 36
    cam.data.dof.use_dof = True
    cam.data.dof.aperture_fstop = 8.0
    cam.data.clip_start = 0.05
    D['kamera'] = cam


def render_nastaveni(args, vzorky, procenta):
    ns = SimpleNamespace(engine=args.engine, rozliseni='1920x1080', procenta=procenta)
    svet.nastav_render(ns, vzorky)
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, N


def ffmpeg():
    return ps.najdi_ffmpeg()


def render_snimek(cesta, kvalita=90):
    sc = bpy.context.scene
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = kvalita
    sc.render.filepath = cesta
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print('[klip5] %s  %.1f s' % (cesta, time.time() - t0))


def zmensi(zdroj, cil, w=960, h=540, kvalita=90):
    """Zmenšená kopie snímku jako JPEG v dané kvalitě (přes Blender, ať kvalita sedí přesně)."""
    uloz_jpeg(zdroj, cil, kvalita, (w, h))


def uloz_jpeg(zdroj, cil, kvalita=90, rozmer=None):
    """Stejně jako svet.render_foto ukládá náhledy: načíst, případně zmenšit, uložit jako JPEG (bez převodu barev)."""
    img = bpy.data.images.load(zdroj)
    img.scale(*(rozmer or tuple(img.size)))        # načte obrazová data (bez toho save hlásí, že obrázek nemá data)
    img.filepath_raw = cil
    img.file_format = 'JPEG'
    try:
        img.save(quality=kvalita)
    except TypeError:
        img.save()
    bpy.data.images.remove(img)


def main():
    args = argumenty()
    os.makedirs(args.prace, exist_ok=True)
    t_start = time.time()
    priprav(args)
    B = body_klipu()
    print('[klip5] scéna postavená za %.1f s' % (time.time() - t_start))
    if args.blend:                    # celý děj do klíčů jako ve finálu (64 vzorků, 1920 × 1080), bez renderu
        render_nastaveni(args, args.vzorky or 64, args.procenta or 100)
        for f in range(1, N + 1):
            stav((f - 1) / FPS, B, f)
        ps.uloz_scenu(ps.cesta_blendu(args.blend, NAZEV), NAZEV, 1, N, kvalita=95)
        return
    sc = bpy.context.scene
    if args.tab_barvy:
        render_nastaveni(args, args.vzorky or 32, args.procenta or 100)
        stav(T_KONEC, B)
        bpy.context.view_layer.update()
        for i, par in enumerate(args.tab_barvy.split(';')):
            r_, b_ = [x.strip() for x in par.split(',')]
            nastav_barvu(D['M']['tab_rajce'], r_)
            nastav_barvu(D['M']['tab_bylinka'], b_)
            render_snimek(os.path.join(args.prace, 'tab-%d.jpg' % i), 95)
            print('[klip5] tab-%d %s %s' % (i, r_, b_))
        return
    if args.nahled or args.cas >= 0 or args.jen_snimky:
        render_nastaveni(args, args.vzorky or 64, args.procenta or 50)
        casy = []
        if args.nahled:
            casy.append(('nahled', T_KONEC))
        if args.cas >= 0:
            casy.append(('cas-%05.2f' % args.cas, args.cas))
        for x in [s for s in args.jen_snimky.split(',') if s.strip()]:
            fr = int(x)
            casy.append(('snimek-%04d' % fr, (fr - 1) / FPS))
        for jm, tt in casy:
            stav(tt, B)
            bpy.context.view_layer.update()
            cesta = os.path.join(args.prace, '%s.jpg' % jm)
            render_snimek(cesta, 90)
            if jm == 'nahled':
                pz = pozice_json(B)
                with open(os.path.join(args.prace, 'pribeh-5-data-nahled.json'), 'w') as fj:
                    json.dump(pz, fj)
                print('[klip5] body', pz)
                cil = args.nahled_cil
                if sc.render.resolution_percentage != 50:
                    zmensi(cesta, cil)
                else:
                    shutil.copyfile(cesta, cil)
                print('[klip5] náhled', cil)
        return
    if args.animatik or args.final:
        final = args.final
        # finál 64 vzorků EEVEE (≈2–3 s na snímek 1920 × 1080 na RTX 4050, 228 snímků ≈ 10 min), animatik 6
        render_nastaveni(args, args.vzorky or (64 if final else 6), args.procenta or (100 if final else 50))
        t0 = time.time()
        for f in range(1, N + 1):
            stav((f - 1) / FPS, B, f)
        print('[klip5] klíče %d snímků za %.1f s' % (N, time.time() - t0))
        adr = os.path.join(args.prace, 'final' if final else 'animatik')
        shutil.rmtree(adr, ignore_errors=True)
        os.makedirs(adr, exist_ok=True)
        sc.render.filepath = os.path.join(adr, 'f_####')
        sc.render.image_settings.file_format = 'JPEG'
        sc.render.image_settings.quality = 95 if final else 88
        t0 = time.time()
        bpy.ops.render.render(animation=True)
        print('[klip5] snímky %d  %.1f s' % (N, time.time() - t0))
        ff = ffmpeg()
        if not ff:
            ps.bez_ffmpeg(adr)
            return
        filtr = ['-vf', 'scale=out_range=tv,format=yuv420p', '-color_range', 'tv']
        if final:
            os.makedirs(args.media, exist_ok=True)
            video = os.path.join(args.media, NAZEV + '.mp4')
            crf = '20'
        else:
            video = os.path.join(args.prace, 'animatik.mp4')
            crf = '23'
        subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(adr, 'f_%04d.jpg')] + filtr +
                       ['-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', video],
                       check=True)
        print('[klip5] video %s  %d kB' % (video, os.path.getsize(video) // 1024))
        posledni = os.path.join(adr, 'f_%04d.jpg' % N)
        sc.frame_set(N)
        pz = pozice_json(B)
        if final:
            uloz_jpeg(posledni, os.path.join(args.media, NAZEV + '.jpg'), 90)
            with open(os.path.join(args.media, NAZEV + '.json'), 'w') as fj:
                json.dump(pz, fj)
            zmensi(posledni, args.nahled_cil)
            print('[klip5] hotovo', os.path.join(args.media, NAZEV + '.*'), pz)
        else:
            with open(os.path.join(args.prace, 'pribeh-5-data-animatik.json'), 'w') as fj:
                json.dump(pz, fj)
            print('[klip5] body', pz)
        return
    print('[klip5] nic k renderu: použij --nahled, --animatik nebo --final')


if __name__ == '__main__':
    main()
