#!/usr/bin/env python3
"""Dosyta · server aplikace (Python 3.9, standardní knihovna + volitelně SDK anthropic).

Spuštění z kořene repa:   python3 aplikace/server.py      → http://localhost:8787
Server sám přejde na python z aplikace/.venv, pokud existuje (tam je knihovna anthropic).

Volby:
  --port 8787   jiný port (nebo proměnná PORT)
  --sit         poslouchat na celé místní síti (tablet, telefon). Bez ní jen tento počítač.
  --ukazka      vždy ukázkový režim, i když je klíč uložený (zkouška prezentace bez útraty)

Klíč Claude API: proměnná ANTHROPIC_API_KEY, nebo soubor .local/anthropic-api-key v kořeni repa
(uloží ho `python3 aplikace/nastav_klic.py`). Bez klíče běží UKÁZKOVÝ REŽIM s předpočítanými odhady.

Soukromí: do Clauda jde jen fotka jídla a seznam složek z jídelníčku. Nikdy kód z lístečku, jméno ani jiné údaje
pacienta. Kód z lístečku a čísla z měření jdou jen do FHIR serveru nemocnice (InterSystems IRIS, integrace/).

Napojení na IRIS FHIR (integrace/README.md):
  POST /api/fhir/zapis            uložené jídlo → R4 Observation (+ R5 NutritionIntake)
  GET  /api/fhir/stav             spojení, verze FHIR, počet záznamů
  GET  /api/fhir/pacienti         pacienti v IRIS (pro obrazovku NIS)
  GET  /api/fhir/pacient/<kód>    hlavička pacienta a záznamy jídla, jak je čte NIS
  GET  /api/fhir/r4|r5/<Typ>/<id> surový FHIR JSON z IRIS (proxy, prohlížeč nemá s IRIS CORS ani heslo)
  GET  /api/pamet/stav            paměť zvážených podnosů v IRIS (integrace/pamet_iris.py)
  POST /api/pamet/uloz            uložený podnos do paměti (historie); návrh zpřesnění vrací /api/analyza v poli pamet
Adresa a přihlášení: DOSYTA_FHIR_URL, DOSYTA_FHIR_R5_URL, DOSYTA_FHIR_USER, DOSYTA_FHIR_PASS (výchozí lokální IRIS).
"""
import os
import sys

ZDE = os.path.dirname(os.path.abspath(__file__))
VENV = os.path.join(ZDE, '.venv')
VENV_PYTHON = os.path.join(VENV, 'bin', 'python')

# Když existuje aplikace/.venv a neběžíme z něj, spustíme se znovu jeho pythonem (kvůli knihovně anthropic).
if (os.path.exists(VENV_PYTHON)
        and os.path.realpath(sys.prefix) != os.path.realpath(VENV)
        and not os.environ.get('DOSYTA_BEZ_VENV')):
    os.environ['DOSYTA_BEZ_VENV'] = '1'  # pojistka proti smyčce
    os.execv(VENV_PYTHON, [VENV_PYTHON, os.path.abspath(__file__)] + sys.argv[1:])

import argparse
import base64
import binascii
import json
import re
import socket
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

try:
    import anthropic
except ImportError:  # ukázkový režim knihovnu nepotřebuje
    anthropic = None

KOREN_REPA = os.path.dirname(ZDE)
SOUBOR_KLICE = os.path.join(KOREN_REPA, '.local', 'anthropic-api-key')

# Napojení na FHIR server (InterSystems IRIS for Health), modul je v integrace/dosyta_fhir.py.
sys.path.insert(0, os.path.join(KOREN_REPA, 'integrace'))
try:
    import dosyta_fhir as fhir
except ImportError:  # bez složky integrace běží aplikace dál, jen bez IRIS
    fhir = None
# Paměť zvážených podnosů v IRIS (vektorové vyhledávání), modul je v integrace/pamet_iris.py. Bez IRIS se jen neukáže.
try:
    import pamet_iris as pamet
except ImportError:
    pamet = None
MODEL = 'claude-opus-5-5'
MAX_TELO = 16 * 1024 * 1024          # největší přijatý požadavek (fotka v base64)
MAX_OBRAZEK = 10 * 1024 * 1024       # největší fotka po dekódování
POVOLENE_PRIPONY = {'.html', '.css', '.js', '.mjs', '.jpg', '.jpeg', '.png', '.svg', '.webp', '.ico', '.json', '.woff2', '.glb', '.mp4'}


class ChybaAnalyzy(Exception):
    """Chyba, kterou ukážeme v rozhraní (česky, bez technických podrobností)."""

    def __init__(self, zprava, kod=502, detail=None):
        super().__init__(zprava)
        self.zprava = zprava
        self.kod = kod
        self.detail = detail


VYNUTIT_UKAZKU = False  # nastaví volba --ukazka


def nacti_klic():
    """Klíč čteme při každém požadavku, takže po `nastav_klic.py` není potřeba restart."""
    if VYNUTIT_UKAZKU:
        return None
    klic = os.environ.get('ANTHROPIC_API_KEY', '').strip()
    if klic:
        return klic
    try:
        with open(SOUBOR_KLICE, encoding='utf-8') as f:
            return f.read().strip() or None
    except OSError:
        return None


