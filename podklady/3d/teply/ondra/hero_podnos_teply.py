"""Hero podnosu pro slajd 8 („Kamera, váha, paměť“) a ukázková fotka talíře pro aplikaci v Honzově vzhledu „Teplé odpoledne“.

Stejná kompozice jako dřívější bílý hero ze svet.py (podnos FNUSA přesně shora, průhledné pozadí, 2400 × 1600, talíř se středem
v 1436, 814 a poloměrem 476 px, takže kruhový výřez v css/s08-jak.css sedí dál). Vzhled a modely jsou Honzovy:
  - podnos, miska, příbor a lísteček ze svet.podnos (jako hero_podnos.py), talíř z svet/talir-frikase-specle.blend,
  - plátky pečeně a šťáva podle jidla.veprove, brambory jako v test-1 (svet.hromadka v teplém materiálu),
  - světlo, materiály a render z teply_vzhled.py se stejnými volbami jako vrstvy podnosů slajdu 6 (s06-podnos-*.png):
    slunce zleva zezadu 30° nad obzorem, stůl jen jako lapač stínů.
Zbytky podle textu slajdu: na talíři maso (⅔ zbytků) a brambory (⅓), prázdná miska od polévky, příbor, lísteček s čárovým kódem.

  blender -b --factory-startup -P podklady/3d/teply/ondra/hero_podnos_teply.py -- --uloha hero
  ... -- --uloha app                  # aplikace/ukazky/talir-3d.jpg (900 × 900, talíř uprostřed, r 392 px, bez lístečku)
  ... -- --uloha hero --procenta 40 --vzorky 48 --vystup /tmp/x     # náhled
Výstupy: prezentace/v3/media/hero-podnos.png + hero-podnos.json, aplikace/ukazky/talir-3d.jpg + talir-3d.json (oblasti v %).
Honzovy soubory (hero_podnos.py, jidla.py, teply_vzhled.py) ani svet.py se nemění, jen se importují.
"""
import bpy, bmesh, sys, os, math, json, random, time, shutil, subprocess, argparse, tempfile
from mathutils import Vector, Matrix, noise
from bpy_extras.object_utils import world_to_camera_view

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))
D3 = os.path.abspath(os.path.join(TADY, '..', '..'))
REPO = os.path.abspath(os.path.join(D3, '..', '..'))
MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')
APP = os.path.join(REPO, 'aplikace', 'ukazky')
BLEND_TALIR = os.path.join(D3, 'svet', 'talir-frikase-specle.blend')
for p in (D3, os.path.join(D3, 'svet')):
    sys.path.insert(0, p)
import svet as S  # noqa: E402
import jidla as J  # noqa: E402
import teply_vzhled as TV  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--uloha', default='hero', choices=['hero', 'app', 'oba'])
ap.add_argument('--vzorky', type=int, default=256)
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--vystup', default='', help='kam uložit (výchozí media/ a aplikace/ukazky/)')
ap.add_argument('--uhel', type=float, default=2.0, help='úhlová velikost slunce (Honza 2°)')
ap.add_argument('--expozice', type=float, default=0.0)
ap.add_argument('--jen-json', action='store_true', help='jen polohy (JSON), bez renderu')
A = ap.parse_args(argv)

R_OKRAJ, R_DNO = 0.1368, 0.1052               # Honzův talíř (hero_podnos.py)
TALIR_V_PODNOSU = Vector((0.065, -0.004, 0.0075))
HERO_W, HERO_H = 2400, 1600
HERO_STRED, HERO_R = (1436.36, 814.55), 476.36  # jako dřívější bílý hero (css/s08-jak.css: kruh z 1436, 814, r 476)
APP_W = 900
APP_STRED, APP_R = (449.5, 450.5), 392.0       # jako dosavadní talir-3d.jpg


# ---------------------------------------------------------------- z hero_podnos.py (nejde importovat, spouští se při importu)
def vycisti():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def potomci(ob):
    out = []
    for ch in ob.children:
        out.append(ch)
        out.extend(potomci(ch))
    return out


