"""Kolo 8, klip B (slajd 1.0): pribeh-1-prinasi v2. Pohled pacienta z lůžka ve stejném teplém pokoji jako svet-uvod.

  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\v2_prinasi.py -- [--snimky 1,72,112] [--procenta 50]

- Pokoj, světlo a materiály stejně jako teply_svet.py --animace uvod (svet/svet.py se jen importuje, nemění se).
- 0–2,4 s stolek přes lůžko s podnosem a celým obědem vjede zprava před pacienta a dosedne (sestra mimo záběr).
- Kamera z klidného pohledu pacienta plynule dojede do pózy kamery svet-uvod v čase 3,7 s (snímek 112 = video 3,7 s)
  a zastaví se. Expozice do 3,7 s stejná jako u svet-uvod v teply/svet, pak drží. 6 s, 30 fps.
- Výstup podklady/3d/teply/v2/pribeh-1-prinasi.mp4, .jpg (poslední snímek), -zacatek.jpg (první snímek).
  Zrno jako svet-uvod, bez viněty (navazuje prolnutím na svet-uvod, který vinětu nemá).
"""
import bpy, sys, os, math, subprocess, argparse, shutil, tempfile, time
from types import SimpleNamespace
from mathutils import Vector, Quaternion

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))
for p in (TADY, os.path.join(TADY, 'svet')):
    sys.path.insert(0, p)
import teply_vzhled as TV  # noqa: E402
import svet as S  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--snimky', default='')
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--vzorky', type=int, default=64)
ap.add_argument('--vystup', default=os.path.join(TADY, 'teply', 'v2'))
A = ap.parse_args(argv)

NAZEV = 'pribeh-1-prinasi'
FPS, T_KONEC = 30, 6.0
N = int(round(T_KONEC * FPS))           # 180
T_SHODA = 3.7                           # tady má kamera přesně pózu svet-uvod v čase 3,7 s
T_STOLEK = (0.15, 2.4)
DX0 = float(os.environ.get('V2_DX', '1.0'))   # o kolik je stolek na začátku vpravo

args = SimpleNamespace(engine='EEVEE', rozliseni='1920x1080', procenta=A.procenta, vzorky=A.vzorky, vzorky_video=A.vzorky,
                       vystup=A.vystup, snimky='', jen_snimky='')
koreny = S.postav_svet()
S.nastav_pozadi()
S.nastav_render(args, args.vzorky_video)
for m, (k, _) in koreny.items():
    k.hide_render = (m != 'JIP_pokoj')
S.ukaz_podnos('podnos_obed')            # celý oběd, nic nesnědeno
cam = S.kamera_obj()
cd = cam.data
cd.sensor_width = 36
cd.dof.use_dof = True
bpy.context.view_layer.update()
TV.zaluzie_vytahnout(1.95)
# stejné jako teply_svet.py (uvod): výplň 10 W, expozice +0,55 a od 3,0 s plynule k +0,05
TV.aplikuj('jip', slunce=(8.0, 20.0), sila=18.0, uhel=2.5, obloha=0.5, okna=0.06, ostatni=0.04,
           steny='salvej', podlaha='linoleum', zaluzie=0.65, engine='EEVEE', vzorky=A.vzorky,
           expozice=0.55, procenta=A.procenta, vypln=10.0)


def expozice_uvod(t):
    return 0.55 + (0.05 - 0.55) * S.faze(t, 3.0, 6.5)


sc = bpy.context.scene
off = Vector(S.MISTA['JIP_pokoj'][1])
stolek = bpy.data.objects['stolek']
podnos = bpy.data.objects['podnos_obed']
ST0, PO0 = stolek.location.copy(), podnos.location.copy()


def sm(t, a, b):
    return S.smoother((t - a) / (b - a))


def stolek_dx(t):
    w = sm(t, *T_STOLEK)
    dx = DX0 * (1 - w)
    u = (t - (T_STOLEK[1] - 0.4)) / 0.55        # dosednutí: přejede o 6 mm a vrátí se
    if 0 < u < 1:
        dx -= 0.006 * math.sin(math.pi * u)
    return dx


