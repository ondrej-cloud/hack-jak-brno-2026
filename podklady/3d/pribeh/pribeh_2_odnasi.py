# -*- coding: utf-8 -*-
"""
Dosyta · příběh · klip 2: pribeh-2-odnasi (slajd 1 -> 2), 6 s.

Po obědě na JIP: sestra (hliněná figurína v bílém) dojde posledním krokem ke stolku u lůžka, vezme podnos
NEDOJEDENÝ (pečeně celá, brambory napůl: ps.obed stav 'po_obede'), otočí se od pacienta a se dvěma kroky ho nese
k nám. Zastaví se s podnosem před sebou. Kamera z vysokého celku pokoje od oken (jiný úhel i výška než konec klipu 1,
aby střih 1 -> 2 nebyl skok na místě) pomalu sjede a dojede na talíř v jejích rukou a na konci 1 s stojí na záběru,
kde je zbytek dobře čitelný. Levá třetina (x < 640) je po celou dobu klidná bílá stěna a podlaha.
Přikrývka pacienta je uhlazená stejně jako v klipu 1 (uhlad_prikryvku, kopie z pribeh_1_prinasi.py).

Spouštění z kořene repa (Blender: Mac /opt/homebrew/bin/blender,
Windows "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"):
  blender -b -P podklady/3d/pribeh/pribeh_2_odnasi.py -- --nahled    # poslední snímek -> podklady/3d/pribeh/nahled-2.jpg
                                                       -- --animatik  # 960x540, málo vzorků -> _prace/pribeh-2-odnasi/animatik.mp4
                                                       -- --final     # 1920x1080 -> prezentace/v3/media/pribeh-2-odnasi.mp4 + .jpg
                                                       -- --blend     # scéna s dějem -> podklady/3d/pribeh/sceny/pribeh-2-odnasi.blend
                                                       -- --rozsah 1-60 (pak 61-120, 121-180): finál po dílech; díl
                                                          s posledním snímkem klip složí
                                                       -- --sloz      # jen složí video a jpg z hotových snímků finálu
  další volby: --blend CESTA, --prace ADRESAR (výchozí podklady/3d/pribeh/_prace/pribeh-2-odnasi), --vzorky N, --procenta P,
               --jen-snimky 1,60,120 (stilly do _prace/.../snimky/), --kandidati (poslední snímek z několika kamer),
               --zacatky [A,B,…] (úvodní záběry ze ZACATKY), --chuze0 N (začátek příchodu)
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
PRACE2 = ps.prace(NAZEV)         # přepíše --prace
NAHLED = os.path.join(TU, 'nahled-2.jpg')
MEDIA_MP4 = os.path.join(ps.MEDIA, NAZEV + '.mp4')
MEDIA_JPG = os.path.join(ps.MEDIA, NAZEV + '.jpg')

# ---------------------------------------------------------------- časování (snímky, 30 fps)
N = 180                     # 6.0 s
F_CHUZE0 = -45              # příchod začal už před klipem, v 1. snímku sestra dělá poslední krok ke stolku
KAM_OD, KAM_DO = 14, 150    # jízda kamery (ease in/out), pak 1 s stojí
KAM_STRED = (0.80, 1.95, 2.15)   # mezibod oblouku kamery (za nohama lůžka, mírně výš a dál od sestry)
SLEDOVANI = 0.8             # jak moc cíl kamery sleduje skutečný pohyb talíře (0 = vůbec, 1 = plně)
# při nájezdu (asi 70–146) míří kamera o pár cm níž k talíři, aby hrudník sestry odešel z horního okraje dřív;
# od 146 je odchylka nulová, takže konec (150–180) je přesně stejný
CIL_NIZ, CIL_NIZ_OD, CIL_NIZ_DO = 0.06, (70, 100), (118, 146)
TALIR_V_PODNOSU = Vector((0.065, -0.004, 0.03))   # střed jídla na talíři v souřadnicích podnosu

# příchod: stejná trasa jako v klipu 1 (od dveří kolem nohou lůžka ke stolku)
CESTA_PRICHOD = [(2.05, 1.25), (1.72, 0.45), (1.55, -0.2), ps.SESTRA_U_STOLKU[:2]]
# odchod s podnosem: otočí se doprava (od pacienta k nohám lůžka) a udělá dva kroky k nám
CESTA_ODCHOD = [ps.SESTRA_U_STOLKU[:2], (1.47, -0.12), (1.5, 0.22)]

# kamera: začátek = vysoký celek pokoje od oken (jiný úhel i výška než konec klipu 1, ať střih není skok na místě:
# o ~35° víc od nohou lůžka a o 0,5 m výš; sestra je proti infuznímu stojanu a podlaze, vlevo klidná stěna),
# konec = talíř v rukou sestry zblízka
KAM0 = dict(loc=Vector((0.50, 2.50, 2.25)), cil=Vector((1.23, -0.50, 1.02)), lens=30.0, fstop=8.0)
# dřívější začátek (do 28. 11. 19:30): celek zleva od nohou lůžka, skoro stejný úhel jako konec klipu 1
KAM0_PUVODNI = dict(loc=Vector((-0.95, 1.55, 1.6)), cil=Vector((1.42, -0.25, 0.98)), lens=27.0, fstop=8.0)
# konec se počítá od polohy talíře na posledním snímku (posun kamery a cíle ve světě)
KAM1 = dict(posun=Vector((-0.266, 0.653, 0.846)), cil_posun=Vector((0.139, 0.056, 0.0)), lens=40.0, fstop=3.5)

KANDIDATI = {
    'b2': dict(posun=Vector((-0.22, 0.54, 0.7)), cil_posun=Vector((0.13, 0.045, 0.0)), lens=41.0, fstop=3.2),
    'f': dict(posun=Vector((-0.266, 0.653, 0.846)), cil_posun=Vector((0.139, 0.056, 0.0)), lens=40.0, fstop=3.5),
    'g': dict(posun=Vector((-0.245, 0.6, 0.775)), cil_posun=Vector((0.135, 0.05, 0.0)), lens=40.0, fstop=3.4),
    'h': dict(posun=Vector((-0.33, 0.7, 0.75)), cil_posun=Vector((0.14, 0.066, 0.0)), lens=38.0, fstop=3.5),
}


# zkoušky úvodního záběru (--zacatky): poloha, cíl, ohnisko, clona a mezibod oblouku kamery
ZACATKY = {
    'A': (dict(loc=Vector((0.55, 1.15, 1.42)), cil=Vector((1.22, -0.45, 1.05)), lens=35.0, fstop=5.6), (0.85, 1.35, 1.7)),
    'B': (dict(loc=Vector((0.30, 1.30, 1.50)), cil=Vector((1.28, -0.50, 1.05)), lens=38.0, fstop=5.6), (0.75, 1.45, 1.75)),
    'C': (dict(loc=Vector((0.70, 0.95, 1.45)), cil=Vector((1.18, -0.45, 1.02)), lens=40.0, fstop=5.0), (0.95, 1.2, 1.7)),
    'D': (dict(loc=Vector((0.80, 1.05, 1.95)), cil=Vector((1.18, -0.45, 0.98)), lens=35.0, fstop=5.6), (1.0, 1.25, 1.95)),
    'E': (dict(loc=Vector((-0.10, 1.05, 1.55)), cil=Vector((1.30, -0.40, 1.05)), lens=40.0, fstop=5.6), (0.55, 1.4, 1.75)),
    # vysoký celek od oken (jiný úhel než konec klipu 1: o ~35° víc od nohou lůžka a o 0,5 m výš)
    'F': (dict(loc=Vector((0.50, 2.50, 2.25)), cil=Vector((1.08, -0.50, 1.02)), lens=30.0, fstop=8.0), (0.80, 1.95, 2.15)),
    'G': (dict(loc=Vector((0.20, 2.35, 2.20)), cil=Vector((1.10, -0.50, 1.02)), lens=30.0, fstop=8.0), (0.70, 1.85, 2.10)),
    'H': (dict(loc=Vector((0.75, 2.55, 2.30)), cil=Vector((1.05, -0.50, 1.00)), lens=30.0, fstop=8.0), (0.95, 1.95, 2.15)),
    'I': (dict(loc=Vector((0.45, 2.55, 2.20)), cil=Vector((1.08, -0.48, 1.05)), lens=33.0, fstop=8.0), (0.80, 1.95, 2.12)),
}


def extra_volby():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    z = ''
    if '--zacatky' in argv:
        i = argv.index('--zacatky')
        z = argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith('--') else ','.join(ZACATKY)
    ch = None
    if '--chuze0' in argv:
        ch = int(argv[argv.index('--chuze0') + 1])
    return dict(kandidati='--kandidati' in argv, zacatky=z, chuze0=ch)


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


def uhlad_prikryvku(p, c=0.955, sila=0.65, k=0.008):
    """Kopie z pribeh_1_prinasi.py (aby přikrývka navazovala na klip 1, modul pribeh_spolecne se nemění).
    Knihovní přikrývka má u nohou dva vysoké špičaté hrboly (pod ní nejsou žádné nohy, jen tvar přikrývky).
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


