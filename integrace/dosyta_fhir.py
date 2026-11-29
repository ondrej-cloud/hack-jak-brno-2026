"""Dosyta · napojení na FHIR server (InterSystems IRIS for Health). Python 3.9, jen standardní knihovna.

Co tu je:
  - konfigurace z proměnných prostředí (výchozí lokální IRIS z integrace/iris/),
  - malý FHIR klient (urllib, Basic auth),
  - mapování záznamu jídla z aplikace na FHIR R4 Observation a R5 NutritionIntake,
  - mapování zpět z Observation na řádek pro „NIS“.

Používá ho aplikace/server.py (zápis a čtení pro obrazovku NIS), integrace/nahraj-pacienty.py a integrace/test_fhir.py.

Proměnné prostředí:
  DOSYTA_FHIR_URL      FHIR R4 endpoint, výchozí http://localhost:32783/fhir/r4 („ne“ = napojení vypnuté)
  DOSYTA_FHIR_R5_URL   FHIR R5 endpoint pro NutritionIntake, výchozí stejná adresa s /r5 („ne“ = bez R5)
  DOSYTA_FHIR_USER     výchozí _SYSTEM (komunitní image IRIS)
  DOSYTA_FHIR_PASS     výchozí SYS (komunitní image IRIS)

Pacienti jsou smyšlení (aplikace/data.js). Do FHIR serveru jde kód z lístečku a čísla z měření, nikdy fotka.
"""
import base64
import json
import os
import re
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime

# ---------------------------------------------------------------- identifikátory a kódy
# Lokální systémy Dosyty. Pro ostrý provoz se nahradí kódy dohodnutými s nemocnicí (LOINC, SNOMED CT, profily).
SYSTEM_LISTECEK = 'urn:dosyta:listecek'      # kód z lístečku na podnosu = identifikátor pacienta v ukázce
SYSTEM_POBYT = 'urn:dosyta:pobyt'            # hospitalizace (Encounter) v ukázce
SYSTEM_ZAZNAM = 'urn:dosyta:zaznam'          # jeden záznam jídla: <kód>-<den>-<chod>
SYSTEM_VAHA = 'urn:dosyta:vaha-pacienta'     # tělesná hmotnost ze seed skriptu
SYSTEM_KOD = 'urn:dosyta:kod'                # kódy Dosyty (co měříme)
SYSTEM_SLOZKA = 'urn:dosyta:slozka'          # složka jídla podle jídelníčku
SYSTEM_CHOD = 'urn:dosyta:chod'              # snídaně, oběd, …
SYSTEM_P1146 = 'urn:dosyta:p1146'            # ¼ · ½ · ¾ · celá porce (pole P.1146 nového NIS FNUSA)
SYSTEM_KATEGORIE = 'urn:dosyta:kategorie'
SYSTEM_STITEK = 'urn:dosyta:stitek'
UCUM = 'http://unitsofmeasure.org'
LOINC = 'http://loinc.org'

KOD_JIDLA = 'snedeno-porce'
HLEDAT_JIDLA = f'{SYSTEM_KOD}|{KOD_JIDLA}'   # parametr code= pro hledání záznamů jídla

STITEK_UKAZKA = {'system': SYSTEM_STITEK, 'code': 'ukazkova-data', 'display': 'Ukázková data (smyšlený pacient)'}
STITEK_DOSYTA = {'system': SYSTEM_STITEK, 'code': 'dosyta', 'display': 'Zapsala Dosyta'}

CHODY = {'snidane': ('Snídaně', (7, 30)), 'obed': ('Oběd', (11, 45)), 'svacina': ('Svačina', (14, 30)),
         'sipping': ('Mezi jídly', (15, 30)), 'vecere': ('Večeře', (17, 30))}
ODDELENI = 'Interna · oddělení B'

# P.1146: sestra dnes vybírá ¼, ½, ¾ nebo celou porci. Dosyta změřené procento zaokrouhlí na nejbližší čtvrtinu.
CTVRTINY = [(0.125, '0', 'méně než ¼'), (0.375, '1/4', '¼ porce'), (0.625, '1/2', '½ porce'),
            (0.875, '3/4', '¾ porce'), (9.0, '1', 'celá porce')]


def ctvrtina(podil):
    """Podíl snědeného (0–1) → (kód, text) pro pole P.1146."""
    for hranice, kod, text in CTVRTINY:
        if podil < hranice:
            return kod, text
    return '1', 'celá porce'


# ---------------------------------------------------------------- konfigurace

