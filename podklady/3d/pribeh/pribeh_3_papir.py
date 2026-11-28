# -*- coding: utf-8 -*-
"""
Dosyta · příběh, klip 3 (slajd 2): pribeh-3-papir.mp4 = „Dnešní stav“.

Chodba oddělení u vozíku (Ondrův svět ze svet.py, jen se importuje; víka na podnosech ve vozíku jsou schovaná).
Sestra v bílém stojí u bílé skříňky (svet.skrinka) u stěny chodby, vedle sebe na ní má podnos po obědě
(pečeně celá, brambory napůl, jako v klipu 2). Tužkou nakreslí do papírové karty na deskách kruh talíře
a vyšrafuje půlku (kruh a šrafy z karta-kresba.svg, bez „½“ a bez textu). Kresba roste tahem, hrot tužky ji opravdu
vede (IK pravé ruky jde po čáře). Tužka je v pěsti (násada vchází do palčáku, ven kouká přední kus s hrotem).
Kartu pak vysune zpod klipu, zvedne od desek a roh karty drží v palčáku (ruka se s kartou natáčí, úchop je pevný),
položí ji na štos dnešních karet na skříňce, ruku zvedne a odvede k pravému boku. Desky levá ruka spustí k tělu,
až je karta od nich daleko. Kamera zleva od sestry (hlava a rameno mimo záběr) sjede za kartou na štos a na konci stojí.
Světlo je o kus studenější a „unavené“ (méně slunce, chladnější bílá), pořád ale světlé a porcelánové.
Levá třetina obrazu (x < 640) zůstává klidná.

Spuštění z kořene repa (Blender: Mac /opt/homebrew/bin/blender,
Windows "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"):
  blender -b -P podklady/3d/pribeh/pribeh_3_papir.py -- --nahled
  … -- --nahled          poslední snímek 960 x 540 -> podklady/3d/pribeh/nahled-3.jpg (+ kopie do _prace/pribeh-3-papir/nahled)
  … -- --animatik        celý klip 960 x 540 s málo vzorky -> _prace/pribeh-3-papir/animatik.mp4
  … -- --final           1920 x 1080 -> prezentace/v3/media/pribeh-3-papir.mp4 + .jpg a podklady/3d/pribeh/nahled-3.jpg
  … -- --blend [CESTA]   scéna s dějem (bez renderu) -> podklady/3d/pribeh/sceny/pribeh-3-papir.blend
  … -- --jen-snimky 1,90,150,210 [--procenta 50] [--vzorky 16]   vybrané snímky do _prace/pribeh-3-papir/snimky
Další volby: --prace ADRESAR (výchozí podklady/3d/pribeh/_prace/pribeh-3-papir), --vzorky N, --procenta P,
--vystup ADRESAR, --engine CYCLES.

Děj (30 fps) je funkce času; délka se spočítá z délky šraf (konstanty F_* a RYCHLOST_SRAF níž), vychází 235 snímků = 7,83 s.
"""
import bpy
import bmesh
import math
import os
import sys
import time
import random
import shutil
import subprocess
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree

TU = os.path.dirname(os.path.abspath(__file__))
if TU not in sys.path:
    sys.path.insert(0, TU)
sys.dont_write_bytecode = True
import pribeh_spolecne as ps  # noqa: E402  (společný modul klipů 1–3, importuje svet.py bez změn)

svet = ps.svet
NAZEV = 'pribeh-3-papir'
PRACE = ps.prace(NAZEV)          # přepíše --prace
MEDIA = ps.MEDIA
DELKA = 228                      # přepočítá se v animuj() z délky šraf (konec kamery + 0,8 s stání)

