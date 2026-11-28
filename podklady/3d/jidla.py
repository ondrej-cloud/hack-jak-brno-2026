"""Modely jídel pro hero záběry slajdu 6 (kolo 4): vepřová pečeně se šťávou (maso celé, brambory a kapusta snědené),
zbytky míchaných vajec a prázdná miska od tvarohu se lžičkou, dvě srolované palačinky s ovocným tvarohem.
Všechno se staví ve světových souřadnicích kolem středu talíře `C` (dno talíře je v C.z + PODLAHA)."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise

PODLAHA = 0.006   # horní plocha dna našeho talíře nad jeho spodkem (scena_5_7.py)


def lin(h):
    h = h.lstrip('#')
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(int(h[0:2], 16) / 255), f(int(h[2:4], 16) / 255), f(int(h[4:6], 16) / 255), 1.0)


def material(nazev, barva, drsnost=0.5, spek=0.5):
    m = bpy.data.materials.new(nazev)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(barva)
    b.inputs['Roughness'].default_value = drsnost
    b.inputs['Specular IOR Level'].default_value = spek
    return m


def obj(nazev, bm, mat, kol, smooth=True):
    me = bpy.data.meshes.new(nazev)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(nazev, me)
    kol.objects.link(ob)
    return ob


def koule(bm, stred, polomery, rot=0.0, sum_amp=0.0, sem=0.0, deleni=2):
    v = bmesh.ops.create_icosphere(bm, subdivisions=deleni, radius=1.0)['verts']
    c, s = math.cos(rot), math.sin(rot)
    for x in v:
        n = x.co.copy()
        if sum_amp:
            n *= 1 + sum_amp * noise.noise(n * 1.7 + Vector((sem, sem * 0.7, sem * 1.3)))
        n = Vector((n.x * polomery[0], n.y * polomery[1], n.z * polomery[2]))
        x.co = Vector((n.x * c - n.y * s + stred[0], n.x * s + n.y * c + stred[1], n.z + stred[2]))


def metaball(nazev, prvky, mat, kol, rozl=0.0012):
    """Blender nepustí rozlišení metaballu pod 5 mm, proto se staví 10× větší a objekt se zmenší na 0,1."""
    K = 10.0
    mb = bpy.data.metaballs.new(nazev)
    mb.resolution = mb.render_resolution = max(0.005, rozl * K)
    mb.threshold = 0.6
    for p in prvky:
        el = mb.elements.new(type='ELLIPSOID')
        el.co = Vector(p['co']) * K
        el.radius = p['r'] * K
        el.size_x = p.get('sx', 1.0)
        el.size_y = p.get('sy', 1.0)
        el.size_z = p.get('sz', 1.0)
        el.stiffness = 2.0
    mb.materials.append(mat)
    ob = bpy.data.objects.new(nazev, mb)
    ob.scale = (1 / K, 1 / K, 1 / K)
    kol.objects.link(ob)
    return ob


def material_smouha(nazev, barva, drsnost=0.35, kryti=0.8):
    """Tenký film s nepravidelným okrajem (alfa ze šumu) na jednotkové rovině zmenšené měřítkem objektu."""
    m = material(nazev, barva, drsnost, 0.5)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    oi = nt.nodes.new('ShaderNodeObjectInfo')
    dl = nt.nodes.new('ShaderNodeVectorMath'); dl.operation = 'LENGTH'
    nt.links.new(tc.outputs['Object'], dl.inputs[0])
    nas = nt.nodes.new('ShaderNodeMath'); nas.operation = 'MULTIPLY'; nas.inputs[1].default_value = 37.0
    nt.links.new(oi.outputs['Random'], nas.inputs[0])
    posun = nt.nodes.new('ShaderNodeVectorMath'); posun.operation = 'ADD'
    nt.links.new(tc.outputs['Object'], posun.inputs[0])
    nt.links.new(nas.outputs[0], posun.inputs[1])
    sm = nt.nodes.new('ShaderNodeTexNoise')
    sm.inputs['Scale'].default_value = 2.2
    sm.inputs['Detail'].default_value = 6.0
    nt.links.new(posun.outputs[0], sm.inputs['Vector'])
    rad = nt.nodes.new('ShaderNodeMath'); rad.operation = 'SUBTRACT'; rad.inputs[0].default_value = 1.0
    nt.links.new(dl.outputs['Value'], rad.inputs[1])
    mix = nt.nodes.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'
    nt.links.new(sm.outputs['Fac'], mix.inputs[0]); mix.inputs[1].default_value = 0.9
    nt.links.new(rad.outputs[0], mix.inputs[2])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.78, (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.9, (kryti, kryti, kryti, 1)
    nt.links.new(mix.outputs[0], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Alpha'])
    return m


_POCET_SMOUH = [0]


def smouha(nazev, mat, kol, x, y, z, sx, sy, rot):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0)
    me = bpy.data.meshes.new(nazev)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(nazev, me)
    kol.objects.link(ob)
    _POCET_SMOUH[0] += 1
    ob.location = (x, y, z + _POCET_SMOUH[0] * 0.00002)
    ob.rotation_euler = (0, 0, rot)
    ob.scale = (sx, sy, 1)
    return ob


def deska(bm, obrys, tl, zkoseni):
    """Plochá deska z obrysu (plátek masa): dno v z = 0, horní hrana zkosená."""
    vs = [bm.verts.new((x, y, 0.0)) for x, y in obrys]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    nove = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, tl), verts=nove)
    horni = [e for e in bm.edges if all(abs(v.co.z - tl) < 1e-7 for v in e.verts) and not e.is_wire
             and any(len(lf.verts) == 4 for lf in e.link_faces)]
    bmesh.ops.bevel(bm, geom=horni, offset=zkoseni, segments=3, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def material_platek():
    """Řez vepřovou pečení: světlý střed, tmavší opečená kůrka po obvodu, jemná vlákna."""
    m = material('Pecene', '#c49a76', 0.5, 0.45)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / 0.042, 1 / 0.029, 0.0)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    dl = nt.nodes.new('ShaderNodeVectorMath'); dl.operation = 'LENGTH'
    nt.links.new(mp.outputs['Vector'], dl.inputs[0])
    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = 6.0
    ns.inputs['Detail'].default_value = 8.0
    nt.links.new(mp.outputs['Vector'], ns.inputs['Vector'])
    sm = nt.nodes.new('ShaderNodeMath'); sm.operation = 'MULTIPLY_ADD'
    nt.links.new(ns.outputs['Fac'], sm.inputs[0]); sm.inputs[1].default_value = 0.14
    nt.links.new(dl.outputs['Value'], sm.inputs[2])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.45, lin('#d2ab88')
    el[1].position, el[1].color = 1.05, lin('#5a2f15')
    e = el.new(0.80); e.color = lin('#bb8a64')
    e = el.new(0.93); e.color = lin('#8a5430')
    nt.links.new(sm.outputs[0], ramp.inputs['Fac'])
    # vlákna masa: jemné pruhy
    wv = nt.nodes.new('ShaderNodeTexWave')
    wv.inputs['Scale'].default_value = 5.0
    wv.inputs['Distortion'].default_value = 10.0
    wv.inputs['Detail'].default_value = 6.0
    wv.inputs['Detail Roughness'].default_value = 0.7
    nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
    mx.inputs['Factor'].default_value = 0.045
    nt.links.new(ramp.outputs['Color'], mx.inputs['A'])
    nt.links.new(wv.outputs['Color'], mx.inputs['B'])
    nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.07
    nt.links.new(wv.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def material_palacinka():
    """Palačinka: zlatavá s krajkovými hnědými skvrnami po pánvi."""
    m = material('Palacinka', '#efcf98', 0.55, 0.4)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = 34.0
    ns.inputs['Detail'].default_value = 12.0
    ns.inputs['Roughness'].default_value = 0.62
    nt.links.new(tc.outputs['Object'], ns.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.40, lin('#f3dcaa')
    el[1].position, el[1].color = 0.72, lin('#7e4620')
    e = el.new(0.52); e.color = lin('#e6bd78')
    e = el.new(0.60); e.color = lin('#bd8040')
    nt.links.new(ns.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.3
    nt.links.new(ns.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


# ---------------------------------------------------------------- vepřová pečeně, maso zůstalo celé
def veprove(C, kol, sem=3):
    rnd = random.Random(sem)
    z0 = C.z + PODLAHA
    obs, maso = [], []
    stava = material('Stava', '#4a2310', 0.16, 0.6)
    # šťáva: kaluž z metaballs na rozházené mřížce (bez schodů na okraji)
    st, R, faze = Vector((C.x + 0.010, C.y - 0.006)), 0.060, 1.3
    prvky, krok = [], 0.003
    n = int(R / krok) + 2
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            p = st + Vector((i * krok + rnd.uniform(-0.001, 0.001), j * krok + rnd.uniform(-0.001, 0.001)))
            d = p - st
            th = math.atan2(d.y, d.x)
            if d.length < R * (1 + 0.12 * math.sin(3 * th + faze) + 0.07 * math.sin(5 * th + 2 * faze)):
                prvky.append(dict(co=(p.x, p.y, z0 + 0.0007), r=0.0058, sz=0.34))
    obs.append(metaball('Stava', prvky, stava, kol, 0.0011))
    # tři plátky pečeně položené na sebe jako šupiny
    mp = material_platek()
    for i, (dx, dy, rz) in enumerate(((-0.030, 0.026, 0.60), (-0.002, 0.002, 0.47), (0.027, -0.024, 0.33))):
        ax, ay = 0.042 * (1 + 0.04 * i), 0.029 * (1 - 0.03 * i)
        obrys = []
        for k in range(80):
            a = 2 * math.pi * k / 80
            r = 1 + 0.045 * noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, sem + i * 3.7))) \
                + 0.025 * math.sin(3 * a + i)
            obrys.append((ax * r * math.cos(a), ay * r * math.sin(a)))
        bm = bmesh.new()
        deska(bm, obrys, 0.0085, 0.0022)
        ob = obj('Platek_%d' % i, bm, mp, kol)
        ob.location = (C.x + dx, C.y + dy, z0 + 0.0006 + 0.0042 * i)
        ob.rotation_euler = (math.radians(-6 + i), math.radians(2), rz)
        obs.append(ob)
        maso.append(ob)
    # brambory a kapusta snědené: šmouhy a drobky
    mbr = material_smouha('Brambory_smouha', '#ead6a2', 0.5)
    mka = material_smouha('Kapusta_smouha', '#8c9654', 0.45)
    for i, (dx, dy, sx, sy, rz) in enumerate(((-0.066, 0.034, 0.020, 0.009, 0.7), (-0.054, -0.046, 0.015, 0.007, -0.4),
                                             (-0.078, -0.006, 0.011, 0.005, 1.3))):
        obs.append(smouha('Brambory_smouha_%d' % i, mbr, kol, C.x + dx, C.y + dy, z0 + 0.0002, sx, sy, rz))
    for i, (dx, dy, sx, sy, rz) in enumerate(((0.032, 0.072, 0.017, 0.007, 0.2), (0.068, 0.046, 0.012, 0.006, -0.9))):
        obs.append(smouha('Kapusta_smouha_%d' % i, mka, kol, C.x + dx, C.y + dy, z0 + 0.0002, sx, sy, rz))
    bm = bmesh.new()
    for _ in range(15):
        a, d = rnd.uniform(1.7, 4.4), rnd.uniform(0.045, 0.09)
        r = rnd.uniform(0.0014, 0.0032)
        koule(bm, (C.x + math.cos(a) * d, C.y + math.sin(a) * d, z0 + r * 0.45), (r, r * 0.85, r * 0.6), rnd.uniform(0, 3), 0.25,
              rnd.uniform(0, 50), 1)
    obs.append(obj('Brambory_drobky', bm, material('Brambory', '#ead39a', 0.6, 0.3), kol))
    bm = bmesh.new()
    for _ in range(12):
        a, d = rnd.uniform(-0.1, 1.5), rnd.uniform(0.05, 0.092)
        r = rnd.uniform(0.0022, 0.0045)
        koule(bm, (C.x + math.cos(a) * d, C.y + math.sin(a) * d, z0 + 0.0009), (r, r * 0.55, 0.0009), rnd.uniform(0, 3), 0.4,
              rnd.uniform(0, 50), 1)
    obs.append(obj('Kapusta_kousky', bm, material('Kapusta', '#5f7a37', 0.5, 0.4), kol))
    return obs, maso


# ---------------------------------------------------------------- míchaná vejce: jen pár zbytků
def vejce_zbytky(C, kol, sem=5):
    rnd = random.Random(sem)
    z0 = C.z + PODLAHA
    obs = []
    mv = material('Vejce', '#f0cb4c', 0.6, 0.35)
    mv2 = material('Vejce_svetle', '#f5df8e', 0.6, 0.35)
    for nazev, mat, pocet, rmin, rmax in (('Vejce_kousky', mv, 7, 0.0035, 0.0085), ('Vejce_drobky', mv2, 12, 0.0012, 0.003)):
        bm = bmesh.new()
        for _ in range(pocet):
            a, d = rnd.uniform(-1.2, 2.2), rnd.uniform(0.015, 0.085)
            r = rnd.uniform(rmin, rmax)
            cx, cy = C.x + math.cos(a) * d, C.y + math.sin(a) * d
            for k in range(3 if r > 0.004 else 1):   # nadýchaný kousek z pár hrudek
                koule(bm, (cx + rnd.uniform(-0.4, 0.4) * r, cy + rnd.uniform(-0.4, 0.4) * r, z0 + r * 0.35),
                      (r * rnd.uniform(0.6, 1.0), r * rnd.uniform(0.5, 0.9), r * 0.45), rnd.uniform(0, 3), 0.35, rnd.uniform(0, 80), 2)
        obs.append(obj(nazev, bm, mat, kol))
    ms = material_smouha('Vejce_smouha', '#f1dc96', 0.45, 0.7)
    for i, (dx, dy, sx, sy, rz) in enumerate(((0.030, 0.040, 0.018, 0.007, 0.5), (-0.040, -0.030, 0.014, 0.006, -0.6))):
        obs.append(smouha('Vejce_smouha_%d' % i, ms, kol, C.x + dx, C.y + dy, z0 + 0.0002, sx, sy, rz))
    return obs


def lzicka(kol, M, poloha, rotz, z, sklon=0.0):
    """Čajová lžička: držadlo a mělká hlavička; sklon zvedne držadlo (opřené o okraj misky)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(0.085, 0.0065, 0.0018), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(-0.045, 0, 0), verts=bm.verts)
    koule(bm, (0.012, 0, 0), (0.017, 0.0115, 0.0028), 0.0, 0.0, 0.0, 3)
    ob = obj('Lzicka', bm, M['nerez'], kol)
    ob.location = (poloha[0], poloha[1], z)
    ob.rotation_euler = (0, sklon, rotz)
    return ob


