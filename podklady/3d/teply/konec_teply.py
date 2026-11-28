"""Závěrečný klip prezentace (slajd 10) ve stylu Teplé odpoledne: konec-teply.mp4.

Pointa příběhu: změříme → víme → dáme mu, co sní → sní všechno. Pacient (kamera, pohled z lůžka jako
test-1-jip-podnos.jpg) má na podnosu FNUSA návrh Dosyty ze slajdu 6: dvě tvarohové palačinky s ovocem (modely z jidla.py)
a v misce jogurt s ovocem. Časosběr: jogurt ubývá, palačinky mizí po soustech, slunce se posouvá a zlátne
z odpoledne do podvečera. Konec: talíř snědený do čista (drobky, šmouha tvarohu a marmelády), vidlička na talíři,
prázdná miska, zlaté světlo, drží 1,5 s.

  blender -b --factory-startup -P podklady/3d/teply/konec_teply.py -- --nahledy           # 3 náhledy v 50 %
  blender -b --factory-startup -P podklady/3d/teply/konec_teply.py -- --final             # všechny snímky + MP4

Volby: --vzorky N, --procenta P, --snimky 0,39,78, --prace <složka snímků>, --jen-video (jen složí MP4 ze snímků).
Snímky se renderují 12 /s (trhaný časosběr, každý snímek zvlášť), video se převede na 30 fps opakováním snímků.
svet.py, teply_vzhled.py ani teply_testy.py se nemění, jen se importují (deka je zkopírovaná z teply_testy.py).
"""
import bpy, bmesh, sys, os, math, argparse, random, subprocess, shutil, tempfile, time, json
from mathutils import Vector, Matrix

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))          # podklady/3d/teply
D3 = os.path.dirname(TADY)                                 # podklady/3d
for p in (D3, os.path.join(D3, 'svet'), os.path.join(D3, 'pribeh')):
    sys.path.insert(0, p)
import teply_vzhled as TV  # noqa: E402
import pribeh_spolecne as ps  # noqa: E402
import svet  # noqa: E402
import jidla as J  # noqa: E402

REPO = os.path.abspath(os.path.join(D3, '..', '..'))
MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--nahledy', action='store_true', help='3 náhledy (začátek, prostředek, konec) v polovičním rozlišení')
ap.add_argument('--final', action='store_true', help='všechny snímky v plném rozlišení a složení videa')
ap.add_argument('--jen-video', action='store_true', help='jen složit MP4 a plakáty z hotových snímků')
ap.add_argument('--snimky', default='', help='jen vybrané snímky, např. 0,39,78')
ap.add_argument('--vzorky', type=int, default=None)
ap.add_argument('--vzorky-konec', type=int, default=48, help='vzorky posledního snímku (drží se 1,5 s a je z něj plakát)')
ap.add_argument('--procenta', type=int, default=None)
ap.add_argument('--prace', default=os.path.join(tempfile.gettempdir(), 'konec-teply'))
ap.add_argument('--media', default=MEDIA)
A = ap.parse_args(argv)

# ---------------------------------------------------------------- časování (12 snímků/s)
FPS = 12
N_POHYB = 78          # snímky 0…78 se renderují (6,5 s), slunce se pohybuje celou dobu
N_DRZ = 18            # poslední snímek se drží 1,5 s
JOGURT = (0.5, 1.6)   # s: jogurt ubývá
ROLE = {1: (1.75, 3.35), 0: (3.5, 5.1)}   # s: nejdřív bližší palačinka (1), pak zadní (0)
SOUST = 6             # kolik soust na jednu palačinku
KONEC_JIDLA = 5.2     # s: vidlička položená na talíři

# slunce: začátek přesně jako test-1 (azimut 8°, elevace 20°, síla 18, ~4300 K), konec zlatý podvečer
# A svítí na místnost (podlaha, stěny), B jen na lůžko, deku, stolek a podnos (light linking), aby talíř zůstal
# ve slunci, i když plochy z oken sjedou po podlaze až na levou stěnu.
SLUNCE_A = ((8.0, 20.0, 18.0), (40.0, 12.0, 15.0))       # (azimut, elevace, síla) začátek, konec
SLUNCE_B = ((8.0, 20.0, 18.0), (12.0, 11.0, 42.0))
BARVA_0, BARVA_1 = TV.K_SLUNCE, (1.0, 0.42, 0.12)       # ~4300 K -> ~2700 K, zlatý podvečer
LENS_NAJEZD = 1.025   # nepatrný nájezd o 2,5 % (ohnisko), poloha kamery stojí
EXPOZICE = (0.25, 0.05)   # podvečer o kousek tmavší

TALIR_C = Vector((0.816, -0.515, 0.0))   # střed talíře ve světě (podnos 0.82, -0.45, 0.98, natočený o -90°)
PODNOS_Z = 0.98
TALIR_Z = PODNOS_Z + 0.0075              # počátek skupiny talíře
TALIR_VRCH = TALIR_Z + 0.00425           # horní plocha dna talíře
R_OKRAJ, Z_OKRAJ = 0.131, 0.026          # okraj talíře (poloměr, výška nad počátkem talíře)


