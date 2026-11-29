#!/usr/bin/env python3
"""Dosyta · unit test fúze fotky a váhy (funkce spocitej v aplikace/server.py). Jen standardní knihovna, bez Dockeru,
bez sítě a bez klíče API.

  python3 -m unittest aplikace/test_vypocet.py -v      # z kořene repa
  python3 aplikace/test_vypocet.py                     # totéž

Pravidla podle server.py (spocitej) a README.md:
  - čekané gramy zbytků = díl z fotky × naloženo; s váhou se přepočítají poměrem váha / součet čekaných,
  - „zkontroluj koš“, když se fotka a váha rozcházejí o víc než 40 g a zároveň o víc než 35 % (z většího z obou čísel),
  - váha 0 g: všechno snědeno, a když fotka vidí aspoň 25 g zbytků, kontrola „je kbelík vynulovaný?“,
  - zbytek složky nikdy nepřesáhne naloženou porci; přetečení od 10 g se hlásí ke kontrole.
"""
import os
import subprocess
import sys
import unittest

ZDE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ZDE)
os.environ['DOSYTA_BEZ_VENV'] = '1'   # server.py se při importu nemá přepnout do aplikace/.venv

import server as S  # noqa: E402  (import server nespouští, ten se spouští jen přes main())

# Oběd 23. 11. z jídelníčku FNUSA (aplikace/data.js, jídlo „pecene“): naloženo g, kcal, bílkoviny g.
POLEVKA = {'id': 'polevka', 'nazev': 'Polévka', 'nalozeno_g': 200, 'kcal': 65, 'bilkoviny_g': 5}
MASO = {'id': 'maso', 'nazev': 'Vepřová pečeně', 'nalozeno_g': 150, 'kcal': 390, 'bilkoviny_g': 28}
BRAMBORY = {'id': 'brambory', 'nazev': 'Brambory', 'nalozeno_g': 170, 'kcal': 122, 'bilkoviny_g': 4}
KAPUSTA = {'id': 'kapusta', 'nazev': 'Dušená kapusta', 'nalozeno_g': 150, 'kcal': 118, 'bilkoviny_g': 2}
PECENE = [POLEVKA, MASO, BRAMBORY, KAPUSTA]
# Ukázka z 3D modelu (UKAZKOVE_ODHADY['model3d']): z fotky zbylo 40 % masa (60 g) a 30 g brambor.
PODILY_3D = {'polevka': 0.0, 'maso': 0.4, 'brambory': 30 / 170, 'kapusta': 0.0}

KOS = 'Zkontroluj koš'                                  # fotka a váha se hodně rozcházejí
NULA = 'Váha ukazuje 0 g'                               # váha 0 g, ale fotka zbytky vidí
PRETEKLO = 'víc, než se podle jídelníčku naložilo'      # váha víc než naložená porce


def po_slozkach(v, klic):
    return {s['id']: s[klic] for s in v['slozky']}


def jedna(nalozeno, podil, vaha):
    """Jedna složka (rýže), aby šly hranice kontroly nastavit přesně."""
    return S.spocitej([{'id': 'ryze', 'nazev': 'Rýže', 'nalozeno_g': nalozeno, 'kcal': 300, 'bilkoviny_g': 6}],
                      {'ryze': podil}, vaha)