def tvaroh_miska_prazdna(kol, stred_dna, z_dna):
    ms = material_smouha('Tvaroh_smouha', '#efe7d4', 0.55, 0.85)
    obs = []
    for i, (dx, dy, sx, sy, rz) in enumerate(((-0.012, 0.010, 0.016, 0.008, 0.4), (0.014, -0.012, 0.012, 0.006, -0.7),
                                             (0.020, 0.016, 0.009, 0.005, 1.1))):
        obs.append(smouha('Tvaroh_smouha_%d' % i, ms, kol, stred_dna.x + dx, stred_dna.y + dy, z_dna, sx, sy, rz))
    return obs


# ---------------------------------------------------------------- dvě srolované palačinky s ovocným tvarohem
def role(nazev, mat, kol, L, r, sem):
    """Srolovaná palačinka: trubka s otevřenými konci a tloušťkou stěny, lehce zploštělá a nepravidelná."""
    bm = bmesh.new()
    segs, kroky, tl = 56, 44, 0.0016
    vrstvy = []
    for vrstva, rr in ((0, r), (1, r - tl)):
        kruhy = []
        for i in range(kroky + 1):
            x = -L / 2 + L * i / kroky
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
    for i in (0, kroky):   # okraje konců (tloušťka palačinky)
        for j in range(segs):
            a, b = vrstvy[0][i][j], vrstvy[0][i][(j + 1) % segs]
            c, d = vrstvy[1][i][(j + 1) % segs], vrstvy[1][i][j]
            bm.faces.new((a, b, c, d) if i == 0 else (d, c, b, a))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(nazev, bm, mat, kol)


