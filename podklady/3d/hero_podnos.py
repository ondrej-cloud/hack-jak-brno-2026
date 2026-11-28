"""Hero záběry podnosu pro slajd 5 (kolo 3): R7a dnešní podnos shora, R7b kamera odjede na pět podnosů po–pá.

Svět z Ondrova `svet/svet.py` (podnos FNUSA, miska polévky, bílá miska, příbor, lísteček). Talíř je náš
z `svet/talir-frikase-specle.blend` v zadaném stavu dojedení (jako s06-talir-NN). Cycles s odšuměním.

  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\hero_podnos.py -- --uloha dnes
  ... -- --uloha tyden                       # klip s05-tyden.mp4 + s05-tyden.jpg + s05-tyden.json
  ... -- --uloha tyden --jen-snimky 1,90     # jen vybrané snímky klipu (náhled)
Výstupy do prezentace/v3/media/: s05-dnes.jpg + s05-dnes.json (elipsy okraje a dna talíře v px).
"""
import bpy, bmesh, sys, os, math, random, time, json, shutil, subprocess, tempfile, argparse
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

TADY = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(TADY, '..', '..'))
MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')
BLEND_TALIR = os.path.join(TADY, 'svet', 'talir-frikase-specle.blend')
sys.path.insert(0, os.path.join(TADY, 'svet'))
sys.path.insert(0, TADY)
import svet as S  # noqa: E402
import jidla as J  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--uloha', default='dnes', choices=['dnes', 'tyden', 'prichod', 'slajd6', 'slajd7'])
ap.add_argument('--vrstvy', default='stul,vepr,vejce,palacinky')
ap.add_argument('--vzhled', default='', choices=['', 'teply'], help='teply = teplý odpolední vzhled (teply_vzhled.py)')
ap.add_argument('--expozice-teply', type=float, default=0.0)
ap.add_argument('--engine', default='CYCLES', choices=['CYCLES', 'EEVEE'], help='engine pro --vzhled teply')
ap.add_argument('--vzorky', type=int, default=0)
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--jen-snimky', default='')
ap.add_argument('--vystup', default=MEDIA)
ap.add_argument('--expozice', type=float, default=0.6)
A = ap.parse_args(argv)

W, H = 1920, 1080
R_OKRAJ, Z_OKRAJ = 0.1368, 0.0238      # vnější hrana talíře (profil v scena_5_7.py)
R_DNO, Z_DNO = 0.1052, 0.0065          # hrana dna, kde začíná okraj (spočteno v R4)
TALIR_V_PODNOSU = Vector((0.065, -0.004, 0.0075))
ROZESTUP = 0.92                        # podnosy 0,47 m + mezera; čtvrtek musí být celý mimo záběr R7a (levý okraj x = -0,64 m)
# den: (stav talíře jako s06-talir-NN, polévka 0–1, dezert 0–1), zleva po … pá; pátek = R7a v počátku
DNY = [('po', 5, 0.15, 0.6), ('út', 7, 0.4, 0.0), ('st', 4, 0.1, 0.3), ('čt', 8, 0.3, 0.8), ('pá', 6, 0.22, 0.0)]
SKLON = math.radians(10)
LENS = 50.0


def vycisti():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def nastav_render(vzorky):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'CUDA'
        pr.get_devices()
        for d in pr.devices:
            d.use = (d.type == 'CUDA')
        sc.cycles.device = 'GPU'
    except Exception as e:
        print('GPU nejde:', e)
    sc.cycles.samples = vzorky
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.01
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = False
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.resolution_percentage = A.procenta
    sc.render.fps = 30
    sc.view_settings.view_transform = 'AgX'
    for lk in ('AgX - Medium High Contrast', 'Medium High Contrast'):
        try:
            sc.view_settings.look = lk
            break
        except TypeError:
            pass
    sc.view_settings.exposure = A.expozice
    s = sc.render.image_settings
    s.file_format, s.color_mode, s.color_depth, s.compression = 'PNG', 'RGB', '8', 15
    return sc


def svetlo():
    w = bpy.data.worlds.new('Den')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = S.lin('#f3efe7')
    bg.inputs['Strength'].default_value = 0.55
    # měkké denní světlo z oken zleva shora (slunce s velkým úhlem = měkké stíny, stejné pro všech pět podnosů)
    L = bpy.data.lights.new('Okno', 'SUN')
    L.energy = 2.6
    L.angle = math.radians(22)
    L.color = S.lin('#fff8ee')[:3]
    ob = bpy.data.objects.new('Okno', L)
    bpy.context.scene.collection.objects.link(ob)
    smer = Vector((-0.5, 0.42, 0.76)).normalized()
    ob.rotation_euler = (-smer).to_track_quat('-Z', 'Y').to_euler()


