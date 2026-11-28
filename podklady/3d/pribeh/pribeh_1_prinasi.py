# -*- coding: utf-8 -*-
"""
Dosyta · příběh, klip 1 „pribeh-1-prinasi“ (slajd 1, 6,0 s).

Pokoj na JIP z Ondrova světa (svet.py se jen importuje přes pribeh_spolecne, nemění se). Sestra (hliněná figurína
v bílém) přinese pacientovi podnos s obědem (polévka, vepřová pečeně, brambory, kapusta, lísteček s čárovým kódem,
bez víka) a položí ho na stolek u lůžka. Pacient polosedí v lůžku a pootočí hlavu k jídlu, sestra se po položení
podívá na pacienta.

Kamera stojí vlevo před nohama lůžka (u okna) a dívá se přes lůžko k pravé stěně. Sestra jde od dveří, které má
za sebou, podél lůžka ke stolku. Kamera ji pomalu sleduje a jemným jeřábovým nájezdem se zvedá nad nohy lůžka
(ease in/out), takže na konci se na podnos dívá 36° shora; posledních 0,8 s stojí. Levá třetina obrazu (x < 640)
zůstává klidná a světlá (bílá stěna, na začátku zavřené dveře). Děj je vpravo.

Děj (30 fps, 180 snímků): 1–34 sestra nese podnos ke stolku (1.0 m/s, podnos o 7 cm výš než deska), 26–64 ho
spouští a pokládá (pustí 64, ruce dole 99), pacient otáčí hlavu k podnosu 20–68, sestra se dívá na pacienta 72–104,
pak přenese váhu a nadechne se (93–148), kamera stojí od 156 do 180 (posledních 24 snímků je statických).

Úpravy podle posudku (jen v tomto klipu, svet.py ani pribeh_spolecne.py se nemění): konec kamery výš a víc shora,
zadní strana monitoru matně šedá, hrboly přikrývky stlačené víc (0.85), ořez rubu haleny (zubaté švy na ramenou;
Corrective Smooth dělal tečky, je jen volba --halena obe|halena), šťáva pod pečení zmenšená do dna talíře,
viditelné spuštění podnosu, dech sestry, finál 96 vzorků (--final … --vzorky 96 --halena bez).

Spuštění z kořene repa (Blender: Mac /opt/homebrew/bin/blender,
Windows "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"):
  blender -b -P podklady/3d/pribeh/pribeh_1_prinasi.py -- --nahled   # poslední snímek -> podklady/3d/pribeh/nahled-1.jpg
  blender -b -P podklady/3d/pribeh/pribeh_1_prinasi.py -- --animatik # 960 x 540, málo vzorků -> _prace/pribeh-1-prinasi/animatik.mp4
  blender -b -P podklady/3d/pribeh/pribeh_1_prinasi.py -- --final    # 1920 x 1080 -> prezentace/v3/media/pribeh-1-prinasi.mp4 + .jpg
  blender -b -P podklady/3d/pribeh/pribeh_1_prinasi.py -- --blend    # scéna s dějem -> podklady/3d/pribeh/sceny/pribeh-1-prinasi.blend
Další volby: --blend CESTA, --prace ADRESAR (výchozí podklady/3d/pribeh/_prace/pribeh-1-prinasi), --vzorky N, --procenta P,
--jen-snimky 1,60,180 (jen tyto snímky do _prace/.../snimky), --rozsah 1-60 (finál po dílech; díl s posledním snímkem
klip složí), --sloz (jen ffmpeg z hotových snímků), --engine CYCLES, --vystup ADRESAR (pracovní snímky).
"""
import bpy
import math
import os
import sys
import time
import shutil
import subprocess
from mathutils import Vector, Euler, Quaternion, Matrix

TU = os.path.dirname(os.path.abspath(__file__))
if TU not in sys.path:
    sys.path.insert(0, TU)
sys.dont_write_bytecode = True
import pribeh_spolecne as ps  # noqa: E402
import svet  # noqa: E402  (Ondrův svět, NEMĚNIT)

