# -*- coding: utf-8 -*-
"""
Dosyta · příběh, klip 6 „myčka“ (slajd 8, volitelný), 3 s.

Kuchyně z Ondrova světa (svet.postav_kuchyni), u její pravé obložené stěny pásová myčka v nerezu
(tunel s ústím v nerezovém rámečku a průsvitným závěsem z PVC pásků, předmytí se sprchovou rampou,
dva pryžové pásy na podnosy, vstupní stůl). Kamera je zepředu zleva pod úhlem ~58° k pásu, takže čelo tunelu
s otvorem a závěsem je vidět, ne jen hranou. Podnos po stanici (talíř se šmouhami, prázdná miska, příbor, BEZ VÍKA)
jede po pásu pod rampou a na konci podjede pravým lemem pod závěs do tunelu. Voda (řídké průsvitné pruhy, mezi nimi
nic, žádný závoj) dopadne na samorozpouštěcí lísteček: papír zvlhne a zešedne (prosvítá podnos), zvlní se, ztenčí,
rozpadne se na drobné kousky a pěnu a zmizí. Zůstane trocha pěny a o něco lesklejší mokré místo.
Matně, žádná záře, žádný text. Levá třetina obrazu (x < 640) je klidná: bílý obklad stěny a světlé pásy.

Děj po sekundách:
  0,00–0,10  klid: podnos stojí na pásu, vpravo za ním ústí myčky se závěsem, nad ním sprchová rampa, lísteček vpravo vpředu
  0,10–2,05  pás veze podnos 22 cm k závěsu (ease in/out), kamera ho doprovází (ústí se zprava blíží), objektiv 40 → 44 mm
  0,15       rampa se otevře, vějíře vody dopadnou na podnos kolem 0,29 s, odstřikují drobné kapky, podnos vlhne
  0,47–0,96  linie vody přejede přes lísteček zepředu dozadu: papír zvlhne, zešedne (prosvítá podnos) a zvlní se
  0,65–1,60  lísteček se ztenčuje, děravý se rozpadá na drobné kousky a pěnu, kousky se rozplývají
  1,80–1,95  rampa se zavře, voda plynule zeslábne a poslední dopadne do 1,95 s
  1,95–2,30  bublinky praskají, zůstane trocha pěny na místě lístečku a kapky na mokrém podnosu
  2,05       pravý lem podnosu je 1,5 cm pod závěsem (v tunelu), talíř 4 cm před ním
  2,30–3,00  vše stojí (poslední snímek = .jpg)

Spuštění (vždy přes frontu GPU):
  node C:/hackathon-research/hack-jak-brno-2026/nastroje/gpu-fronta.mjs -- "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b -P podklady/3d/pribeh/pribeh_6_mycka.py -- --nahled
  … -- --animatik        celý klip 960 × 540, málo vzorků → vyroba/3d/pribeh/klip6/animatik.mp4
  … -- --final           1920 × 1080 → prezentace/v3/media/pribeh-6-mycka.mp4 + .jpg, podklady/3d/pribeh/nahled-6.jpg
Další volby: --snimky 1,45,90 (jen tyto snímky do klip6/test), --vzorky N, --blend soubor.blend, --engine CYCLES.
svet.py se jen importuje, nic se v něm nemění.
"""
import bpy
import bmesh
import math
import os
import sys
import random
import time
import shutil
import subprocess
import argparse
from types import SimpleNamespace
from mathutils import Vector, Matrix, Euler, noise

sys.dont_write_bytecode = True     # import svet nesmí zakládat __pycache__ ve složce světa
TU = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(TU, '..', '..', '..'))
SVET3D = os.path.join(REPO, 'podklady', '3d', 'svet')
if SVET3D not in sys.path:
    sys.path.insert(0, SVET3D)
import svet  # noqa: E402

MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')
PRACE = r'C:\hackathon-research\hack-jak-brno-2026\vyroba\3d\pribeh\klip6'
NAZEV = 'pribeh-6-mycka'
FPS = 30
SEKUNDY = 3.0
N_SNIMKU = int(round(SEKUNDY * FPS))

# ---------------------------------------------------------------- rozvržení (metry, souřadnice myčky)
# Počátek = podlaha pod středem ústí tunelu, pás vede podél +x do tunelu, obsluha stojí na straně -y.
MYCKA_POLOHA = (4.47, -1.6, 0.0)    # v kuchyni u pravé obložené stěny (zády ke stěně, pás vede podél stěny)
MYCKA_ROT = -90.0
TUNEL_DELKA = 1.6
TUNEL_Y = 0.43                      # polovina hloubky tělesa
OTVOR_Y, OTVOR_Z0, OTVOR_Z1 = 0.33, 0.80, 1.32
PAS_Z = 0.86                        # horní plocha pryžových pásů = spodek podnosu
PAS_X0 = -1.45                      # začátek pásu (za ním vstupní stůl), mimo záběr
X_RAMPA = -0.16                     # sprchová rampa (linie dopadu vody); děj posunutý o 12 cm k ústí tunelu
Z_TRYSKA = 1.205
Z_RAMPA = 1.23
TRYSKY_Y = [-0.27 + i * 0.0675 for i in range(9)]
PODNOS_X0, PODNOS_DX = -0.39, 0.22  # na konci podjede pravý lem podnosu (z 0,882) 1,5 cm pod závěs (spodek pásků z 0,885)
T_JIZDA = (0.10, 2.05)
T_VODA = (0.15, 1.80)               # rampa otevřena / zavřena
V0_VODY = 1.6                       # m/s z trysky
G = 9.81

# podnos (lokální souřadnice podnosu, stejné jako svet.podnos)
ZT = 0.0075                         # dno prohlubně
TALIR_XY = (0.045, -0.004)          # talíř posunutý o 2 cm doleva, ať se lísteček vejde na dno do rohu
LISTEK_XY, LISTEK_ROT = (0.182, -0.135), -6.0
LISTEK_A, LISTEK_B = 0.035, 0.0225  # poloviny rozměrů lístečku (jako svet.listek)

# kamera (souřadnice myčky, platí pro konečnou polohu podnosu): doprovází podnos po pásu (SLED = podíl jeho jízdy),
# takže podnos zůstává v pravých dvou třetinách a zleva je klidná stěna s obkladem; k tomu jemný nájezd objektivu
# Kamera je zepředu zleva pod úhlem ~58° k pásu (dřív ~75°): čelo tunelu s otvorem, závěsem a nerezovým rámečkem
# není vidět jen hranou, ústí myčky se čte a podnos do něj na konci podjede.
KAM_A = dict(loc=(-0.976, -1.062, 1.57), cil=(-0.25, 0.1, 0.96), lens=40.0)
KAM_B = dict(loc=(-0.976, -1.062, 1.57), cil=(-0.25, 0.1, 0.96), lens=44.0)
T_KAMERA = (0.0, 2.3)
SLED = 1.0
FSTOP = 5.0

S = {}                              # odkazy na objekty a předpočítané věci


def argumenty():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(prog='pribeh_6_mycka.py')
    p.add_argument('--nahled', action='store_true', help='poslední snímek 960 × 540 → podklady/3d/pribeh/nahled-6.jpg')
    p.add_argument('--animatik', action='store_true', help='celý klip 960 × 540, málo vzorků → klip6/animatik.mp4')
    p.add_argument('--final', action='store_true', help='celý klip 1920 × 1080 → media/pribeh-6-mycka.mp4 + .jpg')
    p.add_argument('--snimky', default='', help='jen tyto snímky (1–90), např. 1,30,60,90, do klip6/test')
    p.add_argument('--vzorky', type=int, default=0)
    p.add_argument('--procenta', type=int, default=0)
    p.add_argument('--engine', default='EEVEE', choices=['EEVEE', 'CYCLES'])
    p.add_argument('--blend', default='')
    p.add_argument('--bez-renderu', action='store_true')
    p.add_argument('--kamery', default='', help='zkouška kamer: "lx,ly,lz,cx,cy,cz,lens;…" (souřadnice myčky), snímek --snimek')
    p.add_argument('--snimek', type=int, default=0, help='pro --kamery: který snímek (výchozí poslední)')
    return p.parse_args(argv)


