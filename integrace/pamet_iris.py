"""Dosyta · paměť zvážených podnosů v InterSystems IRIS (vektorové vyhledávání). Python 3.9, jen standardní knihovna.

K čemu to je:
  Fotka řekne, co na talíři zbylo, váha kolik. Jak se gramy z váhy rozdělí mezi složky (maso, příloha, zelenina…),
  zatím určují jen podíly z fotky. Fotka ale vidí plochu, ne hmotnost: hutné maso z ní vychází lehčí, nadýchaná
  příloha nebo zelenina těžší. Paměť to opravuje z podnosů, které se zvážily po složkách:
    1. každý zvážený podnos je v IRIS řádek s vektorem „co zbylo“ po 8 kategoriích (podíly z fotky),
    2. u nového podnosu IRIS najde nejpodobnější zvážené podnosy (VECTOR_COSINE, index HNSW),
    3. z jejich skutečných gramů po složkách se spočítá oprava po kategoriích a gramy z váhy se rozdělí znovu.
  Výsledek je návrh. V aplikaci ho člověk přijme tlačítkem „Použít zpřesnění“, nic se nemění potichu.

SQL jde přes REST API IRIS (/api/atelier/v1/<namespace>/action/query) na stejné adrese a se stejným přihlášením
jako FHIR server, takže aplikace nepotřebuje další ovladač.

Proměnné prostředí:
  DOSYTA_PAMET       „ne“ = paměť vypnutá
  DOSYTA_IRIS_URL    výchozí podle DOSYTA_FHIR_URL (http://localhost:32783)
  DOSYTA_IRIS_NS     namespace pro tabulku, výchozí USER
  DOSYTA_FHIR_USER, DOSYTA_FHIR_PASS   přihlášení (výchozí komunitní _SYSTEM / SYS z integrace/iris/)

Data v paměti z nahraj-pamet.py jsou ukázková (Zdroj = 'ukazka') a aplikace je tak označí. V pilotu se paměť plní
skutečným vážením po složkách. Do IRIS jde jen kód z lístečku, název jídla a čísla, nikdy fotka.
"""
import base64
import json
import os
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime

KATEGORIE = ['maso', 'priloha', 'zelenina', 'omacka', 'polevka', 'pecivo', 'mlecne', 'ostatni']
NAZVY_KATEGORII = {'maso': 'maso', 'priloha': 'příloha', 'zelenina': 'zelenina', 'omacka': 'omáčka', 'polevka': 'polévka',
                   'pecivo': 'pečivo', 'mlecne': 'mléčné', 'ostatni': 'ostatní'}
TABULKA = 'Dosyta.Podnos'
POCET_SOUSEDU = 5

# Pořadí je důležité: „Omáčka se zeleninou“ je omáčka, „Kuře na paprice“ je maso.
_KLICOVA_SLOVA = [
    ('polevka', ('polev', 'bujon', 'vyvar', 'borsc')),
    ('omacka', ('omack', 'stava')),
    ('maso', ('maso', 'kure', 'kurec', 'vepr', 'hove', 'ryba', 'pecen', 'rizek', 'kotlet', 'rolad', 'sunka', 'uzen',
              'frikas', 'platek', 'vejce', 'gulas')),
    ('priloha', ('brambor', 'ryze', 'rizot', 'testov', 'specle', 'knedl', 'kase', 'kuskus', 'bulgur', 'priloha', 'nudl',
                 'cizrn', 'cock')),
    ('zelenina', ('zelen', 'kapust', 'mrkev', 'hrach', 'hrasek', 'salat', 'okur', 'rajc', 'fazol', 'brokol', 'kvetak',
                  'zeli', 'spenat', 'calamad', 'paprik')),
    ('pecivo', ('pecivo', 'rohlik', 'chleb', 'houska', 'veka')),
    ('mlecne', ('mlecn', 'syr', 'jogurt', 'tvaroh', 'mlek', 'kakao', 'pomazank', 'eidam', 'hermelin', 'niva')),
]


class PametChyba(Exception):
    pass


_POSLEDNI_CHYBA = {'cas': 0.0, 'duvod': ''}   # po chybě spojení 60 s nezkoušíme, ať analýza na IRIS nečeká


def _bez_diakritiky(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text or '') if not unicodedata.combining(c)).lower()


def kategorie_slozky(slozka):
    text = _bez_diakritiky(f"{slozka.get('id', '')} {slozka.get('nazev', '')}")
    for kat, slova in _KLICOVA_SLOVA:
        if any(s in text for s in slova):
            return kat
    return 'ostatni'


