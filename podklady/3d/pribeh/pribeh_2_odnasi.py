# -*- coding: utf-8 -*-
"""
Dosyta · příběh · klip 2: pribeh-2-odnasi (slajd 1 -> 2), 6 s.

Po obědě na JIP: sestra (hliněná figurína v bílém) přijde ke stolku u lůžka, vezme podnos NEDOJEDENÝ
(pečeně celá, brambory napůl: ps.obed stav 'po_obede'), otočí se od pacienta a se dvěma kroky ho nese k nám.
Zastaví se a podívá se na talíř. Kamera z celku pomalu dojede na talíř v jejích rukou a na konci 1 s stojí
na záběru, kde je zbytek dobře čitelný. Levá třetina (x < 640) je klidná bílá stěna.

Spouštění (z kořene repa, vždy přes frontu GPU):
  node ../nastroje/gpu-fronta.mjs -- "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b \
       -P podklady/3d/pribeh/pribeh_2_odnasi.py -- --nahled      # poslední snímek -> podklady/3d/pribeh/nahled-2.jpg
                                               -- --animatik    # 960x540, málo vzorků -> vyroba/3d/pribeh/klip2/animatik.mp4
                                               -- --final       # 1920x1080 -> prezentace/v3/media/pribeh-2-odnasi.mp4 + .jpg
  další volby: --vzorky N, --procenta P, --jen-snimky 1,60,120 (stilly do vyroba/3d/pribeh/klip2/snimky/),
               --kandidati (poslední snímek z několika kamer), --blend (uloží .blend do klip2)
svet.py se jen importuje (přes pribeh_spolecne), nemění se.
"""
import bpy
import math
import os
import sys
import time
import shutil
import subprocess
from mathutils import Vector, Matrix

TU = os.path.dirname(os.path.abspath(__file__))
if TU not in sys.path:
    sys.path.insert(0, TU)
sys.dont_write_bytecode = True
import pribeh_spolecne as ps  # noqa: E402
import svet  # noqa: E402  (Ondrův svět, NEMĚNIT; pribeh_spolecne ho už přidal do sys.path)

NAZEV = 'pribeh-2-odnasi'
PRACE2 = os.path.join(ps.PRACE, 'klip2')
NAHLED = os.path.join(TU, 'nahled-2.jpg')
MEDIA_MP4 = os.path.join(ps.MEDIA, NAZEV + '.mp4')
MEDIA_JPG = os.path.join(ps.MEDIA, NAZEV + '.jpg')

# ---------------------------------------------------------------- časování (snímky, 30 fps)
N = 180                     # 6.0 s
F_CHUZE0 = -33              # příchod začal už před klipem, v 1. snímku sestra jde (plná rychlost)
KAM_OD, KAM_DO = 14, 150    # jízda kamery (ease in/out), pak 1 s stojí
KAM_STRED = (0.35, 1.75, 1.66)   # mezibod oblouku kamery (nad nohama lůžka)
SLEDOVANI = 0.8             # jak moc cíl kamery sleduje skutečný pohyb talíře (0 = vůbec, 1 = plně)
TALIR_V_PODNOSU = Vector((0.065, -0.004, 0.03))   # střed jídla na talíři v souřadnicích podnosu

# příchod: stejná trasa jako v klipu 1 (od dveří kolem nohou lůžka ke stolku)
CESTA_PRICHOD = [(2.05, 1.25), (1.72, 0.45), (1.55, -0.2), ps.SESTRA_U_STOLKU[:2]]
# odchod s podnosem: otočí se doprava (od pacienta k nohám lůžka) a udělá dva kroky k nám
CESTA_ODCHOD = [ps.SESTRA_U_STOLKU[:2], (1.47, -0.12), (1.5, 0.22)]