# ---------------------------------------------------------------- pomůcky
def smooth(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def faze(t, a, b):
    return svet.faze(t, a, b)


def poloha_podnosu(t):
    return PODNOS_X0 + PODNOS_DX * faze(t, *T_JIZDA)


def _doba_padu(vyska):
    return (-V0_VODY + math.sqrt(V0_VODY ** 2 + 2 * G * max(vyska, 0.0))) / G


T_DOPAD0 = T_VODA[0] + _doba_padu(Z_TRYSKA - PAS_Z - ZT)
T_DOPAD1 = T_VODA[1] + _doba_padu(Z_TRYSKA - PAS_Z - ZT)


def _tabulka_jizdy():
    """Inverze jízdy: kdy přejede linie rampy přes bod podnosu s lokálním x."""
    kroky = [(i / 600.0, poloha_podnosu(i / 600.0)) for i in range(int(SEKUNDY * 600) + 1)]
    S['jizda'] = kroky


def t_linie(xl):
    """Čas, kdy bod podnosu (lokální x) projede pod linií vody (bez ohledu na to, jestli voda teče)."""
    cil = X_RAMPA - xl
    kroky = S['jizda']
    if kroky[0][1] >= cil:
        return -1.0
    for (t0, x0), (t1, x1) in zip(kroky, kroky[1:]):
        if x1 >= cil:
            return t0 + (t1 - t0) * (cil - x0) / max(1e-9, x1 - x0)
    return 1e9


def t_mokro(xl):
    """Kdy na bod podnosu (lokální x) dopadne voda: linie rampy přes něj přejede, když voda teče;
    co bylo za linií už na začátku, zmokne rozlitou vodou s malým zpožděním."""
    tl = t_linie(xl)
    if tl < T_DOPAD0:
        return T_DOPAD0 + max(0.0, poloha_podnosu(T_DOPAD0) + xl - X_RAMPA) / 0.25
    if tl > T_DOPAD1:
        return 1e9
    return tl


def vyska_povrchu(xl, yl):
    """Výška horní plochy podnosu (nad jeho spodkem) v bodě (xl, yl), None = mimo podnos."""
    if abs(xl) > 0.235 or abs(yl) > 0.175:
        return None
    if abs(xl) > 0.222 or abs(yl) > 0.162:
        return 0.022
    r = math.hypot(xl - TALIR_XY[0], yl - TALIR_XY[1])
    if r < 0.131:
        prof = [(0, 0.002), (0.082, 0.002), (0.092, 0.005), (0.100, 0.014), (0.110, 0.020), (0.124, 0.024), (0.131, 0.026)]
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            if r <= r1:
                return ZT + z0 + (z1 - z0) * (r - r0) / (r1 - r0) + 0.0022
    if math.hypot(xl + 0.165, yl - 0.088) < 0.062:
        return ZT + 0.006
    if abs(xl + 0.165) < 0.0475 and abs(yl + 0.098) < 0.0375:
        return ZT + 0.006
    if abs(xl + 0.093) < 0.005:
        return 0.018
    if abs(yl - 0.146) < 0.018 and -0.09 < xl < 0.1:
        return 0.025
    return ZT


def listek_do_podnosu(vx, vy):
    a = math.radians(LISTEK_ROT)
    return (LISTEK_XY[0] + vx * math.cos(a) - vy * math.sin(a), LISTEK_XY[1] + vx * math.sin(a) + vy * math.cos(a))


# ---------------------------------------------------------------- materiály navíc
def _render_metoda(m, metoda):
    for atr, hod in (('surface_render_method', metoda), ('blend_method', 'HASHED' if metoda == 'DITHERED' else 'BLEND')):
        try:
            setattr(m, atr, hod)
        except Exception:
            pass
    for atr, hod in (('use_backface_culling', False), ('use_transparent_shadow', True)):
        try:
            setattr(m, atr, hod)
        except Exception:
            pass


def _alfa(m, a):
    nt, bsdf = svet._strom(m)
    bsdf.inputs['Alpha'].default_value = a


def obrazek_listku():
    """Textura lístečku: bílý papír a čárový kód jako svet.listek (seed 7), žádné čitelné údaje.
    Nejužší pruh je 1,2 mm (svet 0,8 mm) a inkoust tmavší, ať je kód čitelný i z dálky (lísteček má v obraze ~140 px)."""
    W, H = 420, 270
    img = bpy.data.images.new('listek_rozpustny_tex', W, H, alpha=False)
    px = [1.0] * (W * H * 4)
    rnd = random.Random(7)
    pruhy, x = [], -0.024
    while x < 0.024:
        w = rnd.choice((0.0012, 0.0012, 0.0016, 0.0024))
        pruhy.append((x, x + w))
        x += w + rnd.choice((0.0009, 0.0012, 0.0018))
    inkoust = 0x1c / 255.0
    y0, y1 = -0.006 - 0.009, -0.006 + 0.009
    for j in range(H):
        yy = -LISTEK_B + (j + 0.5) / H * 2 * LISTEK_B
        if not (y0 <= yy <= y1):
            continue
        for i in range(W):
            xx = -LISTEK_A + (i + 0.5) / W * 2 * LISTEK_A
            if any(a <= xx <= b for a, b in pruhy):
                k = (j * W + i) * 4
                px[k] = px[k + 1] = px[k + 2] = inkoust
    img.pixels.foreach_set(px)
    img.update()
    try:
        img.pack()
    except Exception:
        pass
    return img


def material_listku(M):
    m = svet.material('listek_rozpustny', '#ffffff', 0.8)
    nt, bsdf = svet._strom(m)
    uv = nt.nodes.new('ShaderNodeUVMap')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = obrazek_listku()
    tex.interpolation = 'Linear'
    tex.extension = 'EXTEND'
    nt.links.new(uv.outputs['UV'], tex.inputs['Vector'])
    a_m = nt.nodes.new('ShaderNodeAttribute')
    a_m.attribute_name = 'mokro'
    a_r = nt.nodes.new('ShaderNodeAttribute')
    a_r.attribute_name = 'rozpad'
    # mokrý papír zešedne a prosvítá jím modrošedý podnos, inkoust se rozpije
    mok = nt.nodes.new('ShaderNodeMixRGB')
    mok.blend_type = 'MIX'
    mok.inputs['Fac'].default_value = 0.58
    nt.links.new(tex.outputs['Color'], mok.inputs['Color1'])
    mok.inputs['Color2'].default_value = svet.lin('#a7b6c6')
    mix = nt.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MIX'
    nt.links.new(a_m.outputs['Fac'], mix.inputs['Fac'])
    nt.links.new(tex.outputs['Color'], mix.inputs['Color1'])
    nt.links.new(mok.outputs['Color'], mix.inputs['Color2'])
    nt.links.new(mix.outputs['Color'], bsdf.inputs['Base Color'])
    dr = nt.nodes.new('ShaderNodeMapRange')
    dr.inputs['To Min'].default_value = 0.8
    dr.inputs['To Max'].default_value = 0.46
    nt.links.new(a_m.outputs['Fac'], dr.inputs['Value'])
    nt.links.new(dr.outputs['Result'], bsdf.inputs['Roughness'])
    # rozpad: šum na papíře (UV, ať díry drží na papíře) proti postupu rozpadu z atributu
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (2 * LISTEK_A * 330, 2 * LISTEK_B * 330, 1.0)
    nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 1.0
    nz.inputs['Detail'].default_value = 4.0
    nz.inputs['Roughness'].default_value = 0.62
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    rng = nt.nodes.new('ShaderNodeMapRange')
    rng.inputs['From Min'].default_value = 0.33
    rng.inputs['From Max'].default_value = 0.67
    rng.inputs['To Min'].default_value = 0.03
    rng.inputs['To Max'].default_value = 1.0
    rng.clamp = True
    nt.links.new(nz.outputs['Fac'], rng.inputs['Value'])
    gt = nt.nodes.new('ShaderNodeMath')
    gt.operation = 'GREATER_THAN'
    nt.links.new(rng.outputs['Result'], gt.inputs[0])
    nt.links.new(a_r.outputs['Fac'], gt.inputs[1])
    nt.links.new(gt.outputs['Value'], bsdf.inputs['Alpha'])
    _render_metoda(m, 'DITHERED')
    return m


def material_pasu():
    """Pryžový pás s jemným příčným žebrováním, které jede s pásem (posun mapování za snímek)."""
    m = svet.material('mycka_pas', '#abb1b6', 0.75, lesk=0.25)
    nt, bsdf = svet._strom(m)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    vl = nt.nodes.new('ShaderNodeTexWave')
    vl.wave_type = 'BANDS'
    vl.bands_direction = 'X'
    vl.inputs['Scale'].default_value = 40.0
    nt.links.new(mp.outputs['Vector'], vl.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB')
    # světlejší pás a menší kontrast žebrování: levá třetina dole klidnější a ne šedivá
    cr.color_ramp.elements[0].color = svet.lin('#a3aaaf')
    cr.color_ramp.elements[1].color = svet.lin('#b3b9bd')
    nt.links.new(vl.outputs['Fac'], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], bsdf.inputs['Base Color'])
    S['pas_mapping'] = mp
    return m


def material_vody():
    """Vějíř vody z trysky: řídké průsvitné pruhy padající vody běží dolů (čas v uzlu Value), mezi pruhy nic,
    takže voda není závoj a talíř i podnos jsou pod ní vidět ve svých barvách. Specular nízko: pod ostrým úhlem
    pohledu Fresnel jinak odráží bílé okolí a voda by se četla jako mlha nebo matné sklo."""
    m = svet.material('mycka_voda_clona', '#c9d9e3', 0.06, lesk=0.25)
    nt, bsdf = svet._strom(m)
    uv = nt.nodes.new('ShaderNodeUVMap')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(uv.outputs['UV'], sep.inputs['Vector'])
    cas = nt.nodes.new('ShaderNodeValue')
    cas.outputs[0].default_value = 0.0
    S['voda_cas'] = cas
    # v (svisle) posunuté časem, u (napříč vějířem) jemně
    sub = nt.nodes.new('ShaderNodeMath')
    sub.operation = 'SUBTRACT'
    nt.links.new(sep.outputs['Y'], sub.inputs[0])
    nt.links.new(cas.outputs[0], sub.inputs[1])
    cmb = nt.nodes.new('ShaderNodeCombineXYZ')
    mu = nt.nodes.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    mu.inputs[1].default_value = 26.0
    nt.links.new(sep.outputs['X'], mu.inputs[0])
    mv = nt.nodes.new('ShaderNodeMath')
    mv.operation = 'MULTIPLY'
    mv.inputs[1].default_value = 2.2
    nt.links.new(sub.outputs[0], mv.inputs[0])
    nt.links.new(mu.outputs[0], cmb.inputs['X'])
    nt.links.new(mv.outputs[0], cmb.inputs['Y'])
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 1.0
    nz.inputs['Detail'].default_value = 3.0
    nt.links.new(cmb.outputs['Vector'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].position = 0.52
    cr.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1)
    cr.color_ramp.elements[1].position = 0.66
    cr.color_ramp.elements[1].color = (0.4, 0.4, 0.4, 1)
    nt.links.new(nz.outputs['Fac'], cr.inputs['Fac'])
    # okraje vějíře řidší: 1 - |2u - 1|^2
    a1 = nt.nodes.new('ShaderNodeMath')
    a1.operation = 'MULTIPLY_ADD'
    a1.inputs[1].default_value = 2.0
    a1.inputs[2].default_value = -1.0
    nt.links.new(sep.outputs['X'], a1.inputs[0])
    a2 = nt.nodes.new('ShaderNodeMath')
    a2.operation = 'POWER'
    a2.inputs[1].default_value = 2.0
    ab = nt.nodes.new('ShaderNodeMath')
    ab.operation = 'ABSOLUTE'
    nt.links.new(a1.outputs[0], ab.inputs[0])
    nt.links.new(ab.outputs[0], a2.inputs[0])
    a3 = nt.nodes.new('ShaderNodeMath')
    a3.operation = 'SUBTRACT'
    a3.inputs[0].default_value = 1.0
    nt.links.new(a2.outputs[0], a3.inputs[1])
    a4 = nt.nodes.new('ShaderNodeMath')
    a4.operation = 'MULTIPLY'
    a4.use_clamp = True
    nt.links.new(cr.outputs['Color'], a4.inputs[0])
    nt.links.new(a3.outputs[0], a4.inputs[1])
    # po zavření rampy voda plynule zeslábne (1 → 0 mezi T_VODA[1] a T_DOPAD1), konec vody není skok
    sila = nt.nodes.new('ShaderNodeValue')
    sila.outputs[0].default_value = 1.0
    S['voda_sila'] = sila
    a5 = nt.nodes.new('ShaderNodeMath')
    a5.operation = 'MULTIPLY'
    a5.use_clamp = True
    nt.links.new(a4.outputs[0], a5.inputs[0])
    nt.links.new(sila.outputs[0], a5.inputs[1])
    nt.links.new(a5.outputs[0], bsdf.inputs['Alpha'])
    _render_metoda(m, 'BLENDED')
    try:
        m.use_transparency_overlap = True
    except Exception:
        pass
    return m


def materialy_mycky(M):
    # světlejší broušený nerez na velké plochy myčky (méně zrcadlí tmavší okolí)
    M['mycka_nerez'] = svet.material('mycka_nerez', '#d9dde0', 0.4, kov=0.72)
    M['mycka_nerez_mat'] = svet.material('mycka_nerez_mat', '#dde0e2', 0.5, kov=0.6)
    # bočnice pásu a rampa: broušený nerez s měkkým odleskem jako Ondrovy vozíky
    M['mycka_nerez_lesk'] = svet.material('mycka_nerez_lesk', '#d9dde0', 0.25, kov=0.72)
    # rámeček ústí: viditelně nerezový, ať se otvor tunelu čte
    M['mycka_ram'] = svet.material('mycka_ram', '#b5bcc2', 0.3, kov=0.85)
    # závěs z pásků: průsvitné PVC (podnos pod ním vjíždí do tunelu a je přes něj vidět)
    M['zaves'] = svet.material('mycka_zaves', '#c3d0d9', 0.25, lesk=0.4)
    _alfa(M['zaves'], 0.42)
    _render_metoda(M['zaves'], 'DITHERED')
    # vnitřek tunelu tmavší než čelo, ať má otvor hloubku a závěs se proti němu čte jako pásky
    M['mycka_vnitrek'] = svet.material('mycka_vnitrek', '#8e979d', 0.45, kov=0.6)
    M['pas'] = material_pasu()
    M['voda_clona'] = material_vody()
    M['voda'] = svet.material('mycka_voda', '#e3eef4', 0.05, lesk=0.5)
    _alfa(M['voda'], 0.3)
    _render_metoda(M['voda'], 'BLENDED')
    # pěna: bublinka je uprostřed průhledná a na okraji světlá (Layer Weight → alfa), matně, bez záře
    M['pena'] = svet.material('mycka_pena', '#eef3f6', 0.14, lesk=0.5)
    nt, bsdf = svet._strom(M['pena'])
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.3
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = (0.07, 0.07, 0.07, 1)
    cr.color_ramp.elements[1].position = 0.6          # viditelnější okraj bublinky
    cr.color_ramp.elements[1].color = (0.9, 0.9, 0.9, 1)
    nt.links.new(lw.outputs['Facing'], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], bsdf.inputs['Alpha'])
    _render_metoda(M['pena'], 'DITHERED')
    try:
        M['pena'].use_backface_culling = True
    except Exception:
        pass
    M['papir_mokry'] = svet.material('mycka_papir_mokry', '#e3e5e4', 0.55)
    _render_metoda(M['papir_mokry'], 'DITHERED')
    M['podnos_mokry'] = svet.material('mycka_podnos_mokry', '#5f7a97', 0.5, lesk=0.4)
    # mokré místo po lístečku: o 0,1 lesklejší než mokrý podnos (drsnost se nastavuje v stav())
    M['podnos_misto'] = svet.material('mycka_podnos_misto', '#5c7794', 0.4, lesk=0.45)
    M['listek_rozpustny'] = material_listku(M)


