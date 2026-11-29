#!/usr/bin/env python3
"""Dosyta · test napojení na IRIS FHIR (jen standardní knihovna, bez pytest).

  python3 integrace/test_fhir.py

Potřebuje běžící IRIS (integrace/spust-iris.sh). Test:
  1. ověří mapování bez serveru (čtvrtiny P.1146, čísla v Observation),
  2. zkontroluje FHIR server (metadata R4, případně R5),
  3. vytvoří testovacího pacienta, zapíše jídlo, přečte ho zpět a porovná čísla,
  4. zapíše stejné jídlo podruhé (oprava) a ověří, že vznikla nová verze, ne duplikát,
  5. projde celý tok přes server aplikace: POST /api/fhir/zapis → GET /api/fhir/pacient/<kód> → surový JSON,
  6. po sobě všechno smaže (testovací pacient má kód TEST-…, ukázkoví pacienti zůstanou).
"""
import json
import os
import sys
import threading
import time
import unittest
import urllib.request

ZDE = os.path.dirname(os.path.abspath(__file__))
KOREN = os.path.dirname(ZDE)
sys.path.insert(0, ZDE)
sys.path.insert(0, os.path.join(KOREN, 'aplikace'))
os.environ['DOSYTA_BEZ_VENV'] = '1'   # server.py se při importu nemá přepnout do .venv

import dosyta_fhir as F  # noqa: E402
import server as S  # noqa: E402

KOD = f'TEST-{int(time.time())}'
DNES = time.strftime('%Y-%m-%d')

# Oběd 23. 11. z jídelníčku FNUSA (aplikace/data.js, jídlo „pecene“) a ukázka z 3D modelu: váha 108 g.
SLOZKY = [
    {'id': 'polevka', 'nazev': 'Polévka', 'nalozeno_g': 200, 'kcal': 65, 'bilkoviny_g': 5},
    {'id': 'maso', 'nazev': 'Vepřová pečeně', 'nalozeno_g': 150, 'kcal': 390, 'bilkoviny_g': 28},
    {'id': 'brambory', 'nazev': 'Brambory', 'nalozeno_g': 170, 'kcal': 122, 'bilkoviny_g': 4},
    {'id': 'kapusta', 'nazev': 'Dušená kapusta', 'nalozeno_g': 150, 'kcal': 118, 'bilkoviny_g': 2},
]
PODILY = {'polevka': 0.0, 'maso': 0.4, 'brambory': 30 / 170, 'kapusta': 0.0}


def zaznam(vaha_g=108, podily=PODILY):
    """Záznam jídla ve stejném tvaru, jaký posílá app.js (ulozVysledek)."""
    v = S.spocitej([dict(s, recept=None) for s in SLOZKY], podily, vaha_g)
    return {
        'pacient': KOD, 'den': DNES, 'kdy': 'obed', 'jidlo_id': 'pecene',
        'nazev': 'Vepřová pečeně, brambory, kapusta, polévka',
        'slozky': [{k: s[k] for k in ('id', 'nazev', 'nalozeno_g', 'kcal', 'bilkoviny_g', 'podil_snedeno', 'snedeno_g',
                                      'zbylo_g', 'kcal_snedeno', 'bilkoviny_snedeno_g')} for s in v['slozky']],
        'vaha_g': v['souhrn']['vaha_g'], 'faktor': v['souhrn']['faktor'], 'rezim': 'ukazka',
        'kontrola': bool(v['kontrola']), 'cas': time.strftime('%Y-%m-%dT%H:%M:%S') + F._ted()[-6:],
    }, v['souhrn']


class Mapovani(unittest.TestCase):
    """Bez serveru: mapování na FHIR a zpět."""

    def test_ctvrtiny_p1146(self):
        self.assertEqual(F.ctvrtina(0.05)[0], '0')
        self.assertEqual(F.ctvrtina(0.25)[0], '1/4')
        self.assertEqual(F.ctvrtina(0.5)[0], '1/2')
        self.assertEqual(F.ctvrtina(0.63)[0], '3/4')
        self.assertEqual(F.ctvrtina(0.9)[0], '1')

    def test_observation_tam_a_zpet(self):
        z, sh = zaznam()
        obs = F.observation_jidla(F.over_zaznam(z), 'Patient/1')
        self.assertEqual(obs['resourceType'], 'Observation')
        self.assertEqual(obs['valueQuantity']['code'], '%')
        zpet = F.zaznam_z_observation(dict(obs, id='x'))
        self.assertAlmostEqual(zpet['kcal'], sh['kcal_snedeno'], delta=0.11)
        self.assertAlmostEqual(zpet['bilkoviny'], sh['bilkoviny_snedeno_g'], delta=0.11)
        self.assertAlmostEqual(zpet['procent'], 100 * sh['kcal_snedeno'] / sh['kcal'], delta=0.11)
        self.assertEqual(len(zpet['slozky']), 4)

    def test_spatny_zaznam(self):
        z, _ = zaznam()
        z['slozky'][0]['snedeno_g'] = 999
        with self.assertRaises(F.ChybaZaznamu):
            F.over_zaznam(z)


