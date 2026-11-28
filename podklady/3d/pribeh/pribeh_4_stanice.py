# -*- coding: utf-8 -*-
"""
Dosyta · příběh, klip 4 · pribeh-4-stanice (slajd 4: Dosyta to změří samo).

Jídelna oddělení z Ondrova světa (svet.py se jen importuje, nemění se). Linka je kopie svet.postav_linku
upravená na rychlé pracovní místo pro jednu figurínu:
  vozík s podnosy (otevřený bok čelem ke stanici) → stanice s konzolovou bránou (jen zadní sloupek, příčka nese
  3D kameru a čtečku lístečku; přední sloupek chybí, ať figurína u brány nenaráží hlavou) → stůl,
  koš na podlahové váze stojí před stanicí po pravé ruce figuríny, displej váhy na sloupku vedle koše.
Figurína SESTRA_RIG z figuriny.blend (přes pribeh_spolecne.sestra, v bílém) bere tři podnosy bez vík za sebou:
  vytáhne podnos z vozíku → projede s ním bránou (čtečka zeleně blikne, kamera obtáhne talíř čárkovanou linkou)
  → vezme talíř, otočí se ke koši a zbytky vysype → displej váhy dováží gramy (váha se mezi podnosy vynuluje:
  64 → 0 → 162 → 0 → 108) → talíř vrátí a jde pro další podnos. Další podnos při průjezdu bránou dotlačí ty předchozí
  na stůl (vlak podnosů). Cyklus 2,85 s na podnos. Lísteček zůstává na podnosu (rozpustí se v myčce).
  Náš podnos (pečeně celá, brambory napůl, ps.obed 'po_obede' seed 3) jde jako třetí, poslední: klip končí na
  displeji „• 108“ s naším prázdným talířem na konci stanice (navazuje slajd 4 a klip 5).

Spuštění z kořene repa (Blender: Mac /opt/homebrew/bin/blender,
Windows "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"):
  blender -b -P podklady/3d/pribeh/pribeh_4_stanice.py -- --nahled | --animatik | --final | --blend
Volby: --nahled (poslední snímek 960×540 → podklady/3d/pribeh/nahled-4.jpg), --animatik (celý klip 960×540,
  málo vzorků → _prace/pribeh-4-stanice/animatik.mp4), --final (1920×1080 → prezentace/v3/media/pribeh-4-stanice.mp4/.jpg),
  --blend [CESTA] (scéna s dějem bez renderu → podklady/3d/pribeh/sceny/pribeh-4-stanice.blend),
  --prace ADRESÁŘ (výchozí podklady/3d/pribeh/_prace/pribeh-4-stanice), --jen-snimky 1,90,180 (jen vybrané snímky),
  --vzorky N, --procenta N, --engine EEVEE|CYCLES, --kontrola (vypíše časy dějů, polohy v obraze, dosahy rukou a nejmenší
  vůli hlavy od brány; nerenderuje), --vystup ADRESÁŘ (kam jdou snímky animatiku nebo finálu).
Finál: 9,0 s (270 snímků), EEVEE jako svet.py, 64 vzorků (--vzorky 64), rozmazání pohybu 0,35; kamera stojí od 8,2 s.
"""
import bpy
import math
import os
import sys
import time
import random
import shutil
import argparse
import subprocess
from mathutils import Vector, Matrix, Quaternion

TU = os.path.dirname(os.path.abspath(__file__))
if TU not in sys.path:
    sys.path.insert(0, TU)
sys.dont_write_bytecode = True
import pribeh_spolecne as ps  # noqa: E402
svet = ps.svet

NAZEV = 'pribeh-4-stanice'
PRACE = ps.prace(NAZEV)          # přepíše --prace
MEDIA = ps.MEDIA
FPS = 30
T_KONEC = 9.0
N_SNIMKU = int(round(T_KONEC * FPS))          # 270

# ---------------------------------------------------------------- rozložení linky (souřadnice linky: x podél linky, +y ke stěně)
L_KOREN = Vector((0.2, 2.45, 0.0))            # stejné místo v jídelně jako u Ondry
VOZIK = Vector((-1.62, 0.02, 0.0))
VOZIK_ROT = 90.0                              # otevřený bok vozíku čelem ke stanici (podnos vyjede rovnou na stolek)
ST_X = -0.62                                  # brána stanice
VYSKA = 0.9                                   # pracovní deska
PY = -0.05                                    # osa průjezdu podnosu
STUL_X = 0.5
KOS = Vector((0.24, -0.66, 0.0))              # koš na podlahové váze, po pravé ruce figuríny
SLOUP = Vector((0.70, -0.64, 0.0))            # sloupek s displejem váhy
DISPLEJ_YAW = 34.0
TALIR = Vector((0.065, -0.004, 0.0075))       # talíř v souřadnicích podnosu (jako svet.TALIR_V_PODNOSU)
Y_SLOUPEC = -0.19                             # přední sloupec vozíku (bližší k figuríně)
X_VOZIK = -1.62                               # střed podnosu ve vozíku
X_VEN = -1.04                                 # podnos celý venku z vozíku (zadní hrana za otvorem vozíku)
X_E = -0.98                                   # vjezd do brány (už ve výšce desky)
X_D = -0.30                                   # místo, kde figurína bere talíř (podnos přes konec stanice a začátek stolu)
DELKA_PODNOSU = 0.47                          # vlak podnosů na desce: další podnos dotlačí předchozí o délku podnosu
KOS_DNO = 0.13                                # kam dopadnou zbytky v koši (nad obsahem)
HALENA_VYHLAZENI = False                      # Corrective Smooth na haleně (vypnuto, viz postav_scenu)
HALENA_POSUN = 0.004                          # posun haleny po normálách za Corrective Smooth (m)


def z_patra(i):
    return 0.17 + 0.12 + i * 0.112 + 0.008


PODNOSY = [
    dict(nazev='frikase', stav='frikase', seed=7, patro=8, gramy=64),    # frikasé: maso zůstalo, špecle snědené
    dict(nazev='brambory', stav='brambory', seed=5, patro=7, gramy=162),  # maso snědené, brambory nechané
    dict(nazev='nas', stav='po_obede', seed=3, patro=6, gramy=108),      # náš podnos (poslední): pečeně celá, brambory napůl
]
CYKLUS = 2.85
C0 = -0.45                                    # klip začíná, když figurína první podnos už vytahuje

# fáze cyklu (s od začátku cyklu podnosu); víc času na výsyp (otočka ke koši, pád zbytků), méně na vytažení a návrat
F_CHYT = (0.00, 0.12)
F_VEN = (0.12, 0.42)
F_SKLON = (0.42, 0.64)       # podnos venku: dolů na desku a do osy brány, ruce přehmátnou na přední hranu
F_PRUCHOD = (0.64, 1.12)     # bránou až na místo X_D (dotlačí před sebou podnosy, které už jsou na stole)
F_K_TALIRI = (1.12, 1.28)
F_NAD_KOS = (1.28, 1.60)
F_SKLOP = (1.60, 1.76)       # talíř se sklopí ke koši
F_DRZ = (1.76, 1.90)
F_ZVEDNI = (1.90, 2.02)
F_ZPET = (2.02, 2.28)        # talíř zpět na podnos
F_PUST = (2.28, 2.36)
F_NAVRAT = (2.36, 2.85)      # ruce a tělo k dalšímu podnosu ve vozíku
F_ODPAD = (1.68, 2.02)       # zbytky padají do koše (0,34 s, skoro volný pád)
F_VAHA = (2.00, 2.45)        # displej dováží (od dopadu zbytků)
F_USTALENO = 2.50
F_TARA = 1.28                # při zvednutí dalšího talíře se váha vynuluje
T_MEZI = 2.55                # mezikrok na cestě k vozíku: kolem konce příčky narovnaná (vůle hlavy od brány)


def c_k(k):
    return C0 + k * CYKLUS


def faze(t, a, b):
    return svet.faze(t, a, b)


def lerp(a, b, w):
    return a + (b - a) * w


