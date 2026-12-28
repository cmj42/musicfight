"""Score language: notes, chords, voicings, arpeggios, drum grids. All times are in beats (quarter notes)."""
import re, math, random
import numpy as np
PC = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
def pitch(name, octv=None):
    m = re.match(r'^([a-g])(#{1,2}|b{1,2})?(-?\d)?$', name); assert m, f'bad note {name}'
    p = PC[m[1]] + (len(m[2]) if m[2] and m[2][0] == '#' else -len(m[2]) if m[2] else 0)
    o = int(m[3]) if m[3] is not None else octv; assert o is not None, f'no octave for {name}'
    return p + 12 * (o + 1), o
def dur(tok):
    m = re.match(r'^(\d+)(\.{0,2})(t?)$', tok); assert m, f'bad length {tok}'
    d = 4.0 / int(m[1]); d *= {0: 1, 1: 1.5, 2: 1.75}[len(m[2])]; return d * (2 / 3 if m[3] else 1)
class Note(tuple):
    __slots__ = ()
def N(b, d, p, v=0.8, /, **k): return (float(b), float(d), int(p), float(v), k)
def seq(s, at=0.0, vel=0.8, octv=4, tr=0, gate=0.95, bpb=4, hum=0.0, L=1.0):
    """'d5/8 f a c6/4 | [d4 f a]/2 r/4' — '|' checks the bar; flags after the length: > accent, ' staccato, _ legato, ? ghost, ~ tie, ! strong"""
    out = []; t = 0.0; ln = L; o = octv; tie = {}
    for tok in s.replace('|', ' | ').split():
        if tok == '|':
            r = (t + 1e-6) % bpb
            assert r < 2e-3 or bpb - r < 2e-3, f'bar check failed at beat {t:.3f} in: {s[:80]}'
            continue
        m = re.match(r"^(\[[^\]]*\]|[a-gr][#b]*-?\d?)(?:/(\d+\.{0,2}t?))?([>'_?~!]*)$", tok)
        if not m and tok.startswith('['): raise ValueError('chord needs no spaces: use [d4,f4,a4] : ' + tok)
        assert m, f'bad token {tok}'
        if m[2]: ln = dur(m[2])
        fl = m[3] or ''
        g = 0.42 if "'" in fl else 1.06 if '_' in fl else gate
        v = vel + (0.14 if '>' in fl else 0) + (0.22 if '!' in fl else 0) - (0.28 if '?' in fl else 0)
        body = m[1]
        if body[0] == 'r' : t += ln; continue
        ps = []
        for nm in (body[1:-1].split(',') if body[0] == '[' else [body]):
            p, o = pitch(nm, o); ps.append(p + tr)
        for p in ps:
            if p in tie:
                b0, d0, v0 = tie.pop(p); full = d0 + ln
                if '~' in fl: tie[p] = (b0, full, v0)
                else: out.append(N(at + b0, full * (g if g <= 1 else 1) + (0 if g <= 1 else 0.06), p, v0))
            elif '~' in fl: tie[p] = (t, ln, v)
            else: out.append(N(at + t, ln * g, p, min(1, max(0.05, v))))
        t += ln
    assert not tie, 'dangling tie'
    return out
def seqlen(s, L=1.0):
    t = 0.0; ln = L
    for tok in s.replace('|', ' ').split():
        m = re.match(r"^(\[[^\]]*\]|[a-gr][#b]*-?\d?)(?:/(\d+\.{0,2}t?))?", tok); ln = dur(m[2]) if m[2] else ln; t += ln
    return t
# ---- transforms ----
def shift(ns, b): return [(n[0] + b,) + tuple(n[1:]) for n in ns]
def trans(ns, s): return [(n[0], n[1], n[2] + s, n[3], n[4]) for n in ns]
def velo(ns, k, add=0.0): return [(n[0], n[1], n[2], min(1, max(0.03, n[3] * k + add)), n[4]) for n in ns]
def rep(ns, length, times): return [x for i in range(times) for x in shift(ns, i * length)]
def cut(ns, a, b): return [n for n in ns if a - 1e-6 <= n[0] < b - 1e-6]
def octs(ns, *o, k=1.0): return ns + [(n[0], n[1], n[2] + 12 * j, n[3] * k, n[4]) for j in o for n in ns]
def cresc(ns, a, b, v0, v1): return [(n[0], n[1], n[2], (n[3] * (v0 + (v1 - v0) * min(1, max(0, (n[0] - a) / (b - a))))) if a <= n[0] < b else n[3], n[4]) for n in ns]
def human(ns, ms=6, dv=0.06, bpm=150, seed=1):
    r = random.Random(seed); k = bpm / 60000
    return [(max(0, n[0] + r.gauss(0, ms) * k), n[1], n[2], min(1, max(0.05, n[3] + r.uniform(-dv, dv))), n[4]) for n in ns]
