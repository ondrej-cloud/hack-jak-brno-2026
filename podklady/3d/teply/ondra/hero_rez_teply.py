"""Řez budovou nemocnice pro slajd Škálovatelnost (media/hero-rez.jpg + hero-rez.json) v Honzově vzhledu „Teplé odpoledne“.

Skutečná budova v řezu (místo dřívější bílé police): fasáda s okny na čelní stěně, plochá střecha s atikou a strojovnou,
čtyři patra lůžkových oddělení (pokoje se dvěma modrými lůžky, noční stolky, žluté židle, u výtahu vozík s podnosy)
a v přízemí jedna centrální jídelna se stanicí Dosyty na bylinkově zelené ploše (#2f7a4c). Levá třetina záběru je prázdná.

  blender -b --factory-startup -P podklady/3d/teply/ondra/hero_rez_teply.py
  ... -- --procenta 50 --vzorky 48 --vystup /tmp/x     # náhled
JSON {"stanice": [[x, y], …]}: první (nejnižší) bod je stanice v centrální jídelně (rameno 3D kamery), ostatní jsou vozíky
u výtahu v patrech (odtud jedou podnosy do jídelny). Pozadí porcelán #f6f2ea (slajd na něj navazuje).
Nábytek ze svet.py (lůžko, stolky, židle, vozík, nerezové stoly), světlo a materiály z teply_vzhled.py; nic z toho se nemění.
"""
import bpy, bmesh, sys, os, math, json, time, argparse, tempfile, random
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

sys.dont_write_bytecode = True
TADY = os.path.dirname(os.path.abspath(__file__))
D3 = os.path.abspath(os.path.join(TADY, '..', '..'))
REPO = os.path.abspath(os.path.join(D3, '..', '..'))
MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')
for p in (D3, os.path.join(D3, 'svet')):
    sys.path.insert(0, p)
import svet as S  # noqa: E402
import teply_vzhled as TV  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--vzorky', type=int, default=128)
ap.add_argument('--procenta', type=int, default=100)
ap.add_argument('--vystup', default=MEDIA)
ap.add_argument('--expozice', type=float, default=0.15)
ap.add_argument('--slunce', type=float, default=4.2)
ap.add_argument('--jen-scena', action='store_true', help='jen postaví scénu a vypíše body (bez renderu)')
A = ap.parse_args(argv)

W_PX, H_PX = 1920, 1080
L, D = 30.0, 6.6                 # délka budovy (x) a hloubka (y; y = 0 je řez, y = D zadní fasáda)
TS, TL = 0.3, 0.32               # tloušťka obvodové stěny a stropní desky
H0, HP, NP = 4.4, 3.4, 4          # výška přízemí, výška patra, počet lůžkových pater
POKOJ = 5.0                      # šířka pokoje (osa x)
X_SLUZBY, X_JADRO = 20.0, 26.0   # pokoje 0–20 m, přípravna s vozíkem 20–26 m, výtahové jádro 26–30 m


def z_patra(j):
    return 0.0 if j == 0 else H0 + (j - 1) * HP


def vycisti():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def mat(nazev, barva, drsnost=0.7, spek=0.4):
    m = bpy.data.materials.new(nazev)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = TV.lin(barva)
    b.inputs['Roughness'].default_value = drsnost
    b.inputs['Specular IOR Level'].default_value = spek
    return m


def box(nazev, x0, x1, y0, y1, z0, z1, m, kol, zkoseni=0.0):
    return S.kvadr(nazev, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m, kol, zkoseni=zkoseni) \
        or bpy.data.objects[nazev]