def faze(s, a, b):
    return max(0.0, min(1.0, (s - a) / (b - a)))


def mix(a, b, w):
    return tuple(x + (y - x) * w for x, y in zip(a, b))


# ---------------------------------------------------------------- scéna
def deka(kol):
    """Modrá deka přes nohy pacienta a okraj lůžka (kopie z teply_testy.py, aby byl záběr stejný jako test-1)."""
    from mathutils import noise
    bm = bmesh.new()
    nx, ny = 40, 46
    x0, x1, y0, y1 = 0.0, 1.10, -0.95, 0.56
    rady = []
    for j in range(ny + 1):
        y = y0 + (y1 - y0) * j / ny
        rada = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx
            z = 0.80
            for xn in (0.42, 0.68):
                vys = 0.05 + 0.02 * max(0.0, (y - 0.2) / 0.3)
                z += vys * math.exp(-((x - xn) / 0.11) ** 2) * min(1.0, (y - y0) / 0.25) * min(1.0, (y1 - y) / 0.08)
            if x < 0.06 or x > 1.04:
                z = 0.80 - min(0.25, (0.06 - x if x < 0.06 else x - 1.04) * 6)
            z += 0.006 * noise.noise(Vector((x * 9, y * 9, 0.3)))
            rada.append(bm.verts.new((x, y, z)))
        rady.append(rada)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((rady[j][i], rady[j][i + 1], rady[j + 1][i + 1], rady[j + 1][i]))
    me = bpy.data.meshes.new('Deka')
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    m = bpy.data.materials.new('deka')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = TV.lin('#3b78b8')
    b.inputs['Roughness'].default_value = 0.85
    b.inputs['Sheen Weight'].default_value = 0.4
    me.materials.append(m)
    ob = bpy.data.objects.new('Deka', me)
    kol.objects.link(ob)
    ob.modifiers.new('tloustka', 'SOLIDIFY').thickness = 0.01
    return ob


def podnos(kol, M):
    """Podnos FNUSA jako v pribeh_spolecne.obed (stejné míry a polohy), ale bez oběda: talíř, miska, mistička, příbor, lísteček."""
    g = svet.skupina('podnos_konec', kol, None, (0.82, -0.45, PODNOS_Z), -90.0)
    svet.vanicka('podnos_telo', (0.47, 0.35, 0.022), 0.015, 0.013, M['podnos'], kol, (0, 0, 0), g, zkoseni=0.005)
    svet.kvadr('podnos_prepazka_1', (0.008, 0.32, 0.011), (-0.093, 0.0, 0.0125), M['podnos'], kol, g, zkoseni=0.003)
    svet.kvadr('podnos_prepazka_2', (0.135, 0.008, 0.011), (-0.165, -0.025, 0.0125), M['podnos'], kol, g, zkoseni=0.003)
    svet.torus('podnos_lem', 0.137, 0.0035, (0.065, -0.004, 0.008), M['podnos'], kol, g, seg=64, seg2=8)
    zt = 0.0075
    tg = svet.skupina('talir_s_jidlem', kol, g, (0.065, -0.004, zt))
    svet.talir(kol, tg, (0, 0, 0), M)
    mg = svet.miska(kol, g, (-0.165, 0.088, zt), M, plna=0.8)
    svet.vanicka('salat_miska', (0.095, 0.075, 0.03), 0.022, 0.006, M['porcelan'], kol, (-0.165, -0.098, zt), g, zkoseni=0.004)
    pg = svet.pribor(kol, g, (0.02, 0.146, 0.022), 0, M)
    svet.listek(kol, g, (0.185, -0.15, 0.023), -6, M)
    svet.pridej_ao()
    return dict(koren=g, talir=tg, miska=mg, pribor=pg)


def potomci(ob):
    out = []
    for ch in ob.children:
        out.append(ch)
        out += potomci(ch)
    return out


def dite(g, jmeno):
    return next(ch for ch in g.children if ch.name.split('.')[0] == jmeno)