# ---------------------------------------------------------------- stavba myčky
def postav_mycku(kol, r, M):
    nerez, mat = M['mycka_nerez'], M['mycka_nerez_mat']
    kv = svet.kvadr
    L, yv = TUNEL_DELKA, TUNEL_Y
    # --- tunel: spodní skříň, horní těleso, čelo s ústím
    kv('mycka_skrin', (L, 2 * yv, 0.6), (L / 2, 0, 0.47), nerez, kol, r, zkoseni=0.006)
    kv('mycka_sokl', (L - 0.08, 2 * yv - 0.08, 0.12), (L / 2, 0, 0.1), mat, kol, r)
    for x in (0.06, L - 0.06):
        for y in (-yv + 0.06, yv - 0.06):
            svet.valec('mycka_noha', 0.024, 0.06, (x, y, 0.0), mat, kol, r, seg=16)
    kv('mycka_predni', (L, 0.02, 1.01), (L / 2, -yv + 0.01, 1.275), nerez, kol, r, zkoseni=0.004)
    kv('mycka_zadni', (L, 0.02, 1.01), (L / 2, yv - 0.01, 1.275), nerez, kol, r, zkoseni=0.004)
    kv('mycka_strecha', (L + 0.02, 2 * yv + 0.02, 0.035), (L / 2, 0, 1.78), nerez, kol, r, zkoseni=0.01)
    kv('mycka_celo_horni', (0.02, 2 * yv, 1.78 - OTVOR_Z1), (0.01, 0, (1.78 + OTVOR_Z1) / 2), nerez, kol, r, zkoseni=0.004)
    for s in (-1, 1):
        kv('mycka_celo_bok', (0.02, yv - OTVOR_Y, OTVOR_Z1 - 0.77), (0.01, s * (OTVOR_Y + yv) / 2, (OTVOR_Z1 + 0.77) / 2),
           nerez, kol, r, zkoseni=0.004)
        kv('mycka_vnitrek_bok', (L, 0.01, OTVOR_Z1 - 0.77), (L / 2, s * (OTVOR_Y + 0.007), (OTVOR_Z1 + 0.77) / 2),
           M['mycka_vnitrek'], kol, r)
    kv('mycka_vnitrek_strop', (L, 2 * OTVOR_Y, 0.01), (L / 2, 0, OTVOR_Z1 + 0.005), M['mycka_vnitrek'], kol, r)
    kv('mycka_vana', (L, 2 * OTVOR_Y, 0.01), (L / 2, 0, 0.775), M['mycka_vnitrek'], kol, r)
    # rámeček kolem ústí
    ram = M['mycka_ram']
    kv('mycka_ram_h', (0.03, 2 * OTVOR_Y + 0.06, 0.03), (-0.005, 0, OTVOR_Z1 + 0.015), ram, kol, r, zkoseni=0.008)
    for s in (-1, 1):
        kv('mycka_ram_b', (0.03, 0.03, OTVOR_Z1 - 0.79), (-0.005, s * (OTVOR_Y + 0.014), (OTVOR_Z1 + 0.79) / 2), ram, kol, r, zkoseni=0.008)
    # spáry panelů, ovládací panel bez textu a bez světel, odtah páry
    kv('mycka_spara_h', (L, 0.003, 0.004), (L / 2, -yv - 0.0015, 0.775), M['luzko_seda'], kol, r)
    kv('mycka_spara_v', (0.004, 0.003, 0.6), (0.82, -yv - 0.0015, 0.47), M['luzko_seda'], kol, r)
    kv('mycka_panel', (0.3, 0.012, 0.15), (0.34, -yv - 0.006, 1.57), M['cerna'], kol, r, zkoseni=0.004)
    for i in range(3):
        svet.valec('mycka_tlacitko', 0.011, 0.006, (0.27 + i * 0.05, -yv - 0.012, 1.55), M['tlacitko'], kol, r, rot=(90, 0, 0), seg=20)
    kv('mycka_panel_okenko', (0.08, 0.004, 0.035), (0.41, -yv - 0.013, 1.585), M['displej'], kol, r)
    svet.valec('mycka_odtah', 0.09, 0.32, (1.22, 0.08, 1.795), mat, kol, r, seg=32)
    # závěs z pásků v ústí
    n_p = 9
    sir = 2 * OTVOR_Y / n_p
    for i in range(n_p):
        kv('mycka_zaves', (0.004, sir - 0.004, OTVOR_Z1 - 0.885), (0.05, -OTVOR_Y + sir * (i + 0.5), (OTVOR_Z1 + 0.885) / 2),
           M['zaves'], kol, r, zkoseni=0.0015, segmenty=2)
    kv('mycka_zaves_lista', (0.03, 2 * OTVOR_Y, 0.025), (0.05, 0, OTVOR_Z1 - 0.012), mat, kol, r, zkoseni=0.004)
    # --- předmytí: štíhlá sprchová rampa napříč pásem na rameni z čela tunelu (u stěny), bez stříšky
    zr = Z_RAMPA
    lesk = M['mycka_nerez_lesk']
    svet.trubka('mycka_rampa', (X_RAMPA, -0.30, zr), (X_RAMPA, 0.40, zr), 0.013, lesk, kol, r)
    svet.trubka('mycka_rampa_rameno', (X_RAMPA, 0.40, zr), (0.0, 0.40, zr), 0.013, lesk, kol, r)
    svet.trubka('mycka_rampa_privod', (-0.02, 0.40, zr), (-0.02, 0.40, 1.62), 0.013, lesk, kol, r)
    svet.trubka('mycka_rampa_privod_h', (-0.02, 0.40, 1.62), (0.02, 0.40, 1.62), 0.013, lesk, kol, r)
    svet.kousky('mycka_rampa_koleno', [((X_RAMPA, 0.40, zr), (0.017, 0.017, 0.017), 0, 0), ((-0.02, 0.40, zr), (0.017, 0.017, 0.017), 0, 0),
                                       ((-0.02, 0.40, 1.62), (0.017, 0.017, 0.017), 0, 0)], mat, kol, r)
    svet.valec('mycka_rampa_zatka', 0.015, 0.01, (X_RAMPA, -0.298, zr), mat, kol, r, rot=(90, 0, 0), seg=20)
    for y in TRYSKY_Y:
        svet.valec('mycka_tryska', 0.0055, 0.016, (X_RAMPA, y, Z_TRYSKA), mat, kol, r, seg=14)
    # --- pás na podnosy: dva boční pryžové pásy pod okraji podnosu, mezi nimi děrovaná nerezová vana na vodu
    dl = -PAS_X0 + 0.16
    xc = PAS_X0 + dl / 2
    for s in (-1, 1):
        kv('mycka_pas', (dl, 0.05, 0.012), (xc, s * 0.14, PAS_Z - 0.006), M['pas'], kol, r, zkoseni=0.004)
        kv('mycka_pas_nosnik', (dl, 0.03, 0.05), (xc, s * 0.14, PAS_Z - 0.037), mat, kol, r, zkoseni=0.004)
        kv('mycka_pas_bocnice', (dl, 0.02, 0.09), (xc, s * 0.34, PAS_Z - 0.03), M['mycka_nerez_lesk'], kol, r, zkoseni=0.006)
        svet.trubka('mycka_pas_noha', (PAS_X0 + 0.06, s * 0.31, 0.0), (PAS_X0 + 0.06, s * 0.31, 0.76), 0.02, mat, kol, r)
        svet.valec('mycka_pas_buben', 0.03, 0.06, (PAS_X0 + 0.01, s * 0.14 - 0.03, PAS_Z - 0.03), mat, kol, r,
                   rot=(-90, 0, 0), seg=24)
    kv('mycka_pas_celo', (0.05, 0.7, 0.07), (PAS_X0 - 0.03, 0, PAS_Z - 0.045), nerez, kol, r, zkoseni=0.012)
    kv('mycka_pas_vana', (dl, 0.66, 0.012), (xc, 0, 0.79), mat, kol, r)
    for s in (-1, 1):
        kv('mycka_pas_vana_lem', (dl, 0.012, 0.05), (xc, s * 0.33, 0.81), mat, kol, r)
    # --- vstupní stůl na špinavé nádobí (vlevo, klidná plocha)
    svet.nerez_stul('mycka_stul', kol, r, (PAS_X0 - 0.66, 0, 0), 0, M, delka=1.2, hloubka=0.76, vyska=0.885)