# ---------------------------------------------------------------- připojení (REST API IRIS pro SQL)

def zapnuto():
    if os.environ.get('DOSYTA_PAMET', '').strip().lower() in ('ne', 'no', '0', 'off'):
        return False
    # IRIS vypnutý pro FHIR (DOSYTA_FHIR_URL=ne) a bez vlastní adresy = paměť taky vypnutá
    fhir = os.environ.get('DOSYTA_FHIR_URL', '').strip().lower()
    return not (fhir in ('ne', 'no', '0', 'off') and not os.environ.get('DOSYTA_IRIS_URL', '').strip())


def _zaklad():
    url = os.environ.get('DOSYTA_IRIS_URL', '').strip()
    if not url:
        fhir = os.environ.get('DOSYTA_FHIR_URL', '').strip() or 'http://localhost:32783/fhir/r4'
        p = urllib.parse.urlsplit(fhir)
        url = f'{p.scheme}://{p.netloc}'
    return url.rstrip('/')


def _namespace():
    return os.environ.get('DOSYTA_IRIS_NS', '').strip() or 'USER'


def _hlavicky():
    uzivatel = os.environ.get('DOSYTA_FHIR_USER', '_SYSTEM')
    heslo = os.environ.get('DOSYTA_FHIR_PASS', 'SYS')
    token = base64.b64encode(f'{uzivatel}:{heslo}'.encode()).decode()
    return {'Authorization': f'Basic {token}', 'Content-Type': 'application/json', 'Accept': 'application/json'}