def materialy_hero():
    M = S.materialy()
    M['podnos'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.62
    M['porcelan'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.16
    M['laminat'] = S.material_skvrny('laminat', '#f3efe7', '#eee9e0', 180.0, 0.6, drsnost=0.62)
    return M


def nacti_talir_prazdny(kol):
    """Honzův talíř (kolekce Talir FNUSA z talir-frikase-specle.blend) jako sítě v kolekci kol, dno talíře v počátku."""
    with bpy.data.libraries.load(BLEND_TALIR, link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c == 'Talir FNUSA']
    tmp = bpy.data.collections.new('tmp_talir')
    bpy.context.scene.collection.children.link(tmp)
    for c in dst.collections:
        tmp.children.link(c)
        for ob in c.all_objects:
            ob.animation_data_clear()
            ob.hide_render = ob.hide_viewport = False
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    obs = []
    for c in dst.collections:
        for ob in c.all_objects:
            if ob.type not in ('MESH', 'CURVE', 'META', 'SURFACE'):
                continue
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
            if me is None or len(me.polygons) == 0:
                continue
            nob = bpy.data.objects.new(ob.name + '_hero', me)
            nob.matrix_world = ob.matrix_world.copy()
            kol.objects.link(nob)
            obs.append(nob)
    for c in dst.collections:
        for ob in list(c.all_objects):
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.collections.remove(c)
    bpy.data.collections.remove(tmp)
    for m in bpy.data.materials:
        if m.name.startswith('Porcelan') and m.node_tree:
            m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.16
    return obs


# ---------------------------------------------------------------- zbytky: maso (⅔) a brambory (⅓)
MASO_STRED = Vector((0.032, -0.0174))           # vůči středu talíře; jako maso v bílém heru (střed 1572, 884 px)


def pecene(C, kol, sem=3):
    """Dva plátky pečeně ve šťávě (model a materiál podle jidla.veprove: plátek s kůrkou, kaluž šťávy z metaballů)."""
    rnd = random.Random(sem)
    z0 = C.z + J.PODLAHA
    st = Vector((C.x, C.y)) + MASO_STRED
    stava = J.material('Stava', '#4a2310', 0.16, 0.6)
    R, sx, sy, faze = 0.057, 1.12, 0.9, 1.3
    prvky, krok = [], 0.003
    n = int(R * max(sx, sy) / krok) + 3
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            p = st + Vector((i * krok + rnd.uniform(-0.001, 0.001), j * krok + rnd.uniform(-0.001, 0.001)))
            d = p - st
            d = Vector((d.x / sx, d.y / sy))
            th = math.atan2(d.y, d.x)
            if d.length < R * (1 + 0.10 * math.sin(3 * th + faze) + 0.06 * math.sin(5 * th + 2 * faze)):
                prvky.append(dict(co=(p.x, p.y, z0 + 0.0007), r=0.0058, sz=0.34))
    obs = [J.metaball('Stava', prvky, stava, kol, 0.0011)]
    mp = J.material_platek()
    for i, (dx, dy, rz) in enumerate(((-0.017, 0.014, 0.62), (0.016, -0.012, 0.42))):
        ax, ay = 0.043 * (1 + 0.04 * i), 0.030 * (1 - 0.03 * i)
        obrys = []
        for k in range(80):
            a = 2 * math.pi * k / 80
            r = 1 + 0.045 * noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, sem + i * 3.7))) + 0.025 * math.sin(3 * a + i)
            obrys.append((ax * r * math.cos(a), ay * r * math.sin(a)))
        bm = bmesh.new()
        J.deska(bm, obrys, 0.0085, 0.0022)
        ob = J.obj('Platek_%d' % i, bm, mp, kol)
        ob.location = (st.x + dx, st.y + dy, z0 + 0.0006 + 0.0045 * i)
        ob.rotation_euler = (math.radians(-6 + 2 * i), math.radians(2), rz)
        obs.append(ob)
    return obs


