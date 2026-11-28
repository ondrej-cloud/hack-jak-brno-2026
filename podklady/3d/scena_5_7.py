# -*- coding: utf-8 -*-
"""
Rendery pozadí pro slajdy 5–7 (Dosyta, světlý porcelánový styl), modelované podle fotek z FNUSA
v podklady/fotky-fnusa/. Zadání: podklady/3d/ZADANI-RENDER.md.

Spuštění (z kořene repa):
  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\scena_5_7.py -- --uloha nahled
  ... -- --uloha r1                 # 12 snímků talíře do prezentace/v3/media/s06-talir-00..11.png
  ... -- --uloha r1 --snimky 0,11   # jen vybrané snímky
  ... -- --uloha r2                 # váha s kbelíkem do prezentace/v3/media/s07-vaha.png + s07-vaha-displej.json
  ... -- --uloha r4                 # prázdný talíř pro slajd 5: s05-talir-prazdny.png + .json (střed, r_okraj, r_dno v px)
  ... -- --uloha r6                 # servírování: s06-servirovani-00..06.png, 07 = kopie s06-talir-00.png
  ... -- --uloha blend              # modely jako .blend do podklady/3d/svet/ (talíř po soustech, váha ESW + kbelík)
Volby: --polovina (poloviční rozlišení), --vzorky N, --expozice X, --ven SLOZKA.

R1: talíř přesně shora (ortografická kamera), krůtí frikasé a špecle. Jídlo je složené z prvků
(nudle, lůžko špeclí, omáčka, maso, hrášek, mrkev, fazolky). Prvky ve výseči nahoře vpravo
(střed 45°, šířka dopočtená tak, aby v ní zůstala přesně třetina objemu) zůstanou, ostatní se
rozdělí do 11 soust. Snímek N nemá sousta 1..N, místo nich drobky a šmouhy omáčky.
R2: nerezová váha ESW (černý panel, prázdný displej #1f2b31, tlačítka bez popisků) a šedý kbelík.
"""
import bpy, bmesh, math, random, sys, os, json, argparse, itertools
from mathutils import Vector, Matrix, Euler, noise
from bpy_extras.object_utils import world_to_camera_view

try:
    TADY = os.path.dirname(os.path.abspath(__file__))
except NameError:
    TADY = os.path.join(os.getcwd(), 'podklady', '3d')
REPO = os.path.abspath(os.path.join(TADY, '..', '..'))
MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--uloha', default='nahled', choices=['nahled', 'r1', 'r2', 'r4', 'r6', 'vse', 'blend'])
ap.add_argument('--snimky', default='vse')
ap.add_argument('--polovina', action='store_true')
ap.add_argument('--vzorky', type=int, default=0)
ap.add_argument('--expozice', type=float, default=None)
ap.add_argument('--ven', default=None)
ap.add_argument('--look', default='Medium High Contrast')
ap.add_argument('--vzhled', default='', choices=['', 'teply'], help='teply = teplý odpolední vzhled (teply_vzhled.py)')
A = ap.parse_args(argv)
sys.dont_write_bytecode = True


def teply_talir():
    """Teplý vzhled pro výřezy talíře (kolo 6): materiály z teply_vzhled, klíčové světlo teplé ~4300 K ze stejného
    místa jako dosud (stín zůstane měkký a uvnitř obrázku), modravá výplň z oblohy, AgX Punchy."""
    if A.vzhled != 'teply':
        return
    sys.path.insert(0, TADY)
    import teply_vzhled as TV
    TV.materialy()
    L = bpy.data.objects['Svetlo'].data
    L.color = TV.K_SLUNCE
    L.energy *= 1.3                      # teplá barva má menší jas, vyrovnat
    bg = bpy.context.scene.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = TV.K_OBLOHA + (1.0,)
    bg.inputs['Strength'].default_value = 0.5
    sc = bpy.context.scene
    for lk in ('AgX - Punchy', 'Punchy'):
        try:
            sc.view_settings.look = lk
            break
        except TypeError:
            pass
    print('[teply] talíř: look', sc.view_settings.look)

LCD_HEX = '#1f2b31'


# ---------------------------------------------------------------- pomocné
def lin(hexs, a=1.0):
    h = hexs.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), a)


def material(nazev, barva, drsnost=0.5, kov=0.0, spek=0.5, aniso=0.0, sss=0.0):
    m = bpy.data.materials.new(nazev)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(barva) if isinstance(barva, str) else barva
    b.inputs['Roughness'].default_value = drsnost
    b.inputs['Metallic'].default_value = kov
    b.inputs['Specular IOR Level'].default_value = spek
    if aniso:
        b.inputs['Anisotropic'].default_value = aniso
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Scale'].default_value = 0.002
    return m


def vycisti():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.metaballs,
                 bpy.data.lights, bpy.data.cameras, bpy.data.worlds, bpy.data.node_groups, bpy.data.collections):
        for d in list(coll):
            coll.remove(d)


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def mesh_z_bm(nazev, bm, mat=None, smooth=True):
    me = bpy.data.meshes.new(nazev)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    if mat:
        me.materials.append(mat)
    return link(bpy.data.objects.new(nazev, me))


def rotacni(nazev, profil, kroky=256, mat=None):
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in profil]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1),
                   angle=2 * math.pi, steps=kroky, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_z_bm(nazev, bm, mat)


def zaobleny_kvadr(nazev, w, d, h, roh, hrana, stred, mat, segs=10):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    svisle = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > h * 0.5]
    if roh > 0:
        bmesh.ops.bevel(bm, geom=svisle, offset=roh, segments=segs, profile=0.5, affect='EDGES',
                        clamp_overlap=True)
    bmesh.ops.translate(bm, vec=Vector(stred), verts=bm.verts)
    ob = mesh_z_bm(nazev, bm, mat)
    if hrana > 0:
        mod = ob.modifiers.new('hrana', 'BEVEL')
        mod.width = hrana
        mod.segments = 3
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(50)
        mod.harden_normals = True
    return ob


def nastav_render(w, h, vzorky, expozice):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'CUDA'
        pr.get_devices()
        pouzite = 0
        for d in pr.devices:
            d.use = (d.type == 'CUDA')
            pouzite += d.use
        sc.cycles.device = 'GPU' if pouzite else 'CPU'
    except Exception as e:
        print('GPU nejde, jedu na CPU:', e)
        sc.cycles.device = 'CPU'
    print('Cycles zařízení:', sc.cycles.device)
    sc.cycles.samples = vzorky
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 6
    sc.cycles.transparent_max_bounces = 16
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    for lk in ('AgX - ' + A.look, A.look, 'None'):
        try:
            sc.view_settings.look = lk
            break
        except TypeError:
            pass
    print('Look:', sc.view_settings.look)
    sc.view_settings.exposure = expozice
    s = sc.render.image_settings
    s.file_format, s.color_mode, s.color_depth, s.compression = 'PNG', 'RGBA', '8', 100
    return sc


def svet(barva, sila, gradient=False):
    w = bpy.data.worlds.new('Svet')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    bg.inputs['Strength'].default_value = sila
    if not gradient:
        bg.inputs['Color'].default_value = lin(barva)
        return
    # jemný přechod: světlý strop, tlumená podlaha (aby nerez měl co odrážet)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = lin('#8d8a84')
    ramp.color_ramp.elements[1].position = 0.62
    ramp.color_ramp.elements[1].color = lin(barva)
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])


