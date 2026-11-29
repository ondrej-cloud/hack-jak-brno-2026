#!/usr/bin/env python3
"""Dosyta · jednorázově nahraje smyšlené pacienty z aplikace/data.js do IRIS FHIR.

  python3 integrace/nahraj-pacienty.py              # R4: Patient + Encounter (pokoj) + Observation (hmotnost), R5: Patient,
                                                    # k tomu ukázkový oběd pacienta 4127 (R4 Observation + R5 NutritionIntake)
  python3 integrace/nahraj-pacienty.py --bez-obeda  # jen pacienti, karta NIS začne prázdná
  python3 integrace/nahraj-pacienty.py --smazat     # smaže záznamy Dosyty i pacienty (začít načisto)

Skript je opakovatelný: pacient s kódem z lístečku, který už v IRIS je, se jen aktualizuje. Ukázkový oběd má stejný
identifikátor jako uložení na Stanici (4127-2026-11-29-obed), takže se jen přepíše na novou verzi, nevznikne duplikát.
Adresy a přihlášení: proměnné DOSYTA_FHIR_URL, DOSYTA_FHIR_R5_URL, DOSYTA_FHIR_USER, DOSYTA_FHIR_PASS (viz dosyta_fhir.py).
Všechno jsou UKÁZKOVÁ DATA (vymyšlení pacienti), žádná skutečná osoba.
"""
import argparse
import os
import re
import sys
from datetime import datetime

ZDE = os.path.dirname(os.path.abspath(__file__))
APLIKACE = os.path.join(os.path.dirname(ZDE), 'aplikace')
sys.path.insert(0, ZDE)
import dosyta_fhir as F  # noqa: E402

DATA_JS = os.path.join(APLIKACE, 'data.js')
RADEK = re.compile(r"\{\s*id:\s*'(?P<kod>[^']+)',\s*jmeno:\s*'(?P<jmeno>[^']+)',\s*vek:\s*(?P<vek>\d+),\s*"
                   r"kg:\s*(?P<kg>\d+(?:\.\d+)?),\s*pokoj:\s*'(?P<pokoj>[^']+)'")
SLOZKA = re.compile(r"S\('(?P<id>[a-z0-9_-]+)',\s*'(?P<nazev>[^']+)',\s*'[^']+',\s*(?P<g>\d+(?:\.\d+)?),\s*"
                    r"(?P<kcal>\d+(?:\.\d+)?),\s*(?P<b>\d+(?:\.\d+)?)")

# Ukázkový oběd, aby karta NIS nebyla po spuštění prázdná: Jaroslav N. (lísteček 4127) 29. 11. 2026, stejný příklad
# jako Stanice → Přehrát (jídlo „pecene“, 3D talíř, váha zbytků 108 g). Čísla spočítá spocitej() ze serveru aplikace
# a zápis jde stejným mapováním jako uložení na Stanici (dosyta_fhir.zapis_jidla), jen se štítkem ukazkova-data.
# Vyjde: maso zbylo 72 g, brambory 36 g, snědl 69 % energie (482 z 695 kcal), 24,8 g bílkovin, P.1146 „¾ porce“.
UKAZKOVY_OBED = {'pacient': '4127', 'den': '2026-11-29', 'kdy': 'obed', 'jidlo': 'pecene', 'ukazka': 'model3d',
                 'vaha_g': 108, 'ulozeno': (12, 30)}   # ulozeno = kdy stanice záznam zapsala (oběd je v 11:45)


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


def jidlo_z_data_js(jidlo_id, cesta=DATA_JS):
    """Název a složky jídla ve stanici (JIDLA v aplikace/data.js): [{id, nazev, nalozeno_g, kcal, bilkoviny_g}]."""
    with open(cesta, encoding='utf-8') as f:
        text = f.read()
    blok = text[text.index('const JIDLA'):]
    blok = blok[blok.index(f"id: '{jidlo_id}'"):]
    blok = blok[:blok.index('\n    },')]
    nazev = re.search(r"nazev:\s*'([^']+)'", blok)
    slozky = [{'id': m['id'], 'nazev': m['nazev'], 'recept': None, 'nalozeno_g': float(m['g']),
               'kcal': float(m['kcal']), 'bilkoviny_g': float(m['b'])} for m in SLOZKA.finditer(blok)]
    if not nazev or not slozky:
        raise SystemExit(f'V {cesta} jsem nenašel jídlo {jidlo_id}.')
    return nazev.group(1), slozky