def brambory(C, kol, M, sem=5):
    """Vařené brambory: dvě půlky a menší kousek ve zlatém teplém materiálu (jako test-1), petrželka, rozmačkaný zbytek.
    Polohy vůči středu talíře; kousky se nedotýkají plátků masa (ty míří špičkou doleva dolů)."""
    rnd = random.Random(sem)
    z0 = C.z + J.PODLAHA
    st = Vector((C.x, C.y))
    obs, petr = [], []
    kusy = ((-0.050, 0.036, 0.0250, 0.022, 1.28, 0.92, 0.35),
            (-0.058, -0.016, 0.0236, 0.020, 1.24, 0.95, 1.2),
            (-0.072, 0.008, 0.0140, 0.013, 1.15, 0.9, 0.4))
    for i, (dx, dy, r, h, sx, sy, rz) in enumerate(kusy):
        ob = S.hromadka('brambor_%d' % i, r, h, M['brambory'], kol, Vector((st.x + dx, st.y + dy, z0)), None,
                        sx=sx, sy=sy, seed=sem + 40 + i, hrb=0.10)
        ob.rotation_euler.z = rz
        obs.append(ob)
        for _ in range(6 if i < 2 else 3):            # petrželka na vršku
            a, d = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random()) * 0.55
            x, y = math.cos(a) * d * r * sx, math.sin(a) * d * r * sy
            c, s_ = math.cos(rz), math.sin(rz)
            z = z0 + h * math.sqrt(max(0.0, 1 - d * d)) * 0.93 + 0.0006
            petr.append((Vector((st.x + dx + x * c - y * s_, st.y + dy + x * s_ + y * c, z)), (0.0026, 0.0018, 0.0007),
                         rnd.uniform(0, 3), rnd.uniform(-0.3, 0.3)))
    obs.append(S.kousky('petrzel', petr, M['petrzel'], kol, None, deleni=1))
    # rozmačkaný zbytek mezi bramborami a masem a pár drobků
    obs.append(S.hromadka('brambory_smouha_0', 0.017, 0.0032, M['brambory_kase'], kol, Vector((st.x - 0.017, st.y + 0.030, z0)), None,
                          sx=1.35, sy=0.75, seed=sem + 60, hrb=0.4))
    dr = [(Vector((st.x + rnd.uniform(-0.075, -0.03), st.y + rnd.uniform(-0.04, 0.05), z0 + 0.0018)), (0.0026, 0.0021, 0.0017),
           rnd.uniform(0, 3), 0) for _ in range(7)]
    drobky = [S.kousky('brambory_drobky', dr, M['brambory'], kol, None, deleni=1)]
    # stopy po snědeném: tenké šmouhy šťávy a brambor tam, kde se jedlo (jidla.material_smouha), mimo obrysy zbytků
    ms = J.material_smouha('Stava_smouha', '#6b3416', 0.2, 0.75)
    mb = J.material_smouha('Brambory_smouha', '#ead6a2', 0.5)
    for i, (dx, dy, sx, sy, rz, m) in enumerate(((-0.030, -0.074, 0.020, 0.007, 0.5, ms), (0.004, -0.088, 0.013, 0.005, -0.3, ms),
                                                (-0.062, -0.058, 0.012, 0.006, 1.1, mb))):
        drobky.append(J.smouha('Smouha_%d' % i, m, kol, st.x + dx, st.y + dy, z0 + 0.0002, sx, sy, rz))
    return obs, drobky


