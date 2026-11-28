# -*- coding: utf-8 -*-
"""
Dosyta · příběh, klip 3 (slajd 2): pribeh-3-papir.mp4 = „Dnešní stav“.

Chodba oddělení (Ondrův svět ze svet.py, jen se importuje). Sestra v bílém stojí u nerezového stolku, vedle sebe má
podnos po obědě (pečeně celá, brambory napůl, jako v klipu 2). Tužkou nakreslí do papírové karty na deskách kruh talíře
a vyšrafuje půlku (kruh a šrafy z karta-kresba.svg, bez „½“ a bez textu). Kresba roste tahem, špička tužky ji opravdu
vede (IK pravé ruky jde po čáře). Kartu pak vytáhne z desek a položí na hromádku dalších karet na stolku.
Světlo je o kus studenější a „unavené“ (méně slunce, chladnější bílá), pořád ale světlé a porcelánové.
Levá třetina obrazu (x < 640) zůstává klidná: podlaha a stolek v neostrosti.

Spuštění (VŽDY přes frontu GPU, z kořene hack-jak-brno-2026):
  node nastroje/gpu-fronta.mjs -- "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b \
       -P repo-dan/podklady/3d/pribeh/pribeh_3_papir.py -- --nahled
  … -- --nahled          poslední snímek 960 x 540 -> podklady/3d/pribeh/nahled-3.jpg (+ kopie do vyroba/3d/pribeh/klip3)
  … -- --animatik        celý klip 960 x 540 s málo vzorky -> vyroba/3d/pribeh/klip3/animatik.mp4
  … -- --final           1920 x 1080 -> prezentace/v3/media/pribeh-3-papir.mp4 + .jpg a podklady/3d/pribeh/nahled-3.jpg
  … -- --jen-snimky 1,90,150,210 [--procenta 50] [--vzorky 16]   vybrané snímky do vyroba/3d/pribeh/klip3/snimky
Další volby: --vzorky N, --procenta P, --vystup ADRESAR, --engine CYCLES.

Děj (30 fps, 210 snímků = 7,0 s) je funkce času, časy jsou v konstantách F_* níž.
"""
import bpy
import math
import os
import sys
import time
import random
import shutil
import subprocess
from mathutils import Vector, Matrix, Quaternion

TU = os.path.dirname(os.path.abspath(__file__))
if TU not in sys.path:
    sys.path.insert(0, TU)
sys.dont_write_bytecode = True
import pribeh_spolecne as ps  # noqa: E402  (společný modul klipů 1–3, importuje svet.py bez změn)

svet = ps.svet
NAZEV = 'pribeh-3-papir'
PRACE = os.path.join(ps.PRACE, 'klip3')
MEDIA = ps.MEDIA
DELKA = 210                      # 7,0 s při 30 fps

# ---------------------------------------------------------------- rozestavění (pracovní rámec = kořen sestry)
# Pracovní rámec: sestra stojí v počátku a dívá se do -y, její pravá ruka je v -x (konvence figuriny.blend).
# Do chodby (svet.MISTA['Chodba_vozik'] = (40, 0, 0)) ho posadí matice W(): sestra stojí čelem k pravé stěně chodby
# kousek za vozíkem, před sebou má bílou skříňku (svet.skrinka), na ní podnos po obědě a hromádku karet.
CHODBA = Vector(svet.MISTA['Chodba_vozik'][1])
SESTRA_CHODBA = (0.45, 2.30, 90.0)        # x, y v chodbě, natočení (90 = dívá se do +x, ke stěně se skříňkou)
SKRINKA = dict(loc=(-0.05, -0.495), rotz=180.0, sirka=1.4, vyska=0.92)   # dvířka k sestře, záda u stěny
PODNOS = dict(loc=(-0.43, -0.50, 0.92), rotz=-90.0)        # podnos po obědě vpravo, talíř dál od sestry
HROMADKA = dict(loc=(-0.10, -0.50, 0.92), rotz=183.0, pocet=11)   # za deskami (při psaní schovaná), čelem k sestře
KARTA_W, KARTA_H, KARTA_T = 0.205, 0.27, 0.0006            # papírová karta (stejně velká jako papír v deskách)
KARTA_V_DESKACH = Vector((0.0, -0.004, 0.0035 + KARTA_T / 2))  # střed karty v místních souřadnicích objektu DESKY
SPICKA_PERA = Vector((0.0, -0.065, 0.0))                   # špička pera v místních souřadnicích objektu PERO
DOTYK = 0.0024                                             # střed čela tužky nad papírem (okraj se právě dotkne)

