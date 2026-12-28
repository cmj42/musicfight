"""Melodic helpers: scales, runs, piano voicing of a tune, hockets, ornaments."""
from score import *
MODES = {'min': (0, 2, 3, 5, 7, 8, 10), 'hm': (0, 2, 3, 5, 7, 8, 11), 'maj': (0, 2, 4, 5, 7, 9, 11), 'dor': (0, 2, 3, 5, 7, 9, 10), 'phr': (0, 1, 3, 5, 7, 8, 10), 'phd': (0, 1, 4, 5, 7, 8, 10), 'lyd': (0, 2, 4, 6, 7, 9, 11), 'mix': (0, 2, 4, 5, 7, 9, 10), 'mm': (0, 2, 3, 5, 7, 9, 11), 'pent': (0, 3, 5, 7, 10), 'pmaj': (0, 2, 4, 7, 9), 'dim': (0, 2, 3, 5, 6, 8, 9, 11), 'wt': (0, 2, 4, 6, 8, 10), 'chr': tuple(range(12)), 'loc': (0, 1, 3, 5, 6, 8, 10)}
def P(nm): return pitch(nm)[0]
def scale(root, mode, lo, hi):
    r = PC[root[0].lower()] + (1 if '#' in root else -1 if root[1:] == 'b' else 0); return [p for p in range(lo, hi + 1) if (p - r) % 12 in MODES[mode]]
def run(at, length, frm, to, sc, step=0.125, v0=0.55, v1=0.95, gate=0.95, skip=1):
    """scale run that ARRIVES at `to` on beat at+length (the arrival note itself is not written)"""
    n = int(round(length / step)); up = to > frm; S = sorted(sc); t = min(range(len(S)), key=lambda i: abs(S[i] - to)); out = []
    for i in range(n):
        j = t + (-(n - i) if up else (n - i)) * skip; j = max(0, min(len(S) - 1, j)); out.append(N(at + i * step, step * gate, S[j], v0 + (v1 - v0) * i / n))
    return out
def arprun(at, length, c, lo, step=0.125, up=True, v0=0.5, v1=0.95, gate=0.95, start=0):
    n = int(round(length / step)); return [N(at + i * step, step * gate, ladder(c, lo, start + (i if up else n - 1 - i)), v0 + (v1 - v0) * i / n) for i in range(n)]
def chordat(pr, b):
    for x in pr:
        if x[0] - 1e-6 <= b < x[0] + x[1] - 1e-6: return x[2]
    return pr[-1][2]
def pianoize(mel, pr, low=True, fillmin=0.45, inner=2, k=0.8):
    """tune in octaves with chord tones packed under the long / strong notes"""
    out = []
    for b, d, p, v, o in mel:
        out.append(N(b, d, p, v))
        if low: out.append(N(b, d, p - 12, v * 0.86))
        if d >= fillmin:
            c = chordat(pr, b); t = [q for q in range(p - (9 if low else 14), p - 2) if q % 12 in c['tones']]
            t2 = []
            for q in reversed(t):
                if all(abs(q - z) > 2 for z in t2): t2.append(q)
            for q in t2[:inner]: out.append(N(b, d * 0.9, q, v * k))
    return out
def pedal(line, ped, step=0.25, vel=0.8, pv=0.62, gate=0.85, at=0.0, first=True):
    """toccata figure: moving line alternates with a repeated pedal note"""
    out = []
    for i, p in enumerate(line): a = at + i * 2 * step; out += [N(a + (0 if first else step), step * gate, p, vel + (0.1 if i % 4 == 0 else 0)), N(a + (step if first else 0), step * gate, ped, pv)]
    return out
def line(s, octv=5): return [n[2] for n in seq(s, octv=octv, L=0.5)]
def oct_(ns, k=0.85): return ns + [N(n[0], n[1], n[2] + 12, n[3] * k) for n in ns]
def low_(ns, k=0.85): return ns + [N(n[0], n[1], n[2] - 12, n[3] * k) for n in ns]
def third(ns, sc, deg=2, k=0.8):
    """parallel harmony inside the scale: deg=2 a third above, -2 a third below, 5 a sixth above"""
    S = sorted(sc); out = []
    for n in ns: i = min(range(len(S)), key=lambda j: abs(S[j] - n[2])); out.append(N(n[0], n[1], S[max(0, min(len(S) - 1, i + deg))], n[3] * k))
    return out
def grace(ns, sc, every=0.99, step=0.0625, down=False):
    """short grace note before long notes"""
    S = sorted(sc); out = []
    for n in ns:
        if n[1] >= every and n[0] > step: i = min(range(len(S)), key=lambda j: abs(S[j] - n[2])); out.append(N(n[0] - step, step, S[i + (1 if down else -1)], n[3] * 0.7))
        out.append(n)
    return out
def trill(at, length, p, sc, step=0.125, v0=0.5, v1=0.9): S = sorted(sc); i = min(range(len(S)), key=lambda j: abs(S[j] - p)); n = int(round(length / step)); return [N(at + j * step, step * 0.95, S[i + j % 2], v0 + (v1 - v0) * j / n) for j in range(n)]
def ostinato(pr, pat, lo, step=0.25, vel=0.72, acc='X...x...', gate=0.6): return arp(pr, pat, step, lo, vel, gate, acc)
def legato(ns, ov=0.03):
    """extend every note to touch the next one"""
    ns = sorted(ns); return [N(a[0], (b[0] - a[0] + ov) if b and b[0] - a[0] - a[1] < 0.35 and b[0] > a[0] else a[1], a[2], a[3], **a[4]) for a, b in zip(ns, ns[1:] + [None])]
def harmz(ns, pr, sc, long=0.9, k=0.8, above=False, lo=3, hi=9):
    """second voice under (or above) a tune: chord tones on held notes, parallel thirds in motion"""
    S = sorted(sc); out = []
    for n in ns:
        c = chordat(pr, n[0]); sg = 1 if above else -1; T = [n[2] + sg * i for i in range(lo, hi + 1) if (n[2] + sg * i) % 12 in c['tones']]
        if n[1] >= long and T: q = T[0]
        else:
            i = min(range(len(S)), key=lambda j: abs(S[j] - n[2])); q = S[max(0, min(len(S) - 1, i + 2 * sg))]
            if any(abs((q - t) % 12) in (1, 11) for t in c['tones']) and T and n[1] >= 0.45: q = T[0]
        out.append(N(n[0], n[1], q, n[3] * k))
    return out
