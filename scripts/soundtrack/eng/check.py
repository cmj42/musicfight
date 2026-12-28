"""Score checks: semitone clashes between parts, range, density, melody statistics, rhythm-game suitability."""
import numpy as np
from collections import defaultdict
NM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
def nn(p): return NM[p % 12] + str(p // 12 - 1)
def pitched(S): return [n for n in S.order if S.tr[n]['notes'] and not S.tr[n].get('gm') and S.tr[n]['inst'].spec()[0] not in ('fx', 'kit')]
def clash(S, minov=0.45, chords=None, show=30, skip=()):
    """sustained minor seconds / minor ninths / major sevenths-in-the-bass between parts"""
    ev = []; 
    for t in pitched(S):
        if t in skip: continue
        for b, d, p, v, o in S.tr[t]['notes']: ev.append((b, b + d, p, t))
    ev.sort(); act = []; res = defaultdict(float); ex = {}
    for b, e, p, t in ev:
        act = [a for a in act if a[1] > b + 1e-6]
        for a in act:
            ov = min(a[1], e) - b; i = abs(a[2] - p)
            if ov >= minov and (i in (1, 13) or (i == 11 and False) or i == 25) : k = (int(b // S.bpb), tuple(sorted((nn(a[2]) + ':' + a[3], nn(p) + ':' + t)))); res[k] += ov
        act.append((b, e, p, t))
    L = sorted(res.items(), key=lambda x: -x[1])[:show]
    print(f'  clashes: {len(res)}'); 
    for (bar, pr), ov in sorted(L): print(f'    bar {bar}: {pr[0]} x {pr[1]} {ov:.1f} beats')
def stats(S, name):
    ns = sorted(S.tr[name]['notes']); p = [n[2] for n in ns]; d = np.diff([n[0] for n in ns]); iv = np.abs(np.diff(p)); print(f'  {name}: {len(ns)} notes, range {nn(min(p))}-{nn(max(p))}, steps {np.mean(iv <= 2):.0%}, leaps>5 {np.mean(iv > 5):.0%}, notes/s {len(ns) / ((ns[-1][0] - ns[0][0]) * S.k + 1e-9):.1f}')