VYPNUTO = ('', 'ne', 'vypnuto', 'off', '0', 'false')


def konfigurace():
    """Vrátí slovník s adresami a přihlášením. url je None, když je napojení vypnuté."""
    url = os.environ.get('DOSYTA_FHIR_URL', 'http://localhost:32783/fhir/r4').strip().rstrip('/')
    if url.lower() in VYPNUTO:
        url = None
    r5 = os.environ.get('DOSYTA_FHIR_R5_URL')
    if r5 is None:
        r5 = re.sub(r'/r4$', '/r5', url) if url and url.endswith('/r4') else ''
    r5 = r5.strip().rstrip('/')
    if r5.lower() in VYPNUTO:
        r5 = None
    return {
        'url': url,
        'url_r5': r5,
        'uzivatel': os.environ.get('DOSYTA_FHIR_USER', '_SYSTEM'),
        'heslo': os.environ.get('DOSYTA_FHIR_PASS', 'SYS'),
    }


def klienti(timeout=10.0):
    """(klient R4, klient R5) podle konfigurace; vypnutý endpoint je None."""
    k = konfigurace()
    r4 = Klient(k['url'], k['uzivatel'], k['heslo'], timeout) if k['url'] else None
    r5 = Klient(k['url_r5'], k['uzivatel'], k['heslo'], timeout) if k['url_r5'] else None
    return r4, r5


# ---------------------------------------------------------------- klient

class ChybaFhir(Exception):
    """Chyba spojení nebo odpovědi FHIR serveru. zprava je česky pro rozhraní, detail technicky pro log."""

    def __init__(self, zprava, kod=502, detail=None):
        super().__init__(zprava)
        self.zprava = zprava
        self.kod = kod
        self.detail = detail


def _text_outcome(data):
    if isinstance(data, dict) and data.get('resourceType') == 'OperationOutcome':
        casti = []
        for issue in data.get('issue', []):
            t = issue.get('diagnostics') or (issue.get('details') or {}).get('text') or issue.get('code')
            if t:
                casti.append(str(t))
        return '; '.join(casti)[:600] or None
    return None