# ---------------------------------------------------------------- rozestavění (pracovní rámec = kořen sestry)
# Pracovní rámec: sestra stojí v počátku a dívá se do -y, její pravá ruka je v -x (konvence figuriny.blend).
# Do chodby (svet.MISTA['Chodba_vozik'] = (40, 0, 0)) ho posadí matice W(): sestra stojí čelem k pravé stěně chodby
# kousek za vozíkem, před sebou má bílou skříňku (svet.skrinka), na ní podnos po obědě a štos karet.
CHODBA = Vector(svet.MISTA['Chodba_vozik'][1])
SESTRA_CHODBA = (0.45, 2.30, 90.0)        # x, y v chodbě, natočení (90 = dívá se do +x, ke stěně se skříňkou)
SKRINKA = dict(loc=(-0.05, -0.495), rotz=180.0, sirka=1.4, vyska=0.92)   # dvířka k sestře, záda u stěny
PODNOS = dict(loc=(-0.43, -0.50, 0.92), rotz=-90.0)        # podnos po obědě vpravo, talíř dál od sestry
HROMADKA = dict(loc=(-0.10, -0.50, 0.92), rotz=183.0, pocet=26)   # štos dnešních karet, čelem k sestře
KARTA_W, KARTA_H, KARTA_T = 0.205, 0.27, 0.0006            # papírová karta (stejně velká jako papír v deskách)
KARTA_V_DESKACH = Vector((0.0, -0.004, 0.0035 + KARTA_T / 2))  # střed karty v místních souřadnicích objektu DESKY
SPICKA_PERA = Vector((0.0, -0.0668, 0.0))                  # hrot tužky (TUZKA_MODEL) v místních souřadnicích objektu PERO
DOTYK = 0.0004                                             # hrot tužky nad papírem (sedí na čáře, ta je 0,5–0,7 mm vysoká)

# tužka v pěsti: posun a naklopení objektu PERO vůči palčáku (počítá se v uchop_pera(), drží přes kost PERO celý klip)
PERO_KOLMO = 0.021        # m: osa tužky ke středu palčáku (násada vchází do palčáku mezi „palec“ a dlaň)
PERO_DOPREDU = 0.050      # m: tužka víc dopředu po své ose (z pěsti kouká přední kus s hrotem)
PERO_NAKLON = 10.0        # °: strměji k papíru

# ---------------------------------------------------------------- časy (snímky)
F_PRILOZ = 1        # tužka se snáší na začátek kruhu
F_KRUH0 = 12        # kreslí kruh
F_KRUH1 = 50
F_SRAFY0 = 58       # šrafy přes půlku (konec se spočítá z délek tahů)
RYCHLOST_SRAF = 0.0155   # m za snímek (~0,47 m/s)
SKOK_SRAF = 3       # snímky na přeskok mezi šrafami
F_PRESUN = 12       # snímky: tužka z konce šraf k rohu karty (úchop)
F_KARTA_TRVANI = 46  # vysunutí zpod klipu, zvednutí a cesta na štos
VYSUN = 0.058       # m: karta se nejdřív vysune zpod klipu skoro naplocho
ZDVIH = 0.09        # m: pak se zvedne od desek
BOK = 0.20          # m: řídicí bod dráhy bokem podél desek (karta vyjede z jejich obrysu, než klesne)
F_STANI = 24        # na konci kamera stojí 0,8 s
F_KONEC_KAMERY = 200  # přepočítá se: F_K1 + 16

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


