"""Dosyta · příprava a ověření paměti zvážených podnosů v IRIS (jedním příkazem). Python 3.9, jen standardní knihovna.

Spuštění z kořene repa (IRIS z integrace/iris/ musí běžet):
    python3 integrace/pamet_priprav.py            # tabulka + index HNSW, ukázková data, ověření, záznam pro web
    python3 integrace/pamet_priprav.py --jen-test # nic nemaže ani nenahrává, jen ověří dotaz

Co udělá:
  1. založí tabulku Dosyta.Podnos s vektorovým sloupcem a index HNSW (když chybí),
  2. smaže staré ukázkové řádky a nahraje 48 ukázkových podnosů zvážených po složkách (Zdroj = 'ukazka'),
  3. pustí skutečný dotaz pro ukázkový talíř z aplikace (pečeně, 108 g na váze) a ověří výsledek,
  4. uloží skutečnou odpověď IRIS do aplikace/pamet-zaznam.json. Statická ukázka na webu (bez serveru a bez IRIS)
     ji pak přehraje se štítkem „záznam dotazu z IRIS“.

Ukázková data jsou vymyšlená a tak označená: fotka u nich podceňuje hutné maso a omáčku a přeceňuje přílohu
a zeleninu (vidí plochu, ne hmotnost). Jak velké to zkreslení je doopravdy, ukáže až vážení po složkách v pilotu.
"""
import json
import os
import random
import sys

ZDE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ZDE)
import pamet_iris as pamet  # noqa: E402

KOREN = os.path.dirname(ZDE)
ZAZNAM = os.path.join(KOREN, 'aplikace', 'pamet-zaznam.json')

# Jídla podle jídelníčku FNUSA v aplikaci (aplikace/data.js): gramy naložené po kategoriích.
JIDLA = [
    ('Vepřová pečeně, brambory, kapusta', {'maso': 150, 'priloha': 170, 'zelenina': 150}),
    ('Kuřecí frikasé, špecle', {'maso': 110, 'omacka': 140, 'priloha': 250}),
    ('Kuřecí rizoto se sýrem', {'priloha': 250, 'maso': 90, 'zelenina': 110, 'mlecne': 30}),
    ('Kuře na paprice, knedlík', {'maso': 200, 'priloha': 150}),
    ('Smažená kotleta, brambory, okurek', {'maso': 130, 'priloha': 200, 'zelenina': 60}),
    ('Kuřecí plátek, rýže, čalamáda', {'maso': 120, 'priloha': 200, 'zelenina': 80}),
    ('Bramborový guláš s uzeninou', {'priloha': 200, 'maso': 60, 'omacka': 90}),
    ('Uzené maso, cizrnová kaše', {'maso': 100, 'priloha': 200}),
]
# Ukázkové zkreslení fotky (fotka / skutečnost): hutné věci z fotky vycházejí lehčí, nadýchané těžší.
ZKRESLENI = {'maso': 0.82, 'priloha': 1.06, 'zelenina': 1.25, 'omacka': 0.88, 'mlecne': 1.0, 'pecivo': 1.1, 'polevka': 1.0, 'ostatni': 1.0}
DILY = [0.0, 0.0, 0.1, 0.25, 0.4, 0.6, 0.85, 1.0]


def ukazkove_podnosy(pocet=48, seme=29):
    rnd = random.Random(seme)
    podnosy = []
    while len(podnosy) < pocet:
        nazev, porce = JIDLA[len(podnosy) % len(JIDLA)]
        pravda, foto = {}, {}
        for kat, g in porce.items():
            dil = rnd.choice(DILY)
            if kat == 'maso' and rnd.random() < 0.45:      # maso se v nemocnici nechává často
                dil = rnd.choice([0.6, 0.85, 1.0])
            t = dil * g * rnd.gauss(1.0, 0.05)
            if t <= 0.5:
                continue
            pravda[kat] = round(t, 1)
            foto[kat] = round(t * ZKRESLENI[kat] * rnd.gauss(1.0, 0.08), 1)
        if sum(pravda.values()) < 20:
            continue
        podnosy.append({'kod': f'U-{len(podnosy) + 1:03d}', 'jidlo': nazev, 'pravda': pravda, 'foto': foto})
    return podnosy


