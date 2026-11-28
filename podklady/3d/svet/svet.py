# -*- coding: utf-8 -*-
"""
Dosyta · společný 3D svět prezentace podle fotek z FNUSA (Hack jak Brno 2026).

Procedurálně postaví čtyři místa (JIP_pokoj, Chodba_vozik, Jidelna_stanice, Kuchyne),
předměty (podnos FNUSA, talíř, miska, příbor, jídlo, lísteček, váha s kbelíkem, vozík)
a vyrenderuje záběry pro slajdy. Předloha: podklady/fotky-fnusa/*.jpg.

Spuštění (Mac, Blender 5.3):
  /opt/homebrew/bin/blender -b -P podklady/3d/svet/svet.py -- --zaber vse
Spuštění (Windows, Blender 4.5 LTS):
  "D:\\Tools\\blender-4.5.15\\blender.exe" -b -P podklady\\3d\\svet\\svet.py -- --zaber jip-z-luzka

Volby (za "--"):
  --zaber NAZEV[,NAZEV]  který záběr (vse = všechny), seznam viz ZABERY dole
  --rozliseni 1920x1080  rozlišení
  --procenta 50          náhled v polovičním rozlišení
  --vzorky 64            vzorky EEVEE pro fotky
  --video                vyrenderuje i video záběru (4 s pohyb + 0,5 s klid, 30 fps, ffmpeg)
  --jen-video            jen video, bez fotky
  --vystup ADRESAR       kam ukládat (výchozí prezentace/v3/media)
  --nahledy              k fotkám uloží i náhledy 960 × 540 do podklady/3d/svet/nahledy
  --glb                  export míst a předmětů do podklady/3d/svet/modely/*.glb
  --blend SOUBOR.blend   uloží postavenou scénu
  --bez-renderu          jen postaví (a případně exportuje/uloží)
  --engine EEVEE|CYCLES  výchozí EEVEE
"""
import bpy
import bmesh
import math
import os
import sys
import random
import shutil
import subprocess
import tempfile
import time
import argparse
from mathutils import Vector, Matrix, Euler, noise

TU = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(TU, '..', '..', '..'))
MEDIA = os.path.join(REPO, 'prezentace', 'v3', 'media')


def argumenty():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(prog='svet.py')
    p.add_argument('--zaber', default='vse')
    p.add_argument('--rozliseni', default='1920x1080')
    p.add_argument('--procenta', type=int, default=100)
    p.add_argument('--vzorky', type=int, default=64)
    p.add_argument('--vzorky-video', type=int, default=24)
    p.add_argument('--video', action='store_true')
    p.add_argument('--jen-video', action='store_true')
    p.add_argument('--vystup', default=MEDIA)
    p.add_argument('--nahledy', action='store_true')
    p.add_argument('--glb', action='store_true')
    p.add_argument('--blend', default='')
    p.add_argument('--bez-renderu', action='store_true')
    p.add_argument('--engine', default='EEVEE', choices=['EEVEE', 'CYCLES'])
    p.add_argument('--snimky', default='', help='pracovní adresář na snímky videa')
    p.add_argument('--animace', default='', help='uvod, konec, stanice (víc čárkou)')
    p.add_argument('--jen-snimky', default='', help='náhled animace: jen tyto snímky, např. 1,60,210')
    p.add_argument('--hero', default='', help='podnos,tablet,rez: hlavní obrázky v Cycles')
    p.add_argument('--stanice-glb', default='', help='jen export stanice pro aplikaci, např. aplikace/modely/stanice.glb')
    return p.parse_args(argv)


# ---------------------------------------------------------------- barvy a materiály
def lin(h):
    """#rrggbb (sRGB) -> lineární RGBA pro Blender."""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


MAT = {}


def _strom(m):
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        nt.links.new(bsdf.outputs[0], out.inputs['Surface'])
    return nt, bsdf


def material(nazev, barva, drsnost=0.7, kov=0.0, lesk=0.35, emise=0.0):
    if nazev in MAT:
        return MAT[nazev]
    m = bpy.data.materials.new(nazev)
    nt, bsdf = _strom(m)
    bsdf.inputs['Base Color'].default_value = lin(barva)
    bsdf.inputs['Roughness'].default_value = drsnost
    bsdf.inputs['Metallic'].default_value = kov
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = lesk
    if emise:
        bsdf.inputs['Emission Color'].default_value = lin(barva)
        bsdf.inputs['Emission Strength'].default_value = emise
    m.diffuse_color = lin(barva)
    m['zaklad'] = barva
    MAT[nazev] = m
    return m


def _souradnice(nt, meritko=(1, 1, 1), rot=(0, 0, 0)):
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = meritko
    mp.inputs['Rotation'].default_value = [math.radians(a) for a in rot]
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    return mp


def material_skvrny(nazev, zaklad, skvrna, meritko=260.0, podil=0.62, drsnost=0.75):
    """Litá podlaha s drobnými skvrnkami (JIP, chodba)."""
    m = material(nazev, zaklad, drsnost)
    nt, bsdf = _strom(m)
    mp = _souradnice(nt)
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = meritko
    nz.inputs['Detail'].default_value = 1.0
    nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.interpolation = 'CONSTANT'
    cr.color_ramp.elements[0].color = lin(zaklad)
    cr.color_ramp.elements[1].position = podil
    cr.color_ramp.elements[1].color = lin(skvrna)
    nt.links.new(nz.outputs['Fac'], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def material_sachovnice(nazev, b1, b2, dlazdice=0.3, drsnost=0.6, spara='#ffffff'):
    """Dlažba (jídelna, kuchyně): šachovnice dvou barev se spárou."""
    m = material(nazev, b1, drsnost)
    nt, bsdf = _strom(m)
    mp = _souradnice(nt, meritko=(1 / dlazdice, 1 / dlazdice, 1 / dlazdice))
    br = nt.nodes.new('ShaderNodeTexBrick')
    br.offset = 0.0
    br.inputs['Scale'].default_value = 1.0
    br.inputs['Brick Width'].default_value = 1.0
    br.inputs['Row Height'].default_value = 1.0
    br.inputs['Mortar Size'].default_value = 0.012
    br.inputs['Mortar'].default_value = lin(spara)
    ch = nt.nodes.new('ShaderNodeTexChecker')
    ch.inputs['Scale'].default_value = 1.0
    ch.inputs['Color1'].default_value = lin(b1)
    ch.inputs['Color2'].default_value = lin(b2)
    # posun o půl dlaždice, ať šachovnice sedí na spáry
    ad = nt.nodes.new('ShaderNodeVectorMath')
    ad.operation = 'ADD'
    ad.inputs[1].default_value = (0.0005, 0.0005, 0.0005)
    nt.links.new(mp.outputs['Vector'], ad.inputs[0])
    nt.links.new(ad.outputs['Vector'], ch.inputs['Vector'])
    nt.links.new(ad.outputs['Vector'], br.inputs['Vector'])
    nt.links.new(ch.outputs['Color'], br.inputs['Color1'])
    nt.links.new(ch.outputs['Color'], br.inputs['Color2'])
    nt.links.new(br.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def material_mrizka(nazev, barva, spara, velikost=0.6, rot=(0, 0, 0), sirka_spary=0.01, drsnost=0.8):
    """Kazetový strop nebo obklad: jednobarevné pole se spárami."""
    m = material(nazev, barva, drsnost)
    nt, bsdf = _strom(m)
    mp = _souradnice(nt, meritko=(1 / velikost, 1 / velikost, 1 / velikost), rot=rot)
    br = nt.nodes.new('ShaderNodeTexBrick')
    br.offset = 0.0
    br.inputs['Scale'].default_value = 1.0
    br.inputs['Brick Width'].default_value = 1.0
    br.inputs['Row Height'].default_value = 1.0
    br.inputs['Mortar Size'].default_value = sirka_spary
    br.inputs['Color1'].default_value = lin(barva)
    br.inputs['Color2'].default_value = lin(barva)
    br.inputs['Mortar'].default_value = lin(spara)
    nt.links.new(mp.outputs['Vector'], br.inputs['Vector'])
    nt.links.new(br.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def material_teren(nazev, barva, barva_nebe, sila_nebe, od=35.0, do=140.0):
    """Terén kolem budovy: blízko matný, do dálky plynule přechází v barvu nebe, takže horizont zmizí v bílé."""
    m = material(nazev, barva, 0.95)
    nt, bsdf = _strom(m)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = lin(barva_nebe)
    em.inputs['Strength'].default_value = sila_nebe
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ln = nt.nodes.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    nt.links.new(tc.outputs['Object'], ln.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = od
    mr.inputs['From Max'].default_value = do
    mr.interpolation_type = 'SMOOTHSTEP'
    nt.links.new(ln.outputs['Value'], mr.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(mr.outputs['Result'], mx.inputs[0])
    nt.links.new(bsdf.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return m


def materialy():
    M = {}
    M['stena'] = material('stena', '#f6f1e8', 0.92, lesk=0.2)
    M['strop'] = material_mrizka('strop', '#f7f4ee', '#d9d5cd', 0.6, sirka_spary=0.008)
    M['podlaha_jip'] = material_skvrny('podlaha_jip', '#c9cccb', '#a4a9aa', 240, 0.6)
    M['podlaha_chodba'] = material_skvrny('podlaha_chodba', '#dcdedd', '#bfc3c3', 240, 0.62)
    M['dlazba_jidelna'] = material_sachovnice('dlazba_jidelna', '#c4c6c7', '#9ea2a5', 0.3, spara='#d8d9d9')
    M['dlazba_kuchyne'] = material_sachovnice('dlazba_kuchyne', '#e2c6bd', '#b9bdbc', 0.2, spara='#efe9e6')
    M['obklad_x'] = material_mrizka('obklad_x', '#f6f6f4', '#dcdcda', 0.15, rot=(90, 0, 0), sirka_spary=0.02)
    M['obklad_y'] = material_mrizka('obklad_y', '#f6f6f4', '#dcdcda', 0.15, rot=(90, 0, 90), sirka_spary=0.02)
    M['bila'] = material('bila', '#f8f5ef', 0.6)
    M['ram_okna'] = material('ram_okna', '#f8f8f6', 0.5)
    M['zaluzie'] = material('zaluzie', '#f1f1ee', 0.55)
    M['radiator'] = material('radiator', '#f4f1ea', 0.5)
    M['potah'] = material('potah', '#2fa3e0', 0.42, lesk=0.45)
    M['luzko'] = material('luzko', '#ece6d9', 0.55)
    M['luzko_seda'] = material('luzko_seda', '#b4b9bd', 0.55)
    M['panel_modry'] = material('panel_modry', '#9fc6df', 0.5)
    M['cerna'] = material('cerna', '#232427', 0.55)
    M['guma'] = material('guma', '#3a3c3f', 0.8)
    M['obrazovka'] = material('obrazovka', '#1f2b31', 0.3, lesk=0.5)
    M['krivka_z'] = material('krivka_z', '#6fd08a', 0.5, emise=0.6)
    M['krivka_y'] = material('krivka_y', '#f0d36a', 0.5, emise=0.6)
    M['krivka_m'] = material('krivka_m', '#7fd3ef', 0.5, emise=0.6)
    M['plast'] = material('plast', '#e3e4e2', 0.55)
    M['plast_sedy'] = material('plast_sedy', '#c3c7ca', 0.55)
    M['zidle_zluta'] = material('zidle_zluta', '#eac43f', 0.55)
    M['skrinka'] = material('skrinka', '#f1efea', 0.55)
    M['oranzova'] = material('oranzova', '#e88a4a', 0.55)
    M['vak'] = material('vak', '#3d79c2', 0.45)
    M['hodiny_ram'] = material('hodiny_ram', '#33507e', 0.5)
    M['nerez'] = material('nerez', '#cfd3d6', 0.36, kov=1.0)
    M['nerez_mat'] = material('nerez_mat', '#c2c6c9', 0.5, kov=1.0)
    M['drevo'] = material('drevo', '#d9b47e', 0.6)
    M['dvere'] = material('dvere', '#e6e1d6', 0.6)
    M['madlo'] = material('madlo', '#d8d4cb', 0.5)
    # nádobí a jídlo (stejné barvy jako zadání renderu pro slajdy 5–7)
    M['podnos'] = material('podnos', '#5f7a97', 0.5, lesk=0.4)
    M['porcelan'] = material('porcelan', '#fbfaf6', 0.28, lesk=0.5)
    M['miska'] = material('miska', '#1f2d4f', 0.35, lesk=0.5)
    M['vicko'] = material('vicko', '#eeeeea', 0.45)
    M['papir'] = material('papir', '#ffffff', 0.8)
    M['kod'] = material('kod', '#2a2a2a', 0.8)
    M['specle'] = material('specle', '#efc443', 0.6)
    M['omacka'] = material('omacka', '#e9d29e', 0.45)
    M['maso'] = material('maso', '#b98556', 0.65)
    M['hrasek'] = material('hrasek', '#4f9a3c', 0.5)
    M['mrkev'] = material('mrkev', '#e8742a', 0.55)
    M['fazolky'] = material('fazolky', '#5c9644', 0.55)
    M['polevka'] = material('polevka', '#dcc28f', 0.35)
    M['omacka_hneda'] = material('omacka_hneda', '#7c461f', 0.32, lesk=0.5)
    M['pecene'] = material('pecene', '#76482c', 0.6)
    M['brambory'] = material('brambory', '#eac24e', 0.5)
    M['brambory_kase'] = material('brambory_kase', '#efd88f', 0.6)
    M['petrzel'] = material('petrzel', '#2f7a4c', 0.6)
    M['salat'] = material('salat', '#d9e3c3', 0.5)
    M['kbelik'] = material('kbelik', '#8f969b', 0.55)
    M['displej'] = material('displej', '#1f2b31', 0.3, lesk=0.5)
    M['tlacitko'] = material('tlacitko', '#b9bcbe', 0.5)
    M['sklo_cerne'] = material('sklo_cerne', '#15181b', 0.15, lesk=0.8)
    M['tablet_plocha'] = material('tablet_plocha', '#f4f1ea', 0.4, emise=0.25)
    M['tablet_zelena'] = material('tablet_zelena', '#2f7a4c', 0.4, emise=0.2)
    M['tablet_seda'] = material('tablet_seda', '#d9d3c7', 0.4, emise=0.2)
    M['digestor'] = material('digestor', '#c9cdd0', 0.42, kov=1.0)
    M['teren'] = material_teren('teren', '#e6ebdc', '#ece9e3', 2.1, od=25.0, do=110.0)
    M['fasada'] = material('fasada', '#ffffff', 0.85, lesk=0.25)
    M['stena_bunka'] = material('stena_bunka', '#cfc8bc', 0.9)
    M['sklo_okna'] = material('sklo_okna', '#4f6273', 0.06, lesk=0.8)
    nt, bsdf = _strom(M['sklo_okna'])
    bsdf.inputs['Alpha'].default_value = 0.4
    for atr, hod in (('surface_render_method', 'DITHERED'), ('blend_method', 'HASHED')):
        try:
            setattr(M['sklo_okna'], atr, hod)
        except Exception:
            pass
    M['travnik'] = material('travnik', '#b7d3a6', 0.95)
    M['koruna'] = material('koruna', '#7fae78', 0.85)
    M['kmen'] = material('kmen', '#9a8a78', 0.85)
    M['okna_daleko'] = material('okna_daleko', '#9fb3c6', 0.4)
    M['linka'] = material('linka', '#2f7a4c', 0.6)
    M['led_vyp'] = material('led_vyp', '#3b4a40', 0.5)
    M['led_zap'] = material('led_zap', '#39d26a', 0.4, emise=2.0)
    M['lcd'] = material('lcd', '#a8e6f4', 0.4, emise=1.2)
    M['sterka'] = material('sterka', '#e6e0d4', 0.55)
    M['kos_papir'] = material('kos_papir', '#dfe3e6', 0.6)
    M['hlina'] = material('hlina', '#d8c7b0', 0.85, lesk=0.2)
    M['odev'] = material('odev', '#f3f1ec', 0.85, lesk=0.2)
    M['bota'] = material('bota', '#b9bcbd', 0.7)
    return M


# ---------------------------------------------------------------- geometrie
def novy_objekt(nazev, bm, mat, kol, loc=(0, 0, 0), rot=(0, 0, 0), rodic=None, hladke=False, uhel=35):
    me = bpy.data.meshes.new(nazev)
    bm.to_mesh(me)
    bm.free()
    if hladke:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        if hasattr(me, 'set_sharp_from_angle'):
            me.set_sharp_from_angle(angle=math.radians(uhel))
    ob = bpy.data.objects.new(nazev, me)
    kol.objects.link(ob)
    if mat is not None:
        me.materials.append(mat)
    ob.parent = rodic
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot]
    return ob


def zkosit(ob, sirka, segmenty=3):
    mod = ob.modifiers.new('zkoseni', 'BEVEL')
    mod.width = sirka
    mod.segments = segmenty
    mod.limit_method = 'ANGLE'
    try:
        mod.harden_normals = True
    except Exception:
        pass
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons))
    return ob


def kvadr(nazev, rozmer, loc, mat, kol, rodic=None, rot=(0, 0, 0), zkoseni=0.0, segmenty=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((rozmer[0], rozmer[1], rozmer[2], 1.0)))
    ob = novy_objekt(nazev, bm, mat, kol, loc, rot, rodic)
    if zkoseni > 0:
        zkosit(ob, min(zkoseni, min(rozmer) * 0.49), segmenty)
    return ob


def rotace(nazev, profil, mat, kol, loc=(0, 0, 0), rodic=None, seg=48, tloustka=0.0, rot=(0, 0, 0),
           uzavrit=False, uhel=35):
    """Rotační těleso z profilu [(poloměr, výška), …] (talíř, miska, kbelík, víko)."""
    bm = bmesh.new()
    kruhy = []
    for r, z in profil:
        if r < 1e-6:
            kruhy.append([bm.verts.new((0, 0, z))])
        else:
            kruhy.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z))
                          for i in range(seg)])
    pary = list(zip(kruhy, kruhy[1:]))
    if uzavrit:
        pary.append((kruhy[-1], kruhy[0]))
    for a, b in pary:
        if len(a) == 1 and len(b) == 1:
            continue
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = novy_objekt(nazev, bm, mat, kol, loc, rot, rodic, hladke=True, uhel=uhel)
    if tloustka:
        m = ob.modifiers.new('tloustka', 'SOLIDIFY')
        m.thickness = tloustka
        m.offset = 0.0
    return ob


def valec(nazev, r, h, loc, mat, kol, rodic=None, rot=(0, 0, 0), seg=32, zaobleni=0.0):
    b = min(zaobleni, r * 0.45, h * 0.45)
    if b > 0:
        profil = [(0, 0), (r - b, 0), (r - b * 0.3, b * 0.3), (r, b), (r, h - b), (r - b * 0.3, h - b * 0.3), (r - b, h), (0, h)]
    else:
        profil = [(0, 0), (r, 0), (r, h), (0, h)]
    return rotace(nazev, profil, mat, kol, loc, rodic, seg, rot=rot, uhel=50)


def torus(nazev, R, r, loc, mat, kol, rodic=None, rot=(0, 0, 0), seg=48, seg2=12):
    profil = [(R + r * math.cos(2 * math.pi * k / seg2), r * math.sin(2 * math.pi * k / seg2)) for k in range(seg2)]
    return rotace(nazev, profil, mat, kol, loc, rodic, seg, rot=rot, uzavrit=True, uhel=89)


def trubka(nazev, a, b, r, mat, kol, rodic=None, seg=16):
    """Válec mezi body a a b (v souřadnicích rodiče)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    ob = valec(nazev, r, d.length, (0, 0, 0), mat, kol, rodic, seg=seg)
    ob.location = a
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return ob


def kousky(nazev, polozky, mat, kol, rodic=None, tvar='koule', zkoseni=0.0, deleni=2):
    """Hodně malých kousků v jednom objektu: [(poloha, (rx, ry, rz), rot_z, rot_y), …]."""
    bm = bmesh.new()
    for poz, rozm, rz, ry in polozky:
        Mx = Matrix.Translation(poz) @ Euler((0, ry, rz)).to_matrix().to_4x4() @ Matrix.Diagonal((rozm[0], rozm[1], rozm[2], 1))
        if tvar == 'koule':
            bmesh.ops.create_icosphere(bm, subdivisions=deleni, radius=1.0, matrix=Mx)
        else:
            bmesh.ops.create_cube(bm, size=2.0, matrix=Mx)
    ob = novy_objekt(nazev, bm, mat, kol, rodic=rodic, hladke=(tvar == 'koule'), uhel=80)
    if tvar != 'koule' and zkoseni:
        zkosit(ob, zkoseni, 2)
    return ob


def hromadka(nazev, r, h, mat, kol, loc, rodic=None, sx=1.0, sy=1.0, seed=0, hrb=0.22):
    """Měkká hromádka (špecle, omáčka, kaňka): zploštělá koule s jemným šumem."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=18, radius=1.0)
    off = Vector((seed * 1.7, seed * 3.1, seed * 0.7))
    for v in bm.verts:
        c = v.co.copy()
        k = 1 + hrb * noise.noise(c * 1.6 + off)
        z = c.z if c.z > 0 else c.z * 0.04
        v.co = Vector((c.x * r * sx * k, c.y * r * sy * k, z * h * (0.85 + 0.3 * (k - 1) / max(hrb, 1e-3) * 0.5 + 0.15)))
    return novy_objekt(nazev, bm, mat, kol, loc, (0, 0, 0), rodic, hladke=True, uhel=89)


