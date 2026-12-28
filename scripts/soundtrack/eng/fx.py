"""Transition effects and glitch edits. Fx instruments take normal notes: the note's length is the length of the effect."""
import numpy as np
from dsp import *
from inst import cached, key, nkey
from kit import noise, fin, get as kget
def _t(d): return np.arange(max(64, int(d * SR))) / SR
def _n(n, seed): r = np.random.default_rng(seed); return r.standard_normal((2, n)).astype(np.float32)
def _sawbl(ph):  # bright saw from phase (cycles); mild aliasing is masked by the noise layers
    return 2 * (ph % 1.0) - 1
def riser(d, p, v, seed=1):
    """noise + pitched saw climbing one octave, filter opening, tremolo speeding up; ends exactly at the note end"""
    t = _t(d); u = t / d; n = _n(len(t), seed); a = svf(n, 300 * (45 ** u), 1.1, 'bp') * 1.5
    f = 440 * 2 ** ((p - 69) / 12) * 2 ** (u ** 1.6); y = np.zeros((2, len(t)), np.float32)
    for i, dt in enumerate((-0.10, -0.045, 0.0, 0.05, 0.11)):
        s = _sawbl(np.cumsum(f * 2 ** (dt / 12)) / SR + i * 0.37); g = 0.5 + 0.5 * i / 4; y[0] += s * (1 - 0.6 * g); y[1] += s * (0.4 + 0.6 * g)
    y = svf(y * 0.16, 250 * (40 ** u), 1.4, 'lp'); tr = 1 - 0.45 * u * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(4 + 12 * u ** 2) / SR)))
    e = u ** 1.8; x = (0.55 * a + y) * e * lp(st(tr.astype(np.float32)), 300)[0]; x = x.astype(np.float32); k = int(0.006 * SR); x[:, -k:] *= np.linspace(1, 0, k); return x / np.abs(x).max()
def sweep_up(d, p, v, seed=2):
    t = _t(d); u = t / d; x = svf(_n(len(t), seed), 400 * (35 ** u), 1.6, 'bp') * u ** 2.2; k = int(0.004 * SR); x[:, -k:] *= np.linspace(1, 0, k); return x / np.abs(x).max()
def sweep_down(d, p, v, seed=3):
    t = _t(d); u = t / d; x = svf(_n(len(t), seed), 12000 * (0.02 ** u), 0.9, 'lp') * (1 - u) ** 2.0 * np.minimum(1, t / 0.004); return (x / np.abs(x).max()).astype(np.float32)
def pitch_rise(d, p, v):
    t = _t(d); u = t / d; f = 440 * 2 ** ((p - 69) / 12) * 2 ** (2 * u ** 1.5); ph = 2 * np.pi * np.cumsum(f) / SR; x = np.sin(ph + 1.8 * np.sin(ph * 2.0)) * u ** 1.5; return fin(np.stack([x, np.roll(x, 300)]), fade=0.005)
def drop_down(d, p, v):
    """pitched fall into the drop (laser / tape)"""
    t = _t(d); u = t / d; f = 440 * 2 ** ((p - 69) / 12) * 2 ** (-3 * u ** 0.7); ph = 2 * np.pi * np.cumsum(f) / SR; x = np.tanh(2 * np.sin(ph + 0.8 * np.sin(ph * 1.5))) * (1 - u) ** 0.7; return fin(st(x), fade=0.01)
def impact(d, p, v, seed=4):
    """cinematic hit: sub drop, noise burst, metal body"""
    d = max(d, 2.0); t = _t(d); sub = np.sin(2 * np.pi * np.cumsum(38 + 70 * np.exp(-t / 0.09)) / SR) * np.exp(-t / 0.55); n = _n(len(t), seed); b = svf(n, np.maximum(180, 9000 * np.exp(-t / 0.35)), 0.8, 'lp') * np.exp(-t / 0.45) * 0.55
    c = kget('cym_orch')[0]; m = min(c.shape[1], len(t)); x = st(np.tanh(sub * 1.6)) * 0.9 + b / np.abs(b).max() * 0.45; x[:, :m] += c[:, :m] * 0.35; x = x * np.minimum(1, t / 0.0005); return fin(np.tanh(x * 1.2), fade=0.2)
def boom(d, p, v): t = _t(max(d, 1.6)); x = np.sin(2 * np.pi * np.cumsum(34 + 95 * np.exp(-t / 0.05)) / SR) * np.exp(-t / 0.7); return fin(np.tanh(x * 2), fade=0.1)
def rev_cym(d, p, v):
    c = kget('crash')[-1][:, ::-1]; n = int(d * SR); x = c[:, -n:] if c.shape[1] >= n else np.pad(c, ((0, 0), (n - c.shape[1], 0))); u = np.linspace(0, 1, x.shape[1]); return fin(x * u ** 1.4, fade=0.004)