def postav_podnos(kol, r, M):
    g = svet.podnos('mycka_podnos', kol, r, (PODNOS_X0, 0, PAS_Z), 0, M, stav='obed_cisty', bez_talire=True, seed=4)
    tg = next(o for o in g.children if o.name.startswith('talir_s_jidlem'))
    tg.location = (TALIR_XY[0], TALIR_XY[1], ZT)
    svet.talir(kol, tg, (0, 0, 0), M)
    for o in g.children:
        if o.name.startswith('podnos_lem'):
            o.location = (TALIR_XY[0], TALIR_XY[1], 0.008)
    for o in g.children_recursive:
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] == M['podnos']:
            o.data.materials[0] = M['podnos_mokry']
    S['podnos'] = g
    # samorozpouštěcí lísteček: jemná síť, aby se dal zvlnit, a atributy mokro / rozpad pro shader
    NX, NY = 40, 26
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    bmesh.ops.create_grid(bm, x_segments=NX, y_segments=NY, size=1.0,
                          matrix=Matrix.Diagonal((LISTEK_A, LISTEK_B, 1.0, 1.0)), calc_uvs=True)
    ob = svet.novy_objekt('listek_rozpustny', bm, M['listek_rozpustny'], kol,
                          (LISTEK_XY[0], LISTEK_XY[1], ZT + 0.0006), (0, 0, LISTEK_ROT), g, hladke=True, uhel=89)
    me = ob.data
    for jm in ('mokro', 'rozpad'):
        if jm not in me.attributes:
            me.attributes.new(jm, 'FLOAT', 'POINT')
    S['listek'] = ob
    S['listek_zaklad'] = [(v.co.x, v.co.y) for v in me.vertices]
    S['listek_sum'] = [noise.noise(Vector((v.co.x * 160, v.co.y * 160, 0.37))) for v in me.vertices]
    # mokré místo po lístečku: o něco lesklejší zaoblený obdélník těsně nad dnem, celý schovaný pod lístečkem
    # (i po smrštění papíru na 93 %), vidět je až děrami a po rozpuštění. Konec říká: tady byl lísteček a je čisto.
    bm = bmesh.new()
    a, b, rr = 0.0315, 0.0195, 0.006
    body = []
    for cx, cy, u0 in ((a - rr, b - rr, 0), (-a + rr, b - rr, 90), (-a + rr, -b + rr, 180), (a - rr, -b + rr, 270)):
        for k in range(7):
            u = math.radians(u0 + k * 15)
            body.append(bm.verts.new((cx + rr * math.cos(u), cy + rr * math.sin(u), 0.0)))
    bm.faces.new(body)
    S['misto'] = svet.novy_objekt('mycka_misto_listku', bm, M['podnos_misto'], kol,
                                  (LISTEK_XY[0], LISTEK_XY[1], ZT + 0.00025), (0, 0, LISTEK_ROT), g)