# Ukázkový talíř z aplikace (UKAZKY.model3d v aplikace/data.js): pečeně, na váze 108 g, z fotky maso 0,4 a brambory 30/170.
UKAZKA_SLOZKY = [
    {'id': 'polevka', 'nazev': 'Polévka', 'nalozeno_g': 200, 'cekano_g': 0.0, 'zbylo_g': 0.0},
    {'id': 'maso', 'nazev': 'Vepřová pečeně', 'nalozeno_g': 150, 'cekano_g': 60.0, 'zbylo_g': 72.0},
    {'id': 'brambory', 'nazev': 'Brambory', 'nalozeno_g': 170, 'cekano_g': 30.0, 'zbylo_g': 36.0},
    {'id': 'kapusta', 'nazev': 'Dušená kapusta', 'nalozeno_g': 150, 'cekano_g': 0.0, 'zbylo_g': 0.0},
]
UKAZKA_VAHA = 108.0


def main():
    jen_test = '--jen-test' in sys.argv
    print(f'IRIS: {pamet._zaklad()} · namespace {pamet._namespace()}')
    if not jen_test:
        stav = pamet.zajisti_tabulku()
        print(f'Tabulka {pamet.TABULKA}: {stav["tabulka"]} · index: {stav["index"] or "bez HNSW (" + stav.get("index_chyba", "") + ")"}')
        pamet.sql(f"DELETE FROM {pamet.TABULKA} WHERE Zdroj = 'ukazka'")
        podnosy = ukazkove_podnosy()
        for p in podnosy:
            slozky = [{'id': k, 'nazev': pamet.NAZVY_KATEGORII[k], 'cekano_g': g} for k, g in p['foto'].items()]
            vysl = pamet.uloz(p['kod'], p['jidlo'], slozky, sum(p['pravda'].values()), p['pravda'], zdroj='ukazka')
            if not vysl.get('ulozeno'):
                raise SystemExit(f'Zápis podnosu {p["kod"]} selhal: {vysl.get("duvod")}')
        print(f'Nahráno {len(podnosy)} ukázkových podnosů zvážených po složkách.')

    v = pamet.zpresni(UKAZKA_SLOZKY, UKAZKA_VAHA)
    if not v.get('pripojeno'):
        raise SystemExit(f'Dotaz selhal: {v.get("duvod")}')
    print(f'\nDotaz ({v["ms"]} ms, v paměti {v["pocet_podnosu"]} podnosů):\n{v["sql"]}\n')
    for s in v['sousede']:
        print(f'  {s["podobnost"]:.3f}  {s["kod"]}  {s["jidlo"]}  ({s["gramy_vaha"]} g, {s["zdroj"]})')
    print('\nRozdělení 108 g:')
    for r in v['rozdeleni']:
        if r['puvodne_g'] or r['zpresneno_g']:
            print(f'  {r["nazev"]}: {r["puvodne_g"]} g → {r["zpresneno_g"]} g ({r["rozdil_g"]:+} g)')

    # kontroly
    assert v['pocet_sousedu'] >= 3, 'Paměť vrátila málo podobných podnosů.'
    pod = [s['podobnost'] for s in v['sousede']]
    assert pod == sorted(pod, reverse=True), 'Podobné podnosy nejsou seřazené podle podobnosti.'
    soucet = sum(r['zpresneno_g'] for r in v['rozdeleni'])
    assert abs(soucet - UKAZKA_VAHA) < 0.6, f'Zpřesněné gramy nedávají váhu ({soucet} g).'
    print('\nKontroly prošly: řazení podle VECTOR_COSINE, součet sedí na váhu.')

    with open(ZAZNAM, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'ukazka': 'model3d', 'vaha_g': UKAZKA_VAHA, 'pamet': v}, f, ensure_ascii=False, indent=1)
    print(f'Záznam skutečné odpovědi IRIS pro statickou ukázku: {os.path.relpath(ZAZNAM, KOREN)}')


if __name__ == '__main__':
    try:
        main()
    except pamet.PametChyba as e:
        raise SystemExit(f'IRIS: {e}')