def svetlo_plocha(nazev, smer, vzdal, cil, velikost, energie, barva='#fffaf2'):
    L = bpy.data.lights.new(nazev, 'AREA')
    L.shape = 'DISK'
    L.size = velikost
    L.energy = energie
    L.color = lin(barva)[:3]
    ob = link(bpy.data.objects.new(nazev, L))
    smer = Vector(smer).normalized()
    ob.location = Vector(cil) + smer * vzdal
    ob.rotation_euler = (-smer).to_track_quat('-Z', 'Y').to_euler()
    return ob


def lapac_stinu(z=0.0, velikost=3.0):
    me = bpy.data.meshes.new('Lapac')
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=velikost / 2)
    bmesh.ops.translate(bm, vec=(0, 0, z), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new('Lapac', me))
    ob.is_shadow_catcher = True
    return ob


# ======================================================================= R1 talíř
PODLAHA = 0.006            # horní plocha dna talíře
R_TALIR = 0.1368           # vnější poloměr (průměr 27,4 cm jako talíře FNUSA)
STRED_VYSECE = math.radians(45)   # nahoře vpravo
POCET_SOUST = 11

TALIR_PROFIL = [  # (r, z) v metrech: plochá široká část, strmější stěna a tlustý zaoblený okraj (fotky talir-*.jpg)
    (0.0, PODLAHA), (0.060, PODLAHA), (0.104, PODLAHA + 0.0002), (0.1105, 0.0078), (0.1160, 0.0115),
    (0.1200, 0.0170), (0.1228, 0.0228), (0.1252, 0.0270), (0.1285, 0.0297), (0.1325, 0.0298),
    (0.1355, 0.0275), (0.1368, 0.0238), (0.1362, 0.0200), (0.1335, 0.0165), (0.1250, 0.0108),
    (0.1120, 0.0048), (0.0960, 0.0018), (0.0900, 0.0004), (0.0880, 0.0), (0.0780, 0.0),
    (0.0750, 0.0015), (0.0, 0.0015)]


def postav_talir():
    porcelan = material('Porcelan', '#ffffff', drsnost=0.22, spek=0.55)
    porcelan.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.95, 0.95, 0.94, 1)
    t = rotacni('Talir', TALIR_PROFIL, 256, porcelan)
    s = t.modifiers.new('hladce', 'SUBSURF')
    s.levels, s.render_levels = 0, 1
    return t


def r_jidla(th, faze):
    return 0.093 + 0.0035 * math.sin(3 * th + faze[0]) + 0.0025 * math.sin(5 * th + faze[1]) \
        + 0.0015 * math.sin(9 * th + faze[2])


N_DELICI = Vector((-math.sqrt(0.5), math.sqrt(0.5)))   # normála dělicí čáry (k špeclím, nahoru vlevo)
U_DELICI = Vector((math.sqrt(0.5), math.sqrt(0.5)))


def strana(p, faze):
    """>0 špecle (nahoře vlevo), <0 frikasé (dole vpravo); čára vede úhlopříčně přes střed, mírně zvlněná"""
    t = p.dot(U_DELICI)
    return p.dot(N_DELICI) - 0.006 * math.sin(t * 55 + faze[3]) - 0.003 * math.sin(t * 130 + faze[4])


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def vyska_specli(p, faze):
    r = p.length
    th = math.atan2(p.y, p.x)
    okraj = smoothstep(0.0, 0.02, r_jidla(th, faze) - r)
    stred = N_DELICI * 0.042
    kopule = max(0.0, 1 - ((p - stred).length / 0.105) ** 2) ** 0.6
    hranice = 0.35 + 0.65 * smoothstep(0.0, 0.02, strana(p, faze))
    return 0.004 + 0.021 * kopule * okraj * hranice


def v_jidle(p, faze, rezerva=0.0):
    th = math.atan2(p.y, p.x)
    return p.length < r_jidla(th, faze) - rezerva


def uhel_od_vysece(p):
    th = math.atan2(p.y, p.x)
    return (th - STRED_VYSECE + math.pi) % (2 * math.pi) - math.pi


