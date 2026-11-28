"""TestovacÃ­ snÃ­mky teplÃ©ho vzhledu (kolo 6) pro scÃ©ny z Ondrova svÄ›ta a DanovÃ½ch klipÅ¯:

  T1  test-1-jip-podnos.jpg       pokoj JIP, obÄ›d (peÄenÄ›, brambory, kapusta, polÃ©vka) na stolku u lÅ¯Å¾ka, pohled pacienta
  T2  test-2-jidelna-stanice.jpg  jÃ­delna se stanicÃ­ jako zaÄÃ¡tek Danova klipu 4, bez figurÃ­ny

  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\teply_testy.py -- --test 1
ScÃ©ny se stavÃ­ z kÃ³du (svet.py a pribeh_*.py se jen importujÃ­), vzhled dÄ›lÃ¡ teply_vzhled.py.
T3â€“T5 renderujÃ­ hero_podnos.py a klip_kuchyne.py s volbou --vzhled teply.
"""
import bpy, sys, os, math, argparse, tempfile, shutil, subprocess
from types import SimpleNamespace
from mathutils import Vector

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))
for p in (TADY, os.path.join(TADY, 'svet'), os.path.join(TADY, 'pribeh')):
    sys.path.insert(0, p)
import teply_vzhled as TV  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--test', required=True, choices=['1', '1a', '1p', '2', '2b', '1-kolo6'])
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--vzorky', type=int, default=256)
ap.add_argument('--expozice', type=float, default=None)
ap.add_argument('--vystup', default=os.path.join(TADY, 'teply'))
ap.add_argument('--paprsky', action='store_true', help='ladÄ›nÃ­: co stojÃ­ mezi body scÃ©ny a sluncem, bez renderu')
ap.add_argument('--slunce', type=float, default=None, help='sÃ­la slunce (pÅ™ebije vÃ½chozÃ­)')
ap.add_argument('--jen-slunce', action='store_true', help='ladÄ›nÃ­: vypne oblohu a ostatnÃ­ svÄ›tla')
ap.add_argument('--engine', default='CYCLES', choices=['CYCLES', 'EEVEE'])
A = ap.parse_args(argv)


def paprsky(body):
    bpy.context.view_layer.update()
    sun = bpy.data.objects['Slunce_teple']
    print('[teply] paprsek: slunce rot', tuple(round(math.degrees(x), 1) for x in sun.rotation_euler),
          'kolekce', [c.name for c in sun.users_collection])
    smer = -(sun.matrix_world.to_3x3() @ Vector((0, 0, -1)))
    print('[teply] paprsek: smÄ›r ke slunci', tuple(round(x, 3) for x in smer))
    dg = bpy.context.evaluated_depsgraph_get()
    for nm, p in body:
        hit, loc, nor, idx, ob, mx = bpy.context.scene.ray_cast(dg, Vector(p) + smer * 0.01, smer)
        print('[teply] paprsek z', nm, tuple(round(x, 2) for x in p), '->', ob.name if hit else 'volno', tuple(round(x, 2) for x in loc) if hit else '')