def palacinky(C, kol, sem=7):
    rnd = random.Random(sem)
    z0 = C.z + PODLAHA
    obs, jidlo = [], []
    mp = material_palacinka()
    tvaroh = material('Tvaroh_ovocny', '#f5e3d8', 0.62, 0.35)
    jahoda = material('Jahoda', '#b9302b', 0.45, 0.45)
    merunka = material('Merunka', '#e8952f', 0.5, 0.4)
    R, L = 0.0178, 0.138
    rolky = []
    for i, (dy, rz) in enumerate(((0.0205, math.radians(8)), (-0.0205, math.radians(3)))):
        ob = role('Palacinka_%d' % i, mp, kol, L, R, sem + i * 5.0)
        ob.location = (C.x, C.y + dy, z0 + R * 0.82 - 0.0004)
        ob.rotation_euler = (0, 0, rz)
        obs.append(ob)
        jidlo.append(ob)
        rolky.append((Vector((C.x, C.y + dy)), rz))
    # ovocný tvaroh: náplň vylézá z konců rolí a pruh přes střed obou rolí
    kusy, ovoce = [], []
    for st, rz in rolky:
        osa = Vector((math.cos(rz), math.sin(rz)))
        for s in (-1, 1):
            for k in range(5):
                p = st + osa * s * (L / 2 - 0.003 + 0.0045 * k)
                kusy.append(dict(co=(p.x, p.y + rnd.uniform(-0.002, 0.002), z0 + R * 0.8 - 0.0008 * k), r=0.0135 - 0.0012 * k, sz=0.7))
            p = st + osa * s * (L / 2 + 0.010)
            ovoce.append((p.x + rnd.uniform(-0.003, 0.003), p.y + rnd.uniform(-0.005, 0.005), z0 + R * 0.95, s))
    # kopeček ovocného tvarohu přes obě role, nepravidelný
    ztop = z0 + 2 * R * 0.82
    for k in range(18):
        a, d = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random())
        x, y = C.x + 0.006 + math.cos(a) * d * 0.024, C.y + math.sin(a) * d * 0.016
        kusy.append(dict(co=(x, y, ztop + 0.0015 + 0.004 * (1 - d)), r=rnd.uniform(0.011, 0.0145), sz=0.55))
    for k in range(6):
        a, d = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random()) * 0.8
        ovoce.append((C.x + 0.006 + math.cos(a) * d * 0.024, C.y + math.sin(a) * d * 0.015, ztop + 0.0088, k))
    tv = metaball('Tvaroh', kusy, tvaroh, kol, 0.0008)
    obs.append(tv)
    jidlo.append(tv)
    bj, bmr = bmesh.new(), bmesh.new()
    for i, (x, y, z, _) in enumerate(ovoce):
        cil = bj if i % 3 != 2 else bmr
        koule(cil, (x, y, z), (rnd.uniform(0.0062, 0.0082), rnd.uniform(0.0048, 0.0062), 0.0036), rnd.uniform(0, 3), 0.35, i * 3.3, 3)
    obs.append(obj('Jahody', bj, jahoda, kol))
    obs.append(obj('Merunky', bmr, merunka, kol))
    # moučkový cukr: drobné tečky po rolích
    bm = bmesh.new()
    for _ in range(170):
        st, rz = rolky[rnd.randrange(2)]
        u = rnd.uniform(-L / 2, L / 2)
        v = rnd.uniform(-R * 0.75, R * 0.75)
        p = st + Vector((math.cos(rz) * u - math.sin(rz) * v, math.sin(rz) * u + math.cos(rz) * v))
        z = z0 + R * 0.82 + math.sqrt(max(0.0, R * R - v * v)) * 0.82
        koule(bm, (p.x, p.y, z), (0.0007, 0.0007, 0.0004), 0, 0, 0, 1)
    obs.append(obj('Cukr', bm, material('Cukr', '#fbfaf6', 0.7, 0.3), kol))
    return obs, jidlo