# ---------------------------------------------------------------- jídlo po kouscích
class Kousky:
    """Objekt z mnoha oddělených kousků (ovoce, cukr, drobky): každý snímek se z něj nechají jen nesnědené kousky."""

    def __init__(self, ob):
        self.ob = ob
        mw = ob.matrix_world
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bm.verts.ensure_lookup_table()
        rodic = list(range(len(bm.verts)))

        def najdi(i):
            while rodic[i] != i:
                rodic[i] = rodic[rodic[i]]
                i = rodic[i]
            return i
        for e in bm.edges:
            a, b = najdi(e.verts[0].index), najdi(e.verts[1].index)
            if a != b:
                rodic[a] = b
        skup = {}
        for v in bm.verts:
            skup.setdefault(najdi(v.index), []).append(v.index)
        tvare = {}
        for f in bm.faces:
            tvare.setdefault(najdi(f.verts[0].index), []).append([v.index for v in f.verts])
        self.casti = []
        for k, idx in skup.items():
            co = [tuple(bm.verts[i].co) for i in idx]
            mapa = {i: n for n, i in enumerate(idx)}
            fs = [[mapa[i] for i in f] for f in tvare.get(k, [])]
            stred = sum((Vector(c) for c in co), Vector()) / len(co)
            self.casti.append((co, fs, mw @ stred))
        bm.free()
        self.mats = list(ob.data.materials)
        self.hladke = any(p.use_smooth for p in ob.data.polygons)
        self.puvodni = ob.data
        self.cache = {}

    def nastav(self, nechat):
        klic = tuple(bool(x) for x in nechat)
        if all(klic):
            self.ob.data = self.puvodni
        elif klic not in self.cache:
            vs, fs = [], []
            for (co, f, _), ano in zip(self.casti, klic):
                if ano:
                    o = len(vs)
                    vs += co
                    fs += [[o + i for i in t] for t in f]
            me = bpy.data.meshes.new(self.ob.name + '_cast')
            me.from_pydata(vs, [], fs)
            for m in self.mats:
                me.materials.append(m)
            if self.hladke:
                me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
            self.cache[klic] = me
        if not all(klic):
            self.ob.data = self.cache[klic]
        self.ob.hide_render = not any(klic)


def role_mesh(nazev, mat, L, r, sem, x1):
    """Srolovaná palačinka z jidla.role, ale jen úsek -L/2 … x1 (nakousnutá z konce x1). Šum je stejný jako u celé role."""
    from mathutils import noise
    bm = bmesh.new()
    segs, tl = 56, 0.0016
    kroky = max(2, int(round(44 * (x1 + L / 2) / L)))
    vrstvy = []
    for vrstva, rr in ((0, r), (1, r - tl)):
        kruhy = []
        for i in range(kroky + 1):
            x = -L / 2 + (x1 + L / 2) * i / kroky
            kruh = []
            for j in range(segs):
                t = 2 * math.pi * j / segs
                rx = rr * (1 + 0.05 * noise.noise(Vector((x * 40, math.cos(t) * 1.5, sem))) + 0.02 * math.sin(3 * t + sem))
                kruh.append(bm.verts.new((x, rx * math.cos(t), rx * math.sin(t) * 0.82)))
            kruhy.append(kruh)
        vrstvy.append(kruhy)
    for kruhy, otoc in ((vrstvy[0], False), (vrstvy[1], True)):
        for i in range(kroky):
            for j in range(segs):
                q = [kruhy[i][j], kruhy[i][(j + 1) % segs], kruhy[i + 1][(j + 1) % segs], kruhy[i + 1][j]]
                bm.faces.new(q[::-1] if otoc else q)
    for i in (0, kroky):
        for j in range(segs):
            a, b = vrstvy[0][i][j], vrstvy[0][i][(j + 1) % segs]
            c, d = vrstvy[1][i][(j + 1) % segs], vrstvy[1][i][j]
            bm.faces.new((a, b, c, d) if i == 0 else (d, c, b, a))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nazev)
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    return me


def vidlicka(kol, mat):
    """Vidlička se čtyřmi zřetelnými zuby (Ondrova z pribor() má zuby slité). Osa +x, špičky zubů v x = 0,088, spodek v z = 0."""
    bm = bmesh.new()
    obrys = []
    for k in range(13):                    # rukojeť: zaoblený konec, zužuje se ke krčku
        a = math.pi / 2 + math.pi * k / 12
        obrys.append((-0.109 + 0.0065 * math.cos(a), 0.0065 * math.sin(a)))
    obrys += [(0.03, -0.0032), (0.048, -0.0118), (0.052, -0.0118), (0.052, 0.0118), (0.048, 0.0118), (0.03, 0.0032)]
    J.deska(bm, obrys, 0.0024, 0.0008)
    for k in range(4):                     # zuby
        y = -0.0094 + k * 0.00627
        v = bmesh.ops.create_cube(bm, size=1.0)['verts']
        bmesh.ops.scale(bm, vec=(0.038, 0.0034, 0.0022), verts=v)
        bmesh.ops.translate(bm, vec=(0.069, y, 0.0011), verts=v)
    me = bpy.data.meshes.new('Vidlicka')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new('Vidlicka', me)
    kol.objects.link(ob)
    b = ob.modifiers.new('zkoseni', 'BEVEL')
    b.width, b.segments, b.limit_method = 0.0006, 2, 'ANGLE'
    return ob


