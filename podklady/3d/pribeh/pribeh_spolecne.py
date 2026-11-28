# -*- coding: utf-8 -*-
"""
Dosyta · příběh: společný modul pro klipy se sestrou (pribeh-1-prinasi, pribeh-2-odnasi, pribeh-3-papir).

Staví Ondrův pokoj na JIP ze svet.py (svet.py se NEMĚNÍ, jen se importuje), přidá oběd na podnosu FNUSA bez víka
(polévka, vepřová pečeně, brambory, dušená kapusta, lísteček s čárovým kódem) a hliněné figuríny z figuriny.blend
(sestra v bílém s kostrou a akcemi, pacient v lůžku). Návod: SPOLECNE.md vedle tohoto souboru.

Použití v Blenderu (skript klipu v podklady/3d/pribeh/):
    import sys, os
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import pribeh_spolecne as ps
    sv = ps.postav_jip_pribeh(vzorky=64)
    ...
Test (stilly do podklady/3d/pribeh/_prace/spolecne/), z kořene repa:
    blender -b -P podklady/3d/pribeh/pribeh_spolecne.py -- --test
Blender: Mac /opt/homebrew/bin/blender, Windows "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe".
"""
import bpy
import math
import os
import sys
import random
import shutil
import argparse
import subprocess
from types import SimpleNamespace
from mathutils import Vector, Matrix, Quaternion

TU = os.path.dirname(os.path.abspath(__file__))
SVET_DIR = os.path.abspath(os.path.join(TU, '..', 'svet'))
if SVET_DIR not in sys.path:
    sys.path.insert(0, SVET_DIR)
sys.dont_write_bytecode = True   # žádné __pycache__ v Ondrově složce svet/
import svet  # noqa: E402  (Ondrův svět, NEMĚNIT)

FIGURINY = os.path.join(TU, 'figuriny.blend')
REPO = svet.REPO
MEDIA = svet.MEDIA
PRACE = os.path.join(TU, '_prace')        # pracovní složky klipů _prace/<název klipu>/ (v .gitignore)
SCENY = os.path.join(TU, 'sceny')         # uložené scény --blend

# ---------------------------------------------------------------- souřadnice pokoje JIP (metry, kořen JIP_pokoj = počátek světa)
# Pokoj: x -2.3 … 2.3, y -3.2 (stěna u vstupu) … 3.0 (stěna se dvěma okny), strop 3.0.
LUZKO = Vector((0.55, -0.55, 0.0))        # střed lůžka; délka podél y, HLAVA v -y (čelo u hlavy y = -1.61, u nohou y = 0.51)
LUZKO_SIRKA = 1.0                         # x 0.05 … 1.05
MATRACE_Z = 0.79                          # horní plocha modré matrace
STOLEK_SLOUP = Vector((1.2, -0.45, 0.0))  # sloup pojízdného stolku (stojí vpravo od lůžka, deska přes lůžko)
STOLEK_DESKA = Vector((0.87, -0.45, 0.98))  # střed horní plochy desky; deska x 0.47 … 1.27, y -0.71 … -0.19
STOLEK_Z = 0.98                           # výška horní plochy desky
PODNOS_ONDRA = (Vector((0.82, -0.45, 0.98)), -90.0)  # kde stojí podnos v Ondrových záběrech (dlouhá osa podél lůžka)
PODNOS_STOLEK = (Vector((1.0, -0.45, 0.98)), 180.0)  # kam ho dosáhne sestra (dlouhá osa napříč, talíř k pacientovi)
SESTRA_U_STOLKU = (1.42, -0.45, -90.0)    # x, y, natočení: stojí vpravo od lůžka čelem k pacientovi (-x), 0.42 m od podnosu
DVERE = Vector((2.3, 1.8, 0.0))           # dveře v pravé stěně (zavřené křídlo, otvírají se do pokoje)
OKNA = ((-1.25, 3.0), (1.15, 3.0))        # středy oken v zadní stěně, šířka 1.35, parapet 0.9, horní hrana 2.6
ZIDLE = Vector((1.75, 2.2, 0.0))          # žlutá židle (u dveří, pod pravým oknem)
INFUZE = Vector((1.75, -1.25, 0.0))       # infuzní stojan s pumpami (nohy r 0.28)
STROPNI_RAMENO = Vector((1.35, -1.75, 0.0))  # stropní lišta s monitorem za hlavou lůžka
NOCNI_STOLEK = Vector((-0.25, -1.6, 0.0))  # bílý noční stolek s oranžovou zásuvkou vlevo od hlavy lůžka
SKRINKA = Vector((-2.02, -0.4, 0.0))      # bílá skříňka u levé stěny
OCI_PACIENTA = Vector((0.55, -1.08, 1.36))  # přibližně oči figuríny pacienta (dívá se k oknům, +y)

# kostra sestry: figurína stojí na počátku a dívá se do -y, levá strana (.L) je +x; akce jsou na místě (ROOT se nehýbe)
KOSTI = ('ROOT', 'PANEV', 'PATER', 'HRUDNIK', 'KRK', 'HLAVA', 'RAMENO.L', 'PAZE.L', 'PREDLOKTI.L', 'RUKA.L', 'DESKY',
         'RAMENO.R', 'PAZE.R', 'PREDLOKTI.R', 'RUKA.R', 'TELEFON', 'PERO', 'STEHNO.L', 'LYTKO.L', 'CHODIDLO.L',
         'STEHNO.R', 'LYTKO.R', 'CHODIDLO.R', 'IK_RUKA.L', 'IK_NOHA.L', 'POLE_LOKET.L', 'POLE_KOLENO.L', 'IK_RUKA.R',
         'IK_NOHA.R', 'POLE_LOKET.R', 'POLE_KOLENO.R', 'DRZAK_PODNOSU')