def nacti_talir(stav):
    """Náš talíř ve stavu s06-talir-NN: talíř, zbylá třetina, sousta, která ještě nejsou snědená, a drobky po
    snědených. Převede na sítě a vrátí kolekci k instancování (talíř v počátku, dno talíře na z = 0).
    stav None = jen prázdný talíř."""
    if stav is None:
        chci = {'Talir FNUSA'}
    else:
        chci = {'Talir FNUSA', 'Zbyde tretina'} | {'Sousto %02d' % k for k in range(stav + 1, 12)} | \
               {'Drobky po soustu %02d' % k for k in range(1, stav + 1)}
        stav = '%02d' % stav
    with bpy.data.libraries.load(BLEND_TALIR, link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c in chci]
    tmp = bpy.data.collections.new('tmp_talir')
    bpy.context.scene.collection.children.link(tmp)
    for c in dst.collections:
        tmp.children.link(c)
        for ob in c.all_objects:
            if ob is None:
                continue
            ob.animation_data_clear()
            ob.hide_render = ob.hide_viewport = False
            if ob.type == 'META':
                ob.data.resolution = ob.data.render_resolution = 0.0014
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    kol = bpy.data.collections.new('Talir_stav_%s' % (stav or 'prazdny'))
    for c in dst.collections:
        for ob in c.all_objects:
            if ob is None or ob.type not in ('MESH', 'CURVE', 'META', 'SURFACE'):
                continue
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
            if me is None or len(me.polygons) == 0:
                if me:
                    bpy.data.meshes.remove(me)
                continue
            nob = bpy.data.objects.new(ob.name + '_s%s' % (stav or 'p'), me)
            # šmouhy jsou jednotkové roviny zmenšené měřítkem objektu, proto přenést polohu, rotaci a měřítko
            nob.location, nob.rotation_euler, nob.scale = ob.location.copy(), ob.rotation_euler.copy(), ob.scale.copy()
            kol.objects.link(nob)
    for c in dst.collections:
        for ob in [o for o in c.all_objects if o is not None]:
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.collections.remove(c)
    bpy.data.collections.remove(tmp)
    for m in bpy.data.materials:   # porcelán s jemným odleskem glazury, omáčka lehce lesklá
        if m.name.startswith('Porcelan') and m.node_tree:
            m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.16
        if m.name.startswith('Omacka') and m.node_tree:
            m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.28
    print('[hero] talíř stav %s: %d dílů' % (stav or 'prázdný', len(kol.objects)))
    return kol


def potomci(ob):
    out = []
    for ch in ob.children:
        out.append(ch)
        out.extend(potomci(ch))
    return out


def podnos_dne(den, x, stav, polevka, dezert, kol, koren, M, seed):
    g = S.podnos('podnos_' + den, kol, koren, (x, 0.0, 0.0), 0, M, stav='zbytky', detail=True, seed=seed)
    # talíř a jídlo světa pryč, místo nich náš talíř ve stavu dojedení
    tg = next(ch for ch in g.children if ch.name.startswith('talir_s_jidlem'))
    for ob in reversed(potomci(tg)):
        bpy.data.objects.remove(ob, do_unlink=True)
    nastav_polevku(g, polevka)
    if dezert > 0:   # trochu tvarohového dezertu v malé bílé misce
        S.hromadka('dezert_' + den, 0.026 * (0.5 + 0.5 * dezert), 0.004 + 0.008 * dezert, M['dezert'], kol,
                   Vector((-0.165, -0.098, 0.0075 + 0.008)), g, sx=1.15, sy=0.85, seed=seed + 9, hrb=0.3)
    bpy.context.view_layer.update()
    talir = bpy.data.objects.new('talir_' + den, None)
    talir.instance_type = 'COLLECTION'
    talir.instance_collection = nacti_talir(stav)
    kol.objects.link(talir)
    talir.matrix_world = g.matrix_world @ Matrix.Translation(TALIR_V_PODNOSU)
    return talir


def nastav_polevku(g, polevka):
    """Hladina polévky podle toho, kolik zbylo (miska ze svet.miska, plna 0,25 = výchozí); 0 = dojedená."""
    for ob in potomci(g):
        if ob.name.startswith('polevka'):
            if polevka <= 0:
                bpy.data.objects.remove(ob, do_unlink=True)
                break
            h0 = 0.008 + 0.042 * 0.25
            r0 = 0.046 + 0.013 * min(1, h0 / 0.05)
            h = 0.008 + 0.042 * polevka
            r = 0.046 + 0.013 * min(1, h / 0.05)
            ob.location.z += h - h0
            ob.scale = (r / r0, r / r0, 1)
            break


