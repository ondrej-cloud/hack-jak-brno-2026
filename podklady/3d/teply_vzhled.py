"""Teplý odpolední vzhled 3D světa Dosyty (kolo 6, ZADANI-RENDER-6.md).

Volá se PO postavení scény (svet.py, pribeh_*.py, hero_podnos.py, klip_kuchyne.py) a přepíše světlo, materiály
a nastavení renderu. svet.py se nemění.

    import teply_vzhled as TV
    TV.aplikuj(misto='jip', slunce=(azimut°, elevace°))

- Světlo: nízké teplé slunce ~4300 K (25–35° nad obzorem, kde to okna dovolí), slabá modravější výplň oblohy ~7000 K.
  Žádná mlha, záře ani svítící body.
- Barevnost: AgX s lookem Punchy (o kousek sytější), expozice tak, aby bílé nebyly přepálené.
- Materiály podle jmen: šalvějové nebo krémové stěny, světlý dub s kresbou, terrazzo nebo modrošedé linoleum,
  modré lůžko, žlutá židle, podnos #5f7a97 matný, porcelán s glazurou, nerez s odrazy, sytější a lesklejší jídlo.
"""
import bpy, bmesh, math, random
from mathutils import Vector, noise

K_SLUNCE = (1.0, 0.70, 0.46)     # ~4300 K (lineární RGB)
K_OBLOHA = (0.78, 0.87, 1.0)     # ~7000 K, modravá výplň


def lin(h):
    h = h.lstrip('#')
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(int(h[0:2], 16) / 255), f(int(h[2:4], 16) / 255), f(int(h[4:6], 16) / 255), 1.0)


def smer_slunce(azimut, elevace):
    """Jednotkový vektor ke slunci. azimut 0 = slunce za zadní stěnou (+y), kladný ke +x."""
    a, e = math.radians(azimut), math.radians(elevace)
    return Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))