# akce: (první, poslední snímek, cyklus). Délky ve snímcích při 30 fps.
AKCE = {
    'chuze': (1, 27, True),          # chůze bez podnosu, cyklus 26 snímků (dva kroky)
    'nese_podnos': (1, 27, True),    # chůze s podnosem v rukou, cyklus 26 snímků
    'poklada': (1, 60, False),       # položí podnos do výšky 0.90 m (nízký stůl), pustí ~30, ruce dolů 60
    'bere': (1, 60, False),          # vezme podnos z výšky 0.90 m, chytí ~30, nese 60
    'poklada_vozik': (1, 60, False),  # položí podnos do výšky 1.00 m (stolek u lůžka 0.98), pustí ~30
    'bere_vozik': (1, 60, False),    # vezme podnos z výšky 1.00 m, chytí ~30, drží v nesoucí poloze 60
    'sahne': (1, 56, False),         # sáhne oběma rukama dopředu a zpět (bez podnosu)
    'pise': (1, 128, False),         # stojí a píše perem do desek (levá ruka desky, pravá pero)
    'pise_sedi': (1, 57, False),     # sedí (pánev 0.6 m) a píše
}
DRZAK_DOPREDU = 0.42   # v poklada_vozik/bere_vozik je podnos v okamžiku puštění/chycení 0.42 m před ROOT, dno ve výšce ~1.0
RUKA_NA_PODNOSU = ((-0.07, 0.198, 0.03), (-0.07, -0.198, 0.03))  # zápěstí L a R v souřadnicích podnosu (z akcí)


# ---------------------------------------------------------------- pomocné
def argumenty():
    """Společné volby skriptů klipů: --nahled | --animatik | --final, --vystup, --procenta, --vzorky, --engine, --jen-snimky, --test."""
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(prog='pribeh')
    p.add_argument('--nahled', action='store_true', help='jen poslední snímek (a náhled 960x540)')
    p.add_argument('--animatik', action='store_true', help='celý klip v nízké kvalitě (procenta 50, málo vzorků)')
    p.add_argument('--final', action='store_true', help='celý klip ve finální kvalitě')
    p.add_argument('--test', action='store_true', help='testovací stilly společného modulu')
    p.add_argument('--vystup', default='')
    p.add_argument('--procenta', type=int, default=0)
    p.add_argument('--vzorky', type=int, default=0)
    p.add_argument('--engine', default='EEVEE', choices=['EEVEE', 'CYCLES'])
    p.add_argument('--jen-snimky', default='')
    p.add_argument('--prace', default='', help='pracovní složka (výchozí podklady/3d/pribeh/_prace/<název klipu>)')
    p.add_argument('--blend', nargs='?', const='-', default='',
                   help='postaví scénu i s dějem a uloží ji (výchozí podklady/3d/pribeh/sceny/<název klipu>.blend)')
    a, _ = p.parse_known_args(argv)
    return a


def najdi_ffmpeg():
    """ffmpeg z PATH, jinak z Homebrew (/opt/homebrew/bin, /usr/local/bin); None, když není."""
    ff = shutil.which('ffmpeg')
    if ff:
        return ff
    for c in ('/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'):
        if os.path.exists(c):
            return c
    return None


def bez_ffmpeg(adr):
    print('[pribeh] ffmpeg nenalezen (PATH, /opt/homebrew/bin, /usr/local/bin), snímky zůstaly v', adr)


def prace(nazev, volba=''):
    """Pracovní složka klipu: --prace, jinak podklady/3d/pribeh/_prace/<název klipu>."""
    return os.path.abspath(volba) if volba else os.path.join(PRACE, nazev)


def cesta_blendu(volba, nazev):
    """--blend bez cesty -> podklady/3d/pribeh/sceny/<název klipu>.blend."""
    return os.path.join(SCENY, nazev + '.blend') if volba in ('-', True, '') else os.path.abspath(volba)


def _krivky_akce(ad):
    fcs = []
    if not ad or not ad.action:
        return fcs
    try:
        fcs = list(ad.action.fcurves)
    except Exception:
        fcs = []
    if not fcs:
        try:
            for lay in ad.action.layers:
                for st in lay.strips:
                    for cb in st.channelbags:
                        if getattr(ad, 'action_slot', None) is None or cb.slot == ad.action_slot:
                            fcs += list(cb.fcurves)
        except Exception:
            pass
    return fcs


def uloz_scenu(cesta, nazev, f0, f1, kvalita=95):
    """Uloží postavenou scénu s celým dějem v klíčích: snímky f0..f1, 1920 x 1080, 30 fps, výstup relativně
    //../_prace/<název>/final/f_####.jpg, klíče hide_render zkopíruje i do hide_viewport, odstraní osiřelá data
    a uloží komprimovaně. Engine a vzorky nastavuje skript klipu (jako ve finálu)."""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = int(f0), int(f1)
    sc.render.fps, sc.render.fps_base = 30, 1.0
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = kvalita
    sc.render.use_file_extension = True
    sc.render.filepath = '//../_prace/%s/final/f_####' % nazev
    for ob in bpy.data.objects:
        fcs = _krivky_akce(ob.animation_data)
        fr = [fc for fc in fcs if fc.data_path == 'hide_render']
        if not fr or any(fc.data_path == 'hide_viewport' for fc in fcs):
            continue
        for kp in fr[0].keyframe_points:
            ob.hide_viewport = kp.co[1] > 0.5
            ob.keyframe_insert('hide_viewport', frame=kp.co[0])
        for fc in _krivky_akce(ob.animation_data):
            if fc.data_path == 'hide_viewport':
                for kp in fc.keyframe_points:
                    kp.interpolation = 'CONSTANT'
    sc.frame_set(int(f0))
    for _ in range(4):
        try:
            bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
        except Exception:
            break
    os.makedirs(os.path.dirname(cesta), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=cesta, compress=True, relative_remap=True)
    eng = sc.render.engine
    vz = sc.cycles.samples if eng == 'CYCLES' else sc.eevee.taa_render_samples
    print('[pribeh] scéna %s: %d-%d, %s %d vzorků, %.1f MB' % (cesta, f0, f1, eng, vz, os.path.getsize(cesta) / 1e6))
    return cesta


def faze(f, a, b):
    """0 před a, 1 po b, mezi tím hladké ease in/out (smootherstep)."""
    return svet.faze(f, a, b)


def mezi_matice(A, B, w):
    """Hladký přechod mezi dvěma maticemi světa (poloha lineárně, rotace slerp)."""
    la, ra, _ = A.decompose()
    lb, rb, _ = B.decompose()
    return Matrix.Translation(la.lerp(lb, w)) @ ra.slerp(rb, w).to_matrix().to_4x4()


def mat_podnosu(loc, rotz):
    return Matrix.Translation(Vector(loc)) @ Matrix.Rotation(math.radians(rotz), 4, 'Z')


def _vrstva(kolekce):
    def hledej(lc):
        if lc.collection == kolekce:
            return lc
        for ch in lc.children:
            r = hledej(ch)
            if r:
                return r
        return None
    return hledej(bpy.context.view_layer.layer_collection)


