"""Ondrovy klipy světa v teplém vzhledu (kolo 7, noční fronta B, skupina 3). svet/svet.py se jen importuje.

  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\teply_svet.py -- --animace uvod [--jen-snimky 1,210]

- Stejné kamery, délky a fps jako svet.py (render_animace), vzhled z teply_vzhled.py, EEVEE s raytracingem.
- Výstup do podklady/3d/teply/svet/ pod stejnými názvy (svet-uvod.mp4, .jpg, -zacatek.jpg, svet-konec…, svet-stanice… + .json),
  prezentace/v3/media/ se nemění. Klip dostane jemné zrno a plakáty se vytáhnou až z klipu se zrnem.
"""
import bpy, sys, os, subprocess, argparse
from types import SimpleNamespace
from mathutils import Vector

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))
for p in (TADY, os.path.join(TADY, 'svet')):
    sys.path.insert(0, p)
import teply_vzhled as TV  # noqa: E402
import svet as S  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--animace', required=True, choices=['uvod', 'konec', 'stanice'])
ap.add_argument('--jen-snimky', default='')
ap.add_argument('--vzorky', type=int, default=64)
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--vystup', default=os.path.join(TADY, 'teply', 'svet'))
A = ap.parse_args(argv)

MISTO = {'uvod': 'jip', 'konec': 'jip', 'stanice': 'jidelna'}
VZHLED = {
    'jip': dict(slunce=(8.0, 20.0), sila=18.0, okna=0.06, ostatni=0.04, steny='salvej', podlaha='linoleum', vytahnout=1.95),
    'jidelna': dict(slunce=(-32.0, 30.0), sila=14.0, okna=0.06, ostatni=0.06, steny='krem', podlaha='terrazzo', vytahnout=1.95),
}
# teplá výplň za kamerou (W) a expozice podle klipu: cíl průměrný jas šedi 0,42–0,46, 90. percentil 0,62–0,75
SVETLOST = {'uvod': (10.0, 0.55), 'konec': (55.0, 0.75), 'stanice': (30.0, 0.45)}
# úvod: pohled z pokoje sklouzne na bílý stolek přes lůžko, expozice ho plynule doprovodí (jako oko, které se přizpůsobí)
EXPOZICE_UVOD_KONEC = float(os.environ.get('TEPLY_EXPOZICE_KONEC', '0.05'))
an = A.animace
args = SimpleNamespace(engine='EEVEE', rozliseni='1920x1080', procenta=A.procenta, vzorky=A.vzorky, vzorky_video=A.vzorky,
                       vystup=A.vystup, snimky='', jen_snimky=A.jen_snimky)
os.makedirs(A.vystup, exist_ok=True)
koreny = S.postav_svet()
S.nastav_pozadi()
S.nastav_render(args, args.vzorky_video)
p = dict(VZHLED[MISTO[an]])
p['vypln'] = float(os.environ.get('TEPLY_VYPLN', SVETLOST[an][0]))
p['expozice'] = float(os.environ.get('TEPLY_EXPOZICE', SVETLOST[an][1]))
bpy.context.view_layer.update()
S.kamera_obj()                     # kamera záběru dřív, ať se k ní připne teplá výplň
TV.zaluzie_vytahnout(p['vytahnout'])
TV.aplikuj(MISTO[an], slunce=p['slunce'], sila=p['sila'], uhel=2.5, obloha=0.5, okna=p['okna'], ostatni=p['ostatni'],
           steny=p['steny'], podlaha=p['podlaha'], zaluzie=0.65, engine='EEVEE', vzorky=A.vzorky,
           expozice=p['expozice'], procenta=A.procenta, vypln=p['vypln'])
a = S.ANIMACE[an]
if an == 'uvod':
    fce_uvod = a['fce']

    def fce_u(t, _f=fce_uvod):    # stejná kamera, jen klíče expozice podle toho, jak bílý stolek plní záběr (3,0–6,5 s)
        d = dict(_f(t))
        d['expozice'] = p['expozice'] + (EXPOZICE_UVOD_KONEC - p['expozice']) * S.faze(t, 3.0, 6.5)
        return d
    a['fce'] = fce_u
if an == 'konec':
    # Ondrovo teple_svetlo by vyměnilo svět a světla; z něj zůstane jen bílá vnější strana stěny s okny
    def priprava():
        fas = S.MAT.get('fasada')
        for ob in bpy.data.objects:
            if fas and ob.type == 'MESH' and ob.name.startswith('stena_zadni') and ob.parent and ob.parent.name == 'JIP_pokoj':
                ob.data.materials[0] = fas
    a['priprava'] = priprava
    fce0 = a['fce']

    def fce(t, _f=fce0):          # Ondrovy klíče expozice (uvnitř -0,2, venku 0) posunout o kalibraci vzhledu
        d = dict(_f(t))
        if 'expozice' in d:
            d['expozice'] += p['expozice'] + 0.2
        return d
    a['fce'] = fce
S.render_animace(an, koreny, args)

# jemné zrno, plakáty až z klipu se zrnem
mp4 = os.path.join(A.vystup, 'svet-%s.mp4' % an)
if not A.jen_snimky and os.path.exists(mp4):
    zrno = mp4[:-4] + '-zrno.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp4, '-vf', 'noise=alls=4:allf=t', '-c:v', 'libx264', '-crf', '20',
                    '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', zrno], check=True)
    os.replace(zrno, mp4)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-sseof', '-0.2', '-i', mp4, '-update', '1', '-q:v', '3',
                    mp4[:-4] + '.jpg'], check=True)
    if a.get('zacatek'):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp4, '-vf', 'select=eq(n\\,0)', '-vframes', '1', '-q:v', '3',
                        mp4[:-4] + '-zacatek.jpg'], check=True)
    print('[teply] zrno a plakáty:', mp4, os.path.getsize(mp4) // 1000, 'kB')
