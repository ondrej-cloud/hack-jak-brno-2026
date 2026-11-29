"""Doplní generované části záložních slajdů Dosyty (nic se neopisuje ručně):
  - 92a-z-mereni.html: tabulka 12 nádob ze podklady/test-api/sada.json a vysledky.json (+ kontrola souhrnu 61 g, 26 %, 1 z 12, 12 z 12),
  - 92c-z-fhir-r5.html a 92d-z-fhir-r4.html: zkrácený výpis R5 NutritionIntake a R4 Observation, vytvořený funkcemi
    integrace/dosyta_fhir.py na ukázkový oběd z integrace/nahraj-pacienty.py (bez zápisu do IRIS).
Spuštění: python3 generuj_zalohy.py
"""
import html, importlib.util, json, os, re, sys

REPO = '/Users/novotny/Documents/Soutěže/hack-jak-brno-2026'
SLAJDY = os.path.join(REPO, 'prezentace', 'v3', 'slajdy')
MAX_RADEK = 80


def vloz(soubor, znacka, obsah, oddelovac='\n'):
    cesta = os.path.join(SLAJDY, soubor)
    text = open(cesta, encoding='utf-8').read()
    vzor = re.compile(r'(<!-- ' + znacka + r':START[^>]*-->)(.*?)(<!-- ' + znacka + r':KONEC -->)', re.S)
    if not vzor.search(text):
        raise SystemExit(f'{soubor}: chybí značky {znacka}')
    text = vzor.sub(lambda m: m.group(1) + oddelovac + obsah + oddelovac + m.group(3), text, count=1)
    open(cesta, 'w', encoding='utf-8').write(text)


# ------------------------------------------------------------------ měření
T = os.path.join(REPO, 'podklady', 'test-api')
sada = json.load(open(os.path.join(T, 'sada.json'), encoding='utf-8'))
vysl = json.load(open(os.path.join(T, 'vysledky.json'), encoding='utf-8'))
MINUS = '−'


def znamenko(x):
    x = round(x)
    return ('+' if x > 0 else (MINUS if x < 0 else '±')) + str(abs(x))


radky, chyby, do10, presne_b = [], [], 0, 0
for k, x in sorted(sada.items()):       # podle času fotky (kód = hhmmss)
    pravda, a, b = x['pravda_g'], vysl[k]['A']['celkem_g'], vysl[k]['B']['celkem_g']
    e = a - pravda
    chyby.append(abs(e))
    v10 = abs(e) <= 0.1 * pravda
    do10 += v10
    presne_b += (b == pravda)
    cas = f'{k[:2]}:{k[2:4]}'
    tr = ' class="je-do10"' if v10 else ''
    radky.append(f'        <tr{tr}><td><span class="zal-cas">{cas}</span> {html.escape(x["popis"])}</td>'
                 f'<td>{pravda}</td><td>{round(a)}</td><td class="zal-chyba">{znamenko(e)}</td><td>{round(b)}</td></tr>')
prumer = sum(chyby) / len(chyby)
podil = sum(chyby) / sum(x['pravda_g'] for x in sada.values())
assert len(sada) == 12 and round(prumer) == 61 and round(100 * podil) == 26 and do10 == 1 and presne_b == 12, (prumer, podil, do10, presne_b)
vloz('92a-z-mereni.html', 'MĚŘENÍ', '\n'.join(radky))
print(f'měření: {len(radky)} řádků, průměr {prumer:.1f} g, {100 * podil:.1f} %, do ±10 % {do10} z 12, s váhou {presne_b} z 12')

# ------------------------------------------------------------------ FHIR
sys.path.insert(0, os.path.join(REPO, 'integrace'))
import dosyta_fhir as F  # noqa: E402
spec = importlib.util.spec_from_file_location('nahraj', os.path.join(REPO, 'integrace', 'nahraj-pacienty.py'))
N = importlib.util.module_from_spec(spec)
spec.loader.exec_module(N)
z = F.over_zaznam(N.ukazkovy_obed())
stitky = [F.STITEK_DOSYTA, F.STITEK_UKAZKA]
ni = dict(F.nutrition_intake(z, 'Patient/<id>'), meta={'tag': stitky})
obs = F.observation_jidla(z, 'Patient/<id>', 'Encounter/<id>', 'Jaroslav N.')
obs['meta'] = {'tag': stitky}
json.dump({'nutrition_intake': ni, 'observation': obs}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fhir-4127-cele.json'), 'w'),
          ensure_ascii=False, indent=2)