# ---------------------------------------------------------------- 1. svět
def postav_jip_pribeh(engine='EEVEE', vzorky=64, rozliseni='1920x1080', procenta=100, podnosy_ondry=False):
    """Postaví Ondrův svět (svet.materialy + svet.postav_svet), nechá jen JIP_pokoj, nastaví render jako svet.py.
    Vrátí slovník: M (materiály), koreny, kol (kolekce Pribeh na vlastní objekty), jip (kořen pokoje) a souřadnice.
    podnosy_ondry=False schová všechny čtyři Ondrovy podnosy ze stolku (dáváme vlastní obed())."""
    koreny = svet.postav_svet()          # volá svet.materialy() a svet.pridej_ao()
    M = {}
    for k in list(svet.MAT):
        M[k] = svet.MAT[k]
    for nazev, (k, _) in koreny.items():
        k.hide_render = (nazev != 'JIP_pokoj')
        lc = _vrstva(k)
        if lc is not None and nazev != 'JIP_pokoj':
            lc.exclude = True            # ostatní místa se ani nevyhodnocují
    if not podnosy_ondry:
        svet.ukaz_podnos('zadny')        # všechny čtyři varianty pod podlahu
    kol = svet.kolekce('Pribeh')
    nastav_render(engine, vzorky, rozliseni, procenta)
    kam = svet.kamera_obj()
    kam.data.sensor_width = 36
    return dict(M=M, koreny=koreny, kol=kol, jip=koreny['JIP_pokoj'][1], kamera=kam,
                luzko=LUZKO.copy(), stolek_deska=STOLEK_DESKA.copy(), stolek_sloup=STOLEK_SLOUP.copy(),
                podnos_stolek=PODNOS_STOLEK, podnos_ondra=PODNOS_ONDRA, sestra_u_stolku=SESTRA_U_STOLKU,
                dvere=DVERE.copy(), okna=OKNA, zidle=ZIDLE.copy(), infuze=INFUZE.copy(), oci_pacienta=OCI_PACIENTA.copy())


def nastav_render(engine='EEVEE', vzorky=64, rozliseni='1920x1080', procenta=100):
    """Jako svet.py: EEVEE s raytracingem, kontaktními stíny a GI, AgX Medium High Contrast, expozice -0.25, JPEG."""
    svet.nastav_pozadi()
    svet.nastav_render(SimpleNamespace(engine=engine, rozliseni=rozliseni, procenta=procenta), vzorky)
    sc = bpy.context.scene
    sc.render.image_settings.quality = 92
    sc.render.fps = 30
    try:
        sc.render.use_motion_blur = False
    except Exception:
        pass


def kamera(loc, cil, lens=28, fstop=0.0, fokus=None, f=None):
    """Postaví kameru záběru (Kamera_zaber). fstop=0 = bez hloubky ostrosti. S f= vloží klíč."""
    cam = svet.kamera_obj()
    cd = cam.data
    cd.sensor_width = 36
    cd.lens = lens
    svet.umisti_kameru(cam, loc, cil)
    if fstop:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = fstop
        cd.dof.focus_distance = fokus or (Vector(cil) - Vector(loc)).length
    else:
        cd.dof.use_dof = False
    if f is not None:
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
        cd.keyframe_insert('lens', frame=f)
        if fstop:
            cd.dof.keyframe_insert('focus_distance', frame=f)
            cd.dof.keyframe_insert('aperture_fstop', frame=f)
    return cam


