# -*- coding: utf-8 -*-
"""
Dosyta · příběh, klip 1 „pribeh-1-prinasi“ (slajd 1, 6,4 s).

Pokoj na JIP z Ondrova světa (svet.py se jen importuje přes pribeh_spolecne, nemění se). Sestra (hliněná figurína
v bílém) přinese pacientovi podnos s obědem (polévka, vepřová pečeně, brambory, kapusta, lísteček s čárovým kódem,
bez víka) a položí ho na stolek u lůžka. Pacient polosedí v lůžku, jen pootočí hlavu k jídlu. Kamera stojí za hlavou
lůžka vlevo, dívá se k oknům a ke dveřím. Sestra jde od dveří (vzadu uprostřed) k divákovi, celý děj je vpravo,
levá třetina obrazu (x < 640) zůstává klidná a světlá (okno, stěna, podlaha). Kamera pomalu najíždí na podnos
a pacienta, posledních 0,8 s stojí.

Spuštění (vždy přes frontu GPU, z kořene repa):
  node ../nastroje/gpu-fronta.mjs -- "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b \
       -P podklady/3d/pribeh/pribeh_1_prinasi.py -- --nahled      # poslední snímek -> podklady/3d/pribeh/nahled-1.jpg
  ... -- --animatik     # celý klip 960 x 540, málo vzorků -> vyroba/3d/pribeh/klip1/animatik.mp4
  ... -- --final        # celý klip 1920 x 1080 -> prezentace/v3/media/pribeh-1-prinasi.mp4 + .jpg + nahled-1.jpg
Další volby: --jen-snimky 1,60,192 (jen tyto snímky do vyroba/3d/pribeh/klip1/snimky), --vzorky N, --procenta P,
--engine CYCLES, --vystup ADRESAR (pracovní snímky), --blend (uloží scénu do vyroba/3d/pribeh/klip1/klip1.blend).
"""
import bpy
import math
import os
import sys
import time
import shutil
import subprocess
from mathutils import Vector, Euler

TU = os.path.dirname(os.path.abspath(__file__))
if TU not in sys.path:
    sys.path.insert(0, TU)
sys.dont_write_bytecode = True
import pribeh_spolecne as ps  # noqa: E402
import svet  # noqa: E402  (Ondrův svět, NEMĚNIT)

NAZEV = 'pribeh-1-prinasi'
PRACE = os.path.join(ps.PRACE, 'klip1')
NAHLED = os.path.join(TU, 'nahled-1.jpg')
MEDIA = ps.MEDIA

FPS = 30
SEKUNDY = 6.4
N = int(round(SEKUNDY * FPS))            # 192 snímků

# ---------------------------------------------------------------- děj v čase (snímky scény, 1 = začátek klipu)
F_CHUZE = -14            # sestra vyšla od dveří už před začátkem klipu, na 1. snímku jde plnou rychlostí
CESTA = [(2.02, 1.34), (1.77, 0.52), (1.56, -0.15), ps.SESTRA_U_STOLKU[:2]]
F_KAMERA_STOP = N - 24   # kamera dojede a posledních 0,8 s stojí

# kamera: (poloha, cíl, ohnisko mm) na začátku a na konci jízdy
KAMERA_START = ((-1.05, 1.75, 1.62), (1.72, 0.48, 1.05), 26.0)
KAMERA_KONEC = ((-0.80, 1.40, 1.64), (1.22, -0.45, 0.99), 29.5)
CLONA = 5.6              # jemná hloubka ostrosti (zaostřeno na podnos)


def hladce(t):
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)


def kamera_v_case(f):
    """Pomalý nájezd: plynulý rozjezd i dojezd (smootherstep), od F_KAMERA_STOP stojí."""
    w = hladce((f - 1) / float(F_KAMERA_STOP - 1))
    (l0, c0, z0), (l1, c1, z1) = KAMERA_START, KAMERA_KONEC
    loc = Vector(l0).lerp(Vector(l1), w)
    cil = Vector(c0).lerp(Vector(c1), w)
    return loc, cil, z0 + (z1 - z0) * w


def postav(a, vzorky):
    sv = ps.postav_jip_pribeh(engine=a.engine, vzorky=vzorky, procenta=a.procenta or 100)
    M, kol = sv['M'], sv['kol']
    p = ps.pacient(kol, M, 'PACIENT')
    s = ps.sestra(kol, M)
    o = ps.obed(kol, None, M, 'plny', seed=1, nazev='podnos_obed_plny')
    v = ps.rychlost_chuze(s, 'nese_podnos')
    d = ps.Drah(CESTA, f0=F_CHUZE, rychlost=v, rotz_konec=ps.SESTRA_U_STOLKU[2])
    f_stop = int(round(d.f1))
    f_poklada = f_stop - 3
    f_pusti = f_poklada + 29              # poklada_vozik pouští podnos na 30. snímku akce
    ps.akce(s, [('nese_podnos', F_CHUZE, f_stop + 2), ('poklada_vozik', f_poklada)])
    ps.zapec(s, F_CHUZE, N, poloha=d.poloha, podnos=o,
             nese=lambda f: 1 - ps.faze(f, f_pusti - 16, f_pusti),       # podnos dosedne na stolek
             ruce=lambda f: 1 - ps.faze(f, f_pusti + 1, f_pusti + 9),    # ruce se pustí
             polozeny=ps.mat_podnosu(*ps.PODNOS_STOLEK))
    hlava_pacienta(p, f_stop, N)
    nastav_kameru()
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, N
    print('[klip1] sestra dojde %d, pokládá od %d, pustí %d, ruce dole %d, kamera stojí od %d, konec %d'
          % (f_stop, f_poklada, f_pusti, f_poklada + 59, F_KAMERA_STOP, N))
    return dict(sv=sv, M=M, kol=kol, p=p, s=s, o=o, d=d, f_stop=f_stop, f_pusti=f_pusti)