def sql(dotaz, parametry=None, limit_s=8):
    """Spustí SQL v IRIS a vrátí (řádky jako seznam slovníků, čas v ms). Chyba IRIS → PametChyba."""
    adresa = f'{_zaklad()}/api/atelier/v1/{urllib.parse.quote(_namespace())}/action/query'
    telo = json.dumps({'query': dotaz, 'parameters': list(parametry or [])}).encode()
    pozadavek = urllib.request.Request(adresa, data=telo, headers=_hlavicky(), method='POST')
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(pozadavek, timeout=limit_s) as odp:
            data = json.loads(odp.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        try:
            data = json.loads(e.read().decode('utf-8') or '{}')
        except ValueError:
            raise PametChyba(f'IRIS odpověděl {e.code}.') from None
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise PametChyba(f'IRIS na {_zaklad()} neodpovídá ({getattr(e, "reason", e)}).') from None
    ms = round((time.perf_counter() - start) * 1000, 1)
    chyby = ((data.get('status') or {}).get('errors')) or []
    if chyby:
        prvni = chyby[0]
        raise PametChyba(str(prvni.get('error') if isinstance(prvni, dict) else prvni)[:300])
    obsah = ((data.get('result') or {}).get('content')) or []
    return [r for r in obsah if isinstance(r, dict)], ms


def _pole(radek, nazev):
    """IRIS může vrátit názvy sloupců s jinou velikostí písmen."""
    if nazev in radek:
        return radek[nazev]
    for k, v in radek.items():
        if k.lower() == nazev.lower():
            return v
    return None


# ---------------------------------------------------------------- tabulka a index

DDL_TABULKA = f"""CREATE TABLE {TABULKA} (
  Kod VARCHAR(64),
  Jidlo VARCHAR(200),
  Cas TIMESTAMP,
  Zdroj VARCHAR(32),
  GramyVaha DOUBLE,
  Foto VARCHAR(2000),
  Vazeno VARCHAR(2000),
  Profil VECTOR(DOUBLE, {len(KATEGORIE)})
)"""
DDL_INDEX = f"CREATE INDEX ProfilHNSW ON TABLE {TABULKA} (Profil) AS HNSW(Distance='Cosine')"


def zajisti_tabulku():
    """Založí tabulku a index HNSW, když chybí. Vrátí {'tabulka': …, 'index': 'HNSW' | None}."""
    stav = {'tabulka': 'existuje', 'index': None}
    try:
        sql(f'SELECT TOP 1 Kod FROM {TABULKA}')
    except PametChyba:
        sql(DDL_TABULKA)
        stav['tabulka'] = 'založena'
    try:
        sql(DDL_INDEX)
        stav['index'] = 'HNSW'
    except PametChyba as e:
        # index už existuje (to je v pořádku), nebo verze IRIS HNSW nemá: hledání pak jde bez indexu, výsledky stejné
        stav['index'] = 'HNSW' if 'exist' in str(e).lower() or 'already' in str(e).lower() else None
        if stav['index'] is None:
            stav['index_chyba'] = str(e)[:200]
    return stav


# ---------------------------------------------------------------- vektor podnosu a zpřesnění

def _vektor_text(vektor):
    return ','.join(f'{x:.6f}' for x in vektor)


def gramy_po_kategoriich(slozky, klic):
    vysledek = {k: 0.0 for k in KATEGORIE}
    for s in slozky:
        vysledek[kategorie_slozky(s)] += max(0.0, float(s.get(klic) or 0))
    return vysledek


def profil(gramy_kat):
    """Vektor „co zbylo“: podíl zbytků v každé kategorii (součet 1)."""
    celkem = sum(gramy_kat.values())
    if celkem <= 0:
        return None
    return [gramy_kat[k] / celkem for k in KATEGORIE]


SQL_SOUSEDE = (f'SELECT TOP {POCET_SOUSEDU} Kod, Jidlo, Zdroj, GramyVaha, Foto, Vazeno,\n'
               f'       VECTOR_COSINE(Profil, TO_VECTOR(?, DOUBLE)) AS Podobnost\n'
               f'FROM {TABULKA}\n'
               f'WHERE Vazeno IS NOT NULL\n'
               f'ORDER BY VECTOR_COSINE(Profil, TO_VECTOR(?, DOUBLE)) DESC')


def _json_pole(hodnota):
    """Sloupec s JSON: IRIS (Atelier API) ho vrátí buď jako text, nebo rovnou jako objekt."""
    if isinstance(hodnota, dict):
        return {k: float(v) for k, v in hodnota.items()}
    return json.loads(hodnota or '{}')


def zpresni(slozky, vaha_g):
    """Obal: paměť nikdy neshodí analýzu."""
    try:
        return _zpresni(slozky, vaha_g)
    except Exception as e:  # noqa: BLE001 — návrh zpřesnění je nepovinný
        return {'pripojeno': False, 'duvod': f'Paměť: {e}'[:300]}


def _zpresni(slozky, vaha_g):
    """slozky = výsledek výpočtu (id, nazev, nalozeno_g, cekano_g, zbylo_g). Vrátí slovník pro aplikaci.

    Nikdy nevyhazuje: když IRIS není nebo paměť nic nenajde, vrátí {'pripojeno': False/True, 'duvod': …}.
    """
    if not zapnuto():
        return {'pripojeno': False, 'duvod': 'Paměť je vypnutá (DOSYTA_PAMET).'}
    if not vaha_g or vaha_g <= 0:
        return {'pripojeno': False, 'duvod': 'Bez váhy není co rozdělovat.'}
    foto_kat = gramy_po_kategoriich(slozky, 'cekano_g')
    vektor = profil(foto_kat)
    if vektor is None:
        return {'pripojeno': False, 'duvod': 'Fotka zbytky nevidí, profil podnosu nejde sestavit.'}
    vt = _vektor_text(vektor)
    if time.time() - _POSLEDNI_CHYBA['cas'] < 60:
        return {'pripojeno': False, 'duvod': _POSLEDNI_CHYBA['duvod']}
    try:
        radky, ms = sql(SQL_SOUSEDE, [vt, vt], limit_s=3)
        pocet = _pole((sql(f'SELECT COUNT(*) AS Pocet FROM {TABULKA}', limit_s=3)[0] or [{}])[0], 'Pocet')
    except PametChyba as e:
        _POSLEDNI_CHYBA.update(cas=time.time(), duvod=str(e))
        return {'pripojeno': False, 'duvod': str(e)}

    sousede, opravy_citatel, opravy_jmenovatel = [], {k: 0.0 for k in KATEGORIE}, {k: 0.0 for k in KATEGORIE}
    for r in radky:
        try:
            foto = _json_pole(_pole(r, 'Foto'))      # Atelier API vrací JSON sloupce někdy už jako objekt
            vazeno = _json_pole(_pole(r, 'Vazeno'))
            podobnost = float(_pole(r, 'Podobnost') or 0)
        except (ValueError, TypeError):
            continue
        sf, sv = sum(foto.values()) or 0.0, sum(vazeno.values()) or 0.0
        if sf <= 0 or sv <= 0:
            continue
        for k in KATEGORIE:
            pf = foto.get(k, 0.0) / sf
            if pf >= 0.03:
                vaha = max(0.0, podobnost)
                opravy_citatel[k] += vaha * (vazeno.get(k, 0.0) / sv) / pf
                opravy_jmenovatel[k] += vaha
        sousede.append({'kod': _pole(r, 'Kod'), 'jidlo': _pole(r, 'Jidlo'), 'zdroj': _pole(r, 'Zdroj'),
                        'gramy_vaha': round(float(_pole(r, 'GramyVaha') or 0), 1), 'podobnost': round(podobnost, 4),
                        'foto_podily': {k: round(foto.get(k, 0.0) / sf, 3) for k in KATEGORIE if foto.get(k)},
                        'vazeno_podily': {k: round(vazeno.get(k, 0.0) / sv, 3) for k in KATEGORIE if vazeno.get(k)}})

    oprava = {k: (min(1.6, max(0.6, opravy_citatel[k] / opravy_jmenovatel[k])) if opravy_jmenovatel[k] > 0 else 1.0)
              for k in KATEGORIE}
    vahy = [max(0.0, float(s.get('cekano_g') or 0)) * oprava[kategorie_slozky(s)] for s in slozky]
    soucet = sum(vahy)
    rozdeleni = []
    for s, w in zip(slozky, vahy):
        nal = float(s.get('nalozeno_g') or 0)
        nove = min(nal, vaha_g * w / soucet) if soucet > 0 else float(s.get('zbylo_g') or 0)
        puvodne = float(s.get('zbylo_g') or 0)
        rozdeleni.append({'id': s.get('id'), 'nazev': s.get('nazev'), 'kategorie': kategorie_slozky(s),
                          'puvodne_g': round(puvodne, 1), 'zpresneno_g': round(nove, 1), 'rozdil_g': round(nove - puvodne, 1),
                          'podil_zbylo': round(nove / nal, 4) if nal else 0.0})
    zdroje = sorted({s['zdroj'] for s in sousede if s.get('zdroj')})
    return {
        'pripojeno': True,
        'pocet_podnosu': pocet,
        'pocet_sousedu': len(sousede),
        'sousede': sousede,
        'profil': {k: round(v, 3) for k, v in zip(KATEGORIE, vektor)},
        'oprava': {k: round(v, 3) for k, v in oprava.items() if v != 1.0},
        'rozdeleni': rozdeleni,
        'ms': ms,
        'sql': SQL_SOUSEDE.replace('?', f"'{vt}'"),
        'iris': f'{_zaklad()} · namespace {_namespace()} · {TABULKA}',
        'ukazkova_data': 'ukazka' in zdroje,
        'cas': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
    }


def uloz(kod, jidlo, slozky, vaha_g, vazeno_po_kategoriich=None, zdroj='stanice'):
    """Uloží podnos do paměti. Bez vážení po složkách (vazeno_po_kategoriich=None) slouží jen jako historie,
    do zpřesňování se nepočítá. Vrátí {'ulozeno': True} nebo {'ulozeno': False, 'duvod': …}."""
    if not zapnuto():
        return {'ulozeno': False, 'duvod': 'Paměť je vypnutá.'}
    foto_kat = gramy_po_kategoriich(slozky, 'cekano_g')
    vektor = profil(foto_kat)
    if vektor is None:
        return {'ulozeno': False, 'duvod': 'Prázdný profil.'}
    try:
        sql(f'INSERT INTO {TABULKA} (Kod, Jidlo, Cas, Zdroj, GramyVaha, Foto, Vazeno, Profil) '
            f'VALUES (?, ?, ?, ?, ?, ?, ?, TO_VECTOR(?, DOUBLE))',
            [str(kod or '')[:64], str(jidlo or '')[:200], datetime.now().strftime('%Y-%m-%d %H:%M:%S'), zdroj,
             float(vaha_g or 0), json.dumps({k: round(v, 1) for k, v in foto_kat.items() if v}),
             json.dumps({k: round(v, 1) for k, v in vazeno_po_kategoriich.items() if v}) if vazeno_po_kategoriich else None,
             _vektor_text(vektor)])
    except PametChyba as e:
        return {'ulozeno': False, 'duvod': str(e)}
    return {'ulozeno': True}


def stav():
    if not zapnuto():
        return {'pripojeno': False, 'duvod': 'Paměť je vypnutá (DOSYTA_PAMET).'}
    try:
        radky, ms = sql(f'SELECT Zdroj, COUNT(*) AS Pocet FROM {TABULKA} GROUP BY Zdroj')
    except PametChyba as e:
        return {'pripojeno': False, 'duvod': str(e), 'iris': _zaklad()}
    return {'pripojeno': True, 'iris': f'{_zaklad()} · namespace {_namespace()} · {TABULKA}', 'ms': ms,
            'zdroje': {_pole(r, 'Zdroj'): _pole(r, 'Pocet') for r in radky}}