# ---------------------------------------------------------------- výpočet: fotka + váha → snědeno po složkách

def _kolo(x, mista=1):
    return round(float(x), mista)


def spocitej(slozky, podily, vaha_g, jistoty=None):
    """Spojí odhad z fotky s váhou a spočítá snědeno po složkách.

    slozky:  [{id, nazev, nalozeno_g, kcal, bilkoviny_g}] z jídelníčku (receptura)
    podily:  {id: díl naložené porce, který podle fotky zbyl, 0–1}
    vaha_g:  skutečné gramy zbytků z váhy, nebo None (bez váhy)

    Čekané gramy zbytků = díl × naloženo. Když známe váhu, přepočítáme čekané gramy všech složek
    poměrem na skutečný součet (čekali jsme 60 + 30 g, váha ukáže 108 g → 72 g a 36 g).
    Dělí se podle hmotnosti, ne podle plochy na fotce.
    """
    jistoty = jistoty or {}
    cekano = {s['id']: max(0.0, min(1.0, podily.get(s['id'], 0.0))) * s['nalozeno_g'] for s in slozky}
    soucet = sum(cekano.values())
    nalozeno_celkem = sum(s['nalozeno_g'] for s in slozky)
    kontrola = []
    faktor = None

    if vaha_g is None:
        zbylo = dict(cekano)
    elif vaha_g <= 0:
        zbylo = {k: 0.0 for k in cekano}
        if soucet >= 25:
            kontrola.append(f'Váha ukazuje 0 g, ale na fotce zbytky jsou (odhad {soucet:.0f} g). Je kbelík vynulovaný?')
    elif soucet < 1:
        # Fotka zbytky nevidí, váha ano: rozdělíme podle naložených gramů a označíme ke kontrole.
        zbylo = {s['id']: vaha_g * s['nalozeno_g'] / nalozeno_celkem for s in slozky}
        kontrola.append(f'Na fotce zbytky nevidíme, váha ukazuje {vaha_g:.0f} g. Zkontroluj koš (ubrousek, obal, víčko).')
    else:
        faktor = vaha_g / soucet
        zbylo = {k: v * faktor for k, v in cekano.items()}
        rozdil = abs(vaha_g - soucet)
        if rozdil > max(40.0, 0.35 * max(soucet, vaha_g)):
            kontrola.append(f'Fotka a váha se hodně rozcházejí (z fotky {soucet:.0f} g, váha {vaha_g:.0f} g). '
                            'Zkontroluj koš, většinou je v něm ubrousek nebo víčko.')

    # Zbytek nemůže být větší než naložená porce.
    preteklo = 0.0
    for s in slozky:
        if zbylo[s['id']] > s['nalozeno_g']:
            preteklo += zbylo[s['id']] - s['nalozeno_g']
            zbylo[s['id']] = float(s['nalozeno_g'])
    if preteklo >= 10:
        kontrola.append(f'Váha ukazuje o {preteklo:.0f} g víc, než se podle jídelníčku naložilo. Zkontroluj koš nebo porci.')

    vysledne = []
    for s in slozky:
        nal = float(s['nalozeno_g'])
        z = zbylo[s['id']]
        sn = max(0.0, nal - z)
        podil_sn = sn / nal if nal else 0.0
        vysledne.append({
            'id': s['id'],
            'nazev': s['nazev'],
            'nalozeno_g': _kolo(nal),
            'kcal': _kolo(s['kcal']),
            'bilkoviny_g': _kolo(s['bilkoviny_g']),
            'podil_zbylo_foto': _kolo(podily.get(s['id'], 0.0), 3),
            'jistota': jistoty.get(s['id'], 'stredni'),
            'cekano_g': _kolo(cekano[s['id']]),
            'zbylo_g': _kolo(z),
            'snedeno_g': _kolo(sn),
            'podil_snedeno': _kolo(podil_sn, 3),
            'kcal_snedeno': _kolo(s['kcal'] * podil_sn),
            'bilkoviny_snedeno_g': _kolo(s['bilkoviny_g'] * podil_sn),
        })

    kcal = sum(s['kcal'] for s in slozky)
    bilk = sum(s['bilkoviny_g'] for s in slozky)
    kcal_sn = sum(v['kcal_snedeno'] for v in vysledne)
    bilk_sn = sum(v['bilkoviny_snedeno_g'] for v in vysledne)
    return {
        'slozky': vysledne,
        'souhrn': {
            'nalozeno_g': _kolo(nalozeno_celkem),
            'zbylo_g': _kolo(sum(v['zbylo_g'] for v in vysledne)),
            'snedeno_g': _kolo(sum(v['snedeno_g'] for v in vysledne)),
            'kcal': _kolo(kcal),
            'kcal_snedeno': _kolo(kcal_sn),
            'bilkoviny_g': _kolo(bilk),
            'bilkoviny_snedeno_g': _kolo(bilk_sn),
            'podil_kcal': _kolo(kcal_sn / kcal, 3) if kcal else None,
            'podil_bilkovin': _kolo(bilk_sn / bilk, 3) if bilk else None,
            'odhad_foto_g': _kolo(soucet),
            'vaha_g': None if vaha_g is None else _kolo(vaha_g),
            'faktor': None if faktor is None else _kolo(faktor, 3),
        },
        'kontrola': kontrola,
    }


