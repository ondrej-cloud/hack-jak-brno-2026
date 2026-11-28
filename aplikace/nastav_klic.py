#!/usr/bin/env python3
"""Dosyta · uloží klíč Claude API do .local/anthropic-api-key v kořeni repa (práva 600).

Spuštění z kořene repa:   python3 aplikace/nastav_klic.py
Smazání klíče:            python3 aplikace/nastav_klic.py --smazat

Klíč se při zadávání nezobrazuje a nikam se nevypisuje. Složka .local/ je v .gitignore.
Server si klíč načte při další analýze, restart není potřeba.
"""
import getpass
import os
import sys

KOREN_REPA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SLOZKA = os.path.join(KOREN_REPA, '.local')
SOUBOR = os.path.join(SLOZKA, 'anthropic-api-key')
RELATIVNE = os.path.relpath(SOUBOR, KOREN_REPA)


def gitignore_hlida():
    try:
        with open(os.path.join(KOREN_REPA, '.gitignore'), encoding='utf-8') as f:
            radky = [r.strip() for r in f]
    except OSError:
        return False
    return any(r in ('.local', '.local/', '/.local', '/.local/') for r in radky)


def smazat():
    try:
        os.remove(SOUBOR)
        print(f'Klíč smazán ({RELATIVNE}). Aplikace teď běží v ukázkovém režimu.')
    except FileNotFoundError:
        print('Uložený klíč tu není, nic jsem nemazal.')
    return 0


def main():
    if '--smazat' in sys.argv[1:]:
        return smazat()

    print('Dosyta · klíč Claude API')
    print(f'Uloží se do {RELATIVNE} (jen pro tebe, práva 600, mimo git).')
    try:
        klic = getpass.getpass('Vlož klíč (při psaní se nezobrazuje): ').strip()
    except (KeyboardInterrupt, EOFError):
        print('\nZrušeno, nic jsem neuložil.')
        return 1
    if not klic:
        print('Nic nezadáno, nic jsem neuložil.')
        return 1
    if any(c.isspace() for c in klic):
        print('Klíč obsahuje mezeru nebo zalomení řádku. Zkontroluj, co jsi vložil. Nic jsem neuložil.')
        return 1
    if not klic.startswith('sk-ant-'):
        print('Pozor: klíč Claude API obvykle začíná „sk-ant-“. Ukládám ho i tak.')

    os.makedirs(SLOZKA, mode=0o700, exist_ok=True)
    docasny = SOUBOR + '.tmp'
    fd = os.open(docasny, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write(klic + '\n')
    os.chmod(docasny, 0o600)
    os.replace(docasny, SOUBOR)

    print(f'Uloženo do {RELATIVNE} (práva 600). Server ho použije při další analýze, restart není potřeba.')
    if not gitignore_hlida():
        print('POZOR: .gitignore nehlídá složku .local/. Přidej do něj řádek „.local/“, ať se klíč nedostane do gitu.')
    if os.environ.get('ANTHROPIC_API_KEY'):
        print('Pozn.: proměnná ANTHROPIC_API_KEY má přednost před uloženým souborem.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