def swell_cym(d, p, v):
    c = kget('cym_swell2' if d < 3 else 'cym_swell4'); pk = int(np.argmax(np.convolve(np.abs(c).max(0), np.ones(2000) / 2000, 'same'))); n = int(d * SR); a = max(0, pk - n); x = c[:, a:pk + int(1.5 * SR)]
    if pk - a < n: x = np.pad(x, ((0, 0), (n - (pk - a), 0)))
    return fin(x, fade=0.3)
def sub_drop(d, p, v): t = _t(d); u = t / d; x = np.sin(2 * np.pi * np.cumsum(30 + 90 * (1 - u) ** 2) / SR) * np.minimum(1, (1 - u) * 6); return fin(np.tanh(x * 1.5), fade=0.02)
def alarm(d, p, v):
    t = _t(d); f = 440 * 2 ** ((p - 69) / 12) * 2 ** (0.5 * np.sin(2 * np.pi * t / max(d, 0.1) - np.pi / 2) + 0.5); x = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(f) / SR)); return fin(bp(st(x), 500, 4500), fade=0.02)
class Fx:
    """fn(d, p, v): post = seconds of tail allowed after the note end"""
    def __init__(s, fn): s.fn = fn
    def spec(s): return ('fx', s.fn.__name__, 5)
    def render(s, notes, bpm, T, cc=None, bend=None):
        y = np.zeros((2, int(T * SR)), np.float32); k = 60.0 / bpm
        for b, d, p, v, o in notes:
            x = cached('fx' + key(s.spec(), round(d * k, 4), p, sorted(o.items())), lambda: s.fn(d * k, p, v, **o)); i = int(b * k * SR); a = max(0, -i); i = max(0, i); m = min(x.shape[1] - a, y.shape[1] - i)
            if m > 0: y[:, i:i + m] += x[:, a:a + m] * v
        return y