# kamera: póza svet-uvod v 3,7 s, začátek klidný pohled pacienta dopředu (stolek vjede zprava do obrazu)
U = S.anim_uvod(T_SHODA)
P0 = Vector((0.5, -1.47, 1.43))
START = dict(loc=P0 + Vector((0.0, 0.03, -0.02)), cil=Vector((0.55, 1.4, 0.95)), lens=24.0, fstop=2.8)


def kamera(t):
    w = sm(t, 0.9, T_SHODA)
    loc = START['loc'].lerp(U['loc'], w)
    # směr pohledu: slerp mezi směry (plynulé otočení), cíl na konci přesně jako svet-uvod
    d0 = (START['cil'] - START['loc']).normalized()
    d1 = (U['cil'] - U['loc']).normalized()
    q0 = d0.to_track_quat('-Z', 'Y')
    q1 = d1.to_track_quat('-Z', 'Y')
    q = q0.slerp(q1, w)
    lens = START['lens'] + (U['lens'] - START['lens']) * w
    # ostření: na stolek/podnos, na konci přesně jako svet-uvod
    tal = Vector((0.816, -0.515, 0.99)) + Vector((stolek_dx(t), 0, 0))
    f_start = (tal - loc).length
    focus = f_start + (U['focus'] - f_start) * w
    fstop = START['fstop'] + (U['fstop'] - START['fstop']) * w
    return loc, q, lens, focus, fstop


q_prev = None
for f in range(1, N + 1):
    t = (f - 1) / FPS
    dx = stolek_dx(t)
    stolek.location = ST0 + Vector((dx, 0, 0))
    podnos.location = PO0 + Vector((dx, 0, 0))
    stolek.keyframe_insert('location', frame=f)
    podnos.keyframe_insert('location', frame=f)
    loc, q, lens, focus, fstop = kamera(t)
    if q_prev is not None:
        q.make_compatible(q_prev)
    q_prev = q
    cam.location = off + loc
    cam.rotation_quaternion = q
    cd.lens = lens
    cd.dof.focus_distance = focus
    cd.dof.aperture_fstop = fstop
    sc.view_settings.exposure = expozice_uvod(min(t, T_SHODA))
    for ob, cesta in ((cam, 'location'), (cam, 'rotation_quaternion'), (cd, 'lens'), (cd.dof, 'focus_distance'),
                      (cd.dof, 'aperture_fstop'), (sc.view_settings, 'exposure')):
        ob.keyframe_insert(cesta, frame=f)
sc.frame_start, sc.frame_end = 1, N
sc.render.fps = FPS
sc.render.use_motion_blur = True
sc.render.motion_blur_shutter = 0.5

# kontrola shody s pózou svet-uvod (snímek 112 = 3,7 s)
f_shoda = int(round(T_SHODA * FPS)) + 1
sc.frame_set(f_shoda)
cil_u = (U['cil'] - U['loc']).normalized()
smer = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1))
print('[v2b] shoda se svet-uvod v %.2f s (snímek %d): poloha %.5f m, směr %.4f°, ohnisko %.3f vs %.3f, expozice %.3f' % (
    T_SHODA, f_shoda, (cam.location - (off + U['loc'])).length, math.degrees(smer.angle(cil_u)), cd.lens, U['lens'],
    sc.view_settings.exposure))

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
print('[v2b] snímky %d  %.1f s' % (N, time.time() - t0))
mp4 = os.path.join(A.vystup, NAZEV + '.mp4')
vf = 'noise=alls=4:allf=t,scale=out_range=tv,format=yuv420p'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(adr, 'f_%04d.jpg'), '-vf', vf,
                '-color_range', 'tv', '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p',
                '-movflags', '+faststart', '-an', mp4], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-sseof', '-0.2', '-i', mp4, '-update', '1', '-q:v', '2',
                mp4[:-4] + '.jpg'], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp4, '-vf', 'select=eq(n\\,0)', '-vframes', '1', '-q:v', '2',
                mp4[:-4] + '-zacatek.jpg'], check=True)
print('[v2b] hotovo', mp4, os.path.getsize(mp4) // 1000, 'kB')