def _koule(nazev, deleni=2):
    me = bpy.data.meshes.new(nazev)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=deleni, radius=1.0)
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return me


def _objekt(nazev, me, mat, kol, rodic):
    ob = bpy.data.objects.new(nazev, me)
    if not me.materials:
        me.materials.append(mat)
    kol.objects.link(ob)
    ob.parent = rodic
    ob.scale = (0, 0, 0)
    return ob


NC_VEJIR = 10            # sloupců sítě vějíře
SIRKA_VEJIRE = 0.065     # šířka vějíře u dopadu (rozteč trysek 6,75 cm: vějíře se nepřekrývají ve dvou vrstvách)
DOPAD_VEJIRE = 0.33      # na jaké výšce pádu je vějíř plně rozevřený


def _sirka_vejire(d):
    return 0.006 + (SIRKA_VEJIRE - 0.006) * max(0.0, min(1.0, d / DOPAD_VEJIRE))


def postav_vodu(kol, r, M):
    rnd = random.Random(61)
    # vějíře z trysek: síť 2 × (NC+1) vrcholů, horní a dolní řada se posouvá každý snímek
    vejire = []
    for j, y in enumerate(TRYSKY_Y):
        me = bpy.data.meshes.new('mycka_vejir_%d' % j)
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.verify()
        horni = [bm.verts.new((X_RAMPA, y + (c / NC_VEJIR - 0.5) * 0.006, Z_TRYSKA)) for c in range(NC_VEJIR + 1)]
        dolni = [bm.verts.new((X_RAMPA, y + (c / NC_VEJIR - 0.5) * 0.1, PAS_Z)) for c in range(NC_VEJIR + 1)]
        for c in range(NC_VEJIR):
            bm.faces.new((horni[c], horni[c + 1], dolni[c + 1], dolni[c]))
        bm.to_mesh(me)
        bm.free()
        me.materials.append(M['voda_clona'])
        ob = bpy.data.objects.new('mycka_vejir_%d' % j, me)
        kol.objects.link(ob)
        ob.parent = r
        smycky = [me.loops[i].vertex_index for i in range(len(me.loops))]
        vejire.append(dict(ob=ob, me=me, y=y, smycky=smycky, faze=rnd.uniform(0, 6.28)))
    S['vejire'] = vejire
    koule = _koule('mycka_kapka', 2)
    # odstřik kolem dopadu (8 kapek na vějíř, cyklicky)
    S['odstrik'] = [[_objekt('mycka_odstrik_%d_%d' % (j, k), koule, M['voda'], kol, r) for k in range(8)] for j in range(len(TRYSKY_Y))]
    # kapky na mokrém podnosu (jedou s podnosem, objeví se, když přes ně přejede voda)
    g = S['podnos']
    kapky = []
    while len(kapky) < 70:
        xl, yl = rnd.uniform(-0.23, 0.23), rnd.uniform(-0.17, 0.17)
        h = vyska_povrchu(xl, yl)
        if h is None:
            continue
        # na lísteček a kolem něj kapky nedávat (rozpouští se), ať je po něm čisté místo s pěnou
        if abs(xl - LISTEK_XY[0]) < 0.062 and abs(yl - LISTEK_XY[1]) < 0.045:
            continue
        rr = 0.0007 + rnd.random() ** 2 * 0.0019
        ob = _objekt('mycka_kapka_podnos', koule, M['voda'], kol, g)
        kapky.append(dict(ob=ob, x=xl, y=yl, z=h, r=rr, t=t_mokro(xl) + rnd.uniform(0.0, 0.12)))
    S['kapky'] = kapky


