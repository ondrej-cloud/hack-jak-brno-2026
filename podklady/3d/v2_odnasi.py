"""Kolo 8, klip C (slajd 2.0): pribeh-2-odnasi v2. Začíná přesně posledním snímkem svet-uvod (teply/svet).

  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\v2_odnasi.py -- [--snimky 1,60,90] [--procenta 50]

- Pokoj, světlo, expozice (+0,05) a kamera jako konec svet-uvod (svet.anim_uvod v 6,967 s), napůl snědený oběd.
- Zprava vjedou ruce v nitrilových rukavicích, chytí podnos za kratší strany (u pravých rohů), zvednou ho a odnesou
  vpravo ze záběru. Konec na prázdném stolku. Horních 260 px bez děje. 5 s, 30 fps, motion blur, jemný ruční drift.
- Výstup podklady/3d/teply/v2/pribeh-2-odnasi.mp4 a .jpg (poslední snímek). Zrno, bez viněty (střih ze svet-uvod).
"""
import bpy, sys, os, math, subprocess, argparse, shutil, tempfile, time
from types import SimpleNamespace
from mathutils import Vector, Matrix, Quaternion
from bpy_extras.object_utils import world_to_camera_view

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))
for p in (TADY, os.path.join(TADY, 'svet')):
    sys.path.insert(0, p)
import teply_vzhled as TV  # noqa: E402
import svet as S  # noqa: E402
import v2_ruka  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--snimky', default='')
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--vzorky', type=int, default=64)
ap.add_argument('--body', action='store_true')
ap.add_argument('--vystup', default=os.path.join(TADY, 'teply', 'v2'))
A = ap.parse_args(argv)

NAZEV = 'pribeh-2-odnasi'
FPS, T_KONEC = 30, 5.0
N = int(round(T_KONEC * FPS))           # 150
T_UVOD_KONEC = 209 / 30.0               # poslední snímek svet-uvod (snímek 210)
T_RUCE = (0.7, 1.45)
T_UCHOP = (1.45, 1.6)
T_ZVEDNI = (1.6, 2.0)
T_ODNES = (2.0, 3.3)

args = SimpleNamespace(engine='EEVEE', rozliseni='1920x1080', procenta=A.procenta, vzorky=A.vzorky, vzorky_video=A.vzorky,
                       vystup=A.vystup, snimky='', jen_snimky='')
koreny = S.postav_svet()
S.nastav_pozadi()
S.nastav_render(args, args.vzorky_video)
for m, (k, _) in koreny.items():
    k.hide_render = (m != 'JIP_pokoj')
S.ukaz_podnos('podnos_pulka')           # napůl snědený oběd, maso zůstalo (jako svet-uvod)
cam = S.kamera_obj()
cd = cam.data
cd.sensor_width = 36
cd.dof.use_dof = True
bpy.context.view_layer.update()
TV.zaluzie_vytahnout(1.95)
TV.aplikuj('jip', slunce=(8.0, 20.0), sila=18.0, uhel=2.5, obloha=0.5, okna=0.06, ostatni=0.04,
           steny='salvej', podlaha='linoleum', zaluzie=0.65, engine='EEVEE', vzorky=A.vzorky,
           expozice=0.05, procenta=A.procenta, vypln=10.0)
sc = bpy.context.scene
off = Vector(S.MISTA['JIP_pokoj'][1])
kol = koreny['JIP_pokoj'][0]             # kolekce pokoje
koren = bpy.data.objects['podnos_pulka'].parent

U = S.anim_uvod(T_UVOD_KONEC)
pod = bpy.data.objects['podnos_pulka']
pod.rotation_mode = 'QUATERNION'
bpy.context.view_layer.update()
M_POD0 = pod.matrix_basis.copy()                 # v souřadnicích pokoje (rodič JIP_pokoj)


def sm(t, a, b):
    return S.smoother((t - a) / (b - a))


# ruce: úchop u pravých rohů kratších stran (místní x podnosu je dlouhá osa, +y podnosu míří vpravo v obraze)
ruce = {}
for jm in ('dal', 'bliz'):
    ruce[jm] = v2_ruka.postav_ruku('v2_ruka_' + jm, kol, koren, delka_rukavu=0.6)
OKRAJ_Z = 0.024


def m_uchop(jm):
    """Matice ruky vůči podnosu: palec na okraji kratší strany u pravého rohu, předloktí šikmo vpravo ven."""
    x = -0.228 if jm == 'dal' else 0.228                # vzdálenější / bližší kratší strana
    p = Vector((x, 0.15, OKRAJ_Z))
    ven = Vector((-0.55 if jm == 'dal' else 0.55, 0.8, 0.0)).normalized()   # předloktí: od strany ven a vpravo
    q = ven.to_track_quat('X', 'Z')
    return Matrix.Translation(p) @ q.to_matrix().to_4x4() @ Quaternion((0, 1, 0), math.radians(-16)).to_matrix().to_4x4()


M_UCHOP = {jm: m_uchop(jm) for jm in ruce}
# odnesený podnos: vpravo a k pacientovi (v obraze dolů doprava, horní pás zůstane volný), mimo obraz
CIL_POD = Matrix.Translation(Vector((0.95, -0.42, 0.0))) @ M_POD0