# ---------------------------------------------------------------- argumenty
def argumenty():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(prog='pribeh_4_stanice')
    p.add_argument('--nahled', action='store_true')
    p.add_argument('--animatik', action='store_true')
    p.add_argument('--final', action='store_true')
    p.add_argument('--kontrola', action='store_true')
    p.add_argument('--detail', action='store_true', help='ladění: kamera zblízka na figurínu')
    p.add_argument('--rozmazani', type=float, default=-1.0, help='závěrka rozmazání pohybu (0 = vypnuto; finál výchozí 0.35)')
    p.add_argument('--jen-snimky', default='')
    p.add_argument('--vystup', default='')
    p.add_argument('--procenta', type=int, default=0)
    p.add_argument('--vzorky', type=int, default=0)
    p.add_argument('--engine', default='EEVEE', choices=['EEVEE', 'CYCLES'])
    p.add_argument('--blend', nargs='?', const='-', default='')
    p.add_argument('--prace', default='')
    p.add_argument('--od', type=int, default=1)
    p.add_argument('--do', type=int, default=0)
    a, _ = p.parse_known_args(argv)
    return a


# ---------------------------------------------------------------- stavba
S = {}   # stav scény: objekty a pomocné hodnoty


def _smaz_strom(ob):
    for d in list(ob.children_recursive) + [ob]:
        try:
            bpy.data.objects.remove(d, do_unlink=True)
        except Exception:
            pass


def _rozpoj(ob, novy_rodic):
    """Přepojí objekt na nového rodiče se zachováním polohy ve světě (bez parent inverse)."""
    bpy.context.view_layer.update()
    mw = ob.matrix_world.copy()
    ob.parent = novy_rodic
    ob.matrix_parent_inverse = Matrix.Identity(4)
    ob.matrix_world = mw


def postav_linku(kol, rodic, M):
    """Kopie svet.postav_linku: stejné díly a materiály, jiné rozmístění (viz docstring modulu). Bez koše na papír:
    lísteček je samorozpouštěcí a zůstává na podnosu."""
    L = {}
    L['vozik'] = svet.vozik(kol, rodic, tuple(VOZIK), VOZIK_ROT, M, dvere=False, pater=5, stav_podnosu='zbytky')
    # další čekající podnosy v zadním sloupci vozíku (ať je vozík plný)
    for i in (5, 6, 7, 8):
        svet.podnos('vozik_podnos_navic', kol, L['vozik'], (0.21, 0.0, z_patra(i)), 90, M, stav='zbytky', detail=False, seed=20 + i)
    # stanice: krátký nerezový stolek, nízká brána s 3D kamerou a čtečkou
    st = svet.skupina('stanice', kol, rodic, (ST_X, 0, 0))
    svet.nerez_stul('stanice_stolek', kol, st, (0, 0, 0), 0, M, delka=0.72, hloubka=0.86, lem=False)
    # konzolová brána: jen zadní sloupek, příčka y −0,27 … 0,43 (nese kameru i čtečku, končí 1 cm za čtečkou),
    # přední sloupek vynechán: hlava figuríny má při průjezdu vůli aspoň 4 cm
    for y in (0.41,):
        svet.trubka('brana_sloupek', (0, y, VYSKA), (0, y, VYSKA + 0.62), 0.018, M['nerez'], kol, st)
    svet.kvadr('brana_pricka', (0.07, 0.70, 0.06), (0, 0.08, VYSKA + 0.65), M['nerez'], kol, st, zkoseni=0.012)
    kam = svet.skupina('kamera', kol, st, (0, PY, VYSKA + 0.6))
    svet.kvadr('kamera_telo', (0.13, 0.04, 0.035), (0, 0, 0), M['cerna'], kol, kam, zkoseni=0.008)
    for i, x in enumerate((-0.045, -0.015, 0.035)):
        svet.valec('kamera_cocka_%d' % i, 0.007 if i != 1 else 0.009, 0.003, (x, 0, -0.02), M['sklo_cerne'], kol, kam, seg=20)
    ct = svet.skupina('ctecka', kol, st, (0, PY - 0.17, VYSKA + 0.6))
    svet.kvadr('ctecka_telo', (0.09, 0.08, 0.045), (0, 0, 0), M['plast_sedy'], kol, ct, zkoseni=0.01)
    svet.kvadr('ctecka_okenko', (0.06, 0.045, 0.004), (0, 0, -0.0235), M['sklo_cerne'], kol, ct)
    svet.kvadr('ctecka_led', (0.05, 0.004, 0.008), (0, -0.041, 0.008), M['led_vyp'], kol, ct)
    L['led'] = svet.kvadr('ctecka_led_zap', (0.066, 0.006, 0.014), (0, -0.041, 0.008), M['led_jemna'], kol, ct)
    L['led'].scale = (0, 0, 0)
    L['kamera'] = kam
    L['ctecka'] = ct
    # pracovní stůl se stěrkou (stěrka jen leží)
    svet.nerez_stul('stul', kol, rodic, (STUL_X, 0, 0), 0, M, delka=1.3, hloubka=0.8)
    sk = svet.skupina('sterka', kol, rodic, (STUL_X + 0.38, -0.27, VYSKA + 0.008), 25)
    svet.kvadr('sterka_rukojet', (0.16, 0.02, 0.012), (-0.07, 0, 0.003), M['plast'], kol, sk, zkoseni=0.005)
    svet.kvadr('sterka_list', (0.07, 0.065, 0.004), (0.045, 0, 0.0), M['sterka'], kol, sk, zkoseni=0.003)
    # koš na zbytky na podlahové váze, displej na sloupku
    vh = svet.skupina('vaha', kol, rodic, tuple(KOS))
    svet.kvadr('vaha_ram', (0.58, 0.58, 0.05), (0, 0, 0.025), M['nerez_mat'], kol, vh, zkoseni=0.01)
    svet.kvadr('vaha_deska', (0.56, 0.56, 0.014), (0, 0, 0.057), M['nerez'], kol, vh, zkoseni=0.004)
    ks = svet.skupina('kos', kol, rodic, tuple(KOS + Vector((0, 0, 0.064))))
    svet.rotace('kos_nadoba', [(0, 0), (0.19, 0), (0.198, 0.012), (0.232, 0.6), (0.238, 0.606)], M['kbelik'], kol, (0, 0, 0), ks,
                seg=56, tloustka=0.006)
    svet.torus('kos_lem', 0.238, 0.009, (0, 0, 0.602), M['kbelik'], kol, ks, seg=56, seg2=8)
    L['kos_obsah'] = svet.hromadka('kos_obsah', 0.17, 0.05, M['omacka'], kol, Vector((0, 0, 0.012)), ks, seed=31, hrb=0.4)
    sl = svet.skupina('vaha_sloupek', kol, rodic, tuple(SLOUP))
    svet.valec('vaha_sloupek_patka', 0.12, 0.015, (0, 0, 0), M['nerez_mat'], kol, sl, seg=32)
    svet.trubka('vaha_sloupek_trubka', (0, 0, 0), (0, 0, 1.0), 0.02, M['nerez'], kol, sl)
    dg = svet.skupina('vaha_displej', kol, sl, (0, -0.03, 1.06))
    dg.rotation_euler = (math.radians(-12), 0, math.radians(DISPLEJ_YAW))
    svet.kvadr('vaha_displej_skrin', (0.24, 0.05, 0.12), (0, 0.02, 0), M['cerna'], kol, dg, zkoseni=0.012)
    svet.kvadr('vaha_displej_plocha', (0.2, 0.004, 0.08), (0, -0.006, 0), M['displej'], kol, dg)
    seg, ust = svet.displej_cislice(kol, dg, M)
    svet.LINKA['segmenty'] = seg            # svet.ukaz_cislo čte segmenty odsud
    L['segmenty'], L['ustaleno'], L['displej'] = seg, ust, dg
    # čárkovaná linka kolem talíře (sleduje talíř, který kamera právě snímá)
    sken = svet.skupina('sken', kol, rodic)
    carky = []
    for i in range(30):
        a_ = 2 * math.pi * i / 30
        c = svet.kvadr('sken_carka_%02d' % i, (0.014, 0.03, 0.003), (0.165 * math.cos(a_), 0.165 * math.sin(a_), 0.075),
                       M['linka'], kol, sken, rot=(0, 0, math.degrees(a_)))
        c.scale = (0, 0, 0)
        carky.append(c)
    L['sken'], L['carky'] = sken, carky
    return L