# ---------------------------------------------------------------- stavba a děj
def postav(a, vzorky, procenta):
    sv = ps.postav_jip_pribeh(engine=a.engine, vzorky=vzorky, procenta=procenta)
    M, kol = sv['M'], sv['kol']
    p = ps.pacient(kol, M)
    uhlad_prikryvku(p)       # stejná přikrývka jako v klipu 1 (nízké oblé hrbolky místo dvou špičatých)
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


def nastav_kameru(scena, kam1=None, kam0=None, stred=None):
    """Klíč kamery na každý snímek: z celku (KAM0) pomalý ease in/out na talíř v rukou (KAM1), pak stojí.
    Cíl kamery sleduje vyhlazenou dráhu talíře (odchylku od přímého přechodu), takže podnos nikdy neuteče k okraji."""
    kam1 = kam1 or KAM1
    KAM0 = kam0 or globals()['KAM0']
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
    stred = Vector(stred or KAM_STRED)
    for f in range(1, N + 1):
        w = ps.faze(f, KAM_OD, KAM_DO)
        # kvadratický Bézier poloha (hladká fáze ease in/out)
        loc = (1 - w) ** 2 * KAM0['loc'] + 2 * (1 - w) * w * stred + w * w * C1
        wc = ps.faze(f, KAM_OD, KAM_DO - 6)
        # cíl: přímý přechod + odchylka skutečného talíře od přímého přechodu jeho polohy
        cil = KAM0['cil'].lerp(T1, wc) + (hlad[f] - zac.lerp(konec, wc)) * SLEDOVANI
        cil.z -= CIL_NIZ * ps.faze(f, *CIL_NIZ_OD) * (1 - ps.faze(f, *CIL_NIZ_DO))
        if f % 10 == 0 or f in (1, 145, 150):
            d = cil - loc
            print('[klip2] kamera f%03d loc (%.2f, %.2f, %.2f) sklon %.1f° azimut %.1f° lens %.1f' % (
                f, loc.x, loc.y, loc.z, math.degrees(math.atan2(d.z, d.xy.length)), math.degrees(math.atan2(d.y, d.x)),
                KAM0['lens'] + (kam1['lens'] - KAM0['lens']) * w))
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
    rw = scena['s']['rig'].matrix_world
    for jm, b in (('talir', pk.matrix_world @ TALIR_V_PODNOSU),
                  ('podnos_roh_L', pk.matrix_world @ Vector((0.235, 0.175, 0.02))),
                  ('podnos_roh_R', pk.matrix_world @ Vector((0.235, -0.175, 0.02))),
                  ('hlava_sestry', rw @ Vector((0, 0, 1.6))),
                  ('zada_sestry', rw @ Vector((0, 0.2, 1.1))),       # figurína se dívá do -y, záda jsou v +y
                  ('bok_sestry_L', rw @ Vector((0.22, 0, 1.0))),
                  ('bok_sestry_R', rw @ Vector((-0.22, 0, 1.0))),
                  ('oci_pacienta', ps.OCI_PACIENTA)):
        pr = world_to_camera_view(sc, cam, b)
        vys[jm] = (int(round(pr.x * 1920)), int(round((1 - pr.y) * 1080)), round(pr.z, 2))
    return vys


