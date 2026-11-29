"""Kolo 8, klip A (slajd 4): pribeh-4-stanice v2. Polodetail stanice v jídelně z výšky hrudníku, bez postavy.

  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\v2_stanice.py -- [--snimky 70,150] [--procenta 50] [--body]

- Scéna z Danových dílů (pribeh_4_stanice.postav_scenu: stanice s bránou a 3D kamerou, vozík, koš na váze, displej),
  figurína a dva podnosy pryč. Vzhled teply_vzhled.py (EEVEE s raytracingem), měkké světlo z okna, teplá výplň.
- Děj (8 s, 30 fps): 0–2,2 s podnos dojede po pultu pod kameru; 2,4 s zelená LED a krátký bílý záblesk z kamery;
  3,0–6,5 s ruka v nitrilové rukavici zvedne talíř, vyklopí zbytky do koše na váze a talíř vrátí; displej 0 → 108;
  6,5–8 s klid. Kamera 40 mm, f/3,2, jemný ruční drift do 0,3°, motion blur.
- Výstup podklady/3d/teply/v2/pribeh-4-stanice.mp4 (+ .jpg poslední snímek, + .json body v obraze).
"""
import bpy, sys, os, math, random, json, subprocess, argparse, shutil, tempfile, time
from types import SimpleNamespace
from mathutils import Vector, Matrix, Quaternion
from bpy_extras.object_utils import world_to_camera_view

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))
for p in (TADY, os.path.join(TADY, 'svet'), os.path.join(TADY, 'pribeh')):
    sys.path.insert(0, p)
import teply_vzhled as TV  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--snimky', default='')
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--vzorky', type=int, default=64)
ap.add_argument('--expozice', type=float, default=-1.1)
ap.add_argument('--vypln', type=float, default=20.0)
ap.add_argument('--blesk', type=float, default=400.0)
ap.add_argument('--body', action='store_true', help='jen vypsat polohy bodů v obraze, bez renderu')
ap.add_argument('--vystup', default=os.path.join(TADY, 'teply', 'v2'))
A = ap.parse_args(argv)
sys.argv = [sys.argv[0]]

import svet  # noqa: E402
import pribeh_spolecne as ps  # noqa: E402
import pribeh_4_stanice as P4  # noqa: E402

NAZEV = 'pribeh-4-stanice'
FPS, T_KONEC = 30, 8.0
N = int(round(T_KONEC * FPS))           # 240

# rozmístění (souřadnice linky, kořen linky je v jídelně na L_KOREN)
P4.KOS = Vector(tuple(float(x) for x in os.environ.get('V2_KOS', '-0.12,-0.70').split(',')) + (0.0,))   # koš na podlahové váze
P4.SLOUP = Vector(tuple(float(x) for x in os.environ.get('V2_SLOUP', '0.02,-0.45').split(',')) + (0.0,))  # sloupek s displejem
X_START = 0.62                            # podnos na začátku (vpravo za okrajem obrazu, na pracovním stole)
X_CIL = P4.ST_X - P4.TALIR.x              # talíř přesně pod kamerou
KAM_POS = Vector(tuple(float(x) for x in os.environ.get('V2_KAM', '0.10,-2.15,1.42').split(',')))   # výška hrudníku
KAM_LENS = float(os.environ.get('V2_LENS', '35'))
KAM_FSTOP = 3.2
HLAVA_NA = tuple(float(x) for x in os.environ.get('V2_HLAVA', '0.60,0.25').split(','))   # hlava 3D kamery v obraze

T_PODNOS = (0.0, 2.2)
T_LED = 2.4
T_BLESK = (2.40, 2.65)
T_RUKA_IN = (2.85, 3.45)
T_UCHOP = (3.45, 3.55)
T_NES = (3.55, 4.35)
T_SKLOP = (4.35, 4.75)
T_DRZ = (4.75, 5.05)
T_ZPET_SKLOP = (5.05, 5.35)
T_VRAT = (5.35, 5.95)
T_PUST = (5.95, 6.05)
T_RUKA_OUT = (6.05, 6.5)
T_VAHA = (5.0, 5.55)
T_USTALENO = 5.65
SKLON_MAX = 80.0


def sm(t, a, b):
    return svet.smoother((t - a) / (b - a)) if b > a else float(t >= b)


def lerp(a, b, w):
    return a + (b - a) * w


