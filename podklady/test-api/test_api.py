"""Dosyta · test: odhad jídla jen z fotky (A) vs. fotka s váhou (B), Claude API.

  KLIC_TEST=… python3 test_api.py <složka se sada.json a fotkami A/ a B/>

Prompt modelu je ponechaný v původním znění testu z 28. 11. (i se starým názvem projektu Dojezeno),
protože podle něj vznikly uložené výsledky ve vysledky.json.
"""
import base64, json, os, pathlib, sys
from concurrent.futures import ThreadPoolExecutor
import anthropic

S = pathlib.Path(sys.argv[1])
client = anthropic.Anthropic(api_key=os.environ["KLIC_TEST"])
MODEL = 'claude-opus-5-5'
sada = json.load(open(S / 'sada.json'))
MENU = {
 'polévka': 'polévka, porce 200 ml (asi 200 g), v misce',
 'frikasé': 'kuřecí frikasé se zeleninou 250 g a špecle 250 g na jednom talíři',
 'špecle': 'špecle, porce 250 g',
 'rizoto': 'rizoto, porce 450 g (dieta 3) nebo 350 g (dieta 9), posypané sýrem 30 g',
}
def menu(popis):
    for k, v in MENU.items():
        if k in popis or (k == 'polévka' and 'misk' in popis): return v
    return 'neznámé'
SCHEMA = {'type': 'object', 'additionalProperties': False, 'required': ['displej_kg', 'slozky', 'celkem_g'], 'properties': {
    'displej_kg': {'type': 'number', 'description': 'údaj z displeje váhy v kg, -1 když displej není vidět'},
    'slozky': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['nazev', 'gramy'],
               'properties': {'nazev': {'type': 'string'}, 'gramy': {'type': 'number'}}}},
    'celkem_g': {'type': 'number', 'description': 'hmotnost jídla v nádobě v gramech, bez nádoby'}}}
def dotaz(k, varianta):
    v = sada[k]
    # původní znění promptu z testu 28. 11. (viz docstring), podle něj vznikly výsledky ve vysledky.json
    text = (f'Jsi systém Dojezeno pro nemocniční kuchyni. Na fotce je nádoba s jídlem. Z jídelníčku víme, co se podávalo: {menu(v["popis"])}. '
            'Odhadni, kolik gramů jídla je teď v nádobě (bez nádoby), a rozděl to po složkách.')
    if varianta == 'B':
        text += (f' Na fotce je i displej kuchyňské váhy, na které nádoba stojí. Váha ukazuje nádobu i s jídlem, prázdná nádoba váží {v["tara_g"]} g. '
                 'Přečti displej, spočítej hmotnost jídla a rozděl ji po složkách podle toho, co vidíš.')
    else:
        text += ' Váha na fotce není, odhaduj jen podle toho, co vidíš. Do displej_kg dej -1.'
    obr = base64.standard_b64encode((S / varianta / f'{k}.jpg').read_bytes()).decode()
    m = client.messages.create(model=MODEL, max_tokens=16000,
        output_config={'effort': 'medium', 'format': {'type': 'json_schema', 'schema': SCHEMA}},
        messages=[{'role': 'user', 'content': [{'type': 'image', 'source': {'type': 'base64', 'media_type': 'image/jpeg', 'data': obr}}, {'type': 'text', 'text': text}]}])
    if m.stop_reason != 'end_turn': return k, varianta, {'chyba': m.stop_reason}, m.usage
    t = next(b.text for b in m.content if b.type == 'text')
    return k, varianta, json.loads(t), m.usage
vysl, tok = {}, [0, 0]
with ThreadPoolExecutor(6) as ex:
    for k, var, r, u in ex.map(lambda a: dotaz(*a), [(k, var) for k in sada for var in 'AB']):
        vysl.setdefault(k, {})[var] = r; tok[0] += u.input_tokens; tok[1] += u.output_tokens
json.dump(vysl, open(S / 'vysledky.json', 'w'), ensure_ascii=False, indent=1)
ea, eb = [], []
print(f'{"fotka":8} {"co":28} {"pravda":>7} {"A jen fotka":>12} {"B s váhou":>10} {"displej":>8}')
for k, v in sada.items():
    a, b = vysl[k]['A'], vysl[k]['B']
    ga, gb = a.get('celkem_g'), b.get('celkem_g')
    if ga is not None: ea.append(abs(ga - v['pravda_g']))
    if gb is not None: eb.append(abs(gb - v['pravda_g']))
    print(f'{k:8} {v["popis"][:28]:28} {v["pravda_g"]:7} {ga!s:>12} {gb!s:>10} {b.get("displej_kg")!s:>8}')
print(f'\nprůměrná chyba A (jen fotka): {sum(ea)/len(ea):.0f} g | B (fotka + váha): {sum(eb)/len(eb):.0f} g | n = {len(ea)}')
print(f'tokeny: vstup {tok[0]}, výstup {tok[1]}, cena asi ${tok[0]/1e6*4 + tok[1]/1e6*20:.2f}')
