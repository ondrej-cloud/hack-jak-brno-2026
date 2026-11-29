#!/usr/bin/env python3
"""Dosyta · video, krok 4: vlastní ambientní hudba (žádná stažená, jen syntéza, standardní knihovna Pythonu).

Klidný pad v pomalých akordech Cmaj7 → Am9 → Fmaj9 → G7sus4 → … → Cmaj9, měkký náběh i doznění, pod tím tichý bas
a řídké měkké tóny (jako elektrické piano), které se rozplynou v dozvuku. Barva je tlumená: jen pár harmonických,
na konci jednopólová dolní propust. Dozvuk dělá ffmpeg (afir) s impulsní odezvou, kterou tenhle skript taky vyrobí.

Výstup do složky: pad.wav (pad + bas), tony.wav (měkké tóny), ir.wav (impulsní odezva prostoru). Délku dává argument.
Použití: python3 hudba.py <složka> <délka v s>
"""
import math
import os
import random
import struct
import sys
import wave

SR = 32000                       # stačí: nic nad ~4 kHz, ffmpeg pak převzorkuje na 48 kHz
TAB = 4096
MASKA = TAB - 1


def midi_hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tabulka(harmonicke):
    """jedna perioda tónu: součet harmonických (relativní hlasitosti)"""
    t = [sum(a * math.sin(2 * math.pi * (i + 1) * k / TAB) for i, a in enumerate(harmonicke)) for k in range(TAB)]
    m = max(abs(x) for x in t)
    return [x / m for x in t]


PAD = tabulka([1.0, 0.30, 0.11, 0.05, 0.02])
BAS = tabulka([1.0, 0.12])
PIANO = tabulka([1.0, 0.18, 0.04])

# akordy (MIDI): (bas, hlasy)
AKORDY = [
    (36, [48, 55, 59, 64]),          # Cmaj7
    (33, [45, 52, 55, 59, 60]),      # Am9
    (41, [41, 48, 52, 55, 57]),      # Fmaj9
    (43, [43, 50, 53, 55, 60]),      # G7sus4
    (36, [48, 55, 59, 62, 64]),      # Cmaj9
    (33, [45, 52, 55, 60, 64]),      # Am7
    (41, [41, 48, 52, 57, 59]),      # Fmaj7#11 (měkce)
    (36, [48, 55, 59, 62, 64]),      # Cmaj9 (závěr)
]


def obalka(i, n, nabeh, dozneni):
    """náběh a doznění tvaru sinus², uprostřed 1"""
    if i < nabeh:
        return math.sin(0.5 * math.pi * i / nabeh) ** 2
    if i > n - dozneni:
        return math.sin(0.5 * math.pi * (n - i) / dozneni) ** 2
    return 1.0


def pridej_ton(kanaly, tab, hz, start, delka, hlasitost, nabeh, dozneni, rozladeni_centu=0.0, panorama=0.0, lfo_hz=0.0, lfo_hloubka=0.0, faze=0.0):
    """jeden tón do stereo bufferu (dva oscilátory jemně rozladěné do stran)"""
    l, p = kanaly
    i0 = int(start * SR)
    n = min(int(delka * SR), len(l) - i0)
    if n <= 0:
        return
    nab, doz = int(nabeh * SR), int(dozneni * SR)
    gl = hlasitost * math.sqrt(0.5 * (1 - panorama))
    gp = hlasitost * math.sqrt(0.5 * (1 + panorama))
    kroky = []
    for c in (-rozladeni_centu, rozladeni_centu):
        kroky.append(TAB * hz * 2 ** (c / 1200) / SR)
    ka, kb = kroky
    fa, fb = faze * TAB, (faze + 0.37) * TAB
    w = 2 * math.pi * lfo_hz / SR
    for i in range(n):
        e = obalka(i, n, nab, doz)
        if lfo_hloubka:
            e *= 1 - lfo_hloubka * (0.5 + 0.5 * math.sin(w * i + faze * 6.283))
        a = tab[int(fa) & MASKA]
        b = tab[int(fb) & MASKA]
        fa += ka
        fb += kb
        l[i0 + i] += e * gl * (0.72 * a + 0.28 * b)
        p[i0 + i] += e * gp * (0.28 * a + 0.72 * b)


def pridej_uder(kanaly, hz, start, hlasitost, panorama, tau=1.6):
    """měkký tón: pomalejší náběh (45 ms), exponenciální doznění, dva jemně rozladěné oscilátory (ne čistý sinus = nepípá)"""
    l, p = kanaly
    i0 = int(start * SR)
    n = min(int(tau * 5 * SR), len(l) - i0)
    if n <= 0:
        return
    k = TAB * hz / SR
    k2 = TAB * hz * 2 ** (6 / 1200) / SR
    f = 0.0
    f2 = 0.31 * TAB
    nab = int(0.045 * SR)
    gl = hlasitost * math.sqrt(0.5 * (1 - panorama))
    gp = hlasitost * math.sqrt(0.5 * (1 + panorama))
    pokles = math.exp(-1 / (tau * SR))
    e = 1.0
    for i in range(n):
        x = 0.5 * (PIANO[int(f) & MASKA] + PIANO[int(f2) & MASKA]) * e * (math.sin(0.5 * math.pi * i / nab) ** 2 if i < nab else 1.0)
        f += k
        f2 += k2
        e *= pokles
        l[i0 + i] += gl * x
        p[i0 + i] += gp * x