# ---------------------------------------------------------------- světlo
def svetla(smer, sila=4.5, uhel=3.0, obloha=0.35, okna=0.5, ostatni=0.12):
    for ob in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        L, jm = ob.data, ob.name.lower()
        if L.type == 'SUN':
            bpy.data.objects.remove(ob, do_unlink=True)
            continue
        if 'okno' in jm or 'okna' in jm:
            L.color = K_OBLOHA
            L.energy *= okna
        else:
            L.color = (1.0, 0.93, 0.85)
            L.energy *= ostatni
    L = bpy.data.lights.new('Slunce_teple', 'SUN')
    L.energy = sila
    L.angle = math.radians(uhel)
    L.color = K_SLUNCE
    for atr, hod in (('use_shadow_jitter', True), ('shadow_jitter_overblur', 0.0),
                     ('shadow_maximum_resolution', 0.0004), ('shadow_filter_radius', 1.5)):
        try:                                   # EEVEE: měkké stíny slunce přes jitter, jemné rozlišení stínů
            setattr(L, atr, hod)
        except Exception:
            pass
    ob = bpy.data.objects.new('Slunce_teple', L)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = (-Vector(smer)).to_track_quat('-Z', 'Y').to_euler()
    # obloha: do prostoru svítí slabě a modravě, kamera ji v oknech vidí jako světlou bledou oblohu
    w = bpy.data.worlds.new('Obloha_teply')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    lp = nt.nodes.new('ShaderNodeLightPath')
    mx = nt.nodes.new('ShaderNodeMixShader')
    b1 = nt.nodes.new('ShaderNodeBackground')
    b1.inputs['Color'].default_value = K_OBLOHA + (1.0,)
    b1.inputs['Strength'].default_value = obloha
    b2 = nt.nodes.new('ShaderNodeBackground')
    b2.inputs['Strength'].default_value = 1.8
    # teplé odpolední nebe za okny: u obzoru krémové, nahoře modravé
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.0, lin('#f6e6cc')
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.55, lin('#cddff0')
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b2.inputs['Color'])
    nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs['Fac'])
    nt.links.new(b1.outputs[0], mx.inputs[1])
    nt.links.new(b2.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return ob


def vypln_kamera(energie=300.0, velikost=3.0, za=0.6, nad=0.4, sklon=12.0):
    """Velká měkká teplá výplň ~4000 K zezadu a shora za kamerou (jako odraz od stropu), připnutá ke kameře,
    takže jde s ní i v animovaných klipech. Slunce z okna zůstává hlavním světlem."""
    if energie <= 0:
        return None
    sc = bpy.context.scene
    cam = sc.camera or bpy.data.objects.get('Kamera_zaber')
    if cam is None:   # kamera ještě není (klip 4 ji staví až potom): stejné jméno jako svet.kamera_obj(), ten ji převezme
        cd = bpy.data.cameras.get('Kamera_zaber') or bpy.data.cameras.new('Kamera_zaber')
        cam = bpy.data.objects.new('Kamera_zaber', cd)
        sc.collection.objects.link(cam)
        sc.camera = cam
    L = bpy.data.lights.new('Vypln_teply', 'AREA')
    L.shape = 'SQUARE'
    L.size = velikost
    L.energy = energie
    L.color = (1.0, 0.76, 0.54)          # ~4000 K
    # bez stínů: kamera v klipech stojí u stěn a stropu, výplň za ní by jinak zastínila zeď (odraz od stropu se nestíní)
    for atr, hod in (('use_shadow', False), ('use_shadow_jitter', False)):
        try:
            setattr(L, atr, hod)
        except Exception:
            pass
    ob = bpy.data.objects.new('Vypln_teply', L)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = cam
    ob.location = (0.0, nad, za)        # v souřadnicích kamery: +y nahoru, +z dozadu
    ob.rotation_euler = (math.radians(-sklon), 0.0, 0.0)   # svítí ve směru kamery, mírně dolů
    try:
        ob.visible_camera = False
    except Exception:
        pass
    return ob


def zaluzie_vytahnout(z_nad=1.95):
    """Žaluzie vytažené do půlky: lamely nad z_nad (m) se odeberou, slunce projde horní částí okna."""
    n = 0
    for ob in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('okno_zaluzie')
               and not o.name.startswith('okno_zaluzie_lista')]:
        mw = ob.matrix_world
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        pryc = [v for v in bm.verts if (mw @ v.co).z > z_nad]
        n += len(pryc)
        bmesh.ops.delete(bm, geom=pryc, context='VERTS')
        bm.to_mesh(ob.data)
        bm.free()
    print('[teply] žaluzie vytažené nad %.2f m (%d vrcholů pryč)' % (z_nad, n))


def zaluzie_propustne(podil=0.6):
    """Lamely žaluzií propustí část slunce (stínové paprsky z části průhledné): světlo dopadne pruhovaně."""
    mats = set()
    for ob in bpy.data.objects:
        if ob.name.startswith('okno_zaluzie') and ob.type == 'MESH':
            for m in ob.data.materials:
                if m:
                    mats.add(m)
    for m in mats:
        nt = m.node_tree
        out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
        src = out.inputs['Surface'].links[0].from_socket
        # lamely proti slunci teple prosvítají (průsvitnost, platí v Cycles i EEVEE)
        tl = nt.nodes.new('ShaderNodeBsdfTranslucent')
        tl.inputs['Color'].default_value = lin('#f3e4cc')
        mt = nt.nodes.new('ShaderNodeMixShader')
        mt.inputs['Fac'].default_value = 0.3
        nt.links.new(src, mt.inputs[1])
        nt.links.new(tl.outputs[0], mt.inputs[2])
        src = mt.outputs[0]
        lp = nt.nodes.new('ShaderNodeLightPath')
        tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        mx = nt.nodes.new('ShaderNodeMixShader')
        mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = podil
        nt.links.new(lp.outputs['Is Shadow Ray'], mul.inputs[0])
        nt.links.new(mul.outputs[0], mx.inputs['Fac'])
        nt.links.new(src, mx.inputs[1])
        nt.links.new(tr.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs['Surface'])