# ---------------------------------------------------------------- scéna
P4.postav_scenu(SimpleNamespace(final=False, vzorky=64, procenta=100))
S = P4.S
L = S['L']
lk = S['linka']
kol = S['kol']
M = S['M']
LK = lk.matrix_world.to_translation().copy()

smaz = [ob for ob in bpy.data.objects if 'sestra' in ob.name.lower()]
for ob in smaz:
    bpy.data.objects.remove(ob, do_unlink=True)
for k in (0, 1):
    o = L['podnosy'][k]
    for g in (o['koren'], o['talir'], o['zbytky']):
        P4._smaz_strom(g)
for c in L['carky']:
    bpy.data.objects.remove(c, do_unlink=True)
L['carky'] = []
POD = L['podnosy'][2]
print('[v2] smazáno objektů figuríny:', len(smaz))
# vozík pryč (levá část obrazu má být klidná a světlá)
P4._smaz_strom(L['vozik'])
for ob in [o for o in bpy.data.objects if o.name.startswith('vozik')]:
    bpy.data.objects.remove(ob, do_unlink=True)
# brána nižší: 3D kamera 0,42 m nad deskou (polodetail s podnosem i košem v jednom záběru)
SNIZ = float(os.environ.get('V2_SNIZ', '0.18'))
stanice = L['kamera'].parent
for ob in list(stanice.children):
    if ob.name.startswith('brana_sloupek'):
        bpy.data.objects.remove(ob, do_unlink=True)
    elif ob.name.startswith(('brana_pricka', 'kamera', 'ctecka')):
        ob.location.z -= SNIZ
svet.trubka('brana_sloupek_v2', (0, 0.41, P4.VYSKA), (0, 0.41, P4.VYSKA + 0.62 - SNIZ), 0.018, M['nerez'], kol, stanice)

# zbytky po jednom kusu (maso a brambory padají, šťáva zůstane na talíři)
bpy.context.view_layer.update()
KUSY = []
for g in list(POD['zbytky'].children):
    for ob in [g] + list(g.children_recursive):
        if ob.type != 'MESH':
            continue
        jm = ob.name.lower()
        zustane = any(s in jm for s in ('stava', 'smouha', 'omack', 'kaluz', 'skvrn', 'drobky'))
        print('[v2] zbytek', ob.name, 'zůstane' if zustane else 'padá', tuple(round(v, 3) for v in ob.dimensions))
        if not zustane and ob.dimensions.length > 0.012:
            KUSY.append(ob)
# padající kusy: rozpojit na kořen linky, poloha relativně k talíři
M_TALIR0 = (lk.matrix_world.inverted() @ POD['talir'].matrix_world).copy()
KUS_OFF = {}
for ob in KUSY:
    bpy.context.view_layer.update()
    mw = lk.matrix_world.inverted() @ ob.matrix_world
    KUS_OFF[ob.name] = M_TALIR0.inverted() @ mw
    P4._rozpoj(ob, lk)
    ob.rotation_mode = 'QUATERNION'

# LED a záblesk na 3D kameře
kam_hlava = L['kamera']


def mat_emise(nazev, zaklad, emise_barva):
    m = bpy.data.materials.new(nazev)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*TV.lin(zaklad)[:3], 1.0)
    b.inputs['Roughness'].default_value = 0.3
    b.inputs['Emission Color'].default_value = (*TV.lin(emise_barva)[:3], 1.0)
    b.inputs['Emission Strength'].default_value = 0.0
    return m, b.inputs['Emission Strength']


M_LED, LED_SILA = mat_emise('v2_led', '#1d3a26', '#46e07a')
led = svet.kvadr('v2_kamera_led', (0.008, 0.003, 0.008), (0.052, -0.021, 0.007), M_LED, kol, kam_hlava, zkoseni=0.002)
M_CO, CO_SILA = mat_emise('v2_cocka_blesk', '#0c0c0e', '#fff8f0')
for ob in kam_hlava.children:
    if ob.name.startswith('kamera_cocka_1'):
        ob.data.materials[0] = M_CO
bl = bpy.data.lights.new('v2_blesk', 'SPOT')
bl.energy = 0.0
bl.color = (1.0, 0.985, 0.97)
bl.spot_size = math.radians(80)
bl.spot_blend = 0.7
bl.shadow_soft_size = 0.035
blo = bpy.data.objects.new('v2_blesk', bl)
kol.objects.link(blo)
blo.parent = kam_hlava
blo.location = (-0.015, 0.0, -0.03)
blo.rotation_euler = (0, 0, 0)            # svítí dolů (-Z)