def vzdalenost_k_usecce(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


def pripravit_jidlo(seed=7):
    rnd = random.Random(seed)
    faze = [rnd.uniform(0, 6.28) for _ in range(6)]
    prvky = []

    # lůžko špeclí (metaball) a omáčka (metaball) na mřížce
    krok = 0.0075
    n = int(0.1 / krok) + 1
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            p = Vector((i * krok + rnd.uniform(-0.0015, 0.0015), j * krok + rnd.uniform(-0.0015, 0.0015)))
            if not v_jidle(p, faze, 0.004):
                continue
            s = strana(p, faze)
            if s > -0.004:
                h = vyska_specli(p, faze)
                prvky.append(dict(typ='luzko', p=p, z=PODLAHA + max(0.001, h - 0.008), r=0.0105,
                                  sz=max(0.45, min(1.3, h / 0.012)), m=h * krok * krok))
            if s < 0.008:
                prvky.append(dict(typ='omacka', p=p, z=PODLAHA + 0.0012, r=0.0115, sz=0.55,
                                  m=0.0055 * krok * krok * (1.0 if s < 0 else 0.4)))

    # nudle špeclí po povrchu kopule
    pokusy, nudle = 0, []
    while len(nudle) < 270 and pokusy < 20000:
        pokusy += 1
        p = Vector((rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1)))
        if not v_jidle(p, faze, 0.006) or strana(p, faze) < -0.002:
            continue
        if any((p - q).length < 0.0052 for q in nudle):
            continue
        nudle.append(p)
        L = rnd.uniform(0.010, 0.024)
        a = rnd.uniform(0, math.pi)
        d = Vector((math.cos(a), math.sin(a)))
        kolmo = Vector((-d.y, d.x))
        ohyb = rnd.uniform(-0.004, 0.004)
        body = []
        for k in range(5):
            t = k / 4 - 0.5
            q = p + d * (t * L) + kolmo * (ohyb * (1 - (2 * t) ** 2) + rnd.uniform(-0.0008, 0.0008))
            z = PODLAHA + vyska_specli(q, faze) + rnd.uniform(-0.0012, 0.0018)
            body.append((q.x, q.y, z))
        rad = rnd.uniform(0.0029, 0.0037)
        prvky.append(dict(typ='nudle', p=p, body=body, r=rad, m=math.pi * rad * rad * L * 0.5))

    # kousky ve frikasé
    obsazeno = []

    def umisti(typ, pocet, polomer, rezerva=0.008):
        hotovo, pok = 0, 0
        while hotovo < pocet and pok < 5000:
            pok += 1
            p = Vector((rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1)))
            if not v_jidle(p, faze, rezerva) or strana(p, faze) > -0.003:
                continue
            if any((p - q).length < (polomer + r) * 0.8 for q, r in obsazeno):
                continue
            obsazeno.append((p, polomer))
            hotovo += 1
            yield p

    # pořadí: velké kusy dřív, ať se všechno vejde (maso, fazolky, mrkev, hrášek)
    for p in umisti('maso', 15, 0.0105):
        dim = (rnd.uniform(0.016, 0.024), rnd.uniform(0.011, 0.016), rnd.uniform(0.008, 0.011))
        prvky.append(dict(typ='maso', p=p, z=PODLAHA + 0.0045, dim=dim, rot=rnd.uniform(0, 6.28),
                          sem=rnd.uniform(0, 100), m=dim[0] * dim[1] * dim[2] * 0.5))
    for p in umisti('fazolka', 10, 0.0075):
        L = rnd.uniform(0.018, 0.027)
        prvky.append(dict(typ='fazolka', p=p, z=PODLAHA + 0.0078, L=L, r=0.0045, rot=rnd.uniform(0, 6.28),
                          m=math.pi * 0.0045 ** 2 * L * 0.6))
    for p in umisti('mrkev', 26, 0.0055):
        a = rnd.uniform(0.0072, 0.0092)
        prvky.append(dict(typ='mrkev', p=p, z=PODLAHA + 0.0055, a=a, rot=rnd.uniform(0, 6.28),
                          nak=(rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3)), m=a ** 3 * 0.6))
    for p in umisti('hrasek', 40, 0.0042, 0.006):
        r = rnd.uniform(0.0038, 0.0046)
        prvky.append(dict(typ='hrasek', p=p, z=PODLAHA + 0.0058, r=r, m=4 / 3 * math.pi * r ** 3 * 0.6))
    # pár hrášků a mrkví zapadlých na kraji špeclí (jako na fotkách)
    for _ in range(8):
        for _ in range(200):
            p = Vector((rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1)))
            if v_jidle(p, faze, 0.01) and 0.0 < strana(p, faze) < 0.015:
                break
        z = PODLAHA + vyska_specli(p, faze) + 0.001
        if rnd.random() < 0.6:
            prvky.append(dict(typ='hrasek', p=p, z=z, r=0.0042, m=1e-7))
        else:
            prvky.append(dict(typ='mrkev', p=p, z=z, a=0.008, rot=rnd.uniform(0, 6.28), nak=(0.2, -0.1), m=1e-7))

    # --- výseč, která zůstane: šířka dopočtená na přesně třetinu objemu
    celkem = sum(e['m'] for e in prvky)
    for e in prvky:
        r = e['p'].length
        e['_du'] = uhel_od_vysece(e['p']) + math.radians(5) * noise.noise((r * 38, 0.3 if uhel_od_vysece(e['p']) > 0 else 7.1, 0.5))
    R_SPICKA = 0.011

    def zbyde(w):
        return sum(e['m'] for e in prvky if abs(e['_du']) < w and e['p'].length > R_SPICKA)

    lo, hi = math.radians(30), math.radians(110)
    for _ in range(50):
        mid = (lo + hi) / 2
        if zbyde(mid) < celkem / 3:
            lo = mid
        else:
            hi = mid
    W = (lo + hi) / 2
    for e in prvky:
        e['kus'] = 0 if (abs(e['_du']) < W and e['p'].length > R_SPICKA) else -1
    podil = zbyde(W) / celkem
    from collections import Counter
    print('Prvky:', dict(Counter(e['typ'] for e in prvky)))
    print('Výseč: šířka %.1f°, zbyde %.4f objemu' % (math.degrees(2 * W), podil))

    # --- sousta: vážené k-means na snědené části (okraje soust zvlněné šumem), pořadí od nejvzdálenějšího
    jist = [e for e in prvky if e['kus'] == -1]
    for e in jist:
        e['_q'] = e['p'] + Vector((noise.noise((e['p'].x * 60, e['p'].y * 60, 1.3)),
                                   noise.noise((e['p'].x * 60, e['p'].y * 60, 9.7)))) * 0.007
    jist.sort(key=lambda e: -abs(uhel_od_vysece(e['p'])))
    tezke = sorted(jist, key=lambda e: abs(uhel_od_vysece(e['p'])))
    centra = []
    for k in range(POCET_SOUST):
        u = math.radians(65 + (k + 0.5) * 230 / POCET_SOUST) + STRED_VYSECE
        rr = 0.058 if k % 2 else 0.035
        centra.append(Vector((math.cos(u) * rr, math.sin(u) * rr)))
    for _ in range(25):
        skup = [[] for _ in centra]
        for e in jist:
            k = min(range(len(centra)), key=lambda i: (e['_q'] - centra[i]).length_squared)
            skup[k].append(e)
        for k, g in enumerate(skup):
            if g:
                m = sum(x['m'] for x in g)
                centra[k] = sum((x['_q'] * x['m'] for x in g), Vector((0, 0))) / m
    a1 = Vector((math.cos(STRED_VYSECE + W), math.sin(STRED_VYSECE + W))) * 0.1
    a2 = Vector((math.cos(STRED_VYSECE - W), math.sin(STRED_VYSECE - W))) * 0.1
    o = Vector((0, 0))
    poradi = sorted(range(len(centra)), key=lambda k: -min(vzdalenost_k_usecce(centra[k], o, a1),
                                                            vzdalenost_k_usecce(centra[k], o, a2)))
    for cislo, k in enumerate(poradi, start=1):
        for e in skup[k]:
            e['kus'] = cislo
    for e in prvky:
        if e['kus'] == -1:
            e['kus'] = POCET_SOUST
    for c in range(1, POCET_SOUST + 1):
        print('  sousto %2d: %.1f %% jídla' % (c, 100 * sum(e['m'] for e in prvky if e['kus'] == c) / celkem))

    # --- drobky a šmouhy, které po každém soustu zůstanou
    stopy = []
    for c in range(1, POCET_SOUST + 1):
        pryc = [e for e in prvky if e['kus'] == c]
        oma = [e for e in pryc if e['typ'] == 'omacka']
        nud = [e for e in pryc if e['typ'] in ('nudle', 'luzko')]

        def volne(p):
            return p.length < 0.1 and not (abs(uhel_od_vysece(p)) < W + math.radians(4) and p.length > R_SPICKA - 0.004)

        for _ in range(min(3, len(oma) // 7 + (1 if oma else 0))):
            p = rnd.choice(oma)['p'] + Vector((rnd.uniform(-0.006, 0.006), rnd.uniform(-0.006, 0.006)))
            if volne(p):
                stopy.append(dict(typ='smouha', kus=c, p=p, sx=rnd.uniform(0.010, 0.020), sy=rnd.uniform(0.004, 0.008),
                                  rot=rnd.uniform(0, 6.28)))
        for _ in range(rnd.randint(2, 4) if nud else 0):
            p = rnd.choice(nud)['p'] + Vector((rnd.uniform(-0.01, 0.01), rnd.uniform(-0.01, 0.01)))
            if volne(p):
                L = rnd.uniform(0.005, 0.012)
                a = rnd.uniform(0, math.pi)
                d = Vector((math.cos(a), math.sin(a))) * L / 2
                rad = rnd.uniform(0.0018, 0.0024)
                stopy.append(dict(typ='nudlicka', kus=c, p=p, body=[(p.x - d.x, p.y - d.y, PODLAHA + rad * 0.8),
                                                                     (p.x, p.y, PODLAHA + rad * 0.9),
                                                                     (p.x + d.x, p.y + d.y, PODLAHA + rad * 0.8)], r=rad))
        for _ in range(rnd.randint(4, 8)):
            if not pryc:
                break
            p = rnd.choice(pryc)['p'] + Vector((rnd.uniform(-0.012, 0.012), rnd.uniform(-0.012, 0.012)))
            if volne(p):
                stopy.append(dict(typ='zrnko', kus=c, p=p, r=rnd.uniform(0.0009, 0.0018),
                                  barva=rnd.choice(['luzko', 'luzko', 'maso'])))
        if oma and rnd.random() < 0.45:
            p = rnd.choice(oma)['p']
            if volne(p):
                stopy.append(dict(typ=rnd.choice(['hrasek', 'mrkev']), kus=c, p=p))
    return prvky, stopy, podil, math.degrees(2 * W)


def materialy_jidla():
    M = {}
    M['nudle'] = material('Specle', '#e9c21a', drsnost=0.5, spek=0.35)
    M['luzko'] = material('SpecleLuzko', '#d8ae12', drsnost=0.6, spek=0.3)
    M['omacka'] = material('Omacka', '#eedb9c', drsnost=0.3, spek=0.45)
    M['maso'] = material('Maso', '#c98a45', drsnost=0.6, spek=0.3)
    M['hrasek'] = material('Hrasek', '#4f9a26', drsnost=0.38, spek=0.45)
    M['mrkev'] = material('Mrkev', '#ff7a00', drsnost=0.42, spek=0.4)
    M['fazolka'] = material('Fazolka', '#4a8424', drsnost=0.45, spek=0.4)
    M['zrnko_maso'] = material('ZrnkoMaso', '#b38c62', drsnost=0.6, spek=0.3)
    # šmouha omáčky: tenký film s nepravidelným okrajem (alfa ze šumu)
    m = material('Smouha', '#ead59a', drsnost=0.35, spek=0.45)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    oi = nt.nodes.new('ShaderNodeObjectInfo')
    dl = nt.nodes.new('ShaderNodeVectorMath'); dl.operation = 'LENGTH'
    nt.links.new(tc.outputs['Object'], dl.inputs[0])
    posun = nt.nodes.new('ShaderNodeVectorMath'); posun.operation = 'ADD'
    nas = nt.nodes.new('ShaderNodeMath'); nas.operation = 'MULTIPLY'; nas.inputs[1].default_value = 37.0
    nt.links.new(oi.outputs['Random'], nas.inputs[0])
    nt.links.new(tc.outputs['Object'], posun.inputs[0])
    nt.links.new(nas.outputs[0], posun.inputs[1])
    sum_ = nt.nodes.new('ShaderNodeTexNoise')
    sum_.inputs['Scale'].default_value = 2.2
    sum_.inputs['Detail'].default_value = 6.0
    nt.links.new(posun.outputs[0], sum_.inputs['Vector'])
    radial = nt.nodes.new('ShaderNodeMath'); radial.operation = 'SUBTRACT'; radial.inputs[0].default_value = 1.0
    nt.links.new(dl.outputs['Value'], radial.inputs[1])
    mix = nt.nodes.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'
    nt.links.new(sum_.outputs['Fac'], mix.inputs[0]); mix.inputs[1].default_value = 0.9
    nt.links.new(radial.outputs[0], mix.inputs[2])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.78
    ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position = 0.9
    ramp.color_ramp.elements[1].color = (0.8, 0.8, 0.8, 1)
    nt.links.new(mix.outputs[0], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Alpha'])
    M['smouha'] = m
    return M


def bm_ikosfera(bm, stred, polomery, rot=0.0, sum_amp=0.0, sem=0.0, deleni=2):
    v = bmesh.ops.create_icosphere(bm, subdivisions=deleni, radius=1.0)['verts']
    c, s = math.cos(rot), math.sin(rot)
    for x in v:
        n = x.co.copy()
        if sum_amp:
            n *= 1 + sum_amp * noise.noise(n * 1.7 + Vector((sem, sem * 0.7, sem * 1.3)))
        n = Vector((n.x * polomery[0], n.y * polomery[1], n.z * polomery[2]))
        x.co = Vector((n.x * c - n.y * s + stred[0], n.x * s + n.y * c + stred[1], n.z + stred[2]))


def postav_kostky(bm, kostky):
    for k in kostky:
        pred = set(bm.verts)
        g = bmesh.ops.create_cube(bm, size=k['a'])
        hrany = list({e for v in g['verts'] for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=hrany, offset=k['a'] * 0.16, segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
        nove = [v for v in bm.verts if v not in pred]
        R = Euler((k['nak'][0], k['nak'][1], k['rot'])).to_matrix()
        for v in nove:
            v.co = R @ v.co + Vector((k['p'].x, k['p'].y, k['z']))


def postav_fazolky(bm, fazolky):
    for f in fazolky:
        pred = set(bm.verts)
        bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=f['r'], radius2=f['r'], depth=f['L'])
        nove = [v for v in bm.verts if v not in pred]
        c, s = math.cos(f['rot']), math.sin(f['rot'])
        for v in nove:
            x, y, z = v.co
            t = z / (f['L'] / 2)
            zuz = 1 - 0.55 * max(0.0, abs(t) - 0.75) / 0.25      # zakulacené konce
            # osa válce (z) položená vodorovně, mírný oblouk do strany, lehce zploštělá
            X, Y, Z = z, y * zuz + 0.0025 * (1 - t * t), x * zuz * 0.9
            v.co = Vector((X * c - Y * s + f['p'].x, X * s + Y * c + f['p'].y, Z + f['z']))


def krivka_nudli(nazev, nudle, mat):
    cu = bpy.data.curves.new(nazev, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_mode = 'ROUND'
    cu.bevel_depth = 1.0
    cu.bevel_resolution = 3
    cu.resolution_u = 4
    cu.use_fill_caps = True
    for n in nudle:
        sp = cu.splines.new('NURBS')
        sp.points.add(len(n['body']) - 1)
        for i, b in enumerate(n['body']):
            sp.points[i].co = (b[0], b[1], b[2], 1.0)
            konec = i in (0, len(n['body']) - 1)
            sp.points[i].radius = n['r'] * (0.8 if konec else 1.0)
        sp.order_u = 3
        sp.use_endpoint_u = True
        sp.use_smooth = True
    cu.materials.append(mat)
    return link(bpy.data.objects.new(nazev, cu))


def metaball(nazev, koule, mat, rozliseni):
    mb = bpy.data.metaballs.new(nazev)
    mb.resolution = rozliseni * 2
    mb.render_resolution = rozliseni
    mb.threshold = 0.6
    for k in koule:
        el = mb.elements.new(type='ELLIPSOID')
        el.co = (k['p'].x, k['p'].y, k['z'])
        el.radius = k['r']
        el.size_x = el.size_y = 1.0
        el.size_z = k['sz']
        el.stiffness = 2.0
    mb.materials.append(mat)
    return link(bpy.data.objects.new(nazev, mb))


JIDLO_OBJ = []


def smaz_jidlo():
    for ob in JIDLO_OBJ:
        data, typ = ob.data, ob.type
        bpy.data.objects.remove(ob, do_unlink=True)
        coll = {'MESH': bpy.data.meshes, 'CURVE': bpy.data.curves, 'META': bpy.data.metaballs}.get(typ)
        if coll is not None and data is not None:
            coll.remove(data)
    JIDLO_OBJ.clear()


def postav_cast(zde, st, M, rozliseni, pripona=''):
    """Postaví objekty jídla z prvků `zde` a stop `st` (drobky, šmouhy). Vrací seznam objektů.
    Metaballs se stejným základem jména (Luzko, Luzko.s01…) Blender slévá do jedné plochy."""
    obs = []
    by_t = lambda t: [e for e in zde if e['typ'] == t]
    if by_t('luzko'):
        obs.append(metaball('Luzko' + pripona, by_t('luzko'), M['luzko'], rozliseni))
    if by_t('omacka'):
        obs.append(metaball('Omacka' + pripona, by_t('omacka'), M['omacka'], rozliseni))
    nudle = by_t('nudle') + [s for s in st if s['typ'] == 'nudlicka']
    if nudle:
        obs.append(krivka_nudli('Nudle' + pripona, nudle, M['nudle']))

    if by_t('maso'):
        bm = bmesh.new()
        for e in by_t('maso'):
            d = e['dim']
            bm_ikosfera(bm, (e['p'].x, e['p'].y, e['z']), (d[0] / 2, d[1] / 2, d[2] / 2), e['rot'], 0.5, e['sem'], 3)
        obs.append(mesh_z_bm('Maso' + pripona, bm, M['maso']))

    hrasky = by_t('hrasek') + [dict(p=s['p'], z=PODLAHA + 0.0038, r=0.0038) for s in st if s['typ'] == 'hrasek']
    if hrasky:
        bm = bmesh.new()
        for e in hrasky:
            bm_ikosfera(bm, (e['p'].x, e['p'].y, e['z']), (e['r'], e['r'], e['r'] * 0.92), 0.0, 0.05, e['p'].x * 300)
        obs.append(mesh_z_bm('Hrasek' + pripona, bm, M['hrasek']))

    mrkve = by_t('mrkev') + [dict(p=s['p'], z=PODLAHA + 0.0036, a=0.0072, rot=s['p'].y * 200, nak=(0, 0)) for s in st if s['typ'] == 'mrkev']
    if mrkve:
        bm = bmesh.new()
        postav_kostky(bm, mrkve)
        obs.append(mesh_z_bm('Mrkev' + pripona, bm, M['mrkev']))

    if by_t('fazolka'):
        bm = bmesh.new()
        postav_fazolky(bm, by_t('fazolka'))
        obs.append(mesh_z_bm('Fazolka' + pripona, bm, M['fazolka']))

    for nazev, druh in (('ZrnkaSpecle', 'luzko'), ('ZrnkaMaso', 'maso')):
        zrnka = [s for s in st if s['typ'] == 'zrnko' and s['barva'] == druh]
        if not zrnka:
            continue
        bm = bmesh.new()
        for s in zrnka:
            bm_ikosfera(bm, (s['p'].x, s['p'].y, PODLAHA + s['r'] * 0.5), (s['r'], s['r'] * 0.8, s['r'] * 0.6), s['p'].x * 99, 0.2, s['p'].y * 50, 1)
        obs.append(mesh_z_bm(nazev + pripona, bm, M['nudle'] if druh == 'luzko' else M['zrnko_maso']))

    for s in [s for s in st if s['typ'] == 'smouha']:
        i = stopy_index(s)
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0)
        me = bpy.data.meshes.new('Smouha%s_%d' % (pripona, i))
        bm.to_mesh(me); bm.free()
        me.materials.append(M['smouha'])
        ob = link(bpy.data.objects.new('Smouha%s_%d' % (pripona, i), me))
        ob.location = (s['p'].x, s['p'].y, PODLAHA + 0.00025 + i * 0.00002)
        ob.rotation_euler = (0, 0, s['rot'])
        ob.scale = (s['sx'], s['sy'], 1)
        obs.append(ob)
    return obs


_POCITADLO_SMOUH = itertools.count()


def stopy_index(s):
    """Stálé pořadí šmouhy (kvůli výšce nad talířem, ať se šmouhy nepřekrývají v jedné rovině)."""
    if '_i' not in s:
        s['_i'] = next(_POCITADLO_SMOUH)
    return s['_i']


def postav_jidlo(prvky, stopy, M, snimek, rozliseni):
    smaz_jidlo()
    zde = [e for e in prvky if e['kus'] == 0 or e['kus'] > snimek]
    st = [s for s in stopy if s['kus'] <= snimek]
    JIDLO_OBJ.extend(postav_cast(zde, st, M, rozliseni))


def do_kolekce(obs, nazev):
    kol = bpy.data.collections.get(nazev) or bpy.data.collections.new(nazev)
    if nazev not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(kol)
    for ob in obs:
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        kol.objects.link(ob)
    return kol


def klic_viditelnost(ob, snimek, objevi_se):
    """Na snímku `snimek` se objekt objeví (objevi_se=True) nebo zmizí; o snímek dřív je opačně."""
    for vlastnost in ('hide_render', 'hide_viewport'):
        setattr(ob, vlastnost, objevi_se)
        ob.keyframe_insert(vlastnost, frame=snimek - 1)
        setattr(ob, vlastnost, not objevi_se)
        ob.keyframe_insert(vlastnost, frame=snimek)
    ob.hide_render = ob.hide_viewport = objevi_se   # stav na snímku 0


def scena_r1(polovina, vzorky, expozice):
    vycisti()
    W = 600 if polovina else 1200
    sc = nastav_render(W, W, vzorky, expozice)
    svet('#fbf8f1', 0.45)
    talir = postav_talir()
    lapac = lapac_stinu(0.0)
    svetlo = svetlo_plocha('Svetlo', (-0.33, 0.30, 0.90), 2.2, (0, 0, 0), 3.2, 190)
    cam = bpy.data.cameras.new('Kamera')
    cam.type = 'ORTHO'
    cam.ortho_scale = 2 * R_TALIR * 1.2      # talíř ~1000 px z 1200
    cam.clip_start, cam.clip_end = 0.01, 5
    co = link(bpy.data.objects.new('Kamera', cam))
    co.location = (0, 0, 1.0)
    co.rotation_euler = (0, 0, 0)
    sc.camera = co
    return sc, talir, [lapac, svetlo, co]


def export_r1(cesta):
    """Talíř s jídlem jako .blend: každé sousto ve vlastní kolekci, viditelnost zaklíčovaná po snímcích 0–11
    (snímek N na časové ose = render s06-talir-NN), drobky a šmouhy po soustu N se objeví na snímku N."""
    sc, talir, scena = scena_r1(False, 128, -0.3)
    prvky, stopy, podil, sirka = pripravit_jidlo()
    M = materialy_jidla()
    sc.frame_start, sc.frame_end = 0, POCET_SOUST
    do_kolekce([talir], 'Talir FNUSA')
    do_kolekce(scena, 'Scena (kamera, svetlo, stin)')
    for k in range(POCET_SOUST + 1):
        obs = postav_cast([e for e in prvky if e['kus'] == k], [], M, 0.0014, '' if k == 0 else '.s%02d' % k)
        do_kolekce(obs, 'Zbyde tretina' if k == 0 else 'Sousto %02d' % k)
        if k:
            for ob in obs:
                klic_viditelnost(ob, k, objevi_se=False)
    for k in range(1, POCET_SOUST + 1):
        obs = postav_cast([], [s for s in stopy if s['kus'] == k], M, 0.0014, '.d%02d' % k)
        do_kolekce(obs, 'Drobky po soustu %02d' % k)
        for ob in obs:
            klic_viditelnost(ob, k, objevi_se=True)
    sc.frame_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=cesta, compress=True)
    print('Uloženo:', cesta, 'výseč %.1f°, zbyde %.4f' % (sirka, podil))


def render_r1(ven_cesty, snimky, polovina, vzorky, expozice):
    sc, _, _ = scena_r1(polovina, vzorky, expozice)
    prvky, stopy, podil, sirka = pripravit_jidlo()
    M = materialy_jidla()
    teply_talir()
    rozl = 0.0014 if not polovina else 0.0018
    for n in snimky:
        postav_jidlo(prvky, stopy, M, n, rozl)
        sc.render.filepath = ven_cesty(n)
        bpy.ops.render.render(write_still=True)
        print('Hotovo:', sc.render.filepath)
    return podil, sirka


# ======================================================================= R6 servírování (přechod slajd 5 → 6)
def stavy_servirovani(prvky):
    """Snímky 00–06 servírování jako podmnožiny prvků plné porce (07 = plná porce = kopie s06-talir-00):
    00 prázdný talíř, 01–02 hromádka špeclí roste (vyšší, ke kraji nižší), 03 špecle dosednou (jako plná porce),
    04 omáčka se rozlije od středu frikasé, 05 celá omáčka + maso a fazolky, 06 + většina mrkve a hrášku."""
    def tezist(typ):
        es = [e for e in prvky if e['typ'] == typ]
        w = sum(e['m'] for e in es)
        return sum((e['p'] * e['m'] for e in es), Vector((0, 0))) / w

    cs, co = tezist('luzko'), tezist('omacka')
    specle = [e for e in prvky if e['typ'] in ('luzko', 'nudle')]
    omacka = [e for e in prvky if e['typ'] == 'omacka']
    maso = [e for e in prvky if e['typ'] in ('maso', 'fazolka')]
    rnd = random.Random(5)
    # bez kousků zapadlých na kraji špeclí (ty mají hmotu přesně 1e-7), ty přibudou až v plné porci
    zelenina_06 = [e for e in prvky if e['typ'] in ('mrkev', 'hrasek') and e['m'] != 1e-7 and rnd.random() < 0.6]

    def hromadka(podil, vyska):
        serazene = sorted(specle, key=lambda e: (e['p'] - cs).length)
        cil, s, vyber = podil * sum(e['m'] for e in specle), 0.0, []
        for e in serazene:
            if s >= cil:
                break
            vyber.append(e)
            s += e['m']
        R = max((e['p'] - cs).length for e in vyber) + 1e-6

        def g(x, y):
            d = (Vector((x, y)) - cs).length / R
            return vyska * max(0.35, 1 - 0.55 * d * d)

        out = []
        for e in vyber:
            k = dict(e)
            if e['typ'] == 'luzko':
                f = g(e['p'].x, e['p'].y)
                k['z'] = PODLAHA + (e['z'] - PODLAHA) * f
                k['sz'] = e['sz'] * f
            else:
                k['body'] = [(x, y, PODLAHA + (z - PODLAHA) * g(x, y)) for x, y, z in e['body']]
            out.append(k)
        return out

    def rozliti(podil):
        serazene = sorted(omacka, key=lambda e: (e['p'] - co).length)
        return serazene[:int(round(podil * len(serazene)))]

    return [[], hromadka(0.35, 1.3), hromadka(0.72, 1.12), specle, specle + rozliti(0.55),
            specle + omacka + maso, specle + omacka + maso + zelenina_06]


def render_r6(ven, vzorky, expozice, snimky=None):
    import shutil
    sc, _, _ = scena_r1(False, vzorky, expozice)
    prvky, _, _, _ = pripravit_jidlo()
    M = materialy_jidla()
    teply_talir()
    for n, zde in enumerate(stavy_servirovani(prvky)):
        if snimky is not None and n not in snimky:
            continue
        smaz_jidlo()
        JIDLO_OBJ.extend(postav_cast(zde, [], M, 0.0014))
        sc.render.filepath = os.path.join(ven, 's06-servirovani-%02d.png' % n)
        bpy.ops.render.render(write_still=True)
        print('Hotovo:', sc.render.filepath)
    # 07 = plná porce, bajtově stejná jako první snímek dojídání (navazuje bez skoku)
    shutil.copyfile(os.path.join(ven, 's06-talir-00.png'), os.path.join(ven, 's06-servirovani-07.png'))
    print('Hotovo: s06-servirovani-07.png = kopie s06-talir-00.png')


# ======================================================================= R4 prázdný talíř (slajd 5)
R4_SMER_SVETLA = (-0.03, 0.025, 1.0)  # skoro svisle (talíř se v prezentaci otáčí, stín má být soustředný), náznak zleva shora
R4_KONEC_STINU = 575                  # px od středu: stín dožije, 25 px před hranou obrázku


def geometrie_talire(sc, talir, cam):
    """Střed, vnější poloměr okraje a poloměr hrany dna v px obrázku, z vyhodnocené sítě (i se subsurf) a projekce kamery."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = talir.evaluated_get(dg)
    me = ev.to_mesh()
    mw = talir.matrix_world
    body = [(mw @ v.co, (mw.to_3x3() @ v.normal).normalized()) for v in me.vertices]
    ev.to_mesh_clear()
    W, H = sc.render.resolution_x, sc.render.resolution_y

    def px(p):
        u = world_to_camera_view(sc, cam, p)
        return Vector((u.x * W, (1 - u.y) * H))

    stred = px(Vector((0, 0, PODLAHA)))
    r_okraj = max((px(p) - stred).length for p, _ in body)
    # hrana dna: na řezu horní plochou najdi poloměr, kde se dno zvedne o 0,5 mm (tam začíná okraj), lineárně mezi vrcholy
    rez = sorted((p.x, p.z) for p, n in body if abs(p.y) < 1e-7 and p.x > 0.05 and n.z > 0.2)
    prah = PODLAHA + 0.0005
    r_dno_m = None
    for (r0, z0), (r1, z1) in zip(rez, rez[1:]):
        if z0 <= prah < z1:
            r_dno_m = r0 + (r1 - r0) * (prah - z0) / (z1 - z0)
            break
    r_dno = (px(Vector((r_dno_m, 0, PODLAHA))) - stred).length
    return stred, r_okraj, r_dno, r_dno_m


def dozni_stin(cesta, stred, r_talir, r_konec):
    """Vypíše radiální profil alfy mimo talíř a stín měkce dožije do r_konec (jen mimo talíř), ať končí před hranou."""
    import numpy as np
    img = bpy.data.images.load(cesta)
    img.colorspace_settings.name = 'Non-Color'
    W, H = img.size
    a = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(H, W, 4)
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.hypot(xx + 0.5 - stred.x, (H - 1 - yy) + 0.5 - stred.y)
    for r in range(int(r_talir) + 10, 600, 10):
        m = (d >= r) & (d < r + 10)
        print('  alfa stínu r %d–%d px: max %.3f prům %.4f' % (r, r + 10, a[..., 3][m].max(), a[..., 3][m].mean()))
    t = np.clip((r_konec - d) / 40.0, 0.0, 1.0)
    t = t * t * (3 - 2 * t)
    venku = d > r_talir + 3
    a[..., 3] = np.where(venku, a[..., 3] * t, a[..., 3])
    okraj = np.zeros((H, W), bool)
    okraj[:20, :] = okraj[-20:, :] = okraj[:, :20] = okraj[:, -20:] = True
    print('  po dožití: max alfa v pásu 20 px u hrany %.4f' % a[..., 3][okraj].max())
    img.pixels.foreach_set(a.ravel())
    img.filepath_raw = cesta
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def render_r4(cesta_png, cesta_json, vzorky, expozice):
    sc, talir, (lapac, svetlo, cam) = scena_r1(False, vzorky, expozice)
    smer = Vector(R4_SMER_SVETLA).normalized()
    svetlo.location = smer * 2.2
    svetlo.rotation_euler = (-smer).to_track_quat('-Z', 'Y').to_euler()
    svetlo.data.size = 2.0
    # stejná osvětlenost dna jako na s06-talir (tam dopad cos 0,896), ať porcelán sedí se slajdem 6
    svetlo.data.energy = 190 * 0.896 / smer.z
    sc.render.filepath = cesta_png
    bpy.ops.render.render(write_still=True)
    stred, r_okraj, r_dno, r_dno_m = geometrie_talire(sc, talir, cam)
    dozni_stin(cesta_png, stred, r_okraj, R4_KONEC_STINU)
    data = {'stred': [round(stred.x, 1), round(stred.y, 1)], 'r_okraj': round(r_okraj, 1), 'r_dno': round(r_dno, 1)}
    with open(cesta_json, 'w', encoding='utf-8') as f:
        json.dump(data, f)
    print('Hotovo:', cesta_png, data, '(hrana dna %.4f m)' % r_dno_m)
    return data


# ======================================================================= R2 váha
D_TELO, W_TELO = 0.200, 0.232


def postav_vahu():
    nerez = material('Nerez', '#cfcfcb', drsnost=0.3, kov=1.0, aniso=0.35)
    # jemné kartáčování a škrábance jako na fotkách, jen náznakem
    nt = nerez.node_tree
    b = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = 140.0
    tex.inputs['Detail'].default_value = 3.0
    mp = nt.nodes.new('ShaderNodeMapRange')
    mp.inputs['To Min'].default_value = 0.24
    mp.inputs['To Max'].default_value = 0.36
    nt.links.new(tex.outputs['Fac'], mp.inputs['Value'])
    nt.links.new(mp.outputs['Result'], b.inputs['Roughness'])

    panel_m = material('Panel', '#0f1011', drsnost=0.3, spek=0.5)
    ram_m = material('RamDispleje', '#2a2e32', drsnost=0.4)
    lcd_m = material('Displej', LCD_HEX, drsnost=0.12, spek=0.5)
    tlac_m = material('Tlacitko', '#dcdcd8', drsnost=0.45)
    tlac_on = material('TlacitkoOn', '#ede3ad', drsnost=0.45)
    guma = material('Guma', '#2a2a2a', drsnost=0.7)

    for sx in (-1, 1):
        for sy in (-1, 1):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.011, radius2=0.012, depth=0.008)
            bmesh.ops.translate(bm, vec=(sx * 0.085, sy * 0.072, 0.004), verts=bm.verts)
            mesh_z_bm('Nozicka', bm, guma)

    zaobleny_kvadr('Telo', W_TELO, D_TELO, 0.074, 0.02, 0.005, (0, 0, 0.008 + 0.037), nerez)
    zaobleny_kvadr('Spara', W_TELO - 0.02, D_TELO - 0.02, 0.006, 0.015, 0.0, (0, 0, 0.0845), guma)
    zaobleny_kvadr('Plosina', 0.250, 0.214, 0.012, 0.018, 0.0035, (0, 0.002, 0.0935), nerez)

    yf = -D_TELO / 2
    zaobleny_kvadr('Panel', 0.212, 0.006, 0.054, 0.008, 0.0015, (0, yf + 0.0015, 0.045), panel_m, 6)
    # displej vlevo od středu (jako ESW na fotkách)
    lcd_x, lcd_z, lcd_w, lcd_h = -0.027, 0.047, 0.100, 0.031
    zaobleny_kvadr('RamDispleje', lcd_w + 0.008, 0.002, lcd_h + 0.008, 0.003, 0.0, (lcd_x, yf - 0.0022, lcd_z), ram_m, 4)
    lcd = zaobleny_kvadr('Displej', lcd_w, 0.002, lcd_h, 0.0015, 0.0, (lcd_x, yf - 0.0030, lcd_z), lcd_m, 4)
    # tlačítka bez popisků: horní řada 3, dolní 2, vpravo libela
    for (x, z, on) in ((0.044, 0.053, False), (0.060, 0.053, False), (0.076, 0.053, True),
                       (0.044, 0.038, False), (0.076, 0.038, False)):
        zaobleny_kvadr('Tlacitko', 0.0125, 0.003, 0.0105, 0.0022, 0.0008, (x, yf - 0.0022, z), tlac_on if on else tlac_m, 4)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.0062, radius2=0.0062, depth=0.002)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, vec=(0.094, yf - 0.0012, 0.046), verts=bm.verts)
    mesh_z_bm('Libela', bm, ram_m)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.0013)
    bmesh.ops.translate(bm, vec=(-0.094, yf - 0.0005, 0.041), verts=bm.verts)
    mesh_z_bm('Kontrolka', bm, ram_m)
    return lcd, (lcd_x, yf - 0.0040, lcd_z, lcd_w, lcd_h)


KBELIK_PROFIL = [  # (r, z): plastový kbelík, zúžený ke dnu, zesílený horní okraj a jedno žebro
    (0.0, 0.004), (0.074, 0.004), (0.0765, 0.007), (0.0905, 0.125), (0.0915, 0.131), (0.0945, 0.1335),
    (0.0985, 0.1325), (0.1000, 0.129), (0.0998, 0.123), (0.0970, 0.1205), (0.0954, 0.119),
    (0.0948, 0.109), (0.0960, 0.1065), (0.0962, 0.103), (0.0942, 0.1005), (0.0800, 0.006),
    (0.0785, 0.0012), (0.0760, 0.0), (0.0, 0.0)]


def postav_kbelik(z0):
    seda = material('Kbelik', '#8c908f', drsnost=0.5, spek=0.4)
    k = rotacni('Kbelik', KBELIK_PROFIL, 128, seda)
    s = k.modifiers.new('hladce', 'SUBSURF')
    s.levels, s.render_levels = 0, 1
    k.location = (0, 0.004, z0)
    # ucha a drátěné ucho sklopené dozadu
    drat = material('Ucho', '#8e9190', drsnost=0.4)
    for sx in (-1, 1):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(0.006, 0.016, 0.02), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(sx * 0.0965, 0.004, z0 + 0.114), verts=bm.verts)
        o = mesh_z_bm('UchoKbeliku', bm, seda)
        mod = o.modifiers.new('b', 'BEVEL'); mod.width = 0.002; mod.segments = 2
    cu = bpy.data.curves.new('Drat', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 0.0024
    cu.bevel_resolution = 3
    sp = cu.splines.new('POLY')
    n = 32
    sp.points.add(n)
    sklon = math.radians(62)
    for i in range(n + 1):
        a = math.pi * i / n
        x = -math.cos(a) * 0.0995
        h = math.sin(a) * 0.1
        sp.points[i].co = (x, 0.004 + h * math.sin(sklon), z0 + 0.114 + h * math.cos(sklon), 1)
    sp.use_smooth = True
    cu.materials.append(drat)
    link(bpy.data.objects.new('Drat', cu))


def scena_r2(polovina, vzorky, expozice):
    vycisti()
    W, H = (700, 525) if polovina else (1400, 1050)
    sc = nastav_render(W, H, vzorky, expozice)
    svet('#fbf8f1', 0.38, gradient=True)
    pred = set(bpy.data.objects)
    lcd, (lx, ly, lz, lw, lh) = postav_vahu()
    vaha = [o for o in bpy.data.objects if o not in pred]
    pred = set(bpy.data.objects)
    postav_kbelik(0.0995)
    kbelik = [o for o in bpy.data.objects if o not in pred]
    pred = set(bpy.data.objects)
    lapac_stinu(0.0)
    cil = Vector((0, 0, 0.13))
    svetlo_plocha('Svetlo', (-0.6, -0.7, 1.0), 2.0, cil, 2.4, 120)
    svetlo_plocha('Odlesk', (0.5, 0.9, 0.9), 2.0, cil, 2.0, 45)
    svetlo_plocha('Vyplne', (0.9, -0.6, 0.35), 2.0, cil, 2.0, 18)

    cam = bpy.data.cameras.new('Kamera')
    cam.lens = 85
    cam.sensor_fit = 'HORIZONTAL'
    co = link(bpy.data.objects.new('Kamera', cam))
    sc.camera = co
    el = math.radians(20)
    smer = Vector((0, -math.cos(el), math.sin(el)))
    objekty = [o for o in sc.objects if o.type in ('MESH', 'CURVE') and o.name != 'Lapac']
    d = 1.3
    for _ in range(8):
        co.location = cil + smer * d
        co.rotation_euler = (-smer).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.view_layer.update()
        us, vs = [], []
        for o in objekty:
            for c in o.bound_box:
                p = world_to_camera_view(sc, co, o.matrix_world @ Vector(c))
                us.append(p.x); vs.append(p.y)
        su, sv = max(us) - min(us), max(vs) - min(vs)
        k = max(su / 0.72, sv / 0.80)
        d *= k
        uc, vc = (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2
        cam.shift_x += (uc - 0.5) * k
        cam.shift_y += (vc - 0.5) * (H / W) * k
    bpy.context.view_layer.update()

    rohy = [Vector((lx + sx * lw / 2, ly, lz + sz * lh / 2)) for sx in (-1, 1) for sz in (-1, 1)]
    px = [world_to_camera_view(sc, co, r) for r in rohy]
    xs = [p.x * W for p in px]
    ys = [(1 - p.y) * H for p in px]
    rect = dict(x=int(round(min(xs))) + 1, y=int(round(min(ys))) + 1,
                w=int(round(max(xs) - min(xs))) - 2, h=int(round(max(ys) - min(ys))) - 2)
    print('Displej (px):', rect, 'rohy x', [round(x, 1) for x in xs], 'y', [round(y, 1) for y in ys])
    scena = [o for o in bpy.data.objects if o not in pred]
    return sc, rect, vaha, kbelik, scena


def export_r2(cesta):
    """Váha ESW a kbelík jako .blend, každé ve vlastní kolekci (kamera a světla zvlášť)."""
    sc, rect, vaha, kbelik, scena = scena_r2(False, 128, -0.3)
    do_kolekce(vaha, 'Vaha ESW')
    do_kolekce(kbelik, 'Kbelik na zbytky')
    do_kolekce(scena, 'Scena (kamera, svetla, stin)')
    bpy.ops.wm.save_as_mainfile(filepath=cesta, compress=True)
    print('Uloženo:', cesta)


def render_r2(cesta_png, cesta_json, polovina, vzorky, expozice):
    sc, rect, _, _, _ = scena_r2(polovina, vzorky, expozice)
    sc.render.filepath = cesta_png
    bpy.ops.render.render(write_still=True)
    vypln_displej(cesta_png, rect)
    with open(cesta_json, 'w', encoding='utf-8') as f:
        json.dump(rect, f)
    print('Hotovo:', cesta_png, cesta_json)
    return rect


def vypln_displej(cesta, rect):
    """Displej vyplní přesně barvou #1f2b31, ať na něj HTML položí čísla bez švu."""
    import numpy as np
    img = bpy.data.images.load(cesta)
    img.colorspace_settings.name = 'Non-Color'
    W, H = img.size
    a = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(H, W, 4)
    c = [int(LCD_HEX[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    y0, y1 = H - (rect['y'] + rect['h']), H - rect['y']
    a[y0:y1, rect['x']:rect['x'] + rect['w'], 0:3] = c
    a[y0:y1, rect['x']:rect['x'] + rect['w'], 3] = 1.0
    img.pixels.foreach_set(a.ravel())
    img.filepath_raw = cesta
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


# ======================================================================= hlavní
def main():
    bpy.context.preferences.view.show_splash = False
    ven = A.ven or None
    vz = A.vzorky
    if A.uloha == 'blend':
        ven = ven or os.path.join(TADY, 'svet')
        os.makedirs(ven, exist_ok=True)
        export_r1(os.path.join(ven, 'talir-frikase-specle.blend'))
        export_r2(os.path.join(ven, 'vaha-esw-kbelik.blend'))
        return
    if A.uloha == 'nahled':
        ven = ven or TADY
        podil, sirka = render_r1(lambda n: os.path.join(ven, 'nahled-r1-%02d.png' % n), [0, 11], True,
                                 vz or 64, A.expozice if A.expozice is not None else -0.3)
        rect = render_r2(os.path.join(ven, 'nahled-r2-vaha.png'), os.path.join(ven, 'nahled-r2-displej.json'),
                         True, vz or 64, A.expozice if A.expozice is not None else -0.3)
        print('SOUHRN: výseč %.1f°, zbyde %.4f; displej %s' % (sirka, podil, rect))
        return
    ven = ven or MEDIA
    if A.uloha == 'r6':
        render_r6(ven, vz or 128, A.expozice if A.expozice is not None else -0.3,
                  None if A.snimky == 'vse' else [int(x) for x in A.snimky.split(',')])
        return
    if A.uloha == 'r4':
        render_r4(os.path.join(ven, 's05-talir-prazdny.png'), os.path.join(ven, 's05-talir-prazdny.json'),
                  vz or 128, A.expozice if A.expozice is not None else -0.3)
        return
    if A.uloha in ('r1', 'vse'):
        sn = list(range(12)) if A.snimky == 'vse' else [int(x) for x in A.snimky.split(',')]
        render_r1(lambda n: os.path.join(ven, 's06-talir-%02d.png' % n), sn, A.polovina, vz or 128,
                  A.expozice if A.expozice is not None else -0.3)
    if A.uloha in ('r2', 'vse'):
        render_r2(os.path.join(ven, 's07-vaha.png'), os.path.join(ven, 's07-vaha-displej.json'),
                  A.polovina, vz or 128, A.expozice if A.expozice is not None else -0.3)


main()