def tuzka_model(pero, kol, M):
    """Šestihranná tužka v barvě --tuzka (#8a8278) se seřezaným dřevem a grafitovým hrotem místo modrého pera
    z knihovny. Dítě objektu PERO (stejné místní souřadnice: osa y, hrot v -y), PERO samo se schová."""
    M['tuzka_telo'] = svet.material('tuzka_telo', '#8a8278', 0.6, lesk=0.3)
    M['tuzka_drevo'] = svet.material('tuzka_drevo', '#e4d6bd', 0.75, lesk=0.25)
    M['tuzka_tuha'] = svet.material('tuzka_tuha', '#5e5850', 0.5, lesk=0.4)
    r = 0.0037
    kruhy = [(0.066, r, 0), (-0.046, r, 0), (-0.0615, 0.00115, 1), (-0.0666, 0.00022, 2)]
    bm = bmesh.new()
    prst = []
    for y, rr, _ in kruhy:
        prst.append([bm.verts.new((rr * math.cos(math.pi / 3 * k + math.pi / 6), y, rr * math.sin(math.pi / 3 * k + math.pi / 6)))
                     for k in range(6)])
    spicka = bm.verts.new((0.0, SPICKA_PERA.y, 0.0))
    for i in range(len(prst) - 1):
        a, b = prst[i], prst[i + 1]
        mat = kruhy[i + 1][2]
        for k in range(6):
            f = bm.faces.new((a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]))
            f.material_index = mat
    for k in range(6):
        f = bm.faces.new((prst[-1][k], prst[-1][(k + 1) % 6], spicka))
        f.material_index = 2
    f = bm.faces.new(list(reversed(prst[0])))
    f.material_index = 0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('tuzka_sestry')
    bm.to_mesh(me)
    bm.free()
    for k in ('tuzka_telo', 'tuzka_drevo', 'tuzka_tuha'):
        me.materials.append(M[k])
    ob = bpy.data.objects.new('tuzka_sestry', me)
    kol.objects.link(ob)
    ob.parent = pero
    ob.matrix_parent_inverse = Matrix.Identity(4)
    pero.hide_render = True
    try:
        pero.hide_set(True)
    except Exception:
        pass
    return ob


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
    """Dnešní stav: chladnější bílá a méně slunce než v Dosytě (pořád den a světlý porcelánový styl).
    Unavenost dělá teplota světla, ne šeď: expozice skoro jako u Ondry, chladné okno a stropní světla."""
    for ob in bpy.data.objects:
        if ob.type != 'LIGHT':
            continue
        if ob.name.startswith('chodba_slunce'):
            ob.data.energy = 0.45
            ob.data.color = (0.82, 0.91, 1.0)
        elif ob.name.startswith('chodba_okno'):
            ob.data.energy = 320
            ob.data.color = (0.76, 0.87, 1.0)
        elif ob.name.startswith('chodba_svetlo'):
            ob.data.color = (0.80, 0.89, 1.0)
    w = bpy.context.scene.world
    for n in w.node_tree.nodes:
        if n.type == 'BACKGROUND':
            if abs(n.inputs['Strength'].default_value - 0.25) < 1e-3:
                n.inputs['Color'].default_value = svet.lin('#c9d8ea')     # okolní světlo studenější
            else:
                n.inputs['Color'].default_value = svet.lin('#eaf1f8')
    bpy.context.scene.view_settings.exposure = 0.05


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

    # bílá skříňka (Ondrova svet.skrinka) u stěny chodby před sestrou, na ní podnos po obědě a štos karet
    svet.skrinka(kol, None, wv(SKRINKA['loc']), wrot(SKRINKA['rotz']), M, sirka=SKRINKA['sirka'])
    po = ps.obed(kol, None, M, 'po_obede', loc=wv(PODNOS['loc']), rotz=wrot(PODNOS['rotz']), seed=3, nazev='podnos_po_obede')
    M['karta'] = svet.material('karta3', '#fcfbf7', 0.82, lesk=0.25)
    tuzka = material_tuzka()
    # štos karet z dnešního dne: rozházené karty, na vrchních kruhy a šrafy od oka (různě plné talíře), bez textu
    rnd = random.Random(11)
    hl = HROMADKA
    zakl = wv((hl['loc'][0], hl['loc'][1], 0.0))
    karty = []
    vrch = hl['loc'][2]
    podily = [0.75, 0.25, 1.0, 0.5, 0.0, 0.75, 1.0, 0.25]      # posledních 8 karet (kresba vykukuje zpod vrchní)
    for i in range(hl['pocet']):
        z = hl['loc'][2] + KARTA_T / 2 + i * (KARTA_T + 0.00012)
        dx, dy = rnd.uniform(-0.022, 0.022), rnd.uniform(-0.024, 0.024)
        rz = wrot(hl['rotz'] + rnd.uniform(-11, 11))
        ob = svet.kvadr('hromadka_karta_%02d' % i, (KARTA_W, KARTA_H, KARTA_T), zakl + Vector((dx, dy, z)), M['karta'], kol,
                        rot=(rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), rz))
        karty.append(ob)
        vrch = z + KARTA_T / 2
        j = i - (hl['pocet'] - len(podily))
        if j >= 0:
            kresba('hromadka_kresba_%02d' % i, ob, kol, tuzka, podily[j], seed=30 + i)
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
    tuzka_model(s['pero'], kol, M)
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