class Klient:
    """Minimální FHIR REST klient. Všechny metody vrací dict (resource nebo Bundle), nebo vyhodí ChybaFhir."""

    def __init__(self, zaklad, uzivatel='_SYSTEM', heslo='SYS', timeout=10.0):
        self.zaklad = zaklad.rstrip('/')
        self.timeout = timeout
        self._auth = 'Basic ' + base64.b64encode(f'{uzivatel}:{heslo}'.encode('utf-8')).decode('ascii')

    def __repr__(self):
        return f'Klient({self.zaklad})'

    def url(self, cesta):
        return cesta if cesta.startswith('http') else f'{self.zaklad}/{cesta.lstrip("/")}'

    def pozadavek(self, metoda, cesta, telo=None, parametry=None, hlavicky=None, timeout=None):
        url = self.url(cesta)
        if parametry:
            url += ('&' if '?' in url else '?') + urllib.parse.urlencode(parametry, doseq=True, safe='|:/')
        data = json.dumps(telo, ensure_ascii=False).encode('utf-8') if telo is not None else None
        req = urllib.request.Request(url, data=data, method=metoda)
        req.add_header('Accept', 'application/fhir+json')
        req.add_header('Authorization', self._auth)
        if data is not None:
            req.add_header('Content-Type', 'application/fhir+json; charset=utf-8')
            req.add_header('Prefer', 'return=representation')
        for k, v in (hlavicky or {}).items():
            req.add_header(k, v)
        try:
            with urllib.request.urlopen(req, timeout=timeout or self.timeout) as odp:
                surove = odp.read()
                hl = {k.lower(): v for k, v in odp.headers.items()}
                return odp.status, hl, (json.loads(surove.decode('utf-8')) if surove.strip() else None)
        except urllib.error.HTTPError as e:
            surove = e.read()
            try:
                data = json.loads(surove.decode('utf-8')) if surove.strip() else None
            except ValueError:
                data = None
            detail = _text_outcome(data) or surove[:300].decode('utf-8', 'replace')
            if e.code == 401:
                raise ChybaFhir('FHIR server odmítl přihlášení (DOSYTA_FHIR_USER / DOSYTA_FHIR_PASS).', 502, detail)
            if e.code == 404 and isinstance(data, dict) and data.get('resourceType') == 'OperationOutcome':
                raise ChybaFhir('Na FHIR serveru to není.', 404, detail)
            if e.code == 404:  # IRIS vrací holé „Not Found“ i při špatném hesle, nejen při špatné adrese
                raise ChybaFhir('FHIR endpoint nenalezen, nebo nesedí přihlášení (DOSYTA_FHIR_URL, DOSYTA_FHIR_USER, '
                                'DOSYTA_FHIR_PASS).', 502, detail)
            raise ChybaFhir(f'FHIR server vrátil chybu {e.code}.', 502, detail)
        except (urllib.error.URLError, socket.timeout, ConnectionError, OSError) as e:
            raise ChybaFhir('IRIS FHIR server neodpovídá. Běží kontejner (integrace/spust-iris.sh)?', 503, str(e))
        except ValueError as e:
            raise ChybaFhir('FHIR server vrátil odpověď, která není JSON.', 502, str(e))

    # -- základní operace
    def metadata(self, timeout=None):
        return self.pozadavek('GET', 'metadata', timeout=timeout)[2]

    def cti(self, typ, rid, verze=None):
        cesta = f'{typ}/{rid}' + (f'/_history/{verze}' if verze else '')
        return self.pozadavek('GET', cesta)[2]

    def hledej(self, typ, parametry=None, max_stran=5):
        """Vrátí seznam nalezených resources (projde i další stránky Bundle)."""
        _, _, bundle = self.pozadavek('GET', typ, parametry=parametry)
        vysledek = []
        for _ in range(max_stran):
            for e in (bundle or {}).get('entry', []) or []:
                r = e.get('resource')
                if r and r.get('resourceType') == typ:
                    vysledek.append(r)
            dalsi = next((l.get('url') for l in (bundle or {}).get('link', []) if l.get('relation') == 'next'), None)
            if not dalsi:
                break
            _, _, bundle = self.pozadavek('GET', dalsi)
        return vysledek

    def pocet(self, typ, parametry=None):
        p = dict(parametry or {})
        p['_summary'] = 'count'
        _, _, bundle = self.pozadavek('GET', typ, parametry=p)
        return int((bundle or {}).get('total') or 0)

    def _vysledek_zapisu(self, typ, hl, data):
        if isinstance(data, dict) and data.get('resourceType') == typ:
            return data
        misto = hl.get('location') or hl.get('content-location') or ''
        m = re.search(rf'{typ}/([^/]+)', misto)
        if not m:
            raise ChybaFhir('FHIR server nevrátil, kam záznam uložil.', 502, misto)
        return self.cti(typ, m.group(1))

    def vytvor(self, zdroj):
        typ = zdroj['resourceType']
        _, hl, data = self.pozadavek('POST', typ, telo=zdroj)
        return self._vysledek_zapisu(typ, hl, data)

    def prepis(self, zdroj):
        typ, rid = zdroj['resourceType'], zdroj['id']
        _, hl, data = self.pozadavek('PUT', f'{typ}/{rid}', telo=zdroj)
        return self._vysledek_zapisu(typ, hl, data)

    def smaz(self, typ, rid):
        self.pozadavek('DELETE', f'{typ}/{rid}')

    def uloz_podle_identifikatoru(self, zdroj, system, hodnota):
        """Upsert: když resource s identifikátorem existuje, přepíše ho (nová verze), jinak ho vytvoří.
        Vrací (resource, 'vytvoreno' | 'aktualizovano')."""
        typ = zdroj['resourceType']
        nalezene = self.hledej(typ, {'identifier': f'{system}|{hodnota}'}, max_stran=1)
        if nalezene:
            zdroj = dict(zdroj, id=nalezene[0]['id'])
            return self.prepis(zdroj), 'aktualizovano'
        return self.vytvor(zdroj), 'vytvoreno'


# ---------------------------------------------------------------- pomocné

def _q(hodnota, jednotka, mista=1):
    return {'value': round(float(hodnota), mista), 'unit': jednotka, 'system': UCUM, 'code': jednotka}


def _kod(system, kod, text):
    return {'coding': [{'system': system, 'code': kod, 'display': text}], 'text': text}


def _cas_jidla(den, chod):
    """Čas jídla podle rozpisu oddělení, v místním časovém pásmu (ISO 8601 s posunem)."""
    hod, minuta = CHODY.get(chod, ('', (12, 0)))[1]
    d = datetime.strptime(den, '%Y-%m-%d').replace(hour=hod, minute=minuta)
    return d.astimezone().isoformat(timespec='seconds')


def _ted():
    return datetime.now().astimezone().isoformat(timespec='seconds')