def render_still(cesta, f=None):
    sc = bpy.context.scene
    if f is not None:
        sc.frame_set(f)
    os.makedirs(os.path.dirname(cesta), exist_ok=True)
    sc.render.filepath = cesta
    bpy.ops.render.render(write_still=True)
    print('[pribeh] still', cesta, os.path.getsize(cesta) // 1024, 'kB')
    return cesta


def zmensi(cesta, cil, sirka=960, vyska=540, kvalita=90):
    """Uloží zmenšenou kopii obrázku (náhled 960 x 540)."""
    img = bpy.data.images.load(cesta)
    img.scale(sirka, vyska)
    img.filepath_raw = cil
    img.file_format = 'JPEG'
    try:
        img.save(quality=kvalita)
    except TypeError:
        img.save()
    bpy.data.images.remove(img)
    return cil


def sloz_video(adr_snimku, mp4, jpg=None, nahled=None, crf=20, vzor='f_%04d.jpg', posledni=None):
    """Snímky z adr_snimku -> H.264 yuv420p 30 fps +faststart bez zvuku; poslední snímek do jpg (q 90) a náhled 960x540."""
    ff = najdi_ffmpeg()
    if not ff:
        bez_ffmpeg(adr_snimku)
        return None
    os.makedirs(os.path.dirname(mp4), exist_ok=True)
    subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', '30', '-i', os.path.join(adr_snimku, vzor),
                    '-vf', 'scale=out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'slow',
                    '-crf', str(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4], check=True)
    soubory = sorted(x for x in os.listdir(adr_snimku) if x.lower().endswith(('.jpg', '.png')))
    posl = posledni or os.path.join(adr_snimku, soubory[-1])
    if jpg:
        subprocess.run([ff, '-y', '-loglevel', 'error', '-i', posl, '-q:v', '2', jpg], check=True)
    if nahled:
        subprocess.run([ff, '-y', '-loglevel', 'error', '-i', posl, '-vf', 'scale=960:540', '-q:v', '3', nahled], check=True)
    print('[pribeh] video', mp4, os.path.getsize(mp4) // 1024, 'kB')
    return mp4


# ---------------------------------------------------------------- 2. oběd na podnosu FNUSA (bez víka)
def kapusta(kol, rodic, M, stav='plny', seed=1, loc=(0.045, 0.066)):
    """Dušená kapusta: zelenošedá kupka nasekaných listů ve stylu svet.jidlo_obed (hromádka + drobné kousky)."""
    rnd = random.Random(seed + 70)
    g = svet.skupina('kapusta', kol, rodic)
    z0 = 0.0042
    c = Vector((loc[0], loc[1], z0))
    if stav == 'cisty':
        svet.hromadka('kapusta_smouha', 0.016, 0.0012, M['kapusta'], kol, c + Vector((0.004, -0.004, 0)), g, sx=1.5, sy=0.5,
                      seed=seed + 71, hrb=0.45)
        return g
    if stav == 'plny':
        r, h, n = 0.031, 0.021, 70
    else:  # po_obede: trochu ujedená, menší a placatější, kousek odebraný lžící
        r, h, n = 0.026, 0.014, 40
        c = c + Vector((0.004, 0.004, 0))
        svet.hromadka('kapusta_smouha', 0.017, 0.0015, M['kapusta'], kol, c + Vector((-0.024, -0.016, 0)), g,
                      sx=1.4, sy=0.55, seed=seed + 72, hrb=0.4)
    svet.hromadka('kapusta_kupka', r, h, M['kapusta'], kol, c, g, sx=1.15, sy=0.95, seed=seed + 73, hrb=0.34)
    lv1, lv2 = [], []
    for i in range(n):
        a = rnd.uniform(0, 2 * math.pi)
        d = math.sqrt(rnd.random()) * 0.95
        if stav != 'plny' and math.cos(a) < -0.55 and math.sin(a) < 0.1:
            continue  # tady se jedlo
        x, y = math.cos(a) * d * r * 1.15, math.sin(a) * d * r * 0.95
        z = h * math.sqrt(max(0.0, 1 - d * d)) * 0.9 + 0.001
        kus = (c + Vector((x, y, z)), (rnd.uniform(0.0055, 0.0095), rnd.uniform(0.004, 0.0065), 0.0016),
               rnd.uniform(0, math.pi), rnd.uniform(-0.6, 0.6))
        (lv1 if i % 3 else lv2).append(kus)
    if stav != 'plny':
        for _ in range(7):
            a = rnd.uniform(0, 2 * math.pi)
            d = rnd.uniform(0.035, 0.06)
            lv1.append((c + Vector((math.cos(a) * d - 0.012, math.sin(a) * d - 0.01, 0.0016)),
                        (rnd.uniform(0.004, 0.007), 0.0035, 0.0012), rnd.uniform(0, 3), 0))
    svet.kousky('kapusta_listy', lv1, M['kapusta_list'], kol, g, deleni=1)
    if lv2:
        svet.kousky('kapusta_listy_svetle', lv2, M['kapusta_svetla'], kol, g, deleni=1)
    return g


def _materialy_pribeh(M):
    """Doplní materiály příběhu (přes svet.material, takže dostanou i AO ze svet.pridej_ao)."""
    M['kapusta'] = svet.material('kapusta', '#8b9870', 0.62, lesk=0.4)
    M['kapusta_list'] = svet.material('kapusta_list', '#75865a', 0.6, lesk=0.4)
    M['kapusta_svetla'] = svet.material('kapusta_svetla', '#a7b083', 0.6, lesk=0.4)
    M['polevka_zbytek'] = svet.material('polevka_zbytek', '#cfb37c', 0.35)
    # figuríny: hliněná matná kůže, sestra v bílém, pacient v modrošedém pyžamu
    M['fig_kuze'] = svet.material('fig_kuze', '#e6d8c6', 0.85, lesk=0.2)
    M['fig_vlasy'] = svet.material('fig_vlasy', '#c9b8a2', 0.85, lesk=0.2)
    M['fig_vlasy_pacient'] = svet.material('fig_vlasy_pacient', '#c2b4a2', 0.85, lesk=0.2)
    M['fig_halena'] = svet.material('fig_halena', '#f2f0ec', 0.8, lesk=0.25)
    M['fig_kalhoty'] = svet.material('fig_kalhoty', '#eeece7', 0.8, lesk=0.25)
    M['fig_kapsa'] = svet.material('fig_kapsa', '#e3e0d9', 0.8, lesk=0.25)
    M['fig_boty'] = svet.material('fig_boty', '#e1e2e1', 0.6, lesk=0.3)
    M['fig_pyzamo'] = svet.material('fig_pyzamo', '#dfe6ee', 0.82, lesk=0.25)
    M['fig_prikryvka'] = svet.material('fig_prikryvka', '#f3f2ee', 0.88, lesk=0.2)
    M['fig_povlak'] = svet.material('fig_povlak', '#f7f6f2', 0.85, lesk=0.2)
    M['fig_desky'] = svet.material('fig_desky', '#d9cdb8', 0.7)
    M['fig_pero'] = svet.material('fig_pero', '#4a5a6e', 0.45)
    return M


def obed(kol, rodic, M, stav='plny', loc=(0, 0, 0), rotz=0.0, seed=1, nazev='pribeh_podnos'):
    """Oběd na podnosu FNUSA bez víka (kopie svet.podnos upravená pro příběh).
    stav: 'plny' | 'po_obede' (pečeně celá, brambory napůl, kapusta trochu ujedená, polévka snědená, zbytek na dně) | 'cisty'.
    Počátek skupiny = střed dna podnosu; dlouhá osa podnosu (0.47 m) je místní x, talíř je v +x, miska s polévkou v -x +y.
    Vrátí slovník: koren (empty podnosu), talir, jidlo, kapusta, miska, listek (skupina lístečku), pribor."""
    _materialy_pribeh(M)
    g = svet.skupina(nazev, kol, rodic, loc, rotz)
    svet.vanicka('podnos_telo', (0.47, 0.35, 0.022), 0.015, 0.013, M['podnos'], kol, (0, 0, 0), g, zkoseni=0.005)
    svet.kvadr('podnos_prepazka_1', (0.008, 0.32, 0.011), (-0.093, 0.0, 0.0125), M['podnos'], kol, g, zkoseni=0.003)
    svet.kvadr('podnos_prepazka_2', (0.135, 0.008, 0.011), (-0.165, -0.025, 0.0125), M['podnos'], kol, g, zkoseni=0.003)
    svet.torus('podnos_lem', 0.137, 0.0035, (0.065, -0.004, 0.008), M['podnos'], kol, g, seg=64, seg2=8)
    zt = 0.0075
    tg = svet.skupina('talir_s_jidlem', kol, g, (0.065, -0.004, zt))
    svet.talir(kol, tg, (0, 0, 0), M)
    jg = svet.jidlo_obed(kol, tg, M, {'plny': 'plny', 'po_obede': 'pulka', 'cisty': 'cisty'}[stav], seed)
    kg = kapusta(kol, tg, M, stav, seed)
    plna = {'plny': 0.8, 'po_obede': 0.0, 'cisty': 0.0}[stav]
    mg = svet.miska(kol, g, (-0.165, 0.088, zt), M, plna=plna)
    if stav == 'po_obede':
        # polévka snědená: tenká vrstvička na dně, pár kousků zeleniny a kapky na stěně
        svet.valec('polevka_zbytek', 0.0455, 0.0016, (0, 0, 0.0052), M['polevka_zbytek'], kol, mg, seg=40)
        rnd = random.Random(seed + 90)
        kus = [(Vector((rnd.uniform(-0.028, 0.028), rnd.uniform(-0.028, 0.028), 0.0072)), (0.0032, 0.0032, 0.0022),
                rnd.uniform(0, 3), rnd.uniform(0, 1)) for _ in range(6)]
        svet.kousky('polevka_kousky', kus, M['mrkev'], kol, mg, tvar='kostka', zkoseni=0.0008)
        kap = []
        for i in range(9):
            a = 2 * math.pi * i / 9 + rnd.uniform(-0.2, 0.2)
            zz = rnd.uniform(0.012, 0.03)
            rr = 0.052 + (0.058 - 0.052) * (zz - 0.008) / 0.017 - 0.0035
            kap.append((Vector((math.cos(a) * rr, math.sin(a) * rr, zz)), (0.004, 0.004, 0.0022), a, 1.2))
        svet.kousky('polevka_kapky', kap, M['polevka_zbytek'], kol, mg, deleni=1)
    svet.vanicka('salat_miska', (0.095, 0.075, 0.03), 0.022, 0.006, M['porcelan'], kol, (-0.165, -0.098, zt), g, zkoseni=0.004)
    if stav in ('plny', 'po_obede'):
        svet.hromadka('salat', 0.034 if stav == 'plny' else 0.022, 0.012, M['salat'], kol, Vector((-0.165, -0.098, zt + 0.009)), g,
                      sx=1.2, sy=0.9, seed=seed + 5)
    pg = svet.pribor(kol, g, (0.02, 0.146, 0.022), 0, M)
    lg = svet.listek(kol, g, (0.185, -0.15, 0.023), -6, M)
    svet.pridej_ao()
    return dict(koren=g, talir=tg, jidlo=jg, kapusta=kg, miska=mg, listek=lg, pribor=pg, stav=stav)


# ---------------------------------------------------------------- 3. figuríny z figuriny.blend
SESTRA_OBJ = ('SESTRA_RIG', 'SESTRA_TELO', 'SESTRA_HALENA', 'SESTRA_KAPSA', 'SESTRA_KALHOTY', 'SESTRA_BOTY', 'SESTRA_VLASY',
              'DESKY', 'DESKY_PAPIR', 'DESKY_KLIP', 'PERO')
SESTRA_MAT = {'SESTRA_TELO': 'fig_kuze', 'SESTRA_HALENA': 'fig_halena', 'SESTRA_KAPSA': 'fig_kapsa', 'SESTRA_KALHOTY': 'fig_kalhoty',
              'SESTRA_BOTY': 'fig_boty', 'SESTRA_VLASY': 'fig_vlasy', 'DESKY': 'fig_desky', 'DESKY_PAPIR': 'papir',
              'DESKY_KLIP': 'nerez_mat', 'PERO': 'fig_pero'}


def _nacti(jmena):
    with bpy.data.libraries.load(FIGURINY, link=False) as (src, dst):
        ma = [n for n in jmena if n in src.objects]
        dst.objects = list(ma)          # Blender seznam po načtení přepíše na objekty, jména držíme zvlášť
    return dict(zip(ma, dst.objects))


def _obarvi(ob, mat):
    if ob.type != 'MESH' or mat is None:
        return
    if not ob.material_slots:
        ob.data.materials.append(mat)
    for sl in ob.material_slots:
        sl.material = mat


def sestra(kol, M, loc=None, rotz=None, desky=False, pero=False, nazev='sestra'):
    """Načte sestru (SESTRA_RIG + sítě) z figuriny.blend, obarví ji (bílá halena a kalhoty, hliněná kůže a vlasy)
    a postaví ji na loc (x, y) natočenou o rotz (°; 0 = dívá se do -y, -90 = do -x). Telefon se nenačítá.
    desky / pero: zobrazit desky s papírem v levé ruce / pero v pravé (pro psaní, klip 3).
    Vrátí slovník: rig, site (sítě), desky (objekty desek), pero, akce {název: Action}, ik (dvě vazby rukou na cíle),
    cile (empty cil_ruka.L/R). Ruce na cíle: drz_podnos() a zapec()."""
    _materialy_pribeh(M)
    obj = _nacti(SESTRA_OBJ)
    for n, ob in obj.items():
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        kol.objects.link(ob)
        _obarvi(ob, M.get(SESTRA_MAT.get(n, ''), None))
        try:
            ob.hide_render = False
            ob.hide_viewport = False
        except Exception:
            pass
    rig = obj['SESTRA_RIG']
    rig.name = nazev + '_rig'
    ad = rig.animation_data_create()
    akce_mapa = {}
    for t in list(ad.nla_tracks):
        for s_ in t.strips:
            if s_.action is not None:
                akce_mapa[t.name] = s_.action
                s_.action.use_fake_user = True
        ad.nla_tracks.remove(t)
    ad.action = None
    for ob in ('DESKY', 'DESKY_PAPIR', 'DESKY_KLIP'):
        obj[ob].hide_render = not desky
        obj[ob].hide_viewport = not desky
    obj['PERO'].hide_render = not pero
    obj['PERO'].hide_viewport = not pero
    # IK cíle rukou: empty, na které se dají přitáhnout kosti IK_RUKA.L/R (vliv 0 = podle akce, 1 = na cíli)
    cile, ik = [], []
    for strana in ('L', 'R'):
        e = bpy.data.objects.new('%s_cil_ruka.%s' % (nazev, strana), None)
        e.empty_display_size = 0.04
        e.empty_display_type = 'SPHERE'
        kol.objects.link(e)
        pb = rig.pose.bones['IK_RUKA.' + strana]
        c = pb.constraints.new('COPY_LOCATION')
        c.name = 'cil'
        c.target = e
        c.influence = 0.0
        cile.append(e)
        ik.append(c)
    if loc is None:
        loc = SESTRA_U_STOLKU[:2]
        rotz = SESTRA_U_STOLKU[2] if rotz is None else rotz
    rig.location = (loc[0], loc[1], 0.0)
    rig.rotation_mode = 'XYZ'
    rig.rotation_euler = (0, 0, math.radians(rotz or 0.0))
    svet.pridej_ao()
    return dict(rig=rig, site=[obj[n] for n in SESTRA_OBJ[1:7]], desky=[obj['DESKY'], obj['DESKY_PAPIR'], obj['DESKY_KLIP']],
                pero=obj['PERO'], akce=akce_mapa, ik=ik, cile=cile, nazev=nazev)


def akce(s, seznam, prolnuti=8):
    """Přehraje akce sestry přes NLA. seznam: [(název, první_snímek_scény[, poslední_snímek_scény])].
    Cyklické akce (chuze, nese_podnos) se opakují až do posledního snímku, ostatní hrají celé (1:1) a pak drží konec.
    Každá další akce se prolne přes 'prolnuti' snímků. Vrací seznam (název, začátek, konec) pro kontrolu."""
    rig = s['rig']
    ad = rig.animation_data_create()
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    vysl = []
    for i, pol in enumerate(seznam):
        jm, f0 = pol[0], int(pol[1])
        f1 = pol[2] if len(pol) > 2 else None
        a = s['akce'][jm]
        a0, a1, cyklus = AKCE.get(jm, (1, int(a.frame_range[1]), False))
        tr = ad.nla_tracks.new()
        tr.name = '%02d_%s' % (i, jm)
        st = tr.strips.new(jm, f0, a)
        try:
            if a.slots and st.action_slot is None:
                st.action_slot = a.slots[0]
        except Exception:
            pass
        st.action_frame_start = a0
        st.action_frame_end = a1
        if cyklus and f1 is not None:
            st.repeat = max(0.1, (f1 - f0 + 1) / float(a1 - a0))
        elif f1 is not None and not cyklus:
            st.action_frame_end = min(a1, a0 + (f1 - f0))
        st.use_auto_blend = False
        st.blend_in = min(prolnuti, (st.frame_end - st.frame_start) / 2) if i > 0 else 0
        st.blend_out = 0
        st.extrapolation = 'HOLD' if i == 0 else 'HOLD_FORWARD'
        vysl.append((jm, st.frame_start, st.frame_end))
    return vysl


def rychlost_chuze(s, jm='nese_podnos'):
    """Rychlost chůze (m/s), při které chodidla neklouzají: z pohybu stojné nohy v cyklu akce."""
    rig = s['rig']
    sc = bpy.context.scene
    ad = rig.animation_data_create()
    stare = [(t, t.mute) for t in ad.nla_tracks]
    for t, _ in stare:
        t.mute = True
    a = s['akce'][jm]
    ad.action = a
    try:
        ad.action_slot = a.slots[0]
    except Exception:
        pass
    puvodni = sc.frame_current
    body = []
    for f in range(1, 28):
        sc.frame_set(f)
        body.append([rig.pose.bones['IK_NOHA.' + st].head.copy() for st in ('L', 'R')])
    rych = []
    for i in range(len(body) - 1):
        for k in range(2):
            a_, b_ = body[i][k], body[i + 1][k]
            if a_.z < 0.095 and b_.z < 0.095:     # chodidlo na zemi
                rych.append(b_.y - a_.y)          # dozadu = +y (figurína jde do -y)
    ad.action = None
    for t, m in stare:
        t.mute = m
    sc.frame_set(puvodni)
    rych.sort()
    v = rych[len(rych) // 2] * 30 if rych else 1.0
    print('[pribeh] rychlost chůze %s %.3f m/s' % (jm, v))
    return v


class Drah:
    """Cesta sestry po podlaze: body [(x, y), ...], hladká křivka (Catmull-Rom), rozjezd a dojezd (ease), konstantní rychlost.
    poloha(f) -> (x, y, rotz°) pro snímek scény f; před f0 stojí na začátku, po f1 na konci.
    rotz_konec: natočení na konci (např. -90 = čelem k pacientovi), přetočí se během dojezdu."""

    def __init__(self, body, f0, rychlost=1.0, rozjezd=10, dojezd=16, rotz_zacatek=None, rotz_konec=None):
        P = [Vector((b[0], b[1], 0)) for b in body]
        P = [P[0] + (P[0] - P[1])] + P + [P[-1] + (P[-1] - P[-2])]
        self.vz = []
        for i in range(1, len(P) - 2):
            p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
            for k in range(40):
                u = k / 40.0
                self.vz.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
                                      (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u))
        self.vz.append(P[-2])
        self.s = [0.0]
        for a, b in zip(self.vz, self.vz[1:]):
            self.s.append(self.s[-1] + (b - a).length)
        self.L = self.s[-1]
        self.v = rychlost / 30.0          # m za snímek
        self.f0 = f0
        self.ra, self.da = rozjezd, dojezd
        # délka: rozjezd a dojezd urazí polovinu dráhy rovnoměrného pohybu
        stred = max(0.0, self.L - self.v * (rozjezd + dojezd) / 2.0)
        self.fs = stred / self.v
        self.f1 = f0 + rozjezd + self.fs + dojezd
        self.rz0, self.rz1 = rotz_zacatek, rotz_konec
        self._posl = None

    def _sdelka(self, f):
        t = f - self.f0
        v, ra, da, fs = self.v, self.ra, self.da, self.fs
        if t <= 0:
            return 0.0
        if t < ra:
            return v * t * t / (2 * ra)
        s = v * ra / 2
        if t < ra + fs:
            return s + v * (t - ra)
        s += v * fs
        t2 = t - ra - fs
        if t2 < da:
            return s + v * (t2 - t2 * t2 / (2 * da))
        return self.L

    def _bod(self, s):
        s = max(0.0, min(self.L, s))
        lo, hi = 0, len(self.s) - 1
        while hi - lo > 1:
            m = (lo + hi) // 2
            if self.s[m] <= s:
                lo = m
            else:
                hi = m
        a, b = self.vz[lo], self.vz[hi]
        u = 0 if self.s[hi] == self.s[lo] else (s - self.s[lo]) / (self.s[hi] - self.s[lo])
        return a.lerp(b, u), (b - a).normalized() if (b - a).length > 1e-9 else Vector((0, -1, 0))

    def poloha(self, f):
        s = self._sdelka(f)
        p, t = self._bod(s)
        _, t = self._bod(min(self.L, s + 0.02)) if s < self.L - 0.03 else self._bod(self.L - 0.001)
        rz = math.degrees(math.atan2(t.x, -t.y))
        if self.rz1 is not None:
            w = faze(f, self.f1 - self.da - 4, self.f1)
            rz = rz + (self._blizko(self.rz1, rz) - rz) * w
        if self.rz0 is not None:
            w = 1 - faze(f, self.f0, self.f0 + self.ra + 6)
            rz = rz + (self._blizko(self.rz0, rz) - rz) * w
        if self._posl is not None:
            rz = self._blizko(rz, self._posl)
        self._posl = rz
        return p.x, p.y, rz

    @staticmethod
    def _blizko(a, ref):
        while a - ref > 180:
            a -= 360
        while a - ref < -180:
            a += 360
        return a


def umisti_sestru(s, x, y, rotz, f=None):
    rig = s['rig']
    rig.location = (x, y, 0.0)
    rig.rotation_euler = (0, 0, math.radians(rotz))
    if f is not None:
        rig.keyframe_insert('location', frame=f)
        rig.keyframe_insert('rotation_euler', frame=f)


def drz_podnos(s, podnos):
    """Přivěsí IK cíle rukou sestry k podnosu (na boky, kde ho drží akce nese_podnos). Vliv se řídí v zapec()."""
    pk = podnos['koren'] if isinstance(podnos, dict) else podnos
    for e, poz in zip(s['cile'], RUKA_NA_PODNOSU):
        e.parent = pk
        e.matrix_parent_inverse = Matrix.Identity(4)
        e.location = poz


def zapec(s, f0, f1, poloha=None, podnos=None, nese=None, ruce=None, polozeny=None):
    """Zapeče pohyb sestry a podnosu snímek po snímku (klíče na každém snímku f0..f1).
    poloha(f) -> (x, y, rotz°): kde stojí ROOT sestry (např. Drah.poloha nebo lambda f: SESTRA_U_STOLKU).
    podnos: slovník z obed() (nebo empty); jeho kořen dostane klíče polohy a rotace.
    nese(f) -> 0..1: 1 = podnos v rukou (sleduje kost DRZAK_PODNOSU z akce), 0 = leží na 'polozeny' (Matrix světa,
        např. mat_podnosu(*PODNOS_STOLEK)); mezi tím hladký přechod (poklada/bere).
    ruce(f) -> 0..1: vliv IK cílů rukou (1 = zápěstí přesně na bocích podnosu). Výchozí = nese(f)."""
    sc = bpy.context.scene
    rig = s['rig']
    pk = None
    if podnos is not None:
        pk = podnos['koren'] if isinstance(podnos, dict) else podnos
        pk.parent = None
        pk.rotation_mode = 'QUATERNION'
        drz_podnos(s, pk)
    q_posl = None
    for f in range(int(f0), int(f1) + 1):
        if poloha is not None:
            x, y, rz = poloha(f)
            umisti_sestru(s, x, y, rz, f)
        if pk is not None:
            sc.frame_set(f)
            drz = rig.pose.bones['DRZAK_PODNOSU'].head.copy()
            v_rukou = rig.matrix_world @ Matrix.Translation(drz) @ Matrix.Rotation(math.radians(-90), 4, 'Z')
            w = 1.0 if nese is None else max(0.0, min(1.0, nese(f)))
            mx = v_rukou if polozeny is None else mezi_matice(polozeny, v_rukou, w)
            l, q, _ = mx.decompose()
            if q_posl is not None:
                q.make_compatible(q_posl)
            q_posl = q.copy()
            pk.location = l
            pk.rotation_quaternion = q
            pk.keyframe_insert('location', frame=f)
            pk.keyframe_insert('rotation_quaternion', frame=f)
            r = w if ruce is None else max(0.0, min(1.0, ruce(f)))
            for c in s['ik']:
                c.influence = r
                c.keyframe_insert('influence', frame=f)
    sc.frame_set(int(f0))


# ---------------------------------------------------------------- pacient v Ondrově lůžku
PACIENT_OBJ = {
    'PACIENT': ('PACIENT_TELO', 'PACIENT_PYZAMO', 'PACIENT_KRK', 'PACIENT_HLAVA', 'PACIENT_VLASY'),
    'PACIENT_B': ('PACIENT_B_TELO', 'PACIENT_B_PYZAMO', 'PACIENT_B_KRK', 'PACIENT_B_HLAVA', 'PACIENT_B_VLASY'),
    'PACIENT_C': ('PACIENT_C_TELO', 'PACIENT_C_PYZAMO', 'PACIENT_C_KRK', 'PACIENT_C_HLAVA', 'PACIENT_C_VLASY'),
}
# knihovní lůžko má střed v (0, -0.155), hlavu v +y a matraci nohou nahoře v z 0.62; Ondrovo lůžko má hlavu v -y a matraci v 0.79
PACIENT_KOREN = (Vector((0.55, -0.705, 0.17)), 180.0)


def pacient(kol, M, varianta='PACIENT', prikryvka=True, nazev='pacient'):
    """Pacient (hliněná figurína bez obličeje, modrošedé pyžamo) polosedí v Ondrově lůžku: pod ním zvednutá zádová
    část v modrém potahu a polštář, nohy pod bílou přikrývkou. varianta: PACIENT | PACIENT_B | PACIENT_C.
    Vrátí slovník: koren (empty, posuň ho jen když posuneš lůžko), krk (empty hlavy pro pohyb), site, prikryvka."""
    _materialy_pribeh(M)
    jmena = list(PACIENT_OBJ[varianta]) + (['PRIKRYVKA', 'PRIKRYVKA_LEM', 'POLSTAR'] if prikryvka else ['POLSTAR'])
    obj = _nacti(jmena)
    loc, rz = PACIENT_KOREN
    koren = svet.skupina(nazev + '_koren', kol, None, loc, rz)
    for n, ob in obj.items():
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        kol.objects.link(ob)
        if ob.parent is None:
            ob.parent = koren
        if n.endswith('_TELO') or n.endswith('_HLAVA'):
            _obarvi(ob, M['fig_kuze'])
        elif n.endswith('_PYZAMO'):
            _obarvi(ob, M['fig_pyzamo'])
        elif n.endswith('_VLASY'):
            _obarvi(ob, M['fig_vlasy_pacient'])
        elif n == 'PRIKRYVKA':
            _obarvi(ob, M['fig_prikryvka'])
        elif n in ('PRIKRYVKA_LEM', 'POLSTAR'):
            _obarvi(ob, M['fig_povlak'])
    # zvednutá zádová část lůžka (v knihovně MATRACE_OPERA pod úhlem 40°), v Ondrově modrém potahu
    svet.kvadr(nazev + '_zada_luzka', (0.86, 0.82, 0.13), (0, 0.371, 0.835), M['potah'], kol, koren, rot=(40, 0, 0),
               zkoseni=0.05, segmenty=4)
    krk = obj.get(varianta + '_KRK')
    if krk is not None:
        krk['rot0'] = tuple(krk.rotation_euler)
    svet.pridej_ao()
    return dict(koren=koren, krk=krk, site=[o for o in obj.values() if o.type == 'MESH'], prikryvka=obj.get('PRIKRYVKA'),
                varianta=varianta)


def pacient_pohyb(p, f0, f1, kyv=3.0, otoc=5.0, perioda=170.0, faze0=0.0):
    """Jemný pohyb hlavy pacienta (kývnutí a pootočení v stupních, pomalé), klíč na každém 2. snímku f0..f1."""
    krk = p['krk']
    if krk is None:
        return
    r0 = Vector(krk.get('rot0', (0, 0, 0)))
    for f in range(int(f0), int(f1) + 1, 2):
        t = (f - f0) / perioda * 2 * math.pi + faze0
        krk.rotation_euler = (r0.x + math.radians(kyv) * math.sin(t * 0.7) * 0.6,
                              r0.y,
                              r0.z + math.radians(otoc) * math.sin(t))
        krk.keyframe_insert('rotation_euler', frame=f)


def pacient_otoc_hlavu(p, f, x=0.0, z=0.0):
    """Klíč natočení hlavy (stupně proti klidové poloze) na snímku f, např. pohled na sestru: z=-15 (hlava doprava k +x)."""
    krk = p['krk']
    if krk is None:
        return
    r0 = Vector(krk.get('rot0', (0, 0, 0)))
    krk.rotation_euler = (r0.x + math.radians(x), r0.y, r0.z + math.radians(z))
    krk.keyframe_insert('rotation_euler', frame=f)


# ---------------------------------------------------------------- test modulu
def _test():
    a = argumenty()
    vystup = a.vystup or os.path.join(PRACE, 'spolecne')
    os.makedirs(vystup, exist_ok=True)
    sv = postav_jip_pribeh(engine=a.engine, vzorky=a.vzorky or 48, procenta=a.procenta or 100)
    M, kol = sv['M'], sv['kol']
    p = pacient(kol, M)
    s = sestra(kol, M)
    v = rychlost_chuze(s, 'nese_podnos')
    plny = obed(kol, None, M, 'plny', seed=1, nazev='test_podnos_plny')
    # sestra přijde od dveří a položí podnos na stolek
    d = Drah([(2.05, 1.25), (1.72, 0.45), (1.55, -0.2), (1.42, -0.45)], f0=1, rychlost=v, rotz_konec=-90.0)
    f_stop = int(round(d.f1))
    akce(s, [('nese_podnos', 1, f_stop + 2), ('poklada_vozik', f_stop - 3)])
    f_pusti = f_stop - 3 + 30
    zapec(s, 1, f_stop + 70, poloha=d.poloha, podnos=plny,
          nese=lambda f: 1 - faze(f, f_pusti - 16, f_pusti),
          ruce=lambda f: 1 - faze(f, f_pusti + 1, f_pusti + 9),
          polozeny=mat_podnosu(*PODNOS_STOLEK))
    pacient_pohyb(p, 1, f_stop + 70)
    print('[pribeh] test: příchod do', f_stop, 'pustí', f_pusti)
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, f_stop + 70
    # 1) sestra s plným podnosem u lůžka (těsně před položením)
    kamera((-0.95, 1.55, 1.58), (1.45, -0.2, 1.0), lens=27)
    render_still(os.path.join(vystup, 'test-sestra-podnos.jpg'), f=f_stop + 4)
    jen = [int(x) for x in a.jen_snimky.split(',')] if a.jen_snimky else []
    for f in jen:
        render_still(os.path.join(vystup, 'test-sestra-f%03d.jpg' % f), f=f)
    if jen:   # detail rukou na podnosu při pokládání
        kamera((0.55, 0.65, 1.45), (1.2, -0.45, 1.02), lens=40)
        for f in (f_pusti - 8, f_pusti + 12):
            render_still(os.path.join(vystup, 'test-ruce-f%03d.jpg' % f), f=f)
    # 2) detail talíře po obědě (podnos na stolku, sestra pryč)
    s['rig'].location.z -= 50
    s['rig'].keyframe_insert('location', frame=sc.frame_current)
    for c in s['ik']:
        c.influence = 0.0
    pk = plny['koren']
    pk.animation_data_clear()
    pk.location.z -= 50
    po = obed(kol, None, M, 'po_obede', loc=PODNOS_STOLEK[0], rotz=PODNOS_STOLEK[1], seed=3, nazev='test_podnos_po_obede')
    sc.frame_set(1)
    s['rig'].animation_data.action = None
    s['rig'].location = (0, 0, -50)
    talir = po['talir'].matrix_world.translation
    kamera(talir + Vector((0.16, -0.5, 0.5)), talir + Vector((-0.13, 0.04, -0.03)), lens=42, fstop=4.0)
    render_still(os.path.join(vystup, 'test-talir-po-obede.jpg'), f=1)
    if a.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(vystup, 'test-spolecne.blend'), compress=True)