def brambory_povrch():
    """Škrobový povrch vařené brambory: jemný šum do normály (barvu nechá teply_vzhled)."""
    m = bpy.data.materials.get('brambory')
    if not m:
        return
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = 900.0
    ns.inputs['Detail'].default_value = 6.0
    nt.links.new(tc.outputs['Object'], ns.inputs['Vector'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.12
    nt.links.new(ns.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])


# ---------------------------------------------------------------- scéna
def postav():
    vycisti()
    M = materialy_hero()
    kol = S.kolekce('Hero')
    stul = S.kvadr('stul_deska', (6.0, 6.0, 0.03), (0.0, 0.0, -0.015), M['laminat'], kol, None, zkoseni=0.004) \
        or bpy.data.objects['stul_deska']
    g = S.podnos('podnos', kol, None, (0.0, 0.0, 0.0), 0, M, stav='zbytky', detail=True, seed=11)
    tg = next(ch for ch in g.children if ch.name.startswith('talir_s_jidlem'))
    for ob in reversed([tg] + potomci(tg)):                  # Ondrův talíř a frikasé pryč
        bpy.data.objects.remove(ob, do_unlink=True)
    for ob in potomci(g):                                     # miska od polévky prázdná
        if ob.name.startswith('polevka'):
            bpy.data.objects.remove(ob, do_unlink=True)
            break
    bpy.context.view_layer.update()
    C = g.matrix_world @ TALIR_V_PODNOSU
    talir = nacti_talir_prazdny(kol)
    for ob in talir:
        ob.matrix_world = Matrix.Translation(C) @ ob.matrix_world
    maso = pecene(C, kol)
    bramb, drobky = brambory(C, kol, M)
    listek = [o for o in potomci(g) if o.name.startswith('listek')]
    bpy.context.view_layer.update()
    return dict(M=M, stul=stul, podnos=g, C=C, talir=talir, maso=maso, brambory=bramb, drobky=drobky, listek=listek)


def kamera_shora(stred_svet, ortho):
    cd = bpy.data.cameras.new('kamera_shora')
    cd.type = 'ORTHO'
    cd.ortho_scale = ortho
    cd.sensor_fit = 'HORIZONTAL'
    cam = bpy.data.objects.new('kamera_shora', cd)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = (stred_svet.x, stred_svet.y, 2.0)
    cam.rotation_euler = (0, 0, 0)
    bpy.context.scene.camera = cam
    bpy.context.view_layer.update()
    return cam


def kamera_na_pixel(C, w, h, stred_px, r_px):
    """Ortho kamera shora: střed talíře C padne na pixel stred_px a jeho okraj R_OKRAJ na poloměr r_px."""
    k = r_px / R_OKRAJ                                    # px na metr
    ortho = w / k
    cx = C.x - (stred_px[0] - w / 2) / k
    cy = C.y + (stred_px[1] - h / 2) / k
    return kamera_shora(Vector((cx, cy, 0)), ortho)


def vzhled(sc):
    """Teplý vzhled jako vrstvy podnosů slajdu 6 (hero_podnos.teply_hero, okno=False) + Cycles na Metal."""
    TV.aplikuj('stul', slunce=(-40.0, 30.0), sila=10.0, uhel=A.uhel, obloha=0.5, okna=0, ostatni=0, zaluzie=0,
               steny='krem', podlaha='terrazzo', engine='CYCLES', vzorky=A.vzorky, expozice=A.expozice, procenta=A.procenta)
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'METAL'
        pr.get_devices()
        for d in pr.devices:
            d.use = (d.type == 'METAL')
        sc.cycles.device = 'GPU'
        print('[hero-teply] GPU Metal:', [d.name for d in pr.devices if d.use])
    except Exception as e:
        print('[hero-teply] Metal nejde:', e)
    sc.cycles.adaptive_threshold = 0.01
    sc.cycles.max_bounces = 8


def px(sc, cam, p):
    u = world_to_camera_view(sc, cam, p)
    return u.x * sc.render.resolution_x, (1 - u.y) * sc.render.resolution_y


def body_px(sc, cam, obs):
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for ob in obs:
        ev = ob.evaluated_get(dg)
        try:
            me = ev.to_mesh()
        except RuntimeError:
            continue
        if me is None:
            continue
        mw = ev.matrix_world
        out += [px(sc, cam, mw @ v.co) for v in me.vertices]
        ev.to_mesh_clear()
    return out


def obdelnik(body):
    x0, x1 = min(p[0] for p in body), max(p[0] for p in body)
    y0, y1 = min(p[1] for p in body), max(p[1] for p in body)
    return [int(round(x0)), int(round(y0)), int(round(x1 - x0)), int(round(y1 - y0))]


def render_png(sc, cesta):
    sc.render.filepath = cesta
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('[hero-teply] %s  %.0f s  %d kB' % (cesta, time.time() - t, os.path.getsize(cesta) // 1000), flush=True)


def hero(d, sc):
    sc.render.resolution_x, sc.render.resolution_y = HERO_W, HERO_H
    cam = kamera_na_pixel(d['C'], HERO_W, HERO_H, HERO_STRED, HERO_R)
    d['stul'].is_shadow_catcher = True
    sc.render.film_transparent = True
    s = sc.render.image_settings
    s.file_format, s.color_mode, s.color_depth, s.compression = 'PNG', 'RGBA', '8', 90
    vyst = A.vystup or MEDIA
    os.makedirs(vyst, exist_ok=True)
    cx, cy = px(sc, cam, d['C'])
    rx, _ = px(sc, cam, d['C'] + Vector((R_OKRAJ, 0, 0)))
    data = {'talir': [int(cx), int(cy), int(round(rx - cx))],
            'maso': obdelnik(body_px(sc, cam, d['maso'])),
            'brambory': obdelnik(body_px(sc, cam, d['brambory'])),
            'listek': obdelnik(body_px(sc, cam, [o for o in d['listek'] if o.name.startswith('listek_papir')]))}
    print('[hero-teply] json', data, flush=True)
    with open(os.path.join(vyst, 'hero-podnos.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f)
    if A.jen_json:
        return
    render_png(sc, os.path.join(vyst, 'hero-podnos.png'))


def app(d, sc):
    sc.render.resolution_x = sc.render.resolution_y = APP_W
    cam = kamera_na_pixel(d['C'], APP_W, APP_W, APP_STRED, APP_R)
    for ob in d['listek']:                     # fotka ven: jen talíř, bez lístečku
        ob.hide_render = True
    sc.render.film_transparent = False
    s = sc.render.image_settings
    s.file_format, s.color_mode, s.color_depth, s.compression = 'PNG', 'RGB', '8', 15
    vyst = A.vystup or APP
    os.makedirs(vyst, exist_ok=True)

    def ovál(obs, dole=False):
        """Elipsa kolem zbytku v % obrázku: střed obdélníku, osy zvětšené tak, aby uvnitř byla skoro celá kaluž
        (98 % vrcholů; lalůčky šťávy smí trochu přečnívat) a 1 % rezerva."""
        b = body_px(sc, cam, obs)
        x0, x1 = min(p[0] for p in b), max(p[0] for p in b)
        y0, y1 = min(p[1] for p in b), max(p[1] for p in b)
        cx, cy, hw, hh = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
        r = sorted(math.hypot((x - cx) / hw, (y - cy) / hh) for x, y in b)
        f = r[int(len(r) * 0.98)]
        k = 100.0 / APP_W
        out = {'x': round(cx * k, 1), 'y': round(cy * k, 1), 'rx': round(f * hw * k + 1.0, 1), 'ry': round(f * hh * k + 1.0, 1)}
        if dole:
            out['dole'] = True
        return out
    # štítky: brambory nad bramborami (volné místo vlevo nahoře), maso pod masem (volný okraj vpravo dole)
    data = {'maso': ovál(d['maso'], dole=True), 'brambory': ovál(d['brambory'])}
    print('[hero-teply] app oblasti', data, flush=True)
    with open(os.path.join(A.vystup or os.path.join(D3, 'teply', 'ondra'), 'talir-3d.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f)
    if A.jen_json:
        return
    png = os.path.join(tempfile.gettempdir(), 'talir-3d-teply.png')
    render_png(sc, png)
    ff = shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'
    jpg = os.path.join(vyst, 'talir-3d.jpg')
    subprocess.run([ff, '-y', '-loglevel', 'error', '-i', png, '-q:v', '3', jpg], check=True)
    print('[hero-teply] %s  %d kB' % (jpg, os.path.getsize(jpg) // 1000), flush=True)


def main():
    t0 = time.time()
    d = postav()
    sc = bpy.context.scene
    vzhled(sc)
    brambory_povrch()
    print('[hero-teply] scéna %.1f s' % (time.time() - t0), flush=True)
    if A.uloha in ('hero', 'oba'):
        hero(d, sc)
    if A.uloha in ('app', 'oba'):
        app(d, sc)


main()