def materialy_hero():
    M = S.materialy()
    M['podnos'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.62
    # vstupní barva tmavší, aby po AgX a světlejší expozici vyšel podnos na obrázku jako #5f7a97
    M['podnos'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = S.lin('#4d6886')
    M['porcelan'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.16
    M['dezert'] = S.material('dezert', '#f3e4cf', 0.55)
    M['laminat'] = S.material_skvrny('laminat', '#f3efe7', '#eee9e0', 180.0, 0.6, drsnost=0.62)
    return M


def postav(dny):
    vycisti()
    M = materialy_hero()
    kol = S.kolekce('Hero')
    koren = S.skupina('Hero', kol, None, (0, 0, 0))
    S.kvadr('stul_deska', (12.0, 8.0, 0.03), (-1.9, 0.5, -0.015), M['laminat'], kol, koren, zkoseni=0.004)
    talire = {}
    for i, (den, stav, pol, dez) in enumerate(dny):
        x = (i - (len(dny) - 1)) * ROZESTUP          # pátek v počátku, ostatní dny vlevo
        talire[den] = podnos_dne(den, x, stav, pol, dez, kol, koren, M, seed=3 + i)
    svetlo()
    return talire


def kamera(cil, vzdal, fokus):
    cd = bpy.data.cameras.get('Kamera') or bpy.data.cameras.new('Kamera')
    ob = bpy.data.objects.get('Kamera')
    if ob is None:
        ob = bpy.data.objects.new('Kamera', cd)
        bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    cd.lens, cd.sensor_width, cd.sensor_fit = LENS, 36, 'HORIZONTAL'
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 2.4
    cd.dof.focus_distance = fokus
    ob.location = cil + Vector((0, -math.sin(SKLON), math.cos(SKLON))) * vzdal
    ob.rotation_euler = (SKLON, 0, 0)
    return ob


def poza_dnes():
    """R7a: podnos vpravo (střed x ~ 1350 px), ~2100 px/m v rovině stolu, talíř ~575 px."""
    vzdal = (W / 2100.0) / 2 / (18 / LENS)
    return Vector((-0.186, 0.0, 0.0)), vzdal


def poza_tyden():
    rada = 5 * 0.47 + 4 * (ROZESTUP - 0.47)
    sirka = rada / 0.93                           # řada zabere ~93 % šířky
    vzdal = sirka / 2 / (18 / LENS)
    stred_rady = -2 * ROZESTUP
    return Vector((stred_rady + 0.02, -0.04, 0.0)), vzdal


def elipsa(sc, cam, stred, r, z):
    xs, ys = [], []
    for k in range(144):
        a = 2 * math.pi * k / 144
        p = world_to_camera_view(sc, cam, stred + Vector((r * math.cos(a), r * math.sin(a), z)))
        xs.append(p.x * W)
        ys.append((1 - p.y) * H)
    return [round((min(xs) + max(xs)) / 2, 1), round((min(ys) + max(ys)) / 2, 1),
            round((max(xs) - min(xs)) / 2, 1), round((max(ys) - min(ys)) / 2, 1)]


def uloz_jpg(png, jpg, limit_kb):
    ff = shutil.which('ffmpeg')
    for q in (2, 3, 4, 5, 6):
        subprocess.run([ff, '-y', '-loglevel', 'error', '-i', png, '-q:v', str(q), jpg], check=True)
        if os.path.getsize(jpg) <= limit_kb * 1000:
            break
    print('[hero] %s  %d kB (q %d)' % (jpg, os.path.getsize(jpg) // 1000, q))


def prichod(sc, cam, pa):
    """R7c: kamera ze šikmého pohledu pacienta (35° nad deskou, zleva zepředu) plynule vystoupá a otočí se
    do přesné kamery R7a. Dráha po oblouku kolem cíle, zaostřeno na talíř, motion blur, posledních 0,4 s stojí."""
    SNIMKU, POHYB = 90, 78
    cilE, dE = poza_dnes()
    el0, elE = math.radians(35), math.radians(90) - SKLON
    az0, azE = math.radians(-128), math.radians(-90)
    d0 = 1.6                                   # oči sedícího pacienta ~0,9 m nad deskou
    cil0 = pa + Vector((-0.40, 0.02, -pa.z))   # cíl vlevo od talíře: podnos vpravo, levých 45 % je stolek
    ohnisko = pa + Vector((0, 0, 0.02))
    adr = os.path.join(tempfile.gettempdir(), 'dosyta-s05-prichod')
    os.makedirs(adr, exist_ok=True)
    cam.rotation_mode = 'QUATERNION'
    qE = cam.rotation_euler.to_quaternion() if False else Matrix.Rotation(SKLON, 4, 'X').to_quaternion()
    locE = cilE + Vector((0, -math.sin(SKLON), math.cos(SKLON))) * dE
    for f in range(1, SNIMKU + 1):
        t = min(1.0, (f - 1) / (POHYB - 1))
        u = t * t * t * (t * (6 * t - 15) + 10)
        if f >= POHYB:
            loc, q = locE, qE
        else:
            el = el0 + (elE - el0) * u
            az = az0 + (azE - az0) * u
            d = d0 + (dE - d0) * u
            cil = cil0.lerp(cilE, u)
            loc = cil + Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el))) * d
            q = (cil - loc).to_track_quat('-Z', 'Y')
        cam.location = loc
        cam.rotation_quaternion = q
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
        cam.data.dof.focus_distance = (loc - ohnisko).length
        cam.data.dof.keyframe_insert('focus_distance', frame=f)
        cam.data.dof.aperture_fstop = 1.8 + (2.4 - 1.8) * u
        cam.data.dof.keyframe_insert('aperture_fstop', frame=f)
    for fc in cam.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'          # klíče jsou na každém snímku, mezi nimi lineárně (motion blur)
    sc.frame_start, sc.frame_end = 1, SNIMKU
    sc.render.use_motion_blur = True
    sc.render.motion_blur_shutter = 0.5
    snimky = [int(x) for x in A.jen_snimky.split(',')] if A.jen_snimky else list(range(1, POHYB))
    t = time.time()
    for f in snimky:
        cesta = os.path.join(A.vystup if A.jen_snimky else adr, ('prichod-%04d.png' if A.jen_snimky else 'f_%04d.png') % f)
        if not A.jen_snimky and os.path.exists(cesta):
            continue
        sc.frame_set(f)
        sc.cycles.samples = 48              # pohyb s motion blur: odšumění stačí
        sc.render.filepath = cesta
        bpy.ops.render.render(write_still=True)
        print('[hero] snímek %d  %.0f s' % (f, time.time() - t), flush=True)
    if A.jen_snimky:
        return
    # konec stojí přesně v kameře R7a: zdrojový render s05-dnes (stejná scéna a kamera), jinak ho vyrenderuj znovu
    zdroj = os.path.join(tempfile.gettempdir(), 'hero-s05-dnes%s.png' % ('-teply' if A.vzhled else ''))
    if not os.path.exists(zdroj):
        sc.frame_set(SNIMKU)
        sc.render.use_motion_blur = False
        sc.cycles.samples = A.vzorky or 160
        sc.render.filepath = zdroj
        bpy.ops.render.render(write_still=True)
    for f in range(POHYB, SNIMKU + 1):
        shutil.copyfile(zdroj, os.path.join(adr, 'f_%04d.png' % f))
    print('[hero] %d snímků  %.1f s' % (SNIMKU, time.time() - t))
    ff = shutil.which('ffmpeg')
    subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', '30', '-i', os.path.join(adr, 'f_%04d.png'),
                    '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart', '-an', os.path.join(A.vystup, 's05-prichod.mp4')], check=True)
    print('[hero] s05-prichod.mp4  %d kB, snímky v %s' % (os.path.getsize(os.path.join(A.vystup, 's05-prichod.mp4')) // 1000, adr))


def teply_hero(cil, sirka, vzdal=1.5, rada_oken=False, okno=True):
    """Teplý odpolední vzhled (kolo 6): slunce zleva zezadu 30° nad obzorem, přes neviditelné okno vrhne na
    dubový stůl měkký pruh světla se stínem příčky; slabá modravá obloha do stínů. rada_oken: řada oken po 1,1 m
    (slajd 5: v R7b svítí na všech pět podnosů, okno nad pátkem je stejné jako v R7a a R7c)."""
    if A.vzhled != 'teply':
        return False
    import teply_vzhled as TV
    smer = TV.aplikuj('stul', slunce=(-40.0, 30.0), sila=10.0, uhel=2.0, obloha=0.5, okna=0, ostatni=0, zaluzie=0,
                      steny='krem', podlaha='terrazzo', engine=A.engine,
                      vzorky=A.vzorky or (256 if A.engine == 'CYCLES' else 128), expozice=A.expozice_teply,
                      procenta=A.procenta)
    if okno:   # R10 a R11 bez okna: vrstvy se v HTML posouvají a lapač stínů by chytil i stín okna
        TV.okno_gobo(cil, smer, vzdal=vzdal, sirka=sirka, z0=0.4, z1=1.6,
                     okna_x=[k * 1.1 for k in range(-4, 3)] if rada_oken else (0.0,))
    return True


# ======================================================================= R10 slajd 6: podnosy jako vrstvy
PX_M6 = 1300.0   # px/m v rovině stolu: dva podnosy (0,47 m) se středy na x 700 a 1450 se při 2100 px/m (R7a) nevejdou


def na_stul(cam, px, py):
    """Bod na desce stolu (z = 0), který kamera vidí v pixelu (px, py)."""
    m = cam.matrix_world
    d = m.to_3x3() @ Vector(((px / W * 2 - 1) * (18 / LENS), -(py / H * 2 - 1) * (18 / LENS) * (H / W), -1))
    o = m.translation
    return o + d * (-o.z / d.z)


def px_bodu(sc, cam, p):
    u = world_to_camera_view(sc, cam, p)
    return u.x * W, (1 - u.y) * H


def vrcholy(obs):
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for ob in obs:
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        out += [ev.matrix_world @ v.co for v in me.vertices]
        ev.to_mesh_clear()
    return out


def elipsa_kolem(sc, cam, body, rezerva=6.0):
    pts = [px_bodu(sc, cam, p) for p in body]
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    cx, cy, hw, hh = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
    s = max(math.hypot((x - cx) / hw, (y - cy) / hh) for x, y in pts)
    return [round(cx, 1), round(cy, 1), round(s * hw + rezerva, 1), round(s * hh + rezerva, 1)]


def obdelnik_podnosu(sc, cam, g):
    pts = [px_bodu(sc, cam, g.matrix_world @ Vector((sx * 0.235, sy * 0.175, z)))
           for sx in (-1, 1) for sy in (-1, 1) for z in (0.0, 0.022)]
    x0, y0 = min(p[0] for p in pts), min(p[1] for p in pts)
    return [round(x0), round(y0), round(max(p[0] for p in pts) - x0), round(max(p[1] for p in pts) - y0)]


def podnos_s06(nazev, poloha, kol, M, prazdny, seed, polevka, bez_polevky=False):
    g = S.podnos(nazev, kol, None, (poloha.x, poloha.y, 0.0), 0, M, stav='zbytky', detail=True, seed=seed)
    tg = next(ch for ch in g.children if ch.name.startswith('talir_s_jidlem'))
    for ob in reversed(potomci(tg)):
        bpy.data.objects.remove(ob, do_unlink=True)
    if bez_polevky:   # vejce a tvaroh: bez misky polévky
        for ch in [c for c in g.children if c.name.startswith('miska')]:
            for ob in reversed([ch] + potomci(ch)):
                bpy.data.objects.remove(ob, do_unlink=True)
    else:
        nastav_polevku(g, polevka)
    bpy.context.view_layer.update()
    t = bpy.data.objects.new(nazev + '_talir', None)
    t.instance_type = 'COLLECTION'
    t.instance_collection = prazdny
    kol.objects.link(t)
    t.matrix_world = g.matrix_world @ Matrix.Translation(TALIR_V_PODNOSU)
    bpy.context.view_layer.update()
    return g, t.matrix_world.translation.copy()


def slajd6():
    vycisti()
    M = materialy_hero()
    kol_stul = S.kolekce('Stul')
    stul = S.kvadr('stul_deska', (12.0, 8.0, 0.03), (0.0, 0.3, -0.015), M['laminat'], kol_stul, None, zkoseni=0.004) \
        or bpy.data.objects['stul_deska']
    svetlo()
    sc = nastav_render(A.vzorky or 160)
    vzdal = (W / PX_M6) / 2 / (18 / LENS)
    cam = kamera(Vector((0.0, 0.0, 0.0)), vzdal, vzdal)
    bpy.context.view_layer.update()
    pL, pR = na_stul(cam, 700, 560), na_stul(cam, 1450, 560)
    cam.data.dof.focus_distance = (cam.location - pL).length
    prazdny = nacti_talir(None)
    kol = {k: S.kolekce('Podnos_' + k) for k in ('vepr', 'vejce', 'palacinky')}
    gV, cV = podnos_s06('podnos_vepr', pL, kol['vepr'], M, prazdny, 11, polevka=0)
    gE, cE = podnos_s06('podnos_vejce', pR, kol['vejce'], M, prazdny, 12, polevka=0, bez_polevky=True)
    gP, cP = podnos_s06('podnos_palacinky', pL, kol['palacinky'], M, prazdny, 13, polevka=0.8)
    _, maso = J.veprove(cV, kol['vepr'])
    J.vejce_zbytky(cE, kol['vejce'])
    dno = gE.matrix_world @ Vector((-0.165, -0.098, 0.0075 + 0.0083))     # dno malé bílé misky (tvaroh)
    J.tvaroh_miska_prazdna(kol['vejce'], dno, dno.z)
    J.lzicka(kol['vejce'], M, (dno.x + 0.006, dno.y - 0.004), math.radians(200), dno.z + 0.0035, sklon=math.radians(14))
    _, jidlo = J.palacinky(cP, kol['palacinky'])
    bpy.context.view_layer.update()
    data = {'vepr': {'podnos': obdelnik_podnosu(sc, cam, gV), 'maso': elipsa_kolem(sc, cam, vrcholy(maso))},
            'vejce': {'podnos': obdelnik_podnosu(sc, cam, gE), 'talir': elipsa(sc, cam, cE, R_OKRAJ, Z_OKRAJ)},
            'palacinky': {'podnos': obdelnik_podnosu(sc, cam, gP), 'jidlo': elipsa_kolem(sc, cam, vrcholy(jidlo))}}
    print('[hero] json', data)
    os.makedirs(A.vystup, exist_ok=True)
    with open(os.path.join(A.vystup, 's06-podnosy.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f)
    chci = A.vrstvy.split(',')
    s = sc.render.image_settings
    teply_hero(Vector((0.0, 0.0, 0.0)), 0.95, vzdal=1.7, okno=('cele' in chci))   # vrstvy bez okna
    if 'cele' in chci:   # test vzhledu: oba podnosy (vepřové a vejce) na stole v jednom obrázku
        kol['palacinky'].hide_render = True
        png = os.path.join(tempfile.gettempdir(), 'hero-s06-cele.png')
        sc.render.filepath = png
        bpy.ops.render.render(write_still=True)
        uloz_jpg(png, os.path.join(A.vystup, 's06-cele.jpg'), 450)
        return
    if 'stul' in chci:   # prázdný stolek pod vrstvy
        for k in kol.values():
            k.hide_render = True
        png = os.path.join(tempfile.gettempdir(), 'hero-s06-stul.png')
        sc.render.filepath = png
        bpy.ops.render.render(write_still=True)
        uloz_jpg(png, os.path.join(A.vystup, 's06-stul.jpg'), 400)
    # vrstvy: jen podnos a jeho kontaktní stín (stůl jako lapač stínů, průhledné pozadí)
    stul.is_shadow_catcher = True
    sc.render.film_transparent = True
    s.color_mode, s.compression = 'RGBA', 100
    for nazev in ('vepr', 'vejce', 'palacinky'):
        if nazev not in chci:
            continue
        for k2, k in kol.items():
            k.hide_render = (k2 != nazev)
        sc.render.filepath = os.path.join(A.vystup, 's06-podnos-%s.png' % nazev)
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print('[hero] s06-podnos-%s.png  %.0f s  %d kB' % (nazev, time.time() - t, os.path.getsize(sc.render.filepath) // 1000))


# ======================================================================= R11 slajd 7: fotka z vážení, talíř A, talíř B na váze
PX_M7 = 430.0 / (2 * R_OKRAJ)      # talíř A na stole má průměr ~430 px
BLEND_VAHA = os.path.join(TADY, 'svet', 'vaha-esw-kbelik.blend')
FOTKA = os.path.join(MEDIA, 's07-vazeni.jpg')
VAHA_MERITKO = 1.4                 # plošina modelu (25 × 21 cm) je menší než talíř 27,4 cm; zadání chce plošinu kolem talíře


def na_rovinu(cam, px, py, z):
    m = cam.matrix_world
    d = m.to_3x3() @ Vector(((px / W * 2 - 1) * (18 / LENS), -(py / H * 2 - 1) * (18 / LENS) * (H / W), -1))
    o = m.translation
    return o + d * ((z - o.z) / d.z)


def fotka_tistena(kol, stred, uhel):
    """Vytištěná fotka jako z instantního fotoaparátu: bílý papír s okrajem (dole širší), obraz 3 : 4 v původních barvách."""
    sw, sh, okraj, spodek, tl = 0.254, 0.337, 0.016, 0.025, 0.0012
    papir = J.material('Papir_fotky', '#f7f5ef', 0.78, 0.3)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sw, sh, tl), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, tl / 2), verts=bm.verts)
    p = J.obj('Fotka_papir', bm, papir, kol, smooth=False)
    iw = sw - 2 * okraj
    ih = iw * 4 / 3
    yc = sh / 2 - okraj - ih / 2
    me = bpy.data.meshes.new('Fotka_obraz')
    me.from_pydata([(-iw / 2, yc - ih / 2, tl + 0.0002), (iw / 2, yc - ih / 2, tl + 0.0002),
                    (iw / 2, yc + ih / 2, tl + 0.0002), (-iw / 2, yc + ih / 2, tl + 0.0002)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UV')
    for li, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[li].uv = (u, v)
    m = bpy.data.materials.new('Fotka_vazeni')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    tx = m.node_tree.nodes.new('ShaderNodeTexImage')
    tx.image = bpy.data.images.load(FOTKA)
    tx.image.colorspace_settings.name = 'sRGB'
    m.node_tree.links.new(tx.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.6           # lehce matný fotopapír
    b.inputs['Specular IOR Level'].default_value = 0.3
    me.materials.append(m)
    o = bpy.data.objects.new('Fotka_obraz', me)
    kol.objects.link(o)
    for ob in (p, o):
        ob.location = (stred.x, stred.y, 0.0)
        ob.rotation_euler = (0, 0, uhel)
    return p, (sw, sh)


def vloz_fotku(png, rohy):
    """Do vyrenderovaného PNG vloží původní pixely fotky (homografie z rohů obrazu v px, bilineárně, okraj 2×2
    vzorky), aby fotka zůstala nepřebarvená (AgX a expozice scény by ji jinak zesvětlily)."""
    import numpy as np
    def nacti(cesta):
        im = bpy.data.images.load(cesta)
        im.colorspace_settings.name = 'Non-Color'
        w, h = im.size
        a = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(a)
        return im, a.reshape(h, w, 4)
    simg, s = nacti(FOTKA)
    dimg, d = nacti(png)
    sh_, sw_ = s.shape[:2]
    h, w = d.shape[:2]
    # homografie px (x vpravo, y dolů) -> uv obrazu (u vpravo, v nahoru), rohy v pořadí uv (0,0) (1,0) (1,1) (0,1)
    Am, bv = [], []
    for (x, y), (u, v) in zip(rohy, ((0, 0), (1, 0), (1, 1), (0, 1))):
        Am.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); bv.append(u)
        Am.append([0, 0, 0, x, y, 1, -v * x, -v * y]); bv.append(v)
    hm = np.append(np.linalg.solve(np.array(Am, float), np.array(bv, float)), 1.0).reshape(3, 3)
    x0, x1 = int(min(p[0] for p in rohy)) - 1, int(max(p[0] for p in rohy)) + 2
    y0, y1 = int(min(p[1] for p in rohy)) - 1, int(max(p[1] for p in rohy)) + 2
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(float)
    barva = np.zeros(yy.shape + (3,))
    kryti = np.zeros(yy.shape)
    for ox, oy in ((0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)):
        X, Y = xx + ox, yy + oy
        q = hm[2, 0] * X + hm[2, 1] * Y + hm[2, 2]
        u = (hm[0, 0] * X + hm[0, 1] * Y + hm[0, 2]) / q
        v = (hm[1, 0] * X + hm[1, 1] * Y + hm[1, 2]) / q
        uvnitr = (u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)
        fx, fy = np.clip(u, 0, 1) * (sw_ - 1), np.clip(v, 0, 1) * (sh_ - 1)
        ix, iy = np.minimum(fx.astype(int), sw_ - 2), np.minimum(fy.astype(int), sh_ - 2)
        tx, ty = (fx - ix)[..., None], (fy - iy)[..., None]
        c = (s[iy, ix, :3] * (1 - tx) * (1 - ty) + s[iy, ix + 1, :3] * tx * (1 - ty) +
             s[iy + 1, ix, :3] * (1 - tx) * ty + s[iy + 1, ix + 1, :3] * tx * ty)
        barva += c * uvnitr[..., None]
        kryti += uvnitr
    a = (kryti / 4.0)[..., None]
    barva = barva / np.maximum(kryti, 1)[..., None]
    radky = (h - 1 - np.arange(y0, y1))          # řádky Blenderu jsou zdola
    blok = d[radky][:, x0:x1, :3]
    d[radky[:, None], np.arange(x0, x1)[None, :], :3] = blok * (1 - a) + barva * a
    dimg.pixels.foreach_set(d.ravel())
    dimg.filepath_raw = png
    dimg.file_format = 'PNG'
    dimg.save()
    bpy.data.images.remove(dimg)
    bpy.data.images.remove(simg)


def vaha_esw(kol):
    """Váha ESW z .blend (jen kolekce Vaha ESW, bez kbelíku), zvětšená; vrací kořen, displej a plošinu."""
    with bpy.data.libraries.load(BLEND_VAHA, link=False) as (src, dst):
        dst.collections = [c for c in src.collections if c == 'Vaha ESW']
    c = dst.collections[0]
    koren = bpy.data.objects.new('Vaha_koren', None)
    kol.objects.link(koren)
    for ob in list(c.all_objects):
        kol.objects.link(ob)
        if ob.parent is None:
            ob.parent = koren
    bpy.data.collections.remove(c)
    koren.scale = (VAHA_MERITKO,) * 3
    return koren, bpy.data.objects['Displej'], bpy.data.objects['Plosina']


def slozky_talire(inst, kol_talire, predpony):
    """Světové vrcholy dílů talíře v instanci (bez drobků po soustech)."""
    out = []
    for ob in kol_talire.objects:
        jm = ob.name
        if '.d' in jm or not any(jm.startswith(p) for p in predpony):
            continue
        mw = inst.matrix_world @ ob.matrix_basis
        out += [mw @ v.co for v in ob.data.vertices]
    return out


def slajd7():
    vycisti()
    M = materialy_hero()
    kol = S.kolekce('Slajd7')
    S.kvadr('stul_deska', (12.0, 8.0, 0.03), (0.0, 0.3, -0.015), M['laminat'], kol, None, zkoseni=0.004)
    svetlo()
    sc = nastav_render(A.vzorky or 160)
    vzdal = (W / PX_M7) / 2 / (18 / LENS)
    cam = kamera(Vector((0.0, 0.0, 0.0)), vzdal, vzdal)
    bpy.context.view_layer.update()
    # váha ESW: plošina pod středem talíře B (1480, 560)
    koren, displej, plosina = vaha_esw(kol)
    z_plosiny = 0.0995 * VAHA_MERITKO
    pB = na_rovinu(cam, 1480, 560, z_plosiny)
    koren.location = (pB.x, pB.y - 0.002 * VAHA_MERITKO, 0.0)
    pA = na_rovinu(cam, 930, 590, 0.0)
    pF = na_rovinu(cam, 360, 600, 0.0)
    papir, (sw, sh) = fotka_tistena(kol, pF, math.radians(5))     # na obrazovce o 5° proti směru hodin (CSS −5°)
    talir = nacti_talir(6)
    insts = {}
    for jm, p in (('A', pA), ('B', Vector((pB.x, pB.y, z_plosiny)))):
        t = bpy.data.objects.new('talir_' + jm, None)
        t.instance_type = 'COLLECTION'
        t.instance_collection = talir
        kol.objects.link(t)
        t.location = p
        insts[jm] = t
    bpy.context.view_layer.update()
    ohnisko = (pA + Vector((0, 0, 0.06)))
    cam.data.dof.focus_distance = (cam.location - ohnisko).length
    cam.data.dof.aperture_fstop = 3.2               # oba talíře (na stole i na váze o 14 cm výš) ostré
    # JSON
    rohy = [papir.matrix_world @ Vector((sx * sw / 2, sy * sh / 2, 0.0012)) for sx, sy in ((-1, 1), (1, 1), (-1, -1))]
    (x0, y0), (x1, y1), (x2, y2) = [px_bodu(sc, cam, p) for p in rohy]
    fw, fh = math.hypot(x1 - x0, y1 - y0), math.hypot(x2 - x0, y2 - y0)
    fc = px_bodu(sc, cam, papir.matrix_world @ Vector((0, 0, 0.0012)))
    uhel_st = math.degrees(math.atan2(y1 - y0, x1 - x0))
    dbody = [displej.matrix_world @ Vector(v) for v in displej.bound_box]
    dp = [px_bodu(sc, cam, p) for p in dbody]
    dx0, dy0 = min(p[0] for p in dp), min(p[1] for p in dp)
    disp = [round(dx0), round(dy0), round(max(p[0] for p in dp) - dx0), round(max(p[1] for p in dp) - dy0)]
    data = {'fotka': [round(fc[0] - fw / 2, 1), round(fc[1] - fh / 2, 1), round(fw, 1), round(fh, 1), round(uhel_st, 2)],
            'talirA': elipsa(sc, cam, insts['A'].location, R_OKRAJ, Z_OKRAJ),
            'talirB': elipsa(sc, cam, insts['B'].location, R_OKRAJ, Z_OKRAJ),
            'displej': disp,
            'slozkyA': {'specle': elipsa_kolem(sc, cam, slozky_talire(insts['A'], talir, ('Luzko', 'Nudle'))),
                        'frikase': elipsa_kolem(sc, cam, slozky_talire(insts['A'], talir,
                                                                       ('Omacka', 'Maso', 'Hrasek', 'Mrkev', 'Fazolka')))}}
    print('[hero] json', data)
    os.makedirs(A.vystup, exist_ok=True)
    with open(os.path.join(A.vystup, 's07-stul.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f)
    teply_hero(na_rovinu(cam, 960, 560, 0.0), 0.95, vzdal=1.7, okno=False)   # fotka (původní pixely) bez stínu okna
    png = os.path.join(tempfile.gettempdir(), 'hero-s07-stul.png')
    sc.render.filepath = png
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('[hero] render %.0f s' % (time.time() - t))
    obraz = bpy.data.objects['Fotka_obraz']
    rohy = [px_bodu(sc, cam, obraz.matrix_world @ v.co) for v in obraz.data.vertices]   # uv (0,0) (1,0) (1,1) (0,1)
    vloz_fotku(png, rohy)
    uloz_jpg(png, os.path.join(A.vystup, 's07-stul.jpg'), 450)


def main():
    if A.uloha == 'slajd6':
        slajd6()
        return
    if A.uloha == 'slajd7':
        slajd7()
        return
    t0 = time.time()
    dny = DNY if A.uloha == 'tyden' else DNY[-1:]
    talire = postav(dny)
    sc = nastav_render(A.vzorky or 160)
    cil, vzdal = poza_dnes()
    cam = kamera(cil, vzdal, vzdal)
    pa = talire['pá'].matrix_world.translation.copy()
    cam.data.dof.focus_distance = (cam.location - (pa + Vector((0, 0, 0.02)))).length
    print('[hero] scéna %.1f s' % (time.time() - t0))
    os.makedirs(A.vystup, exist_ok=True)
    teply_hero(pa, 0.6, rada_oken=True)          # slajd 5: stejné světlo pro R7a, R7b i R7c
    if A.uloha == 'prichod':
        prichod(sc, cam, pa)
        return
    if A.uloha == 'dnes':
        png = os.path.join(tempfile.gettempdir(), 'hero-s05-dnes%s.png' % ('-teply' if A.vzhled else ''))
        sc.render.filepath = png
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print('[hero] render %.1f s' % (time.time() - t))
        uloz_jpg(png, os.path.join(A.vystup, 's05-dnes.jpg'), 450)
        bpy.context.view_layer.update()
        data = {'talir': {'okraj': elipsa(sc, cam, pa, R_OKRAJ, Z_OKRAJ), 'dno': elipsa(sc, cam, pa, R_DNO, Z_DNO)}}
        with open(os.path.join(A.vystup, 's05-dnes.json'), 'w', encoding='utf-8') as f:
            json.dump(data, f)
        print('[hero] json', data)
        return
    # R7b: kamera odjede nahoru a doleva, posledních 0,6 s stojí
    SNIMKU, POHYB = 90, 72
    c0, d0 = poza_dnes()
    c1, d1 = poza_tyden()
    f0 = cam.data.dof.focus_distance
    for f in range(1, SNIMKU + 1):
        t = min(1.0, (f - 1) / (POHYB - 1))
        t = t * t * t * (t * (6 * t - 15) + 10)
        c = c0.lerp(c1, t)
        d = d0 + (d1 - d0) * t
        cam.location = c + Vector((0, -math.sin(SKLON), math.cos(SKLON))) * d
        cam.keyframe_insert('location', frame=f)
        cam.data.dof.focus_distance = f0 + (d - d0)
        cam.data.dof.keyframe_insert('focus_distance', frame=f)
    sc.frame_start, sc.frame_end = 1, SNIMKU
    if A.jen_snimky:
        for f in [int(x) for x in A.jen_snimky.split(',')]:
            sc.frame_set(f)
            sc.render.filepath = os.path.join(A.vystup, 'tyden-%04d.png' % f)
            t = time.time()
            bpy.ops.render.render(write_still=True)
            print('[hero] snímek %d  %.1f s' % (f, time.time() - t))
    else:
        adr = os.path.join(tempfile.gettempdir(), 'dosyta-s05-tyden')   # při pádu Blenderu se hotové snímky přeskočí
        os.makedirs(adr, exist_ok=True)
        t = time.time()
        # první a poslední snímek v kvalitě R7a (navazuje na s05-dnes.jpg), pohyb mezi nimi s méně vzorky
        for f in range(1, POHYB + 1):
            if os.path.exists(os.path.join(adr, 'f_%04d.png' % f)):
                continue
            sc.frame_set(f)
            sc.cycles.samples = (A.vzorky or 160) if f in (1, POHYB) else 96
            sc.render.filepath = os.path.join(adr, 'f_%04d.png' % f)
            bpy.ops.render.render(write_still=True)
            print('[hero] snímek %d/%d  %.0f s' % (f, POHYB, time.time() - t), flush=True)
        for f in range(POHYB + 1, SNIMKU + 1):   # kamera stojí: stejný snímek
            shutil.copyfile(os.path.join(adr, 'f_%04d.png' % POHYB), os.path.join(adr, 'f_%04d.png' % f))
        print('[hero] %d snímků  %.1f s' % (SNIMKU, time.time() - t))
        ff = shutil.which('ffmpeg')
        subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', '30', '-i', os.path.join(adr, 'f_%04d.png'),
                        '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
                        '-movflags', '+faststart', '-an', os.path.join(A.vystup, 's05-tyden.mp4')], check=True)
        uloz_jpg(os.path.join(adr, 'f_%04d.png' % SNIMKU), os.path.join(A.vystup, 's05-tyden.jpg'), 450)
        print('[hero] snímky v', adr)
    sc.frame_set(SNIMKU)
    bpy.context.view_layer.update()
    data = [{'den': den, 'okraj': elipsa(sc, cam, talire[den].matrix_world.translation, R_OKRAJ, Z_OKRAJ)}
            for den, *_ in DNY]
    with open(os.path.join(A.vystup, 's05-tyden.json' if not A.jen_snimky else 'tyden.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f)
    print('[hero] json', data)


main()
