"""war.py — round 6 re-orchestration: darker, heavier, more epic, without touching melodies or harmony.

apply(S) works on a built Song:
  1. reads the bass line -> one root per half bar (per bar in 3/4), and whether the chord above it is minor / has a clean fifth;
  2. reads the energy curve of the previous render (war_energy.json) -> an intensity level per bar: 0 quiet, 1 verse, 2 drive, 3 climax;
  3. re-voices or mutes the 'light' instruments named in songs/_war.py (accordion, clavinet, kalimba, pizzicato, tuba ...);
  4. adds, by level: hard kick + big snare doubling the song's own drum hits, taiko accents and rolls, palm-muted guitars and open power chords,
     a string ostinato, horns + choir in fifths, a 16th saw arp, horns doubling the theme, impacts on the way into a climax;
  5. drives the bass and lifts drums / saw chords in the mix.
Everything added follows the song's own roots, so nothing new can clash with its harmony."""
import json, os
import numpy as np
from score import *
from bank import *
from kit import K
from guitar import Gtr, power
import fx as FX

HERE = os.path.dirname(os.path.abspath(__file__)); EN = json.load(open(os.path.join(HERE, '..', 'war_energy.json')))
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def tonic(key): return (PC[key[0]] + (key[1:2] == '#') - (key[1:2] == 'b')) % 12, key.rstrip().endswith('m')
def scale(key, deg=None):
    t, mi = tonic(key); return {(t + i) % 12 for i in (deg or ((0, 2, 3, 5, 7, 8, 10) if mi else (0, 2, 4, 5, 7, 9, 11)))}