def _podnos(kol, rodic, M, d):
    """Pohyblivý podnos: ps.obed (podnos FNUSA bez víka, lísteček s čárovým kódem), talíř a zbytky zvlášť."""
    st = {'po_obede': 'po_obede', 'frikase': 'po_obede', 'brambory': 'plny'}[d['stav']]
    o = ps.obed(kol, rodic, M, st, seed=d['seed'], nazev='podnos_' + d['nazev'])
    if d['stav'] == 'frikase':
        # jiný oběd: krůtí frikasé se špeclemi (svet.jidlo), maso zůstalo, špecle snědené
        _smaz_strom(o['jidlo'])
        _smaz_strom(o['kapusta'])
        o['jidlo'] = svet.jidlo(kol, o['talir'], M, 'zbytky', d['seed'])
        o['kapusta'] = None
    elif d['stav'] == 'brambory':
        # maso snědené (zůstaly šmouhy šťávy), brambory skoro všechny, polévka napůl
        for ch in list(o['jidlo'].children):
            if ch.name.startswith(('maso_platek', 'stava')):
                _smaz_strom(ch)
        for i, (x, y, r, sx, sy) in enumerate(((0.035, -0.02, 0.03, 1.5, 0.5), (0.05, 0.01, 0.016, 1.3, 0.45))):
            svet.hromadka('stava_smouha_%d' % i, r, 0.0014, M['omacka_hneda'], kol, Vector((x, y, 0.0042)), o['jidlo'],
                          sx=sx, sy=sy, seed=d['seed'] + 20 + i, hrb=0.45)
    # talíř a zbytky jako samostatné díly pod kořenem linky
    zb = svet.skupina('zbytky_' + d['nazev'], kol, rodic)
    bpy.context.view_layer.update()
    zb.matrix_world = o['talir'].matrix_world.copy()
    for g in (o['jidlo'], o['kapusta']):
        if g is not None:
            _rozpoj(g, zb)
    _rozpoj(o['talir'], rodic)
    for ob in (o['koren'], o['talir'], zb):
        ob.rotation_mode = 'QUATERNION'
    o['zbytky'] = zb
    o['d'] = d
    return o


def postav_scenu(a):
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    M = svet.materialy()
    M['led_jemna'] = svet.material('led_jemna', '#5fd38a', 0.45, emise=0.9)   # jemné zelené bliknutí bez záře
    hlavni = svet.kolekce('Svet_Dosyta')
    kol = svet.kolekce('Jidelna_stanice', hlavni)
    r = svet.skupina('Jidelna_stanice', kol, None, (0, 0, 0))
    # jídelna jako svet.postav_jidelnu, jen s naší linkou
    x0, x1, y0, y1, h = -3.0, 3.0, -3.0, 3.0, 2.9
    svet.mistnost(kol, r, x0, x1, y0, y1, h, M, M['dlazba_jidelna'], [(-2.25, 1.2, 0.9, 2.5)], steny=('L', 'P', 'V'))
    svet.radiator(kol, r, (-2.25, y1 - 0.06, 0), 1.0, M)
    lk = svet.skupina('linka', kol, r, tuple(L_KOREN))
    L = postav_linku(kol, lk, M)
    svet.stul_jidelna(kol, r, (1.3, -2.3, 0), 0, M)
    svet.svetlo('jidelna_slunce', kol, r, 'SUN', (0, 6, 6), (0.8, 0, 0), 2.0, uhel=12, barva=(1.0, 0.97, 0.92))
    svet.svetlo('jidelna_okno', kol, r, 'AREA', (-2.25, y1 + 0.05, 1.7), (-1.5, 0, 1.0), 380, velikost=(1.2, 1.6), barva=(0.95, 0.97, 1.0))
    svet.svetlo('jidelna_strop', kol, r, 'AREA', (0.3, 0.6, h - 0.05), (0.3, 0.6, 0), 320, velikost=(5.0, 4.5), stin=False, barva=(1, 0.98, 0.95))
    svet.svetlo('jidelna_linka', kol, r, 'AREA', (0.4, 0.6, 2.7), (0.2, 2.45, 0.9), 160, velikost=(3.5, 1.0))
    svet.svetlo('jidelna_doplnek', kol, r, 'AREA', (0.5, y0 + 0.2, 2.3), (0.3, y1, 1.2), 220, velikost=(4.5, 1.5), stin=False, barva=(1, 0.98, 0.95))
    # pohyblivé podnosy, figurína
    L['podnosy'] = [_podnos(kol, lk, M, d) for d in PODNOSY]
    s = ps.sestra(kol, M, loc=(0, 0), rotz=0, nazev='sestra_stanice')
    # vyhlazení deformace haleny za Armature (proti „ploutvi“ v podpaží). VYPNUTO: zkouška ve finálu 1920 × 1080
    # ukázala, že Corrective Smooth (i jen v podpaží nebo mírný) dělá na ramenou a hrudi drobné tečky (vypadá to jako
    # špína na haleně) a posun po normálách je ještě zhorší. (Srovnání variant bylo v pracovní složce mimo repo.)
    for ob in (s['site'] if HALENA_VYHLAZENI else []):
        if ob.name.startswith(('SESTRA_HALENA', 'SESTRA_KAPSA')):
            try:
                cs = ob.modifiers.new('vyhlazeni_deformace', 'CORRECTIVE_SMOOTH')
                cs.factor = 0.6
                cs.iterations = 6
                cs.rest_source = 'ORCO'
                cs.smooth_type = 'LENGTH_WEIGHTED'
                # halena o pár mm silnější (po normálách), ať vyhlazená halena nepropustí kůži (tečky na ramenou)
                dp = ob.modifiers.new('halena_silnejsi', 'DISPLACE')
                dp.direction = 'NORMAL'
                dp.mid_level = 0.0
                dp.strength = HALENA_POSUN
                print('[klip4] corrective smooth na', ob.name, [m.type for m in ob.modifiers])
            except Exception as e:
                print('[klip4] corrective smooth nejde:', ob.name, e)
    svet.pridej_ao()
    S.update(M=M, kol=kol, koren=r, linka=lk, L=L, s=s)
    _priprav_rig(s['rig'])
    svet.nastav_pozadi()
    return S


# ---------------------------------------------------------------- figurína: kostra, dopředná kinematika, chůze
R = {}


def _priprav_rig(rig):
    rig.animation_data_create()
    rig.animation_data.action = None
    rig.rotation_mode = 'XYZ'
    b = rig.data.bones
    R['rest'] = {n: b[n].matrix_local.copy() for n in [x.name for x in b]}
    R['rig'] = rig
    for strana in ('L', 'R'):
        R['paze_' + strana] = b['PAZE.' + strana].length
        R['predlokti_' + strana] = b['PREDLOKTI.' + strana].length
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
    # vazby 'cil' z ps.sestra nepoužíváme (IK cíle řídíme přímo)
    for strana in ('L', 'R'):
        for c in rig.pose.bones['IK_RUKA.' + strana].constraints:
            if c.name == 'cil':
                c.influence = 0.0
    for jm in ('PODNOS_ZASTUPNY', 'TELEFON', 'TELEFON_DISPLEJ'):
        ob = bpy.data.objects.get(jm)
        if ob:
            ob.hide_render = True
            ob.hide_viewport = True


def _rest(n):
    return R['rest'][n]


def _poza(nazev, rodic_poza, basis):
    """Póza kosti v prostoru armatury (bez vazeb): rodič @ (rest_rodiče⁻¹ @ rest) @ basis."""
    rest = _rest(nazev)
    pb = R['rig'].pose.bones[nazev]
    if pb.parent is None:
        return rest @ basis
    return rodic_poza @ (_rest(pb.parent.name).inverted() @ rest) @ basis


def _basis(loc=(0, 0, 0), q=None):
    return Matrix.Translation(Vector(loc)) @ (q or Quaternion()).to_matrix().to_4x4()


def _rot_lok(nazev, osa_arm, uhel):
    """Lokální kvaternion kosti pro otočení kolem osy zadané v prostoru armatury (v klidové orientaci kosti)."""
    R3 = _rest(nazev).to_3x3()
    osa = (R3.inverted() @ Vector(osa_arm)).normalized()
    return Quaternion(osa, uhel)