# vyšší kuchyňský koš (okraj ~0,88 m), ať je s podnosem i hlavou kamery v jednom polodetailu
VYSKA_KOSE = 1.35
for ob in bpy.data.objects:
    if ob.name == 'kos' or (ob.name.startswith('kos') and ob.parent and ob.parent.name == 'linka' and ob.type == 'EMPTY'):
        ob.scale.z = VYSKA_KOSE
        print('[v2] koš vyšší:', ob.name)
OKRAJ_KOSE = 0.064 + 0.606 * VYSKA_KOSE

# displej natočit ke kameře
dg = L['displej']
sl = dg.parent
d = KAM_POS - (P4.SLOUP + Vector((0, -0.03, 1.06)))
dg.rotation_euler = (math.radians(-10), 0, math.atan2(d.x, -d.y) - 0.0)

# ---------------------------------------------------------------- ruka v nitrilové rukavici se zeleným rukávem
M_RUK = svet.material('v2_rukavice_nitril', '#a9b1e8', 0.42, lesk=0.45)
M_RUKAV = svet.material('v2_rukav_halena', '#5f8f7c', 0.88, lesk=0.15)
ruka = svet.skupina('v2_ruka', kol, lk)
ruka.rotation_mode = 'QUATERNION'


def kus_kapsle(nazev, a, b, r, mat):
    a, b = Vector(a), Vector(b)
    ob = svet.kapsle(nazev, r, (b - a).length, mat, kol, ruka)
    ob.matrix_basis = Matrix.Translation(a) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return ob


# osy ruky: počátek v bodě úchopu na okraji talíře, +X k lokti (ven od talíře), +Z nahoru
dl = svet.kvadr('v2_dlan', (0.074, 0.078, 0.026), (0.045, 0.0, -0.02), M_RUK, kol, ruka, rot=(0, -12, 0), zkoseni=0.012, segmenty=4)
for i, y in enumerate((-0.0285, -0.0095, 0.0095, 0.0285)):
    dlz = (0.062, 0.07, 0.066, 0.055)[i]
    kus_kapsle('v2_prst_%d' % i, (0.016, y, -0.03), (0.016 - dlz, y * 1.05, -0.026), 0.0080, M_RUK)
