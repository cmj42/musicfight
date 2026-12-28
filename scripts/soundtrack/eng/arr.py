"""Arrangement helpers: one call spreads a chord progression over many parts; groove and fill libraries."""
from drums import *
from mel import *
import random as _r
def shp(pr, b): return [(x[0] + b, x[1], x[2]) for x in pr]
def play(S, bar, pr, tr=0, **parts):
    """parts: track=('bass', pattern, lo, vel) | ('stab', pattern, lo, hi, n, vel[, gate]) | ('pad', lo, hi, n, vel) | ('arp', pattern, lo, vel[, step, gate, acc]) | ('root', lo, vel) | ('mel', notes) | ('fifth', lo, vel)"""
    for name, q in parts.items():
        k, a = q[0], q[1:]
        if k == 'bass': ns = bassline(pr, a[0], a[3] if len(a) > 3 else .25, a[1], a[2], a[4] if len(a) > 4 else .9)
        elif k == 'stab': ns = stabs(pr, a[0], .25, a[1], a[2], a[3], a[4], a[5] if len(a) > 5 else .85)
        elif k == 'pad': ns = pads(pr, *a)
        elif k == 'arp': ns = arp(pr, a[0], a[3] if len(a) > 3 else .25, a[1], a[2], a[4] if len(a) > 4 else .85, a[5] if len(a) > 5 else 'X...x...')
        elif k == 'root': ns = [N(b, d * .97, a[0] + (c['bass'] - a[0]) % 12, a[1]) for b, d, c in pr]
        elif k == 'fifth': ns = [N(b, d * .97, near((c['root'] + (7 if 7 in c['iv'] else c['iv'][-1])) % 12, a[0]), a[1]) for b, d, c in pr]
        elif k == 'thirds': ns = [N(b, d * .97, near((c['root'] + c['iv'][1]) % 12, a[0]), a[1]) for b, d, c in pr]
        elif k == 'mel': ns = a[0]
        else: raise ValueError(k)
        S.add(name, trans(ns, tr) if tr else ns, bar)
G4 = {  # 16th grids; 1 or 2 bars; lanes follow kitset names
 'four': dict(k='X...X...X...X...', c='....X.......X...', o='..x...x...x...x.', h='x.x.x.x.x.x.x.x.', g='.......g..g.....'),
 'fourd': dict(k='X...X...X...X...X...X...X...X.x.', s='....X.......X.......X.......X..x', c='....x.......x.......x.......x...', o='..x...x...x...x...x...x...x...x.', h='xoxxxoxxxoxxxoxxxoxxxoxxxoxxxoxx', g='.......g..g............g..g...g.'),
 'psy': dict(k='X...X...X...X...', c='....x.......X...', o='..X...X...X...X.', h='x.xxx.xxx.xxx.xx', rd='x...x...x...x...'),
 'tech': dict(k='X...X...X...X...', o='..X...X...X...X.', h='oxoxoxoxoxoxoxox', s='............x...', p1='...x..x....x..x.', p2='......x.......x.'),
 'dnb': dict(k='X.........X.....X..x......X.....', s='....X.......X.......X.......X...', g='.......g.g....g...g....g.g...g.g', h='x.xox.xox.xox.xox.xox.xox.xox.xo', o='..............x...x.............'),
 'dnb2': dict(k='X.....X...x.....X..X..X...x.....', s='....X.......X.......X.......X..x', g='.......g.g.............g.g....g.', h='x.xox.xox.xox.xo', o='..x...x...x...x.', rd='x...x...x...x...'),
 'amen': dict(k='X.X.......xx....X.X.......x.....', s='....X..o.o..X..o....X..o.o....X.', g='......g....g...g......g....g..g.', h='x.x.x.x.x.x.x.x.', rd='x.x.x.x.x.x.x.x.'),
 'half': dict(k='X.....x.........X..x..x.........', s='........X...............X.......', c='........x...............x.......', h='x.o.x.o.x.o.x.oxx.o.x.oox.o.x.oo', o='......x.......x.......x.......x.', g='.......g.....g.....g...g...g.g..'),
 'trap': dict(k='X.....X...x.....X..X......X.x...', s='........X...............X.......', c='........X...............X..x....', h='x.x.x.xxx.x.xxxxx.x.x.x.xxxxx.xx', o='..............x...............x.'),
 'elec': dict(k='X..x..X...x.X...X..x..X...X.....', s='....X.......X.......X.......X..x', c='....x.......x.......x.......x...', h='x.xxx.xxx.xxx.xxx.xxx.xxx.xxx.xx', o='..x...x...x...x...x...x...x.....', g='.......g.g.....g.......g.g....g.'),
 'break': dict(k='X.....x...X...x.X..x..x...X.....', s='....X.......X.......X.......X.x.', g='..g....g.g....g...g....g.g...g..', h='x.x.x.x.x.x.x.x.', o='......x.......x.......x.......x.'),
 'hard': dict(k='X...X...X...X...', c='....X.......X...', o='..X...X...X...X.', h='xxxxxxxxxxxxxxxx', rd='x.x.x.x.x.x.x.x.'),
 'march': dict(k='X.......X.......', s='x..xx.xxx..xx.xxx..xx.xxx.xxxxxx', p2='X.....x.X...x.x.', h='....x.......x...'),
 'garage': dict(k='X.........x.....X......x..x.....', s='....X.......X.......X.......X...', c='....x.......x.......x.......x...', h='x.xox.oxx.xox.oxx.xox.oxx.xox.ox', o='..x.......x.......x.......x...x.', g='.......g...g..g........g.g....g.'),
 'light': dict(k='X.........x.....', h='x.o.x.o.x.o.x.o.', s='....o.......o...'),
}
def groove(S, name, bar, n, only=None, skip=(), vel=.85, **over):
    G = dict(G4[name]); G.update(over)
    for lane, p in G.items():
        if lane in S.tr and lane not in skip and (only is None or lane in only) and p:
            q = p.replace(' ', ''); L = len(q) // 16
            if n % L: q = q[:16]
            beat(S, bar, n, vel=vel, **{lane: q})