# --- dráha těla (x, y, yaw ve stupních; yaw 0 = čelem ke stěně +y jako u Ondry)
STANCE = dict(
    G=(-1.08, -0.66, 45.0),     # u vozíku, sahá dovnitř
    G2=(-0.86, -0.64, 22.0),    # vytáhl podnos
    W=(-0.68, -0.63, 4.0),      # u brány
    W2=(-0.50, -0.63, -6.0),    # podnos projel
    T=(-0.42, -0.65, -22.0),    # bere talíř
    D=(-0.31, -0.74, -70.0),    # nad košem (bota mimo rám váhy, boky mimo desku stanice)
    M=(-0.70, -0.68, 15.0),     # mezikrok na cestě k vozíku: kolem konce příčky narovnaná
    R=(-0.57, -0.66, -32.0),    # konec: stojí bokem ke kameře, hlava odděleně od čtečky, dívá se na náš podnos
)
PREDKLON = dict(G=0.78, G2=0.6, W=0.5, W2=0.45, T=0.45, D=0.35, M=0.3, R=0.08)


def _klice_tela():
    k = []
    for i in range(len(PODNOSY)):
        c = c_k(i)
        posledni = i == len(PODNOSY) - 1
        seznam = [(0.00, 'G', True), (F_CHYT[1], 'G', True), (F_VEN[1], 'G2', False), (F_SKLON[1], 'W', False),
                  (F_PRUCHOD[1], 'W2', False), (F_K_TALIRI[1], 'T', False), (F_NAD_KOS[1], 'D', True), (F_ZVEDNI[1], 'D', True),
                  (F_ZPET[1], 'T', True)]
        if posledni:
            seznam += [(F_ZPET[1] + 0.55, 'R', True), (T_KONEC - c + 1.0, 'R', True)]
        else:
            seznam += [(T_MEZI, 'M', False)]
        for u, jm, drz in seznam:
            x, y, yaw = STANCE[jm]
            k.append(dict(t=c + u, x=x, y=y, yaw=yaw, lean=PREDKLON[jm], drz=drz))
    k.sort(key=lambda d: d['t'])
    # sloučit klíče se stejným časem
    out = []
    for d in k:
        if out and abs(out[-1]['t'] - d['t']) < 1e-6:
            continue
        out.append(d)
    return out


_TELO = {}


def telo(t):
    """(poloha Vector v souřadnicích linky, yaw°, předklon 0–1)."""
    if not _TELO:
        kl = _klice_tela()
        for kan in ('x', 'y', 'yaw', 'lean'):
            _TELO[kan] = svet.hermite(kl, kan)
    return Vector((_TELO['x'](t), _TELO['y'](t), 0.0)), _TELO['yaw'](t), max(0.0, _TELO['lean'](t))


def _rz(yaw):
    return Matrix.Rotation(math.radians(yaw), 4, 'Z')


def m_tela(t):
    p, yaw, _ = telo(t)
    return Matrix.Translation(p) @ _rz(yaw)


# --- kroky: chodidla stojí na zemi, krok se udělá, když tělo uteče
CHODIDLO = {'L': Vector((-0.115, 0.0, 0.0)), 'R': Vector((0.115, 0.0, 0.0))}
KROK_T = 0.26
_KROKY = {}


def _chtene(st, t, dopredu=0.12):
    tt = t + dopredu
    p, yaw, _ = telo(tt)
    return p + _rz(yaw).to_3x3() @ CHODIDLO[st], yaw


def _simuluj_kroky():
    dt = 1.0 / 120
    t = -1.0
    stav = {}
    for st in ('L', 'R'):
        pos, yaw = _chtene(st, t, 0.0)
        stav[st] = dict(pos=pos, yaw=yaw, krok=None, konec=-9.0)
        _KROKY[st] = []
    while t < T_KONEC + 0.5:
        for st in ('L', 'R'):
            k = stav[st]
            if k['krok'] and t >= k['krok']['t1']:
                k['pos'], k['yaw'] = k['krok']['p1'], k['krok']['y1']
                k['konec'] = t
                k['krok'] = None
        kandidati = []
        for st in ('L', 'R'):
            k = stav[st]
            if k['krok']:
                continue
            jine = stav['R' if st == 'L' else 'L']
            if jine['krok'] is not None or t - jine['konec'] < 0.03:
                continue
            cil, ycil = _chtene(st, t)
            chyba = (cil - k['pos']).length + 0.004 * abs(ycil - k['yaw'])
            if (cil - k['pos']).length > 0.07 or abs(ycil - k['yaw']) > 18:
                kandidati.append((chyba, st))
        if kandidati:
            kandidati.sort(reverse=True)
            st = kandidati[0][1]
            k = stav[st]
            p1, y1 = _chtene(st, t + KROK_T, 0.1)
            k['krok'] = dict(t0=t, t1=t + KROK_T, p0=k['pos'].copy(), y0=k['yaw'], p1=p1, y1=y1)
            _KROKY[st].append(k['krok'])
        t += dt
    for st in ('L', 'R'):
        print('[klip4] kroky %s: %d  %s' % (st, len(_KROKY[st]), ' '.join('%.2f-%.2f' % (k['t0'], k['t1']) for k in _KROKY[st])))


def chodidlo(st, t):
    """(poloha kotníku v souřadnicích linky, yaw°, zdvih 0–1)."""
    if not _KROKY:
        _simuluj_kroky()
    kroky = _KROKY[st]
    posl = None
    for kr in kroky:
        if kr['t0'] <= t < kr['t1']:
            u = (t - kr['t0']) / (kr['t1'] - kr['t0'])
            w = svet.smoother(u)
            p = kr['p0'].lerp(kr['p1'], w)
            zd = math.sin(math.pi * u)
            return p, lerp(kr['y0'], kr['y1'], w), zd
        if kr['t1'] <= t:
            posl = kr
    if posl is None:
        p, yaw = _chtene(st, -1.0, 0.0)
        return p, yaw, 0.0
    return posl['p1'], posl['y1'], 0.0


# ---------------------------------------------------------------- děj: podnosy, talíře, zbytky
def _mp(pos, rz):
    return Matrix.Translation(pos) @ _rz(rz)


def _podnos_vlastni(k, t):
    """Poloha podnosu k jen podle jeho vlastního pohybu (vozík → brána → X_D) a jestli už je na desce."""
    d = PODNOSY[k]
    c = c_k(k)
    u = t - c
    z0 = z_patra(d['patro'])
    if u < F_VEN[0]:
        return Vector((X_VOZIK, Y_SLOUPEC, z0)), False
    if u < F_VEN[1]:
        w = faze(u, *F_VEN)
        return Vector((lerp(X_VOZIK, X_VEN, w), Y_SLOUPEC, z0 + 0.012 * math.sin(math.pi * w))), False
    if u < F_SKLON[1]:
        w = faze(u, *F_SKLON)
        return Vector((lerp(X_VEN, X_E, w), lerp(Y_SLOUPEC, PY, w), lerp(z0, VYSKA, w) + 0.02 * math.sin(math.pi * w))), False
    w = faze(u, *F_PRUCHOD)
    return Vector((lerp(X_E, X_D, w), PY, VYSKA)), True


def podnos_m(k, t):
    """Matice podnosu k v souřadnicích linky. Podnosy na desce tvoří vlak: další podnos při průjezdu bránou
    dotlačí ty před sebou (délka podnosu 0.47 m) až na stůl."""
    pos, na_desce = _podnos_vlastni(k, t)
    if na_desce and k + 1 < len(PODNOSY) and _podnos_vlastni(k + 1, t)[1]:
        dalsi = podnos_m(k + 1, t).to_translation()
        pos.x = max(pos.x, dalsi.x + DELKA_PODNOSU)
    return _mp(pos, 0.0)


def _m_figury(stance):
    x, y, yaw = STANCE[stance]
    return Matrix.Translation(Vector((x, y, 0))) @ _rz(yaw)


TALIR_RUKY = {'L': Vector((-0.08, -0.10, 0.03)), 'R': Vector((0.08, -0.10, 0.03))}
OSA_SKLOPENI = Vector((0.0, -0.10, 0.018))
NAD_KOSEM = Vector((0.0, 0.44, 0.93))