def stena_s_okny(nazev, osa, a0, a1, b0, b1, z0, z1, okna, m, kol, sklo=None, parapet=None):
    """Stěna podél osy ('x' nebo 'y') od a0 do a1, tloušťka b0..b1, výška z0..z1, s okny [(a, sirka, spodek, vrch)]
    (spodek a vrch nad z0). Skládá se z pilířů a pásů pod a nad okny; do oken dá sklo."""
    def kus(i, aa0, aa1, zz0, zz1, mm=m):
        if aa1 - aa0 < 1e-4 or zz1 - zz0 < 1e-4:
            return
        if osa == 'x':
            box('%s_%d' % (nazev, i), aa0, aa1, b0, b1, zz0, zz1, mm, kol)
        else:
            box('%s_%d' % (nazev, i), b0, b1, aa0, aa1, zz0, zz1, mm, kol)
    a, i = a0, 0
    for (ac, s, sp, vr) in sorted(okna):
        kus(i, a, ac - s / 2, z0, z1); i += 1
        kus(i, ac - s / 2, ac + s / 2, z0, z0 + sp); i += 1
        kus(i, ac - s / 2, ac + s / 2, z0 + vr, z1); i += 1
        if sklo is not None:
            bs = (b0 + b1) / 2
            if osa == 'x':
                box('%s_sklo_%d' % (nazev, i), ac - s / 2, ac + s / 2, bs - 0.01, bs + 0.01, z0 + sp, z0 + vr, sklo, kol)
            else:
                box('%s_sklo_%d' % (nazev, i), bs - 0.01, bs + 0.01, ac - s / 2, ac + s / 2, z0 + sp, z0 + vr, sklo, kol)
        if parapet is not None:                                  # venkovní parapet pod oknem
            if osa == 'y':
                box('%s_parapet_%d' % (nazev, i), b0 - 0.06, b0 + 0.02, ac - s / 2 - 0.04, ac + s / 2 + 0.04, z0 + sp - 0.05, z0 + sp,
                    parapet, kol)
        a = ac + s / 2
    kus(i, a, a1, z0, z1)


def pokoj(kol, M, x0, z, sem):
    """Dvoulůžkový pokoj: lůžka hlavou k zadní stěně s modrou dekou, noční stolky, stolek přes lůžko, žlutá židle."""
    rnd = random.Random(sem)
    deka = M.setdefault('deka', mat('deka', '#3b78b8', 0.85, 0.3))
    for k, xl in enumerate((x0 + 1.35, x0 + 3.65)):
        yl = D - 0.15 - 1.12
        S.luzko(kol, None, (xl, yl, z), 180, M, sklopena=(-1,) if k == 0 else (1,))
        S.nocni_stolek(kol, None, (xl + (0.82 if k == 0 else -0.82), D - 0.45, z), 180, M)
        box('deka_%d_%.1f_%.1f' % (k, x0, z), xl - 0.47, xl + 0.47, yl - 0.98, yl + 0.35, z + 0.78, z + 0.86, deka, kol, zkoseni=0.035)
        box('polstar_%d_%.1f_%.1f' % (k, x0, z), xl - 0.3, xl + 0.3, yl + 0.55, yl + 0.9, z + 0.78, z + 0.9, M['bila'], kol, zkoseni=0.04)
    if rnd.random() < 0.7:
        S.stolek_k_luzku(kol, None, (x0 + 3.65 - 0.75, D - 1.6, z), 0, M)
    S.zidle_zluta(kol, None, (x0 + 2.5 + rnd.uniform(-0.2, 0.2), D - 2.9 + rnd.uniform(0, 0.3), z), rnd.uniform(160, 200), M)