# ---------------------------------------------------------------- ukázkový režim (bez klíče)

# Předpočítané odhady z fotky pro ukázkové fotky z měření 28. 11. (díl porce, který zbyl).
# Nastavené ručně podle fotek, ne výstup modelu (rozpis rizota na suroviny je ukázka). Skutečné výstupy modelu
# z testu jsou v podklady/test-api/vysledky.json; ten test se ptal na celkové gramy, ne na díl složky.
UKAZKOVE_ODHADY = {
    'model3d': {'podily': {'polevka': 0.0, 'maso': 0.4, 'brambory': 30 / 170, 'kapusta': 0.0},
                'jistoty': {'polevka': 'stredni', 'maso': 'vysoka', 'brambory': 'vysoka', 'kapusta': 'stredni'},
                'poznamka': 'Ukázka z 3D modelu: na talíři zbyly plátky masa a půlky brambor, polévka a kapusta jsou snědené.'},
    '104437': {'podily': {'ryze': 0.36, 'kure': 0.55, 'zelenina': 0.42, 'syr': 0.65},
               'jistoty': {'ryze': 'stredni', 'kure': 'stredni', 'zelenina': 'stredni', 'syr': 'nizka'},
               'poznamka': 'Zbyly hlavně kousky masa, rýže je víc snědená. Sýr je rozteklý, jeho díl je méně jistý.'},
    '103359': {'podily': {'kure': 0.97, 'omacka': 0.97, 'specle': 0.98}, 'jistoty': {'kure': 'vysoka', 'omacka': 'vysoka', 'specle': 'vysoka'},
               'poznamka': 'Talíř vypadá nedotčeně.'},
    '103310': {'podily': {'polevka': 0.97}, 'jistoty': {'polevka': 'stredni'},
               'poznamka': 'Polévka podle hladiny v misce, skoro plná.'},
}


def ukazkovy_odhad(ukazka, slozky):
    odhad = UKAZKOVE_ODHADY.get(ukazka or '')
    ids = {s['id'] for s in slozky}
    if odhad and set(odhad['podily']) == ids:
        return odhad['podily'], odhad['jistoty'], odhad['poznamka'], False
    obecne = {s['id']: 0.5 for s in slozky}
    return obecne, {k: 'nizka' for k in obecne}, ('Bez klíče API vlastní fotku nevyhodnotíme. '
                                                  'Ukazujeme obecný ukázkový odhad: zbyla polovina každé složky.'), True


# ---------------------------------------------------------------- Claude API

POKYN = """Jsi součást systému Dosyta v nemocniční kuchyni. Na fotce je talíř nebo miska s tím, co pacient po jídle nechal.
Z jídelníčku víme, co se naložilo:

Jídlo: {jidlo}
{seznam}

U každé složky odhadni, jaký díl naložené porce na talíři zbyl. podil_zbylo: 0 = snědeno všechno, 1 = nedotčeno, 0.5 = zbyla polovina.
Smíšené jídlo (třeba rizoto nebo guláš) je rozepsané na suroviny podle receptury. Odhadni podíl zvlášť pro každou surovinu:
když pacient vybral jen něco (zbyly kousky masa, rýže je snědená), podíly se liší; když jedl rovnoměrně, dej všem surovinám stejný podíl.
Do zbytek_g dej odhad gramů zbytku té složky. Do jistota dej, jak si jsi jistý: nizka třeba u kaší, polévek a omáček, nebo když je jídlo zakryté.
Předměty, které nejsou jídlo (ubrousek, obal, příbor, víčko), nepočítej. Když je něco takového na talíři, nebo je jídlo schované,
napiš to jednou krátkou českou větou do poznamka. Jinak dej do poznamka prázdný řetězec.
Uveď každou složku ze seznamu právě jednou, s id přesně podle seznamu."""


def _schema(ids):
    return {
        'type': 'object',
        'additionalProperties': False,
        'required': ['slozky', 'poznamka'],
        'properties': {
            'slozky': {
                'type': 'array',
                'items': {
                    'type': 'object',
                    'additionalProperties': False,
                    'required': ['id', 'podil_zbylo', 'zbytek_g', 'jistota'],
                    'properties': {
                        'id': {'type': 'string', 'enum': ids},
                        'podil_zbylo': {'type': 'number', 'description': 'díl naložené porce, který zbyl, 0 až 1'},
                        'zbytek_g': {'type': 'number', 'description': 'odhad gramů zbytku této složky'},
                        'jistota': {'type': 'string', 'enum': ['vysoka', 'stredni', 'nizka']},
                    },
                },
            },
            'poznamka': {'type': 'string'},
        },
    }


def _g(x):
    return f'{x:.0f}' if float(x).is_integer() else f'{x:.1f}'