def talir_m(k, t):
    """Matice talíře k a úhel sklopení (pro zbytky)."""
    c = c_k(k)
    u = t - c
    Mpod = podnos_m(k, t) @ Matrix.Translation(TALIR)
    if u < F_K_TALIRI[1] - 0.02:
        return Mpod, 0.0
    Mzv = podnos_m(k, t) @ Matrix.Translation(TALIR + Vector((0, 0, 0.07)))
    Mnad = _m_figury('D') @ Matrix.Translation(NAD_KOSEM)
    if u < F_NAD_KOS[0]:
        w = faze(u, F_K_TALIRI[1] - 0.02, F_NAD_KOS[0])
        return ps.mezi_matice(Mpod, Mzv, w), 0.0
    if u < F_NAD_KOS[1]:
        w = faze(u, *F_NAD_KOS)
        M1 = ps.mezi_matice(Mzv, Mnad, w)
        M1 = Matrix.Translation(Vector((0, 0, 0.05 * math.sin(math.pi * w)))) @ M1
        return M1, 0.0
    if u < F_ZPET[0]:
        th = 72.0 * faze(u, *F_SKLOP) * (1 - faze(u, *F_ZVEDNI))
        Mt = Mnad @ Matrix.Translation(OSA_SKLOPENI) @ Matrix.Rotation(math.radians(-th), 4, 'X') @ Matrix.Translation(-OSA_SKLOPENI)
        return Mt, th
    if u < F_ZPET[1]:
        w = faze(u, *F_ZPET)
        M1 = ps.mezi_matice(Mnad, Mzv, w)
        return Matrix.Translation(Vector((0, 0, 0.04 * math.sin(math.pi * w)))) @ M1, 0.0
    w = faze(u, F_ZPET[1], F_PUST[1])
    return ps.mezi_matice(Mzv, Mpod, w) if w < 1 else Mpod, 0.0


def _dopad(k):
    rnd = random.Random(40 + k)
    return KOS + Vector((rnd.uniform(-0.06, 0.06), rnd.uniform(-0.06, 0.06), KOS_DNO + 0.012 * k)), rnd.uniform(0, 6.28)


def zbytky_m(k, t):
    c = c_k(k)
    u = t - c
    Mt, th = talir_m(k, t)
    if u < F_ODPAD[0]:
        sk = faze(u, F_SKLOP[0], F_ODPAD[0])
        return Mt @ Matrix.Translation(Vector((0, 0.025 * sk, 0.0)))
    cil, rz = _dopad(k)
    M0 = _talir_v_case(k, c + F_ODPAD[0]) @ Matrix.Translation(Vector((0, 0.025, 0.0)))
    if u >= F_ODPAD[1]:
        return Matrix.Translation(cil) @ _rz(math.degrees(rz)) @ Matrix.Diagonal((0.85, 0.85, 0.85, 1))
    w = (u - F_ODPAD[0]) / (F_ODPAD[1] - F_ODPAD[0])
    p0 = M0.to_translation()
    # sklouzne přes okraj a padá (zrychluje)
    p = p0.lerp(cil, w * w) + Vector((0, 0, 0.04 * math.sin(math.pi * w) * (1 - w)))
    q0 = M0.to_quaternion()
    q1 = (_rz(math.degrees(rz))).to_quaternion()
    s = 1 - 0.15 * w
    return Matrix.Translation(p) @ q0.slerp(q1, w).to_matrix().to_4x4() @ Matrix.Diagonal((s, s, s, 1))


def _talir_v_case(k, t):
    return talir_m(k, t)[0]


# ---------------------------------------------------------------- ruce, hlava
KLID = {'L': Vector((-0.21, 0.03, 0.80)), 'R': Vector((0.21, 0.03, 0.80))}
UCHOP_KONEC = {'L': Vector((0.212, -0.11, 0.03)), 'R': Vector((0.212, 0.11, 0.03))}     # +x konec podnosu (ve vozíku)
UCHOP_HRANA = {'L': Vector((-0.13, -0.163, 0.045)), 'R': Vector((0.13, -0.163, 0.045))}   # přední hrana podnosu


def _cyklus(t):
    """Index podnosu, se kterým figurína právě pracuje, a čas v jeho cyklu."""
    k = 0
    for i in range(len(PODNOSY)):
        if t >= c_k(i) - (CYKLUS - F_NAVRAT[0]):
            k = i
    return k, t - c_k(k)


def _uvolneni(st, k):
    """Kde je ruka, když pustí vrácený talíř podnosu k."""
    Mt0 = podnos_m(k, c_k(k) + F_PUST[0]) @ Matrix.Translation(TALIR)
    return Mt0 @ TALIR_RUKY[st]


def ruka(st, t):
    """Cíl kontaktního bodu dlaně ruky st v souřadnicích linky."""
    k, u = _cyklus(t)
    Mb = m_tela(t)
    klid = Mb @ KLID[st]
    Mp = podnos_m(k, t)
    konec = Mp @ UCHOP_KONEC[st]
    hrana = Mp @ UCHOP_HRANA[st]
    Mt, _ = talir_m(k, t)
    na_talir = Mt @ TALIR_RUKY[st]
    if u < 0:   # ruce jdou od vráceného talíře minulého podnosu pro tenhle
        if k == 0:
            return konec
        rel = _uvolneni(st, k - 1)
        u0 = -(CYKLUS - F_NAVRAT[0])
        # ruce se od puštěného talíře hned stáhnou k tělu (klid jde s tělem), pak sáhnou do vozíku:
        # nezaostávají za tělem, když jde k vozíku
        w1 = faze(u, u0, u0 + 0.20)
        w2 = faze(u, u0 + 0.12, -0.03)
        p_ = rel.lerp(klid, w1).lerp(konec, w2)
        # nejdřív nad hranu desky (ruka nesmí projít deskou stanice), pak obloukem do vozíku
        return p_ + Vector((0, 0, 0.08 * math.sin(math.pi * w1) * (1 - w2) + 0.05 * math.sin(math.pi * w2)))
    if u < F_SKLON[0]:
        return konec
    if u < F_SKLON[1]:
        w = faze(u, *F_SKLON)
        return konec.lerp(hrana, w) + Vector((0, 0, 0.03 * math.sin(math.pi * w)))
    if u < F_K_TALIRI[0]:
        return hrana
    if u < F_K_TALIRI[1]:
        w = faze(u, *F_K_TALIRI)
        return hrana.lerp(na_talir, w) + Vector((0, 0, 0.03 * math.sin(math.pi * w)))
    if u < F_PUST[1]:
        return na_talir            # ruce doprovodí talíř až dolů na podnos (bez skoku na začátku F_PUST)
    if k == len(PODNOSY) - 1:
        w = faze(u, F_PUST[1], F_PUST[1] + 0.5)
        # obloukem nad hranou desky k tělu
        return na_talir.lerp(klid, w) + Vector((0, 0, 0.10 * math.sin(math.pi * w)))
    return _uvolneni(st, k)


def pohled(t):
    """Kam se dívá hlava (souřadnice linky): mezi rukama, kousek před nimi."""
    a = ruka('L', t)
    b = ruka('R', t)
    k, u = _cyklus(t)
    stred = (a + b) / 2
    if F_NAD_KOS[0] < u < F_ZPET[0]:
        stred = stred.lerp(KOS + Vector((0, 0, 0.7)), 0.4)
    if k == len(PODNOSY) - 1 and u > F_PUST[0]:
        # na konci se dívá na náš talíř na konci stanice
        cil = talir_m(k, t)[0].to_translation() + Vector((0, 0, 0.05))
        stred = stred.lerp(cil, faze(u, F_PUST[0], F_PUST[0] + 0.5))
    return stred


# ---------------------------------------------------------------- kamera
# kamera pomalu obkrouží linku zepředu zprava (azimut kolem cíle, 0° = +x linky), posledních 0,8 s stojí
KAM_CIL = (Vector((-1.08, 0.06, 0.66)), Vector((-1.14, 0.05, 0.50)))   # na konci sklopená: rám váhy celý v obraze
KAM_UHEL = (-31.0, -44.0)
KAM_R = (3.95, 4.25)
KAM_Z = (1.82, 1.95)
KAM_LENS = (28.0, 27.0)
KAM_KLID = 0.8