def postav():
    d = ps.postav_jip_pribeh()
    kol, M = d['kol'], d['M']
    P = podnos(kol, M)
    deka_ob = deka(kol)
    TV.rostlina(kol, Vector((1.98, 2.62, 0.0)), vyska=0.62)
    S = dict(kol=kol, M=M, P=P, deka=deka_ob, jip=d['jip'])

    # --- jogurt s ovocem v misce (místo polévky): stejná hladina jako polévka, krémově bílý
    mj = J.material('Jogurt', '#f3ede1', 0.32, 0.5)
    b = TV._bsdf(mj)
    b.inputs['Subsurface Weight'].default_value = 0.2
    mg = P['miska']
    hladina = dite(mg, 'polevka')
    hladina.data.materials[0] = mj
    S['hladina'], S['h0'] = hladina, hladina.location.z

    # --- palačinky z jidla.py (slajd 6), střed talíře ve světě; dno talíře je C.z + jidla.PODLAHA
    C = Vector((TALIR_C.x, TALIR_C.y, TALIR_VRCH - J.PODLAHA))
    obs, _ = J.palacinky(C, kol)
    S['C'] = C
    jm = {o.name.split('.')[0]: o for o in obs}
    R, L = 0.0178, 0.138
    S['R'], S['L'] = R, L
    S['role'] = {}
    for k, (dy, rz) in enumerate(((0.0205, math.radians(8)), (-0.0205, math.radians(3)))):
        ob = jm['Palacinka_%d' % k]
        S['role'][k] = dict(ob=ob, stred=Vector((C.x, C.y + dy)), osa=Vector((math.cos(rz), math.sin(rz))),
                            sem=7 + k * 5.0, puvodni=ob.data, cache={})
    tv = jm['Tvaroh']
    S['tvaroh'] = tv
    mw = tv.matrix_world
    S['tvaroh_el'] = [dict(co=Vector(e.co), r=e.radius, sx=e.size_x, sy=e.size_y, sz=e.size_z, w=mw @ Vector(e.co))
                      for e in tv.data.elements]
    S['kousky'] = [Kousky(jm['Jahody']), Kousky(jm['Merunky']), Kousky(jm['Cukr'])]
    mat_jahoda, mat_merunka = jm['Jahody'].data.materials[0], jm['Merunky'].data.materials[0]

    # --- ovoce na jogurtu (kousky jahod a meruněk), ubývá jako první
    bpy.context.view_layer.update()
    rnd = random.Random(21)
    bm_j, bm_m = bmesh.new(), bmesh.new()
    mc = mg.matrix_world.translation
    for i, (a, dd) in enumerate(((0.3, 0.018), (2.1, 0.022), (3.9, 0.012), (5.0, 0.026), (1.2, 0.006))):
        cil = bm_j if i % 2 == 0 else bm_m
        J.koule(cil, (math.cos(a) * dd, math.sin(a) * dd, 0.0), (rnd.uniform(0.0065, 0.0085), rnd.uniform(0.005, 0.0062), 0.0034),
                rnd.uniform(0, 3), 0.35, i * 2.7, 3)
    oj = J.obj('Jogurt_jahody', bm_j, mat_jahoda, kol)
    om = J.obj('Jogurt_merunky', bm_m, mat_merunka, kol)
    for o in (oj, om):
        o.location = (mc.x, mc.y, mg.matrix_world.translation.z + S['h0'] + 0.0012)
    S['ovoce_jogurt'] = [Kousky(oj), Kousky(om)]
    S['ovoce_jogurt_ob'] = (oj, om)

    # --- zbytky v prázdné misce: šmouhy jogurtu na dně a kapky na stěně
    mjs = J.material_smouha('Jogurt_smouha', '#f1ebdf', 0.4, 0.85)
    z_dna = mg.matrix_world.translation.z + 0.0056
    zb = []
    for i, (dx, dy, sx, sy, rz) in enumerate(((-0.012, 0.008, 0.02, 0.009, 0.5), (0.014, -0.01, 0.014, 0.006, -0.8),
                                             (0.004, 0.02, 0.01, 0.005, 1.6))):
        zb.append(J.smouha('Jogurt_smouha_%d' % i, mjs, kol, mc.x + dx, mc.y + dy, z_dna, sx, sy, rz))
    kap = []
    for i in range(10):
        a = 2 * math.pi * i / 10 + rnd.uniform(-0.25, 0.25)
        zz = rnd.uniform(0.012, 0.03)
        rr = 0.052 + (0.058 - 0.052) * (zz - 0.008) / 0.017 - 0.0035
        kap.append((Vector((math.cos(a) * rr, math.sin(a) * rr, zz)), (0.004, 0.004, 0.0022), a, 1.2))
    zb.append(svet.kousky('Jogurt_kapky', kap, mj, kol, mg, deleni=1))
    for o in zb:
        o.hide_render = True
    S['jogurt_zbytky'] = zb

    # --- co zbude na talíři (pod palačinkami, ukáže se, až se snědí): šmouhy tvarohu a marmelády, drobky
    mts = J.material_smouha('Tvaroh_smouha', '#ead2bd', 0.5, 0.9)
    mms = J.material_smouha('Marmelada_smouha', '#9e2d22', 0.25, 0.8)
    zt = TALIR_VRCH
    zbytky = []
    for i, (dx, dy, sx, sy, rz, m) in enumerate(((0.032, -0.016, 0.024, 0.009, 0.25, mts), (-0.03, 0.024, 0.018, 0.007, -0.3, mts),
                                                (-0.012, -0.03, 0.028, 0.0065, 0.3, mms), (0.05, 0.028, 0.011, 0.0045, -0.6, mms),
                                                (-0.052, -0.022, 0.009, 0.004, 1.1, mms))):
        zbytky.append(J.smouha('Talir_smouha_%d' % i, m, kol, C.x + dx, C.y + dy, zt + 0.0002, sx, sy, rz))
    bm = bmesh.new()
    mpal = jm['Palacinka_0'].data.materials[0]
    for _ in range(14):
        x, y = rnd.uniform(-0.075, 0.075), rnd.uniform(-0.045, 0.045)
        r = rnd.uniform(0.0022, 0.0045)
        J.koule(bm, (C.x + x, C.y + y, zt + r * 0.35), (r, r * 0.8, r * 0.45), rnd.uniform(0, 3), 0.3, rnd.uniform(0, 40), 1)
    drobky = J.obj('Palacinka_drobky', bm, mpal, kol)
    bm = bmesh.new()
    for _ in range(9):
        x, y = rnd.uniform(-0.07, 0.07), rnd.uniform(-0.05, 0.05)
        J.koule(bm, (C.x + x, C.y + y, zt + 0.0003), (0.0007, 0.0007, 0.0004), 0, 0, 0, 1)
    cukr = J.obj('Cukr_drobky', bm, jm['Cukr'].data.materials[0], kol)
    S['zbytky'] = zbytky
    S['zbytky_kousky'] = [Kousky(drobky), Kousky(cukr)]

    # --- příbor: lžíce a vidlička zvlášť (každá na vlastním prázdném objektu, aby šly položit jinam)
    pg = P['pribor']
    bpy.context.view_layer.update()
    S['pribor'] = {}
    for co, jmena in (('lzice', ('lzice_drzadlo', 'lzice_hlava')), ('vidlicka', ('vidlicka_drzadlo', 'vidlicka_zuby'))):
        e = bpy.data.objects.new('drzak_' + co, None)
        kol.objects.link(e)
        e.matrix_world = pg.matrix_world.copy()
        bpy.context.view_layer.update()
        for jmeno in jmena:
            ob = dite(pg, jmeno)
            mwo = ob.matrix_world.copy()
            ob.parent = e
            ob.matrix_parent_inverse = e.matrix_world.inverted()
            ob.matrix_world = mwo
        S['pribor'][co] = dict(e=e, m0=pg.matrix_world.copy(), deti=[dite(e, j) for j in jmena])
    for o in S['pribor']['vidlicka']['deti']:      # Ondrovu vidličku nahradí vidlička se zřetelnými zuby
        o.hide_render = True
    S['vidlicka'] = vidlicka(kol, M['nerez'])
    S['vidlicka_start'] = pg.matrix_world @ Matrix.Translation((0.017, 0.03, -0.0012))
    return S