kus_kapsle('v2_palec', (0.040, -0.040, -0.004), (-0.016, -0.020, 0.012), 0.0092, M_RUK)
kus_kapsle('v2_zapesti', (0.066, 0.0, -0.016), (0.15, 0.0, 0.002), 0.0265, M_RUK)
svet.torus('v2_manzeta', 0.028, 0.0035, (0.0, 0.0, 0.0), M_RUK, kol, ruka, seg=32, seg2=8)
man = [o for o in ruka.children if o.name.startswith('v2_manzeta')][0]
man.matrix_basis = Matrix.Translation(Vector((0.145, 0.0, 0.001))) @ Vector((1, 0, 0.2)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
kus_kapsle('v2_rukav', (0.135, 0.0, -0.001), (0.56, 0.0, 0.11), 0.038, M_RUKAV)
svet.torus('v2_rukav_lem', 0.039, 0.005, (0.0, 0.0, 0.0), M_RUKAV, kol, ruka, seg=32, seg2=8)
lem = [o for o in ruka.children if o.name.startswith('v2_rukav_lem')][0]
lem.matrix_basis = Matrix.Translation(Vector((0.165, 0.0, 0.006))) @ Vector((1, 0, 0.25)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
for ob in ruka.children:
    if ob.type == 'MESH':
        sub = ob.modifiers.new('hladke', 'SUBSURF')
        sub.levels = sub.render_levels = 1
        for pg in ob.data.polygons:
            pg.use_smooth = True

R_OKRAJ = 0.118
PHI = math.radians(-28.0)                 # úchop na okraji talíře, vpravo vpředu (člověk stojí vpravo mimo obraz)
SMER = Vector((math.cos(PHI), math.sin(PHI), 0.0))
M_UCHOP = (Matrix.Translation(Vector((R_OKRAJ * SMER.x, R_OKRAJ * SMER.y, 0.016))) @
           Quaternion((0, 0, 1), PHI).to_matrix().to_4x4() @ Quaternion((0, 1, 0), math.radians(-14)).to_matrix().to_4x4())


# ---------------------------------------------------------------- pohyb
def podnos_m(t):
    w = sm(t, *T_PODNOS)
    x = lerp(X_START, X_CIL, w)
    # dosednutí: přejede o 7 mm a vrátí se
    u = (t - (T_PODNOS[1] - 0.45)) / 0.45
    if 0 < u < 1:
        x -= 0.007 * math.sin(math.pi * u) * (1 - u * 0.3)
    return Matrix.Translation(Vector((x, P4.PY, P4.VYSKA)))


def talir_klid(t):
    return podnos_m(t) @ Matrix.Translation(P4.TALIR)


NAD_KOSEM = P4.KOS + Vector((-0.01, 0.07, OKRAJ_KOSE + 0.30))


def talir_m(t):
    """Matice talíře (souřadnice linky) a úhel sklopení."""
    Mk = talir_klid(t)
    if t < T_UCHOP[1]:
        return Mk, 0.0
    Mzv = Mk @ Matrix.Translation(Vector((0, 0, 0.06)))
    Mnad = Matrix.Translation(NAD_KOSEM) @ Quaternion((0, 0, 1), math.radians(18)).to_matrix().to_4x4()
    if t < T_NES[1]:
        w1 = sm(t, T_UCHOP[1], T_UCHOP[1] + 0.25)
        w = sm(t, *T_NES)
        Mx = ps.mezi_matice(Mk, Mzv, w1)
        Mx = ps.mezi_matice(Mx, Mnad, w)
        return Matrix.Translation(Vector((0, 0, 0.08 * math.sin(math.pi * w)))) @ Mx, 0.0
    if t < T_VRAT[0]:
        th = SKLON_MAX * sm(t, *T_SKLOP) * (1 - sm(t, *T_ZPET_SKLOP))
        # sklopení kolem osy předloktí (pronace zápěstí): osa jde středem talíře ve směru úchopu
        osa = (Mnad.to_3x3() @ SMER).normalized()
        R = Matrix.Rotation(math.radians(th), 4, osa)      # vrch talíře ke kameře, zbytky sjedou přední hranou do koše
        c = Mnad.to_translation()
        return Matrix.Translation(c) @ R @ Matrix.Translation(-c) @ Mnad, th
    if t < T_VRAT[1]:
        w = sm(t, *T_VRAT)
        Mx = ps.mezi_matice(Mnad, Mzv, w)
        Mx = Matrix.Translation(Vector((0, 0, 0.06 * math.sin(math.pi * w)))) @ Mx
        if w >= 0.999:
            Mx = Mzv
        return Mx, 0.0
    w = sm(t, T_VRAT[1], T_PUST[1] + 0.05)
    Mx = ps.mezi_matice(Mzv, Mk, min(1.0, w * 1.0))
    # dosednutí: o 4 mm níž do lůžka a zpátky (talíř leží na podnosu)
    return Mx, 0.0


RUKA_VEN = Matrix.Translation(Vector((0.50, -0.70, 1.0))) @ Quaternion((0, 0, 1), math.radians(-35)).to_matrix().to_4x4()


def ruka_m(t):
    Mg = talir_m(t)[0] @ M_UCHOP
    if t < T_RUKA_IN[0]:
        return None
    if t < T_RUKA_IN[1]:
        w = sm(t, *T_RUKA_IN)
        Mx = ps.mezi_matice(RUKA_VEN, Mg, w)
        return Matrix.Translation(Vector((0, 0, 0.05 * math.sin(math.pi * w)))) @ Mx
    if t < T_PUST[1]:
        return Mg
    if t < T_RUKA_OUT[1]:
        w = sm(t, T_PUST[1], T_RUKA_OUT[1])
        Mx = ps.mezi_matice(Mg, RUKA_VEN, w)
        return Matrix.Translation(Vector((0, 0, 0.05 * math.sin(math.pi * w)))) @ Mx
    return None


# padající kusy: každý se pustí, když je talíř dost skloněný (podle polohy na talíři), pak volný pád do koše
DNO = 0.064 + (0.012 + 0.06) * VYSKA_KOSE
_rnd = random.Random(8)
KUS_PAD = {}
_osa_k = Vector((-math.sin(PHI), math.cos(PHI), 0.0))      # kusy blíž přední (dolní) hraně sjedou dřív
for i, ob in enumerate(sorted(KUSY, key=lambda o: KUS_OFF[o.name].to_translation().dot(_osa_k))):
    KUS_PAD[ob.name] = dict(t0=T_SKLOP[0] + 0.14 + 0.025 * i + _rnd.uniform(0, 0.03),
                            cil=P4.KOS + Vector((_rnd.uniform(-0.07, 0.07), _rnd.uniform(-0.07, 0.07), DNO + 0.015 * i)),
                            spin=Vector((_rnd.uniform(-9, 9), _rnd.uniform(-9, 9), _rnd.uniform(-4, 4))))


def kus_m(ob, t):
    p = KUS_PAD[ob.name]
    if t < p['t0']:
        return talir_m(t)[0] @ KUS_OFF[ob.name]
    M0 = talir_m(p['t0'])[0] @ KUS_OFF[ob.name]
    M1 = talir_m(p['t0'] + 1 / FPS)[0] @ KUS_OFF[ob.name]
    v0 = (M1.to_translation() - M0.to_translation()) * FPS
    p0 = M0.to_translation()
    dt = t - p['t0']
    g = 9.81
    # pád: vodorovně k cíli v koši (vede ho okraj talíře), svisle volný pád s počáteční rychlostí
    z = p0.z + v0.z * dt - 0.5 * g * dt * dt
    t_dopad = (v0.z + math.sqrt(max(0.0, v0.z * v0.z + 2 * g * (p0.z - p['cil'].z)))) / g
    w = min(1.0, dt / t_dopad)
    xy = p0.lerp(p['cil'], 1 - (1 - w) ** 1.6)
    if dt >= t_dopad:
        z = p['cil'].z
        dt = t_dopad
    rot = Quaternion(p['spin'].normalized(), p['spin'].length * dt * 0.35) if p['spin'].length else Quaternion()
    l0, q0, s0 = M0.decompose()
    return Matrix.Translation(Vector((xy.x, xy.y, z))) @ (rot @ q0).to_matrix().to_4x4() @ Matrix.Diagonal((*s0, 1.0))


def displej(t):
    if t < T_VAHA[0]:
        return 0.0, 0.0
    v = (t - T_VAHA[0]) / (T_VAHA[1] - T_VAHA[0])
    h = 108.0 if v >= 1 else max(0.0, 108.0 * (1 - math.exp(-5.0 * v) * math.cos(7.0 * v)))
    return h, 1.0 if t >= T_USTALENO else 0.0


def blesk(t):
    if t < T_BLESK[0] or t > T_BLESK[1]:
        return 0.0
    u = (t - T_BLESK[0]) / (T_BLESK[1] - T_BLESK[0])
    return min(1.0, u / 0.12) * math.exp(-4.2 * max(0.0, u - 0.12))


# ---------------------------------------------------------------- kamera: 40 mm, ruční drift do 0,3°
cd = bpy.data.cameras.new('Kamera_v2')
cam = bpy.data.objects.new('Kamera_v2', cd)
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam
cam.rotation_mode = 'QUATERNION'
cd.lens = KAM_LENS
cd.sensor_width = 36
cd.sensor_fit = 'HORIZONTAL'
cd.dof.use_dof = True
cd.dof.aperture_fstop = KAM_FSTOP
cd.dof.aperture_blades = 7


def zakladni_smer():
    """Natočení kamery tak, aby hlava 3D kamery byla v obraze na HLAVA_NA (bez náklonu horizontu)."""
    hl = kam_hlava.matrix_world.to_translation() - LK
    v = hl - KAM_POS
    yaw_p = math.atan2(v.x, v.y)
    pitch_p = math.atan2(v.z, Vector((v.x, v.y)).length)
    ax = math.atan((HLAVA_NA[0] - 0.5) * 36 / KAM_LENS)
    ay = math.atan((0.5 - HLAVA_NA[1]) * 36 * 9 / 16 / KAM_LENS)
    return yaw_p - ax, pitch_p - ay


bpy.context.view_layer.update()
YAW0, PITCH0 = zakladni_smer()


def drift(t):
    a = math.radians
    yaw = a(0.14) * math.sin(2 * math.pi * 0.11 * t + 0.4) + a(0.07) * math.sin(2 * math.pi * 0.23 * t + 1.9)
    pit = a(0.11) * math.sin(2 * math.pi * 0.09 * t + 2.2) + a(0.06) * math.sin(2 * math.pi * 0.19 * t + 0.3)
    rol = a(0.06) * math.sin(2 * math.pi * 0.07 * t + 1.1)
    return yaw, pit, rol


def kamera_m(t):
    dy, dp, dr = drift(t)
    yaw, pit = YAW0 + dy, PITCH0 + dp
    smer = Vector((math.sin(yaw) * math.cos(pit), math.cos(yaw) * math.cos(pit), math.sin(pit)))
    q = smer.to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), dr)
    pos = KAM_POS + LK + Vector((0.0015 * math.sin(2 * math.pi * 0.13 * t), 0.0, 0.0012 * math.sin(2 * math.pi * 0.17 * t + 1)))
    return pos, q