def stanice(kol, M, x, y, z):
    """Stanice Dosyty v centrální jídelně: stolek s bránou a 3D kamerou, pracovní stůl, koš na váze s displejem, vozík."""
    S.nerez_stul('stanice', kol, None, (x, y, z), 0, M, delka=0.75, hloubka=0.85, lem=False)
    for yy in (y - 0.42, y + 0.42):
        S.trubka('brana', (x, yy, z + 0.9), (x, yy, z + 1.55), 0.025, M['nerez'], kol)
    box('brana_pricka', x - 0.04, x + 0.04, y - 0.46, y + 0.46, z + 1.53, z + 1.6, M['nerez'], kol)
    box('kamera_3d', x - 0.08, x + 0.08, y - 0.03, y + 0.03, z + 1.46, z + 1.52, M['cerna'], kol)
    S.nerez_stul('pracovni_stul', kol, None, (x + 1.15, y, z), 0, M, delka=1.3, hloubka=0.8)
    S.podnos('stanice_podnos', kol, None, (x, y, z + 0.9), 0, M, stav='zbytky', detail=False)
    S.podnos('stul_podnos', kol, None, (x + 1.0, y - 0.05, z + 0.9), 8, M, stav='zbytky', detail=False)
    box('vaha_deska', x + 0.55, x + 1.15, y - 1.25, y - 0.65, z, z + 0.07, M['nerez'], kol, zkoseni=0.01)
    S.rotace('kos', [(0, 0), (0.19, 0), (0.23, 0.6), (0.236, 0.606)], M['kbelik'], kol, (x + 0.85, y - 0.95, z + 0.07), None,
             seg=40, tloustka=0.008)
    S.trubka('displej_sloupek', (x + 0.3, y - 1.2, z), (x + 0.3, y - 1.2, z + 1.05), 0.022, M['nerez'], kol)
    box('displej', x + 0.18, x + 0.42, y - 1.25, y - 1.2, z + 1.02, z + 1.14, M['cerna'], kol, zkoseni=0.01)
    S.vozik(kol, None, (x - 1.15, y + 0.15, z), 90, M, otevreny=True, pater=5, dvere=False, stav_podnosu='zbytky')
    return Vector((x, y, z + 1.5))                          # rameno 3D kamery (kotva obrazu stanice)


