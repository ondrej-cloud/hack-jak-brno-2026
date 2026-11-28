"""Klip pro slajd 6 (R5): kuchyně FNUSA, kamera pomalu najede k vozíku s vrácenými podnosy.

Svět je Ondrův `svet/svet.py` (postaví se jen kuchyně). V otevřeném vozíku jsou podnosy bez vík a na nich náš talíř
z `svet/talir-frikase-specle.blend` ve stavu 11 (zbylá třetina), na pár podnosech méně (jen drobky a šmouhy).
3,0 s, 90 snímků, 30 fps: 2,5 s nájezd (dolly in, lehce zleva doprava), posledních 0,5 s kamera stojí.
Levých 45 % obrazu (x < 860) zůstává klidných: dlažba a stěna, vozík je vpravo.

  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\klip_kuchyne.py --
  ... -- --procenta 50 --jen-snimky 1,90 --vystup SLOZKA     # náhled vybraných snímků
Výstup: prezentace/v3/media/s06-kuchyne.mp4 (H.264 yuv420p, +faststart, bez zvuku) a s06-kuchyne.jpg (poslední snímek).
"""
import bpy, sys, os, math, random, time, shutil, subprocess, tempfile, types, argparse
from mathutils import Vector, Matrix

sys.dont_write_bytecode = True   # bez __pycache__ v Ondrově složce svet/

TADY = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(TADY, '..', '..'))
MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')
BLEND_TALIR = os.path.join(TADY, 'svet', 'talir-frikase-specle.blend')
sys.path.insert(0, os.path.join(TADY, 'svet'))
import svet as S  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--vzorky', type=int, default=32)
ap.add_argument('--engine', default='EEVEE', choices=['EEVEE', 'CYCLES'])
ap.add_argument('--jen-snimky', default='')
ap.add_argument('--vystup', default=MEDIA)
ap.add_argument('--vzhled', default='', choices=['', 'teply'], help='teply = teplý odpolední vzhled (teply_vzhled.py)')
ap.add_argument('--expozice-teply', type=float, default=0.4)
A = ap.parse_args(argv)

SNIMKU, POHYB = 90, 75            # 3,0 s; pohyb 2,5 s, pak 0,5 s klid
VOZIK = Vector((0.75, 2.1, 0.0))   # otevřený vozík v postav_kuchyni (rot -28°)
VOZIK_ROT = -28.0
MERITKO_TALIRE = 0.131 / 0.1368    # náš talíř (27,4 cm) na velikost talíře ve světě a prohlubně podnosu
TALIR_V_PODNOSU = Vector((0.065, -0.004, 0.0075))
MENE = {1, 3, 7}                   # podnosy, kde zbylo méně (jen drobky a šmouhy); 0–4 levá řada zdola, 5–9 pravá

# ---------------------------------------------------------------- vrácené podnosy ve vozíku (bez vík a bez talíře světa)
PODNOSY = []
_podnos = S.podnos


def podnos_vraceny(nazev, kol, rodic, loc, rotz, M, stav='plny', detail=True, seed=1, bez_talire=False):
    if nazev == 'vozik_podnos':
        # otočený o 180°: talíř se zbytky vpředu, miska vzadu (jinak talíře zakryje miska a patro nad nimi)
        g = _podnos(nazev, kol, rodic, loc, rotz + 180, M, stav='zbytky', detail=False, seed=seed, bez_talire=True)
        PODNOSY.append(g)
        return g
    return _podnos(nazev, kol, rodic, loc, rotz, M, stav, detail, seed, bez_talire)


S.podnos = podnos_vraceny


def postav_kuchyni():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    M = S.materialy()
    hl = S.kolekce('Svet_Dosyta')
    k = S.kolekce('Kuchyne', hl)
    r = S.skupina('Kuchyne', k, None, (0, 0, 0))
    S.postav_kuchyni(k, r, M)
    S.pridej_ao()
    return k