def fokus(t):
    Mt = talir_m(t)[0]
    p = (lk.matrix_world @ Mt).to_translation()
    pos, _ = kamera_m(t)
    return (p - pos).length


# ---------------------------------------------------------------- klíče
def nastav(ob, Mx, f, q_posl):
    l, q, s = Mx.decompose()
    if q_posl is not None:
        q.make_compatible(q_posl)
    ob.location, ob.rotation_quaternion, ob.scale = l, q, s
    if f is not None:
        ob.keyframe_insert('location', frame=f)
        ob.keyframe_insert('rotation_quaternion', frame=f)
        ob.keyframe_insert('scale', frame=f)
    return q


QP = {}


def stav(t, f=None):
    for ob, Mx in ((POD['koren'], podnos_m(t)), (POD['talir'], talir_m(t)[0])):
        ob.rotation_mode = 'QUATERNION'
        QP[ob.name] = nastav(ob, Mx, f, QP.get(ob.name))
    zb = POD['zbytky']
    zb.rotation_mode = 'QUATERNION'
    QP[zb.name] = nastav(zb, talir_m(t)[0], f, QP.get(zb.name))
    for ob in KUSY:
        QP[ob.name] = nastav(ob, kus_m(ob, t), f, QP.get(ob.name))
    Mr = ruka_m(t)
    if Mr is None:
        Mr = RUKA_VEN                      # čeká mimo obraz vpravo (bez skoku, ať motion blur nekreslí šmouhu)
    QP['ruka'] = nastav(ruka, Mr, f, QP.get('ruka'))
    LED_SILA.default_value = 4.0 if t >= T_LED else 0.0
    b = blesk(t)
    bl.energy = A.blesk * b
    CO_SILA.default_value = 40.0 * b
    if f is not None:
        LED_SILA.keyframe_insert('default_value', frame=f)
        bl.keyframe_insert('energy', frame=f)
        CO_SILA.keyframe_insert('default_value', frame=f)
    h, ust = displej(t)
    svet.ukaz_cislo(h, f)
    L['ustaleno'].scale = (ust, ust, ust)
    if f is not None:
        L['ustaleno'].keyframe_insert('scale', frame=f)
    pos, q = kamera_m(t)
    cam.location = pos
    if 'cam' in QP:
        q.make_compatible(QP['cam'])
    QP['cam'] = q
    cam.rotation_quaternion = q
    cd.dof.focus_distance = fokus(t)
    if f is not None:
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
        cd.dof.keyframe_insert('focus_distance', frame=f)