# kamera: začátek = celek pokoje (jako test modulu: vlevo klidná stěna), konec = talíř v rukou sestry zblízka
KAM0 = dict(loc=Vector((-0.95, 1.55, 1.6)), cil=Vector((1.42, -0.25, 0.98)), lens=27.0, fstop=8.0)
# konec se počítá od polohy talíře na posledním snímku (posun kamery a cíle ve světě)
KAM1 = dict(posun=Vector((-0.266, 0.653, 0.846)), cil_posun=Vector((0.139, 0.056, 0.0)), lens=40.0, fstop=3.5)

KANDIDATI = {
    'b2': dict(posun=Vector((-0.22, 0.54, 0.7)), cil_posun=Vector((0.13, 0.045, 0.0)), lens=41.0, fstop=3.2),
    'f': dict(posun=Vector((-0.266, 0.653, 0.846)), cil_posun=Vector((0.139, 0.056, 0.0)), lens=40.0, fstop=3.5),
    'g': dict(posun=Vector((-0.245, 0.6, 0.775)), cil_posun=Vector((0.135, 0.05, 0.0)), lens=40.0, fstop=3.4),
    'h': dict(posun=Vector((-0.33, 0.7, 0.75)), cil_posun=Vector((0.14, 0.066, 0.0)), lens=38.0, fstop=3.5),
}


def extra_volby():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return dict(kandidati='--kandidati' in argv, blend='--blend' in argv)


# ---------------------------------------------------------------- NLA: držení jednoho snímku akce
def pridej_drzeni(s, jm, f0, snimek, prolnuti=10):
    """Na vrch NLA přidá pás, který od f0 drží snímek 'snimek' akce jm (prolne se přes 'prolnuti' snímků)."""
    rig = s['rig']
    ad = rig.animation_data_create()
    a = s['akce'][jm]
    tr = ad.nla_tracks.new()
    tr.name = '%02d_drzi_%s' % (len(ad.nla_tracks), jm)
    st = tr.strips.new(jm + '_drz', int(f0), a)
    try:
        if a.slots and st.action_slot is None:
            st.action_slot = a.slots[0]
    except Exception:
        pass
    st.action_frame_start = snimek - 1
    st.action_frame_end = snimek
    st.scale = float(prolnuti + 2)
    st.use_auto_blend = False
    st.blend_in = float(prolnuti)
    st.blend_out = 0.0
    st.extrapolation = 'HOLD_FORWARD'
    return st


# ---------------------------------------------------------------- hlava sestry: pohled na talíř
def pohled_na_talir(s, f_od, f_do, uhel=18.0):
    """Sestra skloní hlavu k talíři: vazba Copy Rotation na kosti HLAVA (přičte se k akci), vliv 0 -> 1."""
    rig = s['rig']
    pb = rig.pose.bones.get('HLAVA')
    if pb is None:
        return None
    e = bpy.data.objects.new(s['nazev'] + '_hlava_sklon', None)
    e.empty_display_size = 0.05
    rig.users_collection[0].objects.link(e)
    e.rotation_mode = 'XYZ'
    e.rotation_euler = (math.radians(uhel), 0, 0)
    c = pb.constraints.new('COPY_ROTATION')
    c.name = 'sklon'
    c.target = e
    c.mix_mode = 'AFTER'
    c.owner_space = 'LOCAL'
    c.target_space = 'LOCAL'
    for f in range(int(f_od) - 1, int(f_do) + 2):
        c.influence = ps.faze(f, f_od, f_do)
        c.keyframe_insert('influence', frame=f)
    return c