NAZEV = 'pribeh-1-prinasi'
PRACE = ps.prace(NAZEV)          # přepíše --prace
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
NESE_VYS = 0.07          # při chůzi nese podnos o 7 cm výš (dno ~1.07 m), u stolku ho plynule spustí na desku
RUKA_DOLU = 0.01         # zápěstí na podnosu o 1 cm níž než ps.RUKA_NA_PODNOSU (ruce drží okraj)
HALENA_REZIM = 'bez'     # zubaté švy haleny: stačí ořez rubu (bez). Corrective Smooth (obe | halena) dělal na
                         # ramenou tmavé tečky (srovnání v pracovní složce mimo repo)
F_KAMERA_STOP = N - 24   # kamera dojede a posledních 0,8 s stojí

# kamera: (poloha, cíl, ohnisko mm) na začátku a na konci jízdy. Konec je výš a blíž (jemný jeřábový nájezd), aby se
# na talíř koukalo víc shora, podnos byl větší, hrboly přikrývky u spodního okraje a monitor nad horním okrajem.
KAMERA_START = ((-1.05, 1.75, 1.62), (1.40, 0.00, 1.06), 25.5)
# konec spočítaný sondou (pomocný skript mimo repo): na talíř 36° shora, talíř ~212 x 124 px
# (dřív 182 x 51), sestra celá x >= 709, hlava pacienta celá, monitor nad horním okrajem, hrboly pod spodním okrajem
KAMERA_KONEC = ((0.36, 1.32, 2.34), (1.24, -0.35, 1.155), 34.0)
CLONA = 4.5              # jemná hloubka ostrosti (zaostřeno na podnos, čelo lůžka vpředu měkce rozostřené)
SILA_PRIKRYVKY = 0.85    # jak moc stlačit hrboly přikrývky u nohou (0 = knihovní tvar)
MONITOR_BARVA = '#7d848c'  # zadní strana monitoru na stropním rameni: matně šedá místo černé (nejtmavší místo obrazu)
STAVA_R_MAX = 0.086      # šťáva pod pečení nesmí přesahovat ploché dno talíře (r 0.082), jinak vykukuje pod okrajem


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
    uhlad_prikryvku(p, sila=SILA_PRIKRYVKY)
    s = ps.sestra(kol, M)
    vyhlad_halenu(s)
    o = ps.obed(kol, None, M, 'plny', seed=1, nazev='podnos_obed_plny')
    uprav_stavu(o)
    zesvetli_monitor(M)
    v = ps.rychlost_chuze(s, 'nese_podnos') / MERITKO_CHUZE
    d = ps.Drah(CESTA, f0=F_CHUZE, rychlost=v, rotz_konec=ps.SESTRA_U_STOLKU[2])
    f_stop = int(round(d.f1))
    f_poklada = f_stop - 3
    f_pusti = f_poklada + int(round(29 * MERITKO_POKLADANI))   # poklada_vozik pouští podnos na 30. snímku akce
    ps.akce(s, [('nese_podnos', F_CHUZE, f_stop + 2), ('poklada_vozik', f_poklada)])
    zpomal_akce(s, {'nese_podnos': MERITKO_CHUZE, 'poklada_vozik': MERITKO_POKLADANI}, F_CHUZE, f_stop + 2)
    # podnos se nese o NESE_VYS výš než deska a při pokládání ho sestra viditelně spustí (dřív jen 2 cm dosednutí)
    zapec_vyse(s, F_CHUZE, N, poloha=d.poloha, podnos=o,
               nese=lambda f: 1 - ps.faze(f, f_pusti - 18, f_pusti),       # podnos dosedne na stolek
               ruce=lambda f: 1 - ps.faze(f, f_pusti + 1, f_pusti + 11),   # ruce se pustí
               polozeny=ps.mat_podnosu(*ps.PODNOS_STOLEK),
               vyska=lambda f: NESE_VYS * (1 - ps.faze(f, f_stop - 8, f_pusti - 2)))
    hlava_pacienta(p, f_stop, N)
    pohled_sestry(s, kol, ps.OCI_PACIENTA + Vector((0.0, 0.05, 0.02)), f_pusti + 8, f_pusti + 40)
    f_ruce_dole = f_poklada + int(round(59 * MERITKO_POKLADANI))
    dech_sestry(s, f_ruce_dole - 6, F_KAMERA_STOP)
    nastav_kameru()
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, N
    print('[klip1] sestra dojde %d, pokládá od %d, pustí %d, ruce dole %d, kamera stojí od %d, konec %d'
          % (f_stop, f_poklada, f_pusti, f_poklada + int(round(59 * MERITKO_POKLADANI)), F_KAMERA_STOP, N))
    return dict(sv=sv, M=M, kol=kol, p=p, s=s, o=o, d=d, f_stop=f_stop, f_pusti=f_pusti)