def cislo_json(v):
    return str(int(v)) if float(v).is_integer() else str(v)


def cislo_cz(v):
    return cislo_json(v).replace('.', ',')


# tokeny: (třída, text); radek = seznam tokenů
def K(t): return ('k', f'"{t}"')
def S(t): return ('s', f'"{t}"')
def Nn(v): return ('n', cislo_json(v))
def P(t): return ('', t)
def C(t): return ('c', t)


def html_radku(r):
    return ''.join(f'<span class="{c}">{html.escape(t)}</span>' if c else html.escape(t) for c, t in r)


def delka(r):
    return sum(len(t) for _, t in r)


def vypis(radky, nazev):
    for r in radky:
        assert delka(r) <= MAX_RADEK, (nazev, delka(r), ''.join(t for _, t in r))
    return '\n'.join(html_radku(r) for r in radky)


def q(qty):  # Quantity zkráceně: value a unit (system/code UCUM vynechané)
    return [P('{ '), K('value'), P(': '), Nn(qty['value']), P(', '), K('unit'), P(': '), S(qty['unit']), P(' }')]


# --- R5 NutritionIntake
idf = ni['identifier'][0]
polozky = ni['consumedItem']
hlavni = next(p for p in polozky if p['nutritionProduct']['concept']['coding'][0]['code'] == 'maso')
ostatni = [p for p in polozky if p is not hlavni]
kod = hlavni['nutritionProduct']['concept']['coding'][0]
en, bi = ni['ingredientLabel']
pozn = ni['note'][0]['text']
konec_pozn = pozn[pozn.index('Zbytky z váhy'):]
r5 = [
    [P('{ '), K('resourceType'), P(': '), S(ni['resourceType']), P(',')],
    [P('  '), K('identifier'), P(': [{ '), K('system'), P(': '), S(idf['system']), P(',')],
    [P('                  '), K('value'), P(': '), S(idf['value']), P(' }],')],
    [P('  '), K('status'), P(': '), S(ni['status']), P(',  '), K('code'), P(': { '), K('text'), P(': '), S(ni['code']['text']), P(' },')],
    [P('  '), K('subject'), P(': { '), K('reference'), P(': '), S(ni['subject']['reference']), P(' },')],
    [P('  '), K('occurrenceDateTime'), P(': '), S(ni['occurrenceDateTime']), P(',')],
    [P('  '), K('consumedItem'), P(': [')],
    [P('    { '), K('type'), P(': { '), K('text'), P(': '), S(hlavni['type']['text']), P(' },')],
    [P('      '), K('nutritionProduct'), P(': { '), K('concept'), P(': { '), K('text'), P(': '), S(hlavni['nutritionProduct']['concept']['text']), P(',')],
    [P('        '), K('coding'), P(': [{ '), K('system'), P(': '), S(kod['system']), P(', '), K('code'), P(': '), S(kod['code']), P(' }] } },')],
    [P('      '), K('amount'), P(': ')] + q(hlavni['amount']) + [P(' },')],
    [P('    '), C('… ' + ' · '.join(f'{p["nutritionProduct"]["concept"]["text"]} {cislo_cz(p["amount"]["value"])} {p["amount"]["unit"]}' for p in ostatni))],
    [P('  ],')],
    [P('  '), K('ingredientLabel'), P(': [')],
    [P('    { '), K('nutrient'), P(': { '), K('concept'), P(': { '), K('text'), P(': '), S(en['nutrient']['concept']['text']), P(' } },')],
    [P('      '), K('amount'), P(': ')] + q(en['amount']) + [P(' },')],
    [P('    { '), K('nutrient'), P(': { '), K('concept'), P(': { '), K('text'), P(': '), S(bi['nutrient']['concept']['text']), P(' } },')],
    [P('      '), K('amount'), P(': ')] + q(bi['amount']) + [P(' } ],')],
    [P('  '), K('note'), P(': [{ '), K('text'), P(': '), S('… ' + konec_pozn), P(' }],')],
    [P('  '), K('meta'), P(': { '), K('tag'), P(': [{ '), K('code'), P(': '), S(ni['meta']['tag'][0]['code']), P(' }, { '), K('code'), P(': '),
     S(ni['meta']['tag'][1]['code']), P(' }] } }')],
]
vloz('92c-z-fhir-r5.html', 'FHIR-R5', vypis(r5, 'R5'), oddelovac='')