def postav_rozpad(kol, M):
    """Kousky papíru a pěna, které z lístečku zbydou. Jedou s podnosem (rodič = podnos)."""
    rnd = random.Random(23)
    g = S['podnos']
    tvary = []
    for k in range(5):
        me = bpy.data.meshes.new('mycka_kousek_%d' % k)
        bm = bmesh.new()
        n = rnd.randint(5, 7)
        vv = [bm.verts.new((math.cos(2 * math.pi * i / n) * rnd.uniform(0.55, 1.0), math.sin(2 * math.pi * i / n) * rnd.uniform(0.55, 1.0), 0))
              for i in range(n)]
        bm.faces.new(vv)
        bm.to_mesh(me)
        bm.free()
        tvary.append(me)
    kousky = []
    for i in range(54):
        u, v = rnd.uniform(-0.92, 0.92), rnd.uniform(-0.9, 0.9)
        xl, yl = listek_do_podnosu(u * LISTEK_A, v * LISTEK_B)
        hran = min(1 - abs(u), 1 - abs(v))
        tb = min(1.75, t_mokro(xl) + 0.2 + 0.75 * max(0.0, rnd.random() * 0.8 - 0.3 * (1 - hran) + 0.15))
        zivot = min(rnd.uniform(0.3, 0.6), 2.2 - tb)        # do 2,2 s je po všech kouscích, konec stojí
        ob = _objekt('mycka_kousek', tvary[i % len(tvary)], M['papir_mokry'], kol, g)
        kousky.append(dict(ob=ob, x=xl, y=yl, tb=tb, zivot=zivot, vel=rnd.uniform(0.0012, 0.0029),
                           vx=rnd.uniform(-0.035, 0.05), vy=rnd.uniform(-0.05, 0.03), rz=rnd.uniform(0, 6.28),
                           spin=rnd.uniform(-5, 5), tilt=rnd.uniform(-0.35, 0.35)))
    S['kousky'] = kousky
    koule = _koule('mycka_bublina', 2)
    bubliny = []
    for i in range(150):
        zbytek = i < 16                       # hrstka bublinek zůstane až do konce v shluku, kde lísteček byl
        k = 0.6 if zbytek else 1.15
        u, v = rnd.gauss(0.0, k * 0.6), rnd.gauss(0.0, k * 0.6)
        u, v = max(-k, min(k, u)), max(-k, min(k, v))
        xl, yl = listek_do_podnosu(u * LISTEK_A, v * LISTEK_B)
        # zbylá pěna o poloměru 2,5–4 mm, ať je na posledním snímku čitelná (ne špetka soli)
        rr = (0.0025 + rnd.random() * 0.0015) if zbytek else (0.0008 + rnd.random() ** 1.4 * 0.0032)
        tb = t_mokro(xl) + 0.12 + rnd.uniform(0.0, 0.85 if not zbytek else 0.6)
        ob = _objekt('mycka_bublina', koule, M['pena'], kol, g)
        bubliny.append(dict(ob=ob, x=xl, y=yl, r=rr, tb=tb, zivot=1e9 if zbytek else rnd.uniform(0.25, 1.0),
                            vx=rnd.uniform(-0.012, 0.016), vy=rnd.uniform(-0.014, 0.01)))
    # bubliny, které by praskaly až po zastavení, prasknou nejpozději ve 2,25 s, ať konec stojí
    for b in bubliny:
        if b['zivot'] < 1e8:
            b['zivot'] = min(b['zivot'], 2.25 - b['tb'])
    S['bubliny'] = bubliny


def postav_svetla(kol, r):
    # měkké doplňkové světlo zepředu zleva (strana kamery), ať je nerez světlý a pěna má jemný stín
    svet.svetlo('mycka_doplnek', kol, r, 'AREA', (-1.5, -2.0, 2.4), (-0.3, 0.0, 0.9), 90, velikost=(2.0, 1.4),
                barva=(1.0, 0.98, 0.95))


# ---------------------------------------------------------------- scéna
def postav():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    M = svet.materialy()
    materialy_mycky(M)
    hl = svet.kolekce('Svet_Dosyta')
    k = svet.kolekce('Kuchyne', hl)
    r = svet.skupina('Kuchyne', k, None, (0, 0, 0))
    svet.postav_kuchyni(k, r, M)
    km = svet.kolekce('Mycka', hl)
    mr = svet.skupina('mycka', km, r, MYCKA_POLOHA, MYCKA_ROT)
    S['koren'] = mr
    # zavřený vozík z Ondrovy kuchyně by stál na vstupním stole, odsunout ho dozadu k regálům
    for ob in r.children:
        if ob.name.startswith('vozik') and abs(ob.location.x - 4.2) < 0.01 and abs(ob.location.y - 0.5) < 0.01:
            ob.location = (4.2, 3.3, 0.0)
    postav_mycku(km, mr, M)
    postav_podnos(km, mr, M)
    _tabulka_jizdy()
    postav_vodu(km, mr, M)
    postav_rozpad(km, M)
    postav_svetla(km, mr)
    svet.pridej_ao()
    S['M'] = M
    bpy.context.view_layer.update()


# ---------------------------------------------------------------- děj v čase
def stav(t):
    M = S['M']
    xt = poloha_podnosu(t)
    S['podnos'].location = (xt, 0, PAS_Z)
    # pás jede s podnosem (žebrování pásu se posouvá)
    if S.get('pas_mapping') is not None:
        S['pas_mapping'].inputs['Location'].default_value[0] = -(xt - PODNOS_X0)
    # mokrý podnos: lesklejší, jak přes něj jde voda
    mok = faze(t, T_DOPAD0, T_DOPAD0 + 0.9)
    nt, bsdf = svet._strom(M['podnos_mokry'])
    bsdf.inputs['Roughness'].default_value = 0.5 - 0.24 * mok
    nt, bsdf = svet._strom(M['podnos_misto'])
    bsdf.inputs['Roughness'].default_value = 0.5 - 0.24 * mok - 0.1
    if S.get('voda_sila') is not None:
        S['voda_sila'].outputs[0].default_value = 1.0 - faze(t, T_VODA[1], T_DOPAD1)
    _stav_vody(t, xt)
    _stav_listku(t)
    _stav_rozpadu(t)


def _z_dopadu(xl, y):
    h = vyska_povrchu(xl, y)
    return PAS_Z + h if h is not None else 0.80


def _stav_vody(t, xt):
    if S.get('voda_cas') is not None:
        S['voda_cas'].outputs[0].default_value = t * 6.0
    xl = X_RAMPA - xt
    d = t - T_VODA[0]
    z_cel = Z_TRYSKA - V0_VODY * d - 0.5 * G * d * d          # padající čelo vody po otevření
    if t < T_VODA[1]:
        z_top = Z_TRYSKA - 0.006
    else:
        e = t - T_VODA[1]
        z_top = Z_TRYSKA - 0.006 - V0_VODY * e - 0.5 * G * e * e
    for j, vj in enumerate(S['vejire']):
        y = vj['y']
        me, ob = vj['me'], vj['ob']
        if t < T_VODA[0]:
            ob.hide_render = True
            continue
        co = [0.0] * (len(me.vertices) * 3)
        zbyva = False
        for c in range(NC_VEJIR + 1):
            u = c / NC_VEJIR - 0.5
            # dolní okraj: kde vějíř dopadá (podnos, talíř, nebo vana pod pásem)
            yb = y + u * SIRKA_VEJIRE
            zb = max(z_cel, _z_dopadu(xl, yb))
            zt_ = max(z_top, zb)
            if zt_ > zb + 0.003:
                zbyva = True
            vln = 0.0012 * math.sin(t * 31 + j * 1.9 + c * 0.7)
            for i, (zz, rad) in enumerate(((zt_, c), (zb, NC_VEJIR + 1 + c))):
                w = _sirka_vejire(Z_TRYSKA - zz)
                co[rad * 3:rad * 3 + 3] = (X_RAMPA + vln * (Z_TRYSKA - zz) * 3, y + u * w, zz)
        ob.hide_render = not zbyva
        me.vertices.foreach_set('co', co)
        uvs = []
        for vi in vj['smycky']:
            c = vi % (NC_VEJIR + 1)
            zz = me.vertices[vi].co.z
            uvs.extend((c / NC_VEJIR, (Z_TRYSKA - zz) / DOPAD_VEJIRE + vj['faze']))
        me.uv_layers[0].data.foreach_set('uv', uvs)
        me.update()
        # odstřik: kapky vylétají z linie dopadu, dokud voda dopadá
        dopadla = z_cel <= _z_dopadu(xl, y)
        for k, kp in enumerate(S['odstrik'][j]):
            if not dopadla or t > T_DOPAD1 + 0.05:
                kp.scale = (0, 0, 0)
                continue
            perioda = 0.21
            u = t / perioda + k / 8.0 + j * 0.37
            c = math.floor(u)
            vek = (u - c) * perioda
            rnd = random.Random(j * 1000 + k * 37 + c)
            tl = t - vek
            if tl < T_DOPAD0 or tl > T_VODA[1] + 0.12:
                kp.scale = (0, 0, 0)
                continue
            xl0 = X_RAMPA - poloha_podnosu(tl)
            y0 = y + rnd.uniform(-0.45, 0.45) * SIRKA_VEJIRE
            z0 = _z_dopadu(xl0, y0)
            rychlost = rnd.uniform(0.3, 0.65)
            uhel = math.radians(rnd.uniform(35, 72))
            az = rnd.uniform(0, 2 * math.pi)
            vx, vy, vz = rychlost * math.sin(uhel) * math.cos(az), rychlost * math.sin(uhel) * math.sin(az), rychlost * math.cos(uhel)
            px, py, pz = X_RAMPA + vx * vek, y0 + vy * vek, z0 + vz * vek - 0.5 * G * vek * vek
            if pz < z0 - 0.003:
                kp.scale = (0, 0, 0)
                continue
            rr = rnd.uniform(0.0008, 0.0014) * (1 - 0.4 * vek / perioda)
            kp.location = (px, py, pz)
            kp.scale = (rr, rr, rr * 1.25)
    for kp in S['kapky']:
        a = smooth((t - kp['t']) / 0.08)
        if a <= 0:
            kp['ob'].scale = (0, 0, 0)
            continue
        kp['ob'].location = (kp['x'], kp['y'], kp['z'])
        kp['ob'].scale = (kp['r'] * a, kp['r'] * a, kp['r'] * a * 0.45)