def zapec_vyse(s, f0, f1, poloha, podnos, nese, ruce, polozeny, vyska):
    """Kopie ps.zapec (společný modul se nemění) s navíc vyska(f): o kolik m výš než kost DRZAK_PODNOSU je podnos
    v rukou. IK cíle rukou jsou na podnosu, takže ruce jdou s ním. Klíč na každém snímku f0..f1."""
    sc = bpy.context.scene
    rig = s['rig']
    pk = podnos['koren'] if isinstance(podnos, dict) else podnos
    pk.parent = None
    pk.rotation_mode = 'QUATERNION'
    ps.drz_podnos(s, pk)
    for e in s['cile']:              # zápěstí o RUKA_DOLU níž, ať palčáky drží okraj podnosu, ne horní plochu rohů
        e.location.z -= RUKA_DOLU
    q_posl = None
    for f in range(int(f0), int(f1) + 1):
        x, y, rz = poloha(f)
        ps.umisti_sestru(s, x, y, rz, f)
        sc.frame_set(f)
        drz = rig.pose.bones['DRZAK_PODNOSU'].head.copy()
        v_rukou = (Matrix.Translation(Vector((0.0, 0.0, vyska(f)))) @ rig.matrix_world @ Matrix.Translation(drz)
                   @ Matrix.Rotation(math.radians(-90), 4, 'Z'))
        w = max(0.0, min(1.0, nese(f)))
        l, q, _ = ps.mezi_matice(polozeny, v_rukou, w).decompose()
        if q_posl is not None:
            q.make_compatible(q_posl)
        q_posl = q.copy()
        pk.location = l
        pk.rotation_quaternion = q
        pk.keyframe_insert('location', frame=f)
        pk.keyframe_insert('rotation_quaternion', frame=f)
        r = max(0.0, min(1.0, ruce(f)))
        for c in s['ik']:
            c.influence = r
            c.keyframe_insert('influence', frame=f)
    sc.frame_set(int(f0))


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


def vyhlad_halenu(s, faktor=0.5, opakovani=8):
    """Knihovní halena má na ramenou zubaté švy (vrcholy jsou svařené, zuby dělá deformace kostrou).
    Za Armature dáme Corrective Smooth: vyhladí jen deformaci, klidový tvar haleny zůstane. Jen v tomto klipu."""
    rezim = _volba('--halena') or HALENA_REZIM     # obe | halena | bez
    jmena = {'obe': ('SESTRA_HALENA', 'SESTRA_TELO'), 'halena': ('SESTRA_HALENA',), 'bez': ()}.get(rezim, ())
    for ob in s['site']:
        if ob.name.startswith('SESTRA_HALENA'):
            for sl in ob.material_slots:     # ořez rubu haleny (viz níž), platí ve všech režimech
                if sl.material is not None:
                    try:
                        sl.material.use_backface_culling = True
                    except Exception:
                        pass
        if not jmena or not ob.name.startswith(jmena):
            continue
        if any(m.type == 'CORRECTIVE_SMOOTH' for m in ob.modifiers):
            continue
        m = ob.modifiers.new('vyhlazeni_svu', 'CORRECTIVE_SMOOTH')
        m.factor = faktor
        m.iterations = opakovani
        m.smooth_type = 'LENGTH_WEIGHTED'
        m.rest_source = 'ORCO'
        m.use_only_smooth = False
        m.use_pin_boundary = False
        # Samotná halena vyhlazená nad nevyhlazenou kůží = kůže prolézá švem (tečky), proto režim 'obe' vyhladí i kůži.
        # Halena je navíc uzavřená skořepina s tloušťkou: ořez rubu schová vnitřní plochu, kdyby ji deformace vytlačila.
        print('[klip1] %s: Corrective Smooth %.2f x %d za %s (režim %s)'
              % (ob.name, faktor, opakovani, [x.type for x in ob.modifiers], rezim))