def uloz_jpg(png, jpg, limit_kb=450):
    ff = shutil.which('ffmpeg')
    for q in (2, 3, 4, 5, 6, 8):
        subprocess.run([ff, '-y', '-loglevel', 'error', '-i', png, '-q:v', str(q), jpg], check=True)
        if os.path.getsize(jpg) <= limit_kb * 1000:
            break
    print('[teply] %s  %d kB (q %d)' % (jpg, os.path.getsize(jpg) // 1000, q))


def render(nazev):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    s = sc.render.image_settings
    s.file_format, s.color_mode, s.color_depth = 'PNG', 'RGB', '8'
    png = os.path.join(tempfile.gettempdir(), 'teply-' + nazev + '.png')
    sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    os.makedirs(A.vystup, exist_ok=True)
    uloz_jpg(png, os.path.join(A.vystup, nazev + '.jpg'))


def t1():
    """Pokoj JIP: obÄ›d na stolku u lÅ¯Å¾ka, pohled pacienta z lÅ¯Å¾ka k oknÅ¯m, slunce oknem na podnos."""
    import pribeh_spolecne as ps
    import svet
    d = ps.postav_jip_pribeh()
    ps.obed(d['kol'], None, d['M'], stav='plny', loc=(0.82, -0.45, 0.98), rotz=-90.0, seed=1, nazev='obed_t1')
    TV.rostlina(d['kol'], Vector((1.98, 2.62, 0.0)), vyska=0.62)
    z = svet.ZABERY['jip-z-luzka']
    cam = svet.kamera_obj()
    cam.data.lens, cam.data.sensor_width = z['lens'], 36
    cam.data.dof.use_dof = True
    cam.data.dof.aperture_fstop = 4.0
    cam.data.dof.focus_distance = (Vector(z['loc']) - Vector((0.82, -0.45, 1.0))).length
    svet.umisti_kameru(cam, z['loc'], z['cil'])
    # okna jsou v zadnÃ­ stÄ›nÄ› (y = 3, hornÃ­ hrana 2,6 m), podnos 3,45 m od nÃ­ ve vÃ½Å¡ce 0,98 m: slunce vÃ½Å¡ neÅ¾ ~20Â°
    # by na nÄ›j pÅ™es rÃ¡m a liÅ¡tu Å¾aluziÃ­ nedopadlo, proto nÃ­zkÃ© odpolednÃ­ slunce a Å¾aluzie vytaÅ¾enÃ© do pÅ¯lky
    bpy.context.view_layer.update()
    TV.zaluzie_vytahnout(1.95)
    # pÅ™i vÃ½Å¡ce 20Â° dopadÃ¡ na vodorovnou desku jen sin 20Â° â‰ˆ 0,34 sÃ­ly slunce, proto silnÄ›jÅ¡Ã­ slunce
    TV.aplikuj('jip', slunce=(8.0, 20.0), sila=A.slunce or 18.0, uhel=2.5, obloha=0.5, okna=0.06, ostatni=0.04,
               steny='salvej', podlaha='linoleum', zaluzie=0.65, engine=A.engine, vzorky=A.vzorky,
               expozice=A.expozice if A.expozice is not None else 0.25, procenta=A.procenta)
    if A.jen_slunce:
        for ob in bpy.data.objects:
            if ob.type == 'LIGHT' and ob.data.type != 'SUN':
                ob.data.energy = 0
        bpy.context.scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0
        for n in bpy.context.scene.world.node_tree.nodes:
            if n.type == 'BACKGROUND':
                n.inputs['Strength'].default_value = 0.0
    if A.paprsky:
        paprsky([('nad jÃ­dlem', (0.82, -0.45, 1.12)), ('okraj podnosu', (0.70, -0.25, 1.0)), ('okraj podnosu 2', (0.95, -0.62, 1.0)),
                 ('stolek', (1.15, -0.30, 0.99)), ('podlaha vlevo', (-1.2, 0.2, 0.01))])
        return
    render('test-1-jip-podnos')


def deka(kol, M=None):
    """ModrÃ¡ deka pÅ™es nohy pacienta a okraj lÅ¯Å¾ka (bez figurÃ­ny): lÃ¡tka pÅ™es matraci se dvÄ›ma hÅ™bety nohou."""
    import bmesh
    from mathutils import noise
    bm = bmesh.new()
    nx, ny = 40, 46
    x0, x1, y0, y1 = 0.0, 1.10, -0.95, 0.56            # lÅ¯Å¾ko x 0,05â€¦1,05, nohy u y 0,51
    rady = []
    for j in range(ny + 1):
        y = y0 + (y1 - y0) * j / ny
        rada = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx
            z = 0.80
            for xn in (0.42, 0.68):                       # hÅ™bety nohou pod dekou, u chodidel trochu vÃ½Å¡
                vys = 0.05 + 0.02 * max(0.0, (y - 0.2) / 0.3)
                z += vys * math.exp(-((x - xn) / 0.11) ** 2) * min(1.0, (y - y0) / 0.25) * min(1.0, (y1 - y) / 0.08)
            if x < 0.06 or x > 1.04:                      # pÅ™evis pÅ™es okraj lÅ¯Å¾ka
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


CIL_KOTVA = Vector((-0.05, 2.0, 0.66))   # stejnÃ¡ poloha kamery jako zaÄÃ¡tek svet-uvod, pohled sklopenÃ½ na stolek


def jip_uvod(varianta):
    """KotevnÃ­ snÃ­mky AI Ãºvodu: kamera pÅ™esnÄ› jako zaÄÃ¡tek Ondrova svet-uvod (anim_uvod(0)), ostrÃ¡; dole deka pÅ™es
    nohy. varianta 'podnos' = celÃ½ obÄ›d na stolku, 'prazdny' = stolek prÃ¡zdnÃ½. Jinak naprosto stejnÃ©."""
    import pribeh_spolecne as ps
    import svet
    d = ps.postav_jip_pribeh()
    if varianta in ('podnos', 'presne'):
        ps.obed(d['kol'], None, d['M'], stav='plny', loc=(0.82, -0.45, 0.98), rotz=-90.0, seed=1, nazev='obed_t1')
    deka(d['kol'])
    TV.rostlina(d['kol'], Vector((1.98, 2.62, 0.0)), vyska=0.62)
    st = svet.anim_uvod(0.0)
    cam = svet.kamera_obj()
    cam.data.lens, cam.data.sensor_width = st['lens'], 36
    cam.data.dof.use_dof = True
    cam.data.dof.aperture_fstop = 5.6
    cam.data.dof.focus_distance = 1.6
    # PÅ™esnÃ¡ kamera zaÄÃ¡tku svet-uvod mÃ­Å™Ã­ na okna a stolek s podnosem je pod spodnÃ­m okrajem zÃ¡bÄ›ru.
    # KotevnÃ­ dvojice proto drÅ¾Ã­ stejnou polohu a objektiv, jen je sklopenÃ¡, aÅ¥ je vidÄ›t podnos a deka pÅ™es nohy.
    cil = st['cil'] if varianta == 'presne' else CIL_KOTVA
    svet.umisti_kameru(cam, st['loc'], cil)
    bpy.context.view_layer.update()
    TV.zaluzie_vytahnout(1.95)
    TV.aplikuj('jip', slunce=(8.0, 20.0), sila=A.slunce or 18.0, uhel=2.5, obloha=0.5, okna=0.06, ostatni=0.04,
               steny='salvej', podlaha='linoleum', zaluzie=0.65, engine=A.engine, vzorky=A.vzorky,
               expozice=A.expozice if A.expozice is not None else 0.25, procenta=A.procenta)
    render({'podnos': 'test-1-jip-podnos', 'prazdny': 'test-1a-jip-prazdny', 'presne': 'test-1-kamera-uvod-presne'}[varianta])


def t2(konec=False):
    """JÃ­delna se stanicÃ­ z Danova klipu 4, bez figurÃ­ny, vÅ¾dy kamerou ze snÃ­mku 1.
    konec=False: stav ze zaÄÃ¡tku klipu (snÃ­mek 1), konec=True: stav z konce (snÃ­mek 270: podnos pod 3D kamerou,
    zbytky v koÅ¡i na vÃ¡ze, displej 108)."""
    import pribeh_4_stanice as P4
    P4.postav_scenu(SimpleNamespace(final=False, vzorky=64, procenta=100))
    P4.S['detail'] = False
    f = P4.N_SNIMKU if konec else 1
    P4.zapec(1, f)
    bpy.context.scene.frame_set(f)
    cam = bpy.context.scene.camera
    cam.animation_data_clear()
    cam.data.animation_data_clear()
    P4.kamera_klic(0.0)                       # kamera ze zaÄÃ¡tku klipu, bez klÃ­ÄÅ¯
    bpy.context.view_layer.update()
    skryte = 0
    for ob in bpy.data.objects:
        if ob.name.upper().startswith('SESTRA') or ob.name.startswith('sestra'):
            ob.hide_render = True
            skryte += 1
    print('[teply] skrytÃ© objekty figurÃ­ny:', skryte)
    kol = bpy.data.collections.get('Jidelna_stanice') or bpy.context.scene.collection
    TV.rostlina(kol, Vector((-0.98, 2.74, 0.0)), vyska=0.7, sem=5)
    bpy.context.view_layer.update()
    TV.zaluzie_vytahnout(1.95)
    TV.aplikuj('jidelna', slunce=(-32.0, 30.0), sila=A.slunce or 14.0, uhel=2.5, obloha=0.5, okna=0.06, ostatni=0.06,
               steny='krem', podlaha='terrazzo', zaluzie=0.65, engine=A.engine, vzorky=A.vzorky,
               expozice=A.expozice if A.expozice is not None else 0.3, procenta=A.procenta)
    render('test-2b-stanice-konec' if konec else 'test-2-jidelna-stanice')


{'1-kolo6': t1, '1': lambda: jip_uvod('podnos'), '1a': lambda: jip_uvod('prazdny'), '1p': lambda: jip_uvod('presne'),
 '2': t2, '2b': lambda: t2(konec=True)}[A.test]()