# ---------------------------------------------------------------- časy (snímky)
F_PRILOZ = 1        # tužka se snáší na začátek kruhu
F_KRUH0 = 12        # kreslí kruh
F_KRUH1 = 50
F_SRAFY0 = 58       # šrafy přes půlku (konec se spočítá z délek tahů)
RYCHLOST_SRAF = 0.0185   # m za snímek (~0,55 m/s, rychlé šrafování)
SKOK_SRAF = 2       # snímky na přeskok mezi šrafami
F_KARTA_TRVANI = 40  # zvednutí karty z desek a cesta na hromádku
F_KONEC_KAMERY = 186

# ---------------------------------------------------------------- kresba podle karta-kresba.svg (viewBox 400 x 500)
SVG_S = KARTA_W / 400.0          # m na jednotku SVG
KRUH_SVG = [((206, 50), (272, 50), (322, 104), (320, 168)),
            ((320, 168), (318, 234), (262, 284), (198, 282)),
            ((198, 282), (132, 280), (80, 228), (82, 164)),
            ((82, 164), (84, 102), (134, 56), (196, 54)),
            ((196, 54), (214, 53), (226, 56), (236, 60))]
KRUH_STRED, KRUH_R = (200.0, 166.0), 112.0   # clipPath XX-pulka: půlkruh r 112 kolem (200, 166)


def svg_uv(x, y):
    """Bod SVG -> místní souřadnice karty (u doprava, v nahoru ke klipu), střed SVG (200, 250) = střed karty."""
    return ((x - 200.0) * SVG_S, (250.0 - y) * SVG_S)


def bezier(p0, p1, p2, p3, t):
    u = 1 - t
    return (u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
            u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1])


def kruh_body(rnd=None, chvenie=0.0):
    """Kruh talíře tahem od ruky (konec přetažený přes začátek) jako lomená čára v SVG jednotkách."""
    body = []
    for i, seg in enumerate(KRUH_SVG):
        n = 26 if i < 4 else 8
        for k in range(n if i < len(KRUH_SVG) - 1 else n + 1):
            body.append(bezier(*seg, k / float(n)))
    if rnd is not None and chvenie:
        body = [(x + rnd.uniform(-chvenie, chvenie), y + rnd.uniform(-chvenie, chvenie)) for x, y in body]
    return body


def srafy_body(podil=0.5, rozestup=21.0, rnd=None, posun=0.0):
    """Šrafy pod 45° (X + Y = C) přes levou část kruhu: do X <= 88 + 224 * podil (0.5 = půlka jako v SVG).
    Vrací seznam tahů (každý dva a víc bodů v SVG jednotkách), střídavě tam a zpět jako při rychlém šrafování."""
    cx, cy = KRUH_STRED
    r = KRUH_R - 3.0
    xmax = cx - KRUH_R + 2 * KRUH_R * podil
    tahy = []
    C = cx + cy - r * math.sqrt(2) + rozestup * 0.55 + posun
    i = 0
    while C < cx + cy + r * math.sqrt(2):
        # nejbližší bod přímky ke středu a půltětiva
        d = (C - (cx + cy)) / math.sqrt(2)
        if abs(d) < r:
            h = math.sqrt(r * r - d * d)
            p0 = (cx + d / math.sqrt(2), cy + d / math.sqrt(2))
            smer = (1 / math.sqrt(2), -1 / math.sqrt(2))      # doprava nahoru (v SVG y dolů)
            t0, t1 = -h, h
            if smer[0] > 0:
                t1 = min(t1, (xmax - p0[0]) / smer[0])
            if t1 - t0 > 6:
                if rnd is not None:
                    t0 += rnd.uniform(-2.5, 3.5)
                    t1 += rnd.uniform(-3.5, 2.5)
                a = (p0[0] + smer[0] * t0, p0[1] + smer[1] * t0)
                b = (p0[0] + smer[0] * t1, p0[1] + smer[1] * t1)
                # lehký oblouček ruky: střed tahu vybočí o 1-2 jednotky
                m = ((a[0] + b[0]) / 2 + 1.2, (a[1] + b[1]) / 2 + 1.2)
                tah = [a, m, b] if i % 2 == 0 else [b, m, a]
                tahy.append(tah)
                i += 1
        C += rozestup
    return tahy