def uprav_stavu(o, r_max=None):
    """Hnědá šťáva pod pečení (svet.jidlo_obed) je větší než ploché dno talíře a vykukuje pod jeho okrajem.
    Ve vlastní scéně ji posuneme kousek ke středu talíře a zmenšíme v XY tak, aby nikde nepřesáhla r_max."""
    r_max = r_max or STAVA_R_MAX
    jidlo = o.get('jidlo')
    if jidlo is None:
        return
    for ob in [x for x in jidlo.children if x.name.startswith('stava') and x.type == 'MESH']:
        st = ob.location.copy()
        body = [Vector((v.co.x, v.co.y)) for v in ob.data.vertices]

        def r_nejvic(stred, k):
            return max((Vector((stred.x, stred.y)) + b * k).length for b in body)

        stred = Vector((st.x * 0.55, st.y * 0.55, st.z))        # o 2 cm blíž ke středu talíře (zůstane větší)
        lo, hi = 0.4, 1.0
        if r_nejvic(stred, 1.0) <= r_max:
            k = 1.0
        else:
            for _ in range(30):
                mid = (lo + hi) / 2
                if r_nejvic(stred, mid) <= r_max:
                    lo = mid
                else:
                    hi = mid
            k = lo
        ob.location = stred
        ob.scale = (k, k, 1.0)
        print('[klip1] šťáva %s: střed (%.3f, %.3f) -> (%.3f, %.3f), XY %.2f, r max %.3f'
              % (ob.name, st.x, st.y, stred.x, stred.y, k, r_nejvic(stred, k)))


def zesvetli_monitor(M):
    """Zadní strana monitoru na stropním rameni je černá a je to nejkontrastnější místo obrazu. Ve vlastní scéně
    dostane matně šedý plast (svet.py se nemění)."""
    mat = svet.material('monitor_zada_pribeh', MONITOR_BARVA, 0.7, lesk=0.3)
    n = 0
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob.name.startswith('monitor_ram'):
            for sl in ob.material_slots:
                sl.material = mat
            n += 1
    svet.pridej_ao()
    print('[klip1] monitor: %d rámů v %s' % (n, MONITOR_BARVA))


def _akce_s_krivkami(rig, nazev, cesty):
    """Nová akce (nepřiřazená rigu) s F-křivkami pro dané (cesta, index). Blender 5: slot + vrstva + channelbag."""
    akce = bpy.data.actions.new(nazev)
    fcs = {}
    try:
        slot = akce.slots.new(id_type='OBJECT', name=rig.name)
        vrstva = akce.layers.new('dech')
        pas = vrstva.strips.new(type='KEYFRAME')
        cb = pas.channelbag(slot, ensure=True)
        for cesta, i in cesty:
            fcs[(cesta, i)] = cb.fcurves.new(cesta, index=i)
    except AttributeError:          # starší Blender bez slotů
        for cesta, i in cesty:
            fcs[(cesta, i)] = akce.fcurves.new(cesta, index=i)
    return akce, fcs