def zeptej_se_clauda(klic, obrazek_b64, media_type, jidlo, slozky):
    """Pošle Claudovi jen fotku jídla a složky z jídelníčku. Vrátí (podily, jistoty, poznamka, info)."""
    if anthropic is None:
        raise ChybaAnalyzy('Chybí knihovna anthropic. Nainstaluj ji: python3 -m venv aplikace/.venv && '
                           'aplikace/.venv/bin/pip install anthropic', 500)
    client = anthropic.Anthropic(api_key=klic, timeout=120.0, max_retries=2)
    ids = [s['id'] for s in slozky]
    radky, posledni = [], None
    for s in slozky:
        if s.get('recept') and s['recept'] != posledni:
            radky.append(f'{s["recept"]} (smíšené jídlo, suroviny podle receptury):')
        posledni = s.get('recept')
        odsazeni = '  ' if s.get('recept') else ''
        radky.append(f'{odsazeni}- id "{s["id"]}": {s["nazev"]}, naloženo {_g(s["nalozeno_g"])} g')
    seznam = '\n'.join(radky)
    parametry = dict(
        model=MODEL,
        max_tokens=16000,
        output_config={'effort': 'medium', 'format': {'type': 'json_schema', 'schema': _schema(ids)}},
        messages=[{'role': 'user', 'content': [
            {'type': 'image', 'source': {'type': 'base64', 'media_type': media_type, 'data': obrazek_b64}},
            {'type': 'text', 'text': POKYN.format(jidlo=jidlo, seznam=seznam)},
        ]}],
    )
    try:
        try:
            # Záložní model na straně serveru, kdyby bezpečnostní filtr požadavek odmítl.
            odpoved = client.beta.messages.create(betas=['server-side-fallback-2026-07-01'], fallbacks='default',
                                                  **parametry)
        except anthropic.BadRequestError as e:
            if 'fallback' not in str(e).lower():
                raise
            odpoved = client.messages.create(**parametry)  # účet záložní model nepodporuje: bez něj
    except anthropic.AuthenticationError:
        raise ChybaAnalyzy('Klíč Claude API neplatí. Ulož nový: python3 aplikace/nastav_klic.py', 502)
    except anthropic.PermissionDeniedError as e:
        raise ChybaAnalyzy('Klíč nemá k modelu přístup.', 502, getattr(e, 'message', None))
    except anthropic.NotFoundError:
        raise ChybaAnalyzy(f'Model {MODEL} není pro tento klíč dostupný.', 502)
    except anthropic.RateLimitError:
        raise ChybaAnalyzy('Claude API je teď vytížené (limit požadavků). Zkus to za chvíli znovu.', 503)
    except anthropic.BadRequestError as e:
        raise ChybaAnalyzy('Claude API požadavek odmítlo. Zkus jinou fotku.', 502, getattr(e, 'message', None))
    except anthropic.APIStatusError as e:
        if e.status_code >= 500:
            raise ChybaAnalyzy(f'Claude API má potíže ({e.status_code}). Zkus to znovu.', 503)
        raise ChybaAnalyzy(f'Chyba Claude API ({e.status_code}).', 502, getattr(e, 'message', None))
    except anthropic.APITimeoutError:
        raise ChybaAnalyzy('Claude neodpověděl včas. Zkus to znovu.', 504)
    except anthropic.APIConnectionError:
        raise ChybaAnalyzy('Bez spojení s Claude API. Je počítač připojený k internetu?', 503)

    duvod = odpoved.stop_reason
    if duvod == 'refusal':
        detail = getattr(odpoved, 'stop_details', None)
        kategorie = getattr(detail, 'category', None) if detail else None
        raise ChybaAnalyzy('Claude odmítl fotku vyhodnotit. Vyfoť jen talíř, bez lístečku a lidí.', 422,
                           f'kategorie: {kategorie}' if kategorie else None)
    if duvod == 'max_tokens':
        raise ChybaAnalyzy('Odpověď se nevešla do limitu. Zkus to znovu.', 502)
    if duvod not in ('end_turn', 'stop_sequence'):
        raise ChybaAnalyzy(f'Neočekávaný konec odpovědi ({duvod}).', 502)

    text = next((b.text for b in odpoved.content if getattr(b, 'type', None) == 'text'), None)
    if not text:
        raise ChybaAnalyzy('Claude nevrátil žádný výsledek. Zkus to znovu.', 502)
    try:
        data = json.loads(text)
    except ValueError:
        raise ChybaAnalyzy('Výsledek od Clauda nešel přečíst. Zkus to znovu.', 502)

    podily, jistoty = {}, {}
    for polozka in data.get('slozky', []):
        sid = polozka.get('id')
        if sid in ids and sid not in podily:
            try:
                podily[sid] = max(0.0, min(1.0, float(polozka.get('podil_zbylo', 0))))
            except (TypeError, ValueError):
                continue
            jistoty[sid] = polozka.get('jistota') if polozka.get('jistota') in ('vysoka', 'stredni', 'nizka') else 'stredni'
    chybi = [s for s in slozky if s['id'] not in podily]
    poznamka = (data.get('poznamka') or '').strip()
    for s in chybi:  # neznámé je lepší než špatné: označíme a necháme zkontrolovat
        podily[s['id']] = 0.5
        jistoty[s['id']] = 'nizka'
    if chybi:
        poznamka = (poznamka + ' ' if poznamka else '') + 'Odhad chyběl pro: ' + ', '.join(s['nazev'] for s in chybi) + '.'

    pouziti = getattr(odpoved, 'usage', None)
    info = {
        'model': getattr(odpoved, 'model', MODEL),
        'request_id': getattr(odpoved, '_request_id', None),
        'tokeny_vstup': getattr(pouziti, 'input_tokens', None),
        'tokeny_vystup': getattr(pouziti, 'output_tokens', None),
        'chybi': [s['id'] for s in chybi],
    }
    return podily, jistoty, poznamka, info