sc = bpy.context.scene
sc.render.fps = FPS
sc.frame_start, sc.frame_end = 1, N
for f in range(1, N + 1):
    stav((f - 1) / FPS, f)
for ob in [POD['koren'], POD['talir'], POD['zbytky'], ruka, cam] + KUSY:
    ad = ob.animation_data
    if ad and ad.action:
        for fc in getattr(ad.action, 'fcurves', []):
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

# ---------------------------------------------------------------- vzhled a render
TV.zaluzie_vytahnout(1.95)
kol_sv = bpy.data.collections.get('Jidelna_stanice') or sc.collection
okno = bpy.data.lights.new('v2_okno_mekke', 'AREA')
okno.shape = 'RECTANGLE'
okno.size, okno.size_y = 1.6, 1.3
okno.energy = 140.0
okno.color = (1.0, 0.975, 0.94)
oo = bpy.data.objects.new('v2_okno_mekke', okno)
kol_sv.objects.link(oo)
oo.location = LK + Vector((-2.2, 0.35, 1.75))
oo.rotation_quaternion = ((LK + Vector((-0.55, -0.1, 0.9))) - oo.location).to_track_quat('-Z', 'Y')
oo.rotation_mode = 'QUATERNION'
oo.visible_camera = False
TV.STENY['krem'] = os.environ.get('V2_STENA', '#f5e6cf')     # teplejší krémová (dřív působila šedě)
TV.aplikuj('jidelna', slunce=(-32.0, 30.0), sila=14.0, uhel=4.0, obloha=0.5, okna=0.06, ostatni=0.06,
           steny='krem', podlaha='terrazzo', zaluzie=0.65, engine='EEVEE', vzorky=A.vzorky,
           expozice=A.expozice, procenta=A.procenta, vypln=A.vypln)