def dech_sestry(s, f_od, f_klid, posun=0.012, naklon=1.4, nadech=0.7):
    """Sestra po položení nestojí jako socha: pomalu přenese váhu (pánev o posun m do strany, hrudník se protikloní
    o naklon °) a jednou se nadechne (hrudník o nadech °). Hladce od f_od, do f_klid - 8 dozní a od f_klid stojí úplně.
    Je to horní pás NLA v režimu COMBINE: delta k pózám z akcí (IK nohou drží chodidla na místě)."""
    rig = s['rig']
    ad = rig.animation_data
    kosti = rig.data.bones
    if 'PANEV' not in kosti or 'HRUDNIK' not in kosti:
        return
    cl, cq = 'pose.bones["PANEV"].location', 'pose.bones["HRUDNIK"].rotation_quaternion'
    akce, fcs = _akce_s_krivkami(rig, s['nazev'] + '_dech', [(cl, i) for i in range(3)] + [(cq, i) for i in range(4)])
    # směry v prostoru kostry (figurína se dívá do -y, .L je +x) převedené do klidových os kostí
    inv_p = kosti['PANEV'].matrix_local.to_3x3().inverted()
    inv_h = kosti['HRUDNIK'].matrix_local.to_3x3().inverted()
    bok = inv_p @ Vector((1.0, 0.0, 0.0))
    osa_naklon = (inv_h @ Vector((0.0, 1.0, 0.0))).normalized()
    osa_nadech = (inv_h @ Vector((1.0, 0.0, 0.0))).normalized()
    fc_l = [fcs[(cl, i)] for i in range(3)]
    fc_q = [fcs[(cq, i)] for i in range(4)]
    f_konec = f_klid - 8
    for f in range(1, N + 1):
        w = ps.faze(f, f_od, f_konec)                                  # přenesení váhy (jednou, pak drží)
        d = math.sin(math.pi * ps.faze(f, f_od + 4, f_konec))          # jeden nádech a výdech
        l = bok * (posun * w)
        q = (Quaternion(osa_naklon, math.radians(-naklon) * w) @ Quaternion(osa_nadech, math.radians(-nadech) * d))
        for i in range(3):
            fc_l[i].keyframe_points.insert(f, l[i], options={'FAST'})
        for i in range(4):
            fc_q[i].keyframe_points.insert(f, q[i], options={'FAST'})
    for fc in fc_l + fc_q:
        fc.update()
    tr = ad.nla_tracks.new()
    tr.name = '99_dech'
    st = tr.strips.new('dech', 1, akce)
    try:
        if akce.slots and st.action_slot is None:
            st.action_slot = akce.slots[0]
    except Exception:
        pass
    st.blend_type = 'COMBINE'
    st.extrapolation = 'HOLD'
    st.use_auto_blend = False
    st.blend_in = st.blend_out = 0
    sc = bpy.context.scene
    kontrola = []
    for f in (f_od - 2, (f_od + f_konec) // 2, f_konec, f_klid, N):
        sc.frame_set(f)
        kontrola.append('%d: pánev %s hlava %s' % (f, tuple(round(x, 3) for x in rig.matrix_world @ rig.pose.bones['PANEV'].head),
                                                   tuple(round(x, 3) for x in rig.matrix_world @ rig.pose.bones['HLAVA'].head)))
    print('[klip1] dech sestry %d -> %d, stojí od %d (pánev %.3f m, hrudník %.1f° / %.1f°)\n   %s'
          % (f_od, f_konec, f_klid, posun, naklon, nadech, '\n   '.join(kontrola)))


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
    ff = ps.najdi_ffmpeg()
    if not ff:
        ps.bez_ffmpeg(adr)
        return False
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
    if ffmpeg_video(adr, os.path.join(MEDIA, NAZEV + '.mp4'), 20) is False:
        return False
    posl = os.path.join(adr, 'f_%04d.jpg' % N)
    uloz_jpg(posl, os.path.join(MEDIA, NAZEV + '.jpg'), 90)
    ps.zmensi(posl, NAHLED, 960, 540, 90)
    print('[klip1] náhled', NAHLED)
    return True


def _volba(jm):
    return sys.argv[sys.argv.index(jm) + 1] if jm in sys.argv and sys.argv.index(jm) + 1 < len(sys.argv) else ''


def main():
    global KAMERA_KONEC, PRACE
    a = ps.argumenty()
    PRACE = ps.prace(NAZEV, a.prace)
    sc = bpy.context.scene
    rozsah = _volba('--rozsah')       # např. 1-60: jen část finálu (mezi díly se GPU uvolní pro jiné úlohy)
    kk = _volba('--kamera-konec')     # zkouška konce kamery: x,y,z,cx,cy,cz,mm
    if kk:
        c = [float(x) for x in kk.split(',')]
        KAMERA_KONEC = ((c[0], c[1], c[2]), (c[3], c[4], c[5]), c[6])
        print('[klip1] konec kamery z příkazové řádky', KAMERA_KONEC)
    if '--sloz' in sys.argv:          # jen složit video z hotových snímků (bez GPU)
        sloz_final(a.vystup or os.path.join(PRACE, 'final'))
        return
    if a.final or rozsah or a.blend:
        vzorky, procenta = a.vzorky or 96, a.procenta or 100
    elif a.animatik:
        vzorky, procenta = a.vzorky or 12, a.procenta or 50
    else:
        vzorky, procenta = a.vzorky or 48, a.procenta or 100
    a.procenta = procenta
    postav(a, vzorky)
    if a.blend:                       # scéna s celým dějem (vše je v klíčích a NLA), bez renderu
        ps.uloz_scenu(ps.cesta_blendu(a.blend, NAZEV), NAZEV, 1, N, kvalita=95)
        return
    os.makedirs(PRACE, exist_ok=True)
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