def _stav_listku(t):
    ob = S['listek']
    me = ob.data
    co, mok, roz = [], [], []
    hotovo = True
    if 'listek_tw' not in S:      # kdy na který vrchol dopadne voda (nezávisí na čase snímku)
        S['listek_tw'] = [t_mokro(listek_do_podnosu(vx, vy)[0]) for vx, vy in S['listek_zaklad']]
    for (vx, vy), sm, tw in zip(S['listek_zaklad'], S['listek_sum'], S['listek_tw']):
        tau = t - tw
        if tau <= 0:
            co.extend((vx, vy, 0.0))
            mok.append(0.0)
            roz.append(0.0)
            hotovo = False
            continue
        mk = smooth(tau / 0.12)
        hran = min(1 - abs(vx) / LISTEK_A, 1 - abs(vy) / LISTEK_B)
        rz = max(0.0, (tau - 0.16) / 0.85 + 0.32 * (1 - hran) * smooth(tau / 0.3))
        if rz < 1.05:
            hotovo = False
        # zvlnění: podélné hrany se zvednou, rohy víc; když papír nasákne, zase se položí a rozpadá
        vln = smooth(tau / 0.2) * (1 - 0.8 * smooth((tau - 0.25) / 0.55))
        z = vln * (0.0058 * (vy / LISTEK_B) ** 2 + 0.0022 * (abs(vx) / LISTEK_A) ** 3) + mk * 0.0007 * sm
        zm = 1 - 0.07 * mk
        co.extend((vx * zm, vy * zm, z))
        mok.append(mk)
        roz.append(rz)
    me.vertices.foreach_set('co', co)
    me.attributes['mokro'].data.foreach_set('value', mok)
    me.attributes['rozpad'].data.foreach_set('value', roz)
    me.update()
    ob.hide_render = hotovo


def _stav_rozpadu(t):
    for k in S['kousky']:
        a = t - k['tb']
        if a < 0 or a > k['zivot']:
            k['ob'].scale = (0, 0, 0)
            continue
        u = a / k['zivot']
        unos = 1.0 if t < T_DOPAD1 else max(0.0, 1 - (t - T_DOPAD1) / 0.2)
        x = k['x'] + k['vx'] * a * unos
        y = k['y'] + k['vy'] * a * unos
        k['ob'].location = (x, y, ZT + 0.0007 + 0.0012 * (1 - u) * abs(math.sin(a * 9 + k['rz'])))
        k['ob'].rotation_euler = (k['tilt'] * (1 - u), 0.0, k['rz'] + k['spin'] * a)
        s = k['vel'] * (1 - smooth(u)) ** 0.7
        k['ob'].scale = (s, s, s)
    for b in S['bubliny']:
        a = t - b['tb']
        if a < 0:
            b['ob'].scale = (0, 0, 0)
            continue
        roste = smooth(a / 0.08)
        praska = 1.0 if a < b['zivot'] else 1 - smooth((a - b['zivot']) / 0.05)
        s = b['r'] * roste * praska
        if s <= 1e-6:
            b['ob'].scale = (0, 0, 0)
            continue
        tu = min(t, T_DOPAD1)                 # po zavření vody se pěna už nehýbe
        au = max(0.0, tu - b['tb'])
        drift = 1 - math.exp(-au * 2.5)
        b['ob'].location = (b['x'] + b['vx'] * drift / 2.5 * 2.0, b['y'] + b['vy'] * drift / 2.5 * 2.0, ZT + 0.45 * s)
        b['ob'].scale = (s, s, s * 0.9)


def kamera(t):
    f = faze(t, *T_KAMERA)
    Mw = S['koren'].matrix_world
    sled = Vector(((poloha_podnosu(t) - (PODNOS_X0 + PODNOS_DX)) * SLED, 0.0, 0.0))
    loc = Mw @ (Vector(KAM_A['loc']).lerp(Vector(KAM_B['loc']), f) + sled)
    cil = Mw @ (Vector(KAM_A['cil']).lerp(Vector(KAM_B['cil']), f) + sled)
    lens = KAM_A['lens'] + (KAM_B['lens'] - KAM_A['lens']) * f
    cam = svet.kamera_obj()
    cam.data.sensor_width = 36
    cam.data.lens = lens
    svet.umisti_kameru(cam, loc, cil)
    # zaostřeno na lísteček (jede s podnosem), od konce jízdy na místo, kde byl
    xl, yl = LISTEK_XY
    bod = Mw @ Vector((poloha_podnosu(t) + xl, yl, PAS_Z + ZT))
    cam.data.dof.use_dof = True
    cam.data.dof.aperture_fstop = FSTOP
    cam.data.dof.focus_distance = (bod - loc).length
    return cam