def nacti_talire():
    """Náš talíř ve stavu 11 z .blend: talíř + zbylá třetina + drobky po všech soustech. Převede na sítě
    (metaballs a křivky) a vrátí dvě kolekce k instancování: celá třetina a jen drobky."""
    with bpy.data.libraries.load(BLEND_TALIR, link=False) as (src, dst):
        dst.collections = [c for c in src.collections
                           if c in ('Talir FNUSA', 'Zbyde tretina') or c.startswith('Drobky po soustu')]
    tmp = bpy.data.collections.new('tmp_talir')
    bpy.context.scene.collection.children.link(tmp)
    print('[klip] načtené kolekce:', [(c.name, len(c.objects), sum(o is None for o in c.objects)) for c in dst.collections])
    for c in dst.collections:
        tmp.children.link(c)
        for ob in c.all_objects:
            if ob is None:
                continue
            ob.animation_data_clear()
            ob.hide_render = ob.hide_viewport = False
            if ob.type == 'META':
                ob.data.resolution = ob.data.render_resolution = 0.0022
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    tretina = bpy.data.collections.new('Talir_tretina')
    drobky = bpy.data.collections.new('Talir_drobky')
    for c in dst.collections:
        for ob in c.all_objects:
            if ob is None or ob.type not in ('MESH', 'CURVE', 'META', 'SURFACE'):
                continue
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
            if me is None or len(me.polygons) == 0:
                if me:
                    bpy.data.meshes.remove(me)
                continue
            nob = bpy.data.objects.new(ob.name + '_sit', me)
            # šmouhy jsou jednotkové roviny zmenšené měřítkem objektu (shader čte lokální souřadnice), proto
            # přenést polohu, rotaci a měřítko, ne zapéct do sítě
            nob.location = ob.location.copy()
            nob.rotation_euler = ob.rotation_euler.copy()
            nob.scale = ob.scale.copy()
            tretina.objects.link(nob)
            if c.name != 'Zbyde tretina':
                drobky.objects.link(nob)
    for c in dst.collections:
        for ob in [o for o in c.all_objects if o is not None]:
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.collections.remove(c)
    bpy.data.collections.remove(tmp)
    print('[klip] talíř: %d dílů, jen drobky %d' % (len(tretina.objects), len(drobky.objects)))
    return tretina, drobky


def rozmist_talire(kol, tretina, drobky):
    bpy.context.view_layer.update()
    rnd = random.Random(11)
    for i, g in enumerate(PODNOSY):
        e = bpy.data.objects.new('talir_vraceny_%02d' % i, None)
        e.instance_type = 'COLLECTION'
        e.instance_collection = drobky if i in MENE else tretina
        kol.objects.link(e)
        e.matrix_world = g.matrix_world @ Matrix.Translation(TALIR_V_PODNOSU) @ \
            Matrix.Rotation(rnd.uniform(-0.5, 0.5) + (math.pi if i % 2 else 0.0), 4, 'Z') @ Matrix.Scale(MERITKO_TALIRE, 4)
    print('[klip] talířů na podnosech:', len(PODNOSY))


# ---------------------------------------------------------------- kamera
def kamera_drahy():
    """Start: celkový pohled na kuchyň (výš a dál), konec: blízko vozíku, vozík vpravo, vlevo dlažba a stěna."""
    a = math.radians(VOZIK_ROT)
    vpred = Vector((math.sin(a), -math.cos(a), 0))          # čelo vozíku (k nám)
    vlevo = Vector((-vpred.y, vpred.x, 0)) * -1              # vlevo z pohledu kamery, která se dívá proti čelu
    start = VOZIK + vpred * 4.1 + vlevo * 0.55 + Vector((0, 0, 1.62))
    konec = VOZIK + vpred * 1.85 - vlevo * 0.05 + Vector((0, 0, 1.42))
    cil_start = VOZIK + vlevo * 0.62 + Vector((0, 0, 0.95))
    cil_konec = VOZIK + vlevo * 0.58 + Vector((0, 0, 0.55))
    return start, konec, cil_start, cil_konec