def vanicka(nazev, rozmer, hloubka, okraj, mat, kol, loc, rodic=None, rot=(0, 0, 0), zkoseni=0.005):
    """Kvádr s prohlubní nahoře (podnos, miska na salát)."""
    sx, sy, sz = rozmer
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0, 0, sz / 2)) @ Matrix.Diagonal((sx, sy, sz, 1)))
    bm.normal_update()
    vrch = [f for f in bm.faces if f.normal.z > 0.9][0]
    bmesh.ops.inset_individual(bm, faces=[vrch], thickness=okraj, depth=0)
    bmesh.ops.translate(bm, vec=(0, 0, -hloubka), verts=list(vrch.verts))
    ob = novy_objekt(nazev, bm, mat, kol, loc, rot, rodic)
    return zkosit(ob, zkoseni, 3)


def skupina(nazev, kol, rodic=None, loc=(0, 0, 0), rotz=0.0):
    ob = bpy.data.objects.new(nazev, None)
    ob.empty_display_size = 0.2
    kol.objects.link(ob)
    ob.parent = rodic
    ob.location = loc
    ob.rotation_euler = (0, 0, math.radians(rotz))
    return ob


def kolekce(nazev, rodic=None):
    k = bpy.data.collections.new(nazev)
    (rodic or bpy.context.scene.collection).children.link(k)
    return k


# ---------------------------------------------------------------- předměty: talíř, miska, jídlo, podnos
def talir(kol, rodic, loc=(0, 0, 0), M=None):
    profil = [(0, 0.002), (0.082, 0.002), (0.092, 0.005), (0.100, 0.014), (0.110, 0.020), (0.124, 0.024), (0.131, 0.026)]
    return rotace('talir', profil, M['porcelan'], kol, loc, rodic, seg=64, tloustka=0.0045, uhel=60)


def miska(kol, rodic, loc, M, plna=0.8, vicko=False):
    g = skupina('miska', kol, rodic, loc)
    profil = [(0, 0.003), (0.044, 0.003), (0.052, 0.008), (0.058, 0.025), (0.061, 0.052), (0.062, 0.056)]
    rotace('miska_nadoba', profil, M['miska'], kol, (0, 0, 0), g, seg=48, tloustka=0.005, uhel=60)
    if plna > 0:
        h = 0.008 + 0.042 * plna
        r = 0.046 + (0.059 - 0.046) * min(1, h / 0.05)
        valec('polevka', r, 0.002, (0, 0, h), M['polevka'], kol, g, seg=40)
    if vicko:
        rotace('miska_vicko', [(0, 0.064), (0.05, 0.063), (0.064, 0.058), (0.066, 0.05)], M['vicko'], kol, (0, 0, 0), g,
               seg=48, tloustka=0.003)
    return g


def pribor(kol, rodic, loc, rotz, M):
    g = skupina('pribor', kol, rodic, loc, rotz)
    # lžíce
    kvadr('lzice_drzadlo', (0.13, 0.011, 0.003), (-0.02, 0.0, 0.0), M['nerez'], kol, g, zkoseni=0.0014, segmenty=2)
    kousky('lzice_hlava', [((0.075, 0.0, 0.002), (0.028, 0.017, 0.004), 0, 0)], M['nerez'], kol, g)
    # vidlička
    kvadr('vidlicka_drzadlo', (0.13, 0.010, 0.003), (-0.02, 0.03, 0.0), M['nerez'], kol, g, zkoseni=0.0014, segmenty=2)
    zuby = [((0.07 + 0.017, 0.03 + dy, 0.0), (0.018, 0.0018, 0.0015), 0, 0) for dy in (-0.0075, -0.0025, 0.0025, 0.0075)]
    zuby.append(((0.068, 0.03, 0.0), (0.012, 0.0095, 0.0016), 0, 0))
    kousky('vidlicka_zuby', zuby, M['nerez'], kol, g, tvar='kostka')
    return g


def listek(kol, rodic, loc, rotz, M):
    """Prázdný lísteček s čárovým kódem, bez čitelných údajů."""
    g = skupina('listek', kol, rodic, loc, rotz)
    kvadr('listek_papir', (0.07, 0.045, 0.0008), (0, 0, 0.0004), M['papir'], kol, g)
    rnd = random.Random(7)
    pruhy, x = [], -0.024
    while x < 0.024:
        w = rnd.choice((0.0008, 0.0008, 0.0014, 0.0022))
        pruhy.append(((x + w / 2, -0.006, 0.0009), (w / 2, 0.009, 0.0001), 0, 0))
        x += w + rnd.choice((0.0008, 0.0012, 0.0018))
    kousky('listek_kod', pruhy, M['kod'], kol, g, tvar='kostka')
    return g


def jidlo(kol, rodic, M, stav='plny', seed=1):
    """Krůtí frikasé se špeclemi na talíři. stav: plny | zbytky (maso zůstalo, špecle snědené)."""
    rnd = random.Random(seed)
    g = skupina('jidlo_' + stav, kol, rodic)
    z0 = 0.0042
    if stav == 'plny':
        # špecle: hromádka + jednotlivé kousky
        sr, sh, sc = 0.062, 0.026, Vector((-0.038, 0.022, z0))
        hromadka('specle_zaklad', sr, sh, M['specle'], kol, sc, g, sx=1.0, sy=0.9, seed=seed, hrb=0.18)
        kus = []
        for _ in range(170):
            a = rnd.uniform(0, 2 * math.pi)
            d = math.sqrt(rnd.random()) * 0.92
            x, y = math.cos(a) * d * sr, math.sin(a) * d * sr * 0.9
            z = sh * math.sqrt(max(0.0, 1 - d * d)) * 0.92
            kus.append((sc + Vector((x, y, z)), (rnd.uniform(0.008, 0.013), 0.0032, 0.0032), rnd.uniform(0, math.pi), rnd.uniform(-0.4, 0.4)))
        kousky('specle', kus, M['specle'], kol, g, deleni=1)
        # frikasé: omáčka, maso, hrášek, mrkev, fazolky
        oc = Vector((0.045, -0.03, z0))
        hromadka('omacka', 0.064, 0.007, M['omacka'], kol, oc, g, sx=1.0, sy=0.85, seed=seed + 3, hrb=0.25)
        pocty = dict(maso=13, hrasek=16, mrkev=12, fazolky=6)
    else:
        oc = Vector((0.05, -0.035, z0))
        hromadka('omacka', 0.045, 0.0035, M['omacka'], kol, oc, g, sx=1.1, sy=0.75, seed=seed + 3, hrb=0.35)
        # šmouhy omáčky po talíři
        for i, (x, y, r, sx, sy) in enumerate([(-0.02, 0.03, 0.028, 1.6, 0.45), (0.0, -0.06, 0.02, 1.4, 0.5), (-0.055, -0.02, 0.016, 1.2, 0.6)]):
            hromadka('smouha_%d' % i, r, 0.0016, M['omacka'], kol, Vector((x, y, z0)), g, sx=sx, sy=sy, seed=seed + 10 + i, hrb=0.4)
        # pár špeclí a drobky
        kus = []
        for _ in range(16):
            a = rnd.uniform(0, 2 * math.pi)
            d = rnd.uniform(0.02, 0.085)
            kus.append((Vector((math.cos(a) * d - 0.01, math.sin(a) * d + 0.01, z0 + 0.003)), (rnd.uniform(0.006, 0.011), 0.003, 0.003),
                        rnd.uniform(0, math.pi), 0))
        kousky('specle_zbytky', kus, M['specle'], kol, g, deleni=1)
        pocty = dict(maso=11, hrasek=5, mrkev=4, fazolky=2)
    def rozhoz(n, r):
        out = []
        for _ in range(n):
            a = rnd.uniform(0, 2 * math.pi)
            d = math.sqrt(rnd.random()) * r
            out.append(oc + Vector((math.cos(a) * d, math.sin(a) * d * 0.8, 0.0)))
        return out
    ma = [(p + Vector((0, 0, 0.007)), (rnd.uniform(0.010, 0.015), rnd.uniform(0.007, 0.010), 0.0065), rnd.uniform(0, 3.14), rnd.uniform(-0.2, 0.2))
          for p in rozhoz(pocty['maso'], 0.045)]
    kousky('maso', ma, M['maso'], kol, g)
    kousky('hrasek', [(p + Vector((0, 0, 0.008)), (0.0045, 0.0045, 0.0045), 0, 0) for p in rozhoz(pocty['hrasek'], 0.05)],
           M['hrasek'], kol, g, deleni=1)
    kousky('mrkev', [(p + Vector((0, 0, 0.008)), (0.0042, 0.0042, 0.0042), rnd.uniform(0, 3), rnd.uniform(0, 1))
                     for p in rozhoz(pocty['mrkev'], 0.05)], M['mrkev'], kol, g, tvar='kostka', zkoseni=0.0012)
    kousky('fazolky', [(p + Vector((0, 0, 0.008)), (0.013, 0.0032, 0.0032), rnd.uniform(0, 3), 0)
                       for p in rozhoz(pocty['fazolky'], 0.045)], M['fazolky'], kol, g)
    return g


def jidlo_obed(kol, rodic, M, stav='pulka', seed=1):
    """Oběd ze slajdu 1: dva plátky pečeného masa ve šťávě a vařené brambory s petrželkou.
    stav: plny | pulka (maso zůstalo celé, brambory napůl snědené) | cisty (snědeno do čista)."""
    rnd = random.Random(seed)
    g = skupina('obed_' + stav, kol, rodic)
    z0 = 0.0042
    mc = Vector((0.038, -0.022, z0))
    if stav == 'hero':
        hromadka('stava', 0.05, 0.005, M['omacka_hneda'], kol, mc + Vector((0.006, -0.004, 0)), g, sx=1.1, sy=0.85, seed=seed, hrb=0.3)
        for i, (dx, dy, rz) in enumerate(((-0.008, 0.008, 0.4), (0.012, -0.008, 0.1))):
            ob = hromadka('maso', 0.038, 0.012, M['pecene'], kol, mc + Vector((dx, dy, 0.003 + 0.007 * i)), g,
                          sx=1.3, sy=0.75, seed=seed + 3 * i, hrb=0.15)
            ob.rotation_euler = (math.radians(-6), 0, rz)
        for i, (x, y, r, sx_, sy_) in enumerate(((-0.03, 0.04, 0.022, 1.5, 0.45), (-0.06, -0.01, 0.018, 1.3, 0.5))):
            hromadka('smouha_%d' % i, r, 0.0016, M['omacka_hneda'], kol, Vector((x, y, z0)), g, sx=sx_, sy=sy_, seed=seed + 20 + i, hrb=0.45)
    elif stav in ('plny', 'pulka'):
        hromadka('stava', 0.062, 0.006, M['omacka_hneda'], kol, mc + Vector((0.004, -0.004, 0)), g, sx=1.12, sy=0.88, seed=seed, hrb=0.22)
        # tři plátky pečeně položené na sebe jako šupiny
        for i, (dx, dy, rz) in enumerate(((-0.022, 0.016, 0.5), (0.0, 0.0, 0.25), (0.022, -0.016, 0.0))):
            ob = hromadka('maso_platek_%d' % i, 0.04, 0.009, M['pecene'], kol, mc + Vector((dx, dy, 0.003 + 0.006 * i)), g,
                          sx=1.3, sy=0.72, seed=seed + 3 * i, hrb=0.14)
            ob.rotation_euler = (math.radians(-9), 0, rz)
    else:
        for i, (x, y, r, sx, sy) in enumerate(((0.035, -0.02, 0.03, 1.5, 0.5), (0.05, 0.01, 0.016, 1.3, 0.45), (-0.04, 0.03, 0.02, 1.4, 0.4))):
            hromadka('stava_smouha_%d' % i, r, 0.0014, M['omacka_hneda'], kol, Vector((x, y, z0)), g, sx=sx, sy=sy, seed=seed + 20 + i, hrb=0.45)
    pozice = [(-0.062, 0.028), (-0.036, 0.056), (-0.03, 0.012), (-0.07, -0.006), (-0.058, 0.062)]
    if stav == 'plny':
        cele, pul = pozice, []
    elif stav == 'pulka':
        cele, pul = pozice[:2], pozice[2:3]
    elif stav == 'hero':
        cele, pul = [], [(-0.05, 0.03)]
    else:
        cele, pul = [], []
    for i, (x, y) in enumerate(cele):
        ob = hromadka('brambor_%d' % i, 0.024, 0.023, M['brambory'], kol, Vector((x, y, z0)), g, sx=1.3, sy=0.92, seed=seed + 40 + i, hrb=0.14)
        ob.rotation_euler.z = rnd.uniform(0, 3.1)
    for i, (x, y) in enumerate(pul):
        ob = hromadka('brambor_pul_%d' % i, 0.023, 0.013, M['brambory'], kol, Vector((x, y, z0)), g, sx=1.25, sy=0.95, seed=seed + 50 + i, hrb=0.2)
    if stav in ('pulka', 'hero'):
        # rozmačkané zbytky brambor a drobky tam, kde už se jedlo
        for i, (x, y, r) in enumerate(((-0.05, -0.03, 0.022), (-0.015, 0.045, 0.016))):
            hromadka('brambory_smouha_%d' % i, r, 0.003, M['brambory_kase'], kol, Vector((x, y, z0)), g, sx=1.4, sy=0.7, seed=seed + 60 + i, hrb=0.4)
    if stav != 'plny':
        dr = [(Vector((rnd.uniform(-0.08, 0.06), rnd.uniform(-0.07, 0.07), z0 + 0.002)), (0.003, 0.0025, 0.002), rnd.uniform(0, 3), 0)
              for _ in range(14 if stav in ('pulka', 'hero') else 8)]
        kousky('drobky', dr, M['brambory'], kol, g, deleni=1)
    if cele or pul:
        pz = []
        for (x, y) in cele + pul:
            for _ in range(5):
                pz.append((Vector((x + rnd.uniform(-0.014, 0.014), y + rnd.uniform(-0.01, 0.01), z0 + rnd.uniform(0.012, 0.018))),
                           (0.0025, 0.0018, 0.0008), rnd.uniform(0, 3), rnd.uniform(-0.4, 0.4)))
        kousky('petrzel', pz, M['petrzel'], kol, g, deleni=1)
    return g


def podnos(nazev, kol, rodic, loc, rotz, M, stav='plny', detail=True, seed=1, bez_talire=False):
    """Modrošedý podnos FNUSA s přihrádkami. stav: plny | zbytky | prikryty."""
    g = skupina(nazev, kol, rodic, loc, rotz)
    vanicka('podnos_telo', (0.47, 0.35, 0.022), 0.015, 0.013, M['podnos'], kol, (0, 0, 0), g, zkoseni=0.005)
    # přepážky přihrádek a lem pod talířem
    kvadr('podnos_prepazka_1', (0.008, 0.32, 0.011), (-0.093, 0.0, 0.0125), M['podnos'], kol, g, zkoseni=0.003)
    kvadr('podnos_prepazka_2', (0.135, 0.008, 0.011), (-0.165, -0.025, 0.0125), M['podnos'], kol, g, zkoseni=0.003)
    torus('podnos_lem', 0.137, 0.0035, (0.065, -0.004, 0.008), M['podnos'], kol, g, seg=64, seg2=8)
    zt = 0.0075  # dno prohlubně
    tg = skupina('talir_s_jidlem', kol, g, (0.065, -0.004, zt))
    if not bez_talire:
        talir(kol, tg, (0, 0, 0), M)
    if detail and stav in ('plny', 'zbytky', 'prikryty'):
        jidlo(kol, tg, M, 'plny' if stav == 'plny' else 'zbytky', seed)
    if detail and stav.startswith('obed_'):
        jidlo_obed(kol, tg, M, stav[5:], seed)
    plna = {'plny': 0.8, 'zbytky': 0.25, 'prikryty': 0.25, 'obed_plny': 0.8, 'obed_pulka': 0.4, 'obed_cisty': 0.0, 'obed_hero': 0.0}[stav]
    miska(kol, g, (-0.165, 0.088, zt), M, plna=plna if detail else 0.0, vicko=(stav == 'prikryty'))
    # miska na salát
    vanicka('salat_miska', (0.095, 0.075, 0.03), 0.022, 0.006, M['porcelan'], kol, (-0.165, -0.098, zt), g, zkoseni=0.004)
    if detail and stav in ('plny', 'obed_plny', 'obed_pulka'):
        hromadka('salat', 0.034 if stav != 'obed_pulka' else 0.022, 0.012, M['salat'], kol, Vector((-0.165, -0.098, zt + 0.009)), g,
                 sx=1.2, sy=0.9, seed=seed + 5)
    if stav != 'prikryty' and detail:
        pribor(kol, g, (0.02, 0.146, 0.022), 0, M)
    if stav == 'prikryty':
        # kryt talíře (víko) jako ve vozíku na fotce vozik-s-podnosy
        rotace('kryt_talire', [(0, 0.07), (0.045, 0.068), (0.095, 0.055), (0.125, 0.032), (0.136, 0.01), (0.139, 0.0)],
               M['vicko'], kol, (0.065, -0.004, zt + 0.02), g, seg=64, tloustka=0.003, uhel=60)
        torus('kryt_zebro', 0.112, 0.003, (0.065, -0.004, zt + 0.06), M['vicko'], kol, g, seg=48, seg2=6)
    if not bez_talire:
        listek(kol, g, (0.185, -0.15, 0.023) if stav != 'prikryty' else (0.06, 0.0, zt + 0.092), -6 if stav != 'prikryty' else 4, M)
    return g


# ---------------------------------------------------------------- vybavení
def vaha_s_kbelikem(kol, rodic, loc, rotz, M, kbelik=True):
    """Nerezová kuchyňská váha jako ESW na fotkách vazeni-kuchyne-*, na ní šedý kbelík na zbytky."""
    g = skupina('vaha_s_kbelikem', kol, rodic, loc, rotz)
    kvadr('vaha_telo', (0.33, 0.30, 0.07), (0, 0.0, 0.035), M['nerez_mat'], kol, g, zkoseni=0.012)
    # černý čelní panel s displejem (zkosený)
    kvadr('vaha_panel', (0.33, 0.012, 0.075), (0, -0.155, 0.04), M['cerna'], kol, g, rot=(-14, 0, 0), zkoseni=0.006)
    kvadr('vaha_displej', (0.125, 0.004, 0.034), (-0.035, -0.163, 0.043), M['displej'], kol, g, rot=(-14, 0, 0), zkoseni=0.003)
    for i, x in enumerate((0.055, 0.078, 0.101, 0.124)):
        for j, z in enumerate((0.052, 0.034)):
            if i < 3 or j == 0:
                kvadr('vaha_tlacitko_%d%d' % (i, j), (0.016, 0.004, 0.011), (x, -0.163, z), M['tlacitko'], kol, g, rot=(-14, 0, 0), zkoseni=0.002)
    for x in (-0.14, 0.14):
        for y in (-0.12, 0.12):
            valec('vaha_noha', 0.012, 0.01, (x, y, -0.01), M['guma'], kol, g, seg=16)
    kvadr('vaha_plosina', (0.315, 0.255, 0.012), (0, 0.02, 0.083), M['nerez'], kol, g, zkoseni=0.004)
    kvadr('vaha_drzak', (0.06, 0.06, 0.008), (0, 0.02, 0.073), M['nerez_mat'], kol, g)
    if kbelik:
        kg = skupina('kbelik', kol, g, (0, 0.02, 0.089))
        rotace('kbelik_nadoba', [(0, 0.0), (0.098, 0.0), (0.104, 0.006), (0.123, 0.2), (0.128, 0.205)], M['kbelik'], kol,
               (0, 0, 0), kg, seg=56, tloustka=0.004)
        torus('kbelik_lem', 0.127, 0.0055, (0, 0, 0.202), M['kbelik'], kol, kg, seg=56, seg2=8)
        # ucho kbelíku
        bm = bmesh.new()
        body = [Vector((0.127 * math.cos(t), 0, 0.17 + 0.09 * math.sin(t))) for t in [math.pi * k / 16 for k in range(17)]]
        for a, b in zip(body, body[1:]):
            d = b - a
            Mx = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((0.003, 0.003, d.length / 2 + 0.001, 1))
            bmesh.ops.create_cube(bm, size=2.0, matrix=Mx)
        ob = novy_objekt('kbelik_ucho', bm, M['plast_sedy'], kol, (0, 0, 0), (0, 0, 0), kg)
        ob.rotation_euler = (math.radians(-60), 0, 0)
        ob.location = (0, 0.0, 0.0)
        # trocha zbytků na dně
        hromadka('kbelik_obsah', 0.07, 0.025, M['omacka'], kol, Vector((0, 0, 0.004)), kg, seed=21, hrb=0.4)
        kousky('kbelik_maso', [(Vector((0.02 * math.cos(a), 0.02 * math.sin(a), 0.022)), (0.012, 0.008, 0.006), a, 0)
                               for a in (0.3, 2.1, 4.0)], M['maso'], kol, kg)
    return g