def postav():
    vycisti()
    M = S.materialy()
    kol = S.kolekce('Rez')
    rez = mat('rez_hrana', '#d9cebd', 0.85, 0.25)            # řezné plochy desek a jádra (poché)
    fas = mat('rez_fasada', '#efe6d6', 0.8, 0.3)             # krémová fasáda
    fas_pas = mat('rez_fasada_pas', '#c9b9a2', 0.75, 0.3)    # tmavší pás atiky a parapety
    st_pokoj = mat('rez_stena_pokoj', '#b9c4b0', 0.9, 0.25)  # šalvějové pokoje
    st_krem = mat('rez_stena_krem', '#efe6d6', 0.9, 0.25)    # krémová jídelna a přípravny
    zelena = mat('rez_zelena', '#2f7a4c', 0.7, 0.3)
    sklo = M['sklo_okna']                                    # zvenku (čelní fasáda) tmavší sklo
    sklo_sv = mat('rez_sklo', '#e3ecf1', 0.1, 0.5)           # zadní okna zevnitř světlá (obloha), bez šumu průhlednosti:
    nt = sklo_sv.node_tree                                    # kamera vidí světlé sklo, slunce a odrazy jím projdou
    out = nt.nodes['Material Output']
    lp, tr, mx = nt.nodes.new('ShaderNodeLightPath'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs['Fac'])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(nt.nodes['Principled BSDF'].outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    teren = S.kvadr('teren', (400, 400, 0.2), (0, 0, -0.35), mat('teren_lapac', '#e9e2d6', 0.9), kol)
    box('sokl', -0.5, L + 0.5, -0.3, D + 0.5, -0.25, 0.0, fas_pas, kol)
    # desky pater a střechy (horní plocha = podlaha, čelo v y = 0 je řez)
    for j in range(NP + 2):
        z = z_patra(j) if j <= NP else z_patra(NP) + HP
        if j > 0:
            box('deska_%d' % j, -TS, L + TS, 0.0, D + TS, z - TL, z, rez, kol)
        if j <= NP:
            podl = M['dlazba_jidelna'] if j == 0 else M['podlaha_jip']
            box('podlaha_%d' % j, 0.0, X_JADRO, 0.0, D, z, z + 0.02, podl, kol)
    # zadní stěna s okny a čelní fasáda (x = 0) s okny, po patrech
    for j in range(NP + 1):
        z0 = z_patra(j)
        h = (H0 if j == 0 else HP) - TL
        if j == 0:
            okna_zad = [(2.5, 3.0, 0.5, 3.4), (7.5, 3.0, 0.5, 3.4)] + [(x, 2.2, 0.9, 3.2) for x in (12.5, 16.5, 20.5, 24.0)]
            okna_cel = [(1.6, 2.2, 0.0, 3.2), (4.6, 2.6, 0.5, 3.4)]
        else:
            okna_zad = [(b * POKOJ + c, 1.5, 0.9, 2.55) for b in range(4) for c in (1.35, 3.65)] + [(23.0, 1.5, 0.9, 2.55)]
            okna_cel = [(1.8, 1.4, 0.9, 2.55), (4.6, 1.4, 0.9, 2.55)]
        stena_s_okny('zad_%d' % j, 'x', 0.0, L, D, D + TS, z0, z0 + h, okna_zad, fas, kol, sklo=sklo_sv)
        stena_s_okny('cel_%d' % j, 'y', 0.0, D + TS, -TS, 0.0, z0, z0 + h, okna_cel, fas, kol, sklo=sklo, parapet=fas_pas)
        box('stit_p_%d' % j, L, L + TS, 0.0, D + TS, z0, z0 + h, fas, kol)
        # vnitřní omítka zadní stěny a čela (barva místnosti), ať zevnitř nesvítí fasáda
        vnitrni = st_krem if j == 0 else st_pokoj
        stena_s_okny('zad_vnitr_%d' % j, 'x', 0.0, X_SLUZBY if j else L, D - 0.02, D, z0 + 0.02, z0 + h, okna_zad, vnitrni, kol)
        if j:
            stena_s_okny('zad_vnitr_sl_%d' % j, 'x', X_SLUZBY, L, D - 0.02, D, z0 + 0.02, z0 + h, okna_zad, st_krem, kol)
        stena_s_okny('cel_vnitr_%d' % j, 'y', 0.0, D, 0.0, 0.02, z0 + 0.02, z0 + h, okna_cel, vnitrni, kol)
    # střecha: atika, strojovna, vzduchotechnika
    zs = z_patra(NP) + HP
    box('atika_c', -TS, 0.0, 0.0, D + TS, zs, zs + 0.9, fas_pas, kol)
    box('atika_z', 0.0, L, D, D + TS, zs, zs + 0.9, fas_pas, kol)
    box('atika_p', L, L + TS, 0.0, D + TS, zs, zs + 0.9, fas_pas, kol)
    box('atika_rez', 0.0, L, 0.0, 0.25, zs, zs + 0.9, rez, kol)
    box('strojovna', 20.5, 28.5, 1.6, 5.8, zs, zs + 2.8, fas, kol, zkoseni=0.05)
    for k in range(9):
        box('zaluzie_strojovny_%d' % k, 21.0 + k * 0.82, 21.5 + k * 0.82, 1.55, 1.6, zs + 0.8, zs + 2.3, fas_pas, kol)
    for k, (x, y) in enumerate(((4.0, 3.2), (8.5, 3.2), (13.0, 3.2))):
        box('vzt_%d' % k, x - 0.9, x + 0.9, y - 0.7, y + 0.7, zs, zs + 0.9, M['nerez_mat'], kol, zkoseni=0.04)
        S.valec('vzt_ventilator_%d' % k, 0.45, 0.04, (x, y, zs + 0.9), M['cerna'], kol, seg=32)
    # výtahové jádro přes všechna patra (řez = poché), výtahové dveře z nerezu na boku
    box('jadro', X_JADRO, L, -0.03, D, 0.0, zs - 0.012, rez, kol)   # čelo o kousek před deskami (bez souběžných ploch)
    for j in range(NP + 1):
        z0 = z_patra(j)
        for yc in (2.2, 4.6):
            box('vytah_dvere_%d_%.0f' % (j, yc), X_JADRO - 0.03, X_JADRO, yc - 0.55, yc + 0.55, z0 + 0.02, z0 + 2.2, M['nerez'], kol)
            box('vytah_ram_%d_%.0f' % (j, yc), X_JADRO - 0.02, X_JADRO, yc - 0.68, yc + 0.68, z0 + 0.02, z0 + 2.35, M['nerez_mat'], kol)
    # lůžková patra: příčky, pokoje, přípravna s vozíkem u výtahu
    body = []
    for j in range(1, NP + 1):
        z = z_patra(j) + 0.02
        h = HP - TL - 0.02
        for b in range(1, 5):
            box('pricka_%d_%d' % (j, b), b * POKOJ - 0.07, b * POKOJ + 0.07, 0.0, D, z, z + h, st_pokoj, kol)
        for b in range(4):
            pokoj(kol, M, b * POKOJ, z, sem=10 * j + b)
        S.vozik(kol, None, (23.4, 2.6, z), 90, M, otevreny=False)
        S.skrinka(kol, None, (21.6, D - 0.45, z), 180, M, sirka=2.2)
        body.append(Vector((23.4, 2.6, z + 1.2)))
    # přízemí: vstupní hala vlevo, centrální jídelna se stanicí vpravo
    z = 0.02
    box('pricka_haly', 10.0 - 0.08, 10.0 + 0.08, 3.6, D, z, H0 - TL, st_krem, kol)
    box('recepce', 3.2, 6.6, 4.4, 5.2, z, z + 1.1, M['drevo'], kol, zkoseni=0.03)
    for k in range(4):
        S.zidle_zluta(kol, None, (1.2, 1.6 + k * 0.62, z), -90, M)
    TV.rostlina(kol, Vector((8.9, 6.5, z)), vyska=0.9, sem=3)
    for (x, y) in ((11.6, 1.8), (11.6, 4.6), (14.2, 1.8), (14.2, 4.6), (16.8, 1.8), (16.8, 4.6)):
        S.stul_jidelna(kol, None, (x, y, z), 0, M)
    box('zelena_plocha', 18.8, 23.2, 2.2, 6.4, z, z + 0.012, zelena, kol)
    C = stanice(kol, M, 20.4, 4.6, z)
    S.vozik(kol, None, (24.6, 2.2, z), 90, M, otevreny=False)        # další vozík právě přijel výtahem
    TV.rostlina(kol, Vector((18.2, 6.6, z)), vyska=0.7, sem=5)
    bpy.context.view_layer.update()
    return dict(M=M, teren=teren, stanice=C, patra=body, zelena=zelena, st_pokoj=st_pokoj, st_krem=st_krem, fas=fas)


def kamera(d):
    """Ortho kamera zepředu zleva (azimut 20°, sklon 16°: vidět do hloubky pokojů), budova v pravých dvou třetinách záběru."""
    cd = bpy.data.cameras.new('kamera_rez')
    cd.type = 'ORTHO'
    cam = bpy.data.objects.new('kamera_rez', cd)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    yaw, pitch = math.radians(20), math.radians(16)
    smer = Vector((math.sin(yaw), math.cos(yaw), 0)) * math.cos(pitch) + Vector((0, 0, -math.sin(pitch)))   # kam se dívá
    cil = Vector((L / 2, D / 2, 9.0))
    cam.location = cil - smer * 80
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = smer.to_track_quat('-Z', 'Y')
    cd.clip_end = 300
    bpy.context.view_layer.update()
    # rohy budovy (se střechou a soklem) v osách kamery
    zs = z_patra(NP) + HP
    rohy = [Vector((x, y, z)) for x in (-0.5, L + 0.5) for y in (-0.3, D + 0.5) for z in (-0.25, zs + 2.8)]
    inv = cam.matrix_world.inverted()
    loc = [inv @ p for p in rohy]
    x0, x1 = min(p.x for p in loc), max(p.x for p in loc)
    y0, y1 = min(p.y for p in loc), max(p.y for p in loc)
    # budova: od 800 px (vlevo zůstane místo na obří číslo a mřížku 600 talířků slajdu) do 1890 px, svisle mezi 70 a 1010 px
    sirka_px, vyska_px = 1890 - 800, 1010 - 70
    k = min(sirka_px / (x1 - x0), vyska_px / (y1 - y0))      # px na metr
    cd.ortho_scale = W_PX / k
    # posun kamery v jejích osách: levý okraj budovy na 800 px, svisle na střed pásu 70–1010
    pravy = cam.matrix_world.to_3x3() @ Vector((1, 0, 0))
    horni = cam.matrix_world.to_3x3() @ Vector((0, 1, 0))
    dx = x0 - (800 - W_PX / 2) / k
    dy = (y0 + y1) / 2 - (H_PX / 2 - (70 + 1010) / 2) / k
    cam.location = cam.location + pravy * dx + horni * dy
    bpy.context.view_layer.update()
    print('[rez] px/m %.1f, ortho %.2f' % (k, cd.ortho_scale))
    return cam


def vzhled(sc, d):
    TV.aplikuj('stul', slunce=(-50.0, 30.0), sila=A.slunce, uhel=2.5, obloha=1.1, okna=0, ostatni=0, zaluzie=0,
               steny='krem', podlaha='linoleum', engine='CYCLES', vzorky=A.vzorky, expozice=A.expozice, procenta=A.procenta)
    TV.terrazzo(d['M']['dlazba_jidelna'])                    # jídelna terrazzo, pokoje modrošedé linoleum
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'METAL'
        pr.get_devices()
        for dv in pr.devices:
            dv.use = (dv.type == 'METAL')
        sc.cycles.device = 'GPU'
        print('[rez] GPU Metal:', [dv.name for dv in pr.devices if dv.use])
    except Exception as e:
        print('[rez] Metal nejde:', e)
    sc.cycles.adaptive_threshold = 0.015
    d['teren'].is_shadow_catcher = True
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = W_PX, H_PX
    s = sc.render.image_settings
    s.file_format, s.color_mode, s.color_depth = 'PNG', 'RGBA', '8'


def na_porcelan(png, jpg):
    """Průhledný render na porcelánové pozadí #f6f2ea (pixely jsou už v zobrazovacím prostoru) a do JPG."""
    import numpy as np
    img = bpy.data.images.load(png)
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)
    por = np.array([0xf6, 0xf2, 0xea], dtype=np.float32) / 255.0
    a[..., :3] = a[..., :3] * a[..., 3:4] + por * (1 - a[..., 3:4])     # PNG z Blenderu je s přímou alfou
    a[..., 3] = 1.0
    out = bpy.data.images.new('rez_jpg', w, h, alpha=False)
    out.colorspace_settings.name = 'Non-Color'
    out.pixels.foreach_set(a.ravel())
    out.filepath_raw = jpg
    out.file_format = 'JPEG'
    try:
        out.save(quality=92)
    except TypeError:
        out.save()
    print('[rez] %s  %d kB' % (jpg, os.path.getsize(jpg) // 1000))


def main():
    t0 = time.time()
    d = postav()
    sc = bpy.context.scene
    cam = kamera(d)
    vzhled(sc, d)
    print('[rez] scéna %.1f s' % (time.time() - t0), flush=True)

    def px(p):
        u = world_to_camera_view(sc, cam, p)
        return [int(round(u.x * W_PX)), int(round((1 - u.y) * H_PX))]
    data = {'stanice': [px(d['stanice'])] + [px(p) for p in d['patra']]}
    print('[rez] json', data, flush=True)
    if A.jen_scena:
        print('[rez] objektů', len(bpy.data.objects))
        return
    os.makedirs(A.vystup, exist_ok=True)
    with open(os.path.join(A.vystup, 'hero-rez.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f)
    png = os.path.join(tempfile.gettempdir(), 'hero-rez-teply.png')
    sc.render.filepath = png
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('[rez] render %.0f s' % (time.time() - t), flush=True)
    na_porcelan(png, os.path.join(A.vystup, 'hero-rez.jpg'))


main()