# ---------------------------------------------------------------- kontrola vstupu

def _cislo(x, nazev, minimum, maximum):
    if isinstance(x, bool) or not isinstance(x, (int, float)):
        raise ChybaAnalyzy(f'Údaj „{nazev}“ musí být číslo.', 400)
    if not (minimum <= x <= maximum):
        raise ChybaAnalyzy(f'Údaj „{nazev}“ je mimo rozsah ({minimum}–{maximum}).', 400)
    return float(x)


def over_slozky(slozky):
    if not isinstance(slozky, list) or not 1 <= len(slozky) <= 8:
        raise ChybaAnalyzy('Jídlo musí mít 1 až 8 složek.', 400)
    vysledek, videno = [], set()
    for s in slozky:
        if not isinstance(s, dict):
            raise ChybaAnalyzy('Složka jídla má špatný tvar.', 400)
        sid = s.get('id')
        if not isinstance(sid, str) or not re.fullmatch(r'[a-z0-9_-]{1,40}', sid) or sid in videno:
            raise ChybaAnalyzy('Složka jídla má špatné nebo opakované id.', 400)
        videno.add(sid)
        nazev = s.get('nazev')
        if not isinstance(nazev, str) or not 1 <= len(nazev.strip()) <= 80:
            raise ChybaAnalyzy('Složka jídla nemá název.', 400)
        recept = s.get('recept')
        if recept is not None and (not isinstance(recept, str) or len(recept) > 80):
            raise ChybaAnalyzy('Recept složky má špatný tvar.', 400)
        vysledek.append({
            'id': sid,
            'recept': recept.strip() if recept else None,
            'nazev': nazev.strip(),
            'nalozeno_g': _cislo(s.get('nalozeno_g'), 'naloženo g', 1, 3000),
            'kcal': _cislo(s.get('kcal'), 'kcal', 0, 5000),
            'bilkoviny_g': _cislo(s.get('bilkoviny_g'), 'bílkoviny g', 0, 300),
        })
    return vysledek


def over_vahu(vaha):
    if vaha is None:
        return None
    return _cislo(vaha, 'gramy z váhy', 0, 5000)


def over_obrazek(b64):
    if not isinstance(b64, str) or not b64:
        raise ChybaAnalyzy('Chybí fotka.', 400)
    if b64.startswith('data:'):
        b64 = b64.split(',', 1)[-1]
    b64 = re.sub(r'\s+', '', b64)
    try:
        data = base64.b64decode(b64, validate=True)
    except (binascii.Error, ValueError):
        raise ChybaAnalyzy('Fotka nejde přečíst.', 400)
    if len(data) > MAX_OBRAZEK:
        raise ChybaAnalyzy('Fotka je moc velká (nejvýš 10 MB).', 413)
    if data[:3] == b'\xff\xd8\xff':
        typ = 'image/jpeg'
    elif data[:8] == b'\x89PNG\r\n\x1a\n':
        typ = 'image/png'
    elif data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        typ = 'image/webp'
    else:
        raise ChybaAnalyzy('Fotka musí být JPEG, PNG nebo WebP.', 415)
    return b64, typ


# ---------------------------------------------------------------- napojení na IRIS FHIR (integrace/dosyta_fhir.py)

TYPY_FHIR = {'Patient', 'Encounter', 'Observation', 'NutritionIntake'}
_STAV_FHIR = {'cas': 0.0, 'data': None}


def _klienti(timeout=8.0):
    if fhir is None:
        return None, None
    return fhir.klienti(timeout)


def _chyba_fhir(e):
    """ChybaFhir → ChybaAnalyzy, kterou HTTP vrstva vrátí jako JSON."""
    return ChybaAnalyzy(e.zprava, e.kod if e.kod in (400, 404, 503) else 502, e.detail)


def fhir_stav(cerstve=False):
    """Spojení s IRIS, verze FHIR a počty. Na 3 s v mezipaměti (obrazovka NIS se ptá každých pár sekund)."""
    if not cerstve and _STAV_FHIR['data'] is not None and time.time() - _STAV_FHIR['cas'] < 3:
        return _STAV_FHIR['data']
    r4, r5 = _klienti(3.0)
    if fhir is None:
        data = {'pripojeno': False, 'duvod': 'Chybí složka integrace (modul dosyta_fhir).'}
    elif not r4:
        data = {'pripojeno': False, 'duvod': 'Napojení je vypnuté (DOSYTA_FHIR_URL).'}
    else:
        try:
            meta = r4.metadata()
            sw = meta.get('software') or {}
            data = {
                'pripojeno': True, 'url': r4.zaklad, 'verze': meta.get('fhirVersion'),
                'software': f'{sw.get("name", "")} {sw.get("version", "")}'.strip(),
                'pocet_zaznamu': r4.pocet('Observation', {'code': fhir.HLEDAT_JIDLA}),
                'pocet_pacientu': r4.pocet('Patient', {'identifier': f'{fhir.SYSTEM_LISTECEK}|'}),
            }
            if r5:
                try:
                    meta5 = r5.metadata()
                    data['r5'] = {'pripojeno': True, 'url': r5.zaklad, 'verze': meta5.get('fhirVersion'),
                                  'pocet_zaznamu': r5.pocet('NutritionIntake', {'identifier': f'{fhir.SYSTEM_ZAZNAM}|'})}
                except fhir.ChybaFhir as e:
                    data['r5'] = {'pripojeno': False, 'url': r5.zaklad, 'duvod': e.zprava}
        except fhir.ChybaFhir as e:
            data = {'pripojeno': False, 'url': r4.zaklad, 'duvod': e.zprava}
    _STAV_FHIR.update(cas=time.time(), data=data)
    return data