def hladce(t):
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)               # smootherstep: měkký rozjezd i dojezd


def animuj_kameru():
    sc = bpy.context.scene
    cam = S.kamera_obj()
    cam.data.lens = 28
    cam.data.sensor_width = 36
    cam.data.dof.use_dof = False
    cam.animation_data_clear()
    start, konec, c0, c1 = kamera_drahy()
    for f in range(1, SNIMKU + 1):
        t = hladce((f - 1) / (POHYB - 1))
        S.umisti_kameru(cam, start.lerp(konec, t), c0.lerp(c1, t))
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
    sc.frame_start, sc.frame_end = 1, SNIMKU
    return cam


def main():
    t0 = time.time()
    kol = postav_kuchyni()
    tretina, drobky = nacti_talire()
    rozmist_talire(kol, tretina, drobky)
    S.nastav_pozadi()
    S.nastav_render(types.SimpleNamespace(engine=A.engine, rozliseni='1920x1080', procenta=A.procenta), A.vzorky)
    if A.vzhled == 'teply':
        # okna jsou v zadní stěně (y = 5, parapet 1,8 m), vozík 2,9 m od ní: slunce 30° prostředním oknem na vozík
        sys.path.insert(0, TADY)
        import teply_vzhled as TV
        bpy.context.view_layer.update()
        TV.zaluzie_vytahnout(2.3)
        # kuchyňská stropní světla svítí i ve dne (výplň čela vozíku, které je proti slunci)
        TV.aplikuj('kuchyne', slunce=(-10.0, 30.0), sila=10.0, uhel=2.5, obloha=0.6, okna=0.06, ostatni=0.18,
                   steny='krem', podlaha='terrazzo', zaluzie=0.65, engine=A.engine,
                   vzorky=A.vzorky if A.vzorky != 32 else (256 if A.engine == 'CYCLES' else 64),
                   expozice=A.expozice_teply, procenta=A.procenta)
    sc = bpy.context.scene
    animuj_kameru()
    print('[klip] scéna %.1f s, engine %s' % (time.time() - t0, sc.render.engine))
    os.makedirs(A.vystup, exist_ok=True)
    if A.jen_snimky:
        for f in [int(x) for x in A.jen_snimky.split(',')]:
            sc.frame_set(f)
            sc.render.filepath = os.path.join(A.vystup, 'klip-kuchyne-%04d.jpg' % f)
            t = time.time()
            bpy.ops.render.render(write_still=True)
            print('[klip] snímek %d  %.1f s' % (f, time.time() - t))
        return
    adr = os.path.join(tempfile.gettempdir(), 'dosyta-klip-kuchyne')
    shutil.rmtree(adr, ignore_errors=True)
    os.makedirs(adr)
    sc.render.filepath = os.path.join(adr, 'f_####')
    sc.render.image_settings.quality = 95
    t = time.time()
    bpy.ops.render.render(animation=True)
    print('[klip] %d snímků  %.1f s' % (SNIMKU, time.time() - t))
    ff = shutil.which('ffmpeg')
    if not ff:
        print('[klip] ffmpeg nenalezen, snímky zůstaly v', adr)
        return
    video = os.path.join(A.vystup, 's06-kuchyne.mp4')
    subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', '30', '-i', os.path.join(adr, 'f_%04d.jpg'),
                    '-vf', 'scale=out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'slow',
                    '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', video], check=True)
    subprocess.run([ff, '-y', '-loglevel', 'error', '-i', os.path.join(adr, 'f_%04d.jpg' % SNIMKU), '-q:v', '3',
                    os.path.join(A.vystup, 's06-kuchyne.jpg')], check=True)
    for s in ('s06-kuchyne.mp4', 's06-kuchyne.jpg'):
        print('[klip] %s  %d kB' % (s, os.path.getsize(os.path.join(A.vystup, s)) // 1024))
    print('[klip] snímky v', adr)


main()