class PrikladZDema(unittest.TestCase):
    """Příklad z README a APLIKACE.md: čekali jsme 60 g masa a 30 g brambor, váha ukáže 108 g."""

    def test_maso_72_brambory_36_faktor_1_2(self):
        v = S.spocitej([MASO, BRAMBORY], {'maso': 0.4, 'brambory': 30 / 170}, 108)
        self.assertEqual(po_slozkach(v, 'cekano_g'), {'maso': 60.0, 'brambory': 30.0})
        self.assertEqual(po_slozkach(v, 'zbylo_g'), {'maso': 72.0, 'brambory': 36.0})
        self.assertEqual(po_slozkach(v, 'snedeno_g'), {'maso': 78.0, 'brambory': 134.0})
        self.assertEqual(v['souhrn']['faktor'], 1.2)
        self.assertEqual(v['souhrn']['odhad_foto_g'], 90.0)
        self.assertEqual(v['souhrn']['zbylo_g'], 108.0)
        self.assertEqual(v['kontrola'], [])   # rozdíl 18 g je pod hranicí

    def test_cely_obed_482_kcal_24_8_g_bilkovin(self):
        """docs/HODNOCENI.md: oběd 695 kcal a 39 g bílkovin, zbytky 108 g → snědeno 482 kcal (69 %), 24,8 g bílkovin."""
        podily, _, _, obecny = S.ukazkovy_odhad('model3d', PECENE)   # stejný odhad, jaký používá ukázkový režim
        self.assertFalse(obecny)
        self.assertEqual(podily, PODILY_3D)
        sh = S.spocitej(PECENE, podily, 108)['souhrn']
        self.assertEqual((sh['kcal'], sh['kcal_snedeno']), (695.0, 482.0))
        self.assertEqual((sh['bilkoviny_g'], sh['bilkoviny_snedeno_g']), (39.0, 24.8))
        self.assertEqual(sh['podil_kcal'], 0.694)
        self.assertEqual(round(100 * sh['podil_bilkovin']), 64)
        self.assertEqual((sh['nalozeno_g'], sh['zbylo_g'], sh['snedeno_g']), (670.0, 108.0, 562.0))

    def test_bez_vahy_plati_odhad_z_fotky(self):
        v = S.spocitej([MASO, BRAMBORY], {'maso': 0.4, 'brambory': 30 / 170}, None)
        self.assertEqual(po_slozkach(v, 'zbylo_g'), {'maso': 60.0, 'brambory': 30.0})
        self.assertIsNone(v['souhrn']['faktor'])
        self.assertIsNone(v['souhrn']['vaha_g'])
        self.assertEqual(v['kontrola'], [])


class KontrolaKose(unittest.TestCase):
    """„Zkontroluj koš“: rozdíl > 40 g a zároveň > 35 % z většího z čísel (fotka, váha)."""

    def assertKos(self, v, ma_byt):
        self.assertEqual(any(KOS in k for k in v['kontrola']), ma_byt, v['kontrola'])

    def test_hranice_40_g(self):
        # z fotky 60 g; 35 % ze 100 g je 35 g, rozhoduje tedy 40 g
        self.assertKos(jedna(120, 0.5, 100), False)   # rozdíl přesně 40 g: ještě ne
        self.assertKos(jedna(120, 0.5, 101), True)    # 41 g: ano
        self.assertKos(jedna(120, 0.5, 20), False)    # o 40 g méně: ještě ne
        self.assertKos(jedna(120, 0.5, 19), True)     # o 41 g méně: ano

    def test_hranice_35_procent(self):
        # z fotky 200 g; 35 % z 300 g je 105 g, rozhoduje tedy 35 %
        self.assertKos(jedna(400, 0.5, 300), False)   # rozdíl 100 g (33 %): víc než 40 g, ale ne 35 %
        self.assertKos(jedna(400, 0.5, 310), True)    # rozdíl 110 g (35,5 % z 310 g): ano

    def test_musi_platit_obe_podminky(self):
        v = jedna(80, 0.25, 50)                       # z fotky 20 g, váha 50 g: 60 %, ale jen 30 g
        self.assertKos(v, False)
        self.assertEqual(v['kontrola'], [])

    def test_fotka_zbytky_nevidi(self):
        # fotka nic, váha 108 g: rozdělí se podle naložených gramů (150 : 170) a jde ke kontrole
        v = S.spocitej([MASO, BRAMBORY], {'maso': 0.0, 'brambory': 0.0}, 108)
        zbylo = po_slozkach(v, 'zbylo_g')
        self.assertAlmostEqual(zbylo['maso'], 108 * 150 / 320, delta=0.05)
        self.assertAlmostEqual(zbylo['brambory'], 108 * 170 / 320, delta=0.05)
        self.assertEqual(len(v['kontrola']), 1)
        self.assertIn(KOS, v['kontrola'][0])


