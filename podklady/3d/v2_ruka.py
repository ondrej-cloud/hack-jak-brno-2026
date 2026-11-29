"""Kolo 8: ruka v nitrilové rukavici (světle modrofialová) se zeleným rukávem halenky. Prsty bez animace, ruka se hýbe
jako jeden celek. Počátek v bodě úchopu (palec nahoře na okraji, prsty pod okrajem), +X k lokti, +Z nahoru."""
import bpy
from mathutils import Vector, Matrix
import svet


def postav_ruku(nazev, kol, rodic, delka_rukavu=0.56):
    M_RUK = svet.material('v2_rukavice_nitril', '#a9b1e8', 0.42, lesk=0.45)
    M_RUKAV = svet.material('v2_rukav_halena', '#5f8f7c', 0.88, lesk=0.15)
    ruka = svet.skupina(nazev, kol, rodic)
    ruka.rotation_mode = 'QUATERNION'

    def kapsle(jm, a, b, r, mat):
        a, b = Vector(a), Vector(b)
        ob = svet.kapsle(jm, r, (b - a).length, mat, kol, ruka)
        ob.matrix_basis = Matrix.Translation(a) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        return ob

    def prstenec(jm, R, r, poloha, smer, mat):
        svet.torus(jm, R, r, (0.0, 0.0, 0.0), mat, kol, ruka, seg=32, seg2=8)
        ob = [o for o in ruka.children if o.name.startswith(jm)][-1]
        ob.matrix_basis = Matrix.Translation(Vector(poloha)) @ Vector(smer).to_track_quat('Z', 'Y').to_matrix().to_4x4()

    svet.kvadr(nazev + '_dlan', (0.074, 0.078, 0.026), (0.045, 0.0, -0.02), M_RUK, kol, ruka, rot=(0, -12, 0), zkoseni=0.012,
               segmenty=4)
    for i, y in enumerate((-0.0285, -0.0095, 0.0095, 0.0285)):
        d = (0.062, 0.07, 0.066, 0.055)[i]
        kapsle(nazev + '_prst_%d' % i, (0.016, y, -0.03), (0.016 - d, y * 1.05, -0.026), 0.0080, M_RUK)
    kapsle(nazev + '_palec', (0.040, -0.040, -0.004), (-0.016, -0.020, 0.012), 0.0092, M_RUK)
    kapsle(nazev + '_zapesti', (0.066, 0.0, -0.016), (0.15, 0.0, 0.002), 0.0265, M_RUK)
    prstenec(nazev + '_manzeta', 0.028, 0.0035, (0.145, 0.0, 0.001), (1, 0, 0.2), M_RUK)
    kapsle(nazev + '_rukav', (0.135, 0.0, -0.001), (delka_rukavu, 0.0, 0.11), 0.038, M_RUKAV)
    prstenec(nazev + '_rukav_lem', 0.039, 0.005, (0.165, 0.0, 0.006), (1, 0, 0.25), M_RUKAV)
    for ob in ruka.children:
        if ob.type == 'MESH':
            sub = ob.modifiers.new('hladke', 'SUBSURF')
            sub.levels = sub.render_levels = 1
            for pg in ob.data.polygons:
                pg.use_smooth = True
    return ruka