def kamera(t):
    w = faze(t, 0.0, T_KONEC - KAM_KLID)
    cil = KAM_CIL[0].lerp(KAM_CIL[1], w)
    a = math.radians(lerp(KAM_UHEL[0], KAM_UHEL[1], w))
    r = lerp(KAM_R[0], KAM_R[1], w)
    loc = Vector((cil.x + r * math.cos(a), cil.y + r * math.sin(a), lerp(KAM_Z[0], KAM_Z[1], w)))
    return loc, cil, lerp(KAM_LENS[0], KAM_LENS[1], w)


# ---------------------------------------------------------------- nastavení stavu v čase t
def _klic_ob(ob, f, *vl):
    if f is not None:
        for v in vl:
            ob.keyframe_insert(v, frame=f)


def _nastav_m(ob, Mx, f, q_posl=None):
    l, q, s = Mx.decompose()
    if q_posl is not None:
        q.make_compatible(q_posl)
    ob.rotation_mode = 'QUATERNION'
    ob.location = l
    ob.rotation_quaternion = q
    ob.scale = s
    _klic_ob(ob, f, 'location', 'rotation_quaternion', 'scale')
    return q


_QPOSL = {}


def _m(ob, Mx, f):
    _QPOSL[ob.name] = _nastav_m(ob, Mx, f, _QPOSL.get(ob.name))


def stav(t, f=None):
    L = S['L']
    for k, o in enumerate(L['podnosy']):
        _m(o['koren'], podnos_m(k, t), f)
        Mt, _ = talir_m(k, t)
        _m(o['talir'], Mt, f)
        _m(o['zbytky'], zbytky_m(k, t), f)
    # čtečka: blikne, když je lísteček pod ní; kamera: čárky kolem talíře, který právě projíždí
    led = 0.0
    sken_k, sken_v = None, 0.0
    for k in range(len(PODNOSY)):
        c = c_k(k)
        tl = _cas_x(k, ST_X - 0.185 + 0.03)       # lísteček pod čtečkou
        if tl is not None and tl <= t < tl + 0.22:
            led = 1.0
        tc = _cas_x(k, ST_X - TALIR.x)             # talíř pod kamerou
        if tc is not None and tc - 0.05 <= t < tc + 0.80:
            sken_k = k
            sken_v = (t - (tc - 0.05))
    L['led'].scale = (led, led, led)
    _klic_ob(L['led'], f, 'scale')
    if sken_k is not None:
        Mt, _ = talir_m(sken_k, t)
        _m(L['sken'], Mt, f)
    for i, c in enumerate(L['carky']):
        v = 0.0
        if sken_k is not None:
            v = faze(sken_v, i * 0.006, 0.05 + i * 0.006) * (1 - faze(sken_v, 0.62 + i * 0.003, 0.70 + i * 0.003))
        c.scale = (v, v, v)
        _klic_ob(c, f, 'scale')
    # váha: tara při zvednutí talíře, dovážení po dopadu zbytků, tečka ustálení
    hodnota, ust, obsah = 0.0, 0.0, 1.0
    for k, d in enumerate(PODNOSY):
        c = c_k(k)
        u = t - c
        if u >= F_TARA:
            hodnota, ust = 0.0, 0.0
        if u >= F_VAHA[0]:
            v = (u - F_VAHA[0]) / (F_VAHA[1] - F_VAHA[0])
            hodnota = d['gramy'] if v >= 1 else max(0.0, d['gramy'] * (1 - math.exp(-5.5 * v) * math.cos(8.5 * v)))
        if u >= F_USTALENO:
            ust = 1.0
        obsah += 0.22 * faze(u, F_ODPAD[1] - 0.08, F_ODPAD[1] + 0.12)
    svet.ukaz_cislo(hodnota, f)
    L['ustaleno'].scale = (ust, ust, ust)
    _klic_ob(L['ustaleno'], f, 'scale')
    L['kos_obsah'].scale = (1, 1, obsah)
    _klic_ob(L['kos_obsah'], f, 'scale')
    poz_figuriny(t, f)


_CASX = {}


def _cas_x(k, x):
    """Kdy střed podnosu k projíždí bránou přes x (při průjezdu)."""
    kl = (k, round(x, 4))
    if kl in _CASX:
        return _CASX[kl]
    c = c_k(k)
    a, b = c + F_PRUCHOD[0], c + F_PRUCHOD[1]
    if not (min(X_E, X_D) <= x <= max(X_E, X_D)):
        _CASX[kl] = None
        return None
    lo, hi = a, b
    for _ in range(40):
        m = (lo + hi) / 2
        if podnos_m(k, m).to_translation().x < x:
            lo = m
        else:
            hi = m
    _CASX[kl] = lo
    return lo


# ---------------------------------------------------------------- póza figuríny
LEAN_MAX = (math.radians(9), math.radians(13), math.radians(10))   # PANEV, PATER, HRUDNIK


def _bod_arm(Mrig_inv, p_linka):
    return Mrig_inv @ p_linka


def _ik2(S_, T_, a, b, pole):
    v = T_ - S_
    d = max(1e-4, min(v.length, a + b - 1e-3))
    u = v.normalized()
    ca = max(-1.0, min(1.0, (a * a + d * d - b * b) / (2 * a * d)))
    p = pole - u * pole.dot(u)
    p = p.normalized() if p.length > 1e-6 else Vector((0, 0, -1))
    E = S_ + u * (a * ca) + p * (a * math.sqrt(max(0.0, 1 - ca * ca)))
    return E, S_ + u * d, v.length - (a + b)


def _baze(d, n):
    y = d.normalized()
    x = (n - y * n.dot(y)).normalized()
    z = x.cross(y)
    return Matrix((x, y, z)).transposed()


DOSAH_VAROVANI = []