# --- R4 Observation
idf = obs['identifier'][0]
komp = {c['code']['coding'][0]['code']: c for c in obs['component'] if c['code']['coding'][0]['system'] == F.SYSTEM_KOD}
slozky = [c for c in obs['component'] if c['code']['coding'][0]['system'] == F.SYSTEM_SLOZKA]
p1146 = komp['p1146']
p1146_kod = p1146['valueCodeableConcept']['coding'][0]
maso = next(c for c in slozky if c['code']['coding'][0]['code'] == 'maso')
ostatni = [c for c in slozky if c is not maso]


def kq(kod):
    v = komp[kod]['valueQuantity']
    return f'{kod} {cislo_cz(v["value"])} {v["unit"]}'


r4 = [
    [P('{ '), K('resourceType'), P(': '), S(obs['resourceType']), P(',')],
    [P('  '), K('identifier'), P(': [{ '), K('system'), P(': '), S(idf['system']), P(',')],
    [P('                  '), K('value'), P(': '), S(idf['value']), P(' }],')],
    [P('  '), K('status'), P(': '), S(obs['status']), P(',  '), K('category'), P(': [{ '), K('text'), P(': '), S(obs['category'][0]['text']), P(' }],')],
    [P('  '), K('code'), P(': { '), K('coding'), P(': [{ '), K('system'), P(': '), S(obs['code']['coding'][0]['system']), P(',')],
    [P('                         '), K('code'), P(': '), S(obs['code']['coding'][0]['code']), P(' }] },')],
    [P('  '), K('subject'), P(': { '), K('reference'), P(': '), S(obs['subject']['reference']), P(' },')],
    [P('  '), K('effectiveDateTime'), P(': '), S(obs['effectiveDateTime']), P(',')],
    [P('  '), K('valueQuantity'), P(': ')] + q(obs['valueQuantity']) + [P(',')],
    [P('  '), K('method'), P(': { '), K('text'), P(': '), S(obs['method']['text']), P(' },')],
    [P('  '), K('component'), P(': [')],
    [P('    { '), K('code'), P(': { '), K('coding'), P(': [{ '), K('system'), P(': '), S(F.SYSTEM_KOD), P(', '), K('code'), P(': '), S('p1146'), P(' }] },')],
    [P('      '), K('valueCodeableConcept'), P(': { '), K('coding'), P(': [{ '), K('system'), P(': '), S(p1146_kod['system']), P(',')],
    [P('        '), K('code'), P(': '), S(p1146_kod['code']), P(' }], '), K('text'), P(': '), S(p1146['valueCodeableConcept']['text']), P(' } },')],
    [P('    '), C('… ' + ' · '.join(kq(k) for k in ('energie-snedeno', 'energie-porce', 'zbytky')))],
    [P('    '), C('… ' + ' · '.join(kq(k) for k in ('bilkoviny-snedeno', 'bilkoviny-porce')) + ' · chod, jidlo')],
    [P('    { '), K('code'), P(': { '), K('coding'), P(': [{ '), K('system'), P(': '), S(F.SYSTEM_SLOZKA), P(', '), K('code'), P(': '),
     S(maso['code']['coding'][0]['code']), P(' }] },')],
    [P('      '), K('valueRatio'), P(': { '), K('numerator'), P(': ')] + q(maso['valueRatio']['numerator']) + [P(',')],
    [P('                      '), K('denominator'), P(': ')] + q(maso['valueRatio']['denominator']) + [P(' } },')],
    [P('    '), C('… ' + ' · '.join(f'{c["code"]["coding"][0]["code"]} {cislo_cz(c["valueRatio"]["numerator"]["value"])}/'
                                    f'{cislo_cz(c["valueRatio"]["denominator"]["value"])} g' for c in ostatni))],
    [P('  ] }')],
]
vloz('92d-z-fhir-r4.html', 'FHIR-R4', vypis(r4, 'R4'), oddelovac='')
print(f'FHIR: R5 {len(r5)} řádků (nejdelší {max(map(delka, r5))} znaků), R4 {len(r4)} řádků (nejdelší {max(map(delka, r4))} znaků)')
print('souhrn:', json.dumps(F.souhrn(z), ensure_ascii=False), F.ctvrtina(F.souhrn(z)['podil']))
