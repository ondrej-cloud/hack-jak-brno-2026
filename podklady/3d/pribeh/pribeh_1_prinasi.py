# -*- coding: utf-8 -*-
"""
Dosyta · příběh, klip 1 „pribeh-1-prinasi“ (slajd 1, 6,0 s).

Pokoj na JIP z Ondrova světa (svet.py se jen importuje přes pribeh_spolecne, nemění se). Sestra (hliněná figurína
v bílém) přinese pacientovi podnos s obědem (polévka, vepřová pečeně, brambory, kapusta, lísteček s čárovým kódem,
bez víka) a položí ho na stolek u lůžka. Pacient polosedí v lůžku a pootočí hlavu k jídlu, sestra se po položení
podívá na pacienta.

Kamera stojí vlevo před nohama lůžka (u okna) a dívá se přes lůžko k pravé stěně. Sestra jde od dveří, které má
za sebou, podél lůžka ke stolku. Kamera ji pomalu sleduje, otáčí se a najíždí na podnos a pacienta (ease in/out),
posledních 0,8 s stojí. Levá třetina obrazu (x < 640) zůstává klidná a světlá (bílá stěna, na začátku zavřené dveře,
na konci rozostřené čelo lůžka dole). Děj je vpravo.

Děj (30 fps, 180 snímků): 1–34 sestra nese podnos ke stolku (1.0 m/s), 31–99 pokládá (pustí 64, ruce dole 99),
pacient otáčí hlavu k podnosu 20–68, sestra se dívá na pacienta 72–104, kamera stojí od 156 do 180.

Spuštění (vždy přes frontu GPU, z kořene repa):
  node ../nastroje/gpu-fronta.mjs -- "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b \
       -P podklady/3d/pribeh/pribeh_1_prinasi.py -- --nahled      # poslední snímek -> podklady/3d/pribeh/nahled-1.jpg
  ... -- --animatik     # celý klip 960 x 540, málo vzorků -> vyroba/3d/pribeh/klip1/animatik.mp4
  ... -- --final        # celý klip 1920 x 1080 -> prezentace/v3/media/pribeh-1-prinasi.mp4 + .jpg + nahled-1.jpg
  ... -- --rozsah 1-60 (pak 61-120, 121-180): finál po dílech, ať fronta GPU mezi nimi pustí ostatní;
      díl s posledním snímkem klip rovnou složí, jinak -- --sloz (jen ffmpeg, bez renderu)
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
SEKUNDY = 6.0
N = int(round(SEKUNDY * FPS))            # 180 snímků

# ---------------------------------------------------------------- děj v čase (snímky scény, 1 = začátek klipu)
F_CHUZE = -36            # sestra vyšla od dveří už před začátkem klipu, na 1. snímku jde plnou rychlostí
CESTA = [(2.02, 1.34), (1.77, 0.52), (1.56, -0.15), ps.SESTRA_U_STOLKU[:2]]
MERITKO_CHUZE = 1.25     # plný podnos nese opatrně: akce i dráha 1.25x pomaleji (1.0 m/s, chodidla neklouzají)
MERITKO_POKLADANI = 1.15  # pokládání o kus klidnější
F_KAMERA_STOP = N - 24   # kamera dojede a posledních 0,8 s stojí

# kamera: (poloha, cíl, ohnisko mm) na začátku a na konci jízdy
KAMERA_START = ((-1.05, 1.75, 1.62), (1.40, 0.00, 1.06), 25.5)
KAMERA_KONEC = ((-0.66, 1.30, 1.70), (1.02, -0.36, 1.08), 32.0)
CLONA = 4.5              # jemná hloubka ostrosti (zaostřeno na podnos, čelo lůžka vpředu měkce rozostřené)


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
    uhlad_prikryvku(p)
    s = ps.sestra(kol, M)
    o = ps.obed(kol, None, M, 'plny', seed=1, nazev='podnos_obed_plny')
    v = ps.rychlost_chuze(s, 'nese_podnos') / MERITKO_CHUZE
    d = ps.Drah(CESTA, f0=F_CHUZE, rychlost=v, rotz_konec=ps.SESTRA_U_STOLKU[2])
    f_stop = int(round(d.f1))
    f_poklada = f_stop - 3
    f_pusti = f_poklada + int(round(29 * MERITKO_POKLADANI))   # poklada_vozik pouští podnos na 30. snímku akce
    ps.akce(s, [('nese_podnos', F_CHUZE, f_stop + 2), ('poklada_vozik', f_poklada)])
    zpomal_akce(s, {'nese_podnos': MERITKO_CHUZE, 'poklada_vozik': MERITKO_POKLADANI}, F_CHUZE, f_stop + 2)
    ps.zapec(s, F_CHUZE, N, poloha=d.poloha, podnos=o,
             nese=lambda f: 1 - ps.faze(f, f_pusti - 18, f_pusti),       # podnos dosedne na stolek
             ruce=lambda f: 1 - ps.faze(f, f_pusti + 1, f_pusti + 11),   # ruce se pustí
             polozeny=ps.mat_podnosu(*ps.PODNOS_STOLEK))
    hlava_pacienta(p, f_stop, N)
    pohled_sestry(s, kol, ps.OCI_PACIENTA + Vector((0.0, 0.05, 0.02)), f_pusti + 8, f_pusti + 40)
    nastav_kameru()
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, N
    print('[klip1] sestra dojde %d, pokládá od %d, pustí %d, ruce dole %d, kamera stojí od %d, konec %d'
          % (f_stop, f_poklada, f_pusti, f_poklada + int(round(59 * MERITKO_POKLADANI)), F_KAMERA_STOP, N))
    return dict(sv=sv, M=M, kol=kol, p=p, s=s, o=o, d=d, f_stop=f_stop, f_pusti=f_pusti)


def zpomal_akce(s, meritka, f0_cyklu, f1_cyklu):
    """Zpomalí pásy NLA z ps.akce (scale). Cyklický pás nese_podnos dostane repeat tak, aby končil na f1_cyklu."""
    for tr in s['rig'].animation_data.nla_tracks:
        for st in tr.strips:
            jm = tr.name.split('_', 1)[1]
            k = meritka.get(jm)
            if not k:
                continue
            a0, a1, cyklus = ps.AKCE[jm]
            st.scale = k
            if cyklus:
                st.repeat = max(0.1, (f1_cyklu - f0_cyklu + 1) / float((a1 - a0) * k))
            print('[klip1] pás %s %.0f..%.0f (scale %.2f)' % (tr.name, st.frame_start, st.frame_end, k))


def uhlad_prikryvku(p, c=0.955, sila=0.65, k=0.008):
    """Knihovní přikrývka má u nohou dva vysoké špičaté hrboly (pod ní nejsou žádné nohy, jen tvar přikrývky).
    Nad výškou holení c je hladce stlačíme (zůstanou dva nízké oblé hrbolky), jen v pásu nohou y -0.12 … 0.46."""
    ob = p.get('prikryvka')
    if ob is None:
        return
    bpy.context.view_layer.update()
    mw = ob.matrix_world
    inv = mw.inverted()
    for v in ob.data.vertices:
        w = mw @ v.co
        okno = ps.faze(w.y, -0.12, 0.0) * (1 - ps.faze(w.y, 0.36, 0.46))
        if okno <= 0:
            continue
        x = (w.z - c) / k
        e = k * (math.log1p(math.exp(x)) if x < 30 else x)     # hladké max(0, z - c)
        w.z -= sila * okno * e
        v.co = inv @ w
    ob.data.update()


def pohled_sestry(s, kol, bod, f_od, f_do, sila=0.75):
    """Po položení se sestra podívá na pacienta: Damped Track na kosti HLAVA k bodu u očí pacienta, vliv hladce 0 -> sila.
    Osa kosti, která míří dopředu (obličej), se zjistí z pózy, takže nezávisí na tom, jak je kostra postavená."""
    rig = s['rig']
    pb = rig.pose.bones.get('HLAVA')
    if pb is None:
        return
    e = bpy.data.objects.new(s['nazev'] + '_pohled', None)
    e.empty_display_size = 0.05
    kol.objects.link(e)
    e.location = bod
    sc = bpy.context.scene
    sc.frame_set(int(f_od))
    bpy.context.view_layer.update()
    m = (rig.matrix_world @ pb.matrix).to_3x3().normalized()
    vpred = (rig.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()   # figurína se dívá do -y
    osy = {'TRACK_X': m.col[0], 'TRACK_NEGATIVE_X': -m.col[0], 'TRACK_Y': m.col[1], 'TRACK_NEGATIVE_Y': -m.col[1],
           'TRACK_Z': m.col[2], 'TRACK_NEGATIVE_Z': -m.col[2]}
    osa = max(osy, key=lambda k: osy[k].normalized().dot(vpred))
    c = pb.constraints.new('DAMPED_TRACK')
    c.name = 'pohled'
    c.target = e
    c.track_axis = osa
    for f in range(int(f_od) - 2, N + 1):
        c.influence = sila * ps.faze(f, f_od, f_do)
        c.keyframe_insert('influence', frame=f)
    print('[klip1] pohled sestry osa %s (shoda %.2f), %d -> %d' % (osa, osy[osa].normalized().dot(vpred), f_od, f_do))


def hlava_pacienta(p, f_stop, f1):
    """Pacient leží a dívá se k oknu, jen nepatrně dýchá hlavou; když sestra dojde, pootočí hlavu k jídlu."""
    krk = p['krk']
    if krk is None:
        return
    r0 = Vector(krk.get('rot0', (0, 0, 0)))
    for f in range(1, int(f1) + 1):
        t = (f - 1) / 30.0
        w = ps.faze(f, f_stop - 14, f_stop + 34)          # otočení k podnosu, pomalé ease in/out
        klid = 1 - ps.faze(f, f1 - 36, f1 - 6)            # na konci dech doznívá, poslední snímky stojí úplně
        kyv = math.radians(1.2) * math.sin(t * 1.9) * klid
        krk.rotation_euler = (r0.x + kyv + math.radians(14.0) * w,              # +x = sklopí hlavu k podnosu
                              r0.y,
                              r0.z + math.radians(1.5) * math.sin(t * 0.8) * klid - math.radians(32.0) * w)  # -z = k +x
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


def render_snimky(adr, snimky=None, smazat=True):
    sc = bpy.context.scene
    os.makedirs(adr, exist_ok=True)
    t0 = time.time()
    if snimky:
        for f in snimky:
            sc.frame_set(f)
            sc.render.filepath = os.path.join(adr, 'f_%04d.jpg' % f)
            bpy.ops.render.render(write_still=True)
    else:
        if smazat:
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
                    '-frames:v', str(N), '-vf', 'scale=out_range=tv,format=yuv420p', '-color_range', 'tv',
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart', '-an', mp4], check=True)
    print('[klip1] video %s %d kB' % (mp4, os.path.getsize(mp4) // 1024))


def uloz_jpg(zdroj, cil, kvalita=90):
    """Kopie snímku jako JPEG s danou kvalitou (Blender Image.save; bez barevné správy, je to už sRGB snímek)."""
    img = bpy.data.images.load(zdroj)
    try:
        _ = img.pixels[0]            # načte obrazová data (jinak by save hledal data v cílovém souboru)
        img.file_format = 'JPEG'
        try:
            img.save(filepath=cil, quality=kvalita)
        except TypeError:            # starší Blender bez parametrů: aspoň uložit do cíle
            img.filepath_raw = cil
            img.save()
    finally:
        bpy.data.images.remove(img)
    print('[klip1] jpg', cil, os.path.getsize(cil) // 1024, 'kB')


def sloz_final(adr):
    """Z hotových snímků final/f_0001..f_N složí MEDIA/pribeh-1-prinasi.mp4, poslední snímek .jpg (q 90) a náhled."""
    chybi = [f for f in range(1, N + 1) if not os.path.exists(os.path.join(adr, 'f_%04d.jpg' % f))]
    if chybi:
        print('[klip1] chybí snímky', chybi[:10], '… celkem', len(chybi))
        return False
    ffmpeg_video(adr, os.path.join(MEDIA, NAZEV + '.mp4'), 20)
    posl = os.path.join(adr, 'f_%04d.jpg' % N)
    uloz_jpg(posl, os.path.join(MEDIA, NAZEV + '.jpg'), 90)
    ps.zmensi(posl, NAHLED, 960, 540, 90)
    print('[klip1] náhled', NAHLED)
    return True


def _volba(jm):
    return sys.argv[sys.argv.index(jm) + 1] if jm in sys.argv and sys.argv.index(jm) + 1 < len(sys.argv) else ''


def main():
    a = ps.argumenty()
    sc = bpy.context.scene
    rozsah = _volba('--rozsah')       # např. 1-60: jen část finálu (fronta GPU se mezi díly uvolní pro ostatní)
    if '--sloz' in sys.argv:          # jen složit video z hotových snímků (bez GPU)
        sloz_final(a.vystup or os.path.join(PRACE, 'final'))
        return
    if a.final or rozsah:
        vzorky, procenta = a.vzorky or 64, a.procenta or 100
    elif a.animatik:
        vzorky, procenta = a.vzorky or 12, a.procenta or 50
    else:
        vzorky, procenta = a.vzorky or 48, a.procenta or 100
    a.procenta = procenta
    postav(a, vzorky)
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
    if a.final or rozsah:
        adr = a.vystup or os.path.join(PRACE, 'final')
        sc.render.image_settings.quality = 95
        if rozsah:
            f0, f1 = [int(x) for x in rozsah.split('-')]
            sc.frame_start, sc.frame_end = max(1, f0), min(N, f1)
            render_snimky(adr, smazat=False)
            if sc.frame_end == N:
                sloz_final(adr)
        else:
            render_snimky(adr)
            sloz_final(adr)
        return
    # --nahled (výchozí): poslední snímek v plném rozlišení, zmenšený na 960 x 540
    cesta = os.path.join(PRACE, 'posledni-snimek.jpg')
    sc.render.image_settings.quality = 95
    ps.render_still(cesta, f=N)
    ps.zmensi(cesta, NAHLED, 960, 540, 90)
    print('[klip1] náhled', NAHLED)


if __name__ == '__main__':
    main()