def poz_figuriny(t, f=None):
    rig = R['rig']
    pb = rig.pose.bones
    p, yaw, lean = telo(t)
    Mrig = Matrix.Translation(L_KOREN + p) @ _rz(yaw + 180.0)       # kostra se dívá do -y, proto +180°
    rig.location = L_KOREN + p
    rig.rotation_euler = (0, 0, math.radians(yaw + 180.0))
    _klic_ob(rig, f, 'location', 'rotation_euler')
    Mi = Mrig.inverted()
    Mlin = Matrix.Translation(L_KOREN)                               # linka → svět
    # nohy: kotníky z kroků, koleno míří po směru svého chodidla (pól kolena se natáčí s chodidlem)
    zdvih_max = 0.0
    for st, bn in (('L', 'L'), ('R', 'R')):
        pos, fyaw, zd = chodidlo(st, t)
        zdvih_max = max(zdvih_max, zd)
        kot = Mlin @ (pos + Vector((0, 0, 0.085 + 0.065 * zd)))
        rest = _rest('IK_NOHA.' + bn)
        Rf = _rz(fyaw - yaw).to_3x3() @ Matrix.Rotation(math.radians(-14 * zd), 3, 'X')
        Marm = Matrix.Translation(Mi @ kot) @ (Rf @ rest.to_3x3()).to_4x4()
        bas = rest.inverted() @ Marm
        l, q, _ = bas.decompose()
        pb['IK_NOHA.' + bn].location = l
        pb['IK_NOHA.' + bn].rotation_quaternion = q
        _klic_ob(pb['IK_NOHA.' + bn], f, 'location', 'rotation_quaternion')
        prest = _rest('POLE_KOLENO.' + bn)
        kycel = _rest('STEHNO.' + bn).to_translation()
        dpol = prest.to_translation() - kycel
        pol = kycel + _rz(0.7 * (fyaw - yaw)).to_3x3() @ dpol
        bas = prest.inverted() @ (Matrix.Translation(pol) @ prest.to_3x3().to_4x4())
        pb['POLE_KOLENO.' + bn].location = bas.to_translation()
        _klic_ob(pb['POLE_KOLENO.' + bn], f, 'location')
    # pánev: skoro propnutá kolena, při kroku trochu níž, posun nad stojnou nohu
    pL, _, zL = chodidlo('L', t)
    pR, _, zR = chodidlo('R', t)
    stred_noh = Mi @ (Mlin @ ((pL + pR) / 2))
    vahy = Vector((stred_noh.x * 0.35, 0, 0))
    sniz = 0.010 + 0.018 * max(zL, zR) + 0.02 * lean
    pan_loc = Vector((vahy.x, -sniz, 0.02 * lean))      # lokální osy pánve: x = do strany, y = nahoru, z = dopředu
    q0 = _rot_lok('PANEV', (1, 0, 0), LEAN_MAX[0] * lean)
    q1 = _rot_lok('PATER', (1, 0, 0), LEAN_MAX[1] * lean)
    # natočení hrudníku k práci (k bodu mezi rukama)
    cilL = Mlin @ ruka('L', t)
    cilR = Mlin @ ruka('R', t)
    mezi = Mi @ ((cilL + cilR) / 2)
    tw = max(-0.5, min(0.5, math.atan2(mezi.x, -mezi.y) * 0.35)) if Vector((mezi.x, mezi.y)).length > 0.05 else 0.0
    q2 = _rot_lok('HRUDNIK', (0, 0, 1), tw) @ _rot_lok('HRUDNIK', (1, 0, 0), LEAN_MAX[2] * lean)
    for jm, loc, q in (('PANEV', pan_loc, q0), ('PATER', Vector(), q1), ('HRUDNIK', Vector(), q2)):
        pb[jm].location = loc
        pb[jm].rotation_quaternion = q
        _klic_ob(pb[jm], f, 'location', 'rotation_quaternion')
    # dopředná kinematika páteře → ramena
    root = _rest('ROOT')
    P0 = _poza('PANEV', root, _basis(pan_loc, q0))
    P1 = _poza('PATER', P0, _basis((0, 0, 0), q1))
    P2 = _poza('HRUDNIK', P1, _basis((0, 0, 0), q2))
    # hlava: pohled
    cil_oci = Mi @ (Mlin @ pohled(t))
    hl = (P2 @ (_rest('HRUDNIK').inverted() @ _rest('HLAVA'))).to_translation() + Vector((0, 0, 0.08))
    dv = cil_oci - hl
    d_hor = math.hypot(dv.x, dv.y)
    pitch = math.atan2(-dv.z, max(1e-3, d_hor))
    yaw_h = math.atan2(dv.x, -dv.y) - tw
    lean_uhel = sum(LEAN_MAX) * lean
    pitch = max(-0.3, min(0.9, pitch - lean_uhel))
    yaw_h = max(-0.9, min(0.9, yaw_h))
    for jm, podil in (('KRK', 0.45), ('HLAVA', 0.55)):
        q = _rot_lok(jm, (0, 0, 1), yaw_h * podil) @ _rot_lok(jm, (1, 0, 0), pitch * podil)
        pb[jm].rotation_quaternion = q
        _klic_ob(pb[jm], f, 'rotation_quaternion')
    # ruce: IK cíle (zápěstí) + natočení ruky podle předloktí
    for st, bn in (('L', 'L'), ('R', 'R')):
        Pr = _poza('RAMENO.' + bn, P2, _basis())
        Sh = (Pr @ (_rest('RAMENO.' + bn).inverted() @ _rest('PAZE.' + bn))).to_translation()
        dlan = Mi @ (Mlin @ ruka(st, t))
        pole = _rest('POLE_LOKET.' + bn).to_translation()
        a_, b_ = R['paze_' + bn], R['predlokti_' + bn]
        # zápěstí je o kus za kontaktním bodem dlaně (směrem k rameni)
        smer = (dlan - Sh)
        W = dlan - smer.normalized() * 0.075 if smer.length > 0.1 else dlan
        E, W2, prebytek = _ik2(Sh, W, a_, b_, pole - Sh)
        if prebytek > 0.04 and f is not None:
            DOSAH_VAROVANI.append((round(t, 2), st, round(prebytek, 3)))
        # klidové hodnoty pro natočení
        S0 = _rest('PAZE.' + bn).to_translation()
        E0 = _rest('PREDLOKTI.' + bn).to_translation()
        W0 = _rest('RUKA.' + bn).to_translation()
        B0 = _baze(W0 - E0, (E0 - S0).cross(W0 - E0))
        n1 = (E - Sh).cross(W2 - E)
        if n1.length < 1e-6:
            n1 = (E0 - S0).cross(W0 - E0)
        B1 = _baze(W2 - E, n1)
        Rf0 = _rest('PREDLOKTI.' + bn).to_3x3()
        Rh0 = _rest('RUKA.' + bn).to_3x3()
        Rf1 = B1 @ B0.transposed() @ Rf0
        Rh1 = Rf1 @ Rf0.inverted() @ Rh0
        # lehké ohnutí zápěstí dolů k předmětu
        Rh1 = Matrix.Rotation(0.0, 3, 'X') @ Rh1
        rest = _rest('IK_RUKA.' + bn)
        Marm = Matrix.Translation(W) @ Rh1.to_4x4()
        bas = rest.inverted() @ Marm
        l, q, _ = bas.decompose()
        kl = 'IK_RUKA.' + bn
        if kl in _QPOSL:
            q.make_compatible(_QPOSL[kl])
        _QPOSL[kl] = q.copy()
        pb[kl].location = l
        pb[kl].rotation_quaternion = q
        _klic_ob(pb[kl], f, 'location', 'rotation_quaternion')


# ---------------------------------------------------------------- render
def nastav_render(a, vzorky, procenta):
    ps.nastav_render(a.engine, vzorky, '1920x1080', procenta)
    sc = bpy.context.scene
    if getattr(a, 'rozmazani', 0) > 0:
        # jemné rozmazání pohybu, ať rychlé ruce a podnosy nejsou trhané (jen finál)
        try:
            sc.render.use_motion_blur = True
            sc.render.motion_blur_shutter = a.rozmazani
            sc.eevee.motion_blur_steps = 1
        except Exception as e:
            print('[klip4] rozmazání pohybu nejde:', e)


def kamera_klic(t, f=None):
    loc, cil, lens = kamera(t)
    if S.get('detail'):
        loc, cil, lens = Vector((-1.9, -2.6, 1.25)), Vector((-0.62, -0.55, 0.85)), 30.0
    cam = svet.kamera_obj()
    cd = cam.data
    cd.sensor_width = 36
    cd.lens = lens
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 8.0
    cd.dof.focus_distance = (cil - loc).length
    svet.umisti_kameru(cam, L_KOREN + loc, L_KOREN + cil)
    if f is not None:
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
        cd.keyframe_insert('lens', frame=f)
        cd.dof.keyframe_insert('focus_distance', frame=f)
    return cam


def _krivky(ob):
    ad = ob.animation_data
    if not ad or not ad.action:
        return []
    fcs = []
    try:
        fcs = list(ad.action.fcurves)
    except Exception:
        fcs = []
    if not fcs:
        try:
            for lay in ad.action.layers:
                for st in lay.strips:
                    for cb in st.channelbags:
                        fcs += list(cb.fcurves)
        except Exception:
            pass
    return fcs


def _konstantni(ob):
    for fc in _krivky(ob):
        for kp in fc.keyframe_points:
            kp.interpolation = 'CONSTANT'


def zapec(f0, f1):
    sc = bpy.context.scene
    t0 = time.time()
    for f in range(f0, f1 + 1):
        t = (f - 1) / FPS
        stav(t, f)
        kamera_klic(t, f)
    sc.frame_start, sc.frame_end = f0, f1
    # číslice, tečka ustálení a kontrolka se přepínají skokem (i v mezisnímcích rozmazání pohybu)
    L = S['L']
    skokove = [L['led'], L['ustaleno']] + [ob for d in L['segmenty'] for ob in d.values()]
    for ob in skokove:
        _konstantni(ob)
        # přepnutí o půl snímku dřív: padne mimo okno závěrky (f ± 0,175), rozmazání pohybu nesmíchá dvě hodnoty
        for fc in _krivky(ob):
            for kp in fc.keyframe_points:
                kp.co.x -= 0.5
                kp.handle_left.x -= 0.5
                kp.handle_right.x -= 0.5
            fc.update()
    print('[klip4] zapečeno %d snímků za %.1f s' % (f1 - f0 + 1, time.time() - t0))
    if DOSAH_VAROVANI:
        print('[klip4] ruka nedosáhne (t, strana, m):', DOSAH_VAROVANI[:40])