# ---- edits on a finished bus; a, n in samples ----
def ed_stutter(x, a, n, cell, decay=0.0, pitch=0.0):
    """repeat the first `cell` samples over the region"""
    c = x[:, a:a + cell].copy(); w = min(200, cell // 8); c[:, -w:] *= np.linspace(1, 0, w); c[:, :w // 2] *= np.linspace(0, 1, w // 2); k = 0; i = a; e = min(a + n, x.shape[1])
    x[:, a:e] = 0
    while i < e:
        g = c * (1 - decay) ** k
        if pitch and k:
            r = 2 ** (pitch * k / 12); idx = np.minimum(np.arange(int(cell)) * r, cell - 1); g = np.stack([np.interp(idx, np.arange(cell), q) for q in g]) * (np.arange(cell) * r < cell)
        m = min(cell, e - i); x[:, i:i + m] = g[:, :m]; i += cell; k += 1
def ed_reverse(x, a, n): s = x[:, a:a + n][:, ::-1].copy(); w = 128; s[:, :w] *= np.linspace(0, 1, w); s[:, -w:] *= np.linspace(1, 0, w); x[:, a:a + n] = s
def ed_tapestop(x, a, n):
    s = x[:, a:a + n].copy(); u = np.arange(n) / n; pos = n * (u - u ** 2 / 2) ; x[:, a:a + n] = np.stack([np.interp(pos, np.arange(n), q) for q in s]) * (1 - u ** 3)
def ed_crush(x, a, n, bits=6, hold=6):
    s = x[:, a:a + n]; r = max(1e-6, np.abs(s).max()); q = np.repeat(s[:, ::hold], hold, 1)[:, :s.shape[1]]; L = 2 ** bits; x[:, a:a + n] = np.round(q / r * L) / L * r
def ed_gate(x, a, n, cell, pat='x.'):
    g = np.zeros(n, np.float32); i = 0; k = 0
    while i < n:
        if pat[k % len(pat)] in 'xX': g[i:i + cell] = 1
        i += cell; k += 1
    w = np.ones(180) / 180; g = np.convolve(g, w, 'same').astype(np.float32); x[:, a:a + n] *= g[:x[:, a:a + n].shape[1]]
def ed_mute(x, a, n, fade=0.004): k = int(fade * SR); g = np.zeros(n, np.float32); g[:k] = np.linspace(1, 0, k); x[:, a:a + n] *= g[:x[:, a:a + n].shape[1]]
def ed_ringmod(x, a, n, f=180): t = np.arange(n) / SR; x[:, a:a + n] *= np.sin(2 * np.pi * f * t).astype(np.float32)[:x[:, a:a + n].shape[1]]
EDITS = {'stutter': ed_stutter, 'reverse': ed_reverse, 'tapestop': ed_tapestop, 'crush': ed_crush, 'gate': ed_gate, 'mute': ed_mute, 'ring': ed_ringmod}
# ---- long beds for the ambiences
def bed_rain(d, p, v):
    n = int(d * SR); r = np.random.default_rng(21); w = r.standard_normal((2, n)).astype(np.float32); base = bp(w, 900, 9500) * .10; base += lp(w, 420) * .05; y = base; k = int(d * 95); t0 = r.integers(0, n - 3000, k); a = r.random(k) ** 5; fr = r.uniform(1400, 5200, k); pn = r.uniform(.1, .9, k); t = np.arange(1400) / SR; e = np.exp(-t / .0045)
    for i in range(k): s = (np.sin(2 * np.pi * fr[i] * t * (1 + .25 * np.exp(-t / .003))) * e * a[i] * .5).astype(np.float32); y[0, t0[i]:t0[i] + 1400] += s * (1 - pn[i]); y[1, t0[i]:t0[i] + 1400] += s * pn[i]
    g = np.interp(np.arange(n), np.linspace(0, n, 40), r.uniform(.8, 1.15, 40)); y *= g; f = int(.6 * SR); y[:, :f] *= np.linspace(0, 1, f); y[:, -f:] *= np.linspace(1, 0, f); return y / np.abs(y).max()
def bed_wind(d, p, v):
    n = int(d * SR); r = np.random.default_rng(22); w = r.standard_normal((2, n)).astype(np.float32); c = np.interp(np.arange(n), np.linspace(0, n, max(6, int(d / 1.6))), np.exp(r.uniform(np.log(220), np.log(900), max(6, int(d / 1.6))))); g = np.interp(np.arange(n), np.linspace(0, n, max(6, int(d / 2.1))), r.uniform(.3, 1, max(6, int(d / 2.1)))); y = svf(w, c.astype(np.float32), 1.6, 'bp') * g.astype(np.float32); y += lp(w, 160) * .25 * g; f = int(.8 * SR); y[:, :f] *= np.linspace(0, 1, f); y[:, -f:] *= np.linspace(1, 0, f); return (y / np.abs(y).max()).astype(np.float32)
def bed_fire(d, p, v):
    n = int(d * SR); r = np.random.default_rng(23); w = r.standard_normal((2, n)).astype(np.float32); y = lp(hp(w, 60), 380) * .10 * np.interp(np.arange(n), np.linspace(0, n, 60), r.uniform(.5, 1.2, 60)); k = int(d * 11)
    for i in range(k): m = r.integers(60, 700); a = r.integers(0, n - 800); s = r.standard_normal(m) * np.exp(-np.arange(m) / (m / 5)) * r.random() ** 3 * 1.1; q = r.random(); y[0, a:a + m] += s * (1 - q); y[1, a:a + m] += s * q
    y = hp(y.astype(np.float32), 90); f = int(.5 * SR); y[:, :f] *= np.linspace(0, 1, f); y[:, -f:] *= np.linspace(1, 0, f); return y / np.abs(y).max()
def bed_fire2(d, p, v):
    """same fire, crackles rounded off so none of them pops out over a dialogue"""
    y = bed_fire(d, p, v); k = np.quantile(np.abs(y), .995); y = lp(np.tanh(y / k * .9) * k, 7000); return (y / np.abs(y).max()).astype(np.float32)
def bed_hum(d, p, v):
    t = _t(d); y = np.zeros((2, len(t)))
    for h, g in ((1, .8), (2, .5), (3, .2), (4, .18), (6, .1), (8, .06)): y[0] += g * np.sin(2 * np.pi * 50 * h * t + .1 * np.sin(2 * np.pi * .13 * t)); y[1] += g * np.sin(2 * np.pi * 50.07 * h * t + h)
    w = _n(len(t), 24); y = y * .12 + bp(w, 180, 900) * .10 + hp(w, 6000) * .006; f = int(.8 * SR); y[:, :f] *= np.linspace(0, 1, f); y[:, -f:] *= np.linspace(1, 0, f); return (y / np.abs(y).max()).astype(np.float32)
def bed_city(d, p, v):
    n = int(d * SR); r = np.random.default_rng(25); w = r.standard_normal((2, n)).astype(np.float32); y = lp(w, 240) * .5 + bp(w, 300, 1300) * .06; t = np.arange(n) / SR
    for i in range(int(d / 9)):
        a = r.uniform(0, d - 7); u = np.clip((t - a) / 6, 0, 1); g = np.sin(np.pi * u) ** 2 * .16; x = bp(np.roll(w, i * 977), 250, 1500) * g.astype(np.float32); pn = u if i % 2 else 1 - u; y[0] += x[0] * (1 - pn); y[1] += x[1] * pn
    f = int(.8 * SR); y[:, :f] *= np.linspace(0, 1, f); y[:, -f:] *= np.linspace(1, 0, f); return (y / np.abs(y).max()).astype(np.float32)