def swing(ns, amt=0.16, grid=0.5):
    """delay the off-grid subdivision: amt in fraction of the grid (0.33 = triplet feel)"""
    out = []
    for n in ns:
        k = round(n[0] / grid * 2) if abs(n[0] / (grid / 2) - round(n[0] / (grid / 2))) < 1e-3 else None
        out.append((n[0] + (amt * grid / 2 if k is not None and k % 2 else 0), n[1], n[2], n[3], n[4]))
    return out
def invert(ns, axis): return [(n[0], n[1], 2 * axis - n[2], n[3], n[4]) for n in ns]
def retro(ns, total): return sorted([(total - n[0] - n[1], n[1], n[2], n[3], n[4]) for n in ns])
def stretch(ns, k): return [(n[0] * k, n[1] * k, n[2], n[3], n[4]) for n in ns]
# ---- chords ----
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '5': (0, 7), 'dim': (0, 3, 6), 'aug': (0, 4, 8), 'sus2': (0, 2, 7), 'sus4': (0, 5, 7), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), '7': (0, 4, 7, 10), 'maj7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10),
        'mM7': (0, 3, 7, 11), 'dim7': (0, 3, 6, 9), 'm7b5': (0, 3, 6, 10), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14), 'maj9': (0, 4, 7, 11, 14), 'm9': (0, 3, 7, 10, 14), '9': (0, 4, 7, 10, 14), '7b9': (0, 4, 7, 10, 13), '7#9': (0, 4, 7, 10, 15),
        '7sus4': (0, 5, 7, 10), 'maj7#11': (0, 4, 7, 11, 18), 'm11': (0, 3, 7, 10, 14, 17), '69': (0, 4, 7, 9, 14), '7b13': (0, 4, 7, 10, 20), '7alt': (0, 4, 10, 13, 20), '9sus4': (0, 5, 7, 10, 14), 'maj13': (0, 4, 7, 11, 14, 21), '11': (0, 7, 10, 14, 17), '13': (0, 4, 10, 14, 21), 'm6add9': (0, 3, 7, 9, 14), 'm69': (0, 3, 7, 9, 14), '7#11': (0, 4, 7, 10, 18), 'maj7#5': (0, 4, 8, 11)}
def chord(sym):
    """'Ebmaj7/G' -> dict(root pc, bass pc, tones [pc...])"""
    m = re.match(r'^([A-G])([#b]?)([^/]*)(?:/([A-G])([#b]?))?$', sym); assert m and m[3] in QUAL, f'bad chord {sym}'
    r = (PC[m[1].lower()] + {'#': 1, 'b': -1, '': 0}[m[2]]) % 12
    b = (PC[m[4].lower()] + {'#': 1, 'b': -1, '': 0, None: 0}[m[5]]) % 12 if m[4] else r
    return dict(root=r, bass=b, tones=[(r + i) % 12 for i in QUAL[m[3]]], iv=QUAL[m[3]], sym=sym)
def prog(s, beats=4.0, at=0.0):
    """'Dm9 | Bbmaj7 C | Am7' -> [(beat, dur, chord)]; chords inside a bar share it equally; '%' repeats"""
    out = []; t = at; last = None
    for bar in s.split('|'):
        cs = bar.split();
        if not cs: continue
        for c in cs:
            last = last if c == '%' else chord(c); out.append((t, beats / len(cs), last)); t += beats / len(cs)
    return out
def near(pc, ref): return pc + 12 * round((ref - pc) / 12)
def bassnotes(pr, lo=28): return [(b, d, lo + (c['bass'] - lo) % 12) for b, d, c in pr]
def voice(pr, lo=52, hi=76, n=4, drop=None):
    """smooth voicings: enumerate chord-tone sets inside [lo,hi], pick least movement; 7ths/9ths kept, 5th dropped first"""
    out = []; prev = None
    for b, d, c in pr:
        pcs = list(dict.fromkeys(c['tones']))
        if len(pcs) > n:
            fifth = (c['root'] + 7) % 12
            if fifth in pcs: pcs.remove(fifth)
            while len(pcs) > n: pcs.remove(c['root'] if c['root'] in pcs else pcs[-1])
        cand = []
        base = [[p for p in range(lo, hi + 1) if p % 12 == pc] for pc in pcs]
        def go(i, cur):
            if i == len(base): cand.append(tuple(sorted(cur))); return
            for p in base[i]: go(i + 1, cur + [p])
        go(0, [])
        if len(pcs) < n:
            cand = [tuple(sorted(x + (y,))) for x in cand for pc in pcs for y in range(lo, hi + 1) if y % 12 == pc and y not in x]
        def cost(v):
            sp = v[-1] - v[0]; g = [b2 - a for a, b2 in zip(v, v[1:])]
            s = 0.6 * abs(sp - 14) + sum(6 for k in g if k < 2) + sum(2 for k in g if k < 3 and v[0] < 57) + sum(1.5 * (k - 9) for k in g if k > 9) + 0.15 * abs(sum(v) / len(v) - (lo + hi) / 2)
            if prev: s += sum(min(abs(p - q) for q in prev) for p in v) * 1.1 + 0.8 * abs(v[-1] - prev[-1])
            return s
        v = min(set(cand), key=cost); prev = v; out.append((b, d, list(v), c))
    return out