def okno_gobo(cil, smer, vzdal=1.6, sirka=0.5, z0=0.55, z1=1.55, prycka=0.035, kol=None, okna_x=(0.0,)):
    """Neviditelná stěna s oknem (nebo řadou oken se středy okna_x) mezi sluncem a stolem (stolové scény bez
    místnosti): slunce vrhne měkké pruhy světla ve tvaru oken se stínem příček. Kameře neviditelná."""
    h = Vector((smer.x, smer.y, 0)).normalized()
    stred = Vector((cil.x, cil.y, 0)) + h * vzdal
    bm = bmesh.new()
    W, H = 12.0, 4.0
    xs = sorted(okna_x)
    kusy, x = [], -W / 2
    for xc in xs:
        kusy.append((x, xc - sirka / 2, 0, H))
        kusy += [(xc - sirka / 2, xc + sirka / 2, 0, z0), (xc - sirka / 2, xc + sirka / 2, z1, H),
                 (xc - prycka / 2, xc + prycka / 2, z0, z1),
                 (xc - sirka / 2, xc + sirka / 2, z0 + (z1 - z0) * 0.62, z0 + (z1 - z0) * 0.62 + prycka)]
        x = xc + sirka / 2
    kusy.append((x, W / 2, 0, H))
    for xa, xb, za, zb in kusy:
        vs = [bm.verts.new((xa, 0, za)), bm.verts.new((xb, 0, za)), bm.verts.new((xb, 0, zb)), bm.verts.new((xa, 0, zb))]
        bm.faces.new(vs)
    me = bpy.data.meshes.new('Okno_gobo')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('Okno_gobo', me)
    (kol or bpy.context.scene.collection).objects.link(ob)
    ob.location = stred
    ob.rotation_euler = (0, 0, math.atan2(h.y, h.x) - math.pi / 2)
    ob.visible_camera = False
    ob.visible_glossy = False
    m = bpy.data.materials.new('Gobo')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = lin('#cfc6b8')
    me.materials.append(m)
    return ob


# ---------------------------------------------------------------- materiály
def _bsdf(m):
    return next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None


def bez_ao(m):
    """Zruší Ondrovo umělé AO ve základní barvě (Cycles stíní sám, jinak by kouty tmavly dvakrát)."""
    b = _bsdf(m)
    if b is None or not b.inputs['Base Color'].is_linked:
        return
    n = b.inputs['Base Color'].links[0].from_node
    if n.type == 'VECT_MATH' and n.operation == 'SCALE' and n.inputs[0].is_linked:
        m.node_tree.links.new(n.inputs[0].links[0].from_socket, b.inputs['Base Color'])


def barva(m, hexs, drsnost=None, spek=None, kov=None):
    b = _bsdf(m)
    if b is None:
        return
    for l in list(b.inputs['Base Color'].links):
        m.node_tree.links.remove(l)
    b.inputs['Base Color'].default_value = lin(hexs)
    if drsnost is not None:
        b.inputs['Roughness'].default_value = drsnost
    if spek is not None:
        b.inputs['Specular IOR Level'].default_value = spek
    if kov is not None:
        b.inputs['Metallic'].default_value = kov


def lesk(m, drsnost=None, spek=None, sytost=1.0):
    """Ponechá barvu (i texturu), jen upraví lesk a případně sytost základní barvy."""
    b = _bsdf(m)
    if b is None:
        return
    if drsnost is not None:
        b.inputs['Roughness'].default_value = drsnost
    if spek is not None:
        b.inputs['Specular IOR Level'].default_value = spek
    if sytost != 1.0 and not b.inputs['Base Color'].is_linked:
        import colorsys
        r, g, bb, a = b.inputs['Base Color'].default_value
        h, s, v = colorsys.rgb_to_hsv(r, g, bb)
        r, g, bb = colorsys.hsv_to_rgb(h, min(1.0, s * sytost), v)
        b.inputs['Base Color'].default_value = (r, g, bb, a)