# ---------------------------------------------------------------- světlo: dvě slunce (místnost, stolek)
def priprav_svetlo(S):
    A_ob = bpy.data.objects['Slunce_teple']
    B_data = A_ob.data.copy()
    B_data.name = 'Slunce_stolek'
    B_ob = bpy.data.objects.new('Slunce_stolek', B_data)
    bpy.context.scene.collection.objects.link(B_ob)
    B_ob.rotation_euler = A_ob.rotation_euler.copy()
    # objekty u lůžka: lůžko, deka, stolek, podnos s jídlem
    jip = S['jip']
    stolek = [o for o in bpy.data.objects if o.name.split('.')[0] in ('luzko', 'stolek') and o.parent == jip]
    mnozina = set()
    for g in stolek + [S['P']['koren']]:
        mnozina.add(g)
        mnozina.update(potomci(g))
    mnozina.add(S['deka'])
    for o in bpy.data.objects:
        if o.type in ('MESH', 'META') and o.parent is None and o.users_collection and o.users_collection[0] == S['kol'] \
                and o.name.split('.')[0] not in ('Kvetinac', 'Listy'):
            mnozina.add(o)      # palačinky, ovoce, šmouhy (bez rodiče)
    for drz in S['pribor'].values():
        mnozina.update([drz['e']] + drz['deti'])
    mnozina = [o for o in mnozina if o.type in ('MESH', 'META')]
    k_in = bpy.data.collections.new('Svetlo_stolek_jen')
    k_ex = bpy.data.collections.new('Svetlo_stolek_bez')
    for o in mnozina:
        k_in.objects.link(o)
        k_ex.objects.link(o)
    try:
        B_ob.light_linking.receiver_collection = k_in
        A_ob.light_linking.receiver_collection = k_ex
        for co in k_ex.collection_objects:
            co.light_linking.link_state = 'EXCLUDE'
        print('[konec] light linking: %d objektů u lůžka' % len(mnozina))
    except Exception as e:     # bez light linking: jedno slunce B pro všechno
        print('[konec] light linking nejde (%s), jedno slunce' % e)
        bpy.data.objects.remove(A_ob, do_unlink=True)
        A_ob = None
    S['slunce'] = (A_ob, B_ob)
    w = bpy.context.scene.world.node_tree
    S['svet_bg'] = [(n, n.inputs['Strength'].default_value) for n in w.nodes if n.type == 'BACKGROUND']
    S['svet_ramp'] = next(n for n in w.nodes if n.type == 'VALTORGB')


