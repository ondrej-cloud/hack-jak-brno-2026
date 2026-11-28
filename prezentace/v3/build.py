"""Složí prezentaci ze spolecne/sablona.html a slajdů slajdy/NN-*.html (v pořadí podle čísla), připojí css/*.css a js/*.js.

Celá prezentace:      python3 prezentace/deck/build.py                 -> index.html
Náhled vybraných:     python3 prezentace/deck/build.py 04 05           -> nahled-04-05.html (jen snímky 04 a 05 + společné soubory 00-* a zz-*)
Náhled se hodí při práci na jednom snímku: cizí rozpracované snímky ho nerozbijí. V náhledu má první vybraný snímek adresu #1."""
import json, sys
from pathlib import Path
D = Path(__file__).resolve().parent
jen = [a for a in sys.argv[1:] if a[:2].isdigit()]
cfg = json.loads((D / 'balik.json').read_text(encoding='utf-8'))
patri = lambda p: not jen or p.name.startswith(('00-', 'zz-')) or any(p.name.startswith(n) or p.name.startswith('s' + n) for n in jen)  # zz-* = společné přepisy na konec (sazba:b), i v náhledu
slajdy = [p for p in sorted((D / 'slajdy').glob('[0-9][0-9]*-*.html')) if not jen or any(p.name.startswith(n) for n in jen)]
html = '\n\n'.join(p.read_text(encoding='utf-8').strip() for p in slajdy)
css = '\n'.join(f'<link rel="stylesheet" href="css/{p.name}">' for p in sorted((D / 'css').glob('*.css')) if patri(p))
js = '\n'.join(f'<script src="js/{p.name}"></script>' for p in sorted((D / 'js').glob('*.js'), key=lambda p: (p.name != '00-varianty.js', p.name)) if patri(p))  # přepínač variant první
out = (D / 'spolecne' / 'sablona.html').read_text(encoding='utf-8')
for co, cim in (('<!--PRUBEH-->', cfg.get('prubeh', '')), ('<!--TITULEK-->', cfg['titulek']), ('<!--AKCENT-->', cfg['akcent']),
                ('<!--SLAJDY-->', html), ('<!--CSS-->', css), ('<!--JS-->', js)):
    out = out.replace(co, cim)
cil = D / ('nahled-' + '-'.join(jen) + '.html' if jen else 'index.html')
cil.write_text(out, encoding='utf-8')
print(f'{cil.name}: {len(slajdy)} slajdů, {css.count("<link")} css, {js.count("<script")} js')