def dub(m, svetly='#d8b98b', tmavy='#c29a68', meritko=1.0):
    """Světlý dub s viditelnou kresbou (pruhy letokruhů + jemný šum), pololesklý lak."""
    b = _bsdf(m)
    nt = m.node_tree
    for l in list(b.inputs['Base Color'].links):
        nt.links.remove(l)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.2 * meritko, 14.0 * meritko, 1.2 * meritko)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    wv = nt.nodes.new('ShaderNodeTexWave')
    wv.wave_type = 'BANDS'
    wv.bands_direction = 'Y'
    wv.inputs['Scale'].default_value = 2.0
    wv.inputs['Distortion'].default_value = 13.0
    wv.inputs['Detail'].default_value = 6.0
    wv.inputs['Detail Scale'].default_value = 1.2
    wv.inputs['Detail Roughness'].default_value = 0.6
    nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = 25.0
    ns.inputs['Detail'].default_value = 6.0
    nt.links.new(mp.outputs['Vector'], ns.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'
    nt.links.new(wv.outputs['Fac'], mx.inputs[0]); mx.inputs[1].default_value = 0.6
    nt.links.new(ns.outputs['Fac'], mx.inputs[2])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.3, lin(svetly)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 1.25, lin(tmavy)
    nt.links.new(mx.outputs[0], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.42
    b.inputs['Specular IOR Level'].default_value = 0.45
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.05
    nt.links.new(wv.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])


def terrazzo(m, zaklad='#dccbb4'):
    """Teplé terrazzo: krémový základ s drobnými kamínky, jemný lesk."""
    b = _bsdf(m)
    nt = m.node_tree
    for l in list(b.inputs['Base Color'].links):
        nt.links.remove(l)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    vo = nt.nodes.new('ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = 55.0
    nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
    vo2 = nt.nodes.new('ShaderNodeTexVoronoi')
    vo2.inputs['Scale'].default_value = 140.0
    nt.links.new(tc.outputs['Object'], vo2.inputs['Vector'])
    r1 = nt.nodes.new('ShaderNodeValToRGB')   # velké kamínky podle náhodné barvy buňky
    el = r1.color_ramp.elements
    el[0].position, el[0].color = 0.0, lin(zaklad)
    el[1].position, el[1].color = 1.0, lin(zaklad)
    for pos, c in ((0.80, '#b89a78'), (0.86, '#8e8478'), (0.92, '#efe6d8'), (0.97, '#a8574a')):
        e = el.new(pos); e.color = lin(c)
    r1.color_ramp.interpolation = 'CONSTANT'
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(vo.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Red'], r1.inputs['Fac'])
    maska = nt.nodes.new('ShaderNodeMath'); maska.operation = 'LESS_THAN'; maska.inputs[1].default_value = 0.42
    nt.links.new(vo.outputs['Distance'], maska.inputs[0])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    nt.links.new(maska.outputs[0], mx.inputs['Factor'])
    mx.inputs['A'].default_value = lin(zaklad)
    nt.links.new(r1.outputs['Color'], mx.inputs['B'])
    sep2 = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(vo2.outputs['Color'], sep2.inputs['Color'])
    m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'GREATER_THAN'; m2.inputs[1].default_value = 0.88
    nt.links.new(sep2.outputs['Green'], m2.inputs[0])
    mx2 = nt.nodes.new('ShaderNodeMix'); mx2.data_type = 'RGBA'
    nt.links.new(m2.outputs[0], mx2.inputs['Factor'])
    nt.links.new(mx.outputs['Result'], mx2.inputs['A'])
    mx2.inputs['B'].default_value = lin('#9c8c7a')
    nt.links.new(mx2.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.3
    b.inputs['Specular IOR Level'].default_value = 0.5


def linoleum(m, zaklad='#7f8f9c'):
    """Modrošedé linoleum s jemným mramorováním a leskem."""
    b = _bsdf(m)
    nt = m.node_tree
    for l in list(b.inputs['Base Color'].links):
        nt.links.remove(l)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = 6.0
    ns.inputs['Detail'].default_value = 8.0
    nt.links.new(tc.outputs['Object'], ns.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.3, lin('#748492')
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.7, lin('#8a99a5')
    nt.links.new(ns.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.28
    b.inputs['Specular IOR Level'].default_value = 0.5


STENY = {'salvej': '#b9c4b0', 'krem': '#efe6d6'}


def materialy(steny='salvej', podlaha='linoleum'):
    hotove = set()
    for m in list(bpy.data.materials):
        if not m.node_tree or m.name in hotove:
            continue
        hotove.add(m.name)
        jm = m.name.split('.')[0]
        n = jm.lower()
        bez_ao(m)
        if n == 'stena':
            barva(m, STENY[steny], 0.9, 0.25)
        elif n in ('strop',):
            barva(m, '#f3ede2', 0.9, 0.2)
        elif n in ('podlaha_jip', 'podlaha_chodba'):
            linoleum(m) if podlaha == 'linoleum' else terrazzo(m)
        elif n in ('dlazba_jidelna', 'dlazba_kuchyne'):
            terrazzo(m) if podlaha == 'terrazzo' else linoleum(m)
        elif n in ('drevo', 'dvere', 'skrinka', 'laminat'):
            dub(m)
        elif n in ('bila', 'ram_okna', 'radiator', 'fasada'):
            barva(m, '#f1ebe0', 0.6, 0.35)
        elif n == 'zaluzie':
            barva(m, '#ece4d6', 0.55, 0.3)
        elif n == 'potah':
            barva(m, '#2f86c8', 0.45, 0.4)
        elif n == 'luzko':
            barva(m, '#e8e1d4', 0.55)
        elif n == 'zidle_zluta':
            barva(m, '#e9b92f', 0.5, 0.45)
        elif n == 'podnos':
            barva(m, '#5f7a97', 0.62, 0.35)
        elif n == 'porcelan':
            barva(m, '#fbfaf6', 0.12, 0.55)
        elif n in ('nerez', 'digestor'):
            lesk(m, 0.18, 0.6)
        elif n == 'nerez_mat':
            lesk(m, 0.3, 0.6)
        elif n == 'miska':
            barva(m, '#1f2d4f', 0.25, 0.55)
        # jídlo: sytější a lesklejší
        elif jm == 'pecene':          # Ondrova pečeně (plochá barva)
            barva(m, '#7c4524', 0.38, 0.55)
        elif jm == 'Pecene':          # plátky z jidla.py: zachovat řez a kůrku, jen lesk
            lesk(m, 0.38, 0.55)
        elif n in ('omacka_hneda', 'stava'):
            barva(m, '#5a2a10', 0.12, 0.65)
        elif n == 'brambory':
            barva(m, '#e8b13a', 0.32, 0.55)
        elif n == 'brambory_kase':
            barva(m, '#efce78', 0.4, 0.5)
        elif n in ('kapusta',):
            lesk(m, 0.35, 0.55, sytost=1.25)
        elif n == 'petrzel':
            barva(m, '#2f7a3c', 0.45, 0.45)
        elif n == 'polevka':
            barva(m, '#d9a95a', 0.12, 0.6)
        elif n == 'omacka':
            barva(m, '#eedba4', 0.24, 0.55)
        elif n in ('specle', 'specleluzko'):
            lesk(m, 0.4, 0.45, sytost=1.12)
        elif n in ('maso', 'hrasek', 'mrkev', 'fazolka', 'fazolky', 'salat', 'jahoda', 'merunka', 'vejce'):
            lesk(m, None, 0.5, sytost=1.12)
        # figuríny (Danův příběh): matná keramika v teplém tónu, uniforma tlumeně modrozelená
        elif n == 'fig_kuze':
            barva(m, '#c99c78', 0.72, 0.35)
        elif n in ('fig_halena', 'fig_kalhoty'):
            barva(m, '#6e958e', 0.8, 0.3)
        elif n == 'fig_kapsa':
            barva(m, '#5f857e', 0.8, 0.3)
        elif n == 'fig_boty':
            barva(m, '#ddd8cf', 0.6, 0.35)
        elif n == 'fig_vlasy':
            barva(m, '#7d6a56', 0.8, 0.3)
        elif n == 'fig_vlasy_pacient':
            barva(m, '#8e7d69', 0.8, 0.3)
        elif n == 'fig_pyzamo':
            barva(m, '#a9c1d8', 0.8, 0.3)
        elif n == 'fig_prikryvka':
            barva(m, '#3b78b8', 0.85, 0.3)
        elif n == 'fig_povlak':
            barva(m, '#efe8dc', 0.85, 0.3)
    return hotove


# ---------------------------------------------------------------- rostlina
def rostlina(kol, loc, vyska=0.55, sem=3, kvetinac='#c8714a'):
    """Sanseverie v keramickém květináči: střídmá zelená do pokoje nebo jídelny."""
    rnd = random.Random(sem)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=0.085, radius2=0.105, depth=0.2)
    bmesh.ops.translate(bm, vec=(0, 0, 0.1), verts=bm.verts)
    me = bpy.data.meshes.new('Kvetinac')
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new('Kvetinac')
    m.use_nodes = True
    _bsdf(m).inputs['Base Color'].default_value = lin(kvetinac)
    _bsdf(m).inputs['Roughness'].default_value = 0.5
    me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    k = bpy.data.objects.new('Kvetinac', me)
    kol.objects.link(k)
    k.location = loc
    bm = bmesh.new()
    for i in range(11):
        a = rnd.uniform(0, 2 * math.pi)
        r0 = rnd.uniform(0.0, 0.05)
        h = vyska * rnd.uniform(0.6, 1.0)
        w = rnd.uniform(0.028, 0.04)
        naklon = rnd.uniform(0.05, 0.25)
        tw = rnd.uniform(-0.6, 0.6)
        rady = []
        for j in range(9):
            t = j / 8
            sir = w * math.sin(math.pi * min(0.98, 0.15 + 0.85 * t)) * (1 - 0.85 * t ** 3)
            c = Vector((math.cos(a) * (r0 + naklon * t * h), math.sin(a) * (r0 + naklon * t * h), 0.18 + t * h))
            u = Vector((math.cos(a + math.pi / 2 + tw * t), math.sin(a + math.pi / 2 + tw * t), 0))
            rady.append((bm.verts.new(c - u * sir), bm.verts.new(c + u * sir)))
        for (a1, b1), (a2, b2) in zip(rady, rady[1:]):
            bm.faces.new((a1, b1, b2, a2))
    me = bpy.data.meshes.new('Listy')
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new('Listy')
    m.use_nodes = True
    b = _bsdf(m)
    b.inputs['Base Color'].default_value = lin('#3d6b35')
    b.inputs['Roughness'].default_value = 0.42
    b.inputs['Subsurface Weight'].default_value = 0.15
    me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new('Listy', me)
    kol.objects.link(ob)
    ob.location = loc
    sol = ob.modifiers.new('tloustka', 'SOLIDIFY')
    sol.thickness = 0.002
    return k, ob


# ---------------------------------------------------------------- render
def eevee(sc, vzorky):
    """EEVEE (Next ve 4.5) co nejblíž Cycles: raytracing SCREEN, globální osvětlení, AO, měkké stíny."""
    polozky = [e.identifier for e in sc.render.bl_rna.properties['engine'].enum_items]
    sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in polozky else 'BLENDER_EEVEE'
    ee = sc.eevee
    for a, v in (('taa_render_samples', vzorky), ('use_raytracing', True), ('ray_tracing_method', 'SCREEN'),
                 ('use_shadows', True), ('shadow_ray_count', 3), ('shadow_step_count', 12), ('shadow_resolution_scale', 1.0),
                 ('use_fast_gi', True), ('fast_gi_method', 'GLOBAL_ILLUMINATION'), ('fast_gi_distance', 3.0),
                 ('fast_gi_resolution', '2'), ('fast_gi_step_count', 10), ('fast_gi_ray_count', 4),
                 ('use_gtao', True), ('gtao_distance', 0.9), ('gtao_quality', 0.6), ('horizon_bias', 0.0),
                 ('light_threshold', 0.005), ('use_volumetric_shadows', False)):
        try:
            setattr(ee, a, v)
        except Exception:
            pass
    try:
        o = ee.ray_tracing_options
        o.resolution_scale = '1'
        o.use_denoise = True
        o.denoise_spatial = o.denoise_temporal = o.denoise_bilateral = True
        o.trace_max_roughness = 0.6
        o.screen_trace_quality = 0.5
        o.screen_trace_thickness = 0.2
    except Exception as e:
        print('[teply] ray tracing volby:', e)


def render(engine='CYCLES', vzorky=192, expozice=0.0, look='Punchy', procenta=100):
    sc = bpy.context.scene
    if engine == 'EEVEE':
        eevee(sc, vzorky)
    if engine == 'CYCLES':
        sc.render.engine = 'CYCLES'
        try:
            pr = bpy.context.preferences.addons['cycles'].preferences
            pr.compute_device_type = 'CUDA'
            pr.get_devices()
            for d in pr.devices:
                d.use = (d.type == 'CUDA')
            sc.cycles.device = 'GPU'
        except Exception as e:
            print('[teply] GPU nejde:', e)
        sc.cycles.samples = vzorky
        sc.cycles.use_adaptive_sampling = True
        sc.cycles.adaptive_threshold = 0.015
        sc.cycles.use_denoising = True
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'
        sc.cycles.max_bounces = 8
        sc.cycles.diffuse_bounces = 4
        sc.cycles.glossy_bounces = 4
        sc.cycles.transparent_max_bounces = 16
        sc.cycles.blur_glossy = 0.5
    sc.render.resolution_percentage = procenta
    sc.view_settings.view_transform = 'AgX'
    for lk in ('AgX - ' + look, look, 'AgX - Medium High Contrast'):
        try:
            sc.view_settings.look = lk
            break
        except TypeError:
            continue
    sc.view_settings.exposure = expozice
    print('[teply] render', sc.render.engine, vzorky, 'vzorků, look', sc.view_settings.look, 'expozice', expozice)


def aplikuj(misto='jip', slunce=(0.0, 30.0), sila=4.5, uhel=3.0, obloha=0.35, okna=0.5, ostatni=0.12,
            steny='salvej', podlaha='linoleum', zaluzie=0.6, engine='CYCLES', vzorky=192, expozice=0.0, look='Punchy',
            procenta=100, vypln=0.0):
    smer = smer_slunce(*slunce)
    if engine == 'EEVEE' and misto != 'stul':
        obloha *= 0.4          # EEVEE obloze uvnitř místnosti nezaclání tolik jako Cycles: méně plošného jasu
    materialy(steny, podlaha)
    svetla(smer, sila, uhel, obloha, okna, ostatni)
    if zaluzie:
        zaluzie_propustne(zaluzie)
    if vypln:
        vypln_kamera(vypln)
    render(engine, vzorky, expozice, look, procenta)
    print('[teply] %s: slunce azimut %.0f°, elevace %.0f°' % (misto, slunce[0], slunce[1]))
    return smer