def podnos_m(t):
    if t < T_ZVEDNI[0]:
        return M_POD0
    zv = Matrix.Translation(Vector((0, 0, 0.025 * sm(t, *T_ZVEDNI))))
    if t < T_ODNES[0]:
        return zv @ M_POD0
    w = sm(t, *T_ODNES)
    return S_mezi(zv @ M_POD0, zv @ CIL_POD, w)


def S_mezi(A_, B_, w):
    la, qa, sa = A_.decompose()
    lb, qb, sb = B_.decompose()
    return Matrix.Translation(la.lerp(lb, w)) @ qa.slerp(qb, w).to_matrix().to_4x4() @ Matrix.Diagonal((*sa.lerp(sb, w), 1.0))


def ruka_m(jm, t):
    Mg = podnos_m(t) @ M_UCHOP[jm]
    ven = Matrix.Translation(Vector((0.55, -0.15 if jm == 'bliz' else 0.12, 0.06))) @ (M_POD0 @ M_UCHOP[jm])
    if t < T_RUCE[0]:
        return ven
    if t < T_RUCE[1]:
        w = sm(t, *T_RUCE)
        Mx = S_mezi(ven, M_POD0 @ M_UCHOP[jm], w)
        return Matrix.Translation(Vector((0, 0, 0.04 * math.sin(math.pi * w)))) @ Mx
    return Mg


def drift(t):
    a = math.radians
    k = sm(t, 0.0, 1.2)
    yaw = a(0.12) * (math.sin(2 * math.pi * 0.11 * t + 0.4) - math.sin(0.4)) + a(0.05) * (math.sin(2 * math.pi * 0.23 * t + 1.9) - math.sin(1.9))
    pit = a(0.09) * (math.sin(2 * math.pi * 0.09 * t + 2.2) - math.sin(2.2))
    return yaw * k, pit * k


q0 = (U['cil'] - U['loc']).normalized().to_track_quat('-Z', 'Y')
QP = {}
for f in range(1, N + 1):
    t = (f - 1) / FPS
    for ob, Mx in [(pod, podnos_m(t))] + [(ruce[jm], ruka_m(jm, t)) for jm in ruce]:
        l, q, s = Mx.decompose()
        if ob.name in QP:
            q.make_compatible(QP[ob.name])
        QP[ob.name] = q
        ob.location, ob.rotation_quaternion, ob.scale = l, q, s
        for c in ('location', 'rotation_quaternion', 'scale'):
            ob.keyframe_insert(c, frame=f)
    dy, dp = drift(t)
    q = q0 @ Quaternion((0, 1, 0), dy) @ Quaternion((1, 0, 0), dp)
    cam.location = off + U['loc']
    cam.rotation_quaternion = q
    cd.lens = U['lens']
    cd.dof.focus_distance = U['focus']
    cd.dof.aperture_fstop = U['fstop']
    sc.view_settings.exposure = 0.05
    for ob, c in ((cam, 'location'), (cam, 'rotation_quaternion'), (cd, 'lens'), (cd.dof, 'focus_distance'),
                  (cd.dof, 'aperture_fstop'), (sc.view_settings, 'exposure')):
        ob.keyframe_insert(c, frame=f)
sc.frame_start, sc.frame_end = 1, N
sc.render.fps = FPS
sc.render.use_motion_blur = True
sc.render.motion_blur_shutter = 0.5


def px(p):
    v = world_to_camera_view(sc, cam, p)
    return [int(round(v.x * 1920)), int(round((1 - v.y) * 1080))]


for f in (1, 44, 60, 75, 90, 100):
    sc.frame_set(f)
    bpy.context.view_layer.update()
    rohy = [pod.matrix_world @ Vector((x, y, OKRAJ_Z)) for x, y in ((-0.235, -0.175), (-0.235, 0.175), (0.235, 0.175), (0.235, -0.175))]
    print('[v2c] snímek', f, 'podnos rohy', [px(p) for p in rohy], 'ruce', {jm: px(r.matrix_world.translation) for jm, r in ruce.items()})
if A.body:
    sys.exit(0)

os.makedirs(A.vystup, exist_ok=True)
if A.snimky:
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 92
    for f in [int(x) for x in A.snimky.split(',')]:
        sc.frame_set(f)
        sc.render.filepath = os.path.join(A.vystup, 'test-%s-%04d.jpg' % (NAZEV, f))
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
print('[v2c] snímky %d  %.1f s' % (N, time.time() - t0))
mp4 = os.path.join(A.vystup, NAZEV + '.mp4')
# prázdný bílý stolek by byl moc světlý (0,54): při odnášení (2,0–3,3 s) plynule ubrat jako automatická expozice
vf = ("eq=gamma='1-0.24*pow(clip((t-2)/1.3,0,1),2)*(3-2*clip((t-2)/1.3,0,1))':eval=frame,"
      "noise=alls=4:allf=t,scale=out_range=tv,format=yuv420p")
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(adr, 'f_%04d.jpg'), '-vf', vf,
                '-color_range', 'tv', '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p',
                '-movflags', '+faststart', '-an', mp4], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-sseof', '-0.2', '-i', mp4, '-update', '1', '-q:v', '2',
                mp4[:-4] + '.jpg'], check=True)
print('[v2c] hotovo', mp4, os.path.getsize(mp4) // 1000, 'kB')