def kontrola():
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    for k, d in enumerate(PODNOSY):
        c = c_k(k)
        print('[klip4] podnos %d (%s): vytahuje %.2f, brána %.2f–%.2f, čtečka %.2f, kamera %.2f, talíř nad košem %.2f, '
              'zbytky dopadnou %.2f, displej %d g %.2f, ustáleno %.2f, talíř zpět %.2f' % (
                  k + 1, d['nazev'], c + F_VEN[0], c + F_PRUCHOD[0], c + F_PRUCHOD[1], _cas_x(k, ST_X - 0.185 + 0.03),
                  _cas_x(k, ST_X - TALIR.x), c + F_NAD_KOS[1], c + F_ODPAD[1], d['gramy'], c + F_VAHA[1], c + F_USTALENO,
                  c + F_ZPET[1]))
    for f in (1, 60, 120, 180, N_SNIMKU):
        sc.frame_set(f)
        bpy.context.view_layer.update()
        cam = sc.camera
        body = {'vozik_levy_okraj': VOZIK + Vector((-0.31, 0, 1.0)), 'vozik_otvor': VOZIK + Vector((0.31, 0, 1.0)),
                'brana': Vector((ST_X, 0, 1.55)), 'kos': KOS + Vector((0, 0, 0.6)), 'displej': SLOUP + Vector((0, -0.03, 1.06)),
                'stul_konec': Vector((STUL_X + 0.65, 0, 0.9)), 'figura_hlava': telo((f - 1) / FPS)[0] + Vector((0, 0, 1.65))}
        out = {}
        for jm, b in body.items():
            pr = world_to_camera_view(sc, cam, L_KOREN + b)
            out[jm] = (int(pr.x * 1920), int((1 - pr.y) * 1080))
        print('[klip4] snímek %d:' % f, out)
    _kontrola_hlavy()


def _kontrola_hlavy():
    """Nejmenší vůle hlavy figuríny (vrcholy SESTRA_TELO a SESTRA_VLASY nad 1,35 m) od brány, čtečky a kamery
    po celém klipu. Má vyjít aspoň 3 cm (po úpravě konzolové brány 4,5 cm)."""
    from mathutils.bvhtree import BVHTree
    sc = bpy.context.scene

    def sit(ob, dg):
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        v = [ev.matrix_world @ x.co for x in me.vertices]
        p = [tuple(pl.vertices) for pl in me.polygons]
        ev.to_mesh_clear()
        return v, p
    sc.frame_set(1)
    dg = bpy.context.evaluated_depsgraph_get()
    brana = {ob.name: BVHTree.FromPolygons(*sit(ob, dg)) for ob in bpy.data.objects
             if ob.type == 'MESH' and ob.name.startswith(('brana_', 'ctecka_', 'kamera_'))}
    nej = (9.0, 0, '')
    for f in range(1, N_SNIMKU + 1):
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        hl = []
        for jm in ('SESTRA_TELO', 'SESTRA_VLASY'):
            ob = bpy.data.objects.get(jm)
            if ob:
                hl += [x for x in sit(ob, dg)[0] if x.z > 1.35]
        for jm, b in brana.items():
            for x in hl[::3]:
                r = b.find_nearest(x)
                if r[0] is not None and r[3] < nej[0]:
                    nej = (r[3], f, jm)
    print('[klip4] nejmenší vůle hlavy od brány %.3f m (snímek %d, %s)' % nej)


def _ffmpeg_video(adr, mp4, crf=20, sirka=None):
    ff = ps.najdi_ffmpeg()
    if not ff:
        ps.bez_ffmpeg(adr)
        return False
    vf = 'scale=out_range=tv,format=yuv420p'
    if sirka:
        vf = 'scale=%d:-2:out_range=tv,format=yuv420p' % sirka
    subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(adr, 'f_%04d.jpg'),
                    '-vf', vf, '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf),
                    # jeden GOP na celý klip: bez klíčového snímku uvnitř stojícího konce (jinak cukne kvalita v 8,3 s)
                    '-g', '300', '-sc_threshold', '0',
                    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4], check=True)
    print('[klip4] video %s  %d kB' % (mp4, os.path.getsize(mp4) // 1024))


def main():
    global PRACE
    a = argumenty()
    PRACE = ps.prace(NAZEV, a.prace)
    if a.blend:                       # scéna jako finál v MEDIA: 64 vzorků, rozmazání pohybu 0,35
        a.final, a.nahled, a.animatik, a.kontrola, a.jen_snimky = True, False, False, False, ''
        a.vzorky = a.vzorky or 64
    t0 = time.time()
    postav_scenu(a)
    S['detail'] = a.detail
    sc = bpy.context.scene
    if a.rozmazani < 0:
        a.rozmazani = 0.35 if a.final else 0.0
    if a.final:
        vz, pr = (a.vzorky or 64), (a.procenta or 100)  # finál v media se renderoval se 64 vzorky
    elif a.animatik:
        vz, pr = (a.vzorky or 12), (a.procenta or 50)
    else:
        vz, pr = (a.vzorky or 64), (a.procenta or 50)
    nastav_render(a, vz, pr)
    f1 = a.do or N_SNIMKU
    zapec(1, f1 if (a.animatik or a.final or a.kontrola or a.jen_snimky) else N_SNIMKU)
    print('[klip4] stavba %.1f s' % (time.time() - t0))
    if a.blend:                       # celý děj je v klíčích (podnosy, figurína, displej, kamera), bez renderu
        ps.uloz_scenu(ps.cesta_blendu(a.blend, NAZEV), NAZEV, 1, f1, kvalita=95)
        return
    if a.kontrola:
        kontrola()
        return
    os.makedirs(PRACE, exist_ok=True)
    if a.jen_snimky:
        adr = a.vystup or os.path.join(PRACE, 'snimky')
        os.makedirs(adr, exist_ok=True)
        for f in [int(x) for x in a.jen_snimky.split(',')]:
            ps.render_still(os.path.join(adr, 's_%04d.jpg' % f), f=f)
        return
    if a.nahled:
        sc.frame_set(N_SNIMKU)
        cesta = os.path.join(PRACE, 'nahled-posledni.jpg')
        ps.render_still(cesta, f=N_SNIMKU)
        cil = os.path.join(TU, 'nahled-4.jpg')
        if pr == 50:
            shutil.copyfile(cesta, cil)
        else:
            ps.zmensi(cesta, cil, 960, 540, 90)
        print('[klip4] náhled', cil)
        return
    if a.animatik or a.final:
        adr = a.vystup or os.path.join(PRACE, 'final' if a.final else 'animatik')
        shutil.rmtree(adr, ignore_errors=True)
        os.makedirs(adr, exist_ok=True)
        sc.frame_start, sc.frame_end = a.od, f1
        sc.render.filepath = os.path.join(adr, 'f_####')
        sc.render.image_settings.quality = 95 if a.final else 88
        t1 = time.time()
        if a.final:
            # kontrolní stilly hned na začátku (ať se dá posoudit, než doběhne celý klip): figurína zepředu a poslední snímek
            for fk in (42, f1):
                ps.render_still(os.path.join(adr + '-kontrola', 'kontrola_%04d.jpg' % fk), f=fk)
            sc.render.filepath = os.path.join(adr, 'f_####')
        bpy.ops.render.render(animation=True)
        print('[klip4] render %d snímků %.1f s' % (f1 - a.od + 1, time.time() - t1))
        if a.final:
            mp4 = os.path.join(MEDIA, NAZEV + '.mp4')
            _ffmpeg_video(adr, mp4, crf=20)
            posl = os.path.join(adr, 'f_%04d.jpg' % f1)
            # poslední snímek jako .jpg (kvalita 90) a náhled 960 × 540
            ps.zmensi(posl, os.path.join(MEDIA, NAZEV + '.jpg'), 1920, 1080, 90)
            ps.zmensi(posl, os.path.join(TU, 'nahled-4.jpg'), 960, 540, 90)
            print('[klip4] jpg', os.path.join(MEDIA, NAZEV + '.jpg'), 'náhled', os.path.join(TU, 'nahled-4.jpg'))
        else:
            _ffmpeg_video(adr, os.path.join(PRACE, 'animatik.mp4'), crf=23)


if __name__ == '__main__':
    main()