def stred_palcaku(rig):
    rb = rig.pose.bones['RUKA.R']
    return rig.matrix_world @ ((rb.head + rb.tail) / 2)


def uchop_pera(sv, f=60):
    """Tužka v pěsti: PERO (dítě kosti PERO, ta je dítětem RUKA.R) se posune osou ke středu palčáku, kus dopředu
    a o PERO_NAKLON strměji k papíru. Posun je v rámci kosti, takže drží po celý klip; IK pak hrot vede po čáře."""
    sc = bpy.context.scene
    rig = sv['rig']
    pero = sv['s']['pero']
    desky = bpy.data.objects['DESKY']
    sc.frame_set(f)
    bpy.context.view_layer.update()
    Mp = pero.matrix_world.copy()
    T = Mp @ SPICKA_PERA
    osa = (Mp.to_3x3() @ Vector((0, -1, 0))).normalized()        # k hrotu
    n = (desky.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()
    C = stred_palcaku(rig)
    tc = (C - T).dot(-osa)
    bod = T - osa * tc
    dn = (C - bod).normalized()
    k = osa.cross(-n).normalized()
    R = Matrix.Translation(bod) @ Matrix.Rotation(math.radians(PERO_NAKLON), 4, k) @ Matrix.Translation(-bod)
    pero.matrix_world = Matrix.Translation(dn * PERO_KOLMO + osa * PERO_DOPREDU) @ R @ Mp
    bpy.context.view_layer.update()
    osa2 = (pero.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()
    print('[klip3] tužka v pěsti: osa %.3f m od středu palčáku -> %.3f, úhel k papíru %.0f° -> %.0f°' % (
        (C - bod).length, ((C - pero.matrix_world @ SPICKA_PERA).cross(osa2)).length,
        90 - math.degrees(osa.angle(-n)), 90 - math.degrees(osa2.angle(-n))))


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


SEVRENI = 0.011     # m: o kolik se palčák při sevření zanoří pod nejnižší bod do roviny karty (roh je pak uvnitř)


def roh_uchopu(sv, Mk, hrot):
    """Úchop rohu karty palčákem. V pozici psaní (hrot na kartě v bodě hrot = (u, v)) změří spodek palčáku nad
    rovinou karty (výška h_min) a jeho průřez ve výšce h_c = h_min + SEVRENI (mřížka bodů, test uvnitř/vně sítě).
    Vrátí (u, v, h_c): kam dát hrot (při sevření o h_c níž), aby těžiště průřezu, tedy střed sevření, padlo na
    pravý dolní roh karty. Roh je pak 1,5–2 cm uvnitř palčáku a pod ním vyčuhuje spodek palčáku (sevření)."""
    telo = bpy.data.objects['SESTRA_TELO']
    dg = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(telo, dg)
    Mi = telo.matrix_world.inverted()
    Mki = Mk.inverted()
    ev = telo.evaluated_get(dg)
    me = ev.to_mesh()
    gi = telo.vertex_groups['RUKA.R'].index
    h = []
    if len(me.vertices) == len(telo.data.vertices):
        for v in telo.data.vertices:
            if any(g.group == gi and g.weight > 0.5 for g in v.groups):
                h.append((Mki @ (telo.matrix_world @ me.vertices[v.index].co)).z)
    ev.to_mesh_clear()
    h_min = min(h) if h else 0.012
    h_c = h_min + SEVRENI
    body = []
    for z in (h_c, h_c - 0.003):
        for iu in range(-45, 46):
            for iv in range(-45, 46):
                u, v = hrot[0] + iu * 0.0025, hrot[1] + iv * 0.0025
                q = Mi @ (Mk @ Vector((u, v, z)))
                loc, nor, idx, dist = bvh.find_nearest(q)
                if loc is not None and (q - loc).dot(nor) < 0 and dist > 0.003:
                    body.append((u, v))
    roh = Vector((KARTA_W / 2 - 0.004, -KARTA_H / 2 + 0.004))
    if len(body) < 12:
        print('[klip3] POZOR: průřez palčáku nenalezen (%d bodů, h_min %.3f), úchop odhadem' % (len(body), h_min))
        return (0.074, -0.108, h_c)
    cu = sum(b[0] for b in body) / len(body)
    cv = sum(b[1] for b in body) / len(body)
    du, dv = cu - hrot[0], cv - hrot[1]
    print('[klip3] palčák nad kartou h_min %.3f, průřez v %.3f: %d bodů, u %.3f..%.3f, v %.3f..%.3f, těžiště od hrotu (%.3f, %.3f)' % (
        h_min, h_c, len(body), min(b[0] for b in body), max(b[0] for b in body), min(b[1] for b in body), max(b[1] for b in body),
        du, dv))
    return (roh.x - du, roh.y - dv, h_c)


def animuj(sv):
    global DELKA, F_KONEC_KAMERY
    sc = bpy.context.scene
    s, rig, karta = sv['s'], sv['rig'], sv['karta']
    plan, f_srafy1 = plan_tuzky(sv['tahy'])
    F_ZVEDNI = f_srafy1 + 1               # tužka se zvedne z papíru
    F_K0 = f_srafy1 + 1 + F_PRESUN        # karta se začne vysouvat (roh už je v palčáku)
    F_K1 = F_K0 + F_KARTA_TRVANI          # karta dosedne na štos
    F_PUST = F_K1 + 2
    F_KONEC_KAMERY = F_K1 + 16
    DELKA = F_KONEC_KAMERY + F_STANI
    sc.frame_end = DELKA
    print('[klip3] šrafy do %d, karta %d-%d, konec kamery %d, délka %d (%.2f s)' % (
        f_srafy1, F_K0, F_K1, F_KONEC_KAMERY, DELKA, DELKA / 30.0))
    akce_pise(s, 1, DELKA)
    uchop_pera(sv)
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
    # IK pravé ruky: vliv 1 po celý klip (tužka po čáře, pak úchop rohu karty, nakonec ruka nahoru a k boku)
    ik_r, cil_r = s['ik'][1], s['cile'][1]
    ik_r.influence = 1.0
    ik_r.keyframe_insert('influence', frame=1)
    # natočení ruky při nesení karty: IK_RUKA.R (podle ní se točí RUKA.R) kopíruje rotaci prázdného objektu,
    # který se točí stejně jako karta -> karta drží v palčáku pevně, hrot tužky na ní neklouže ani ji nepropíchne
    rot_e = bpy.data.objects.new('sestra_rot_ruka.R', None)
    sv['kol'].objects.link(rot_e)
    rot_e.rotation_mode = 'QUATERNION'
    pb_ik = rig.pose.bones['IK_RUKA.R']
    c_rot = pb_ik.constraints.new('COPY_ROTATION')
    c_rot.name = 'nese_kartu'
    c_rot.target = rot_e
    c_rot.influence = 0.0
    c_rot.keyframe_insert('influence', frame=1)
    # IK levé ruky: drží desky v poloze z akce s nepatrným pohupováním (živá ruka, ne stojan),
    # až je karta od desek daleko, spustí je dolů k tělu (za kartou, mimo ni i mimo levou třetinu)
    ik_l, cil_l = s['ik'][0], s['cile'][0]
    F_DESKY0, F_DESKY1 = F_K0 + 16, F_K0 + 46
    sc.frame_set(F_DESKY0)
    L0 = rig.matrix_world @ rig.pose.bones['RUKA.L'].head     # akce drží levé zápěstí v 22.-98. snímku na místě
    desky = bpy.data.objects['DESKY']
    n_desky = (desky.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()
    ik_l.influence = 1.0
    ik_l.keyframe_insert('influence', frame=1)
    osy = W().to_3x3()
    L_mezi = L0 - n_desky * 0.07 + osy @ Vector((0.05, 0.03, -0.03))  # nejdřív za kartu (od ní pryč), pak k levému boku
    L1 = wv((0.21, -0.03, 0.84))              # desky dolů k levému boku, pod dolním okrajem záběru
    for f in range(1, DELKA + 1):
        t = f / 30.0
        hup = osy @ Vector((0.0022 * math.sin(t * 2.1 + 0.4), 0.0015 * math.sin(t * 1.3 + 1.1), 0.0025 * math.sin(t * 1.7)))
        w = svet.faze(f, F_DESKY0, F_DESKY1)
        uu = 1 - w
        cesta = uu * uu * L0 + 2 * uu * w * L_mezi + w * w * L1      # kvadratická Bézierova křivka
        cil_l.location = cesta + hup * uu
        cil_l.keyframe_insert('location', frame=f)
    R1 = wv((-0.235, -0.03, 0.88))           # pravé zápěstí po puštění karty u pravého boku
    E_pust = None
    pero = s['pero']
    # cílová poloha karty na štosu: o kousek pootočená, ať je vidět i karta pod ní
    hl = HROMADKA
    k_cil = (sv['zakl'] + Vector((0.004, -0.006, sv['vrch'] + KARTA_T / 2 + 0.00012)))
    q_cil = Matrix.Rotation(math.radians(wrot(hl['rotz'] + 6.0)), 4, 'Z').to_quaternion()
    M_cil = Matrix.Translation(k_cil) @ q_cil.to_matrix().to_4x4()
    M_k0 = None
    q_ruka0 = None
    roh = None
    rohy = {}
    ruce = {}
    c = Vector((0, 0, 0))
    t0 = time.time()
    for f in range(1, DELKA + 1):
        sc.frame_set(f)
        # 1) karta: v deskách, pak vysunutí zpod klipu, zvednutí a cesta na štos
        if f <= F_K0:
            Mk = desky.matrix_world @ Matrix.Translation(KARTA_V_DESKACH)
            if f == F_K0:
                M_k0 = Mk.copy()
        elif f < F_K1:
            u = (f - F_K0) / float(F_K1 - F_K0)
            l0, q0, _ = M_k0.decompose()
            n0 = q0 @ Vector((0, 0, 1))
            y0 = q0 @ Vector((0, 1, 0))
            S = svet.faze(u, 0.0, 0.34)            # tlakem ruky ji vysune zpod klipu skoro naplocho (klip ji nepřekryje)
            H = svet.faze(u, 0.36, 0.64)           # sevře přečnívající roh a zvedne ji od desek
            Tt = svet.faze(u, 0.44, 1.0)           # a nese na štos, kam dosedne shora
            Q = l0 - y0 * (VYSUN * S) + n0 * (0.003 * S * S + ZDVIH * H)
            # nejdřív bokem před deskami (z jejich obrysu ven), teprve pak dolů na štos: karta deskami neprojede
            Qk = l0 - y0 * VYSUN + n0 * (0.003 + ZDVIH)
            bok = (k_cil - Qk) - n0 * (k_cil - Qk).dot(n0)
            bok = bok.normalized() if bok.length > 1e-6 else Vector((0, 0, 0))
            c1 = Q + bok * BOK + n0 * 0.03
            c2 = k_cil + Vector((0, 0, 0.10))
            uu = 1 - Tt
            pos = uu ** 3 * Q + 3 * uu * uu * Tt * c1 + 3 * uu * Tt * Tt * c2 + Tt ** 3 * k_cil
            q = q0.slerp(q_cil, svet.faze(u, 0.58, 0.95))   # natáčí se, až je od desek daleko
            Mk = Matrix.Translation(pos) @ q.to_matrix().to_4x4()
        else:
            Mk = M_cil
        uk = (f - F_K0) / float(F_K1 - F_K0)
        sevreni = svet.faze(uk, 0.24, 0.38) - svet.faze(uk, 0.86, 1.0)   # palčák sevře roh, při dosednutí ho pustí
        karta.matrix_world = Mk
        rohy[f] = Mk @ Vector((KARTA_W / 2, -KARTA_H / 2, 0.0))
        karta.keyframe_insert('location', frame=f)
        karta.keyframe_insert('rotation_quaternion', frame=f)
        # 2) natočení ruky: od F_K0 se točí s kartou, po puštění se vrátí k akci
        if f == F_K0:
            bpy.context.view_layer.update()
            q_ruka0 = (rig.matrix_world @ pb_ik.matrix).to_quaternion()
        if f >= F_K0 and q_ruka0 is not None:
            q_k0 = M_k0.to_quaternion()
            rot_e.rotation_quaternion = Mk.to_quaternion() @ q_k0.inverted() @ q_ruka0
            rot_e.keyframe_insert('rotation_quaternion', frame=f)
            c_rot.influence = 1.0 - svet.faze(f, F_PUST + 2, F_PUST + 18)
            c_rot.keyframe_insert('influence', frame=f)
        elif f == F_K0 - 1:
            c_rot.influence = 0.0
            c_rot.keyframe_insert('influence', frame=f)
        # 3) kam míří hrot tužky
        if f < F_ZVEDNI:
            lok = spicka_lokalne(plan, f)
            D = Mk @ Vector((lok[0], lok[1], KARTA_T / 2 + lok[2]))
        else:
            # po šrafách: tužka se zvedne a přejde k rohu karty tak, aby roh vešel do palčáku; s ním kartu odnese
            konec = plan[-1][1].bod(1.0)
            if roh is None:
                bpy.context.view_layer.update()
                roh = roh_uchopu(sv, Mk, konec)
                print('[klip3] hrot při úchopu na kartě (%.3f, %.3f), sevření o %.3f m' % roh)
            roh3 = Vector((roh[0], roh[1], KARTA_T / 2 + DOTYK + 0.0008))
            if f <= F_K0:
                w = svet.faze(f, F_ZVEDNI, F_K0 - 1)
                lok = Vector((konec[0], konec[1], KARTA_T / 2 + DOTYK)).lerp(roh3, w)
                lok.z += 0.025 * math.sin(math.pi * w)
                D = Mk @ lok
            else:
                D = Mk @ (roh3 - Vector((0, 0, roh[2] * sevreni)))
        # 4) IK: cíl zápěstí tak, aby hrot tužky byl v D
        if f > F_PUST:
            # karta leží: ruka se nejdřív zvedne o 9 cm (ne těsně nad miskou), pak klesne k pravému boku
            w1 = svet.faze(f, F_PUST, F_PUST + 9)
            w2 = svet.faze(f, F_PUST + 5, F_PUST + 24)
            E = (E_pust + Vector((0, 0, 0.09 * w1))).lerp(R1, w2)
            cil_r.location = E
            cil_r.keyframe_insert('location', frame=f)
            continue
        E = D - c
        for _ in range(5):
            cil_r.location = E
            bpy.context.view_layer.update()
            T = pero.matrix_world @ SPICKA_PERA
            c = T - E                      # posun zápěstí -> hrot (stálý, dokud ruka dosáhne)
            chyba = D - T
            if chyba.length < 0.0004:
                break
            E = E + chyba
        cil_r.location = E
        cil_r.keyframe_insert('location', frame=f)
        ruce[f] = stred_palcaku(rig)
        E_pust = E.copy()
    print('[klip3] zapečeno %d snímků za %.1f s' % (DELKA, time.time() - t0))
    kamera(sv, F_K0, F_K1, rohy)
    sc.frame_set(DELKA)
    return dict(plan=plan, F_K0=F_K0, F_K1=F_K1, F_PUST=F_PUST)


SLEDUJ = 0.55        # jak moc kamera při nesení sleduje roh karty v palčáku (0 = vůbec, 1 = cíl přímo na rohu)


def kamera(sv, F_K0, F_K1, rohy):
    """Kamera blízko u karty a ruky s tužkou (desky vpravo od středu, levá třetina klidná stěna a skříňka v neostrosti),
    pak pomalu sjede za kartou (cíl při nesení sleduje vyhlazenou dráhu rohu v palčáku) na štos a od F_KONEC_KAMERY stojí."""
    cam = sv['kamera']
    cd = cam.data
    cam.animation_data_clear()
    cd.animation_data_clear()
    cd.sensor_width = 36
    cd.dof.use_dof = True
    nahoru = W().to_3x3() @ Vector((0, -1, 0))          # nahoru v obraze = od sestry pryč
    Wi = W().inverted()
    # zleva od sestry, mimo její obrys: hlava a rameno mimo záběr, desky vpravo od středu, ruka s tužkou zprava
    A_loc, A_cil, A_lens = Vector((0.59, 0.0, 1.98)), Vector((0.046, -0.31, 1.10)), 58.0
    A2_loc = Vector((0.565, -0.025, 1.945))             # pomalý nájezd během kreslení
    # konec: shora zleva na štos na skříňce, podnos vpravo, vlevo klidná bílá skříňka a stěna
    B_loc, B_cil, B_lens = Vector((0.34, -0.06, 1.60)), Vector((-0.06, -0.49, 0.92)), 40.0
    karta_stred = Vector((0.03, -0.31, 1.14))
    hromadka = Vector((HROMADKA['loc'][0], HROMADKA['loc'][1], 0.925))
    f_jizda0 = F_K0 - 6

    def roh_hladky(f):
        sez = [Wi @ rohy[k] for k in range(f - 9, f + 10) if k in rohy]
        return sum(sez, Vector()) / len(sez) if sez else None

    for f in range(1, DELKA + 1):
        w_najezd = svet.faze(f, 1, f_jizda0)
        w = svet.faze(f, f_jizda0, F_KONEC_KAMERY)
        loc = A_loc.lerp(A2_loc, w_najezd).lerp(B_loc, w)
        cil = A_cil.lerp(B_cil, w)
        # během nesení přimíchá do cíle roh karty v palčáku (hladký hrb 0 -> 1 -> 0), ať je úchop v záběru
        hrb = math.sin(math.pi * svet.faze(f, F_K0 - 6, F_K1 + 8))
        rh = roh_hladky(f)
        if rh is not None and hrb > 0:
            cil = cil.lerp(rh, SLEDUJ * hrb)
        wl = svet.faze(f, f_jizda0 - 10, F_K1 - 4)
        lens = A_lens + (B_lens - A_lens) * wl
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
        cd.dof.aperture_fstop = 2.8 + 1.2 * w             # při psaní měkčí pozadí, na konci ostřejší štos i podnos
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
    sc.frame_start, sc.frame_end = 1, DELKA
    sc.render.filepath = os.path.join(adr, 'f_####')
    sc.render.image_settings.quality = 94
    t = time.time()
    bpy.ops.render.render(animation=True)
    print('[klip3] animace %d snímků za %.1f s' % (DELKA, time.time() - t))


def main():
    global PRACE
    a = ps.argumenty()
    PRACE = ps.prace(NAZEV, a.prace)
    if a.blend:                       # scéna jako ve finálu: 1920 x 1080, 64 vzorků
        a.nahled = a.animatik = a.final = False
        a.jen_snimky = ''
        a.vzorky = a.vzorky or 64
        a.procenta = a.procenta or 100
    elif not (a.nahled or a.animatik or a.final or a.jen_snimky):
        a.nahled = True
    t0 = time.time()
    sv = postav(a)
    print('[klip3] stavba %.1f s' % (time.time() - t0))
    animuj(sv)
    if a.blend:                       # celý děj je v klíčích (tahy, IK cíle, karta, kamera), bez renderu
        ps.uloz_scenu(ps.cesta_blendu(a.blend, NAZEV), NAZEV, 1, DELKA, kvalita=94)
        return
    os.makedirs(PRACE, exist_ok=True)
    if a.jen_snimky:
        snimky = [DELKA if x.strip() in ('-1', 'konec') else int(x) for x in a.jen_snimky.split(',')]
        render_snimky(snimky, a.vystup or os.path.join(PRACE, 'snimky'))
    if a.nahled:
        sc = bpy.context.scene
        cesta = render_snimky([DELKA], a.vystup or os.path.join(PRACE, 'nahled'))[0]
        cil = os.path.join(TU, 'nahled-3.jpg')
        ff = ps.najdi_ffmpeg()
        if sc.render.resolution_percentage == 50 and ff:
            subprocess.run([ff, '-y', '-loglevel', 'error', '-i', cesta, '-q:v', '2', cil], check=True)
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
