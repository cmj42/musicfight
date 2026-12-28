"""Electric guitar: sampled DI strings (CC0) -> tight high-gain amp model -> cabinet, double tracked left and right."""
from inst import *
from dsp import *
from score import N
from scipy.signal import resample_poly
def _os(x, f, n=4): y = resample_poly(x, n, 1, axis=-1); return resample_poly(f(y), 1, n, axis=-1).astype(np.float32)[:, :x.shape[1]]
def cab(x):
    x = hp(x, 85, 2); x = eq(x, [('peak', 125, 3.5, 1.1), ('peak', 420, -4.5, .8), ('peak', 850, -1, 1), ('peak', 2500, 4.0, .9), ('peak', 3600, 2.0, 1.6)]); x = lp(x, 5200, 4); d = int(.00083 * SR); y = x.copy(); y[:, d:] += .22 * x[:, :-d]; return y
def amp(x, gain=30, tight=180, mid=2, pres=2):
    x = x / (np.quantile(np.abs(x), .999) + 1e-9) * .5; x = hp(x, tight, 2); x = eq(x, [('peak', 750, 5, .7)])
    x = _os(x * db(gain * .5), lambda y: np.tanh(y + .15) - np.tanh(.15)); x = hp(x, 95, 1); x = eq(x, [('hs', 3500, -3)]); x = _os(x * db(gain * .5), lambda y: np.where(y > 0, np.tanh(y), np.tanh(y * .8) * 1.1)); x = hp(x, 60, 1)
    x = eq(x, [('ls', 190, 5), ('peak', 950, mid - 6, .6), ('hs', 3000, pres)]); x = _os(x * 1.3, np.tanh); return cab(x)
def clean(x): x = x / (np.quantile(np.abs(x), .999) + 1e-9) * .5; x = _os(x * 1.8, np.tanh); return cab(eq(x, [('hs', 2500, 3)]))
class Gtr:
    """opts per note: pm=1 palm mute"""
    P = LIB + 'shinyguitar/Programs/'
    def __init__(s, gain=30, tight=180, progs=('di_one', 'di_three'), wide=1.0, clean_=False, tr=0, tag='g1'): s.gain, s.tight, s.progs, s.wide, s.clean, s.tr, s.tag = gain, tight, progs, wide, clean_, tr, tag
    def spec(s): return ('gtr5', s.gain, s.tight, s.progs, s.wide, s.clean, s.tr)
    def side(s, notes, bpm, T, j):
        r = np.random.default_rng(11 + j); ns = [N(max(0, n[0] + r.normal(0, .006) * bpm / 60), n[1], n[2], min(1, max(.1, n[3] * (1 + r.normal(0, .04)))), **{k: v for k, v in n[4].items() if k != 'pm'}) for n in notes]; pm = [N(*a[:4]) for a, n in zip(ns, notes) if n[4].get('pm')]; op = [N(*a[:4]) for a, n in zip(ns, notes) if not n[4].get('pm')]; ins = Sfz(s.P + s.progs[j] + '.sfz', tr=s.tr, lead=2); y = np.zeros((2, int(T * SR)), np.float32)
        for q, m in ((op, 0), (pm, 1)):
            if not q: continue
            x = ins.render(q, bpm, T)[:, :y.shape[1]]; x = np.stack([x.mean(0)] * 2)
            if m:   # damp: short envelope and darker string
                g = np.zeros(x.shape[1], np.float32); k = 60 / bpm
                for b, d, p, v, o in q: a = int(b * k * SR); e = min(len(g), a + int(min(d * k, .22) * SR) + 2200); g[a:e] = np.maximum(g[a:e], np.exp(-np.arange(e - a) / (.055 * SR)))
                x = lp(x, 1500, 1) * g * 1.5
            y[:, :x.shape[1]] += x
        return y
    def render(s, notes, bpm, T, cc=None, bend=None):
        def go():
            L = [(clean if s.clean else lambda z: amp(z, s.gain, s.tight))(s.side(notes, bpm, T, j)) for j in (0, 1)]; w = s.wide; return np.stack([L[0][0] * (.5 + .5 * w) + L[1][0] * (.5 - .5 * w), L[1][0] * (.5 + .5 * w) + L[0][0] * (.5 - .5 * w)])
        return cached('vg' + key(s.spec(), nkey(notes), bpm, round(T, 3)), go)
def power(pr, pat, lo=40, vel=.9, step=.25, octave=True):
    """X = open power chord until the next hit, x = palm-muted root chug, - = hold, . = rest"""
    out = []
    for b0, d, c in pr:
        r = lo + (c['bass'] - lo) % 12; n = int(round(d / step)); st = int(round(b0 / step)); i = 0
        while i < n:
            ch = pat[(st + i) % len(pat)]
            if ch == 'x': out += [N(b0 + i * step, step * .8, r, vel * .9, pm=1), N(b0 + i * step, step * .8, r + (12 if c['bass'] != c['root'] else 7), vel * .75, pm=1)]
            elif ch == 'X':
                j = i + 1
                while j < n and pat[(st + j) % len(pat)] == '-': j += 1
                f = 7 if 7 in c['iv'] else c['iv'][2] if len(c['iv']) > 2 else 7; inv = c['bass'] != c['root']; out += [N(b0 + i * step, (j - i) * step * .97, p, vel) for p in ([r, r + 12] if inv else [r, r + f] + ([r + 12] if octave else []))]
            i += 1
    return out