def nastav_slunce(ob, start, konec, w, barva):
    if ob is None:
        return
    az, el, sila = mix(start, konec, w)
    smer = TV.smer_slunce(az, el)
    ob.rotation_euler = (-Vector(smer)).to_track_quat('-Z', 'Y').to_euler()
    ob.data.energy = sila
    ob.data.color = barva


# ---------------------------------------------------------------- stav snímku
def stav(S, i):
    s = i / FPS
    u = min(1.0, i / N_POHYB)
    w = math.sin(u * math.pi / 2)                  # slunce: časosběr od prvního snímku, ke konci zpomalí
    barva = mix(BARVA_0, BARVA_1, w ** 1.3)
    A_ob, B_ob = S['slunce']
    nastav_slunce(A_ob, SLUNCE_A[0], SLUNCE_A[1], w, barva)
    nastav_slunce(B_ob, SLUNCE_B[0], SLUNCE_B[1], w, barva)
    # obloha za okny zlátne, výplň trochu slábne
    r = S['svet_ramp'].color_ramp.elements
    r[0].color = mix(TV.lin('#f6e6cc'), TV.lin('#f4bd76'), w)
    r[1].color = mix(TV.lin('#cddff0'), TV.lin('#e6cdb4'), w)
    bpy.context.scene.view_settings.exposure = EXPOZICE[0] + (EXPOZICE[1] - EXPOZICE[0]) * w
    for n, zaklad in S['svet_bg']:
        n.inputs['Strength'].default_value = zaklad * (1 - 0.3 * w)
    # kamera: nepatrný nájezd ohniskem
    cam = bpy.context.scene.camera
    cam.data.lens = S['lens0'] * (1 + (LENS_NAJEZD - 1) * svet.smoother(u))

    # --- jogurt: nejdřív ovoce, pak hladina klesá ke dnu, nakonec šmouhy a kapky
    fj = faze(s, *JOGURT)
    for k in S['ovoce_jogurt']:
        n = len(k.casti)
        snedeno = int(fj / 0.35 * n + 1e-6) if fj > 0 else 0
        k.nastav([j >= snedeno for j in range(n)])
    h0, h1 = S['h0'], 0.0085
    fh = faze(fj, 0.15, 1.0)
    h = h0 + (h1 - h0) * fh
    r0 = 0.046 + 0.013 * min(1, h0 / 0.05)
    rh = 0.046 + 0.013 * min(1, h / 0.05)
    S['hladina'].location.z = h
    S['hladina'].scale = (rh / r0, rh / r0, 1.0)
    S['hladina'].hide_render = fj >= 1.0
    for o in S['ovoce_jogurt_ob']:
        o.location.z = S['hladina'].parent.matrix_world.translation.z + h + 0.0012
    for o in S['jogurt_zbytky']:
        o.hide_render = fj < 0.55 if o.name.startswith('Jogurt_kapky') else fj < 1.0

    # --- palačinky: sousta od pravého konce, náplň vylézá z nakousnutého konce
    L, R = S['L'], S['R']
    rez = {}
    for k, (a, b) in ROLE.items():
        f = faze(s, a, b)
        n = int(f * SOUST + 1e-6) if f > 0 else 0
        rez[k] = 9.0 if n == 0 else L / 2 - L * n / SOUST
        ro = S['role'][k]
        if n == 0:
            ro['ob'].data = ro['puvodni']
            ro['ob'].hide_render = False
        elif n >= SOUST:
            ro['ob'].hide_render = True
        else:
            if n not in ro['cache']:
                ro['cache'][n] = role_mesh('Palacinka_%d_%d' % (k, n), ro['puvodni'].materials[0], L, R, ro['sem'], rez[k])
            ro['ob'].data = ro['cache'][n]
            ro['ob'].hide_render = False

    def snedeno(p, okraj=0.004):
        k = 0 if p.y - S['C'].y > 0 else 1
        ro = S['role'][k]
        if rez[k] < -L / 2 + 1e-4:
            return True
        return (Vector((p.x, p.y)) - ro['stred']).dot(ro['osa']) > rez[k] - okraj

    for k in S['kousky']:
        k.nastav([not snedeno(c[2]) for c in k.casti])
    mb = S['tvaroh'].data
    while len(mb.elements):
        mb.elements.remove(mb.elements[0])
    zbyva = 0
    for e in S['tvaroh_el']:
        if snedeno(e['w']):
            continue
        el = mb.elements.new(type='ELLIPSOID')
        el.co, el.radius, el.size_x, el.size_y, el.size_z, el.stiffness = e['co'], e['r'], e['sx'], e['sy'], e['sz'], 2.0
        zbyva += 1
    inv = S['tvaroh'].matrix_world.inverted()
    for k, ro in S['role'].items():          # náplň v nakousnutém konci
        if -L / 2 + 1e-4 < rez[k] < L / 2:
            p = ro['stred'] + ro['osa'] * (rez[k] - 0.003)
            el = mb.elements.new(type='ELLIPSOID')
            el.co = inv @ Vector((p.x, p.y, S['C'].z + J.PODLAHA + R * 0.8))
            el.radius, el.size_x, el.size_y, el.size_z, el.stiffness = 0.0118 * 10, 0.55, 1.0, 0.7, 2.0
            zbyva += 1
    S['tvaroh'].hide_render = zbyva == 0
    for o in S['zbytky']:
        o.hide_render = not snedeno(o.location, okraj=-0.006)
    for k in S['zbytky_kousky']:
        k.nastav([snedeno(c[2], okraj=-0.004) for c in k.casti])

    # --- příbor: lžíce chybí, když se jí jogurt (je v ruce), pak leží zpátky na podnosu, trochu jinak;
    #     vidlička chybí během palačinek a nakonec leží na talíři (zuby vlevo, rukojeť přes okraj vpravo)
    lz, vi = S['pribor']['lzice'], S['pribor']['vidlicka']
    v_ruce = JOGURT[0] + 0.05 <= s < JOGURT[1] + 0.1
    for o in lz['deti']:
        o.hide_render = v_ruce
    if s >= JOGURT[1] + 0.1:
        lz['e'].matrix_world = Matrix.Translation((0.012, 0.018, 0.0)) @ lz['m0'] @ Matrix.Rotation(math.radians(-5), 4, 'Z')
    else:
        lz['e'].matrix_world = lz['m0']
    jedl = ROLE[1][0] - 0.05 <= s < KONEC_JIDLA
    S['vidlicka'].hide_render = jedl
    S['vidlicka'].matrix_world = S['vidlicka_konec'] if s >= KONEC_JIDLA else S['vidlicka_start']