def fhir_pacienti():
    r4, _ = _klienti()
    if not r4:
        raise ChybaAnalyzy('Napojení na IRIS je vypnuté.', 503)
    try:
        pacienti = [fhir.pacient_z_patient(p) for p in
                    r4.hledej('Patient', {'identifier': f'{fhir.SYSTEM_LISTECEK}|', '_count': '100'}, max_stran=3)]
    except fhir.ChybaFhir as e:
        raise _chyba_fhir(e)
    return {'pacienti': sorted(pacienti, key=lambda p: (p['jmeno'] is None, p['kod'] or ''))}


def fhir_pacient(kod):
    """Hlavička pacienta a záznamy jídla tak, jak je NIS přečte z IRIS."""
    if not re.fullmatch(r'[A-Za-z0-9-]{1,40}', kod or ''):
        raise ChybaAnalyzy('Kód z lístečku má špatný tvar.', 400)
    r4, r5 = _klienti()
    if not r4:
        raise ChybaAnalyzy('Napojení na IRIS je vypnuté.', 503)
    try:
        pat = fhir.najdi_pacienta(r4, kod)
        if not pat:
            raise ChybaAnalyzy(f'Pacient s lístečkem {kod} v IRIS není. Nahraj pacienty: python3 integrace/nahraj-pacienty.py', 404)
        p = fhir.pacient_z_patient(pat)
        pobyt = fhir.aktivni_pobyt(r4, p['ref'])
        if pobyt:
            p['pobyt_ref'] = fhir.reference(pobyt)
            p['misto'] = (((pobyt.get('location') or [{}])[0]).get('location') or {}).get('display')
        vahy = r4.hledej('Observation', {'subject': p['ref'], 'code': f'{fhir.LOINC}|29463-7'}, max_stran=1)
        if vahy:
            vahy.sort(key=lambda o: o.get('effectiveDateTime') or '', reverse=True)
            kg = (vahy[0].get('valueQuantity') or {}).get('value')
            if kg:
                p.update(vaha_kg=kg, vaha_ref=fhir.reference(vahy[0]),
                         cil_kcal=round(27 * kg / 10) * 10, cil_bilkoviny=round(kg))   # stejné pravidlo jako app.js
        zaznamy = fhir.zaznamy_pacienta(r4, p['ref'])
        r5_info = None
        if r5:
            try:
                pat5 = fhir.najdi_pacienta(r5, kod)
                if pat5:
                    podle_id = {fhir.identifikator(ni, fhir.SYSTEM_ZAZNAM): fhir.reference(ni)
                                for ni in r5.hledej('NutritionIntake', {'subject': fhir.reference(pat5)}, max_stran=2)}
                    for z in zaznamy:
                        z['r5_ref'] = podle_id.get(z['identifikator'])
                    r5_info = {'pacient_ref': fhir.reference(pat5)}
            except fhir.ChybaFhir as e:
                r5_info = {'chyba': e.zprava}
    except fhir.ChybaFhir as e:
        raise _chyba_fhir(e)
    return {
        'pacient': p, 'zaznamy': zaznamy, 'r5': r5_info,
        'dotaz': f'GET {r4.zaklad}/Observation?subject={p["ref"]}&code={fhir.HLEDAT_JIDLA}',
        'nacteno': time.strftime('%Y-%m-%dT%H:%M:%S'),
    }


def fhir_surovy(cesta):
    """/api/fhir/r4/Observation/12 → surový resource z IRIS (jen čtení, jen typy Dosyty)."""
    m = re.fullmatch(r'/api/fhir/(r4|r5)/([A-Za-z]+)/([A-Za-z0-9.-]{1,64})(?:/_history/(\d{1,6}))?', cesta)
    if not m or m.group(2) not in TYPY_FHIR:
        raise ChybaAnalyzy('Neznámá adresa.', 404)
    r4, r5 = _klienti()
    klient = r4 if m.group(1) == 'r4' else r5
    if not klient:
        raise ChybaAnalyzy('Tento FHIR endpoint není zapnutý.', 503)
    try:
        return klient.cti(m.group(2), m.group(3), m.group(4))
    except fhir.ChybaFhir as e:
        raise _chyba_fhir(e)