def zhusti(body, krok=1.5):
    """Lomenou čáru (SVG jednotky) rozdělí na body po ~krok jednotkách (hladký růst i vedení tužky)."""
    out = [body[0]]
    for a, b in zip(body, body[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = max(1, int(math.hypot(dx, dy) / krok))
        for k in range(1, n + 1):
            out.append((a[0] + dx * k / n, a[1] + dy * k / n))
    return out


class Tah:
    """Jeden tah tužky na kartě: lomená čára v místních souřadnicích karty (u, v), délka, poměrné délky bodů."""

    def __init__(self, body_svg):
        self.uv = [svg_uv(x, y) for x, y in zhusti(body_svg)]
        self.s = [0.0]
        for a, b in zip(self.uv, self.uv[1:]):
            self.s.append(self.s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        self.L = self.s[-1]

    def bod(self, p):
        """Bod v poměru délky p (0..1)."""
        s = max(0.0, min(1.0, p)) * self.L
        lo, hi = 0, len(self.s) - 1
        while hi - lo > 1:
            m = (lo + hi) // 2
            if self.s[m] <= s:
                lo = m
            else:
                hi = m
        a, b = self.uv[lo], self.uv[hi]
        w = 0 if self.s[hi] == self.s[lo] else (s - self.s[lo]) / (self.s[hi] - self.s[lo])
        return (a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w)


def material_tuzka():
    """Tuha tužky: teplá šedá z --tuzka (#8a8278), v 3D o kus tmavší kvůli čitelnosti, s jemným zrnem papíru."""
    m = svet.material('tuzka3', '#6f685f', 0.62, lesk=0.3)
    if not m.get('zrno'):
        nt, bsdf = svet._strom(m)
        tc = nt.nodes.new('ShaderNodeTexCoord')
        nz = nt.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 1400.0
        nz.inputs['Detail'].default_value = 2.0
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        cr = nt.nodes.new('ShaderNodeValToRGB')
        cr.color_ramp.elements[0].position = 0.35
        cr.color_ramp.elements[0].color = svet.lin('#5e5850')
        cr.color_ramp.elements[1].position = 0.75
        cr.color_ramp.elements[1].color = svet.lin('#8a8278')
        nt.links.new(nz.outputs['Fac'], cr.inputs['Fac'])
        nt.links.new(cr.outputs['Color'], bsdf.inputs['Base Color'])
        m['zrno'] = 1
    return m


def krivka_tahu(nazev, tah, karta, mat, kol, r, zplosteni=0.3):
    """Tah jako tenká zploštělá trubička nad povrchem karty (dítě karty). Růst: data.bevel_factor_end 0 -> 1."""
    cu = bpy.data.curves.new(nazev, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 1
    cu.use_fill_caps = True
    try:
        cu.bevel_factor_mapping_end = 'SPLINE'
        cu.bevel_factor_mapping_start = 'SPLINE'
    except Exception:
        pass
    cu.twist_mode = 'Z_UP'
    sp = cu.splines.new('POLY')
    sp.points.add(len(tah.uv) - 1)
    zc = 0.00004 / zplosteni + r            # spodek trubičky 0,04 mm nad papírem
    for p, (u, v) in zip(sp.points, tah.uv):
        p.co = (u, v, zc, 1.0)
    cu.materials.append(mat)
    ob = bpy.data.objects.new(nazev, cu)
    kol.objects.link(ob)
    ob.parent = karta
    ob.matrix_parent_inverse = Matrix.Identity(4)
    ob.location = (0, 0, KARTA_T / 2)
    ob.scale = (1, 1, zplosteni)
    return ob


def kresba(nazev, karta, kol, mat, podil=0.5, seed=0, rostouci=False):
    """Kruh talíře a šrafy (podíl plnosti) na kartu. Vrátí [(objekt, Tah, druh)], druh 'kruh' | 'srafa'."""
    rnd = random.Random(seed)
    tahy = [(Tah(kruh_body(rnd if seed else None, 1.2 if seed else 0.0)), 'kruh')]
    if podil > 0:
        for b in srafy_body(podil, 21.0 if rostouci else rnd.uniform(18, 24), rnd, posun=0 if rostouci else rnd.uniform(-8, 8)):
            tahy.append((Tah(b), 'srafa'))
    vysl = []
    for i, (t, druh) in enumerate(tahy):
        ob = krivka_tahu('%s_%s_%02d' % (nazev, druh, i), t, karta, mat, kol, 0.00105 if druh == 'kruh' else 0.0007)
        vysl.append((ob, t, druh))
    return vysl


# ---------------------------------------------------------------- pomocné
def W():
    x, y, rz = SESTRA_CHODBA
    return Matrix.Translation(CHODBA + Vector((x, y, 0.0))) @ Matrix.Rotation(math.radians(rz), 4, 'Z')


def wv(v):
    """Pracovní souřadnice (rámec sestry) -> svět."""
    v = Vector(v) if len(v) == 3 else Vector((v[0], v[1], 0.0))
    return W() @ v


def wrot(rz):
    return SESTRA_CHODBA[2] + rz


def profil(t, a=0.18):
    """Poměr dráhy tahu v čase t (0..1): rozjezd a dojezd, uprostřed stálá rychlost (lichoběžník rychlosti)."""
    t = max(0.0, min(1.0, t))
    vmax = 1.0 / (1.0 - a)
    if t < a:
        return 0.5 * vmax * t * t / a
    if t > 1 - a:
        u = 1 - t
        return 1.0 - 0.5 * vmax * u * u / a
    return 0.5 * vmax * a + vmax * (t - a)


def look_at(loc, cil, nahoru):
    """Rotace kamery: -Z míří na cíl, +Y co nejblíž vektoru 'nahoru' (i při pohledu kolmo dolů)."""
    f = (Vector(cil) - Vector(loc)).normalized()
    up = Vector(nahoru)
    r = f.cross(up)
    if r.length < 1e-6:
        r = f.cross(Vector((0, 1, 0)))
    r.normalize()
    u = r.cross(f).normalized()
    m = Matrix((r, u, -f)).transposed()
    return m.to_quaternion()


def unavene_svetlo():
    """Dnešní stav: chladnější bílá a méně slunce než v Dosytě (pořád den a světlý porcelánový styl)."""
    for ob in bpy.data.objects:
        if ob.type != 'LIGHT':
            continue
        if ob.name.startswith('chodba_slunce'):
            ob.data.energy = 0.55
            ob.data.color = (0.90, 0.95, 1.0)
        elif ob.name.startswith('chodba_okno'):
            ob.data.energy = 320
            ob.data.color = (0.88, 0.93, 1.0)
        elif ob.name.startswith('chodba_svetlo'):
            ob.data.color = (0.92, 0.96, 1.0)
    w = bpy.context.scene.world
    for n in w.node_tree.nodes:
        if n.type == 'BACKGROUND':
            if abs(n.inputs['Strength'].default_value - 0.25) < 1e-3:
                n.inputs['Color'].default_value = svet.lin('#e1e9f1')     # okolní světlo o kus studenější
            else:
                n.inputs['Color'].default_value = svet.lin('#eef3f7')


def uklid_vozik(koren):
    """Ondrův vozík v chodbě má podnosy s víky. Podle zadání jsou podnosy bez vík: víka a lístečky na nich schovat."""
    for ob in koren.children_recursive:
        if ob.name.startswith(('kryt_talire', 'kryt_zebro', 'miska_vicko')):
            ob.hide_render = True
            ob.hide_viewport = True
    for ob in koren.children_recursive:
        if ob.name.startswith('vozik') and ob.type == 'EMPTY':
            for d in ob.children_recursive:
                if d.name.startswith('listek'):
                    d.hide_render = True
                    d.hide_viewport = True


# ---------------------------------------------------------------- stavba
def postav(a):
    vzorky = a.vzorky or (12 if a.animatik else 48 if a.nahled else 64)
    procenta = a.procenta or (100 if a.final else 50)
    koreny = svet.postav_svet()                 # svet.materialy() + svet.pridej_ao()
    M = {}
    for k in list(svet.MAT):
        M[k] = svet.MAT[k]
    for nazev, (k, _) in koreny.items():
        nech = (nazev == 'Chodba_vozik')
        k.hide_render = not nech
        lc = ps._vrstva(k)
        if lc is not None and not nech:
            lc.exclude = True                   # ostatní místa se nevyhodnocují
    uklid_vozik(koreny['Chodba_vozik'][1])
    kol = svet.kolekce('Pribeh3')
    ps.nastav_render(a.engine, vzorky, '1920x1080', procenta)
    unavene_svetlo()
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, DELKA

    # bílá skříňka (Ondrova svet.skrinka) u stěny chodby před sestrou, na ní podnos po obědě a hromádka karet
    svet.skrinka(kol, None, wv(SKRINKA['loc']), wrot(SKRINKA['rotz']), M, sirka=SKRINKA['sirka'])
    po = ps.obed(kol, None, M, 'po_obede', loc=wv(PODNOS['loc']), rotz=wrot(PODNOS['rotz']), seed=3, nazev='podnos_po_obede')
    M['karta'] = svet.material('karta3', '#fcfbf7', 0.82, lesk=0.25)
    tuzka = material_tuzka()
    # hromádka karet z dnešního dne: kruhy a šrafy od oka, různě plné talíře, bez textu
    rnd = random.Random(11)
    hl = HROMADKA
    zakl = wv((hl['loc'][0], hl['loc'][1], 0.0))
    karty = []
    vrch = hl['loc'][2]
    podily = [0.5, 1.0, 0.25, 0.75, 0.5, 0.0, 1.0, 0.5, 0.25, 0.75, 0.5]
    for i in range(hl['pocet']):
        z = hl['loc'][2] + KARTA_T / 2 + i * (KARTA_T + 0.00012)
        dx, dy = rnd.uniform(-0.007, 0.007), rnd.uniform(-0.008, 0.008)
        rz = wrot(hl['rotz'] + rnd.uniform(-5, 5))
        ob = svet.kvadr('hromadka_karta_%02d' % i, (KARTA_W, KARTA_H, KARTA_T), zakl + Vector((dx, dy, z)), M['karta'], kol,
                        rot=(rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), rz))
        karty.append(ob)
        vrch = z + KARTA_T / 2
        if i >= hl['pocet'] - 3:                 # vidět jsou jen vrchní karty
            kresba('hromadka_kresba_%02d' % i, ob, kol, tuzka, podily[i], seed=30 + i)
    # sestra s deskami a tužkou (telefon se nenačítá); papír z knihovny nahradí naše karta s kresbou
    s = ps.sestra(kol, M, loc=(0, 0), rotz=0, desky=True, pero=True)
    rig = s['rig']
    Wm = W()
    rig.location = Wm.translation
    rig.rotation_euler = (0, 0, math.radians(SESTRA_CHODBA[2]))
    papir = bpy.data.objects.get('DESKY_PAPIR')
    if papir is not None:
        papir.hide_render = True
        papir.hide_viewport = True
    karta = svet.kvadr('karta_sestry', (KARTA_W, KARTA_H, KARTA_T), (0, 0, 0), M['karta'], kol)
    karta.rotation_mode = 'QUATERNION'
    tahy = kresba('karta_kresba', karta, kol, tuzka, 0.5, seed=0, rostouci=True)
    svet.pridej_ao()
    return dict(M=M, kol=kol, s=s, rig=rig, karta=karta, tahy=tahy, podnos=po, hromadka=karty, vrch=vrch,
                zakl=zakl, kamera=svet.kamera_obj())


# ---------------------------------------------------------------- děj
def akce_pise(s, f0, f1, a0=22, a1=98):
    """Akce 'pise' (stojí, levá ruka drží desky, pravá píše) jen ze stabilní části a0..a1 natažená na f0..f1.
    (Na 1. a 128. snímku akce mají desky a pero nulové měřítko, proto se okraje akce nepoužívají.)"""
    rig = s['rig']
    ad = rig.animation_data_create()
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    ad.action = None
    a = s['akce']['pise']
    tr = ad.nla_tracks.new()
    tr.name = 'pise'
    st = tr.strips.new('pise', f0, a)
    try:
        if a.slots and st.action_slot is None:
            st.action_slot = a.slots[0]
    except Exception:
        pass
    st.action_frame_start = a0
    st.action_frame_end = a1
    st.scale = (f1 - f0) / float(a1 - a0)
    st.use_auto_blend = False
    st.blend_in = st.blend_out = 0
    st.extrapolation = 'HOLD'
    return st


def plan_tuzky(tahy):
    """Rozvrh tahů: pro každý tah (objekt, Tah, f_od, f_do). Vrátí i konec šrafování."""
    plan = []
    kruh = [t for t in tahy if t[2] == 'kruh'][0]
    plan.append((kruh[0], kruh[1], F_KRUH0, F_KRUH1))
    f = F_SRAFY0
    for ob, t, druh in tahy:
        if druh != 'srafa':
            continue
        n = max(3, int(round(t.L / RYCHLOST_SRAF)))
        plan.append((ob, t, f, f + n))
        f += n + SKOK_SRAF
    return plan, f - SKOK_SRAF


def spicka_lokalne(plan, f):
    """Kde má být špička tužky na snímku f v místních souřadnicích karty (u, v, výška nad papírem)."""
    kruh = plan[0]
    if f <= kruh[2]:
        u, v = kruh[1].bod(0.0)
        w = svet.faze(f, F_PRILOZ, kruh[2])
        return (u + 0.012 * (1 - w), v - 0.02 * (1 - w), DOTYK + 0.03 * (1 - w))
    for i, (ob, t, f0, f1) in enumerate(plan):
        if f0 <= f <= f1:
            p = profil((f - f0) / float(f1 - f0)) if f1 > f0 else 1.0
            u, v = t.bod(p)
            return (u, v, DOTYK)
        if i + 1 < len(plan) and f1 < f < plan[i + 1][2]:
            a = t.bod(1.0)
            b = plan[i + 1][1].bod(0.0)
            w = svet.faze(f, f1, plan[i + 1][2])
            zdvih = (0.009 if i == 0 else 0.0035) * math.sin(math.pi * w)
            return (a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, DOTYK + zdvih)
    return None


def animuj(sv):
    sc = bpy.context.scene
    s, rig, karta = sv['s'], sv['rig'], sv['karta']
    plan, f_srafy1 = plan_tuzky(sv['tahy'])
    F_ZVEDNI = f_srafy1 + 1               # tužka se zvedne z papíru
    F_K0 = f_srafy1 + 9                   # karta se zvedne z desek (tužka s rukou už je na jejím rohu)
    F_K1 = F_K0 + F_KARTA_TRVANI          # karta dosedne na hromádku
    F_PUST = F_K1 + 2
    print('[klip3] šrafy do %d, karta %d-%d, konec kamery %d, délka %d' % (f_srafy1, F_K0, F_K1, F_KONEC_KAMERY, DELKA))
    akce_pise(s, 1, DELKA)
    # růst tahů: skryté do začátku, pak bevel_factor_end podle stejného profilu, jakým jede tužka
    for ob, t, f0, f1 in plan:
        cu = ob.data
        ob.hide_render = True
        ob.keyframe_insert('hide_render', frame=1)
        ob.keyframe_insert('hide_render', frame=f0 - 1)
        ob.hide_render = False
        ob.keyframe_insert('hide_render', frame=f0)
        for f in range(f0, f1 + 1):
            cu.bevel_factor_end = max(0.002, profil((f - f0) / float(f1 - f0)))
            cu.keyframe_insert('bevel_factor_end', frame=f)
    # IK pravé ruky: vliv 1 po celý klip (tužka po čáře, pak roh karty, nakonec ruka dolů k boku)
    ik_r, cil_r = s['ik'][1], s['cile'][1]
    ik_r.influence = 1.0
    ik_r.keyframe_insert('influence', frame=1)
    # IK levé ruky: do zvednutí karty drží desky podle akce, pak je spustí k levému boku (ať nezacloní hromádku)
    ik_l, cil_l = s['ik'][0], s['cile'][0]
    F_DESKY0, F_DESKY1 = F_K0 + 4, F_K0 + 34
    for f in (1, F_DESKY0, F_DESKY0 + 6):
        ik_l.influence = svet.faze(f, F_DESKY0, F_DESKY0 + 6)
        ik_l.keyframe_insert('influence', frame=f)
    sc.frame_set(F_DESKY0)
    L0 = rig.matrix_world @ rig.pose.bones['RUKA.L'].head
    L1 = wv((0.235, -0.03, 0.86))
    for f in range(1, DELKA + 1):
        w = svet.faze(f, F_DESKY0, F_DESKY1)
        cil_l.location = L0.lerp(L1, w) + Vector((0, 0, 0.03 * math.sin(math.pi * w)))
        cil_l.keyframe_insert('location', frame=f)
    R1 = wv((-0.235, -0.03, 0.88))           # pravé zápěstí po puštění karty u pravého boku
    E_pust = None
    pero = bpy.data.objects['PERO']
    desky = bpy.data.objects['DESKY']
    # cílová poloha karty na hromádce: o kousek pootočená, ať je vidět i karta pod ní
    hl = HROMADKA
    k_cil = (sv['zakl'] + Vector((0.004, -0.006, sv['vrch'] + KARTA_T / 2 + 0.00012)))
    q_cil = Matrix.Rotation(math.radians(wrot(hl['rotz'] + 6.0)), 4, 'Z').to_quaternion()
    M_cil = Matrix.Translation(k_cil) @ q_cil.to_matrix().to_4x4()
    M_k0 = None
    c = Vector((0, 0, 0))
    t0 = time.time()
    for f in range(1, DELKA + 1):
        sc.frame_set(f)
        # 1) karta: v deskách, pak cesta na hromádku
        if f <= F_K0:
            Mk = desky.matrix_world @ Matrix.Translation(KARTA_V_DESKACH)
            if f == F_K0:
                M_k0 = Mk.copy()
        elif f < F_K1:
            u = profil((f - F_K0) / float(F_K1 - F_K0), 0.3)
            l0, q0, _ = M_k0.decompose()
            n0 = q0 @ Vector((0, 0, 1))
            y0 = q0 @ Vector((0, 1, 0))
            p1 = l0 + n0 * 0.05 - y0 * 0.02            # nejdřív ji zvedne z desek
            p2 = k_cil + Vector((0, 0, 0.08))          # pak shora dosedne na hromádku
            uu = 1 - u
            pos = uu ** 3 * l0 + 3 * uu * uu * u * p1 + 3 * uu * u * u * p2 + u ** 3 * k_cil
            q = q0.slerp(q_cil, svet.faze(u, 0.12, 0.85))
            Mk = Matrix.Translation(pos) @ q.to_matrix().to_4x4()
        else:
            Mk = M_cil
        karta.matrix_world = Mk
        karta.keyframe_insert('location', frame=f)
        karta.keyframe_insert('rotation_quaternion', frame=f)
        # 2) kam míří špička tužky
        if f < F_ZVEDNI:
            lok = spicka_lokalne(plan, f)
            D = Mk @ Vector((lok[0], lok[1], KARTA_T / 2 + lok[2]))
        else:
            # po šrafách: tužka se zvedne a přesune na pravý dolní roh karty, s ním kartu odnese
            roh = Vector((0.07, -0.105, KARTA_T / 2 + DOTYK + 0.0015))
            konec = plan[-1][1].bod(1.0)
            if f <= F_K0:
                w = svet.faze(f, F_ZVEDNI, F_K0 - 1)
                lok = Vector((konec[0], konec[1], KARTA_T / 2 + DOTYK)).lerp(roh, w)
                lok.z += 0.02 * math.sin(math.pi * w)
                D = Mk @ lok
            else:
                D = Mk @ roh
        # 3) IK: cíl zápěstí tak, aby špička pera byla v D (pero drží rotaci ruky z akce, takže stačí posun)
        if f > F_PUST:
            # karta leží, ruka s tužkou se zvedne a klesne k pravému boku
            w = svet.faze(f, F_PUST, F_PUST + 16)
            E = E_pust.lerp(R1, w) + Vector((0, 0, 0.06 * math.sin(math.pi * min(1.0, w * 1.3))))
            cil_r.location = E
            cil_r.keyframe_insert('location', frame=f)
            continue
        E = D - c
        if True:
            for _ in range(4):
                cil_r.location = E
                bpy.context.view_layer.update()
                T = pero.matrix_world @ SPICKA_PERA
                c = T - E                      # posun zápěstí -> špička (stálý, dokud ruka dosáhne)
                chyba = D - T
                if chyba.length < 0.0004:
                    break
                E = E + chyba
        cil_r.location = E
        cil_r.keyframe_insert('location', frame=f)
        E_pust = E.copy()
    print('[klip3] zapečeno %d snímků za %.1f s' % (DELKA, time.time() - t0))
    kamera(sv, F_K0, F_K1)
    sc.frame_set(DELKA)
    return dict(plan=plan, F_K0=F_K0, F_K1=F_K1)


def kamera(sv, F_K0, F_K1):
    """Kamera blízko u karty a ruky s tužkou (pohled shora, desky vpravo od středu, levá třetina podlaha v neostrosti),
    pak pomalu sjede za kartou na hromádku a od F_KONEC_KAMERY stojí."""
    cam = sv['kamera']
    cd = cam.data
    cam.animation_data_clear()
    cd.animation_data_clear()
    cd.sensor_width = 36
    cd.dof.use_dof = True
    nahoru = W().to_3x3() @ Vector((0, -1, 0))          # nahoru v obraze = od sestry pryč
    # zleva od sestry, mimo její obrys: hlava a rameno mimo záběr, desky vpravo od středu, ruka s tužkou zprava
    A_loc, A_cil, A_lens = Vector((0.62, 0.05, 1.80)), Vector((0.076, -0.31, 1.10)), 58.0
    A2_loc = Vector((0.59, 0.02, 1.77))                 # pomalý nájezd během kreslení
    # konec: shora zleva na hromádku na skříňce, podnos vpravo, vlevo klidná bílá skříňka a stěna
    B_loc, B_cil, B_lens = Vector((0.34, -0.06, 1.66)), Vector((-0.06, -0.49, 0.92)), 40.0
    karta_stred = Vector((0.03, -0.31, 1.14))
    hromadka = Vector((HROMADKA['loc'][0], HROMADKA['loc'][1], 0.925))
    f_jizda0 = F_K0 - 6
    for f in range(1, DELKA + 1):
        w_najezd = svet.faze(f, 1, f_jizda0)
        w = svet.faze(f, f_jizda0, F_KONEC_KAMERY)
        loc = A_loc.lerp(A2_loc, w_najezd).lerp(B_loc, w)
        cil = A_cil.lerp(B_cil, w)
        lens = A_lens + (B_lens - A_lens) * w
        ostrost = karta_stred.lerp(hromadka, svet.faze(f, f_jizda0 + 4, F_K1 + 4))
        Lw, Cw = wv(loc), wv(cil)
        cam.location = Lw
        cam.rotation_mode = 'QUATERNION'
        cam.rotation_quaternion = look_at(Lw, Cw, nahoru)
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
        cd.lens = lens
        cd.keyframe_insert('lens', frame=f)
        cd.dof.focus_distance = (wv(ostrost) - Lw).length
        cd.dof.aperture_fstop = 3.2
        cd.dof.keyframe_insert('focus_distance', frame=f)
        cd.dof.keyframe_insert('aperture_fstop', frame=f)


# ---------------------------------------------------------------- render
def render_snimky(snimky, adr):
    sc = bpy.context.scene
    os.makedirs(adr, exist_ok=True)
    vysl = []
    for f in snimky:
        sc.frame_set(f)
        cesta = os.path.join(adr, 'f_%04d.jpg' % f)
        sc.render.filepath = cesta
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print('[klip3] snímek %d  %.1f s  %s' % (f, time.time() - t, cesta))
        vysl.append(cesta)
    return vysl


def render_anim(adr):
    sc = bpy.context.scene
    shutil.rmtree(adr, ignore_errors=True)
    os.makedirs(adr, exist_ok=True)
    sc.render.filepath = os.path.join(adr, 'f_####')
    sc.render.image_settings.quality = 94
    t = time.time()
    bpy.ops.render.render(animation=True)
    print('[klip3] animace %d snímků za %.1f s' % (DELKA, time.time() - t))


def main():
    a = ps.argumenty()
    if not (a.nahled or a.animatik or a.final or a.jen_snimky):
        a.nahled = True
    t0 = time.time()
    sv = postav(a)
    print('[klip3] stavba %.1f s' % (time.time() - t0))
    animuj(sv)
    os.makedirs(PRACE, exist_ok=True)
    if '--blend' in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(PRACE, 'klip3.blend'))
    if a.jen_snimky:
        render_snimky([int(x) for x in a.jen_snimky.split(',')], a.vystup or os.path.join(PRACE, 'snimky'))
    if a.nahled:
        sc = bpy.context.scene
        cesta = render_snimky([DELKA], a.vystup or os.path.join(PRACE, 'nahled'))[0]
        cil = os.path.join(TU, 'nahled-3.jpg')
        if sc.render.resolution_percentage == 50:
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', cesta, '-q:v', '2', cil], check=True)
        else:
            ps.zmensi(cesta, cil, 960, 540, 90)
        print('[klip3] náhled', cil)
    if a.animatik:
        adr = os.path.join(PRACE, 'animatik')
        render_anim(adr)
        mp4 = os.path.join(PRACE, 'animatik.mp4')
        ps.sloz_video(adr, mp4, crf=23)
    if a.final:
        adr = a.vystup or os.path.join(PRACE, 'final')
        render_anim(adr)
        ps.sloz_video(adr, os.path.join(MEDIA, NAZEV + '.mp4'), os.path.join(MEDIA, NAZEV + '.jpg'),
                      os.path.join(TU, 'nahled-3.jpg'), crf=20)
    print('[klip3] hotovo za %.1f s' % (time.time() - t0))


if __name__ == '__main__':
    main()