def vidlicka_na_talir(S):
    """Vidlička na talíři jako po jídle: zuby u středu vlevo, rukojeť vpravo opřená o okraj."""
    spicka = Vector((0.088, 0.0, 0.0))            # špičky zubů vidličky (vidlicka())
    a = math.radians(-24)                         # směr od zubů k rukojeti: doprava a trochu ke kameře
    theta = math.atan2(-math.sin(a), -math.cos(a))
    sklon = math.radians(7.8)
    P = Vector((S['C'].x - 0.04, S['C'].y + 0.03, TALIR_VRCH + 0.0012))
    S['vidlicka_konec'] = Matrix.Translation(P) @ Matrix.Rotation(theta, 4, 'Z') @ Matrix.Rotation(sklon, 4, 'Y') \
        @ Matrix.Translation(-spicka)


# ---------------------------------------------------------------- render
def nastav_render(vzorky, procenta):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'METAL'
        pr.get_devices()
        for dv in pr.devices:
            dv.use = (dv.type == 'METAL')
        sc.cycles.device = 'GPU'
        print('[konec] GPU Metal:', [dv.name for dv in pr.devices if dv.use])
    except Exception as e:
        print('[konec] Metal nejde:', e)
    sc.cycles.samples = vzorky
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.03
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    try:
        sc.cycles.denoising_use_gpu = True
    except Exception:
        pass
    sc.render.use_persistent_data = True
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    sc.render.resolution_percentage = procenta
    s = sc.render.image_settings
    s.file_format, s.color_mode, s.color_depth = 'PNG', 'RGB', '8'


def elipsa_talire(S):
    """Okraj talíře v posledním snímku: střed, osy a náklon elipsy v pixelech plochy 1920 × 1080."""
    from bpy_extras.object_utils import world_to_camera_view
    import numpy as np
    sc = bpy.context.scene
    cam = sc.camera
    bpy.context.view_layer.update()
    body = []
    for k in range(180):
        t = 2 * math.pi * k / 180
        p = Vector((TALIR_C.x + R_OKRAJ * math.cos(t), TALIR_C.y + R_OKRAJ * math.sin(t), TALIR_Z + Z_OKRAJ))
        c = world_to_camera_view(sc, cam, p)
        body.append((c.x * 1920, (1 - c.y) * 1080))
    P = np.array(body)
    x, y = P[:, 0], P[:, 1]
    D = np.stack([x * x, x * y, y * y, x, y, np.ones_like(x)], 1)
    _, _, V = np.linalg.svd(D)
    a, b, c, d, e, f = V[-1]
    M0 = np.array([[a, b / 2], [b / 2, c]])
    stred = np.linalg.solve(2 * M0, [-d, -e])
    fc = f + d * stred[0] / 2 + e * stred[1] / 2
    vl, vv = np.linalg.eigh(M0)
    osy = np.sqrt(-fc / vl)
    i = int(np.argmax(osy))
    uhel = math.degrees(math.atan2(vv[1, i], vv[0, i]))
    if uhel > 90:
        uhel -= 180
    if uhel < -90:
        uhel += 180
    return dict(stred=[round(float(stred[0]), 1), round(float(stred[1]), 1)],
                sirka=round(float(2 * osy[i]), 1), vyska=round(float(2 * osy[1 - i]), 1), naklon=round(uhel, 2))