# ---------------------------------------------------------------- GPU fronta: ustoupit ostatním mezi snímky
class Fronta:
    """Klip 6 má nejnižší prioritu: po každém snímku se podívám, jestli na GPU někdo čeká, a když ano,
    zámek fronty pustím a vezmu si ho zpátky, až bude volno (nejdéle po 120 s se zařadím normálně)."""

    KONEC_USTUPOVANI = '20:05'      # od té doby (HH:MM) už neustupuji, hotový klip musí být v MEDIA s rezervou
    MAX_USTUPOVANI_S = 8 * 60       # nejvýš tolik sekund ustupování za celý běh

    def __init__(self):
        self.fl = None
        self.ustoupeno = 0.0
        try:
            p = r'C:\hackathon-research\hack-jak-brno-2026\vyroba\predani\hq-v3\dispecer\py'
            if p not in sys.path:
                sys.path.insert(0, p)
            import fronta_lock
            self.fl = fronta_lock
        except Exception as e:
            print('[mycka] fronta_lock nenačten (%s), bez ustupování' % e, flush=True)

    def _ceka_nekdo(self):
        fl = self.fl
        ja = str(os.getpid())
        pidy = []
        try:
            if time.time() - os.path.getmtime(fl.PROC) < 15:
                with open(fl.PROC) as fh:
                    pidy += [p.strip() for p in fh.readline().split(',') if p.strip()]
        except Exception:
            pass
        try:
            for z in os.listdir(fl.FRONTA):
                if z.startswith('ceka-'):
                    pidy.append(z[5:])
        except Exception:
            pass
        return [p for p in set(pidy) if p != ja and fl.zije(p)]

    def mam(self):
        return self.fl is not None and self.fl._drzitel() == str(os.getpid())

    def vezmi(self):
        if self.fl is None or self.mam():
            return
        self.fl.zamek_tymu()

    def po_snimku(self):
        fl = self.fl
        if fl is None or not self.mam():
            return
        if time.strftime('%H:%M') >= self.KONEC_USTUPOVANI or self.ustoupeno >= self.MAX_USTUPOVANI_S:
            return
        cekaji = self._ceka_nekdo()
        if not cekaji:
            return
        shutil.rmtree(fl.ZAMEK, ignore_errors=True)
        t0 = time.time()
        try:
            self._cekej(fl, t0, cekaji)
        finally:
            self.ustoupeno += time.time() - t0
            print('[mycka] ustupováno celkem %.0f s' % self.ustoupeno, flush=True)

    def _cekej(self, fl, t0, cekaji):
        print('[mycka] %s GPU pouštím, čeká %s' % (time.strftime('%H:%M:%S'), ','.join(cekaji)), flush=True)
        volno_od = None
        limit = max(5.0, min(120.0, self.MAX_USTUPOVANI_S - self.ustoupeno))
        while time.time() - t0 < limit and time.strftime('%H:%M') < self.KONEC_USTUPOVANI:
            if os.path.exists(fl.ZAMEK):
                volno_od = None
                fl._stary_zamek()
                time.sleep(0.5)
                continue
            if volno_od is None:
                volno_od = time.time()
            if time.time() - volno_od < 2.0 or self._ceka_nekdo():
                time.sleep(0.3)
                continue
            try:
                os.mkdir(fl.ZAMEK)
            except FileExistsError:
                volno_od = None
                continue
            with open(os.path.join(fl.ZAMEK, 'pid'), 'w') as fh:
                fh.write(str(os.getpid()))
            print('[mycka] %s GPU zpátky po %.0f s' % (time.strftime('%H:%M:%S'), time.time() - t0), flush=True)
            return
        fl.zamek_tymu()


# ---------------------------------------------------------------- render
def nastav(args, rezim):
    if rezim == 'final':
        rozl, proc, vz = '1920x1080', 100, 96      # finál 28. 11. 20:02 renderován s 96 vzorky (~3 s na snímek)
    elif rezim == 'animatik':
        rozl, proc, vz = '1920x1080', 50, 10
    else:
        rozl, proc, vz = '1920x1080', 50, 48
    if args.vzorky:
        vz = args.vzorky
    if args.procenta:
        proc = args.procenta
    a = SimpleNamespace(engine=args.engine, rozliseni=rozl, procenta=proc)
    svet.nastav_pozadi()
    svet.nastav_render(a, vz)
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, N_SNIMKU
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 95
    # kontaktní stíny drobných věcí (pěna, kousky papíru)
    for atr, hod in (('shadow_resolution_scale', 1.0), ('use_shadow_jitter_viewport', False)):
        try:
            setattr(sc.eevee, atr, hod)
        except Exception:
            pass
    print('[mycka] režim %s  %s @ %d %%  vzorky %d' % (rezim, rozl, proc, vz), flush=True)


def renderuj_snimky(snimky, adr, fronta):
    sc = bpy.context.scene
    os.makedirs(adr, exist_ok=True)
    cesty = []
    t_all = time.time()
    for i, f in enumerate(snimky):
        t = (f - 1) / FPS
        sc.frame_current = f
        stav(t)
        kamera(t)
        cesta = os.path.join(adr, 'f_%04d.jpg' % f)
        sc.render.filepath = cesta
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print('[mycka] snímek %d/%d (f %d, t %.2f s)  %.1f s' % (i + 1, len(snimky), f, t, time.time() - t0), flush=True)
        cesty.append(cesta)
        if i < len(snimky) - 1:
            fronta.po_snimku()
    print('[mycka] %d snímků za %.0f s' % (len(snimky), time.time() - t_all), flush=True)
    return cesty


def uloz_jpg(src, dst, sirka=None, vyska=None, kvalita=90):
    img = bpy.data.images.load(src)
    if not sirka:
        sirka, vyska = img.size[0], img.size[1]
    img.scale(sirka, vyska)            # zároveň načte obrazová data (bez toho save() hlásí „no image data“)
    img.filepath_raw = dst
    img.file_format = 'JPEG'
    try:
        img.save(filepath=dst, quality=kvalita)
    except TypeError:
        bpy.context.scene.render.image_settings.quality = kvalita
        img.save()
    bpy.data.images.remove(img)
    print('[mycka] %s  %d kB' % (dst, os.path.getsize(dst) // 1024), flush=True)


def slozit_video(adr, video, crf):
    ff = shutil.which('ffmpeg')
    if not ff:
        print('[mycka] ffmpeg nenalezen, snímky zůstaly v', adr)
        return False
    os.makedirs(os.path.dirname(video), exist_ok=True)
    cmd = [ff, '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(adr, 'f_%04d.jpg'),
           '-vf', 'scale=out_range=tv,format=yuv420p', '-color_range', 'tv',
           '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', video]
    subprocess.run(cmd, check=True)
    print('[mycka] %s  %d kB' % (video, os.path.getsize(video) // 1024), flush=True)
    return True


def main():
    args = argumenty()
    rezim = 'final' if args.final else ('animatik' if args.animatik else ('test' if args.snimky else 'nahled'))
    t0 = time.time()
    postav()
    nastav(args, rezim)
    print('[mycka] scéna postavená za %.1f s' % (time.time() - t0), flush=True)
    if args.blend:
        stav((N_SNIMKU - 1) / FPS)
        kamera((N_SNIMKU - 1) / FPS)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend))
    if args.bez_renderu:
        return
    fronta = Fronta()
    if args.kamery:
        f = args.snimek or N_SNIMKU
        t = (f - 1) / FPS
        sc = bpy.context.scene
        adr = os.path.join(PRACE, 'test')
        os.makedirs(adr, exist_ok=True)
        for i, kam in enumerate(args.kamery.split(';')):
            h = [float(x) for x in kam.split(',')]
            KAM_A.update(loc=tuple(h[0:3]), cil=tuple(h[3:6]), lens=h[6])
            KAM_B.update(loc=tuple(h[0:3]), cil=tuple(h[3:6]), lens=h[6])
            stav(t)
            kamera(t)
            sc.render.filepath = os.path.join(adr, 'kam_%d_f%d.jpg' % (i, f))
            bpy.ops.render.render(write_still=True)
            print('[mycka] kamera %d hotová' % i, flush=True)
        return
    if rezim == 'test':
        snimky = [int(x) for x in args.snimky.split(',') if x.strip()]
        renderuj_snimky(snimky, os.path.join(PRACE, 'test'), fronta)
        return
    if rezim == 'nahled':
        adr = os.path.join(PRACE, 'nahled')
        cesty = renderuj_snimky([N_SNIMKU], adr, fronta)
        uloz_jpg(cesty[-1], os.path.join(TU, 'nahled-6.jpg'), 960, 540, 90)
        return
    adr = os.path.join(PRACE, rezim)
    shutil.rmtree(adr, ignore_errors=True)
    cesty = renderuj_snimky(list(range(1, N_SNIMKU + 1)), adr, fronta)
    if rezim == 'animatik':
        slozit_video(adr, os.path.join(PRACE, 'animatik.mp4'), 23)
        uloz_jpg(cesty[-1], os.path.join(PRACE, 'animatik-konec.jpg'), None, None, 90)
        return
    video = os.path.join(MEDIA, NAZEV + '.mp4')
    if slozit_video(adr, video, 20) and os.path.getsize(video) > 8 * 1024 * 1024:
        slozit_video(adr, video, 23)
    uloz_jpg(cesty[-1], os.path.join(MEDIA, NAZEV + '.jpg'), None, None, 90)
    uloz_jpg(cesty[-1], os.path.join(TU, 'nahled-6.jpg'), 960, 540, 90)


if __name__ == '__main__':
    main()