def fhir_zapis(data):
    r4, r5 = _klienti(10.0)
    if not r4:
        raise ChybaAnalyzy('Napojení na IRIS je vypnuté.', 503)
    try:
        vysledek = fhir.zapis_jidla(r4, r5, data.get('zaznam'))
    except fhir.ChybaZaznamu as e:
        raise ChybaAnalyzy(str(e), 400)
    except fhir.ChybaFhir as e:
        raise _chyba_fhir(e)
    _STAV_FHIR['cas'] = 0.0  # počet záznamů se změnil
    ni = vysledek.get('nutrition_intake') or {}
    sys.stderr.write(f'  IRIS: {vysledek["observation"]["ref"]} ({vysledek["observation"]["akce"]})'
                     f'{" + " + ni["ref"] if ni.get("ref") else ""} za {vysledek["trvani_ms"]} ms\n')
    return vysledek


# ---------------------------------------------------------------- HTTP

class Obsluha(SimpleHTTPRequestHandler):
    server_version = 'Dosyta/1.0'
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.glb': 'model/gltf-binary', '.mjs': 'text/javascript',
                      '.js': 'text/javascript', '.woff2': 'font/woff2'}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ZDE, **kwargs)

    def log_message(self, format, *args):  # stručný log bez těl požadavků
        sys.stderr.write(f'{self.log_date_time_string()}  {format % args}\n')

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    def _json(self, kod, data):
        telo = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(kod)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(telo)))
        self.end_headers()
        self.wfile.write(telo)

    def _povoleno(self, cesta):
        casti = [c for c in cesta.split('/') if c]
        if any(c.startswith('.') or c == '__pycache__' for c in casti):
            return False
        if not casti:
            return True
        return os.path.splitext(casti[-1])[1].lower() in POVOLENE_PRIPONY or cesta.endswith('/')

    def do_GET(self):
        cesta = urlsplit(self.path).path
        if cesta == '/api/stav':
            klic = nacti_klic()
            return self._json(200, {'rezim': 'claude' if klic else 'ukazka', 'model': MODEL,
                                    'sdk': anthropic is not None, 'fhir': fhir is not None})
        if cesta == '/api/pamet/stav':
            return self._json(200, pamet.stav() if pamet else {'pripojeno': False, 'duvod': 'Chybí modul paměti.'})
        if cesta.startswith('/api/fhir/'):
            try:
                if cesta == '/api/fhir/stav':
                    return self._json(200, fhir_stav())
                if cesta == '/api/fhir/pacienti':
                    return self._json(200, fhir_pacienti())
                if cesta.startswith('/api/fhir/pacient/'):
                    return self._json(200, fhir_pacient(cesta.rsplit('/', 1)[-1]))
                return self._json(200, fhir_surovy(cesta))
            except ChybaAnalyzy as e:
                if e.detail:
                    sys.stderr.write(f'  FHIR: {e.zprava} | {e.detail}\n')
                return self._json(e.kod, {'chyba': e.zprava, 'detail': e.detail})
            except Exception as e:  # nic nepadá potichu
                sys.stderr.write(f'  neočekávaná chyba FHIR: {e!r}\n')
                return self._json(500, {'chyba': 'Na serveru se něco pokazilo.'})
        if cesta.startswith('/api/'):
            return self._json(404, {'chyba': 'Neznámá adresa.'})
        if not self._povoleno(cesta):
            return self.send_error(404)
        return super().do_GET()

    def do_HEAD(self):
        if not self._povoleno(urlsplit(self.path).path):
            return self.send_error(404)
        return super().do_HEAD()

    def _nacti_json(self):
        try:
            delka = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            raise ChybaAnalyzy('Špatná délka požadavku.', 400)
        if delka <= 0:
            raise ChybaAnalyzy('Prázdný požadavek.', 400)
        if delka > MAX_TELO:
            raise ChybaAnalyzy('Požadavek je moc velký.', 413)
        try:
            data = json.loads(self.rfile.read(delka).decode('utf-8'))
        except (UnicodeDecodeError, ValueError):
            raise ChybaAnalyzy('Požadavek není platný JSON.', 400)
        if not isinstance(data, dict):
            raise ChybaAnalyzy('Požadavek má špatný tvar.', 400)
        return data

    def do_POST(self):
        cesta = urlsplit(self.path).path
        try:
            if cesta == '/api/analyza':
                return self._json(200, self._analyza(self._nacti_json()))
            if cesta == '/api/prepocet':
                return self._json(200, self._prepocet(self._nacti_json()))
            if cesta == '/api/fhir/zapis':
                return self._json(200, fhir_zapis(self._nacti_json()))
            if cesta == '/api/pamet/uloz':
                return self._json(200, self._pamet_uloz(self._nacti_json()))
            return self._json(404, {'chyba': 'Neznámá adresa.'})
        except ChybaAnalyzy as e:
            if e.detail:
                sys.stderr.write(f'  chyba: {e.zprava} | {e.detail}\n')
            return self._json(e.kod, {'chyba': e.zprava, 'detail': e.detail})
        except Exception as e:  # nic nepadá potichu
            sys.stderr.write(f'  neočekávaná chyba: {e!r}\n')
            return self._json(500, {'chyba': 'Na serveru se něco pokazilo.'})

    def _analyza(self, data):
        start = time.time()
        slozky = over_slozky(data.get('slozky'))
        vaha = over_vahu(data.get('vaha_g'))
        jidlo = data.get('jidlo') if isinstance(data.get('jidlo'), str) else ''
        jidlo = jidlo.strip()[:120] or ', '.join(s['nazev'] for s in slozky)
        ukazka = data.get('ukazka') if isinstance(data.get('ukazka'), str) else None
        klic = None if data.get('vynutit_ukazku') else nacti_klic()

        if klic:
            b64, typ = over_obrazek(data.get('obrazek'))
            podily, jistoty, poznamka, info = zeptej_se_clauda(klic, b64, typ, jidlo, slozky)
            rezim, obecna = 'claude', False
        else:
            podily, jistoty, poznamka, obecna = ukazkovy_odhad(ukazka, slozky)
            info = {'model': None}
            rezim = 'ukazka'

        vysledek = spocitej(slozky, podily, vaha, jistoty)
        vysledek.update({
            'rezim': rezim,
            'ukazka_obecna': obecna,
            'poznamka': poznamka,
            'info': info,
            'jidlo': jidlo,
            'trvani_ms': int((time.time() - start) * 1000),
        })
        if pamet and vaha is not None:   # návrh zpřesnění z paměti IRIS; čísla výsledku se mění až tlačítkem v aplikaci
            vysledek['pamet'] = pamet.zpresni(vysledek['slozky'], vaha)
        return vysledek

    def _pamet_uloz(self, data):
        """Uložený podnos ze stanice do paměti IRIS (bez vážení po složkách: jen historie, do zpřesňování se nepočítá)."""
        if not pamet:
            return {'ulozeno': False, 'duvod': 'Chybí modul paměti.'}
        slozky = data.get('slozky')
        if not isinstance(slozky, list) or not 1 <= len(slozky) <= 8:
            raise ChybaAnalyzy('Podnos musí mít 1 až 8 složek.', 400)
        ciste = [{'id': str(x.get('id', ''))[:40], 'nazev': str(x.get('nazev', ''))[:80],
                  'cekano_g': _cislo(x.get('cekano_g', 0), 'čekané g', 0, 3000)} for x in slozky if isinstance(x, dict)]
        kod = str(data.get('kod') or '')[:32]
        jidlo = str(data.get('jidlo') or '')[:120]
        vaha = over_vahu(data.get('vaha_g'))
        return pamet.uloz(kod, jidlo, ciste, vaha or 0)

    def _prepocet(self, data):
        """Ruční oprava po čtvrtinách: přepočet bez volání Clauda."""
        slozky = over_slozky(data.get('slozky'))
        vaha = over_vahu(data.get('vaha_g'))
        podily_vstup = data.get('podily')
        if not isinstance(podily_vstup, dict):
            raise ChybaAnalyzy('Chybí díly složek.', 400)
        podily = {s['id']: _cislo(podily_vstup.get(s['id'], 0), 'díl', 0, 1) for s in slozky}
        jistoty = data.get('jistoty') if isinstance(data.get('jistoty'), dict) else {}
        return spocitej(slozky, podily, vaha, {k: v for k, v in jistoty.items() if v in ('vysoka', 'stredni', 'nizka', 'rucne')})