def hlava_pacienta(p, f_stop, f1):
    """Pacient leží a dívá se k oknu, jen nepatrně dýchá hlavou; když sestra dojde, pootočí hlavu k jídlu."""
    krk = p['krk']
    if krk is None:
        return
    r0 = Vector(krk.get('rot0', (0, 0, 0)))
    for f in range(1, int(f1) + 1):
        t = (f - 1) / 30.0
        w = ps.faze(f, f_stop - 14, f_stop + 34)          # otočení k podnosu, pomalé ease in/out
        kyv = math.radians(1.2) * math.sin(t * 1.9)
        krk.rotation_euler = (r0.x + kyv + math.radians(9.0) * w,
                              r0.y,
                              r0.z + math.radians(1.5) * math.sin(t * 0.8) - math.radians(20.0) * w)
        krk.keyframe_insert('rotation_euler', frame=f)


def nastav_kameru():
    cam = svet.kamera_obj()
    cd = cam.data
    cd.sensor_width = 36
    cam.animation_data_clear()
    cd.animation_data_clear()
    cd.dof.use_dof = CLONA > 0
    tal = Vector(ps.PODNOS_STOLEK[0]) + Vector((-0.06, 0.0, 0.03))
    for f in range(1, N + 1):
        loc, cil, lens = kamera_v_case(f)
        svet.umisti_kameru(cam, loc, cil)
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
        cd.lens = lens
        cd.keyframe_insert('lens', frame=f)
        if CLONA > 0:
            cd.dof.aperture_fstop = CLONA
            cd.dof.focus_distance = (tal - loc).length
            cd.dof.keyframe_insert('focus_distance', frame=f)
    return cam


def render_snimky(adr, snimky=None):
    sc = bpy.context.scene
    os.makedirs(adr, exist_ok=True)
    t0 = time.time()
    if snimky:
        for f in snimky:
            sc.frame_set(f)
            sc.render.filepath = os.path.join(adr, 'f_%04d.jpg' % f)
            bpy.ops.render.render(write_still=True)
    else:
        for x in os.listdir(adr):
            if x.startswith('f_') and x.endswith('.jpg'):
                os.remove(os.path.join(adr, x))
        sc.render.filepath = os.path.join(adr, 'f_####')
        bpy.ops.render.render(animation=True)
    print('[klip1] snímky do %s za %.1f s' % (adr, time.time() - t0))


def ffmpeg_video(adr, mp4, crf):
    ff = shutil.which('ffmpeg')
    os.makedirs(os.path.dirname(mp4), exist_ok=True)
    subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(adr, 'f_%04d.jpg'),
                    '-vf', 'scale=out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:v', 'libx264',
                    '-preset', 'slow', '-crf', str(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4],
                   check=True)
    print('[klip1] video %s %d kB' % (mp4, os.path.getsize(mp4) // 1024))


def main():
    a = ps.argumenty()
    sc = bpy.context.scene
    if a.final:
        vzorky, procenta = a.vzorky or 64, a.procenta or 100
    elif a.animatik:
        vzorky, procenta = a.vzorky or 12, a.procenta or 50
    else:
        vzorky, procenta = a.vzorky or 48, a.procenta or 100
    a.procenta = procenta
    st = postav(a, vzorky)
    os.makedirs(PRACE, exist_ok=True)
    if '--blend' in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(PRACE, 'klip1.blend'))
    if a.jen_snimky:
        render_snimky(a.vystup or os.path.join(PRACE, 'snimky'), [int(x) for x in a.jen_snimky.split(',')])
        return
    if a.animatik:
        adr = a.vystup or os.path.join(PRACE, 'animatik')
        render_snimky(adr)
        ffmpeg_video(adr, os.path.join(PRACE, 'animatik.mp4'), 23)
        return
    if a.final:
        adr = a.vystup or os.path.join(PRACE, 'final')
        render_snimky(adr)
        mp4 = os.path.join(MEDIA, NAZEV + '.mp4')
        ffmpeg_video(adr, mp4, 20)
        posl = os.path.join(adr, 'f_%04d.jpg' % N)
        ff = shutil.which('ffmpeg')
        subprocess.run([ff, '-y', '-loglevel', 'error', '-i', posl, '-q:v', '2', os.path.join(MEDIA, NAZEV + '.jpg')], check=True)
        subprocess.run([ff, '-y', '-loglevel', 'error', '-i', posl, '-vf', 'scale=960:540', '-q:v', '3', NAHLED], check=True)
        return
    # --nahled (výchozí): poslední snímek v plném rozlišení, zmenšený na 960 x 540
    cesta = os.path.join(PRACE, 'posledni-snimek.jpg')
    sc.render.image_settings.quality = 95
    ps.render_still(cesta, f=N)
    ff = shutil.which('ffmpeg')
    subprocess.run([ff, '-y', '-loglevel', 'error', '-i', cesta, '-vf', 'scale=960:540', '-q:v', '3', NAHLED], check=True)
    print('[klip1] náhled', NAHLED)


if __name__ == '__main__':
    main()