def pads(pr, lo=52, hi=76, n=4, vel=0.7, gate=0.98): return [N(b, d * gate, p, vel) for b, d, v, c in voice(pr, lo, hi, n) for p in v]
def stabs(pr, rhythm, step=0.25, lo=55, hi=79, n=4, vel=0.8, gate=0.8, cell=16):
    """rhythm: 'x..x..x.' grid across the progression, X = accent, sustain with '-'"""
    vs = voice(pr, lo, hi, n); out = []; end = max(b + d for b, d, _, _ in vs); st0 = vs[0][0]; r = rhythm.replace(' ', '').replace('|', '')
    k = 0
    while st0 + k * step < end - 1e-6:
        c = r[k % len(r)]
        if c in 'xXo':
            j = k + 1
            while j - k < 64 and r[j % len(r)] == '-' and st0 + j * step < end: j += 1
            b = st0 + k * step; v = next((x[2] for x in vs if x[0] - 1e-6 <= b < x[0] + x[1] - 1e-6), None) or ()
            for p in v: out.append(N(b, (j - k) * step * gate, p, vel + (0.15 if c == 'X' else -0.2 if c == 'o' else 0)))
        k += 1
    return out
def ladder(c, lo, k):
    """k-th chord tone at or above lo"""
    pcs = sorted(set((p - lo) % 12 for p in c['tones'])); return lo + pcs[k % len(pcs)] + 12 * (k // len(pcs))
def arp(pr, pat='0 1 2 3 4 3 2 1', step=0.25, lo=60, vel=0.7, gate=0.85, acc='X...', reset=True):
    """pattern indexes the chord ladder above lo; '.' = rest, '-' = hold"""
    pt = pat.split(); out = []
    for b, d, c in pr:
        n = int(round(d / step)); k0 = 0 if reset else int(round((b - pr[0][0]) / step))
        for i in range(n):
            x = pt[(k0 + i) % len(pt)]
            if x in '.': continue
            if x == '-':
                if out: q = out[-1]; out[-1] = (q[0], q[1] + step, q[2], q[3], q[4])
                continue
            a = acc[(k0 + i) % len(acc)]
            out.append(N(b + i * step, step * gate, ladder(c, lo, int(x)), vel + (0.14 if a == 'X' else 0.06 if a == 'x' else 0)))
    return out
def bassline(pr, pat, step=0.25, lo=28, vel=0.85, gate=0.9):
    """R root  8 octave  5 fifth  3 third  7 seventh  . rest  - hold  ; lower-case 'r' = soft root; digits relative to the chord root/bass"""
    p = pat.replace(' ', '').replace('|', ''); out = []; t0 = pr[0][0]
    for b, d, c in pr:
        n = int(round(d / step)); k0 = int(round((b - t0) / step)); r = lo + (c['bass'] - lo) % 12
        iv = c['iv']
        for i in range(n):
            x = p[(k0 + i) % len(p)]
            if x == '.': continue
            if x == '-':
                if out: q = out[-1]; out[-1] = (q[0], q[1] + step, q[2], q[3], q[4])
                continue
            o = {'R': 0, 'r': 0, '8': 12, '5': 7 if 7 in iv else iv[min(2, len(iv) - 1)], '3': iv[1] if len(iv) > 2 else 12, '7': 10, '4': 5, '2': 2, '1': 11, '9': 14, 'V': -5, 'b': 1, 'm': 3, 'T': 6, 'L': -1, 'w': -2, '6': 9}[x]
            q = r + (o if x in 'Rr8' else ((c['root'] + o - r) % 12 if x != 'V' else -5)); out.append(N(b + i * step, step * gate, q, vel - (0.25 if x == 'r' else 0)))
    return out
def grid(pat, step=0.25, at=0.0, bars=1, blen=None, vel=0.85, pitch=60):
    """drum grid: X accent, x normal, o soft, g ghost, . rest"""
    p = pat.replace(' ', '').replace('|', ''); L = blen or len(p) * step; V = {'X': vel + 0.13, 'x': vel, 'o': vel * 0.72, 'g': vel * 0.4}
    return [N(at + r * L + i * step, step, pitch, min(1, V[c])) for r in range(bars) for i, c in enumerate(p) if c in V]
def roll(at, length, start=0.5, end=0.125, v0=0.35, v1=0.95, pitch=60, bend=0):
    """accelerating roll (snare builds): 8ths -> 16ths -> 32nds in equal thirds"""
    out = []; steps = []; s = start
    while s >= end - 1e-9: steps.append(s); s /= 2
    seg = length / len(steps); t = 0
    for s in steps:
        k = 0
        while k * s < seg - 1e-6:
            u = (t + k * s) / length; out.append(N(at + t + k * s, s, pitch + round(bend * u), v0 + (v1 - v0) * u)); k += 1
        t += seg
    return out