def adresa_v_siti():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('10.255.255.255', 1))
            return s.getsockname()[0]
    except OSError:
        return None


def main():
    sys.stdout.reconfigure(line_buffering=True)
    parser = argparse.ArgumentParser(description='Dosyta · server aplikace')
    parser.add_argument('--port', type=int, default=int(os.environ.get('PORT', 8787)))
    parser.add_argument('--sit', action='store_true', help='poslouchat na celé místní síti (tablet, telefon)')
    parser.add_argument('--ukazka', action='store_true', help='vždy ukázkový režim, klíč se nepoužije')
    volby = parser.parse_args()
    global VYNUTIT_UKAZKU
    VYNUTIT_UKAZKU = volby.ukazka
    hostitel = '0.0.0.0' if volby.sit else '127.0.0.1'
    server = ThreadingHTTPServer((hostitel, volby.port), Obsluha)
    rezim = ('UKÁZKOVÝ REŽIM (vynucený volbou --ukazka)' if VYNUTIT_UKAZKU
             else 'Claude API (klíč nalezen)' if nacti_klic() else 'UKÁZKOVÝ REŽIM (bez klíče API)')
    print(f'Dosyta běží na http://localhost:{volby.port}')
    if volby.sit:
        ip = adresa_v_siti()
        if ip:
            print(f'V síti: http://{ip}:{volby.port}  (každý v síti může spouštět analýzy na tvůj klíč)')
    print(f'Režim: {rezim} · model {MODEL} · knihovna anthropic: {"ano" if anthropic else "ne"}')
    if fhir:
        st = fhir_stav(cerstve=True)
        if st.get('pripojeno'):
            r5 = st.get('r5') or {}
            print(f'IRIS FHIR: připojeno {st["url"]} · FHIR {st.get("verze")} · {st.get("pocet_zaznamu")} záznamů jídla'
                  + (f' · R5 {r5.get("url")}' if r5.get('pripojeno') else ''))
        else:
            print(f'IRIS FHIR: nepřipojeno ({st.get("duvod")}). Spuštění: integrace/spust-iris.sh')
    print('Ukončení: Ctrl+C')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nKonec.')
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