# ---------------------------------------------------------------- pacient: pohled na sestru
def pacient_hlava(p, f0, f1, k_sestre, zpet, uhel=-16.0, kyv=2.0, otoc=3.0, perioda=210.0):
    """Jemný pohyb hlavy (jako ps.pacient_pohyb) + otočení k sestře (z<0 = k +x) a zase zpět, klíč každý 2. snímek."""
    krk = p['krk']
    if krk is None:
        return
    r0 = Vector(krk.get('rot0', (0, 0, 0)))
    for f in list(range(int(f0), int(f1) + 1, 2)) + [int(f1)]:
        t = (f - f0) / perioda * 2 * math.pi
        k = ps.faze(f, *k_sestre) - ps.faze(f, *zpet)
        krk.rotation_euler = (r0.x + math.radians(kyv) * math.sin(t * 0.7) * 0.6 + math.radians(-3.0) * k,
                              r0.y,
                              r0.z + math.radians(otoc) * math.sin(t) + math.radians(uhel) * k)
        krk.keyframe_insert('rotation_euler', frame=f)


# ---------------------------------------------------------------- stavba a děj
def postav(a, vzorky, procenta):
    sv = ps.postav_jip_pribeh(engine=a.engine, vzorky=vzorky, procenta=procenta)
    M, kol = sv['M'], sv['kol']
    p = ps.pacient(kol, M)
    s = ps.sestra(kol, M)
    v_bez = ps.rychlost_chuze(s, 'chuze')
    v_nese = ps.rychlost_chuze(s, 'nese_podnos')
    po = ps.obed(kol, None, M, 'po_obede', seed=3, nazev='podnos_po_obede')

    # 1) příchod bez podnosu (chuze), dojde na SESTRA_U_STOLKU čelem k pacientovi
    d1 = ps.Drah(CESTA_PRICHOD, f0=F_CHUZE0, rychlost=v_bez, rotz_konec=ps.SESTRA_U_STOLKU[2])
    f_stop = int(round(d1.f1))
    # 2) vezme podnos (bere_vozik: ruce dopředu ~15, chytí 30, přitáhne 45, nesoucí poloha 60)
    F_BERE = f_stop - 3
    f_chyt = F_BERE + 29
    # 3) otočí se od pacienta a udělá dva kroky s podnosem (nese_podnos), zastaví se
    d2 = ps.Drah(CESTA_ODCHOD, f0=F_BERE + 50, rychlost=v_nese, rozjezd=12, dojezd=18, rotz_konec=180.0)
    f_konec = int(round(d2.f1))
    ps.akce(s, [('chuze', F_CHUZE0, f_stop + 2), ('bere_vozik', F_BERE), ('nese_podnos', int(d2.f0), f_konec + 2)])
    pridej_drzeni(s, 'bere_vozik', f_konec - 12, 60, prolnuti=12)   # dojde a stojí v nesoucí poloze
    # otočka od pacienta: pomalejší než ve výchozí Drah (~0.9 s), začne chvilku před prvním krokem
    ot0, ot1 = d2.f0 - 6, d2.f0 + 21

    def poloha(f):
        if f < ot0:
            return d1.poloha(f)
        x, y, rz = d2.poloha(f)
        rz0 = ps.SESTRA_U_STOLKU[2]
        while rz - rz0 > 180:
            rz -= 360
        while rz - rz0 < -180:
            rz += 360
        return x, y, rz0 + (rz - rz0) * ps.faze(f, ot0, ot1)

    ps.zapec(s, 1, N, poloha=poloha, podnos=po,
             nese=lambda f: ps.faze(f, f_chyt, f_chyt + 15),       # zvedne ze stolku
             ruce=lambda f: ps.faze(f, f_chyt - 12, f_chyt - 1),   # ruce dosednou na boky podnosu
             polozeny=ps.mat_podnosu(*ps.PODNOS_STOLEK))
    pohled_na_talir(s, f_konec - 14, f_konec + 10, uhel=16.0)
    # pacient: jemný pohyb hlavy, když sestra přijde, podívá se na ni, když odchází, vrátí pohled k oknu
    pacient_hlava(p, 1, N, k_sestre=(f_stop - 14, f_stop + 12), zpet=(ot0 + 6, ot1 + 24))
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, N
    print('[klip2] příchod do %d, bere od %d (chytí %d), odchod %d-%d, konec %d' % (f_stop, F_BERE, f_chyt, int(d2.f0),
                                                                                 f_konec, N))
    return dict(sv=sv, M=M, kol=kol, p=p, s=s, po=po, f_stop=f_stop, f_chyt=f_chyt, f_konec=f_konec, d1=d1, d2=d2)