def kamera_3d(kol, rodic, loc, M, delka_ramene=0.42, vyska=0.72):
    """Malá 3D kamera (LiDAR) na rameni nad pultem, míří dolů na podnos."""
    g = skupina('kamera_3d_rameno', kol, rodic, loc)
    kvadr('rameno_patka', (0.1, 0.08, 0.012), (0, 0, 0.006), M['nerez_mat'], kol, g, zkoseni=0.004)
    trubka('rameno_sloupek', (0, 0, 0), (0, 0, vyska), 0.013, M['nerez'], kol, g)
    trubka('rameno_vodorovne', (0, 0.0, vyska), (0, -delka_ramene, vyska), 0.011, M['nerez'], kol, g)
    kousky('rameno_kloub', [((0, 0, vyska), (0.018, 0.018, 0.018), 0, 0)], M['nerez_mat'], kol, g)
    h = skupina('kamera_hlava', kol, g, (0, -delka_ramene, vyska - 0.03))
    kvadr('kamera_telo', (0.13, 0.035, 0.032), (0, 0, 0), M['cerna'], kol, h, zkoseni=0.008)
    for i, x in enumerate((-0.045, -0.015, 0.035)):
        valec('kamera_cocka_%d' % i, 0.007 if i != 1 else 0.009, 0.003, (x, 0, -0.019), M['sklo_cerne'], kol, h, seg=20)
    return g


def ctecka(kol, rodic, loc, rotz, M):
    """Čtečka kódu z lístečku: malá ruční čtečka v kolébce."""
    g = skupina('ctecka', kol, rodic, loc, rotz)
    kvadr('ctecka_kolebka', (0.08, 0.1, 0.03), (0, 0, 0.015), M['cerna'], kol, g, zkoseni=0.01)
    hl = skupina('ctecka_hlava', kol, g, (0, 0.0, 0.05))
    hl.rotation_euler = (math.radians(-35), 0, 0)
    kvadr('ctecka_rukojet', (0.04, 0.035, 0.11), (0, 0.02, 0.0), M['plast_sedy'], kol, hl, zkoseni=0.012)
    kvadr('ctecka_celo', (0.07, 0.05, 0.04), (0, -0.01, 0.065), M['plast_sedy'], kol, hl, zkoseni=0.012)
    kvadr('ctecka_okenko', (0.05, 0.004, 0.022), (0, -0.036, 0.068), M['sklo_cerne'], kol, hl)
    return g


def tablet_na_stojanu(kol, rodic, loc, rotz, M):
    """Tablet stanice: světlá obrazovka bez textu, jen zelené kolečko (hotovo) a šedé pruhy."""
    g = skupina('tablet', kol, rodic, loc, rotz)
    valec('tablet_patka', 0.07, 0.012, (0, 0, 0), M['cerna'], kol, g, seg=32, zaobleni=0.004)
    trubka('tablet_krk', (0, 0, 0.01), (0, 0.02, 0.15), 0.01, M['cerna'], kol, g)
    t = skupina('tablet_deska', kol, g, (0, 0.02, 0.21))
    t.rotation_euler = (math.radians(72), 0, 0)
    kvadr('tablet_ram', (0.27, 0.19, 0.012), (0, 0, 0), M['cerna'], kol, t, zkoseni=0.008)
    kvadr('tablet_plocha', (0.25, 0.17, 0.002), (0, 0, -0.0062), M['tablet_plocha'], kol, t)
    valec('tablet_kolecko', 0.034, 0.001, (-0.06, 0.0, -0.0075), M['tablet_zelena'], kol, t, rot=(180, 0, 0), seg=40)
    for i, (y, w) in enumerate(((0.045, 0.09), (0.015, 0.07), (-0.015, 0.08), (-0.045, 0.05))):
        kvadr('tablet_pruh_%d' % i, (w, 0.012, 0.001), (0.035 + w / 2 - 0.04, y, -0.0075), M['tablet_seda'], kol, t)
    return g


def vozik(kol, rodic, loc, rotz, M, otevreny=True, pater=4, seed=3, dvere=True, stav_podnosu='prikryty'):
    """Nerezový uzavřený vozík na podnosy jako na fotce vozik-s-podnosy (dvě řady, kolejnice, podnosy s víky)."""
    g = skupina('vozik', kol, rodic, loc, rotz)
    W, D, H, z0 = 0.84, 0.62, 1.52, 0.17
    t = 0.012
    kvadr('vozik_zada', (W, t, H), (0, D / 2 - t / 2, z0 + H / 2), M['nerez'], kol, g)
    kvadr('vozik_bok_l', (t, D, H), (-W / 2 + t / 2, 0, z0 + H / 2), M['nerez'], kol, g, zkoseni=0.004)
    kvadr('vozik_bok_p', (t, D, H), (W / 2 - t / 2, 0, z0 + H / 2), M['nerez'], kol, g, zkoseni=0.004)
    kvadr('vozik_stred', (0.02, D, H), (0, 0, z0 + H / 2), M['nerez'], kol, g)
    kvadr('vozik_strecha', (W + 0.02, D + 0.02, 0.03), (0, 0, z0 + H), M['nerez'], kol, g, zkoseni=0.01)
    kvadr('vozik_dno', (W + 0.02, D + 0.02, 0.05), (0, 0, z0 + 0.02), M['nerez'], kol, g, zkoseni=0.01)
    kvadr('vozik_narazniky', (W + 0.06, D + 0.06, 0.035), (0, 0, z0 - 0.005), M['guma'], kol, g, zkoseni=0.015)
    # kolejnice na podnosy
    kol_list = []
    for x in (-W / 2 + t, -0.01, 0.01, W / 2 - t):
        s = 1 if x < 0 and x < -0.1 or (0 < x < 0.1) else -1
        for i in range(12):
            z = z0 + 0.12 + i * 0.112
            kol_list.append((Vector((x + s * 0.008, 0.0, z)), (0.008, D / 2 - 0.04, 0.004), 0, 0))
    kousky('vozik_kolejnice', kol_list, M['nerez_mat'], kol, g, tvar='kostka')
    # madla na bocích (černá)
    for x in (-W / 2 - 0.03, W / 2 + 0.03):
        trubka('vozik_madlo', (x, -0.05, z0 + 0.55), (x, -0.05, z0 + 1.25), 0.016, M['cerna'], kol, g)
        for z in (0.55, 1.25):
            trubka('vozik_madlo_drzak', (x - math.copysign(0.03, x), -0.05, z0 + z), (x, -0.05, z0 + z), 0.008, M['nerez'], kol, g)
    # kolečka
    for x in (-W / 2 + 0.09, W / 2 - 0.09):
        for y in (-D / 2 + 0.09, D / 2 - 0.09):
            kvadr('vozik_vidlice', (0.05, 0.03, 0.08), (x, y, 0.12), M['nerez_mat'], kol, g)
            valec('vozik_kolo', 0.055, 0.035, (x - 0.0175, y, 0.055), M['guma'], kol, g, rot=(0, 90, 0), seg=24, zaobleni=0.01)
    # dveře: otevřené a přiklopené k bokům
    if otevreny and dvere:
        for s in (-1, 1):
            d = kvadr('vozik_dvere', (0.02, W / 2 - 0.01, H - 0.04), (s * (W / 2 + 0.03), -D / 2 + 0.05 - (W / 4), z0 + H / 2),
                      M['nerez'], kol, g, rot=(0, 0, s * 12), zkoseni=0.006)
    elif not otevreny:
        for s in (-1, 1):
            kvadr('vozik_dvere', (W / 2 - 0.005, 0.02, H - 0.04), (s * W / 4, -D / 2 - 0.012, z0 + H / 2), M['nerez'], kol, g, zkoseni=0.006)
            trubka('vozik_klika', (s * 0.03, -D / 2 - 0.04, z0 + 0.6), (s * 0.03, -D / 2 - 0.04, z0 + 1.0), 0.01, M['nerez_mat'], kol, g)
    # podnosy uvnitř (spodní patra jako na fotce)
    if otevreny:
        pv = skupina('podnosy_vozik', kol, g)
        for s in (-1, 1):
            for i in range(pater):
                z = z0 + 0.12 + i * 0.112 + 0.008
                podnos('vozik_podnos', kol, pv, (s * W / 4, 0.0, z), 90, M, stav=stav_podnosu, detail=False, seed=seed + i)
    return g


def luzko(kol, rodic, loc, rotz, M, sklopena=()):
    """Polohovací lůžko JIP: krémový rám, modrý potah matrace, postranice s modrými panely."""
    g = skupina('luzko', kol, rodic, loc, rotz)
    L, S = 2.12, 1.0  # délka (osa y, hlava v -y), šířka
    kvadr('luzko_podvozek', (0.8, 1.6, 0.1), (0, 0, 0.2), M['luzko_seda'], kol, g, zkoseni=0.03)
    kvadr('luzko_podvozek_kryt', (0.86, 1.9, 0.07), (0, 0, 0.29), M['luzko'], kol, g, zkoseni=0.03)
    for x in (-0.36, 0.36):
        for y in (-0.82, 0.82):
            valec('luzko_kolo', 0.07, 0.05, (x - 0.025, y, 0.07), M['guma'], kol, g, rot=(0, 90, 0), seg=24, zaobleni=0.012)
            kvadr('luzko_vidlice', (0.06, 0.06, 0.12), (x, y, 0.14), M['luzko_seda'], kol, g, zkoseni=0.01)
    for y in (-0.5, 0.5):
        kvadr('luzko_sloup', (0.22, 0.18, 0.3), (0, y, 0.44), M['luzko_seda'], kol, g, zkoseni=0.03)
    kvadr('luzko_ram', (S - 0.06, L - 0.1, 0.07), (0, 0, 0.6), M['luzko'], kol, g, zkoseni=0.025)
    kvadr('luzko_matrace', (S - 0.12, L - 0.2, 0.16), (0, 0.0, 0.71), M['potah'], kol, g, zkoseni=0.06, segmenty=5)
    # čela
    kvadr('luzko_celo_nohy', (S, 0.06, 0.38), (0, L / 2, 0.78), M['luzko'], kol, g, zkoseni=0.025)
    kvadr('luzko_celo_hlava', (S, 0.06, 0.42), (0, -L / 2, 0.8), M['luzko'], kol, g, zkoseni=0.025)
    kvadr('luzko_celo_panel', (0.28, 0.01, 0.14), (0, L / 2 + 0.032, 0.84), M['panel_modry'], kol, g, zkoseni=0.01)
    # postranice: rám + světle modrý panel
    for s in (-1, 1):
        x = s * (S / 2 + 0.01)
        dz = -0.36 if s in sklopena else 0.0
        for (yc, dl) in ((-0.55, 0.75), (0.35, 0.8)):
            kvadr('postranice_horni', (0.035, dl, 0.04), (x, yc, 1.0 + dz), M['luzko'], kol, g, zkoseni=0.016)
            kvadr('postranice_dolni', (0.03, dl, 0.035), (x, yc, 0.74 + dz), M['luzko'], kol, g, zkoseni=0.014)
            for k in (-1, 1):
                kvadr('postranice_sloupek', (0.035, 0.045, 0.28), (x, yc + k * (dl / 2 - 0.03), 0.87 + dz), M['luzko'], kol, g, zkoseni=0.016)
            kvadr('postranice_panel', (0.012, 0.14, 0.12), (x, yc + 0.15, 0.87 + dz), M['panel_modry'], kol, g, zkoseni=0.01)
    return g


def stolek_k_luzku(kol, rodic, loc, rotz, M):
    """Pojízdný stolek přes lůžko (deska nad matrací, sloup a podnož na kolečkách vlevo od lůžka)."""
    g = skupina('stolek', kol, rodic, loc, rotz)
    kvadr('stolek_podnoz', (0.08, 0.6, 0.05), (0, 0, 0.07), M['luzko_seda'], kol, g, zkoseni=0.02)
    kvadr('stolek_podnoz_rameno', (0.5, 0.07, 0.05), (0.21, 0.0, 0.07), M['luzko_seda'], kol, g, zkoseni=0.02)
    for (x, y) in ((0, -0.27), (0, 0.27), (0.42, 0.0)):
        valec('stolek_kolo', 0.035, 0.03, (x - 0.015, y, 0.035), M['guma'], kol, g, rot=(0, 90, 0), seg=20)
    kvadr('stolek_sloup', (0.07, 0.07, 0.86), (0, 0, 0.52), M['plast'], kol, g, zkoseni=0.015)
    kvadr('stolek_deska', (0.8, 0.52, 0.03), (0.33, 0.0, 0.965), M['plast'], kol, g, zkoseni=0.012)
    kvadr('stolek_hrana', (0.82, 0.54, 0.012), (0.33, 0.0, 0.95), M['luzko_seda'], kol, g, zkoseni=0.005)
    return g


def infuzni_stojan(kol, rodic, loc, M):
    g = skupina('infuzni_stojan', kol, rodic, loc)
    for k in range(5):
        a = 2 * math.pi * k / 5
        trubka('stojan_noha', (0, 0, 0.07), (0.28 * math.cos(a), 0.28 * math.sin(a), 0.07), 0.016, M['plast'], kol, g)
        valec('stojan_kolo', 0.03, 0.025, (0.28 * math.cos(a), 0.28 * math.sin(a), 0.02), M['guma'], kol, g, seg=16)
    trubka('stojan_tyc', (0, 0, 0.05), (0, 0, 1.9), 0.016, M['plast'], kol, g)
    for i in range(6):
        kvadr('pumpa', (0.2, 0.16, 0.06), (0.0, -0.11, 1.0 + i * 0.075), M['plast'], kol, g, zkoseni=0.012)
        kvadr('pumpa_celo', (0.14, 0.004, 0.035), (0.0, -0.19, 1.0 + i * 0.075), M['cerna'], kol, g, zkoseni=0.003)
    trubka('stojan_hacky', (-0.15, 0, 1.88), (0.15, 0, 1.88), 0.008, M['plast'], kol, g)
    kousky('vak', [((0.12, 0.0, 1.72), (0.05, 0.02, 0.1), 0, 0)], M['vak'], kol, g)
    return g


def stropni_rameno(kol, rodic, loc, M, delka=1.5):
    """Stropní lišta s monitorem jako na fotkách jip-pokoj-03/04 (bez nápisů, jen křivky)."""
    g = skupina('stropni_rameno', kol, rodic, loc)
    for x in (-delka / 2 + 0.2, delka / 2 - 0.2):
        valec('rameno_sloup', 0.07, 1.3, (x, 0, 1.7), M['plast'], kol, g, seg=32)
        valec('rameno_hlavice', 0.12, 0.08, (x, 0, 2.92), M['plast'], kol, g, seg=32, zaobleni=0.02)
    kvadr('rameno_lista', (delka, 0.14, 0.16), (0, 0, 1.72), M['plast'], kol, g, zkoseni=0.03)
    kvadr('rameno_lista_pas', (delka - 0.1, 0.01, 0.05), (0, -0.072, 1.72), M['luzko_seda'], kol, g, zkoseni=0.004)
    # monitor na výložníku
    m = skupina('monitor', kol, g, (0.15, -0.38, 1.52), 18)
    trubka('monitor_vyloznik', (0, 0.36, 0.2), (0, 0.05, 0.0), 0.02, M['luzko_seda'], kol, m)
    kvadr('monitor_ram', (0.42, 0.06, 0.32), (0, 0, 0), M['cerna'], kol, m, zkoseni=0.02)
    kvadr('monitor_obrazovka', (0.37, 0.005, 0.26), (0, -0.031, 0.0), M['obrazovka'], kol, m)
    for i, (mat, z) in enumerate(((M['krivka_z'], 0.07), (M['krivka_y'], 0.0), (M['krivka_m'], -0.07))):
        body = []
        for k in range(40):
            x = -0.16 + k * 0.0075
            yv = 0.012 * math.sin(k * 0.9 + i) + (0.03 if (k % 13 == 5 and i == 0) else 0)
            body.append(((x, -0.035, z + yv), (0.004, 0.001, 0.0016), 0, 0))
        kousky('monitor_krivka_%d' % i, body, mat, kol, m, tvar='kostka')
    return g


def okno(kol, rodic, xc, y, sirka, parapet, horni, M, hloubka=0.3, zaluzie_od=None, sklo=False):
    """Okno s bílým rámem, příčkou a žaluziemi v horní části (jako na fotkách JIP)."""
    g = skupina('okno', kol, rodic, (xc, y, 0))
    v = horni - parapet
    r = 0.06
    yf = hloubka * 0.55
    kvadr('okno_ram_l', (r, 0.07, v), (-sirka / 2 + r / 2, yf, parapet + v / 2), M['ram_okna'], kol, g, zkoseni=0.008)
    kvadr('okno_ram_p', (r, 0.07, v), (sirka / 2 - r / 2, yf, parapet + v / 2), M['ram_okna'], kol, g, zkoseni=0.008)
    kvadr('okno_ram_h', (sirka, 0.07, r), (0, yf, horni - r / 2), M['ram_okna'], kol, g, zkoseni=0.008)
    kvadr('okno_ram_d', (sirka, 0.07, r), (0, yf, parapet + r / 2), M['ram_okna'], kol, g, zkoseni=0.008)
    kvadr('okno_svisla', (0.07, 0.07, v), (0, yf, parapet + v / 2), M['ram_okna'], kol, g, zkoseni=0.008)
    zp = parapet + v * 0.32
    kvadr('okno_vodorovna', (sirka, 0.07, 0.06), (0, yf, zp), M['ram_okna'], kol, g, zkoseni=0.008)
    kvadr('okno_parapet', (sirka + 0.1, hloubka * 0.6, 0.03), (0, hloubka * 0.2, parapet - 0.015), M['bila'], kol, g, zkoseni=0.008)
    # žaluzie: lamely mezi zp a horní hranou
    z_od = zp + 0.05 if zaluzie_od is None else zaluzie_od
    lam = []
    z = horni - r - 0.05
    while z > z_od:
        for s in (-1, 1):
            lam.append((Vector((s * sirka / 4, yf - 0.06, z)), (sirka / 4 - 0.04, 0.025, 0.0013), 0, 0))
        z -= 0.034
    bm = bmesh.new()
    for poz, rozm, _, _ in lam:
        Mx = Matrix.Translation(poz) @ Euler((math.radians(-35), 0, 0)).to_matrix().to_4x4() @ Matrix.Diagonal((rozm[0], rozm[1], rozm[2], 1))
        bmesh.ops.create_cube(bm, size=2.0, matrix=Mx)
    novy_objekt('okno_zaluzie', bm, M['zaluzie'], kol, (0, 0, 0), (0, 0, 0), g)
    kvadr('okno_zaluzie_lista', (sirka - 0.1, 0.05, 0.05), (0, yf - 0.06, horni - r - 0.02), M['zaluzie'], kol, g, zkoseni=0.01)
    if sklo:
        kvadr('okno_sklo', (sirka - 0.08, 0.006, v - 0.08), (0, yf + 0.04, parapet + v / 2), M['sklo_okna'], kol, g)
    return g


def zadni_stena_s_okny(kol, rodic, x0, x1, y1, vyska, okna, mat, tl=0.3):
    """Stěna v rovině y = y1 s otvory pro okna [(xc, šířka, parapet, horní)]."""
    okna = sorted(okna)
    x = x0 - 0.2
    for i, (xc, s, p, h) in enumerate(okna):
        if xc - s / 2 > x:
            kvadr('stena_zadni_pilir', (xc - s / 2 - x, tl, vyska), ((x + xc - s / 2) / 2, y1 + tl / 2, vyska / 2), mat, kol, rodic)
        kvadr('stena_zadni_pod_oknem', (s, tl, p), (xc, y1 + tl / 2, p / 2), mat, kol, rodic)
        kvadr('stena_zadni_nad_oknem', (s, tl, vyska - h), (xc, y1 + tl / 2, (vyska + h) / 2), mat, kol, rodic)
        x = xc + s / 2
    kvadr('stena_zadni_pilir', (x1 + 0.2 - x, tl, vyska), ((x + x1 + 0.2) / 2, y1 + tl / 2, vyska / 2), mat, kol, rodic)


def mistnost(kol, rodic, x0, x1, y0, y1, vyska, M, podlaha, okna=(), steny=('L', 'P', 'Z'), stena_mat=None):
    sm = stena_mat or M['stena']
    kvadr('podlaha', (x1 - x0 + 0.6, y1 - y0 + 0.6, 0.1), ((x0 + x1) / 2, (y0 + y1) / 2, -0.05), podlaha, kol, rodic)
    kvadr('strop', (x1 - x0 + 0.6, y1 - y0 + 0.6, 0.1), ((x0 + x1) / 2, (y0 + y1) / 2, vyska + 0.05), M['strop'], kol, rodic)
    if 'L' in steny:
        kvadr('stena_leva', (0.2, y1 - y0 + 0.6, vyska), (x0 - 0.1, (y0 + y1) / 2, vyska / 2), sm, kol, rodic)
    if 'P' in steny:
        kvadr('stena_prava', (0.2, y1 - y0 + 0.6, vyska), (x1 + 0.1, (y0 + y1) / 2, vyska / 2), sm, kol, rodic)
    if 'V' in steny:
        kvadr('stena_vstup', (x1 - x0 + 0.6, 0.2, vyska), ((x0 + x1) / 2, y0 - 0.1, vyska / 2), sm, kol, rodic)
    zadni_stena_s_okny(kol, rodic, x0, x1, y1, vyska, list(okna), sm)
    for (xc, s, p, h) in okna:
        okno(kol, rodic, xc, y1, s, p, h, M)
    # soklík u podlahy
    kvadr('soklik_l', (0.012, y1 - y0, 0.08), (x0 + 0.006, (y0 + y1) / 2, 0.04), M['luzko_seda'], kol, rodic)
    kvadr('soklik_p', (0.012, y1 - y0, 0.08), (x1 - 0.006, (y0 + y1) / 2, 0.04), M['luzko_seda'], kol, rodic)