def ukazkovy_obed(o=UKAZKOVY_OBED):
    """Záznam oběda ve stejném tvaru, jaký po uložení na Stanici posílá app.js (ulozVysledek → zaznamProIris)."""
    os.environ['DOSYTA_BEZ_VENV'] = '1'   # server.py se při importu nemá přepnout do .venv
    sys.path.insert(0, APLIKACE)
    import server as S  # noqa: E402  (jen výpočet, server se nespouští)
    nazev, slozky = jidlo_z_data_js(o['jidlo'])
    podily, jistoty, _, obecny = S.ukazkovy_odhad(o['ukazka'], slozky)
    if obecny:
        raise SystemExit(f'Ukázkový odhad {o["ukazka"]} nesedí na složky jídla {o["jidlo"]} v aplikace/data.js.')
    v = S.spocitej(slozky, podily, o['vaha_g'], jistoty)
    hod, minuta = o['ulozeno']
    cas = datetime.strptime(o['den'], '%Y-%m-%d').replace(hour=hod, minute=minuta).astimezone()
    return {
        'pacient': o['pacient'], 'den': o['den'], 'kdy': o['kdy'], 'jidlo_id': o['jidlo'], 'nazev': nazev,
        'slozky': [{k: s[k] for k in ('id', 'nazev', 'nalozeno_g', 'kcal', 'bilkoviny_g', 'podil_snedeno', 'snedeno_g',
                                      'zbylo_g', 'kcal_snedeno', 'bilkoviny_snedeno_g')} for s in v['slozky']],
        'vaha_g': v['souhrn']['vaha_g'], 'faktor': v['souhrn']['faktor'], 'rezim': 'ukazka',
        'kontrola': bool(v['kontrola']), 'cas': cas.isoformat(timespec='seconds'),
    }


def nahraj_obed(r4, r5, vypis=print):
    """Ukázkový oběd pacienta 4127 do IRIS (upsert podle identifikátoru záznamu, jako Stanice)."""
    z = ukazkovy_obed()
    vysledek = F.zapis_jidla(r4, r5, z, ukazkova_data=True)
    sh = F.souhrn(F.over_zaznam(z))
    zbytky = ', '.join(f'{s["id"]} {s["zbylo_g"]:.0f} g' for s in z['slozky'] if s['zbylo_g'] >= 0.5)
    ni = vysledek.get('nutrition_intake') or {}
    r5_text = f' + R5 {ni["ref"]}' if ni.get('ref') else (f'   R5 chyba: {ni["chyba"]}' if ni.get('chyba') else '')
    bilkoviny = f'{sh["bilkoviny_snedeno_g"]:.1f}'.replace('.', ',')
    vypis(f'Ukázkový oběd {z["pacient"]} ({F.identifikator_zaznamu(z)}): zbytky {z["vaha_g"]:.0f} g ({zbytky}), '
          f'snědl {100 * sh["podil"]:.0f} %, {sh["kcal_snedeno"]:.0f} kcal, {bilkoviny} g bílkovin, '
          f'P.1146 {F.ctvrtina(sh["podil"])[1]}')
    vypis(f'  R4 {vysledek["observation"]["ref"]} verze {vysledek["observation"]["verze"]} '
          f'({vysledek["observation"]["akce"]}){r5_text}')
    return vysledek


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
    parser.add_argument('--bez-obeda', action='store_true', help='nenahrávat ukázkový oběd pacienta 4127')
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
        if not volby.bez_obeda:
            nahraj_obed(r4, r5)
        print('Hotovo.')
    except F.ChybaFhir as e:
        raise SystemExit(f'{e.zprava}\n  {e.detail or ""}')


if __name__ == '__main__':
    main()