def dolni_propust(x, fc):
    a = 1 - math.exp(-2 * math.pi * fc / SR)
    y = 0.0
    out = [0.0] * len(x)
    for i, v in enumerate(x):
        y += a * (v - y)
        out[i] = y
    return out


def uloz(cesta, l, p, rezerva=0.89):
    m = max(max(abs(v) for v in l), max(abs(v) for v in p)) or 1.0
    g = rezerva / m
    with wave.open(cesta, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        data = bytearray()
        for a, b in zip(l, p):
            data += struct.pack('<hh', int(max(-1, min(1, a * g)) * 32767), int(max(-1, min(1, b * g)) * 32767))
        w.writeframes(bytes(data))


def impulsni_odezva(cesta, delka=4.2):
    """prostor: rané odrazy + hustý dozvuk (šum s exponenciálním poklesem), ve vyšších frekvencích tlumený rychleji"""
    rnd = random.Random(29112026)
    n = int(delka * SR)
    kanaly = []
    for kanal in range(2):
        tau = delka / 6.9                       # −60 dB na konci
        sum_ = [rnd.gauss(0, 1) * math.exp(-i / (tau * SR)) for i in range(n)]
        tmavy = dolni_propust(sum_, 2600)
        velmi_tmavy = dolni_propust(sum_, 700)
        # s časem ubývají výšky: prolínání z tmavého do velmi tmavého
        x = [tmavy[i] * (1 - i / n) + velmi_tmavy[i] * (i / n) * 1.6 for i in range(n)]
        nab = int(0.018 * SR)                   # měkký nástup dozvuku
        for i in range(nab):
            x[i] *= i / nab
        for zpozdeni, g in ((0.011, 0.5), (0.019, 0.35), (0.027 + 0.004 * kanal, 0.28), (0.041, 0.2)):
            x[int(zpozdeni * SR)] += g * 6
        kanaly.append(x)
    uloz(cesta, kanaly[0], kanaly[1], 0.7)


def main():
    slozka, delka = sys.argv[1], float(sys.argv[2])
    os.makedirs(slozka, exist_ok=True)
    n = int((delka + 0.5) * SR)
    pad = ([0.0] * n, [0.0] * n)
    tony = ([0.0] * n, [0.0] * n)
    krok = delka / (len(AKORDY) - 0.35)       # délka akordu, poslední doznívá do konce
    rnd = random.Random(1127)
    for j, (bas, hlasy) in enumerate(AKORDY):
        t0 = j * krok - (0.0 if j == 0 else 1.6)
        d = krok + (3.4 if j < len(AKORDY) - 1 else 1.2) + (0.0 if j == 0 else 1.6)
        d = min(d, delka + 0.4 - max(0.0, t0))
        t0 = max(0.0, t0)
        for k, m in enumerate(hlasy):
            pridej_ton(pad, PAD, midi_hz(m), t0, d, 0.16, 2.6 if j else 1.2, 3.2, rozladeni_centu=4.5,
                       panorama=(-0.45 + 0.9 * k / max(1, len(hlasy) - 1)) * 0.7, lfo_hz=0.11 + 0.03 * k, lfo_hloubka=0.16, faze=rnd.random())
        pridej_ton(pad, BAS, midi_hz(bas), t0, d, 0.26, 2.0 if j else 1.2, 3.0, rozladeni_centu=1.5)
        # vysoký třpyt: kvinta a tercie o oktávu výš, velmi tiše, až v druhé polovině
        if j >= 3:
            for m in hlasy[-2:]:
                pridej_ton(pad, PAD, midi_hz(m + 12), t0 + 0.8, d - 0.8, 0.035, 3.0, 3.0, rozladeni_centu=7, panorama=rnd.uniform(-0.6, 0.6),
                           lfo_hz=0.23, lfo_hloubka=0.5, faze=rnd.random())
        # měkké tóny: čtyři na akord z tónů akordu o oktávu výš, mírně nepravidelně
        if j < len(AKORDY) - 1:
            vzor = [hlasy[-1], hlasy[1], hlasy[-2], hlasy[2]]
            for u, m in enumerate(vzor):
                t = j * krok + 0.6 + u * krok / 4 + rnd.uniform(-0.06, 0.06)
                if 3.0 < t < delka - 3.5:
                    pridej_uder(tony, midi_hz(m + 12), t, 0.12 * (0.85 + 0.3 * rnd.random()), rnd.uniform(-0.5, 0.5))
    pad = (dolni_propust(pad[0], 2400), dolni_propust(pad[1], 2400))
    tony = (dolni_propust(tony[0], 2200), dolni_propust(tony[1], 2200))
    uloz(os.path.join(slozka, 'pad.wav'), *pad)
    uloz(os.path.join(slozka, 'tony.wav'), *tony)
    impulsni_odezva(os.path.join(slozka, 'ir.wav'))
    print(f'hudba {delka:.2f} s → {slozka}/pad.wav, tony.wav, ir.wav (akord {krok:.2f} s)')


if __name__ == '__main__':
    main()