def svetlo(nazev, kol, rodic, typ, loc, cil, energie, velikost=(1, 1), barva=(1, 1, 1), stin=True, uhel=0.0):
    ld = bpy.data.lights.new(nazev, typ)
    ld.energy = energie
    ld.color = barva
    try:
        ld.use_shadow = stin
    except Exception:
        pass
    if typ == 'AREA':
        ld.shape = 'RECTANGLE'
        ld.size, ld.size_y = velikost
    if typ == 'SUN':
        ld.angle = math.radians(uhel or 8)
    if typ in ('POINT', 'SPOT'):
        ld.shadow_soft_size = velikost[0]
    ob = bpy.data.objects.new(nazev, ld)
    kol.objects.link(ob)
    ob.parent = rodic
    ob.location = loc
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = (Vector(cil) - Vector(loc)).to_track_quat('-Z', 'Y')
    return ob


def radiator(kol, rodic, loc, sirka, M):
    g = skupina('radiator', kol, rodic, loc)
    kvadr('radiator_telo', (sirka, 0.08, 0.5), (0, 0, 0.42), M['radiator'], kol, g, zkoseni=0.015)
    rib = [(Vector((-sirka / 2 + 0.04 + i * 0.05, -0.041, 0.42)), (0.006, 0.002, 0.22), 0, 0) for i in range(int((sirka - 0.06) / 0.05))]
    kousky('radiator_zebra', rib, M['plast'], kol, g, tvar='kostka')
    return g


def hodiny(kol, rodic, loc, rotz, M):
    g = skupina('hodiny', kol, rodic, loc, rotz)
    valec('hodiny_ram', 0.15, 0.04, (0, 0, 0), M['hodiny_ram'], kol, g, rot=(90, 0, 0), seg=48, zaobleni=0.012)
    valec('hodiny_cifernik', 0.13, 0.043, (0, 0.0, 0), M['bila'], kol, g, rot=(90, 0, 0), seg=48)
    kvadr('hodiny_rucicka_1', (0.008, 0.004, 0.09), (0.0, -0.045, 0.04), M['cerna'], kol, g, rot=(0, 30, 0))
    kvadr('hodiny_rucicka_2', (0.008, 0.004, 0.07), (0.025, -0.046, -0.01), M['cerna'], kol, g, rot=(0, -110, 0))
    return g


def zidle_zluta(kol, rodic, loc, rotz, M):
    g = skupina('zidle_zluta', kol, rodic, loc, rotz)
    kvadr('zidle_sedak', (0.5, 0.48, 0.06), (0, 0, 0.45), M['zidle_zluta'], kol, g, zkoseni=0.025)
    kvadr('zidle_operadlo', (0.5, 0.06, 0.42), (0, 0.23, 0.72), M['zidle_zluta'], kol, g, rot=(-8, 0, 0), zkoseni=0.025)
    for s in (-1, 1):
        kvadr('zidle_podrucka', (0.05, 0.48, 0.05), (s * 0.27, 0.0, 0.66), M['zidle_zluta'], kol, g, zkoseni=0.02)
        kvadr('zidle_bok', (0.05, 0.5, 0.62), (s * 0.27, 0.0, 0.31), M['zidle_zluta'], kol, g, zkoseni=0.02)
    return g


def skrinka(kol, rodic, loc, rotz, M, sirka=1.0):
    """Bílá skříňka se dvěma dvířky a otevřenou policí nahoře (jip-pokoj-09/10)."""
    g = skupina('skrinka', kol, rodic, loc, rotz)
    kvadr('skrinka_telo', (sirka, 0.55, 0.92), (0, 0, 0.46), M['skrinka'], kol, g, zkoseni=0.012)
    kvadr('skrinka_police', (sirka - 0.06, 0.5, 0.2), (0, -0.04, 0.78), M['stena'], kol, g)
    for s in (-1, 1):
        kvadr('skrinka_dvirka', (sirka / 2 - 0.03, 0.02, 0.56), (s * sirka / 4, -0.28, 0.33), M['skrinka'], kol, g, zkoseni=0.006)
        kvadr('skrinka_uchytka', (0.012, 0.012, 0.1), (s * 0.04, -0.3, 0.5), M['luzko_seda'], kol, g, zkoseni=0.004)
    return g


def nocni_stolek(kol, rodic, loc, rotz, M):
    g = skupina('nocni_stolek', kol, rodic, loc, rotz)
    kvadr('nocni_stolek_telo', (0.5, 0.45, 0.82), (0, 0, 0.45), M['skrinka'], kol, g, zkoseni=0.015)
    kvadr('nocni_stolek_suplik', (0.44, 0.02, 0.14), (0, -0.23, 0.74), M['oranzova'], kol, g, zkoseni=0.006)
    for x in (-0.2, 0.2):
        for y in (-0.18, 0.18):
            valec('nocni_stolek_kolo', 0.025, 0.04, (x, y, 0.0), M['guma'], kol, g, seg=12)
    return g


def nerez_stul(nazev, kol, rodic, loc, rotz, M, delka=1.6, hloubka=0.7, vyska=0.9, police=True, lem=True):
    g = skupina(nazev, kol, rodic, loc, rotz)
    kvadr(nazev + '_deska', (delka, hloubka, 0.04), (0, 0, vyska - 0.02), M['nerez'], kol, g, zkoseni=0.006)
    if lem:
        kvadr(nazev + '_lem', (delka, 0.02, 0.1), (0, hloubka / 2 - 0.01, vyska + 0.05), M['nerez'], kol, g, zkoseni=0.006)
    for x in (-delka / 2 + 0.05, delka / 2 - 0.05):
        for y in (-hloubka / 2 + 0.05, hloubka / 2 - 0.05):
            trubka(nazev + '_noha', (x, y, 0.0), (x, y, vyska - 0.04), 0.02, M['nerez_mat'], kol, g)
    if police:
        kvadr(nazev + '_police', (delka - 0.06, hloubka - 0.06, 0.025), (0, 0, 0.22), M['nerez_mat'], kol, g, zkoseni=0.005)
    return g


def stul_jidelna(kol, rodic, loc, rotz, M):
    g = skupina('stul_jidelna', kol, rodic, loc, rotz)
    kvadr('stul_deska', (1.4, 0.8, 0.03), (0, 0, 0.75), M['drevo'], kol, g, zkoseni=0.008)
    for x in (-0.64, 0.64):
        for y in (-0.34, 0.34):
            trubka('stul_noha', (x, y, 0), (x, y, 0.735), 0.02, M['cerna'], kol, g)
    for (x, y, r) in ((-0.35, -0.6, 0), (0.35, -0.6, 0), (-0.35, 0.6, 180), (0.35, 0.6, 180)):
        zidle_cerna(kol, g, (x, y, 0), r, M)
    return g


def zidle_cerna(kol, rodic, loc, rotz, M):
    g = skupina('zidle_cerna', kol, rodic, loc, rotz)
    kvadr('zidle_sedak', (0.44, 0.44, 0.04), (0, 0, 0.46), M['cerna'], kol, g, zkoseni=0.015)
    kvadr('zidle_operadlo', (0.44, 0.03, 0.3), (0, -0.22, 0.72), M['cerna'], kol, g, rot=(10, 0, 0), zkoseni=0.012)
    for x in (-0.19, 0.19):
        for y in (-0.19, 0.19):
            trubka('zidle_noha', (x, y, 0), (x * 1.05, y * 1.05, 0.45), 0.012, M['cerna'], kol, g)
    return g


def regal_s_podnosy(kol, rodic, loc, rotz, M, pater=9):
    """Pojízdný regál s naskládanými podnosy (kuchyne-vozy-a-podnosy)."""
    g = skupina('regal_podnosy', kol, rodic, loc, rotz)
    W, D, H = 0.6, 0.55, 1.75
    for x in (-W / 2, W / 2):
        for y in (-D / 2, D / 2):
            trubka('regal_sloupek', (x, y, 0.12), (x, y, H), 0.014, M['nerez'], kol, g)
            valec('regal_kolo', 0.05, 0.03, (x - 0.015, y, 0.05), M['guma'], kol, g, rot=(0, 90, 0), seg=16)
    for z in (0.12, H):
        kvadr('regal_ram', (W + 0.03, D + 0.03, 0.025), (0, 0, z), M['nerez'], kol, g, zkoseni=0.006)
    # modrošedé podnosy s víky zasunuté v patrech (vozy na podnosy v kuchyni)
    lisy = []
    for i in range(pater):
        z = 0.2 + i * 0.15
        lisy.append((Vector((-W / 2, 0, z)), (0.012, D / 2, 0.004), 0, 0))
        lisy.append((Vector((W / 2, 0, z)), (0.012, D / 2, 0.004), 0, 0))
        if i < pater - (i % 3 == 2):
            podnos('regal_podnos', kol, g, (0, 0, z + 0.005), 90, M, stav='prikryty', detail=False, seed=20 + i)
    kousky('regal_listy', lisy, M['nerez_mat'], kol, g, tvar='kostka')
    return g


def dvere(kol, rodic, loc, rotz, M):
    g = skupina('dvere', kol, rodic, loc, rotz)
    kvadr('dvere_kridlo', (1.0, 0.05, 2.05), (0, 0, 1.025), M['dvere'], kol, g, zkoseni=0.006)
    kvadr('dvere_zarubne', (1.12, 0.07, 2.12), (0, 0.012, 1.06), M['luzko_seda'], kol, g, zkoseni=0.006)
    kvadr('dvere_klika', (0.13, 0.03, 0.02), (0.36, -0.04, 1.02), M['nerez'], kol, g, zkoseni=0.006)
    return g


def strom(kol, rodic, loc, M, vyska=6.0, seed=0):
    rnd = random.Random(seed)
    g = skupina('strom', kol, rodic, loc)
    valec('strom_kmen', 0.18, vyska * 0.55, (0, 0, 0), M['kmen'], kol, g, seg=12)
    koruna = []
    for i in range(4):
        koruna.append((Vector((rnd.uniform(-0.8, 0.8), rnd.uniform(-0.8, 0.8), vyska * 0.62 + rnd.uniform(0, vyska * 0.25))),
                       (rnd.uniform(1.3, 1.9),) * 3, 0, 0))
    kousky('strom_koruna', koruna, M['koruna'], kol, g, deleni=2)
    return g


def postav_budovu(kol, rodic, M):
    """Budova nemocnice zvenku pro závěr: bílé bloky s řadami oken, v každém okně stejný pokoj s podnosem.
    Náš pokoj na JIP je buňka (0, 0); ostatní buňky jsou instance kolekce Bunka_pokoj."""
    SX, SZ = 5.0, 3.6
    bunka = bpy.data.collections.get('Bunka_pokoj') or bpy.data.collections.new('Bunka_pokoj')
    br = skupina('bunka', bunka)
    okna = [(-1.25, 1.35, 0.9, 2.6), (1.15, 1.35, 0.9, 2.6)]
    zadni_stena_s_okny(bunka, br, -2.3, 2.3, 3.0, 3.0, okna, M['fasada'])
    for xc, sir, par, hor in okna:
        okno(bunka, br, xc, 3.0, sir, par, hor, M, zaluzie_od=hor - 0.45, sklo=True)
    kvadr('bunka_pas_h', (SX, 0.3, SZ - 3.0 - 0.3), (0, 3.15, 3.0 + (SZ - 3.3) / 2), M['fasada'], bunka, br)
    kvadr('bunka_pas_d', (SX, 0.3, 0.3), (0, 3.15, -0.15), M['fasada'], bunka, br)
    kvadr('bunka_podlaha', (4.6, 6.2, 0.1), (0, -0.1, -0.05), M['podlaha_jip'], bunka, br)
    kvadr('bunka_strop', (4.6, 6.2, 0.1), (0, -0.1, 3.05), M['strop'], bunka, br)
    for x in (-2.4, 2.4):
        kvadr('bunka_bok', (0.2, 6.4, 3.0), (x, -0.1, 1.5), M['stena_bunka'], bunka, br)
    kvadr('bunka_zadni', (4.6, 0.2, 3.0), (0, -3.3, 1.5), M['stena_bunka'], bunka, br)
    # v buňkách stojí lůžko a stolek s podnosem blíž k oknu, ať jsou zvenku vidět
    luzko(bunka, br, (0.55, 0.7, 0), 0, M, sklopena=(-1, 1))
    stolek_k_luzku(bunka, br, (1.2, 1.55, 0), 180, M)
    podnos('bunka_podnos', bunka, br, (0.82, 1.55, 0.98), -90, M, stav='obed_plny', seed=8)
    zidle_zluta(bunka, br, (-1.6, 2.2, 0), 200, M)
    svetlo('bunka_svetlo', bunka, br, 'AREA', (0, 0.5, 2.95), (0, 0.5, 0), 25, velikost=(3.5, 4.0), stin=False, barva=(1, 0.95, 0.88))
    # instance buněk po fasádě (sloupce -3..3, patra -2..2), náš pokoj vynechat
    for i in range(-3, 4):
        for j in range(-2, 3):
            if i == 0 and j == 0:
                continue
            e = bpy.data.objects.new('bunka_%d_%d' % (i, j), None)
            e.instance_type = 'COLLECTION'
            e.instance_collection = bunka
            kol.objects.link(e)
            e.parent = rodic
            e.location = (i * SX, 0, j * SZ)
    # doplnění kolem našeho pokoje (pás nad a pod oknem)
    kvadr('pas_h', (SX, 0.3, SZ - 3.3), (0, 3.15, 3.0 + (SZ - 3.3) / 2 + 0.0), M['fasada'], kol, rodic)
    kvadr('pas_d', (SX, 0.3, 0.3), (0, 3.15, -0.15), M['fasada'], kol, rodic)
    x0, x1 = -3.5 * SX, 3.5 * SX
    zdola, shora = -2 * SZ - 0.3, 2 * SZ + 3.3
    kvadr('budova_strecha', (x1 - x0 + 0.4, 16.0, 0.5), (0, -4.7, shora + 0.25), M['fasada'], kol, rodic, zkoseni=0.05)
    kvadr('budova_atika', (x1 - x0 + 0.4, 0.35, 0.6), (0, 3.2, shora + 0.55), M['fasada'], kol, rodic, zkoseni=0.05)
    for x in (x0 - 0.15, x1 + 0.15):
        kvadr('budova_stit', (0.3, 16.0, shora - zdola + 0.5), (x, -4.7, (shora + zdola) / 2 + 0.25), M['fasada'], kol, rodic)
    kvadr('budova_sokl', (x1 - x0 + 0.6, 0.45, 0.9), (0, 3.4, zdola + 0.45), M['luzko_seda'], kol, rodic)
    # terén: chodník, trávník, stromy
    kvadr('teren', (400, 400, 0.2), (0, 0, zdola - 0.1), M['teren'], kol, rodic)
    # stromy jen v dálce (terén je nekonečný a do dálky splývá s nebem)
    for k, (x, y) in enumerate(((-46, 44), (-33, 52), (-60, 30), (-20, 60), (27, 54), (44, 47), (62, 34), (6, 64))):
        strom(kol, rodic, (x, y, zdola), M, vyska=8.0, seed=k)
    # další pavilony areálu v dálce
    for (cx, cy, sx, sy, patra) in ((40, -40, 34, 14, 4), (-48, -26, 28, 14, 3)):
        kvadr('pavilon', (sx, sy, patra * SZ + 0.6), (cx, cy, zdola + (patra * SZ + 0.6) / 2), M['fasada'], kol, rodic, zkoseni=0.1)
        pruhy = []
        for j in range(patra):
            for f in (-1, 1):
                pruhy.append((Vector((cx, cy + f * (sy / 2 + 0.01), zdola + 1.0 + j * SZ + 0.9)), (sx / 2 - 1.0, 0.03, 0.75), 0, 0))
            pruhy.append((Vector((cx - sx / 2 - 0.01, cy, zdola + 1.0 + j * SZ + 0.9)), (0.03, sy / 2 - 1.0, 0.75), 0, 0))
            pruhy.append((Vector((cx + sx / 2 + 0.01, cy, zdola + 1.0 + j * SZ + 0.9)), (0.03, sy / 2 - 1.0, 0.75), 0, 0))
        kousky('pavilon_okna', pruhy, M['okna_daleko'], kol, rodic, tvar='kostka')


# ---------------------------------------------------------------- místa
def postav_jip(kol, rodic, M):
    """Pokoj na JIP podle jip-pokoj-01 až 12: bílé stěny, šedá litá podlaha, okna se žaluziemi, lůžko s modrým potahem."""
    x0, x1, y0, y1, h = -2.3, 2.3, -3.2, 3.0, 3.0
    okna = [(-1.25, 1.35, 0.9, 2.6), (1.15, 1.35, 0.9, 2.6)]
    mistnost(kol, rodic, x0, x1, y0, y1, h, M, M['podlaha_jip'], okna, steny=('L', 'P', 'V'))
    for xc, s, p, _ in okna:
        radiator(kol, rodic, (xc, y1 - 0.06, 0), s - 0.15, M)
    hodiny(kol, rodic, (-0.05, y1 - 0.02, 2.15), 0, M)
    for (x, y) in ((-1.2, 1.2), (1.0, -1.0), (-1.0, -2.2)):
        valec('vyustka', 0.24, 0.015, (x, y, h - 0.015), M['plast'], kol, rodic, seg=40)
        torus('vyustka_kruh', 0.16, 0.012, (x, y, h - 0.016), M['luzko_seda'], kol, rodic, seg=40, seg2=8)
    luzko(kol, rodic, (0.55, -0.55, 0), 0, M, sklopena=(-1, 1))
    # stolek přes lůžko: sloup vpravo od lůžka, deska nad pravou polovinou matrace
    stolek_k_luzku(kol, rodic, (1.2, -0.45, 0), 180, M)
    # na stejném místě stojí čtyři varianty podnosu, záběr ukáže jen jednu (PODNOSY_JIP)
    for jm, stav, sd in (('podnos_obed', 'obed_plny', 1), ('podnos_zbytky', 'zbytky', 2), ('podnos_pulka', 'obed_pulka', 3), ('podnos_cisty', 'obed_cisty', 4)):
        g = podnos(jm, kol, rodic, (0.82, -0.45, 0.98), -90, M, stav=stav, seed=sd)
        g['loc0'] = tuple(g.location)
    stropni_rameno(kol, rodic, (1.35, -1.75, 0), M, delka=1.6)
    infuzni_stojan(kol, rodic, (1.75, -1.25, 0), M)
    nocni_stolek(kol, rodic, (-0.25, -1.6, 0), 0, M)
    skrinka(kol, rodic, (-2.02, -0.4, 0), -90, M)
    zidle_zluta(kol, rodic, (1.75, 2.2, 0), 160, M)
    dvere(kol, rodic, (x1 + 0.0, 1.8, 0), 90, M)
    # světlo: slunce oknem, plošná světla v oknech, jemné stropní doplnění
    svetlo('slunce_jip', kol, rodic, 'SUN', (0, 6, 6), (0.6, 0, 0), 2.0, uhel=12, barva=(1.0, 0.97, 0.92))
    for i, (xc, s, p, hh) in enumerate(okna):
        svetlo('okno_svetlo_%d' % i, kol, rodic, 'AREA', (xc, y1 + 0.05, (p + hh) / 2), (xc, 0, (p + hh) / 2 - 0.6),
               240, velikost=(s, hh - p), barva=(0.95, 0.97, 1.0))
    svetlo('strop_jip', kol, rodic, 'AREA', (0, 0, h - 0.05), (0, 0, 0), 110, velikost=(3.6, 5.0), stin=False, barva=(1, 0.98, 0.95))
    # doplňkové světlo od dveří na stěnu s okny, ať je bílá bílá a ne šedá v protisvětle
    svetlo('doplnek_jip', kol, rodic, 'AREA', (0, y0 + 0.1, 2.4), (0, y1, 1.4), 260, velikost=(4.0, 1.5), stin=False, barva=(1, 0.98, 0.95))


def postav_chodbu(kol, rodic, M):
    """Chodba oddělení s nerezovým vozíkem (vozik-s-podnosy)."""
    x0, x1, y0, y1, h = -1.3, 1.3, -4.0, 9.0, 2.8
    okna = [(0.0, 1.5, 0.8, 2.5)]
    mistnost(kol, rodic, x0, x1, y0, y1, h, M, M['podlaha_chodba'], okna, steny=('L', 'P', 'V'))
    for y in (-1.5, 2.5, 6.0):
        dvere(kol, rodic, (x0, y, 0), -90, M)
    for y in (4.2,):
        dvere(kol, rodic, (x1, y, 0), 90, M)
    for s, x in ((-1, x0 + 0.03), (1, x1 - 0.03)):
        kvadr('chodba_madlo', (0.04, y1 - y0, 0.12), (x, (y0 + y1) / 2, 0.92), M['madlo'], kol, rodic, zkoseni=0.015)
    for y in (-2.0, 1.0, 4.0, 7.0):
        kvadr('chodba_svitidlo', (0.6, 1.2, 0.03), (0, y, h - 0.015), M['bila'], kol, rodic, zkoseni=0.008)
        svetlo('chodba_svetlo', kol, rodic, 'AREA', (0, y, h - 0.04), (0, y, 0), 110, velikost=(0.6, 1.2))
    vozik(kol, rodic, (0.68, 1.0, 0), -20, M)
    svetlo('chodba_okno', kol, rodic, 'AREA', (0, y1 + 0.05, 1.65), (0, 0, 1.0), 380, velikost=(1.5, 1.7), barva=(0.95, 0.97, 1.0))
    svetlo('chodba_slunce', kol, rodic, 'SUN', (0, 20, 8), (0.2, 0, 0), 1.2, uhel=14, barva=(1.0, 0.97, 0.92))