class VahaNula(unittest.TestCase):

    def test_vaha_0_g_vsechno_snedeno(self):
        v = S.spocitej([MASO, BRAMBORY], {'maso': 0.4, 'brambory': 30 / 170}, 0)
        self.assertEqual(po_slozkach(v, 'zbylo_g'), {'maso': 0.0, 'brambory': 0.0})
        self.assertEqual(po_slozkach(v, 'snedeno_g'), {'maso': 150.0, 'brambory': 170.0})
        self.assertEqual(v['souhrn']['kcal_snedeno'], 512.0)
        self.assertEqual(v['souhrn']['podil_kcal'], 1.0)
        self.assertIsNone(v['souhrn']['faktor'])
        # fotka vidí 90 g zbytků, váha nic: je kbelík vynulovaný?
        self.assertEqual(len(v['kontrola']), 1)
        self.assertIn(NULA, v['kontrola'][0])

    def test_vaha_0_g_hranice_25_g_z_fotky(self):
        self.assertEqual(jedna(96, 0.25, 0)['kontrola'], [])                  # fotka 24 g: bez kontroly
        self.assertIn(NULA, ' '.join(jedna(100, 0.25, 0)['kontrola']))        # fotka 25 g: kontrola


class StropNalozenePorce(unittest.TestCase):
    """Zbytek složky nesmí přesáhnout naloženo, snědeno nesmí být záporné."""

    def assertVPorci(self, v):
        for s in v['slozky']:
            self.assertLessEqual(s['zbylo_g'], s['nalozeno_g'], s)
            self.assertGreaterEqual(s['snedeno_g'], 0.0, s)

    def test_velka_vaha_se_zastavi_na_porci(self):
        # maso z fotky nedotčené (150 g), brambory půl (85 g); váha 300 g → poměr 1,277 → maso by mělo 191,5 g
        v = S.spocitej([MASO, BRAMBORY], {'maso': 1.0, 'brambory': 0.5}, 300)
        self.assertVPorci(v)
        zbylo = po_slozkach(v, 'zbylo_g')
        self.assertEqual(zbylo['maso'], 150.0)
        self.assertEqual(po_slozkach(v, 'snedeno_g')['maso'], 0.0)
        self.assertAlmostEqual(zbylo['brambory'], 85 * 300 / 235, delta=0.05)   # přetečení se nepřelévá jinam
        self.assertEqual(v['souhrn']['faktor'], round(300 / 235, 3))
        # rozdíl 65 g je pod 35 % z 300 g, takže koš ne; přeteklo 41,5 g, takže kontrola porce ano
        self.assertEqual(len(v['kontrola']), 1)
        self.assertIn(PRETEKLO, v['kontrola'][0])

    def test_male_preteceni_pod_10_g_bez_kontroly(self):
        v = S.spocitej([MASO], {'maso': 1.0}, 155)    # přeteklo 5 g
        self.assertEqual(po_slozkach(v, 'zbylo_g'), {'maso': 150.0})
        self.assertEqual(v['kontrola'], [])

    def test_dil_z_fotky_nad_1_se_orizne(self):
        v = S.spocitej([MASO], {'maso': 1.3}, None)
        self.assertVPorci(v)
        self.assertEqual(po_slozkach(v, 'cekano_g'), {'maso': 150.0})


class Import(unittest.TestCase):

    def test_import_nespousti_server_ani_nechce_klic(self):
        prostredi = {k: v for k, v in os.environ.items() if k != 'ANTHROPIC_API_KEY'}
        prostredi['DOSYTA_BEZ_VENV'] = '1'
        vysledek = subprocess.run([sys.executable, '-c', 'import server; print(server.spocitej.__name__)'],
                                  cwd=ZDE, env=prostredi, capture_output=True, text=True, timeout=30)
        self.assertEqual(vysledek.returncode, 0, vysledek.stderr)
        self.assertEqual(vysledek.stdout.strip(), 'spocitej')   # žádné „Dosyta běží na …“


if __name__ == '__main__':
    unittest.main(verbosity=2)
