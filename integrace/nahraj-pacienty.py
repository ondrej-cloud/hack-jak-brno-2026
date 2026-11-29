#!/usr/bin/env python3
"""Dosyta · jednorázově nahraje smyšlené pacienty z aplikace/data.js do IRIS FHIR.

  python3 integrace/nahraj-pacienty.py            # R4: Patient + Encounter (pokoj) + Observation (hmotnost), R5: Patient
  python3 integrace/nahraj-pacienty.py --smazat   # smaže záznamy Dosyty i pacienty (začít načisto)

Skript je opakovatelný: pacient s kódem z lístečku, který už v IRIS je, se jen aktualizuje.
Adresy a přihlášení: proměnné DOSYTA_FHIR_URL, DOSYTA_FHIR_R5_URL, DOSYTA_FHIR_USER, DOSYTA_FHIR_PASS (viz dosyta_fhir.py).
Všechno jsou UKÁZKOVÁ DATA (vymyšlení pacienti), žádná skutečná osoba.
"""
import argparse
import os
import re
import sys

ZDE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ZDE)
import dosyta_fhir as F  # noqa: E402

DATA_JS = os.path.join(os.path.dirname(ZDE), 'aplikace', 'data.js')
RADEK = re.compile(r"\{\s*id:\s*'(?P<kod>[^']+)',\s*jmeno:\s*'(?P<jmeno>[^']+)',\s*vek:\s*(?P<vek>\d+),\s*"
                   r"kg:\s*(?P<kg>\d+(?:\.\d+)?),\s*pokoj:\s*'(?P<pokoj>[^']+)'")


def pacienti_z_data_js(cesta=DATA_JS):
    """Pacienti z aplikace/data.js (jediný zdroj pravdy pro ukázku)."""
    with open(cesta, encoding='utf-8') as f:
        text = f.read()
    blok = text[text.index('const PACIENTI'):]
    blok = blok[:blok.index('];')]
    pacienti = [{'kod': m['kod'], 'jmeno': m['jmeno'], 'vek': int(m['vek']), 'kg': float(m['kg']), 'pokoj': m['pokoj']}
                for m in RADEK.finditer(blok)]
    if not pacienti:
        raise SystemExit(f'V {cesta} jsem nenašel žádné pacienty.')
    return pacienti


def nahraj(r4, r5, pacienti, vypis=print):
    hotovo = []
    for p in pacienti:
        pat, akce = r4.uloz_podle_identifikatoru(F.patient(p), F.SYSTEM_LISTECEK, p['kod'])
        ref = F.reference(pat)
        pobyt, _ = r4.uloz_podle_identifikatoru(F.encounter(p, ref), F.SYSTEM_POBYT, p['kod'])
        r4.uloz_podle_identifikatoru(F.observation_vaha(p, ref, F.reference(pobyt)), F.SYSTEM_VAHA, p['kod'])
        radek = f'  {p["kod"]}  {p["jmeno"]:<14} pokoj {p["pokoj"]:<3} {p["kg"]:.0f} kg   R4 {ref:<12} {F.reference(pobyt):<14} ({akce})'
        if r5:
            try:
                pat5, _ = r5.uloz_podle_identifikatoru(F.patient(p), F.SYSTEM_LISTECEK, p['kod'])
                radek += f'   R5 {F.reference(pat5)}'
            except F.ChybaFhir as e:
                radek += f'   R5 chyba: {e.zprava}'
        vypis(radek)
        hotovo.append(pat)
    return hotovo


def smaz_vse(r4, r5, vypis=print):
    """Smaže všechno, co Dosyta do IRIS zapsala (záznamy jídla, hmotnosti, pobyty, pacienty)."""
    def pryc(klient, typ, parametry):
        n = 0
        for r in klient.hledej(typ, parametry, max_stran=20):
            klient.smaz(typ, r['id'])
            n += 1
        return n
    n = pryc(r4, 'Observation', {'code': F.HLEDAT_JIDLA})
    n += pryc(r4, 'Observation', {'identifier': f'{F.SYSTEM_VAHA}|'})
    n += pryc(r4, 'Encounter', {'identifier': f'{F.SYSTEM_POBYT}|'})
    n += pryc(r4, 'Patient', {'identifier': f'{F.SYSTEM_LISTECEK}|'})
    vypis(f'R4: smazáno {n} resources')
    if r5:
        try:
            m = pryc(r5, 'NutritionIntake', {'identifier': f'{F.SYSTEM_ZAZNAM}|'})
            m += pryc(r5, 'Patient', {'identifier': f'{F.SYSTEM_LISTECEK}|'})
            vypis(f'R5: smazáno {m} resources')
        except F.ChybaFhir as e:
            vypis(f'R5: {e.zprava}')


def main():
    sys.stdout.reconfigure(line_buffering=True)
    parser = argparse.ArgumentParser(description='Nahraje smyšlené pacienty Dosyty do IRIS FHIR.')
    parser.add_argument('--smazat', action='store_true', help='smazat záznamy a pacienty Dosyty z IRIS')
    volby = parser.parse_args()
    r4, r5 = F.klienti(timeout=30)
    if not r4:
        raise SystemExit('Napojení je vypnuté (DOSYTA_FHIR_URL).')
    try:
        meta = r4.metadata()
        print(f'FHIR {meta.get("fhirVersion")} na {r4.zaklad} · {(meta.get("software") or {}).get("name", "")}'
              f' {(meta.get("software") or {}).get("version", "")}')
        if r5:
            try:
                print(f'FHIR {r5.metadata().get("fhirVersion")} na {r5.zaklad}')
            except F.ChybaFhir as e:
                print(f'R5 endpoint {r5.zaklad} nejde ({e.zprava}), nahrávám jen R4.')
                r5 = None
        if volby.smazat:
            smaz_vse(r4, r5)
            return
        pacienti = pacienti_z_data_js()
        print(f'Nahrávám {len(pacienti)} smyšlených pacientů z aplikace/data.js:')
        nahraj(r4, r5, pacienti)
        print('Hotovo.')
    except F.ChybaFhir as e:
        raise SystemExit(f'{e.zprava}\n  {e.detail or ""}')


if __name__ == '__main__':
    main()
