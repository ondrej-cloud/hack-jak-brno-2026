"""Danovy klipy příběhu v teplém vzhledu (kolo 7, noční fronta B, skupina 2). Danovy skripty se jen importují.

  "D:\\Tools\\blender-4.5.15\\blender.exe" -b --factory-startup -P podklady\\3d\\teply_pribeh.py -- --klip 2 [--final | --jen-snimky 180]

- Klip se spustí přes svůj main() se stejnou kamerou, délkou a fps; před renderem se přes teply_vzhled.py přepíše
  světlo, materiály (i figuríny: teplá matná keramika, uniforma tlumeně modrozelená) a render (EEVEE, raytracing).
- Výstupy (.mp4, .jpg, u klipu 5 .json) jdou do podklady/3d/teply/media/ pod stejnými názvy (prezentace/v3/media/ se nemění).
  Po finálu dostane klip jemné zrno (ffmpeg noise) a plakát (poslední snímek) se vezme až z klipu se zrnem.
"""
import bpy, sys, os, importlib, subprocess, shutil

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))
for p in (TADY, os.path.join(TADY, 'svet'), os.path.join(TADY, 'pribeh')):
    sys.path.insert(0, p)
import teply_vzhled as TV  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
klip = argv[argv.index('--klip') + 1]
VEN = os.path.join(TADY, 'teply', 'media')
MODULY = {'1': 'pribeh_1_prinasi', '2': 'pribeh_2_odnasi', '3': 'pribeh_3_papir', '4': 'pribeh_4_stanice',
          '5': 'pribeh_5_data'}
NAZVY = {'1': 'pribeh-1-prinasi', '2': 'pribeh-2-odnasi', '3': 'pribeh-3-papir', '4': 'pribeh-4-stanice',
         '5': 'pribeh-5-data'}
# vzhled podle místa: (slunce (azimut, elevace), síla, okna, ostatní, stěny, podlaha, žaluzie vytáhnout nad, expozice)
MISTO = {
    'jip': dict(slunce=(8.0, 20.0), sila=18.0, okna=0.06, ostatni=0.04, steny='salvej', podlaha='linoleum', vytahnout=1.95, expozice=0.45),
    'chodba': dict(slunce=(15.0, 30.0), sila=12.0, okna=0.08, ostatni=0.22, steny='krem', podlaha='linoleum', vytahnout=1.95, expozice=0.3),
    'jidelna': dict(slunce=(-32.0, 30.0), sila=14.0, okna=0.06, ostatni=0.06, steny='krem', podlaha='terrazzo', vytahnout=1.95, expozice=0.3),
}
MISTO_KLIPU = {'1': 'jip', '2': 'jip', '3': 'chodba', '4': 'jidelna', '5': 'jidelna'}
# teplá výplň za kamerou (W) a expozice podle klipu: cíl průměrný jas šedi 0,42–0,46, 90. percentil 0,62–0,75
# (změřeno na snímcích začátku, středu a konce každého klipu)
SVETLOST = {'1': (55.0, 0.75), '2': (60.0, 0.55), '3': (15.0, 0.3), '4': (30.0, 0.45), '5': (30.0, 0.45)}
# zbytek argumentů jde Danovu skriptu (bez --klip N); klip 5 ukládá do --media
dalsi = [x for i, x in enumerate(argv) if x != '--klip' and (i == 0 or argv[i - 1] != '--klip')]
if klip == '5':
    dalsi += ['--media', VEN]
sys.argv = [sys.argv[0], '--'] + dalsi

import pribeh_spolecne as ps  # noqa: E402
import svet  # noqa: E402
MEDIA0 = svet.MEDIA
for modul in (ps, svet):
    modul.MEDIA = VEN
os.makedirs(VEN, exist_ok=True)
M = importlib.import_module(MODULY[klip])
for k, v in list(vars(M).items()):              # výstupní cesty klipu z prezentace/v3/media do teply/media
    if isinstance(v, str) and v.startswith(MEDIA0):
        setattr(M, k, VEN + v[len(MEDIA0):])
        print('[teply] výstup', k, '->', getattr(M, k))

_hotovo = []


def teply():
    if _hotovo:
        return
    _hotovo.append(1)
    p = MISTO[MISTO_KLIPU[klip]]
    bpy.context.view_layer.update()
    TV.zaluzie_vytahnout(p['vytahnout'])
    TV.aplikuj(MISTO_KLIPU[klip], slunce=p['slunce'], sila=p['sila'], uhel=2.5, obloha=0.5, okna=p['okna'],
               ostatni=p['ostatni'], steny=p['steny'], podlaha=p['podlaha'], zaluzie=0.65, engine='EEVEE',
               vzorky=int(os.environ.get('TEPLY_VZORKY', '64')),
               expozice=float(os.environ.get('TEPLY_EXPOZICE', SVETLOST[klip][1])),
               vypln=float(os.environ.get('TEPLY_VYPLN', SVETLOST[klip][0])),
               procenta=bpy.context.scene.render.resolution_percentage)


def pred(fn):          # vzhled před renderem
    def w(*a, **k):
        teply()
        return fn(*a, **k)
    return w


def po(fn):            # vzhled po nastavení renderu klipu (to by ho jinak přepsalo)
    def w(*a, **k):
        r = fn(*a, **k)
        _hotovo.clear()
        teply()
        return r
    return w


for jm in ('render_snimky', 'render_anim'):
    if hasattr(M, jm):
        setattr(M, jm, pred(getattr(M, jm)))
for jm in ('nastav_render', 'render_nastaveni'):
    if hasattr(M, jm) and getattr(M, jm).__module__ == M.__name__:
        setattr(M, jm, po(getattr(M, jm)))
ps.render_still = pred(ps.render_still)

M.main()

# jemné zrno na finální klip, plakát (poslední snímek) až z klipu se zrnem
mp4 = os.path.join(VEN, NAZVY[klip] + '.mp4')
if '--final' in dalsi and os.path.exists(mp4):
    zrno = mp4[:-4] + '-zrno.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp4, '-vf', 'noise=alls=4:allf=t', '-c:v', 'libx264',
                    '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', zrno], check=True)
    os.replace(zrno, mp4)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-sseof', '-0.2', '-i', mp4, '-update', '1', '-q:v', '2',
                    mp4[:-4] + '.jpg'], check=True)
    print('[teply] zrno a plakát:', mp4, os.path.getsize(mp4) // 1000, 'kB')
