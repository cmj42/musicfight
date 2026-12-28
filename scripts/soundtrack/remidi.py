"""rebuild companion MIDI files without rendering audio:  python remidi.py p0 p1 ..."""
import sys, importlib; sys.path[:0] = ['/home/claude/studio/eng', '/home/claude/studio/songs']
for n in sys.argv[1:]:
    S = __import__('war').apply(importlib.import_module(n).build()); S.midi(); w = S.accents(); e = S.energy([(x[0], S.tr[k]['gm'], x[3]) for k in S.order if S.tr[k].get('gm') for x in S.tr[k]['notes'] if x[0] < S.E - 1e-6]); print(n, 'bars', len(e), 'energy', ' '.join(f'{v:.1f}'[1:] if v < .95 else '1' for v in e))