class Iris(unittest.TestCase):
    """Proti běžícímu IRIS FHIR."""

    @classmethod
    def setUpClass(cls):
        cls.r4, cls.r5 = F.klienti(timeout=30)
        try:
            cls.meta = cls.r4.metadata()
        except F.ChybaFhir as e:
            raise RuntimeError(f'IRIS neběží ({e.zprava}). Spusť integrace/spust-iris.sh')
        if cls.r5:
            try:
                cls.r5.metadata()
            except F.ChybaFhir:
                cls.r5 = None
        cls.uklid = []   # (klient, typ, id) ke smazání na konci
        # Testovací pacient (smyšlený, kód TEST-…)
        cls.pacient = cls.r4.vytvor(F.patient({'kod': KOD, 'jmeno': 'Test Testovací', 'vek': 80}))
        cls.uklid.append((cls.r4, 'Patient', cls.pacient['id']))

    @classmethod
    def tearDownClass(cls):
        for klient, typ, rid in reversed(getattr(cls, 'uklid', [])):
            try:
                klient.smaz(typ, rid)
            except F.ChybaFhir as e:
                print(f'  úklid: {typ}/{rid} se nesmazal ({e.zprava})')

    def _hlidej(self, vysledek):
        obs_id = vysledek['observation']['ref'].split('/')[1]
        if (self.r4, 'Observation', obs_id) not in self.uklid:
            self.uklid.append((self.r4, 'Observation', obs_id))
        ni = vysledek.get('nutrition_intake') or {}
        if ni.get('ref'):
            if not any(t == 'Patient' and k is self.r5 for k, t, _ in self.uklid):
                p5 = F.najdi_pacienta(self.r5, KOD)
                self.uklid.insert(1, (self.r5, 'Patient', p5['id']))
            ni_id = ni['ref'].split('/')[1]
            if (self.r5, 'NutritionIntake', ni_id) not in self.uklid:
                self.uklid.append((self.r5, 'NutritionIntake', ni_id))
        return obs_id

    def test_1_metadata(self):
        self.assertEqual(self.meta.get('resourceType'), 'CapabilityStatement')
        self.assertEqual(self.meta.get('fhirVersion'), '4.0.1')
        typy = {r['type'] for r in self.meta['rest'][0]['resource']}
        self.assertTrue({'Patient', 'Observation', 'Encounter'} <= typy)
        print(f'\n  {self.r4.zaklad}: FHIR {self.meta["fhirVersion"]} · {self.meta.get("software", {}).get("name")} '
              f'{self.meta.get("software", {}).get("version")}' + (f' · R5 {self.r5.zaklad}' if self.r5 else ' · bez R5'))

    def test_2_zapis_a_cteni(self):
        z, sh = zaznam()
        vysledek = F.zapis_jidla(self.r4, self.r5, z)
        obs_id = self._hlidej(vysledek)
        self.assertEqual(vysledek['pacient']['ref'], F.reference(self.pacient))

        # přečíst zpět stejně jako NIS: hledání podle pacienta a kódu
        zaznamy = F.zaznamy_pacienta(self.r4, F.reference(self.pacient))
        self.assertEqual(len(zaznamy), 1)
        zpet = zaznamy[0]
        self.assertEqual(zpet['id'], obs_id)
        self.assertEqual(zpet['identifikator'], f'{KOD}-{DNES}-obed')
        self.assertEqual(zpet['chod'], 'obed')
        self.assertAlmostEqual(zpet['kcal'], sh['kcal_snedeno'], delta=0.11)
        self.assertAlmostEqual(zpet['kcal_porce'], sh['kcal'], delta=0.11)
        self.assertAlmostEqual(zpet['bilkoviny'], sh['bilkoviny_snedeno_g'], delta=0.11)
        self.assertAlmostEqual(zpet['procent'], round(100 * sh['kcal_snedeno'] / sh['kcal'], 1), delta=0.11)
        self.assertAlmostEqual(zpet['zbytky_g'], 108, delta=0.01)
        self.assertEqual(zpet['ctvrtina'], F.ctvrtina(sh['kcal_snedeno'] / sh['kcal'])[0])
        maso = next(s for s in zpet['slozky'] if s['id'] == 'maso')
        self.assertAlmostEqual(maso['snedeno_g'], 150 - 72, delta=0.11)   # váha 108 g → 72 g masa zbylo
        self.assertAlmostEqual(maso['nalozeno_g'], 150, delta=0.01)
        print(f'\n  zapsáno {vysledek["observation"]["ref"]}: {zpet["procent"]} % · {zpet["kcal"]} kcal · '
              f'{zpet["bilkoviny"]} g bílkovin · P.1146 {zpet["ctvrtina_text"]} · {vysledek["trvani_ms"]} ms')

        if self.r5:
            ni = vysledek['nutrition_intake']
            self.assertIn('ref', ni, ni)
            ni_res = self.r5.cti('NutritionIntake', ni['ref'].split('/')[1])
            energie = next(i for i in ni_res['ingredientLabel'] if i['nutrient']['concept']['text'] == 'Energie')
            self.assertAlmostEqual(energie['amount']['value'], round(sh['kcal_snedeno']), delta=0.5)
            self.assertEqual(len(ni_res['consumedItem']), 4)
            print(f'  R5 {ni["ref"]}: energie {energie["amount"]["value"]} kcal')

    def test_3_oprava_je_nova_verze(self):
        z, _ = zaznam()
        prvni = F.zapis_jidla(self.r4, self.r5, z)
        self._hlidej(prvni)
        z2, sh2 = zaznam(vaha_g=60)   # sestra opravila váhu: méně zbytků, víc snědeno
        druhy = F.zapis_jidla(self.r4, self.r5, z2)
        self._hlidej(druhy)
        self.assertEqual(prvni['observation']['ref'], druhy['observation']['ref'])
        self.assertEqual(druhy['observation']['akce'], 'aktualizovano')
        self.assertGreater(int(druhy['observation']['verze']), int(prvni['observation']['verze']))
        zaznamy = F.zaznamy_pacienta(self.r4, F.reference(self.pacient))
        self.assertEqual(len(zaznamy), 1)
        self.assertAlmostEqual(zaznamy[0]['kcal'], sh2['kcal_snedeno'], delta=0.11)

    def test_4_cely_tok_pres_server_aplikace(self):
        httpd = S.ThreadingHTTPServer(('127.0.0.1', 0), S.Obsluha)
        vlakno = threading.Thread(target=httpd.serve_forever, daemon=True)
        vlakno.start()
        zaklad = f'http://127.0.0.1:{httpd.server_address[1]}'

        def volej(cesta, telo=None):
            data = json.dumps(telo).encode('utf-8') if telo is not None else None
            req = urllib.request.Request(zaklad + cesta, data=data, method='POST' if data else 'GET',
                                         headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=30) as odp:
                return json.loads(odp.read().decode('utf-8'))

        try:
            stav = volej('/api/fhir/stav')
            self.assertTrue(stav['pripojeno'], stav)
            z, sh = zaznam(vaha_g=90)
            vysledek = volej('/api/fhir/zapis', {'zaznam': z})
            self._hlidej(vysledek)
            nis = volej(f'/api/fhir/pacient/{KOD}')
            self.assertEqual(nis['pacient']['kod'], KOD)
            self.assertEqual(nis['zaznamy'][0]['ref'], vysledek['observation']['ref'])
            self.assertAlmostEqual(nis['zaznamy'][0]['kcal'], sh['kcal_snedeno'], delta=0.11)
            surovy = volej('/api/fhir/r4/' + vysledek['observation']['ref'])
            self.assertEqual(surovy['resourceType'], 'Observation')
            self.assertEqual(surovy['subject']['reference'], F.reference(self.pacient))
            print(f'\n  server aplikace: POST /api/fhir/zapis → {vysledek["observation"]["ref"]} → NIS čte '
                  f'{nis["zaznamy"][0]["procent"]} % · stav: {stav["pocet_zaznamu"]} záznamů v IRIS')
        finally:
            httpd.shutdown()
            httpd.server_close()


if __name__ == '__main__':
    unittest.main(verbosity=2)