def jpg(src, cil, limit_kb=450):
    for q in (2, 3, 4, 5, 6, 8):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-frames:v', '1', '-q:v', str(q), cil], check=True)
        if os.path.getsize(cil) <= limit_kb * 1000:
            break
    print('[konec] %s  %d kB (q %d)' % (cil, os.path.getsize(cil) // 1000, q))


def sloz_video():
    """Snímky 12/s + držení posledního 1,5 s -> 30 fps opakováním snímků, Honzovo zrno, plakáty z klipu se zrnem."""
    seq = os.path.join(A.prace, 'seq')
    shutil.rmtree(seq, ignore_errors=True)
    os.makedirs(seq)
    for j in range(N_POHYB + 1 + N_DRZ):
        os.symlink(os.path.join(A.prace, 'f_%04d.png' % min(j, N_POHYB)), os.path.join(seq, 's_%04d.png' % j))
    os.makedirs(A.media, exist_ok=True)
    mp4 = os.path.join(A.media, 'konec-teply.mp4')
    for crf in (20, 22, 24):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(seq, 's_%04d.png'),
                        '-vf', 'fps=30,noise=alls=4:allf=t,format=yuv420p', '-c:v', 'libx264', '-crf', str(crf), '-preset', 'slow',
                        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4], check=True)
        if os.path.getsize(mp4) <= 8 * 1000 * 1000:
            break
    print('[konec] video %s  %d kB (crf %d)' % (mp4, os.path.getsize(mp4) // 1000, crf))
    tmp = os.path.join(A.prace, 'plakat.png')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-sseof', '-0.2', '-i', mp4, '-update', '1', tmp], check=True)
    jpg(tmp, os.path.join(A.media, 'konec-teply.jpg'))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp4, '-vf', 'select=eq(n\\,0)', '-vframes', '1', tmp], check=True)
    jpg(tmp, os.path.join(A.media, 'konec-teply-zacatek.jpg'))


def main():
    if A.jen_video:
        sloz_video()
        return
    S = postav()
    st = svet.anim_uvod(0.0)
    cam = svet.kamera_obj()
    cam.data.lens, cam.data.sensor_width = st['lens'], 36
    cam.data.dof.use_dof = True
    cam.data.dof.aperture_fstop = 5.6
    cam.data.dof.focus_distance = 1.6
    svet.umisti_kameru(cam, st['loc'], Vector((-0.05, 2.0, 0.66)))   # CIL_KOTVA z teply_testy.py (test-1)
    S['lens0'] = st['lens']
    bpy.context.view_layer.update()
    vidlicka_na_talir(S)
    TV.zaluzie_vytahnout(1.95)
    nahled = A.nahledy and not A.final
    vz = A.vzorky or (32 if nahled else 12)
    pc = A.procenta or (50 if nahled else 100)
    TV.aplikuj('jip', slunce=(8.0, 20.0), sila=18.0, uhel=2.5, obloha=0.5, okna=0.06, ostatni=0.04,
               steny='salvej', podlaha='linoleum', zaluzie=0.65, vzorky=vz, expozice=0.25, procenta=pc)
    priprav_svetlo(S)
    nastav_render(vz, pc)
    if A.snimky:
        snimky = [int(x) for x in A.snimky.split(',')]
    elif nahled:
        snimky = [0, N_POHYB // 2, N_POHYB]
    else:
        snimky = list(range(N_POHYB + 1))
    os.makedirs(A.prace, exist_ok=True)
    sc = bpy.context.scene
    t0 = time.time()
    for n, i in enumerate(snimky):
        cil = os.path.join(A.prace, ('n_%04d.png' if nahled else 'f_%04d.png') % i)
        if A.final and os.path.exists(cil):
            continue
        stav(S, i)
        sc.cycles.samples = max(vz, A.vzorky_konec) if (i == N_POHYB and not nahled) else vz
        bpy.context.view_layer.update()
        sc.render.filepath = cil
        t1 = time.time()
        bpy.ops.render.render(write_still=True)
        print('[konec] snímek %d hotový za %.0f s (%d/%d, celkem %.1f min)' % (i, time.time() - t1, n + 1, len(snimky),
                                                                            (time.time() - t0) / 60), flush=True)
    stav(S, N_POHYB)
    el = elipsa_talire(S)
    print('[konec] elipsa okraje talíře v posledním snímku:', json.dumps(el))
    with open(os.path.join(A.prace, 'elipsa.json'), 'w') as f:
        json.dump(el, f)
    if A.final and not A.snimky:
        sloz_video()


main()