def _test_bere():
    """Klip 2 v malém: sestra u stolku vezme podnos po obědě (bere_vozik), otočí se a odnáší ho ke dveřím."""
    a = argumenty()
    vystup = a.vystup or os.path.join(PRACE, 'spolecne')
    sv = postav_jip_pribeh(engine=a.engine, vzorky=a.vzorky or 40, procenta=a.procenta or 50)
    M, kol = sv['M'], sv['kol']
    p = pacient(kol, M)
    s = sestra(kol, M)
    v = rychlost_chuze(s, 'nese_podnos')
    po = obed(kol, None, M, 'po_obede', seed=3)
    F_BERE = 1                                   # bere_vozik: chytí na 30., drží v nesoucí poloze na 60.
    f_chyt = F_BERE + 29
    d = Drah([SESTRA_U_STOLKU[:2], (1.62, -0.05), (1.78, 0.6), (2.0, 1.3)], f0=F_BERE + 52, rychlost=v,
             rotz_zacatek=SESTRA_U_STOLKU[2])
    konec = int(round(d.f1)) + 10
    akce(s, [('bere_vozik', F_BERE), ('nese_podnos', F_BERE + 52, konec)])
    zapec(s, 1, konec, poloha=lambda f: d.poloha(f) if f >= d.f0 else SESTRA_U_STOLKU, podnos=po,
          nese=lambda f: faze(f, f_chyt, f_chyt + 15), ruce=lambda f: faze(f, f_chyt - 12, f_chyt - 1),
          polozeny=mat_podnosu(*PODNOS_STOLEK))
    pacient_pohyb(p, 1, konec)
    kamera((-0.95, 1.55, 1.58), (1.45, -0.2, 1.0), lens=27)
    for f in (f_chyt - 6, f_chyt + 20, d.f0 + 18):
        render_still(os.path.join(vystup, 'test-bere-f%03d.jpg' % int(f)), f=int(f))


if __name__ == '__main__':
    if '--bere' in sys.argv:
        _test_bere()
    else:
        _test()