# ---------------------------------------------------------------- render
def ff():
    return ps.najdi_ffmpeg()


def render_snimky(adr, kvalita=92, smazat=True):
    sc = bpy.context.scene
    if smazat:
        shutil.rmtree(adr, ignore_errors=True)
    os.makedirs(adr, exist_ok=True)
    sc.render.filepath = os.path.join(adr, 'f_####')
    sc.render.image_settings.quality = kvalita
    t0 = time.time()
    bpy.ops.render.render(animation=True)
    print('[klip2] snímky %d-%d za %.1f s -> %s' % (sc.frame_start, sc.frame_end, time.time() - t0, adr))


def uloz_jpg(zdroj, cil, kvalita=90):
    """Kopie snímku jako JPEG s danou kvalitou (Blender Image.save, snímek už je sRGB); jinak ffmpeg -q:v 2."""
    try:
        img = bpy.data.images.load(zdroj)
        try:
            _ = img.pixels[0]            # načte obrazová data
            img.file_format = 'JPEG'
            img.save(filepath=cil, quality=kvalita)
        finally:
            bpy.data.images.remove(img)
    except Exception as e:
        print('[klip2] Image.save nejde (%s), jpg přes ffmpeg' % e)
        subprocess.run([ff(), '-y', '-loglevel', 'error', '-i', zdroj, '-q:v', '2', cil], check=True)
    print('[klip2] jpg', cil, os.path.getsize(cil) // 1024, 'kB')


def sloz_final(adr):
    """Z hotových snímků f_0001..f_0180 složí MEDIA/pribeh-2-odnasi.mp4 (H.264 yuv420p, CRF 20, +faststart, bez zvuku),
    poslední snímek MEDIA/pribeh-2-odnasi.jpg (kvalita 90) a náhled podklady/3d/pribeh/nahled-2.jpg (960x540)."""
    chybi = [f for f in range(1, N + 1) if not os.path.exists(os.path.join(adr, 'f_%04d.jpg' % f))]
    if chybi:
        print('[klip2] chybí snímky', chybi[:10], '… celkem', len(chybi))
        return False
    if ps.sloz_video(adr, MEDIA_MP4, crf=20) is None:
        return False
    posl = os.path.join(adr, 'f_%04d.jpg' % N)
    uloz_jpg(posl, MEDIA_JPG, 90)
    subprocess.run([ff(), '-y', '-loglevel', 'error', '-i', posl, '-vf', 'scale=960:540:flags=lanczos', '-q:v', '2',
                    NAHLED], check=True)
    print('[klip2] hotovo', MEDIA_MP4, os.path.getsize(MEDIA_MP4) // 1024, 'kB; náhled', NAHLED)
    return True


def _volba(jm):
    return sys.argv[sys.argv.index(jm) + 1] if jm in sys.argv and sys.argv.index(jm) + 1 < len(sys.argv) else ''


def main():
    global F_CHUZE0, PRACE2
    a = ps.argumenty()
    PRACE2 = ps.prace(NAZEV, a.prace)
    x = extra_volby()
    if x['chuze0'] is not None:
        F_CHUZE0 = x['chuze0']
    os.makedirs(PRACE2, exist_ok=True)
    rozsah = _volba('--rozsah')       # např. 1-60: jen část finálu (mezi díly se GPU uvolní pro jiné úlohy)
    adr_final = a.vystup or os.path.join(PRACE2, 'final_snimky')
    if '--sloz' in sys.argv:          # jen složit video z hotových snímků (bez renderu)
        sloz_final(adr_final)
        return
    if a.final or rozsah or a.blend:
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

    if x['zacatky']:
        adr = os.path.join(PRACE2, 'zacatky')
        os.makedirs(adr, exist_ok=True)
        sc.render.resolution_percentage = a.procenta or 50
        snimky = [int(v) for v in a.jen_snimky.split(',')] if a.jen_snimky else [1, 30]
        for jm in x['zacatky'].split(','):
            k0, st = ZACATKY[jm]
            nastav_kameru(scena, None, k0, st)
            for f in snimky:
                print('[klip2] začátek %s f%03d %s' % (jm, f, body_v_obraze(scena, f)))
                ps.render_still(os.path.join(adr, 'zac-%s-f%03d.jpg' % (jm, f)), f=f)
        return

    nastav_kameru(scena)
    for f in (1, 40, 90, N):
        print('[klip2] body f%03d' % f, body_v_obraze(scena, f))
    if a.blend:                       # scéna s celým dějem (vše je v klíčích a NLA), bez renderu
        ps.uloz_scenu(ps.cesta_blendu(a.blend, NAZEV), NAZEV, 1, N, kvalita=95)
        return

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

    if a.final or rozsah:
        if rozsah:
            f0, f1 = [int(v) for v in rozsah.split('-')]
            sc.frame_start, sc.frame_end = max(1, f0), min(N, f1)
            render_snimky(adr_final, kvalita=95, smazat=False)
        else:
            render_snimky(adr_final, kvalita=95)
        sloz_final(adr_final)         # složí, jen když jsou hotové všechny snímky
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