FILLS = [  # (length in 16ths, lanes)
 (8, dict(s='x.x.xxxx', tm='.x......', tl='...x..x.', k='x..x..x.')), (4, dict(s='xxxx', k='x.x.')), (6, dict(s='x.xx.x', tl='..x..x', k='x..x..')), (8, dict(th='x.x.....', tm='...x.x..', tl='......xx', k='x...x...', s='.x..x.xx')),
 (8, dict(s='xx.xx.xx', k='X..X..X.', tl='..x..x..')), (12, dict(k='X..X..X..X..', s='.xx.xx.xx.xx', tm='x..x........', tl='......x..x..')), (4, dict(s='x.xx', tl='.x..')), (8, dict(s='x...x.xx', k='x.x...x.', o='....x...')), (6, dict(s='xxxxxx', tl='x..x..', k='x..x..'))]
def fil(S, bar, i, vel=.9):
    n, L = FILLS[i % len(FILLS)]; fill(S, bar, 16 - n, vel=vel, **{k: v for k, v in L.items() if k in S.tr})
def crash(S, *bars, imp=1.0, down=False):
    for b in bars:
        S.add('cr', [N(0, 1, 60, 1)], b)
        if imp: fxat(S, 'imp', b, 3, v=imp)
        if down: fxat(S, 'down', b, 4)
def rise(S, bar, n, snare=True, kick=True, top=66, mute=.5, v=1.0):
    """rise into bar+n: snare roll, kicks, riser, swell; the last `mute` beats go silent"""
    b = S.bpb; e = bar + n
    if snare: S.add('s', roll(0, n * b - mute, 1.0 if n >= 4 else .5, .125, .25, .92), bar)
    if kick and n >= 2: beat(S, bar, n - 1, k='X...' * b, vel=.8); S.add('k', grid('X.' * (2 * b), .25, vel=.8)[:max(1, int((b - 1) * 2))], e - 1)
    fxat(S, 'riser', e, n * b, top, v, True); fxat(S, 'swell', e, min(n * b, 6), end=True)
    if mute: S.edit('all', 'mute', e * b - mute, mute)
def solo_run(at, length, frm, to, sc, step=.125): return run(at, length, P(frm), P(to), sc, step)
def hum(ns, bpm, ms=5, dv=.05, seed=1): return human(ns, ms, dv, bpm, seed)