def analyse(S, res, sc):
    """chord root, minor?, clean fifth? for every `res` beats: best triad against what the bass and the chord instruments play"""
    n = int(round(S.E / res)); B = np.zeros((n, 12)); H = np.zeros((n, 12)); D = [None] * n
    for t in S.order:
        c = S.tr[t]
        if c.get('gm') or c['bus'] in ('fx', 'kick', 'drums') or c['g'] < -40: continue
        w = 0.3 if c['bus'] == 'lead' else 1.0; bass = c['bus'] == 'bass'
        for s0, d, p, v, o in c['notes']:
            if s0 >= S.E: continue
            for i in range(max(0, int(s0 // res)), min(n, int((s0 + d - 1e-6) // res) + 1)):
                ov = min((i + 1) * res, s0 + d) - max(i * res, s0)
                if ov <= 1e-3: continue
                if bass:
                    B[i, p % 12] += ov * (2.0 if abs(s0 - i * res) < 0.13 else 1.0)
                    if abs(s0 - i * res) < 0.13 and (D[i] is None or p < D[i]): D[i] = p
                else: H[i, p % 12] += ov * w
    out = []; last = (tonic(S.key)[0], True, True, False)
    for i in range(n):
        h = H[i] / max(1e-6, H[i].sum()); bs = B[i] / max(1e-6, B[i].sum())
        if H[i].sum() < 0.3 and B[i].sum() < 0.1: out.append(last); continue
        best = None
        for r in range(12):
            for mi in (True, False):
                th = (r + (3 if mi else 4)) % 12; fi = (r + 7) % 12; inside = h[r] + h[th] + h[fi]
                sc_ = 0.9 * bs[r] + 0.45 * bs[fi] + 0.45 * bs[th] + 1.1 * inside - 0.7 * (1 - inside if H[i].sum() > 0.3 else 0) + 0.25 * min(h[r], 0.2) + (0.05 if (r in sc and th in sc) else 0)
                if best is None or sc_ > best[0]: best = (sc_, r, mi)
        _, r, mi = best
        if h[(r + 3) % 12] + h[(r + 4) % 12] < 0.04: mi = (r + 3) % 12 in sc                      # no third sounding: take it from the scale
        nb5 = max(h[(r + 6) % 12], h[(r + 8) % 12]); dim = nb5 > 0.06 and nb5 > 1.3 * h[(r + 7) % 12] and bs[(r + 7) % 12] < 0.1      # the fifth would rub against a b5 / b6 in the chord
        last = (r, mi, not dim, bool(h[(r + (3 if mi else 4)) % 12] >= 0.1 and h[(r + (4 if mi else 3)) % 12] < 0.03)); out.append(last)
    return out

def levels(S, cfg):
    e = EN.get(S.name); nb = int(round(S.E / S.bpb))
    if not e: e = [0.6] * nb
    e = (list(e) + [e[-1]] * nb)[:nb]; cap = cfg.get('cap'); a, b = cfg.get('th', (0.5, 0.72)); c = cfg.get('th3', 0.75 if cap else 0.85); lv = [0 if v < a else 1 if v < b else 2 if (v < c or (cap and i < cap)) else 3 for i, v in enumerate(e)]
    for i in range(1, nb - 1):                                  # single-bar blips follow their neighbours
        if lv[i - 1] == lv[i + 1] != lv[i]: lv[i] = lv[i - 1]
    for k, v in sorted(cfg.get('lv', {}).items()):                # {(from_bar, to_bar): level}  or  {from_bar: level} up to the next key
        a_, b_ = k if isinstance(k, tuple) else (k, None)
        if b_ is None:
            ks = sorted(x if not isinstance(x, tuple) else x[0] for x in cfg['lv']); j = ks.index(a_); b_ = ks[j + 1] if j + 1 < len(ks) else nb
        for i in range(a_, min(nb, b_)): lv[i] = v
    if cap: lv = [min(2, v) if i < cap else v for i, v in enumerate(lv)]
    return lv

def has(S, names, a, b):
    for t in names:
        c = S.tr.get(t)
        if c and c['g'] > -40 and any(a - 1e-6 <= x[0] < b - 1e-6 or (x[0] < a and x[0] + x[1] > a + 0.5) for x in c['notes']): return True
    return False

def sanitize(S, names, U, res, grid=0.125):
    """last line of defence against a wrong chord guess: an added note that sits a semitone from what the song's own harmony is playing
    (and is not itself part of it) is moved to the chord root, or dropped when the root is the problem"""
    n = int(S.E / grid) + 2; H = np.zeros((n, 12), bool)
    for t in S.order:
        c = S.tr[t]
        if t in names or t.startswith('w') or c.get('gm') or c['bus'] not in ('mus', 'orch', 'bass') or c['g'] < -40 or getattr(c['inst'], 'spec', lambda: ('x',))()[0] in ('fx', 'kit'): continue
        for b, d, p, v, o in c['notes']:
            if b >= S.E or d < 0.2: continue
            i0 = int(round(b / grid)); H[i0:max(i0 + 1, min(n, int(round((b + d) / grid)))), p % 12] = True
    def bad(b, d, pc):
        i0 = int(round(b / grid)); i1 = max(i0 + 1, min(n, int(round((b + d) / grid)))); x = (H[i0:i1, (pc + 1) % 12] | H[i0:i1, (pc - 1) % 12]) & ~H[i0:i1, pc]
        return x.mean() > 0.3 or x.sum() * grid >= 0.5
    st = {}
    for t in names:
        if t not in S.tr: continue
        out = []; moved = dropped = 0
        for x in S.tr[t]['notes']:
            pc = x[2] % 12
            if x[0] >= S.E or not bad(x[0], x[1], pc): out.append(x); continue
            r = U[min(len(U) - 1, int(x[0] // res))][0]
            if pc != r and not bad(x[0], x[1], r): out.append((x[0], x[1], x[2] - ((x[2] - r) % 12), x[3], x[4])); moved += 1
            else: dropped += 1
        S.tr[t]['notes'] = out; st[t] = (moved, dropped)
    S.war_fix = st

def apply(S, cfg=None):
    if cfg is None:
        import _war; cfg = _war.CFG.get(S.name)
    if cfg is None or cfg.get('off'): return S
    bpb = S.bpb; bpm = S.bpm; fast = bpm >= 164; nb = int(round(S.E / bpb)); tri = bpb == 3
    # ---- 3. re-voice / mute / trim the light instruments ----
    for t in cfg.get('mute', ()):
        if t in S.tr: S.tr[t]['g'] = -60
    for t, q in cfg.get('swap', {}).items():
        if t not in S.tr: continue
        c = S.tr[t]; q = q if isinstance(q, tuple) else (q,); inst = q[0]; dg = q[1] if len(q) > 1 else 0; opts = q[2] if len(q) > 2 else {}; c['inst'] = inst; c['g'] += dg; c.update(opts)
    for t, dg in cfg.get('gain', {}).items():
        if t in S.tr: S.tr[t]['g'] += dg
    for t, (a_, b_) in cfg.get('cutbars', {}).items():           # drop a track's notes in some bars
        if t in S.tr: S.tr[t]['notes'] = [x for x in S.tr[t]['notes'] if not (a_ * bpb - 1e-6 <= x[0] < b_ * bpb - 1e-6)]
    xf = cfg.get('xf')
    if xf:
        t0, _ = tonic(S.key); low = {(t0 + 4) % 12, (t0 + 9) % 12, (t0 + 11) % 12} if xf.get('minor') else set(); tr = xf.get('tr', 0)
        for t in S.order:
            c = S.tr[t]
            if c.get('gm') or c['bus'] in ('fx', 'kick', 'drums') or not c['notes']: continue
            up = tr + 12 if (c['bus'] == 'bass' and min(x[2] for x in c['notes']) + tr < 24) else tr
            c['notes'] = [(x[0], x[1], x[2] - (1 if x[2] % 12 in low else 0) + up, x[3], x[4]) for x in c['notes']]
        S.key = xf.get('key', S.key)
    sc = scale(S.key, cfg.get('scale')); res = bpb if tri else 2; U4 = analyse(S, res, sc); U = [u[:3] for u in U4]; SURE = [u[3] for u in U4]; lv = levels(S, cfg); on = cfg.get('on', {}); own = cfg.get('own', {}); want = lambda k: on.get(k, True)
    L = lambda beat: lv[min(nb - 1, int(beat // bpb))]
    def regions(minlv):                                           # runs of units with the same root at level >= minlv -> [(beat, beats, root, minor, fifth)]
        out = []
        for i, (r, mi, f5) in enumerate(U):
            if L(i * res) < minlv: continue
            if out and out[-1][3:] == (r, mi, f5) and abs(out[-1][0] + out[-1][1] - i * res) < 1e-6 and out[-1][1] < 2 * bpb: out[-1] = (out[-1][0], out[-1][1] + res) + out[-1][2:]
            else: out.append((i * res, res, L(i * res), r, mi, f5))
        return out
    T = S.t; dg = cfg.get('dg', {}); G = lambda k, g: g + dg.get(k, 0)
    kicks = [x for t in S.order if S.tr[t].get('gm') in (35, 36) and S.tr[t]['g'] > -40 for x in S.tr[t]['notes'] if x[0] < S.E]
    snares = [x for t in S.order if S.tr[t].get('gm') in (38, 40) and S.tr[t]['g'] > -40 for x in S.tr[t]['notes'] if x[0] < S.E and x[3] > 0.45]
    # ---- drums: the song's own kick / snare hits, doubled with a hard kick and a big snare ----
    if want('kick') and kicks:
        T('wk', K('k_hard2'), 'kick', G('kick', -5), norm='peak', duck=0, sc=True); S.tr['wk']['notes'] = [N(x[0], 0.25, 60, min(1, x[3] * (0.8 if L(x[0]) == 2 else 1.0))) for x in kicks if L(x[0]) >= 2]
    if want('snare') and snares:
        T('ws', K('s_dub'), 'drums', G('snare', -6), norm='peak', room=-12, plate=-15, duck=0); S.tr['ws']['notes'] = [N(x[0], 0.25, 60, min(1, x[3] * (0.75 if L(x[0]) == 2 else 1.0))) for x in snares if L(x[0]) >= 2 and abs(x[0] * 2 - round(x[0] * 2)) < 1e-3]
    # ---- taiko: accents every bar, a roll into every fourth bar line ----
    if want('taiko'):
        T('wt', K('taiko'), 'drums', G('taiko', -6), norm='peak', room=-11, hall=-16, duck=0, pan=-0.1); T('wb', K('bd_orch'), 'drums', G('taiko', -7), norm='peak', hall=-14, duck=0); ns = []; nb_ = []
        acc = ({0: 1.0, 2: .55, 2.5: .7} if tri else {0: 1.0, 1.5: .5, 2.5: .62, 3: .8}) if not cfg.get('taiko') else cfg['taiko']
        for b in range(nb):
            l = lv[b]
            if l < 2: continue
            for o, v in acc.items():
                if l == 2 and v < 0.6: continue
                ns.append(N(b * bpb + o, 0.5, 60, v * (0.8 if l == 2 else 1.0)))
            if b % 4 == 0: nb_.append(N(b * bpb, 1, 60, 0.9 if l == 3 else 0.7))
            if b % 4 == 3 and b + 1 < nb and lv[b + 1] >= 2: ns = [x for x in ns if x[0] < (b + 1) * bpb - (1.5 if tri else 2) + 1e-6] + roll((b + 1) * bpb - (1.5 if tri else 2), 1.5 if tri else 2, 0.5, 0.25 if fast else 0.125, 0.35, 0.95)
        S.tr['wt']['notes'] = ns; S.tr['wb']['notes'] = nb_
    # ---- guitars: palm-muted chugs (level 2), open power chords + gallop (level 3) ----
    if want('gtr'):
        T('wg', Gtr(32, tr=0, tag='war'), 'mus', G('gtr', -2.5), eq=[('hp', 95), ('peak', 420, -2, .8)], room=-15, duck=.25); ns = []
        p2 = cfg.get('chug2') or ('x.x.x.x.x.x.' if tri else 'x.x.x.x.x.x.x.x.'); p3 = cfg.get('chug3') or (('X-x.x.X-x.x.' if tri else 'X-x.x.x.X-x.x.x.') if fast else ('X-x.xxX-x.xx' if tri else 'X-xxx.xxX-xxx.xx'))
        for b0, d, l, r, mi, f5 in regions(2):
            if has(S, own.get('gtr', ('gtr',)), b0, b0 + d): continue
            c = dict(bass=r, root=r if f5 else r + 100, iv=[0, 3 if mi else 4, 7]); pat = p3 if l >= 3 else p2          # root != bass makes power() play root + octave only
            ns += power([(b0, d, c)], pat, lo=cfg.get('glo', 40), vel=.9 if l >= 3 else .78)
        S.tr['wg']['notes'] = ns
    # ---- strings: staccato ostinato where the song has none ----
    own_st = [t for t in ('stac', 'pz') if t in S.tr]
    if want('ost'):
        T('wo', STAC, 'orch', G('ost', -3), eq=[('hp', 120), ('peak', 280, -2, .8), ('hs', 4500, 1.5)], comp=2.2, hall=-13, room=-13, duck=.2, width=1.2); ns = []; step = 0.5 if fast else 0.25
        for i, (r, mi, f5) in enumerate(U):
            b0 = i * res; l = L(b0)
            if l < 2 or has(S, own_st, b0, b0 + res): continue
            lo = 48 + (r - 48) % 12; x5 = 7 if f5 else ((3 if mi else 4) if SURE[i] else 12); cell = [lo, lo, lo + x5, lo, lo + 12, lo, lo + x5, lo]
            for k in range(int(round(res / step))):
                p = cell[k % 8]; v = (0.86 if k % (int(1 / step)) == 0 else 0.62) * (1.0 if l >= 3 else 0.85); ns.append(N(b0 + k * step, step * 0.8, p, v))
                if l >= 3 and k % 2 == 0: ns.append(N(b0 + k * step, step * 0.8, p + 12, v * 0.8))
        S.tr['wo']['notes'] = ns
    # ---- horns and choir: fifths under the climaxes ----
    if want('horn'):
        T('wh', HORNS, 'orch', G('horn', -4), eq=[('hp', 90)], hall=-10, duck=.1); ns = []
        for b0, d, l, r, mi, f5 in regions(2):
            if has(S, ('hn', 'hs'), b0, b0 + d): continue
            lo = 48 + (r - 48) % 12; v = 0.7 if l == 2 else 0.9; ns += [N(b0, d * 0.98, lo, v), N(b0, d * 0.98, lo + (7 if f5 else 12), v * 0.9)]
        S.tr['wh']['notes'] = ns
    if want('choir'):
        T('wc', CHOIR, 'orch', G('choir', -5), eq=[('hp', 160)], hall=-9, duck=.2, width=1.3); ns = []
        for b0, d, l, r, mi, f5 in regions(3):
            if has(S, ('cho', 'mob', 'ch2'), b0, b0 + d): continue
            lo = 55 + (r - 55) % 12; ns += [N(b0, d * 0.98, p, 0.85) for p in ([lo, lo + 7, lo + 12] if f5 else [lo, lo + 12])]
        S.tr['wc']['notes'] = ns
    # ---- 16th saw arp where the song has none ----
    if want('arp'):
        T('wa', pluck(10, 760, .46, .09, .15, drive=4, name='warp'), 'mus', G('arp', -7), eq=[('hp', 380)], dly=-11, duck=.45, apan=(2.0, .55)); ns = []; step = 0.25
        for i, (r, mi, f5) in enumerate(U):
            b0 = i * res; l = L(b0); sure = SURE[i]
            if l < 1 or has(S, ('arp',), b0, b0 + res): continue
            lo = 60 + (r - 60) % 12; fi = 7 if f5 else 6; th = (3 if mi else 4) if sure else 12; cell = [lo, lo + fi, lo + 12, lo + 12 + th, lo + 12 + fi, lo + 12 + th, lo + 12, lo + fi]
            for k in range(int(round(res / step))): ns.append(N(b0 + k * step, step * 0.85, cell[(k + (4 if (i % 2 and not tri) else 0)) % 8], (0.8 if k % 4 == 0 else 0.55) * (0.8 + 0.07 * l)))
        S.tr['wa']['notes'] = ns
    sanitize(S, ('wg', 'wo', 'wh', 'wc', 'wa'), U, res)
    # ---- horns double the theme an octave down in the climaxes ----
    th = cfg.get('theme')
    if th is None:
        cand = [(sum(1 for x in S.tr[t]['notes'] if x[0] < S.E and L(x[0]) >= 3 and x[1] >= 0.24), t) for t in S.order if S.tr[t]['bus'] == 'lead' and S.tr[t]['g'] > -40 and not S.tr[t].get('gm')]
        th = [max(cand)[1]] if cand and max(cand)[0] > 8 else []
    if want('dbl') and th:
        T('wd', HORNM, 'orch', G('dbl', -3), eq=[('hp', 90)], hall=-11, duck=.1); ns = []
        for t in th:
            for x in S.tr[t]['notes']:
                if x[0] >= S.E or L(x[0]) < 3 or x[1] < 0.24: continue
                p = x[2] + getattr(S.tr[t]['inst'], 'tr', 0) * 0 - 12
                while p > 77: p -= 12
                while p < 46: p += 12
                ns.append(N(x[0], max(0.3, x[1] * 0.95), p, min(1, x[3] * 0.95)))
        S.tr['wd']['notes'] = ns
    # ---- impacts on the way into a climax ----
    if want('hit'):
        T('wi', FX.Fx(FX.impact), 'fx', G('hit', -5), norm='peak', hall=-14); T('ws2', FX.Fx(FX.sub_drop), 'fx', G('hit', -8), norm='peak'); T('wr', FX.Fx(FX.riser), 'fx', G('hit', -10), norm='peak', hall=-14, plate=-14, duck=0)
        for b in range(1, nb):
            if lv[b] == 3 and lv[b - 1] < 3:
                if not has(S, ('imp',), b * bpb, b * bpb + 0.5): S.add('wi', [N(0, 3, 60, 1.0)], b)
                S.add('ws2', [N(0, 2, 60, 1.0)], b)
                if b >= 2 and not has(S, ('riser',), (b - 2) * bpb, b * bpb): S.add('wr', [N(0, 2 * bpb, 60, 0.9)], b - 2)
    # ---- mix: driven bass, louder drums and saw chords, lighter bells and piano ----
    for t in S.order:
        c = S.tr[t]
        if c['bus'] == 'bass' and not c.get('mono') and not c.get('sat') and want('drive'): c['sat'] = cfg.get('drive', 2.2); c['satmix'] = 0.5
    for t, d in dict(ss=1.5, gls=-3, box=-2, **cfg.get('trim', {})).items():
        if t in S.tr and S.tr[t]['g'] > -40: S.tr[t]['g'] += d
    S.busg.setdefault('drums', 1.2); S.busg.setdefault('kick', 0.8); S.tilt = cfg.get('tilt', -1.0)
    S.war = dict(lv=lv, roots=[u[0] for u in U], minor=[u[1] for u in U], fifth=[u[2] for u in U])
    return S