def poloha_talire(scena):
    """Poloha jídla na talíři ve světě pro každý snímek 1..N (z kořene podnosu)."""
    sc = bpy.context.scene
    pk = scena['po']['koren']
    body = {}
    for f in range(1, N + 1):
        sc.frame_set(f)
        body[f] = pk.matrix_world @ TALIR_V_PODNOSU
    return body


def vyhlad(body, sigma=8.0):
    """Gaussovsky vyhlazená dráha bodu (snímky 1..N, na krajích se drží krajní poloha)."""
    r = int(3 * sigma)
    vah = [math.exp(-0.5 * (k / sigma) ** 2) for k in range(-r, r + 1)]
    suma = sum(vah)
    out = {}
    for f in body:
        s = Vector((0, 0, 0))
        for k, w in zip(range(-r, r + 1), vah):
            s += body[min(max(f + k, 1), N)] * w
        out[f] = s / suma
    return out


def nastav_kameru(scena, kam1=None):
    """Klíč kamery na každý snímek: z celku (KAM0) pomalý ease in/out na talíř v rukou (KAM1), pak stojí.
    Cíl kamery sleduje vyhlazenou dráhu talíře (odchylku od přímého přechodu), takže podnos nikdy neuteče k okraji."""
    kam1 = kam1 or KAM1
    body = poloha_talire(scena)
    hlad = vyhlad(body, 8.0)
    zac, konec = body[1], body[N]
    C1 = konec + kam1['posun']
    T1 = konec + kam1['cil_posun']
    cam = svet.kamera_obj()
    cd = cam.data
    cd.sensor_width = 36
    cd.dof.use_dof = True
    cam.animation_data_clear()
    cd.animation_data_clear()
    # mezibod oblouku: kamera jde přes nohy lůžka, ne skrz sestru
    stred = Vector(KAM_STRED)
    for f in range(1, N + 1):
        w = ps.faze(f, KAM_OD, KAM_DO)
        # kvadratický Bézier poloha (hladká fáze ease in/out)
        loc = (1 - w) ** 2 * KAM0['loc'] + 2 * (1 - w) * w * stred + w * w * C1
        wc = ps.faze(f, KAM_OD, KAM_DO - 6)
        # cíl: přímý přechod + odchylka skutečného talíře od přímého přechodu jeho polohy
        cil = KAM0['cil'].lerp(T1, wc) + (hlad[f] - zac.lerp(konec, wc)) * SLEDOVANI
        svet.umisti_kameru(cam, loc, cil)
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
        cd.lens = KAM0['lens'] + (kam1['lens'] - KAM0['lens']) * w
        cd.keyframe_insert('lens', frame=f)
        # ostří na talíř (na začátku na stolek s podnosem), clona se otvírá s nájezdem
        cd.dof.focus_distance = (hlad[f] - loc).length
        cd.dof.keyframe_insert('focus_distance', frame=f)
        cd.dof.aperture_fstop = KAM0['fstop'] + (kam1['fstop'] - KAM0['fstop']) * w
        cd.dof.keyframe_insert('aperture_fstop', frame=f)
    return cam


def body_v_obraze(scena, f):
    """Kde je v obraze talíř a sestra (px plochy 1920x1080) na snímku f (kontrola kompozice)."""
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    sc.frame_set(f)
    bpy.context.view_layer.update()
    cam = sc.camera
    pk = scena['po']['koren']
    vys = {}
    for jm, b in (('talir', pk.matrix_world @ TALIR_V_PODNOSU),
                  ('podnos_roh_L', pk.matrix_world @ Vector((0.235, 0.175, 0.02))),
                  ('podnos_roh_R', pk.matrix_world @ Vector((0.235, -0.175, 0.02))),
                  ('hlava_sestry', scena['s']['rig'].matrix_world @ Vector((0, 0, 1.6)))):
        pr = world_to_camera_view(sc, cam, b)
        vys[jm] = (int(round(pr.x * 1920)), int(round((1 - pr.y) * 1080)), round(pr.z, 2))
    return vys