# ---------------------------------------------------------------- linka v jídelně: vozík → stanice s kamerou → stůl → koš na váze
# Souřadnice linky: počátek na zemi uprostřed linky, linka vede podél osy x zleva doprava, zadní stěna je v +y.
LINKA = {}
L_KOREN = (0.2, 2.45, 0)              # kde linka stojí v jídelně
L_VOZIK = Vector((-1.62, 0.02, 0))
L_VOZIK_ROT = 35.0
L_STANICE_X = -0.62
L_STUL_X = 0.5
L_PODNOS_Y = -0.05
L_KOS = Vector((1.62, 0.0, 0))
L_DISPLEJ = Vector((1.16, 0.34, 0))
L_KOS_PAPIR = Vector((-0.9, 0.28, 0.9))   # malý koš na papír na zadním rohu stolku stanice
L_VYSKA = 0.9
TALIR_V_PODNOSU = Vector((0.065, -0.004, 0.0075))
CIFRY = {0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'}


def kryt(nazev, kol, rodic, loc, M):
    """Víko (kryt talíře) jako na fotce vozik-s-podnosy."""
    g = skupina(nazev, kol, rodic, loc)
    rotace(nazev + '_skorepina', [(0, 0.07), (0.045, 0.068), (0.095, 0.055), (0.125, 0.032), (0.136, 0.01), (0.139, 0.0)],
           M['vicko'], kol, (0, 0, 0), g, seg=64, tloustka=0.003, uhel=60)
    torus(nazev + '_zebro', 0.112, 0.003, (0, 0, 0.04), M['vicko'], kol, g, seg=48, seg2=6)
    return g


def displej_cislice(kol, rodic, M):
    """Tři číslice ze sedmi segmentů a značka ustálení (bez písma). Segmenty se zapínají měřítkem."""
    v, w, t = 0.05, 0.028, 0.006
    poz = {'a': (0, v / 2, w, t), 'g': (0, 0, w, t), 'd': (0, -v / 2, w, t),
           'b': (w / 2, v / 4, t, v / 2), 'c': (w / 2, -v / 4, t, v / 2), 'f': (-w / 2, v / 4, t, v / 2), 'e': (-w / 2, -v / 4, t, v / 2)}
    cislice = []
    for i in range(3):
        cx = -0.03 + i * 0.045
        d = {}
        for k, (x, z, sx, sz) in poz.items():
            ob = kvadr('segment_%d%s' % (i, k), (sx * (0.84 if sx > t else 1), 0.002, sz * (0.84 if sz > t else 1)), (cx + x, -0.009, z),
                       M['lcd'], kol, rodic)
            ob.scale = (0, 0, 0)
            d[k] = ob
        cislice.append(d)
    ust = kvadr('ustaleno', (0.012, 0.002, 0.012), (-0.078, -0.009, -0.022), M['lcd'], kol, rodic, rot=(0, 45, 0))
    ust.scale = (0, 0, 0)
    return cislice, ust


def ukaz_cislo(hodnota, f=None):
    text = str(int(round(hodnota))).rjust(3)[-3:]
    for i, znak in enumerate(text):
        zap = CIFRY.get(int(znak), '') if znak != ' ' else ''
        for k, ob in LINKA['segmenty'][i].items():
            v = 1.0 if k in zap else 0.0
            ob.scale = (v, v, v)
            if f is not None:
                ob.keyframe_insert('scale', frame=f)


def postav_linku(kol, rodic, M):
    """Linka podle popisu z jídelny FNUSA: vozík s přikrytými podnosy → stanice (průjezd pod bránou s 3D kamerou
    a čtečkou lístečku, hromádka víček, koš na papír) → pracovní stůl se stěrkou → koš na zbytky na podlahové váze
    s displejem na sloupku. Pohyblivé díly (podnos, talíř, zbytky, víko, lísteček, stěrka) jsou přímo pod kořenem linky."""
    LINKA.clear()
    LINKA['vozik'] = vozik(kol, rodic, tuple(L_VOZIK), L_VOZIK_ROT, M, dvere=False, pater=5, stav_podnosu='zbytky')
    # 2 stanice: krátký nerezový stolek, nízká brána s 3D kamerou a čtečkou
    st = skupina('stanice', kol, rodic, (L_STANICE_X, 0, 0))
    nerez_stul('stanice_stolek', kol, st, (0, 0, 0), 0, M, delka=0.72, hloubka=0.86, lem=False)
    for y in (-0.41, 0.41):
        trubka('brana_sloupek', (0, y, L_VYSKA), (0, y, L_VYSKA + 0.62), 0.018, M['nerez'], kol, st)
    kvadr('brana_pricka', (0.07, 0.88, 0.06), (0, 0, L_VYSKA + 0.65), M['nerez'], kol, st, zkoseni=0.012)
    kam = skupina('kamera', kol, st, (0, L_PODNOS_Y, L_VYSKA + 0.6))
    kvadr('kamera_telo', (0.13, 0.04, 0.035), (0, 0, 0), M['cerna'], kol, kam, zkoseni=0.008)
    for i, x in enumerate((-0.045, -0.015, 0.035)):
        valec('kamera_cocka_%d' % i, 0.007 if i != 1 else 0.009, 0.003, (x, 0, -0.02), M['sklo_cerne'], kol, kam, seg=20)
    ct = skupina('ctecka', kol, st, (0, L_PODNOS_Y - 0.17, L_VYSKA + 0.6))
    kvadr('ctecka_telo', (0.09, 0.08, 0.045), (0, 0, 0), M['plast_sedy'], kol, ct, zkoseni=0.01)
    kvadr('ctecka_okenko', (0.06, 0.045, 0.004), (0, 0, -0.0235), M['sklo_cerne'], kol, ct)
    kvadr('ctecka_led', (0.05, 0.004, 0.008), (0, -0.041, 0.008), M['led_vyp'], kol, ct)
    led = kvadr('ctecka_led_zap', (0.054, 0.006, 0.011), (0, -0.041, 0.008), M['led_zap'], kol, ct)
    led.scale = (0, 0, 0)
    LINKA['led'] = led
    kp = skupina('kos_papir', kol, rodic, tuple(L_KOS_PAPIR))
    rotace('kos_papir_nadoba', [(0, 0), (0.065, 0), (0.08, 0.17), (0.082, 0.174)], M['kos_papir'], kol, (0, 0, 0), kp, seg=40, tloustka=0.003)
    torus('kos_papir_lem', 0.081, 0.004, (0, 0, 0.172), M['kos_papir'], kol, kp, seg=40, seg2=8)
    # 3 pracovní stůl a stěrka
    nerez_stul('stul', kol, rodic, (L_STUL_X, 0, 0), 0, M, delka=1.3, hloubka=0.8)
    sk = skupina('sterka', kol, rodic)
    kvadr('sterka_rukojet', (0.16, 0.02, 0.012), (-0.07, 0, 0.003), M['plast'], kol, sk, zkoseni=0.005)
    kvadr('sterka_list', (0.07, 0.065, 0.004), (0.045, 0, 0.0), M['sterka'], kol, sk, zkoseni=0.003)
    LINKA['sterka'] = sk
    LINKA['sterka_klid'] = Matrix.Translation((L_STUL_X + 0.38, -0.25, L_VYSKA + 0.008)) @ Matrix.Rotation(math.radians(25), 4, 'Z')
    # 4 koš na zbytky na podlahové váze, displej na sloupku
    vh = skupina('vaha', kol, rodic, tuple(L_KOS))
    kvadr('vaha_ram', (0.58, 0.58, 0.05), (0, 0, 0.025), M['nerez_mat'], kol, vh, zkoseni=0.01)
    kvadr('vaha_deska', (0.56, 0.56, 0.014), (0, 0, 0.057), M['nerez'], kol, vh, zkoseni=0.004)
    ks = skupina('kos', kol, rodic, tuple(L_KOS + Vector((0, 0, 0.064))))
    rotace('kos_nadoba', [(0, 0), (0.19, 0), (0.198, 0.012), (0.232, 0.6), (0.238, 0.606)], M['kbelik'], kol, (0, 0, 0), ks,
           seg=56, tloustka=0.006)
    torus('kos_lem', 0.238, 0.009, (0, 0, 0.602), M['kbelik'], kol, ks, seg=56, seg2=8)
    LINKA['kos_obsah'] = hromadka('kos_obsah', 0.17, 0.05, M['omacka'], kol, Vector((0, 0, 0.012)), ks, seed=31, hrb=0.4)
    sl = skupina('vaha_sloupek', kol, rodic, tuple(L_DISPLEJ))
    valec('vaha_sloupek_patka', 0.12, 0.015, (0, 0, 0), M['nerez_mat'], kol, sl, seg=32)
    trubka('vaha_sloupek_trubka', (0, 0, 0), (0, 0, 1.0), 0.02, M['nerez'], kol, sl)
    dg = skupina('vaha_displej', kol, sl, (0, -0.03, 1.06))
    dg.rotation_euler = (math.radians(-12), 0, math.radians(-32))
    kvadr('vaha_displej_skrin', (0.24, 0.05, 0.12), (0, 0.02, 0), M['cerna'], kol, dg, zkoseni=0.012)
    kvadr('vaha_displej_plocha', (0.2, 0.004, 0.08), (0, -0.006, 0), M['displej'], kol, dg)
    LINKA['segmenty'], LINKA['ustaleno'] = displej_cislice(kol, dg, M)
    LINKA['displej'] = dg
    # pohyblivé díly
    LINKA['podnos'] = podnos('podnos', kol, rodic, (0, 0, 0), 0, M, stav='zbytky', detail=False, bez_talire=True, seed=4)
    LINKA['talir'] = skupina('talir', kol, rodic)
    talir(kol, LINKA['talir'], (0, 0, 0), M)
    LINKA['zbytky'] = skupina('zbytky', kol, rodic)
    jidlo(kol, LINKA['zbytky'], M, 'zbytky', 4)
    LINKA['listek'] = listek(kol, rodic, (0, 0, 0), 0, M)
    LINKA['postava'] = postava(kol, rodic, M)
    stred = Vector((L_STANICE_X, L_PODNOS_Y, L_VYSKA)) + TALIR_V_PODNOSU
    carky = []
    for i in range(30):
        a_ = 2 * math.pi * i / 30
        c = kvadr('sken_carka_%02d' % i, (0.009, 0.02, 0.003), (stred.x + 0.158 * math.cos(a_), stred.y + 0.158 * math.sin(a_), stred.z + 0.05),
                  M['linka'], kol, rodic, rot=(0, 0, math.degrees(a_)))
        c.scale = (0, 0, 0)
        carky.append(c)
    LINKA['carky'] = carky
    linka_stav(0.0)


def _klic(ob, f, *vl):
    if f is not None:
        for v in vl:
            ob.keyframe_insert(v, frame=f)


def _matice(ob, Mx, f):
    ob.rotation_mode = 'XYZ'
    ob.matrix_basis = Mx
    _klic(ob, f, 'location', 'rotation_euler', 'scale')


def _mezi(M1, M2, u):
    """Plynulý přechod mezi dvěma polohami (poloha lineárně, natočení sféricky)."""
    l1, q1, s1 = M1.decompose()
    l2, q2, s2 = M2.decompose()
    return Matrix.LocRotScale(l1.lerp(l2, u), q1.slerp(q2, u), s1.lerp(s2, u))


def _bezier(a, m, b, u):
    return a * (1 - u) ** 2 + m * (2 * u * (1 - u)) + b * u * u


def kapsle(nazev, r, L, mat, kol, rodic):
    """Tvar od z = 0 do z = L se zakulacenými konci (končetiny figuríny)."""
    prof = [(0.0, 0.0)]
    for k in range(1, 7):
        a_ = -math.pi / 2 + k * math.pi / 12
        prof.append((r * math.cos(a_), r + r * math.sin(a_)))
    for k in range(0, 7):
        a_ = k * math.pi / 12
        prof.append((r * math.cos(a_), L - r + r * math.sin(a_)))
    prof.append((0.0, L))
    return rotace(nazev, prof, mat, kol, (0, 0, 0), rodic, seg=24, uhel=89)


RAMENO, PREDLOKTI, STEHNO, LYTKO = 0.30, 0.27, 0.43, 0.42


def postava(kol, rodic, M):
    """Stylizovaná hliněná figurína: matná béžová, bez obličeje, bílé pracovní oblečení. Díly se umisťují každý snímek."""
    P = {}
    P['trup'] = kvadr('postava_trup', (0.34, 0.2, 0.5), (0, 0, 0), M['odev'], kol, rodic, zkoseni=0.08, segmenty=4)
    P['panev'] = kvadr('postava_panev', (0.3, 0.19, 0.18), (0, 0, 0), M['odev'], kol, rodic, zkoseni=0.07, segmenty=4)
    P['hlava'] = kousky('postava_hlava', [((0, 0, 0), (0.092, 0.1, 0.118), 0, 0)], M['hlina'], kol, rodic, deleni=3)
    P['krk'] = kapsle('postava_krk', 0.045, 0.12, M['hlina'], kol, rodic)
    for s_ in ('L', 'P'):
        P['rameno_' + s_] = kapsle('postava_rameno_' + s_, 0.052, RAMENO, M['odev'], kol, rodic)
        P['predlokti_' + s_] = kapsle('postava_predlokti_' + s_, 0.04, PREDLOKTI, M['hlina'], kol, rodic)
        P['ruka_' + s_] = kapsle('postava_ruka_' + s_, 0.036, 0.1, M['hlina'], kol, rodic)
        P['stehno_' + s_] = kapsle('postava_stehno_' + s_, 0.07, STEHNO, M['odev'], kol, rodic)
        P['lytko_' + s_] = kapsle('postava_lytko_' + s_, 0.056, LYTKO, M['odev'], kol, rodic)
        P['bota_' + s_] = kvadr('postava_bota_' + s_, (0.1, 0.25, 0.07), (0, 0, 0), M['bota'], kol, rodic, zkoseni=0.03)
    return P


def _ik(S, T, a, b, pole):
    v = T - S
    d = max(1e-4, min(v.length, a + b - 1e-3))
    u = v.normalized()
    ca = max(-1.0, min(1.0, (a * a + d * d - b * b) / (2 * a * d)))
    p = pole - u * pole.dot(u)
    p = p.normalized() if p.length > 1e-6 else Vector((0, 0, -1))
    E = S + u * (a * ca) + p * (a * math.sqrt(max(0.0, 1 - ca * ca)))
    return E, S + u * d


def _kost(ob, A, B, f):
    _matice(ob, Matrix.Translation(A) @ (B - A).to_track_quat('Z', 'Y').to_matrix().to_4x4(), f)


# cesta postavy: čas, x, y, natočení (°); drz = stojí
_POSTAVA_KLICE = [
    dict(t=0.0, x=-1.30, y=-0.44, yaw=35.0, drz=True), dict(t=0.5, x=-1.30, y=-0.44, yaw=35.0, drz=True),
    dict(t=1.4, x=-1.12, y=-0.72, yaw=30.0),
    dict(t=2.9, x=-0.62, y=-0.6, yaw=0.0, drz=True), dict(t=4.4, x=-0.62, y=-0.6, yaw=0.0, drz=True),
    dict(t=5.3, x=0.38, y=-0.6, yaw=0.0, drz=True), dict(t=5.7, x=0.38, y=-0.6, yaw=0.0, drz=True),
    dict(t=6.4, x=1.33, y=-0.32, yaw=-42.0, drz=True), dict(t=7.2, x=1.33, y=-0.32, yaw=-42.0, drz=True),
    dict(t=8.0, x=0.38, y=-0.6, yaw=0.0, drz=True), dict(t=9.0, x=0.38, y=-0.6, yaw=0.0, drz=True),
]
_POSTAVA_KRIVKY = {}


def _postava_poloha(t):
    if not _POSTAVA_KRIVKY:
        for k in ('x', 'y', 'yaw'):
            _POSTAVA_KRIVKY[k] = hermite(_POSTAVA_KLICE, k)
    return Vector((_POSTAVA_KRIVKY['x'](t), _POSTAVA_KRIVKY['y'](t), 0.0)), _POSTAVA_KRIVKY['yaw'](t)


def _faze_chuze(t):
    """Fáze kroku z ušlé dráhy (integrace), a jak moc postava právě jde."""
    n = max(1, int(t * 30))
    d, prev = 0.0, _postava_poloha(0.0)[0]
    for i in range(1, n + 1):
        p = _postava_poloha(t * i / n)[0]
        d += (p - prev).length
        prev = p
    rychlost = (_postava_poloha(t + 0.05)[0] - _postava_poloha(max(0.0, t - 0.05))[0]).length / 0.1
    return d / 0.55 * math.pi, min(1.0, rychlost / 0.45)


def _umisti_postavu(t, ruka_L, ruka_P, predklon, f):
    P = LINKA['postava']
    poz, yaw = _postava_poloha(t)
    faze_, chuze = _faze_chuze(t)
    hup = 0.018 * chuze * abs(math.sin(faze_))
    Mf = Matrix.Translation(poz + Vector((0, 0, hup))) @ Matrix.Rotation(math.radians(yaw), 4, 'Z')
    R = Mf.to_3x3()
    Mtrup = Mf @ Matrix.Translation((0, 0, 0.95)) @ Matrix.Rotation(math.radians(-14 * predklon), 4, 'X')
    _matice(P['panev'], Mf @ Matrix.Translation((0, 0, 0.94)), f)
    _matice(P['trup'], Mtrup @ Matrix.Translation((0, 0, 0.27)), f)
    krk = Mtrup @ Vector((0, 0, 0.5))
    _kost(P['krk'], krk, Mtrup @ Vector((0, 0, 0.6)), f)
    _matice(P['hlava'], Mtrup @ Matrix.Translation((0, 0.01, 0.7)), f)
    for s_, cil in (('L', ruka_L), ('P', ruka_P)):
        sx = -1 if s_ == 'L' else 1
        S = Mtrup @ Vector((sx * 0.2, 0.0, 0.45))
        E, W = _ik(S, cil, RAMENO, PREDLOKTI, R @ Vector((sx * 0.5, -0.45, -1.0)))
        _kost(P['rameno_' + s_], S, E, f)
        _kost(P['predlokti_' + s_], E, W, f)
        smer = (W - E).normalized()
        _kost(P['ruka_' + s_], W - smer * 0.01, W + smer * 0.09, f)
        # nohy: chůze kyvem
        kyv = 0.17 * chuze * math.sin(faze_ + (0 if s_ == 'L' else math.pi))
        zdvih = 0.05 * chuze * max(0.0, math.cos(faze_ + (0 if s_ == 'L' else math.pi)))
        H = Mf @ Vector((sx * 0.1, 0.0, 0.9))
        K = Mf @ Vector((sx * 0.1, kyv, 0.085 + zdvih))
        E2, W2 = _ik(H, K, STEHNO, LYTKO, R @ Vector((0, 1.0, 0.05)))
        _kost(P['stehno_' + s_], H, E2, f)
        _kost(P['lytko_' + s_], E2, W2, f)
        _matice(P['bota_' + s_], Matrix.Translation(W2 + R @ Vector((0, 0.05, -0.05))) @ Matrix.Rotation(math.radians(yaw), 4, 'Z'), f)
    return Mf


def linka_stav(t, f=None):
    """Stav linky v čase t (s); s číslem snímku f vkládá klíče. Bez vík, práci dělá hliněná figurína:
    0,5–1,4 vytáhne podnos z vozíku · 1,4–2,9 projede s ním pod bránu · 3,0 čtečka zeleně blikne · 3,25–3,75 lísteček
    odletí do koše na papír · 3,45–4,45 kamera obtáhne talíř čárkovanou linkou · 4,4–5,3 podnos na stůl · 5,6–6,4 talíř
    a stěrka ke koši · 6,5–7,05 seškrábnutí · 6,75–7,6 displej dováží 0 → 108 · 7,2–8,3 talíř zpět na podnos, stěrka na stůl."""
    L = LINKA
    rv = math.radians(L_VOZIK_ROT)
    n = Vector((math.sin(rv), -math.cos(rv), 0))
    start = L_VOZIK + Vector((0.21 * math.cos(rv), 0.21 * math.sin(rv), 0.97))
    a0 = start + n * 0.42
    pruchod = Vector((L_STANICE_X, L_PODNOS_Y, L_VYSKA))
    na_stole = Vector((L_STUL_X - 0.12, L_PODNOS_Y, L_VYSKA))
    rz0 = L_VOZIK_ROT + 90.0
    # podnos
    if t < 1.4:
        p, rz, ug = start.lerp(a0, faze(t, 0.5, 1.4)), rz0, 0.0
    elif t < 2.9:
        ug = faze(t, 1.4, 2.9)
        mid = Vector(((a0.x + pruchod.x) / 2, (a0.y + pruchod.y) / 2 - 0.1, L_VYSKA + 0.06))
        p, rz = _bezier(a0, mid, pruchod, ug), rz0 * (1 - ug)
    else:
        p, rz, ug = pruchod.lerp(na_stole, faze(t, 4.4, 5.3)), 0.0, 1.0
    L['podnos'].location = p
    L['podnos'].rotation_euler = (0, 0, math.radians(rz))
    _klic(L['podnos'], f, 'location', 'rotation_euler')
    Rz = Matrix.Rotation(math.radians(rz), 4, 'Z')
    Mp = Matrix.Translation(p) @ Rz
    na_podnosu = Mp @ Matrix.Translation(TALIR_V_PODNOSU)
    # lísteček leží na podnosu, po přečtení odletí do koše na papír
    Ml_podnos = Mp @ Matrix.Translation((0.185, -0.15, 0.023))
    lw = faze(t, 3.25, 3.75)
    if lw <= 0:
        Ml = Ml_podnos
    else:
        z0 = Ml_podnos.to_translation()
        cil = L_KOS_PAPIR + Vector((0, 0, 0.06))
        poz = _bezier(z0, (z0 + cil) / 2 + Vector((0, 0, 0.3)), cil, lw)
        Ml = Matrix.Translation(poz) @ Matrix.Rotation(lw * 4.0, 4, 'Y') @ Rz @ Matrix.Diagonal((1 - 0.3 * lw,) * 3 + (1,))
    _matice(L['listek'], Ml, f)
    v = 1.0 if 3.0 <= t < 3.25 else 0.0
    L['led'].scale = (v, v, v)
    _klic(L['led'], f, 'scale')
    for i, c in enumerate(L['carky']):
        v = faze(t, 3.45 + i * 0.016, 3.55 + i * 0.016) * (1 - faze(t, 4.3 + i * 0.004, 4.45 + i * 0.004))
        c.scale = (v, v, v)
        _klic(c, f, 'scale')
    # postava (poloha pro držení věcí v rukou)
    poz, yaw = _postava_poloha(t)
    Mf = Matrix.Translation(poz) @ Matrix.Rotation(math.radians(yaw), 4, 'Z')
    # talíř
    nese_talir = Mf @ Matrix.Translation((0.0, 0.42, 1.02)) @ Matrix.Rotation(math.radians(12), 4, 'X')
    nad_kosem = Matrix.Translation(L_KOS + Vector((-0.04, -0.02, 0.98))) @ Matrix.Rotation(math.radians(-42), 4, 'Z') @ Matrix.Rotation(math.radians(50), 4, 'X')
    if t < 5.6:
        Mt = na_podnosu
    elif t < 6.2:
        Mt = _mezi(na_podnosu, nese_talir, faze(t, 5.6, 5.85))
    elif t < 7.15:
        Mt = _mezi(nese_talir, nad_kosem, faze(t, 6.2, 6.45))
    elif t < 7.9:
        Mt = _mezi(nad_kosem, nese_talir, faze(t, 7.15, 7.4))
    else:
        Mt = _mezi(nese_talir, na_podnosu, faze(t, 7.9, 8.3))
    _matice(L['talir'], Mt, f)
    # stěrka
    R_s = Matrix.Rotation(math.radians(45), 4, 'X') @ Matrix.Rotation(math.radians(-90), 4, 'Z')
    hrot = Vector((0.08, 0, 0))
    def na_talari(s_):
        q = Vector((0.0, 0.1 - 0.24 * s_, 0.012))
        return Mt @ Matrix.Translation(q - (R_s.to_3x3() @ hrot)) @ R_s
    klid = L['sterka_klid']
    nese_sterku = Mf @ Matrix.Translation((0.24, 0.36, 1.0)) @ Matrix.Rotation(math.radians(90), 4, 'Z') @ Matrix.Rotation(math.radians(30), 4, 'Y')
    tah = faze(t, 6.5, 7.05)
    if t < 5.55:
        Ms = klid
    elif t < 6.35:
        Ms = _mezi(klid, nese_sterku, faze(t, 5.55, 5.85))
    elif t < 6.5:
        Ms = _mezi(nese_sterku, na_talari(0.0), faze(t, 6.35, 6.5))
    elif t < 7.05:
        Ms = na_talari(tah)
    elif t < 7.95:
        Ms = _mezi(na_talari(1.0), nese_sterku, faze(t, 7.05, 7.25))
    else:
        Ms = _mezi(nese_sterku, klid, faze(t, 7.95, 8.35))
    _matice(L['sterka'], Ms, f)
    # zbytky
    pust = 0.62
    if t >= 7.2:
        Mz = Matrix.Translation(L_KOS + Vector((0, 0, 0.13))) @ Matrix.Diagonal((0.8, 0.8, 0.8, 1))
    elif tah < pust:
        Mz = Mt @ Matrix.Translation((0, -0.24 * tah * 0.85, 0.0))
    else:
        Mrel = nad_kosem @ Matrix.Translation((0, -0.24 * pust * 0.85, 0.0))
        pad = faze(t, 6.5 + 0.55 * pust, 6.5 + 0.55 * pust + 0.3)
        Mz = Matrix.Translation(Mrel.to_translation().lerp(L_KOS + Vector((0, 0, 0.13)), pad * pad)) @ Mrel.to_quaternion().to_matrix().to_4x4() @ Matrix.Diagonal((1 - 0.2 * pad,) * 3 + (1,))
    _matice(L['zbytky'], Mz, f)
    k = 1 + 0.5 * faze(t, 6.85, 7.2)
    L['kos_obsah'].scale = (1, 1, k)
    _klic(L['kos_obsah'], f, 'scale')
    u = (t - 6.75) / 0.85
    hodnota = 0 if u <= 0 else (108 if u >= 1 else max(0, 108 * (1 - math.exp(-5.5 * u) * math.cos(8.5 * u))))
    ukaz_cislo(hodnota, f)
    v = 1.0 if t >= 7.65 else 0.0
    L['ustaleno'].scale = (v, v, v)
    _klic(L['ustaleno'], f, 'scale')
    # ruce: klid → úchop podnosu (v vozíku za kratší hranu, pak za bližší delší hranu) → talíř a stěrka → klid
    klid_L, klid_P = Mf @ Vector((-0.24, 0.06, 0.84)), Mf @ Vector((0.24, 0.06, 0.84))
    g_voz = [Vector((-0.21, -0.11, 0.03)), Vector((-0.21, 0.11, 0.03))]
    g_pru = [Vector((-0.12, -0.17, 0.03)), Vector((0.12, -0.17, 0.03))]
    if rz > 90:
        g_voz = [Vector((-0.21, 0.11, 0.03)), Vector((-0.21, -0.11, 0.03))]
    uchop = [Mp @ g_voz[i].lerp(g_pru[i], ug) for i in range(2)]
    talir_okraj = Mt @ Vector((-0.12, -0.05, 0.02))
    sterka_drzadlo = Ms @ Vector((-0.13, 0.0, 0.012))
    w_podnos = faze(t, 0.2, 0.5) * (1 - faze(t, 5.35, 5.6))
    w_veci = faze(t, 5.45, 5.75) * (1 - faze(t, 8.25, 8.6))
    rL = klid_L.lerp(uchop[0], w_podnos)
    rP = klid_P.lerp(uchop[1], w_podnos)
    rL = rL.lerp(talir_okraj, w_veci)
    rP = rP.lerp(sterka_drzadlo, w_veci)
    _umisti_postavu(t, rL, rP, max(w_podnos, w_veci), f)


def postav_jidelnu(kol, rodic, M):
    """Jídelna oddělení: linka se stanicí u zadní stěny, stůl jídelny se židlemi vpředu vlevo, šedá dlažba."""
    x0, x1, y0, y1, h = -3.0, 3.0, -3.0, 3.0, 2.9
    okna = [(-2.25, 1.2, 0.9, 2.5)]
    mistnost(kol, rodic, x0, x1, y0, y1, h, M, M['dlazba_jidelna'], okna, steny=('L', 'P', 'V'))
    radiator(kol, rodic, (-2.25, y1 - 0.06, 0), 1.0, M)
    lk = skupina('linka', kol, rodic, L_KOREN)
    postav_linku(kol, lk, M)
    stul_jidelna(kol, rodic, (1.3, -2.3, 0), 0, M)
    svetlo('jidelna_slunce', kol, rodic, 'SUN', (0, 6, 6), (0.8, 0, 0), 2.0, uhel=12, barva=(1.0, 0.97, 0.92))
    svetlo('jidelna_okno', kol, rodic, 'AREA', (-2.25, y1 + 0.05, 1.7), (-1.5, 0, 1.0), 380, velikost=(1.2, 1.6), barva=(0.95, 0.97, 1.0))
    svetlo('jidelna_strop', kol, rodic, 'AREA', (0.3, 0.6, h - 0.05), (0.3, 0.6, 0), 320, velikost=(5.0, 4.5), stin=False, barva=(1, 0.98, 0.95))
    svetlo('jidelna_linka', kol, rodic, 'AREA', (0.4, 0.6, 2.7), (0.2, 2.45, 0.9), 160, velikost=(3.5, 1.0))
    # doplňkové světlo zepředu na zadní stěnu, ať je bílá bílá
    svetlo('jidelna_doplnek', kol, rodic, 'AREA', (0.5, y0 + 0.2, 2.3), (0.3, y1, 1.2), 220, velikost=(4.5, 1.5), stin=False, barva=(1, 0.98, 0.95))
def postav_kuchyni(kol, rodic, M):
    """Kuchyně FNUSA: nerezové pulty, váha, regály a vozy s podnosy, dlažba růžová a šedá, bílý obklad."""
    x0, x1, y0, y1, h = -5.0, 5.0, -4.0, 5.0, 3.3
    okna = [(-2.6, 1.8, 1.6, 2.9), (0.0, 1.8, 1.6, 2.9), (2.6, 1.8, 1.6, 2.9)]
    mistnost(kol, rodic, x0, x1, y0, y1, h, M, M['dlazba_kuchyne'], okna, steny=('L', 'P', 'V'), stena_mat=M['stena'])
    kvadr('obklad_zadni', (x1 - x0, 0.01, 1.55), ((x0 + x1) / 2, y1 - 0.005, 0.775), M['obklad_x'], kol, rodic)
    kvadr('obklad_levy', (0.01, y1 - y0, 2.0), (x0 + 0.005, (y0 + y1) / 2, 1.0), M['obklad_y'], kol, rodic)
    kvadr('obklad_pravy', (0.01, y1 - y0, 2.0), (x1 - 0.005, (y0 + y1) / 2, 1.0), M['obklad_y'], kol, rodic)
    # pulty podél zadní stěny
    nerez_stul('kuchyne_pult_1', kol, rodic, (-2.2, y1 - 0.4, 0), 0, M, delka=2.4, hloubka=0.75)
    nerez_stul('kuchyne_pult_2', kol, rodic, (0.6, y1 - 0.4, 0), 0, M, delka=2.0, hloubka=0.75)
    # varný kotel
    kv = skupina('kotel', kol, rodic, (2.9, y1 - 0.55, 0))
    kvadr('kotel_telo', (1.1, 0.85, 0.85), (0, 0, 0.47), M['nerez'], kol, kv, zkoseni=0.02)
    kvadr('kotel_vana', (0.9, 0.65, 0.12), (0, -0.02, 0.93), M['nerez_mat'], kol, kv, zkoseni=0.03)
    kvadr('kotel_sloupek', (0.18, 0.2, 1.05), (0.7, 0.2, 0.52), M['nerez'], kol, kv, zkoseni=0.02)
    # digestoř nad pulty
    kvadr('digestor', (5.6, 1.1, 0.5), (0.2, y1 - 0.6, h - 0.25), M['digestor'], kol, rodic, zkoseni=0.02)
    # váha na pultu, podnos se zbytky vedle
    vaha_s_kbelikem(kol, rodic, (0.95, y1 - 0.45, 0.9), 0, M, kbelik=False)
    miska(kol, rodic, (0.95, y1 - 0.43, 0.9 + 0.095), M, plna=0.7)
    podnos('kuchyne_podnos', kol, rodic, (0.25, y1 - 0.45, 0.9), 0, M, stav='plny', seed=6)
    # regály a vozy s podnosy vpravo vpředu
    for i, x in enumerate((1.9, 2.6, 3.3)):
        regal_s_podnosy(kol, rodic, (x, 1.7, 0), 0, M, pater=9)
    vozik(kol, rodic, (0.75, 2.1, 0), -28, M, otevreny=True, pater=5, dvere=False)
    vozik(kol, rodic, (4.2, 0.5, 0), 250, M, otevreny=False)
    # svítidla a světlo
    for x in (-2.5, 0.0, 2.5):
        for y in (-1.5, 1.5):
            kvadr('kuchyne_svitidlo', (0.25, 1.5, 0.06), (x, y, h - 0.03), M['bila'], kol, rodic, zkoseni=0.01)
    svetlo('kuchyne_strop', kol, rodic, 'AREA', (0, 0.5, h - 0.1), (0, 0.5, 0), 900, velikost=(8, 7), stin=False, barva=(1, 0.99, 0.97))
    svetlo('kuchyne_okna', kol, rodic, 'AREA', (0, y1 + 0.05, 2.25), (0, 0, 0.8), 700, velikost=(7.0, 1.3), barva=(0.95, 0.97, 1.0))
    svetlo('kuchyne_slunce', kol, rodic, 'SUN', (0, 6, 8), (1.0, 0, 0), 1.4, uhel=14, barva=(1.0, 0.97, 0.92))


def postav_predmety(kol, rodic, M):
    """Samostatné předměty pro export do .glb (stojí vedle sebe mimo místa)."""
    podnos('Podnos_plny', kol, rodic, (0, 0, 0), 0, M, stav='plny', seed=1)
    podnos('Podnos_zbytky', kol, rodic, (0.6, 0, 0), 0, M, stav='zbytky', seed=2)
    podnos('Podnos_prikryty', kol, rodic, (1.2, 0, 0), 0, M, stav='prikryty', seed=3)
    tg = skupina('Talir_plny', kol, rodic, (0, 0.6, 0))
    talir(kol, tg, (0, 0, 0), M)
    jidlo(kol, tg, M, 'plny', 1)
    tz = skupina('Talir_zbytky', kol, rodic, (0.4, 0.6, 0))
    talir(kol, tz, (0, 0, 0), M)
    jidlo(kol, tz, M, 'zbytky', 2)
    mg = miska(kol, rodic, (0.8, 0.6, 0), M, plna=0.8)
    mg.name = 'Miska_polevka'
    pg = pribor(kol, rodic, (1.1, 0.6, 0), 0, M)
    pg.name = 'Pribor'
    lg = listek(kol, rodic, (1.4, 0.6, 0), 0, M)
    lg.name = 'Listek'
    vg = vaha_s_kbelikem(kol, rodic, (0, 1.3, 0), 0, M)
    vg.name = 'Vaha_s_kbelikem'
    kg = kamera_3d(kol, rodic, (0.6, 1.3, 0), M)
    kg.name = 'Kamera_3d'
    tb = tablet_na_stojanu(kol, rodic, (1.1, 1.3, 0), 0, M)
    tb.name = 'Tablet'
    vz = vozik(kol, rodic, (2.4, 0.6, 0), 0, M)
    vz.name = 'Vozik_s_podnosy'


# ---------------------------------------------------------------- záběry
# Souřadnice v rámci místa. Text slajdu leží vlevo (x < 860 px), hlavní věc vpravo.
ZABERY = {
    'jip-z-luzka': dict(misto='JIP_pokoj', loc=(0.52, -1.42, 1.42), cil=(0.05, 1.6, 0.8), lens=24, fstop=4.0, fokus=1.3,
                        podnos='podnos_obed', posun=(0.0, -0.18, 0.06), posun_cil=(0.25, 0.0, 0.0),
                        slajd='1 Představte si: pohled pacienta, celý oběd na stolku, okno'),
    'jip-podnos-zbytky': dict(misto='JIP_pokoj', loc=(0.5, -1.02, 1.78), cil=(0.7, -0.44, 0.98), lens=35, fstop=3.5, fokus=None,
                              podnos='podnos_pulka', posun=(-0.06, -0.12, 0.1), posun_cil=(0.0, 0.0, 0.0),
                              slajd='1–2 zbytky na podnosu (maso zůstalo, brambory napůl), karta ½'),
    'jip-pokoj': dict(misto='JIP_pokoj', loc=(-1.2, -3.0, 1.65), cil=(0.9, 1.0, 0.95), lens=22, fstop=0, fokus=None,
                      podnos='podnos_obed', posun=(0.0, -0.0, 0.0), posun_cil=(-0.4, 0.0, 0.0),
                      slajd='2–3 pokoj na JIP, celkový pohled (slajd 3 si ho ztmaví)'),
    'chodba-vozik': dict(misto='Chodba_vozik', loc=(-0.55, -2.6, 1.5), cil=(0.22, 1.4, 0.95), lens=26, fstop=0, fokus=None,
                         posun=(-0.1, -0.35, 0.0), posun_cil=(0.0, 0.0, 0.0),
                         slajd='4 cesta podnosu: vozík s přikrytými podnosy'),
    'jidelna-stanice': dict(misto='Jidelna_stanice', loc=(1.9, -1.6, 1.85), cil=(-0.75, 2.5, 0.85), lens=22, fstop=0, fokus=None,
                            linka_t=3.6, posun=(-0.2, -0.3, 0.05), posun_cil=(0.0, 0.0, 0.0),
                            slajd='4 a Z1 linka v jídelně: vozík, stanice s kamerou, stůl, koš na váze'),
    'stanice-detail': dict(misto='Jidelna_stanice', loc=(-1.05, 1.45, 1.62), cil=(-0.25, 2.65, 1.12), lens=29, fstop=4.0, fokus=None,
                           linka_t=3.9, posun=(-0.12, -0.15, 0.05), posun_cil=(0.0, 0.0, 0.0),
                           slajd='7–8 a Z1 stanice: brána s 3D kamerou a čtečkou, odkrytý talíř, hromádka víček'),
    'kuchyne': dict(misto='Kuchyne', loc=(-0.6, -1.6, 1.55), cil=(2.5, 1.8, 1.0), lens=28, fstop=0, fokus=None,
                    posun=(-0.3, -0.2, 0.0), posun_cil=(0.0, 0.0, 0.0),
                    slajd='6 kuchyně vidí, co se vrací; 9 škálování'),
}

MISTA = {
    'JIP_pokoj': (postav_jip, (0, 0, 0)),
    'Chodba_vozik': (postav_chodbu, (40, 0, 0)),
    'Jidelna_stanice': (postav_jidelnu, (80, 0, 0)),
    'Kuchyne': (postav_kuchyni, (120, 0, 0)),
}


def postav_svet():
    # prázdná scéna
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    M = materialy()
    hlavni = kolekce('Svet_Dosyta')
    koreny = {}
    for nazev, (fce, off) in MISTA.items():
        k = kolekce(nazev, hlavni)
        r = skupina(nazev, k, None, off)
        fce(k, r, M)
        koreny[nazev] = (k, r)
    k = kolekce('Budova_venku', hlavni)
    r = skupina('Budova_venku', k, None, MISTA['JIP_pokoj'][1])
    postav_budovu(k, r, M)
    koreny['Budova_venku'] = (k, r)
    k = kolekce('Predmety', hlavni)
    r = skupina('Predmety', k, None, (0, 0, -50))
    postav_predmety(k, r, M)
    koreny['Predmety'] = (k, r)
    pridej_ao()
    return koreny


def nastav_pozadi(sila=0.25, nebe=1.6, barva_nebe='#f4f7f9'):
    w = bpy.data.worlds.get('Svet') or bpy.data.worlds.new('Svet')
    try:
        w.use_nodes = True
    except Exception:
        pass
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    lp = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    b_svetlo = nt.nodes.new('ShaderNodeBackground')
    b_svetlo.inputs['Color'].default_value = lin('#e9eef3')
    b_svetlo.inputs['Strength'].default_value = sila
    b_kamera = nt.nodes.new('ShaderNodeBackground')
    b_kamera.inputs['Color'].default_value = lin(barva_nebe)
    b_kamera.inputs['Strength'].default_value = nebe
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs[0])
    nt.links.new(b_svetlo.outputs[0], mix.inputs[1])
    nt.links.new(b_kamera.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    bpy.context.scene.world = w


def nastav_render(args, vzorky):
    sc = bpy.context.scene
    polozky = [e.identifier for e in sc.render.bl_rna.properties['engine'].enum_items]
    if args.engine == 'EEVEE':
        sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in polozky else 'BLENDER_EEVEE'
        ee = sc.eevee
        ee.taa_render_samples = vzorky
        for a, v in (('use_raytracing', True), ('ray_tracing_method', 'SCREEN'), ('use_shadows', True),
                     ('shadow_ray_count', 2), ('shadow_step_count', 8), ('use_fast_gi', True),
                     ('fast_gi_method', 'GLOBAL_ILLUMINATION'), ('fast_gi_distance', 2.0), ('fast_gi_resolution', '2'),
                     ('use_gtao', True), ('gtao_distance', 0.6)):
            try:
                setattr(ee, a, v)
            except Exception:
                pass
        try:
            ee.ray_tracing_options.resolution_scale = '2'
            ee.ray_tracing_options.use_denoise = True
        except Exception:
            pass
    else:
        sc.render.engine = 'CYCLES'
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            for typ in ('METAL', 'OPTIX', 'CUDA', 'HIP'):
                try:
                    prefs.compute_device_type = typ
                    prefs.get_devices()
                    if any(d.type == typ for d in prefs.devices):
                        for d in prefs.devices:
                            d.use = True
                        sc.cycles.device = 'GPU'
                        break
                except Exception:
                    continue
        except Exception:
            pass
        sc.cycles.samples = vzorky
        sc.cycles.use_denoising = True
    w, h = [int(x) for x in args.rozliseni.lower().split('x')]
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = args.procenta
    sc.render.fps = 30
    sc.render.film_transparent = False
    try:
        sc.view_settings.view_transform = 'AgX'
    except Exception:
        pass
    for look in ('AgX - Medium High Contrast', 'Medium High Contrast', 'AgX - Base Contrast', 'None'):
        try:
            sc.view_settings.look = look
            break
        except Exception:
            continue
    sc.view_settings.exposure = -0.25
    print('[svet] vzhled', sc.view_settings.view_transform, sc.view_settings.look)
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 85


def pridej_ao(vzdalenost=0.35, minimum=0.5):
    """Jemné kontaktní stíny: základní barvu každého materiálu ztmaví podle okolní zákrytu (uzel Ambient Occlusion)."""
    for m in bpy.data.materials:
        if not m.node_tree or m.get('ao') or 'zaklad' not in m.keys():
            continue
        nt = m.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf is None or bsdf.inputs['Emission Strength'].default_value > 0:
            continue
        vstup = bsdf.inputs['Base Color']
        if vstup.is_linked:
            zdroj = vstup.links[0].from_socket
        else:
            rgb = nt.nodes.new('ShaderNodeRGB')
            rgb.outputs[0].default_value = vstup.default_value
            zdroj = rgb.outputs[0]
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
        ao.inputs['Distance'].default_value = vzdalenost
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['To Min'].default_value = minimum
        mr.inputs['To Max'].default_value = 1.0
        nt.links.new(ao.outputs['AO'], mr.inputs['Value'])
        sc = nt.nodes.new('ShaderNodeVectorMath')
        sc.operation = 'SCALE'
        nt.links.new(zdroj, sc.inputs[0])
        nt.links.new(mr.outputs['Result'], sc.inputs['Scale'])
        nt.links.new(sc.outputs['Vector'], vstup)
        m['ao'] = 1


def kamera_obj():
    cd = bpy.data.cameras.get('Kamera_zaber') or bpy.data.cameras.new('Kamera_zaber')
    ob = bpy.data.objects.get('Kamera_zaber')
    if ob is None:
        ob = bpy.data.objects.new('Kamera_zaber', cd)
        bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    ob.rotation_mode = 'QUATERNION'
    return ob


def umisti_kameru(ob, loc, cil):
    loc, cil = Vector(loc), Vector(cil)
    ob.location = loc
    ob.rotation_quaternion = (cil - loc).to_track_quat('-Z', 'Y')


PODNOSY_JIP = ('podnos_obed', 'podnos_zbytky', 'podnos_pulka', 'podnos_cisty')


def ukaz_podnos(jmeno):
    """Na stolku u lůžka nechá jen jeden podnos, ostatní odsune pod podlahu."""
    for jm in PODNOSY_JIP:
        g = bpy.data.objects.get(jm)
        if g is None or 'loc0' not in g.keys():
            continue
        l0 = Vector(g['loc0'])
        g.location = l0 if jm == (jmeno or 'podnos_obed') else l0 + Vector((0, 0, -60))


def priprav_zaber(nazev, koreny):
    z = ZABERY[nazev]
    for m, (k, _) in koreny.items():
        k.hide_render = (m != z['misto'])
    off = Vector(MISTA[z['misto']][1])
    # skryj podnosy, které do záběru nepatří (oběd vs. zbytky na stejném stolku)
    ukaz_podnos(z.get('podnos'))
    if LINKA and 'linka_t' in z:
        linka_stav(z['linka_t'])
    cam = kamera_obj()
    cd = cam.data
    cd.lens = z['lens']
    cd.sensor_width = 36
    loc = off + Vector(z['loc'])
    cil = off + Vector(z['cil'])
    if z['fstop']:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = z['fstop']
        cd.dof.focus_distance = z['fokus'] or (cil - loc).length
    else:
        cd.dof.use_dof = False
    umisti_kameru(cam, loc, cil)
    return cam, loc, cil, z


def render_foto(nazev, koreny, args):
    sc = bpy.context.scene
    cam, loc, cil, z = priprav_zaber(nazev, koreny)
    cam.animation_data_clear()
    umisti_kameru(cam, loc, cil)
    os.makedirs(args.vystup, exist_ok=True)
    cesta = os.path.join(args.vystup, 'svet-%s.jpg' % nazev)
    sc.render.filepath = cesta
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('[svet] %s  %.1f s  %d kB' % (cesta, time.time() - t, os.path.getsize(cesta) // 1024))
    if args.nahledy:
        nd = os.path.join(TU, 'nahledy')
        os.makedirs(nd, exist_ok=True)
        img = bpy.data.images.load(cesta)
        img.scale(960, 540)
        img.filepath_raw = os.path.join(nd, '%s.jpg' % nazev)
        img.file_format = 'JPEG'
        try:
            img.save(quality=85)
        except TypeError:
            img.save()
        bpy.data.images.remove(img)


def ease(t):
    """Měkký rozjezd a dlouhé dojetí (pomalý pohyb, který se usadí)."""
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3 if t > 0 else 0.0


def render_video(nazev, koreny, args):
    sc = bpy.context.scene
    cam, loc, cil, z = priprav_zaber(nazev, koreny)
    pohyb_snimku, klid_snimku = 120, 15
    start_loc = loc + Vector(z['posun'])
    start_cil = cil + Vector(z['posun_cil'])
    cam.animation_data_clear()
    for f in range(1, pohyb_snimku + klid_snimku + 1):
        t = ease((f - 1) / (pohyb_snimku - 1))
        l = start_loc.lerp(loc, t)
        c = start_cil.lerp(cil, t)
        umisti_kameru(cam, l, c)
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
    sc.frame_start, sc.frame_end = 1, pohyb_snimku + klid_snimku
    adr = args.snimky or os.path.join(tempfile.gettempdir(), 'dosyta-svet-snimky')
    adr = os.path.join(adr, nazev)
    shutil.rmtree(adr, ignore_errors=True)
    os.makedirs(adr, exist_ok=True)
    sc.render.filepath = os.path.join(adr, 'f_####')
    sc.render.image_settings.quality = 94
    t = time.time()
    bpy.ops.render.render(animation=True)
    sc.render.image_settings.quality = 85
    print('[svet] snímky %s  %.1f s' % (nazev, time.time() - t))
    ff = shutil.which('ffmpeg') or ('/opt/homebrew/bin/ffmpeg' if os.path.exists('/opt/homebrew/bin/ffmpeg') else None)
    cesta = os.path.join(args.vystup, 'svet-%s.mp4' % nazev)
    if not ff:
        print('[svet] ffmpeg nenalezen, snímky zůstaly v', adr)
        return
    cmd = [ff, '-y', '-loglevel', 'error', '-framerate', '30', '-i', os.path.join(adr, 'f_%04d.jpg'),
           '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', cesta]
    subprocess.run(cmd, check=True)
    print('[svet] %s  %d kB' % (cesta, os.path.getsize(cesta) // 1024))
    cam.animation_data_clear()
    sc.frame_set(1)


def export_glb(koreny):
    """Export míst a předmětů do .glb (three.js i Blender 4.5). Procedurální textury se nahradí základní barvou."""
    vystup = os.path.join(TU, 'modely')
    os.makedirs(vystup, exist_ok=True)
    for m in bpy.data.materials:
        if 'zaklad' in m.keys() and m.node_tree:
            bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf and bsdf.inputs['Base Color'].is_linked:
                for l in list(bsdf.inputs['Base Color'].links):
                    m.node_tree.links.remove(l)
                bsdf.inputs['Base Color'].default_value = lin(m['zaklad'])
    for k, _ in koreny.values():
        k.hide_render = False
    def vyber_a_export(koren, soubor, vynechat=()):
        bpy.context.view_layer.update()
        for ob in bpy.data.objects:
            try:
                ob.select_set(False)
            except RuntimeError:
                pass
        puvodni = koren.location.copy()
        koren.location = (0, 0, 0)
        koren.select_set(True)
        for d in koren.children_recursive:
            d.select_set(True)
        # na stolku u lůžka do .glb jen jeden podnos (ostatní varianty se jinak překrývají)
        for jm in vynechat:
            g = bpy.data.objects.get(jm)
            if g:
                g.select_set(False)
                for d in g.children_recursive:
                    d.select_set(False)
        bpy.context.view_layer.update()
        kw = dict(filepath=soubor, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
        for extra in (dict(export_cameras=False, export_lights=False), {}):
            try:
                bpy.ops.export_scene.gltf(**kw, **extra)
                break
            except TypeError:
                continue
        koren.location = puvodni
        print('[svet] glb %s  %d kB' % (soubor, os.path.getsize(soubor) // 1024))
    for nazev in MISTA:
        vyber_a_export(koreny[nazev][1], os.path.join(vystup, '%s.glb' % nazev),
                       vynechat=[j for j in PODNOSY_JIP if j != 'podnos_obed'] if nazev == 'JIP_pokoj' else ())
    for ob in koreny['Predmety'][1].children:
        vyber_a_export(ob, os.path.join(vystup, '%s.glb' % ob.name))


def export_stanice(cesta):
    """Linka v jídelně bez místnosti pro aplikaci (three.js GLTFLoader, bez Draco). Metry, osa Y nahoru,
    počátek na zemi uprostřed linky. Stav jako ve 2,25 s animace: podnos s víkem stojí v průjezdu pod kamerou.
    Pojmenované uzly: vozik, podnosy_vozik, stanice, kamera, ctecka, vicka, kos_papir, stul, podnos, vicko, listek, talir,
    zbytky, sterka, kos, vaha, vaha_displej (segmenty číslic jsou v něm se škálou 0)."""
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    M = materialy()
    k = kolekce('Linka')
    r = skupina('linka', k)
    postav_linku(k, r, M)
    linka_stav(2.25)
    bpy.context.view_layer.update()
    for ob in k.all_objects:
        ob.select_set(True)
    os.makedirs(os.path.dirname(cesta), exist_ok=True)
    kw = dict(filepath=cesta, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    try:
        bpy.ops.export_scene.gltf(**kw, export_cameras=False, export_lights=False)
    except TypeError:
        bpy.ops.export_scene.gltf(**kw)
    chci = ('vozik', 'podnosy_vozik', 'stanice', 'kamera', 'ctecka', 'vicka', 'kos_papir', 'stul', 'podnos', 'vicko', 'zbytky',
            'kos', 'vaha', 'vaha_displej', 'sterka')
    chybi = [j for j in chci if bpy.data.objects.get(j) is None]
    print('[svet] stanice %s  %d kB  chybí uzly: %s' % (cesta, os.path.getsize(cesta) // 1024, ', '.join(chybi) or 'žádné'))


def smoother(t):
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)


def faze(t, a, b):
    return smoother((t - a) / (b - a))


def anim_uvod(t):
    """Slajd 1: otevření očí na JIP. Z porcelánové bílé se zaostří okno se žaluziemi,
    pohled sklouzne dolů na stolek s obědem (maso celé, brambory napůl) a pomalu najede na talíř."""
    P0, P1 = Vector((0.5, -1.47, 1.43)), Vector((0.64, -1.0, 1.31))
    okno = Vector((-0.35, 3.0, 1.85))
    cil_talir = Vector((0.71, -0.46, 0.95))   # kousek vlevo od talíře, aby talíř seděl vpravo
    f_pohled = faze(t, 1.2, 4.7)
    f_jizda = faze(t, 2.4, 6.5)
    loc = P0.lerp(P1, f_jizda)
    cil = okno.lerp(cil_talir, f_pohled)
    talir = Vector((0.816, -0.515, 0.99))
    ostre = (okno - loc).length * (1 - f_pohled) + (talir - loc).length * f_pohled
    f_ostr = faze(t, 0.15, 2.0)
    return dict(loc=loc, cil=cil, lens=24 + 4 * f_jizda,
                focus=0.18 + (ostre - 0.18) * f_ostr, fstop=0.55 + (2.8 - 0.55) * f_ostr)


def hermite(klice, kanal):
    """Hladká křivka přes klíče (časy v s): Catmull-Rom tečny, v extrémech a u držených klíčů nulová (bez překmitu)."""
    casy = [k['t'] for k in klice]
    p = [k[kanal] for k in klice]
    n = len(klice)
    m = [0.0] * n
    for i in range(1, n - 1):
        if klice[i].get('drz'):
            continue
        d0 = (p[i] - p[i - 1]) / (casy[i] - casy[i - 1])
        d1 = (p[i + 1] - p[i]) / (casy[i + 1] - casy[i])
        if d0 * d1 <= 0:
            continue
        mm = (p[i + 1] - p[i - 1]) / (casy[i + 1] - casy[i - 1])
        lim = 3 * min(abs(d0), abs(d1))
        m[i] = max(-lim, min(lim, mm))

    def f(t):
        if t <= casy[0]:
            return p[0]
        if t >= casy[-1]:
            return p[-1]
        i = max(j for j in range(n - 1) if casy[j] <= t)
        h = casy[i + 1] - casy[i]
        u = (t - casy[i]) / h
        return ((2 * u ** 3 - 3 * u ** 2 + 1) * p[i] + (u ** 3 - 2 * u ** 2 + u) * h * m[i] +
                (-2 * u ** 3 + 3 * u ** 2) * p[i + 1] + (u ** 3 - u ** 2) * h * m[i + 1])
    return f


def _kl(t, x, y, z, yaw, pitch, lens, fstop, focus, drz=False):
    # expozice: uvnitř jako úvod, venku o kus světlejší (bílá fasáda a nebe na nadpis)
    return dict(t=t, x=x, y=y, z=z, yaw=yaw, pitch=pitch, lens=lens, fstop=fstop, focus=focus, drz=drz,
                expozice=-0.2 if y < 3.0 else 0.0)


KLICE_KONEC = [
    # stejný pohled z lůžka jako konec úvodu, talíř snědený do čista
    _kl(0.0, 0.64, -1.0, 1.31, -7.4, -33.4, 28, 2.8, 0.6, drz=True),
    _kl(1.2, 0.64, -1.0, 1.31, -7.4, -33.4, 28, 2.8, 0.6, drz=True),
    # zvednout se a otočit čelem do pokoje, zády k oknu
    _kl(2.3, 0.95, 0.5, 1.6, 90.0, -12.0, 24, 6.0, 2.5),
    _kl(3.3, 1.45, 2.3, 1.45, 185.0, -10.0, 24, 8.0, 3.0),
    # pozpátku ven spodní tabulkou pravého okna, pokoj zůstane v rámu okna
    _kl(4.1, 1.47, 3.6, 1.2, 182.0, -4.0, 24, 11.0, 5.0),
    # oddálit, vystoupat a stočit se, budova zůstane vpravo, vlevo klidné světlé nebe
    _kl(5.6, -2.5, 10.5, 3.2, 196.0, -6.0, 24, 11.0, 12.0),
    _kl(7.4, -13.0, 22.0, 6.5, 234.0, -8.0, 26, 11.0, 24.0, drz=True),
    _kl(8.0, -13.0, 22.0, 6.5, 234.0, -8.0, 26, 11.0, 24.0, drz=True),
]
_KRIVKY_KONEC = {}


def anim_konec(t):
    """Slajd 10: stejný pohled z lůžka, talíř do čista, teplejší světlo. Pak kamera vyletí oknem ven
    a otočí se na budovu nemocnice, v oknech stejné pokoje s podnosy. Nahoře vpravo zůstane nebe na nadpis."""
    if not _KRIVKY_KONEC:
        for kanal in ('x', 'y', 'z', 'yaw', 'pitch', 'lens', 'fstop', 'focus', 'expozice'):
            _KRIVKY_KONEC[kanal] = hermite(KLICE_KONEC, kanal)
    v = {k: f(t) for k, f in _KRIVKY_KONEC.items()}
    rot = Euler((math.radians(90 + v['pitch']), 0, math.radians(v['yaw'])), 'XYZ').to_quaternion()
    return dict(loc=Vector((v['x'], v['y'], v['z'])), rot=rot, lens=v['lens'], focus=v['focus'], fstop=v['fstop'], expozice=v['expozice'])


def teple_svetlo():
    """Závěr: teplejší, nižší slunce zprava zepředu, teplejší světlo oken, světlejší okolí venku."""
    for ob in bpy.data.objects:
        if ob.type != 'LIGHT' or not ob.name.startswith(('slunce_jip', 'okno_svetlo', 'strop_jip', 'doplnek_jip')):
            continue
        if ob.name.startswith('slunce_jip'):
            ob.data.color = (1.0, 0.86, 0.7)
            ob.data.energy = 5.0
            ob.data.angle = math.radians(4)
            ob.rotation_quaternion = Vector((-0.6, -0.6, -0.5)).to_track_quat('-Z', 'Y')
        else:
            ob.data.color = (1.0, 0.92, 0.82)
    nastav_pozadi(0.8, nebe=2.1, barva_nebe='#ece9e3')
    # vnější strana stěny s okny jako zbytek fasády (čistě bílá)
    fas = MAT.get('fasada')
    for ob in bpy.data.objects:
        if fas and ob.type == 'MESH' and ob.name.startswith('stena_zadni') and ob.parent and ob.parent.name == 'JIP_pokoj':
            ob.data.materials[0] = fas


def anim_stanice(t):
    """Slajd 8: kamera zepředu zprava pomalu obkrouží linku. Vozík je nejdál vlevo od středu, koš na váze vpravo vpředu,
    levá třetina obrazu zůstává klidná (stěna a okno)."""
    f = faze(t, 0.0, 9.0)
    loc = Vector((2.55, -1.8, 2.05)).lerp(Vector((2.2, -2.3, 2.0)), f)
    cil = Vector((-0.3, 0.15, 0.72)).lerp(Vector((-0.1, 0.15, 0.74)), f)
    k = Vector(L_KOREN)
    return dict(loc=k + loc, cil=k + cil, lens=23 + 1.0 * f, focus=(cil - loc).length, fstop=8.0)


def _uklid_linky():
    for kl in ('podnos', 'talir', 'zbytky', 'listek', 'sterka', 'led', 'kos_obsah', 'ustaleno'):
        if LINKA.get(kl):
            LINKA[kl].animation_data_clear()
    for ob in LINKA.get('postava', {}).values():
        ob.animation_data_clear()
    for c in LINKA.get('carky', []):
        c.animation_data_clear()
    for d in LINKA.get('segmenty', []):
        for ob in d.values():
            ob.animation_data_clear()
    linka_stav(0.0)


def anim_stanice_detail(t):
    """Slajd 8: pomalý oblouk kolem brány stanice a koše na váze. Brána s 3D kamerou a čtečkou vlevo od středu,
    displej váhy vpravo, levá třetina klidná."""
    f = faze(t, 0.0, 5.0)
    loc = Vector((2.5, -0.6, 1.9)).lerp(Vector((2.3, -1.3, 1.78)), f)
    cil = Vector((-0.3, 0.5, 1.1)).lerp(Vector((-0.35, 0.38, 1.08)), f)
    k = Vector(L_KOREN)
    return dict(loc=k + loc, cil=k + cil, lens=27, focus=(cil - loc).length, fstop=8.0)


def priprava_detail():
    """Statický stav linky pro detail: podnos pod kamerou s čárkovaným obrysem, displej ukazuje 108 a ustáleno, bez figuríny."""
    linka_stav(4.2)
    ukaz_cislo(108)
    LINKA['ustaleno'].scale = (1, 1, 1)
    for ob in LINKA['postava'].values():
        ob.location.z -= 50


def body_detail():
    L = LINKA
    stred_podnosu = L['podnos'].matrix_world @ Vector((0, 0, 0.02))
    return {'kamera': _svet(L, 'kamera'), 'vaha_displej': L['displej'].matrix_world.translation.copy(),
            'ctecka': _svet(L, 'ctecka'), 'podnos': stred_podnosu}


def _svet(L, jmeno):
    for ob in L['podnos'].parent.children_recursive:
        if ob.name.split('.')[0] == jmeno:
            return ob.matrix_world.translation.copy()
    return Vector((0, 0, 0))


ANIMACE = {
    'uvod': dict(misto='JIP_pokoj', podnos='podnos_pulka', sekundy=7.0, fce=anim_uvod, prolnuti=1.1, zacatek=True,
                 slajd='1 Představte si (obří ½ vlevo)'),
    'konec': dict(misto='JIP_pokoj', podnos='podnos_cisty', sekundy=8.0, fce=anim_konec, navic=('Budova_venku',),
                  priprava=teple_svetlo, slajd='10 Snědl půlku? Teď to víme. (nadpis vpravo nahoře)'),
    'stanice-detail': dict(misto='Jidelna_stanice', sekundy=5.5, fce=anim_stanice_detail, priprava=priprava_detail, body=body_detail,
                           slajd='8 Kamera, váha, paměť (štítky podle svet-stanice-detail.json)'),
    'stanice': dict(misto='Jidelna_stanice', sekundy=9.0, fce=anim_stanice, objekty=lambda t, f: linka_stav(t, f), uklid=_uklid_linky,
                    slajd='8 Jak to děláme (levá třetina klidná)'),
}


def render_animace(nazev, koreny, args):
    a = ANIMACE[nazev]
    sc = bpy.context.scene
    for m, (k, _) in koreny.items():
        k.hide_render = not (m == a['misto'] or m in a.get('navic', ()))
    off = Vector(MISTA[a['misto']][1])
    ukaz_podnos(a.get('podnos'))
    if a.get('priprava'):
        a['priprava']()
    cam = kamera_obj()
    cd = cam.data
    cd.sensor_width = 36
    cd.dof.use_dof = True
    cam.animation_data_clear()
    cd.animation_data_clear()
    n = int(round(a['sekundy'] * 30))
    for f in range(1, n + 1):
        st = a['fce']((f - 1) / 30.0)
        if 'rot' in st:
            cam.location = off + st['loc']
            cam.rotation_quaternion = st['rot']
        else:
            umisti_kameru(cam, off + st['loc'], off + st['cil'])
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
        cd.lens = st['lens']
        cd.keyframe_insert('lens', frame=f)
        cd.dof.focus_distance = st['focus']
        cd.dof.keyframe_insert('focus_distance', frame=f)
        cd.dof.aperture_fstop = st['fstop']
        cd.dof.keyframe_insert('aperture_fstop', frame=f)
        if 'expozice' in st:
            sc.view_settings.exposure = st['expozice']
            sc.view_settings.keyframe_insert('exposure', frame=f)
        if a.get('objekty'):
            a['objekty']((f - 1) / 30.0, f)
    sc.frame_start, sc.frame_end = 1, n
    os.makedirs(args.vystup, exist_ok=True)
    if args.jen_snimky:
        for f in [int(x) for x in args.jen_snimky.split(',')]:
            sc.frame_set(f)
            sc.render.filepath = os.path.join(args.vystup, 'svet-%s-%04d.jpg' % (nazev, f))
            bpy.ops.render.render(write_still=True)
        if a.get('body'):
            from bpy_extras.object_utils import world_to_camera_view
            sc.frame_set(n)
            bpy.context.view_layer.update()
            print('[svet] body', {jm: [int(round(world_to_camera_view(sc, cam, b).x * 1920)), int(round((1 - world_to_camera_view(sc, cam, b).y) * 1080))]
                                  for jm, b in a['body']().items()})
        return
    adr = os.path.join(args.snimky or os.path.join(tempfile.gettempdir(), 'dosyta-svet-snimky'), nazev)
    shutil.rmtree(adr, ignore_errors=True)
    os.makedirs(adr, exist_ok=True)
    sc.render.filepath = os.path.join(adr, 'f_####')
    sc.render.image_settings.quality = 95
    t0 = time.time()
    bpy.ops.render.render(animation=True)
    sc.render.image_settings.quality = 85
    print('[svet] snímky %s  %d  %.1f s' % (nazev, n, time.time() - t0))
    ff = shutil.which('ffmpeg') or ('/opt/homebrew/bin/ffmpeg' if os.path.exists('/opt/homebrew/bin/ffmpeg') else None)
    if not ff:
        print('[svet] ffmpeg nenalezen, snímky zůstaly v', adr)
        return
    video = os.path.join(args.vystup, 'svet-%s.mp4' % nazev)
    # snímky z JPEG jsou v plném rozsahu (yuvj420p), pro prohlížeče převést na běžné yuv420p
    filtr = 'scale=out_range=tv,format=yuv420p'
    if a.get('prolnuti'):
        filtr = 'fade=t=in:st=0:d=%.2f:color=0xF6F2EA,' % a['prolnuti'] + filtr
    vf = ['-vf', filtr, '-color_range', 'tv']
    subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', '30', '-i', os.path.join(adr, 'f_%04d.jpg')] + vf +
                   ['-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', video], check=True)
    # poslední snímek = fotka záběru, k úvodu i první snímek (po prolnutí)
    subprocess.run([ff, '-y', '-loglevel', 'error', '-i', os.path.join(adr, 'f_%04d.jpg' % n), '-q:v', '3',
                    os.path.join(args.vystup, 'svet-%s.jpg' % nazev)], check=True)
    if a.get('zacatek'):
        subprocess.run([ff, '-y', '-loglevel', 'error', '-i', video, '-vf', 'select=eq(n\\,0)', '-vframes', '1', '-q:v', '3',
                        os.path.join(args.vystup, 'svet-%s-zacatek.jpg' % nazev)], check=True)
    if a.get('body'):
        import json
        from bpy_extras.object_utils import world_to_camera_view
        sc.frame_set(n)
        bpy.context.view_layer.update()
        vysl = {}
        for jm, bod in a['body']().items():
            pr = world_to_camera_view(sc, cam, bod)
            vysl[jm] = [int(round(pr.x * 1920)), int(round((1 - pr.y) * 1080))]
        with open(os.path.join(args.vystup, 'svet-%s.json' % nazev), 'w') as fj:
            json.dump(vysl, fj)
        print('[svet] body', vysl)
    for soubor in sorted(os.listdir(args.vystup)):
        if soubor.startswith('svet-%s' % nazev):
            print('[svet] %s  %d kB' % (soubor, os.path.getsize(os.path.join(args.vystup, soubor)) // 1024))
    cam.animation_data_clear()
    cd.animation_data_clear()
    sc.animation_data_clear()
    if a.get('uklid'):
        a['uklid']()


# ---------------------------------------------------------------- hlavní obrázky pro slajdy 8–9 (Cycles)
def _cista_scena():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    MAT.clear()
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)


def _cycles(w, h, vzorky, pruhledne=True):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for typ in ('METAL', 'OPTIX', 'CUDA', 'HIP'):
            try:
                prefs.compute_device_type = typ
                prefs.get_devices()
                if any(d.type == typ for d in prefs.devices):
                    for d in prefs.devices:
                        d.use = True
                    sc.cycles.device = 'GPU'
                    break
            except Exception:
                continue
    except Exception:
        pass
    sc.cycles.samples = vzorky
    sc.cycles.use_denoising = True
    try:
        sc.cycles.use_adaptive_sampling = True
    except Exception:
        pass
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.film_transparent = pruhledne
    sc.view_settings.view_transform = 'AgX'
    for look in ('AgX - Medium High Contrast', 'Medium High Contrast', 'AgX - Base Contrast'):
        try:
            sc.view_settings.look = look
            break
        except Exception:
            continue
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    w_ = bpy.data.worlds.new('hero') if not bpy.data.worlds.get('hero') else bpy.data.worlds['hero']
    try:
        w_.use_nodes = True
    except Exception:
        pass
    bg = w_.node_tree.nodes.get('Background') or w_.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs['Color'].default_value = lin('#f4f1ec')
    bg.inputs['Strength'].default_value = 0.55
    sc.world = w_
    return sc


def _stinova_plocha(kol, velikost, z=0.0):
    ob = kvadr('stin', (velikost, velikost, 0.002), (0, 0, z - 0.001), material('stin', '#ffffff', 0.9), kol)
    ob.is_shadow_catcher = True
    return ob


def _px(sc, cam, bod):
    from bpy_extras.object_utils import world_to_camera_view
    p = world_to_camera_view(sc, cam, bod)
    return p.x * sc.render.resolution_x, (1 - p.y) * sc.render.resolution_y


def _obdelnik(sc, cam, obs):
    xs, ys = [], []
    for ob in obs:
        if ob.type != 'MESH':
            continue
        for c in ob.bound_box:
            x, y = _px(sc, cam, ob.matrix_world @ Vector(c))
            xs.append(x)
            ys.append(y)
    return [int(min(xs)), int(min(ys)), int(max(xs) - min(xs)), int(max(ys) - min(ys))]


def _kamera(nazev, kol, loc, cil, lens=50, orto=None):
    cd = bpy.data.cameras.new(nazev)
    cd.sensor_width = 36
    if orto:
        cd.type = 'ORTHO'
        cd.ortho_scale = orto
    else:
        cd.lens = lens
    cam = bpy.data.objects.new(nazev, cd)
    kol.objects.link(cam)
    cam.location = loc
    cam.rotation_mode = 'QUATERNION'
    smer = Vector(cil) - Vector(loc)
    cam.rotation_quaternion = smer.to_track_quat('-Z', 'Y')
    bpy.context.scene.camera = cam
    return cam


def hero_podnos(vystup, vzorky):
    _cista_scena()
    M = materialy()
    k = kolekce('Hero')
    pod = podnos('podnos', k, None, (0, 0, 0), 0, M, stav='obed_hero', seed=11)
    _stinova_plocha(k, 3.0)
    svetlo('klic', k, None, 'AREA', (-0.5, 0.45, 1.3), (0, 0, 0), 38, velikost=(0.9, 0.9))
    svetlo('vypln', k, None, 'AREA', (0.6, -0.5, 1.0), (0, 0, 0), 8, velikost=(1.2, 1.2), stin=False)
    sc = _cycles(2400, 1600, vzorky)
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.25
    cam = _kamera('kamera_shora', k, (0.0, 0.0, 2.0), (0.0, 0.0, 0.0), orto=0.66)
    bpy.context.view_layer.update()
    cesta = os.path.join(vystup, 'hero-podnos.png')
    sc.render.filepath = cesta
    bpy.ops.render.render(write_still=True)
    tal = next(o for o in pod.children_recursive if o.name.startswith('talir') and o.type == 'MESH')
    st = tal.matrix_world.translation
    cx, cy = _px(sc, cam, st)
    rx, _ = _px(sc, cam, st + Vector((0.131, 0, 0)))
    maso = [o for o in pod.children_recursive if o.name.startswith(('maso', 'stava'))]
    brambory = [o for o in pod.children_recursive if o.name.startswith('brambor')]
    listek_ = [o for o in pod.children_recursive if o.name.startswith('listek_papir')]
    data = {'talir': [int(cx), int(cy), int(rx - cx)], 'maso': _obdelnik(sc, cam, maso),
            'brambory': _obdelnik(sc, cam, brambory), 'listek': _obdelnik(sc, cam, listek_)}
    import json
    json.dump(data, open(os.path.join(vystup, 'hero-podnos.json'), 'w'))
    print('[svet] hero-podnos', data, os.path.getsize(cesta) // 1024, 'kB')


def _vypln_bilou(cesta, rohy):
    """Displej tabletu přesně #ffffff: vyplní čtyřúhelník v hotovém PNG (numpy)."""
    import numpy as np
    img = bpy.data.images.load(cesta)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    yy, xx = np.mgrid[0:h, 0:w]
    uvnitr = np.ones((h, w), dtype=bool)
    for i in range(4):
        x1, y1 = rohy[i]
        x2, y2 = rohy[(i + 1) % 4]
        uvnitr &= ((x2 - x1) * (yy - y1) - (y2 - y1) * (xx - x1)) >= 0
    if uvnitr.sum() < 10:   # opačné pořadí rohů
        uvnitr = np.ones((h, w), dtype=bool)
        for i in range(4):
            x1, y1 = rohy[i]
            x2, y2 = rohy[(i + 1) % 4]
            uvnitr &= ((x2 - x1) * (yy - y1) - (y2 - y1) * (xx - x1)) <= 0
    px[uvnitr] = (1.0, 1.0, 1.0, 1.0)
    img.pixels = px.ravel()
    img.filepath_raw = cesta
    img.file_format = 'PNG'
    img.save()


def hero_tablet(vystup, vzorky):
    _cista_scena()
    M = materialy()
    k = kolekce('Hero')
    g = skupina('tablet', k)
    valec('tablet_patka', 0.075, 0.012, (0, 0, 0), M['cerna'], k, g, seg=48, zaobleni=0.005)
    trubka('tablet_krk', (0, 0, 0.01), (0, 0.025, 0.16), 0.011, M['cerna'], k, g)
    t = skupina('tablet_deska', k, g, (0, 0.025, 0.22))
    t.rotation_euler = (math.radians(75), 0, 0)
    kvadr('tablet_ram', (0.262, 0.184, 0.009), (0, 0, 0), M['cerna'], k, t, zkoseni=0.009)
    obr = material('obrazovka_bila', '#ffffff', 1.0, lesk=0.0, emise=6.0)
    plocha = kvadr('tablet_plocha', (0.238, 0.16, 0.001), (0, 0, -0.0046), obr, k, t)
    _stinova_plocha(k, 2.0)
    svetlo('klic', k, None, 'AREA', (-0.6, -0.5, 0.9), (0, 0, 0.15), 14, velikost=(0.8, 0.8))
    svetlo('vypln', k, None, 'AREA', (0.6, -0.4, 0.5), (0, 0, 0.15), 4, velikost=(1.0, 1.0), stin=False)
    sc = _cycles(1600, 1200, vzorky)
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.25
    cam = _kamera('kamera_34', k, (0.34, -0.52, 0.42), (0.0, 0.02, 0.16), lens=47)
    bpy.context.view_layer.update()
    cesta = os.path.join(vystup, 'hero-tablet.png')
    sc.render.filepath = cesta
    bpy.ops.render.render(write_still=True)
    Mw = plocha.matrix_world
    rohy3 = [Mw @ Vector((x, y, -0.0005)) for x, y in ((-0.119, 0.08), (0.119, 0.08), (0.119, -0.08), (-0.119, -0.08))]
    rohy = [list(_px(sc, cam, r)) for r in rohy3]
    # pořadí LH, PH, PD, LD podle obrazu
    stred = [sum(r[0] for r in rohy) / 4, sum(r[1] for r in rohy) / 4]
    nahore = sorted([r for r in rohy if r[1] < stred[1]], key=lambda r: r[0])
    dole = sorted([r for r in rohy if r[1] >= stred[1]], key=lambda r: r[0])
    poradi = [nahore[0], nahore[1], dole[1], dole[0]]
    # bílá výplň displeje (souřadnice v obrázku zdola nahoru)
    _vypln_bilou(cesta, [(x, sc.render.resolution_y - 1 - y) for x, y in poradi])
    import json
    data = {'rohy': [[int(round(x)), int(round(y))] for x, y in poradi]}
    json.dump(data, open(os.path.join(vystup, 'hero-tablet.json'), 'w'))
    print('[svet] hero-tablet', data, os.path.getsize(cesta) // 1024, 'kB')


def hero_rez(vystup, vzorky):
    """Řez budovou: 5 pater, na každém oddělení s pokoji a jídelnou, v jídelně naše stanice na zelené podlaze."""
    _cista_scena()
    M = materialy()
    k = kolekce('Hero')
    bila = material('rez_bila', '#fbfaf7', 0.9)
    rez = material('rez_hrana', '#e9e4da', 0.9)
    zelena = material('rez_zelena', '#2f7a4c', 0.8)
    modra = M['potah']
    PATRA, VYSKA, DELKA, HLOUBKA = 5, 3.2, 26.0, 5.2
    stanice_body = []
    for j in range(PATRA):
        z = j * VYSKA
        kvadr('deska', (DELKA, HLOUBKA, 0.3), (DELKA / 2, HLOUBKA / 2, z - 0.15), rez, k)
        kvadr('zadni_stena', (DELKA, 0.2, VYSKA), (DELKA / 2, HLOUBKA + 0.1, z + VYSKA / 2), bila, k)
        for i in range(5):
            kvadr('okno', (1.6, 0.05, 1.3), (2.3 + i * 4.6, HLOUBKA - 0.01, z + 1.6), material('rez_okno', '#cfdbe6', 0.4), k)
        for xs in (0.0, DELKA):
            kvadr('stit', (0.25, HLOUBKA, VYSKA), (xs, HLOUBKA / 2, z + VYSKA / 2), rez, k)
        # chodba vpředu, pokoje vzadu: příčky
        x = 0.0
        for i in range(4):
            sirka = 4.6
            kvadr('pricka', (0.12, HLOUBKA - 0.6, VYSKA * 0.9), (x + sirka, 0.6 + (HLOUBKA - 0.6) / 2, z + VYSKA * 0.45), bila, k)
            for b in range(2):
                bx = x + 1.2 + b * 2.2
                kvadr('luzko_ram', (0.95, 2.0, 0.35), (bx, HLOUBKA - 1.4, z + 0.25), bila, k, zkoseni=0.06)
                kvadr('luzko_potah', (0.88, 1.9, 0.14), (bx, HLOUBKA - 1.4, z + 0.48), modra, k, zkoseni=0.06)
                kvadr('luzko_celo', (0.95, 0.08, 0.5), (bx, HLOUBKA - 0.38, z + 0.5), bila, k, zkoseni=0.03)
            kvadr('zidle', (0.45, 0.45, 0.45), (x + 3.9, 1.3, z + 0.23), M['zidle_zluta'], k, zkoseni=0.08)
            x += sirka
        # jídelna na konci patra se stanicí
        jx = x + 4.2
        kvadr('jidelna_podlaha', (3.0, 2.2, 0.02), (jx, 3.0, z + 0.01), zelena, k)
        stanice_body.append(Vector((jx - 0.45, 3.2, z + 1.2)))
        nerez_stul('stanice', k, None, (jx - 0.45, 3.2, z), 0, M, delka=0.7, hloubka=0.8, lem=False)
        for yy in (2.8, 3.6):
            trubka('brana', (jx - 0.45, yy, z + 0.9), (jx - 0.45, yy, z + 1.55), 0.03, M['nerez'], k)
        kvadr('brana_pricka', (0.08, 0.9, 0.07), (jx - 0.45, 3.2, z + 1.58), M['nerez'], k)
        kvadr('kamera', (0.16, 0.06, 0.05), (jx - 0.45, 3.2, z + 1.52), M['cerna'], k)
        nerez_stul('stul', k, None, (jx + 0.5, 3.2, z), 0, M, delka=0.9, hloubka=0.8)
        kvadr('vaha', (0.6, 0.6, 0.07), (jx + 1.25, 2.3, z + 0.035), M['nerez'], k)
        rotace('kos', [(0, 0), (0.2, 0), (0.24, 0.6), (0.245, 0.61)], M['kbelik'], k, (jx + 1.25, 2.3, z + 0.07), None, seg=32, tloustka=0.01)
        podnos('podnos', k, None, (jx - 0.45, 3.2, z + 0.9), 0, M, stav='zbytky', detail=False)
        stul_jidelna(k, None, (jx + 0.2, 1.2, z), 90, M)
    kvadr('strecha', (DELKA + 0.4, HLOUBKA + 0.4, 0.35), (DELKA / 2, HLOUBKA / 2, PATRA * VYSKA - 0.1), rez, k)
    _stinova_plocha(k, 120.0, z=-0.3)
    svetlo('slunce', k, None, 'SUN', (10, -20, 30), (12, 3, 0), 3.0, uhel=6)
    sc = _cycles(1920, 1080, vzorky)
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Strength'].default_value = 0.9
    cil = Vector((DELKA / 2 - 3.5, HLOUBKA / 2, PATRA * VYSKA / 2 - 0.6))
    smer = Vector((math.sin(math.radians(30)) * -1, -math.cos(math.radians(30)), math.tan(math.radians(20))))
    cam = _kamera('kamera_rez', k, cil - smer.normalized() * -60, cil, orto=44.0)
    cam.data.shift_x = -0.13
    bpy.context.view_layer.update()
    png = os.path.join(vystup, '_hero-rez.png')
    sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    # na porcelánové pozadí #f6f2ea a do JPG
    import numpy as np
    img = bpy.data.images.load(png)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    por = np.array(lin('#f6f2ea')[:3], dtype=np.float32)
    # obrázek je v display prostoru (sRGB), porcelán převést zpět na sRGB hodnotu
    por = np.array([0xf6, 0xf2, 0xea], dtype=np.float32) / 255.0
    a[..., :3] = a[..., :3] * a[..., 3:4] + por * (1 - a[..., 3:4])
    a[..., 3] = 1.0
    img.pixels = a.ravel()
    jpg = os.path.join(vystup, 'hero-rez.jpg')
    # uložit bez další správy barev (pixely už jsou v zobrazovacím prostoru)
    img.filepath_raw = jpg
    img.file_format = 'JPEG'
    try:
        img.save(quality=90)
    except TypeError:
        img.save()
    os.remove(png)
    import json
    data = {'stanice': [[int(round(c)) for c in _px(sc, cam, b)] for b in stanice_body]}
    json.dump(data, open(os.path.join(vystup, 'hero-rez.json'), 'w'))
    print('[svet] hero-rez', data, os.path.getsize(jpg) // 1024, 'kB')


def main():
    args = argumenty()
    if args.stanice_glb:
        export_stanice(os.path.abspath(args.stanice_glb))
        return
    if args.hero:
        for h in [x.strip() for x in args.hero.split(',')]:
            {'podnos': hero_podnos, 'tablet': hero_tablet, 'rez': hero_rez}[h](os.path.abspath(args.vystup), args.vzorky)
        return
    koreny = postav_svet()
    nastav_pozadi()
    nastav_render(args, args.vzorky)
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend))
    if args.animace:
        nastav_render(args, args.vzorky_video)
        for an in [x.strip() for x in args.animace.split(',')]:
            render_animace(an, koreny, args)
        return
    if not args.bez_renderu:
        zabery = list(ZABERY) if args.zaber == 'vse' else [z.strip() for z in args.zaber.split(',')]
        for z in zabery:
            if z not in ZABERY:
                print('[svet] neznámý záběr', z, '; známé:', ', '.join(ZABERY))
                continue
            if not args.jen_video:
                nastav_render(args, args.vzorky)
                render_foto(z, koreny, args)
            if args.video or args.jen_video:
                nastav_render(args, args.vzorky_video)
                render_video(z, koreny, args)
    if args.glb:
        export_glb(koreny)


if __name__ == '__main__':
    main()