oo.data.energy = 140.0                    # aplikuj škáluje ostatní světla, měkké okno nechat

# teplá sluneční skvrna ve tvaru okna se stínem příček na zadní stěně vpravo za ramenem kamery:
# druhé slunce zepředu zleva, nízko, a neviditelná stěna s oknem (gobo) za kamerou
SK_AZ, SK_EL = (float(x) for x in os.environ.get('V2_SK_SLUNCE', '-158,11').split(','))   # nízko: pod stropem jídelny
SK_X = float(os.environ.get('V2_SK_X', '0.0'))             # střed skvrny na zadní stěně (x jídelny)
SK_Z = tuple(float(x) for x in os.environ.get('V2_SK_Z', '1.05,1.85').split(','))
SK_SIRKA = float(os.environ.get('V2_SK_SIRKA', '0.72'))
SK_VZDAL = 2.5
SK_SILA = float(os.environ.get('V2_SK_SILA', '9.0'))
smer_sk = TV.smer_slunce(SK_AZ, SK_EL)
pokles = SK_VZDAL * math.tan(math.radians(SK_EL)) / max(0.2, Vector((smer_sk.x, smer_sk.y)).normalized().y * -1)
sk = bpy.data.lights.new('v2_slunce_skvrna', 'SUN')
sk.energy = SK_SILA
sk.angle = math.radians(0.8)
sk.color = (1.0, 0.80, 0.60)
sko = bpy.data.objects.new('v2_slunce_skvrna', sk)
kol_sv.objects.link(sko)
sko.rotation_mode = 'QUATERNION'
sko.rotation_quaternion = smer_sk.to_track_quat('Z', 'Y')
for atr, hod in (('use_shadow_jitter', True), ('shadow_jitter_overblur', 10.0)):
    if hasattr(sk, atr):
        setattr(sk, atr, hod)
for ob in bpy.data.objects:                # vstupní stěna za kamerou (není v záběru) slunce do skvrny nestíní
    if ob.type == 'MESH' and ob.name.startswith('stena_vstup'):
        ob.visible_shadow = False
        print('[v2] bez stínu:', ob.name)
Y_STENA = 2.97
gobo =TV.okno_gobo(Vector((SK_X, Y_STENA, 0.0)), smer_sk, vzdal=SK_VZDAL, sirka=SK_SIRKA,
                    z0=SK_Z[0] + pokles, z1=SK_Z[1] + pokles, prycka=0.065, kol=kol_sv)
print('[v2] skvrna: slunce', SK_AZ, SK_EL, 'gobo okno z', round(SK_Z[0] + pokles, 2), round(SK_Z[1] + pokles, 2))
if SK_Z[1] + pokles > 2.88:
    print('[v2] POZOR: okno gobo nad stropem jídelny')


def rohy_skvrny():
    bpy.context.view_layer.update()
    Mg = gobo.matrix_world
    out = []
    for x, z in ((-SK_SIRKA / 2, SK_Z[0] + pokles), (SK_SIRKA / 2, SK_Z[0] + pokles), (SK_SIRKA / 2, SK_Z[1] + pokles),
                 (-SK_SIRKA / 2, SK_Z[1] + pokles)):
        p = Mg @ Vector((x, 0, z))
        k = (Y_STENA - p.y) / (-smer_sk.y)
        out.append(p - smer_sk * k)
    return out
sc.render.use_motion_blur = True
sc.render.motion_blur_shutter = 0.5
# bez jitteru stínů (přepočet stínových map v každém vzorku je pomalý); měkké stíny dělají paprskové stíny
JITTER = os.environ.get('V2_JITTER', '0') == '1'
for ob in bpy.data.objects:
    if ob.type == 'LIGHT' and hasattr(ob.data, 'use_shadow_jitter'):
        ob.data.use_shadow_jitter = JITTER and ob.data.type == 'SUN'