def identifikator_zaznamu(z):
    return f'{z["pacient"]}-{z["den"]}-{z["kdy"]}'


def reference(zdroj):
    return f'{zdroj["resourceType"]}/{zdroj["id"]}'


def identifikator(zdroj, system):
    return next((i.get('value') for i in zdroj.get('identifier', []) if i.get('system') == system), None)


# ---------------------------------------------------------------- kontrola záznamu z aplikace

class ChybaZaznamu(ValueError):
    pass


def _cislo(x, nazev, minimum, maximum):
    if isinstance(x, bool) or not isinstance(x, (int, float)):
        raise ChybaZaznamu(f'Údaj „{nazev}“ musí být číslo.')
    if not (minimum <= x <= maximum):
        raise ChybaZaznamu(f'Údaj „{nazev}“ je mimo rozsah ({minimum}–{maximum}).')
    return float(x)


def over_zaznam(z):
    """Zkontroluje záznam jídla z aplikace (stejný tvar, jaký ukládá app.js do localStorage) a vrátí čistou kopii."""
    if not isinstance(z, dict):
        raise ChybaZaznamu('Záznam má špatný tvar.')
    pacient = z.get('pacient')
    if not isinstance(pacient, str) or not re.fullmatch(r'[A-Za-z0-9-]{1,40}', pacient):
        raise ChybaZaznamu('Kód z lístečku má špatný tvar.')
    den = z.get('den')
    if not isinstance(den, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', den):
        raise ChybaZaznamu('Den záznamu má špatný tvar.')
    try:
        datetime.strptime(den, '%Y-%m-%d')
    except ValueError:
        raise ChybaZaznamu('Den záznamu neexistuje.')
    kdy = z.get('kdy')
    if kdy not in CHODY:
        raise ChybaZaznamu('Neznámý chod (snídaně, oběd, …).')
    nazev = z.get('nazev')
    if not isinstance(nazev, str) or not 1 <= len(nazev.strip()) <= 160:
        raise ChybaZaznamu('Záznam nemá název jídla.')
    slozky = z.get('slozky')
    if not isinstance(slozky, list) or not 1 <= len(slozky) <= 12:
        raise ChybaZaznamu('Jídlo musí mít 1 až 12 složek.')
    ciste, videno = [], set()
    for s in slozky:
        if not isinstance(s, dict):
            raise ChybaZaznamu('Složka má špatný tvar.')
        sid = s.get('id')
        if not isinstance(sid, str) or not re.fullmatch(r'[a-z0-9_-]{1,40}', sid) or sid in videno:
            raise ChybaZaznamu('Složka má špatné nebo opakované id.')
        videno.add(sid)
        sn = s.get('nazev')
        if not isinstance(sn, str) or not 1 <= len(sn.strip()) <= 80:
            raise ChybaZaznamu('Složka nemá název.')
        polozka = {
            'id': sid,
            'nazev': sn.strip(),
            'nalozeno_g': _cislo(s.get('nalozeno_g'), 'naloženo g', 0, 3000),
            'snedeno_g': _cislo(s.get('snedeno_g'), 'snědeno g', 0, 3000),
            'zbylo_g': _cislo(s.get('zbylo_g', 0), 'zbylo g', 0, 3000),
            'kcal': _cislo(s.get('kcal'), 'kcal', 0, 5000),
            'kcal_snedeno': _cislo(s.get('kcal_snedeno'), 'kcal snědeno', 0, 5000),
            'bilkoviny_g': _cislo(s.get('bilkoviny_g'), 'bílkoviny g', 0, 300),
            'bilkoviny_snedeno_g': _cislo(s.get('bilkoviny_snedeno_g'), 'bílkoviny snědeno g', 0, 300),
        }
        if polozka['snedeno_g'] > polozka['nalozeno_g'] + 0.5:
            raise ChybaZaznamu(f'U složky {sn} je snědeno víc, než se naložilo.')
        ciste.append(polozka)
    vaha = z.get('vaha_g')
    cas = z.get('cas') if isinstance(z.get('cas'), str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}T[\d:.]+([+-]\d{2}:\d{2}|Z)', z.get('cas')) else None
    return {
        'pacient': pacient, 'den': den, 'kdy': kdy, 'nazev': nazev.strip(), 'slozky': ciste,
        'vaha_g': None if vaha is None else _cislo(vaha, 'váha g', 0, 5000),
        'kontrola': bool(z.get('kontrola')),
        'rezim': z.get('rezim') if z.get('rezim') in ('claude', 'ukazka') else None,
        'cas': cas,
    }


def souhrn(z):
    s = z['slozky']
    kcal = sum(x['kcal'] for x in s)
    kcal_sn = sum(x['kcal_snedeno'] for x in s)
    nal = sum(x['nalozeno_g'] for x in s)
    sn = sum(x['snedeno_g'] for x in s)
    podil = kcal_sn / kcal if kcal else (sn / nal if nal else 0.0)
    return {
        'kcal': kcal, 'kcal_snedeno': kcal_sn,
        'bilkoviny_g': sum(x['bilkoviny_g'] for x in s), 'bilkoviny_snedeno_g': sum(x['bilkoviny_snedeno_g'] for x in s),
        'nalozeno_g': nal, 'snedeno_g': sn, 'zbylo_g': sum(x['zbylo_g'] for x in s), 'podil': podil,
    }


def _poznamka(z, sh):
    casti = [f'{x["nazev"]} {round(100 * x["snedeno_g"] / x["nalozeno_g"]) if x["nalozeno_g"] else 0} % '
             f'({round(x["snedeno_g"])} z {round(x["nalozeno_g"])} g)' for x in z['slozky']]
    jak = (f'Zbytky z váhy {round(z["vaha_g"])} g, složení z fotky.' if z['vaha_g'] is not None
           else 'Odhad jen z fotky, bez váhy.')
    if z['kontrola']:
        jak += ' Fotka a váha se rozcházely: záznam ke kontrole.'
    return (f'Snědeno: {", ".join(casti)}. Energie {round(sh["kcal_snedeno"])} z {round(sh["kcal"])} kcal, '
            f'bílkoviny {sh["bilkoviny_snedeno_g"]:.1f} z {sh["bilkoviny_g"]:.1f} g. {jak}')


# ---------------------------------------------------------------- mapování: pacient (seed)

def patient(p, rok=None):
    """Smyšlený pacient z aplikace/data.js → FHIR Patient (R4 i R5 mají tyto prvky stejné)."""
    rok = rok or datetime.now().year
    casti = p['jmeno'].split()
    zdroj = {
        'resourceType': 'Patient',
        'meta': {'tag': [STITEK_UKAZKA]},
        'identifier': [{'use': 'usual', 'system': SYSTEM_LISTECEK, 'value': p['kod']}],
        'active': True,
        'name': [{'use': 'usual', 'text': p['jmeno'], 'family': casti[-1] if len(casti) > 1 else p['jmeno'],
                  'given': casti[:-1] or [p['jmeno']]}],
    }
    if p.get('vek'):
        zdroj['birthDate'] = str(rok - int(p['vek']))   # jen rok, FHIR to dovoluje
    return zdroj


def encounter(p, pacient_ref, zacatek=None):
    """Hospitalizace s oddělením a pokojem (R4 Encounter)."""
    misto = f'{ODDELENI} · pokoj {p["pokoj"]}' if p.get('pokoj') else ODDELENI
    return {
        'resourceType': 'Encounter',
        'meta': {'tag': [STITEK_UKAZKA]},
        'identifier': [{'system': SYSTEM_POBYT, 'value': p['kod']}],
        'status': 'in-progress',
        'class': {'system': 'http://terminology.hl7.org/CodeSystem/v3-ActCode', 'code': 'IMP', 'display': 'hospitalizace'},
        'subject': {'reference': pacient_ref},
        'period': {'start': zacatek or _ted()},
        'location': [{'location': {'display': misto}, 'status': 'active'}],
    }


def observation_vaha(p, pacient_ref, encounter_ref=None, kdy=None):
    """Tělesná hmotnost (LOINC 29463-7), ze které NIS počítá cíl energie a bílkovin."""
    zdroj = {
        'resourceType': 'Observation',
        'meta': {'tag': [STITEK_UKAZKA]},
        'identifier': [{'system': SYSTEM_VAHA, 'value': p['kod']}],
        'status': 'final',
        'category': [{'coding': [{'system': 'http://terminology.hl7.org/CodeSystem/observation-category',
                                  'code': 'vital-signs', 'display': 'Vital Signs'}]}],
        'code': {'coding': [{'system': LOINC, 'code': '29463-7', 'display': 'Body weight'}], 'text': 'Tělesná hmotnost'},
        'subject': {'reference': pacient_ref},
        'effectiveDateTime': kdy or _ted(),
        'valueQuantity': _q(p['kg'], 'kg'),
    }
    if encounter_ref:
        zdroj['encounter'] = {'reference': encounter_ref}
    return zdroj


# ---------------------------------------------------------------- mapování: jídlo → R4 Observation

def observation_jidla(z, pacient_ref, encounter_ref=None, pacient_text=None):
    """Záznam jídla z Dosyty → FHIR R4 Observation.

    valueQuantity = % snědené energie porce (to, co sestra dnes odhaduje po čtvrtinách).
    component: energie a bílkoviny snědené i v porci, zbytky v g, čtvrtina pro P.1146, chod, jídlo
               a po složkách valueRatio snědeno g / naloženo g.
    """
    sh = souhrn(z)
    nazev_chodu = CHODY[z['kdy']][0]
    kod_c, text_c = ctvrtina(sh['podil'])

    def komp(kod, text, **hodnota):
        return {'code': _kod(SYSTEM_KOD, kod, text), **hodnota}

    slozky = [{
        'code': _kod(SYSTEM_SLOZKA, s['id'], s['nazev']),
        'valueRatio': {'numerator': _q(s['snedeno_g'], 'g'), 'denominator': _q(s['nalozeno_g'], 'g')},
    } for s in z['slozky']]

    zdroj = {
        'resourceType': 'Observation',
        'meta': {'tag': [STITEK_DOSYTA]},
        'identifier': [{'system': SYSTEM_ZAZNAM, 'value': identifikator_zaznamu(z)}],
        'status': 'preliminary' if z['kontrola'] else 'final',
        'category': [_kod(SYSTEM_KATEGORIE, 'nutrition', 'Výživa · příjem stravy')],
        'code': {'coding': [{'system': SYSTEM_KOD, 'code': KOD_JIDLA, 'display': 'Snědeno z porce'}],
                 'text': f'Snědeno z porce · {nazev_chodu.lower()}'},
        'subject': {'reference': pacient_ref, **({'display': pacient_text} if pacient_text else {})},
        'effectiveDateTime': _cas_jidla(z['den'], z['kdy']),
        'issued': z['cas'] or _ted(),
        'performer': [{'display': 'Dosyta · stanice v jídelně'}],
        'valueQuantity': _q(100 * sh['podil'], '%'),
        'note': [{'text': _poznamka(z, sh)}],
        'method': {'text': 'Fotka talíře (podíl složek) a váha zbytků' if z['vaha_g'] is not None
                   else 'Jen fotka talíře, bez váhy'},
        'device': {'display': 'Dosyta stanice: kamera a váha zbytků'},
        'component': [
            komp('energie-snedeno', 'Energie snědeno', valueQuantity=_q(sh['kcal_snedeno'], 'kcal')),
            komp('energie-porce', 'Energie v porci', valueQuantity=_q(sh['kcal'], 'kcal')),
            komp('bilkoviny-snedeno', 'Bílkoviny snědeno', valueQuantity=_q(sh['bilkoviny_snedeno_g'], 'g')),
            komp('bilkoviny-porce', 'Bílkoviny v porci', valueQuantity=_q(sh['bilkoviny_g'], 'g')),
            komp('zbytky', 'Zbytky celkem', valueQuantity=_q(z['vaha_g'] if z['vaha_g'] is not None else sh['zbylo_g'], 'g')),
            komp('p1146', 'Snědeno (¼ · ½ · ¾ · celá)', valueCodeableConcept=_kod(SYSTEM_P1146, kod_c, text_c)),
            komp('chod', 'Chod', valueCodeableConcept=_kod(SYSTEM_CHOD, z['kdy'], nazev_chodu)),
            komp('jidlo', 'Jídlo podle jídelníčku', valueString=z['nazev']),
        ] + slozky,
    }
    if encounter_ref:
        zdroj['encounter'] = {'reference': encounter_ref}
    return zdroj


# ---------------------------------------------------------------- mapování: jídlo → R5 NutritionIntake

def nutrition_intake(z, pacient_ref):
    """Stejný záznam jako FHIR R5 NutritionIntake (cílový zdroj pro příjem stravy, existuje až v R5)."""
    sh = souhrn(z)
    tekutiny = ('polevka', 'napoj', 'sipping')
    polozky = []
    for s in z['slozky']:
        polozka = {
            'type': {'text': 'tekutina' if any(t in s['id'] for t in tekutiny) else 'jídlo'},
            'nutritionProduct': {'concept': _kod(SYSTEM_SLOZKA, s['id'], s['nazev'])},
            'amount': _q(s['snedeno_g'], 'g', 0),
        }
        if s['snedeno_g'] < 0.5:
            polozka['notConsumed'] = True
        polozky.append(polozka)
    return {
        'resourceType': 'NutritionIntake',
        'meta': {'tag': [STITEK_DOSYTA]},
        'identifier': [{'system': SYSTEM_ZAZNAM, 'value': identifikator_zaznamu(z)}],
        'status': 'completed',
        'code': _kod(SYSTEM_CHOD, z['kdy'], CHODY[z['kdy']][0]),
        'subject': {'reference': pacient_ref},
        'occurrenceDateTime': _cas_jidla(z['den'], z['kdy']),
        'recorded': z['cas'] or _ted(),
        'performer': [{'actor': {'display': 'Dosyta · stanice v jídelně (fotka a váha)'}}],
        'consumedItem': polozky,
        'ingredientLabel': [
            {'nutrient': {'concept': {'text': 'Energie'}}, 'amount': _q(sh['kcal_snedeno'], 'kcal', 0)},
            {'nutrient': {'concept': {'text': 'Bílkoviny'}}, 'amount': _q(sh['bilkoviny_snedeno_g'], 'g')},
        ],
        'note': [{'text': _poznamka(z, sh)}],
    }


# ---------------------------------------------------------------- mapování zpět: Observation → řádek NIS

def _hodnota_komponenty(c):
    if 'valueQuantity' in c:
        return c['valueQuantity'].get('value')
    if 'valueCodeableConcept' in c:
        cc = c['valueCodeableConcept']
        k = (cc.get('coding') or [{}])[0]
        return {'kod': k.get('code'), 'text': cc.get('text') or k.get('display')}
    if 'valueString' in c:
        return c['valueString']
    if 'valueRatio' in c:
        return (c['valueRatio'].get('numerator', {}).get('value'), c['valueRatio'].get('denominator', {}).get('value'))
    return None


def zaznam_z_observation(obs):
    """FHIR Observation (záznam jídla) → slovník pro obrazovku NIS a pro test."""
    hodnoty, slozky = {}, []
    for c in obs.get('component', []) or []:
        k = ((c.get('code') or {}).get('coding') or [{}])[0]
        if k.get('system') == SYSTEM_KOD:
            hodnoty[k.get('code')] = _hodnota_komponenty(c)
        elif k.get('system') == SYSTEM_SLOZKA:
            sn, nal = _hodnota_komponenty(c) or (None, None)
            slozky.append({'id': k.get('code'), 'nazev': (c.get('code') or {}).get('text') or k.get('display'),
                           'snedeno_g': sn, 'nalozeno_g': nal,
                           'procent': round(100 * sn / nal) if sn is not None and nal else None})
    chod = hodnoty.get('chod') or {}
    p1146 = hodnoty.get('p1146') or {}
    meta = obs.get('meta') or {}
    return {
        'ref': reference(obs),
        'id': obs.get('id'),
        'verze': meta.get('versionId'),
        'zmeneno': meta.get('lastUpdated'),
        'identifikator': identifikator(obs, SYSTEM_ZAZNAM),
        'stav': obs.get('status'),
        'pacient_ref': (obs.get('subject') or {}).get('reference'),
        'cas': obs.get('effectiveDateTime'),
        'zapsano': obs.get('issued'),
        'chod': chod.get('kod'),
        'chod_text': chod.get('text'),
        'jidlo': hodnoty.get('jidlo'),
        'procent': (obs.get('valueQuantity') or {}).get('value'),
        'kcal': hodnoty.get('energie-snedeno'),
        'kcal_porce': hodnoty.get('energie-porce'),
        'bilkoviny': hodnoty.get('bilkoviny-snedeno'),
        'bilkoviny_porce': hodnoty.get('bilkoviny-porce'),
        'zbytky_g': hodnoty.get('zbytky'),
        'ctvrtina': p1146.get('kod'),
        'ctvrtina_text': p1146.get('text'),
        'metoda': (obs.get('method') or {}).get('text'),
        'poznamka': ((obs.get('note') or [{}])[0]).get('text'),
        'slozky': slozky,
        'ukazkova_data': any(t.get('code') == 'ukazkova-data' for t in meta.get('tag', [])),
    }


def pacient_z_patient(pat):
    jmeno = ((pat.get('name') or [{}])[0]).get('text')
    if not jmeno:
        n = (pat.get('name') or [{}])[0]
        jmeno = ' '.join((n.get('given') or []) + [n.get('family') or '']).strip() or None
    narozen = pat.get('birthDate')
    vek = None
    if narozen and re.match(r'\d{4}', narozen):
        vek = datetime.now().year - int(narozen[:4])
    return {'ref': reference(pat), 'id': pat.get('id'), 'kod': identifikator(pat, SYSTEM_LISTECEK),
            'jmeno': jmeno, 'narozen': narozen, 'vek': vek,
            'ukazkova_data': any(t.get('code') == 'ukazkova-data' for t in (pat.get('meta') or {}).get('tag', []))}


# ---------------------------------------------------------------- operace nad serverem

def najdi_pacienta(klient, kod):
    nalezeni = klient.hledej('Patient', {'identifier': f'{SYSTEM_LISTECEK}|{kod}'}, max_stran=1)
    return nalezeni[0] if nalezeni else None


def najdi_nebo_vytvor_pacienta(klient, kod, vzor=None):
    """Pacient podle kódu z lístečku. Když v IRIS chybí, založí se (z ukázkového vzoru, nebo jen s kódem)."""
    pat = najdi_pacienta(klient, kod)
    if pat:
        return pat
    if vzor:
        zdroj = {k: v for k, v in vzor.items() if k not in ('id', 'meta')}
        zdroj['meta'] = {'tag': [STITEK_UKAZKA]}
    else:
        zdroj = {'resourceType': 'Patient', 'meta': {'tag': [STITEK_UKAZKA]},
                 'identifier': [{'use': 'usual', 'system': SYSTEM_LISTECEK, 'value': kod}], 'active': True}
    return klient.vytvor(zdroj)


def aktivni_pobyt(klient, pacient_ref):
    pobyty = klient.hledej('Encounter', {'subject': pacient_ref, 'status': 'in-progress'}, max_stran=1)
    return pobyty[0] if pobyty else None


def zapis_jidla(r4, r5, zaznam, ukazkova_data=False):
    """Zapíše záznam jídla do IRIS: R4 Observation (vždy) a R5 NutritionIntake (když je R5 endpoint).
    Opakované uložení stejného jídla (pacient, den, chod) vytvoří novou verzi téhož resource, ne duplikát.
    ukazkova_data=True přidá štítek ukazkova-data (ukázkový oběd ze seed skriptu), jinak jen štítek dosyta."""
    z = over_zaznam(zaznam)
    stitky = [STITEK_DOSYTA, STITEK_UKAZKA] if ukazkova_data else [STITEK_DOSYTA]
    start = time.time()
    pat = najdi_nebo_vytvor_pacienta(r4, z['pacient'])
    pac_ref = reference(pat)
    pobyt = aktivni_pobyt(r4, pac_ref)
    jmeno = pacient_z_patient(pat)['jmeno']
    obs = observation_jidla(z, pac_ref, reference(pobyt) if pobyt else None, jmeno)
    obs['meta'] = {'tag': stitky}
    obs, akce = r4.uloz_podle_identifikatoru(obs, SYSTEM_ZAZNAM, identifikator_zaznamu(z))
    vysledek = {
        'observation': {'ref': reference(obs), 'verze': (obs.get('meta') or {}).get('versionId'),
                        'url': r4.url(reference(obs)), 'akce': akce},
        'pacient': {'ref': pac_ref, 'kod': z['pacient']},
        'nutrition_intake': None,
    }
    if r5:
        try:
            pat5 = najdi_nebo_vytvor_pacienta(r5, z['pacient'], vzor=pat)
            ni = dict(nutrition_intake(z, reference(pat5)), meta={'tag': stitky})
            ni, akce5 = r5.uloz_podle_identifikatoru(ni, SYSTEM_ZAZNAM, identifikator_zaznamu(z))
            vysledek['nutrition_intake'] = {'ref': reference(ni), 'verze': (ni.get('meta') or {}).get('versionId'),
                                            'url': r5.url(reference(ni)), 'akce': akce5}
        except ChybaFhir as e:  # R5 je navíc: když selže, R4 zápis platí
            vysledek['nutrition_intake'] = {'chyba': e.zprava, 'detail': e.detail}
    vysledek['trvani_ms'] = int((time.time() - start) * 1000)
    return vysledek


def zaznamy_pacienta(r4, pacient_ref, pocet=30):
    obs = r4.hledej('Observation', {'subject': pacient_ref, 'code': HLEDAT_JIDLA, '_count': str(pocet)}, max_stran=2)
    zaznamy = [zaznam_z_observation(o) for o in obs]
    zaznamy.sort(key=lambda x: (x['cas'] or '', x['zmeneno'] or ''), reverse=True)
    return zaznamy