# ---------------------------------------------------------------- render
def ff():
    return shutil.which('ffmpeg')


def render_snimky(adr, kvalita=92):
    sc = bpy.context.scene
    shutil.rmtree(adr, ignore_errors=True)
    os.makedirs(adr, exist_ok=True)
    sc.render.filepath = os.path.join(adr, 'f_####')
    sc.render.image_settings.quality = kvalita
    t0 = time.time()
    bpy.ops.render.render(animation=True)
    print('[klip2] snímky %d za %.1f s -> %s' % (N, time.time() - t0, adr))


def main():
    a = ps.argumenty()
    x = extra_volby()
    os.makedirs(PRACE2, exist_ok=True)
    if a.final:
        vzorky, procenta = a.vzorky or 96, a.procenta or 100
    elif a.animatik:
        vzorky, procenta = a.vzorky or 12, a.procenta or 50
    else:
        vzorky, procenta = a.vzorky or 64, a.procenta or 100
    t0 = time.time()
    scena = postav(a, vzorky, procenta)
    print('[klip2] stavba %.1f s' % (time.time() - t0))
    sc = bpy.context.scene

    if x['kandidati']:
        adr = os.path.join(PRACE2, 'kandidati')
        os.makedirs(adr, exist_ok=True)
        sc.render.resolution_percentage = a.procenta or 50
        for jm, k in KANDIDATI.items():
            nastav_kameru(scena, k)
            print('[klip2] kandidát', jm, body_v_obraze(scena, N))
            ps.render_still(os.path.join(adr, 'kandidat-%s.jpg' % jm), f=N)
        return

    nastav_kameru(scena)
    for f in (1, 40, 90, N):
        print('[klip2] body f%03d' % f, body_v_obraze(scena, f))
    if x['blend']:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(PRACE2, 'klip2.blend'))

    if a.jen_snimky:
        adr = os.path.join(PRACE2, 'snimky')
        os.makedirs(adr, exist_ok=True)
        for f in [int(v) for v in a.jen_snimky.split(',')]:
            ps.render_still(os.path.join(adr, 'f%03d.jpg' % f), f=f)
        return

    if a.animatik:
        adr = os.path.join(PRACE2, 'animatik_snimky')
        render_snimky(adr, kvalita=88)
        mp4 = os.path.join(PRACE2, 'animatik.mp4')
        ps.sloz_video(adr, mp4, jpg=os.path.join(PRACE2, 'animatik-posledni.jpg'), crf=23)
        return

    if a.final:
        adr = a.vystup or os.path.join(PRACE2, 'final_snimky')
        render_snimky(adr, kvalita=95)
        ps.sloz_video(adr, MEDIA_MP4, jpg=MEDIA_JPG, nahled=NAHLED, crf=20)
        print('[klip2] hotovo', MEDIA_MP4, os.path.getsize(MEDIA_MP4) // 1024, 'kB')
        return

    # --nahled (výchozí): poslední snímek v plném rozlišení -> náhled 960x540
    cesta = os.path.join(PRACE2, 'nahled-posledni.jpg')
    ps.render_still(cesta, f=N)
    if ff():
        subprocess.run([ff(), '-y', '-loglevel', 'error', '-i', cesta, '-vf', 'scale=960:540:flags=lanczos', '-q:v', '2',
                        NAHLED], check=True)
    else:
        ps.zmensi(cesta, NAHLED)
    print('[klip2] náhled', NAHLED)


if __name__ == '__main__':
    main()