def body(f):
    sc.frame_set(f)
    bpy.context.view_layer.update()

    def px(p):
        v = world_to_camera_view(sc, cam, p)
        return [int(round(v.x * 1920)), int(round((1 - v.y) * 1080))]
    # 4 rohy podnosu (horní hrana) podle největšího dílu podnosu
    dily = [o for o in POD['koren'].children_recursive if o.type == 'MESH']
    zakl = max(dily, key=lambda o: o.dimensions.x * o.dimensions.y)
    bb = [zakl.matrix_world @ Vector(c) for c in zakl.bound_box]
    ztop = max(p.z for p in bb)
    rohy = sorted({(round(p.x, 4), round(p.y, 4)) for p in bb})
    rohy = [Vector((x, y, ztop)) for x, y in rohy]
    rohy.sort(key=lambda p: math.atan2(p.y - sum(q.y for q in rohy) / 4, p.x - sum(q.x for q in rohy) / 4))
    return {'kamera_hlava': px(kam_hlava.matrix_world.to_translation()),
            'podnos_rohy': [px(p) for p in rohy],
            'talir': px(POD['talir'].matrix_world.to_translation()),
            'displej': px(L['displej'].matrix_world.to_translation()),
            'kos': px(lk.matrix_world @ (P4.KOS + Vector((0, 0, OKRAJ_KOSE)))),
            'kos_predni_okraj': px(lk.matrix_world @ (P4.KOS + Vector((0, -0.24, OKRAJ_KOSE)))),
            'ruka_ven': px(lk.matrix_world @ RUKA_VEN.to_translation()),
            'skvrna_rohy': [px(p) for p in rohy_skvrny()]}


f_blesk = int(round(T_BLESK[0] * FPS)) + 2
for f in (1, f_blesk, N):
    print('[v2] body snímek', f, body(f))
fx = lambda t: int(round(t * FPS)) + 1  # noqa: E731
print('[v2] podnos start x px', body(1)['podnos_rohy'])
if A.body:
    sys.exit(0)

os.makedirs(A.vystup, exist_ok=True)
if A.snimky:
    for f in [int(x) for x in A.snimky.split(',')]:
        sc.frame_set(f)
        sc.render.filepath = os.path.join(A.vystup, 'test-%s-%04d.jpg' % (NAZEV, f))
        sc.render.image_settings.file_format = 'JPEG'
        sc.render.image_settings.quality = 92
        bpy.ops.render.render(write_still=True)
    sys.exit(0)

adr = os.path.join(tempfile.gettempdir(), 'v2-snimky', NAZEV)
shutil.rmtree(adr, ignore_errors=True)
os.makedirs(adr, exist_ok=True)
sc.render.filepath = os.path.join(adr, 'f_####')
sc.render.image_settings.file_format = 'JPEG'
sc.render.image_settings.quality = 95
t0 = time.time()
bpy.ops.render.render(animation=True)
print('[v2] snímky %d  %.1f s' % (N, time.time() - t0))
mp4 = os.path.join(A.vystup, NAZEV + '.mp4')
# lehká viněta; gamma 1,09 vrací průměrný jas, který viněta a převod do TV rozsahu ubraly (cíl 0,42–0,46)
vf = 'vignette=angle=0.32:mode=forward,eq=gamma=1.09,noise=alls=4:allf=t,scale=out_range=tv,format=yuv420p'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(adr, 'f_%04d.jpg'), '-vf', vf,
                '-color_range', 'tv', '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p',
                '-movflags', '+faststart', '-an', mp4], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-sseof', '-0.2', '-i', mp4, '-update', '1', '-q:v', '2',
                mp4[:-4] + '.jpg'], check=True)
b1, bz, bn = body(1), body(f_blesk), body(N)
j = {'velikost': [1920, 1080], 'fps': FPS, 'delka_s': T_KONEC,
     'kamera_hlava': {'zacatek': b1['kamera_hlava'], 'konec': bn['kamera_hlava']},
     'zablesk_s': [T_BLESK[0], T_BLESK[1]], 'led_zelena_od_s': T_LED,
     'podnos_rohy_pri_zablesku': bz['podnos_rohy'],
     'displej_stred': {'zacatek': b1['displej'], 'konec': bn['displej']},
     'displej_108_od_s': T_VAHA[1],
     'kos_okraj_stred': bn['kos'],
     'slunecni_skvrna_rohy': bn['skvrna_rohy']}
with open(mp4[:-4] + '.json', 'w', encoding='utf-8') as fh:
    json.dump(j, fh, ensure_ascii=False, indent=1)
print('[v2] hotovo', mp4, os.path.getsize(mp4) // 1000, 'kB')
