"""Wordless female voice built from VocalSet recordings (CC BY 4.0): WORLD analysis of real sung vowels, new pitch line with glide and vibrato."""
import numpy as np, soundfile as sf, pyworld as pw, glob, os, pickle
from dsp import *
from inst import cached, key, nkey, LIB
FP = 5.0; VS = LIB + 'vocalset/'
def _segments(singer, vowel):
    """steady stretches of every take of this singer and vowel -> list of dict(pitch, sp, ap)"""
    pf = f'/home/claude/studio/cache/vox_{singer}_{vowel}_3.pkl'
    if os.path.exists(pf): return pickle.load(open(pf, 'rb'))
    out = []
    for f in sorted(glob.glob(VS + f'*{singer}_long_*_{vowel}.wav') + glob.glob(VS + f'*_{singer}_*_{vowel}.wav')):
        if 'long' in f and any(k in f for k in ('_pp_',)): continue
        x, sr = sf.read(f); x = x.mean(1) if x.ndim > 1 else x
        if sr != SR: from soxr import resample; x = resample(x, sr, SR)
        f0, t = pw.harvest(x, SR, f0_floor=120, f0_ceil=1300, frame_period=FP); f0 = pw.stonemask(x, f0, t, SR); m = np.where(f0 > 0, 69 + 12 * np.log2(np.maximum(f0, 1) / 440), np.nan); k = 36; sm = np.array([np.nanmedian(m[max(0, i - k):i + k]) if np.isfinite(m[max(0, i - k):i + k]).sum() > k else np.nan for i in range(len(m))]); near = np.round(sm); ok = np.isfinite(m) & (np.abs(sm - near) < 0.42)
        i = 0; seg = []
        while i < len(m):
            if ok[i]:
                j = i
                while j < len(m) and ok[j] and near[j] == near[i]: j += 1
                if (j - i) * FP > 380: seg.append((i, j, near[i]))
                i = j
            else: i += 1
        if not seg: continue
        sp = pw.cheaptrick(x, f0, t, SR, fft_size=2048); ap = pw.d4c(x, f0, t, SR, fft_size=2048)
        for a, b, p in seg:
            a2, b2 = a + 6, b - 14
            if b2 - a2 < 50: continue
            f0h = np.where(f0[a2:b2] > 0, f0[a2:b2], 440 * 2 ** ((p - 69) / 12)); s = np.sqrt(sp[a2:b2]).astype(np.float32); e = np.sqrt((s ** 2).sum(1)); out.append(dict(pitch=float(p), sp=s / np.median(e), ap=ap[a2:b2].astype(np.float32), src=os.path.basename(f), en=float(np.median(e))))
    out.sort(key=lambda d: d['pitch']); pickle.dump(out, open(pf, 'wb')); return out
class Voice:
    """monophonic line. opts per note: vow='a'|'o'|'u' ; legato when notes touch"""
    def __init__(s, singer='f1', vowel='a', glide=0.075, vib=(5.7, 0.42, 0.28), air=0.0, tr=0, bright=0.0, seed=0, lead=20, detune=0.0): s.singer, s.vowel, s.glide, s.vib, s.air, s.tr, s.bright, s.seed, s.lead, s.det = singer, vowel, glide, vib, air, tr, bright, seed, lead / 1000, detune
    def spec(s): return ('voice3', s.singer, s.vowel, s.glide, s.vib, s.air, s.tr, s.bright, s.seed, s.lead, s.det)
    def pick(s, vow, p, long):
        S = _segments(s.singer, vow); L = [(abs(q['pitch'] - p) * 1.0 + (1.5 if len(q['sp']) * FP / 1000 < long * 0.5 else 0) + (0.8 if q['pitch'] < p - 3 else 0), i) for i, q in enumerate(S)]; return S[min(L)[1]]
    def render(s, notes, bpm, T, cc=None, bend=None):
        def go():
            k = 60 / bpm; r = np.random.default_rng(s.seed + 5); n = int(T * 1000 / FP) + 1; N_ = sorted(notes); f0 = np.zeros(n); K = 1025; sp = np.full((n, K), 1e-8, np.float64); ap = np.ones((n, K), np.float64); amp = np.zeros(n); pc = np.full(n, np.nan); W = lambda t: int(round(t * 1000 / FP))
            ev = []
            for i, (b, d, p, v, o) in enumerate(N_):
                a = max(0.0, b * k - s.lead); e = (b + d) * k - s.lead; nx = N_[i + 1][0] * k - s.lead if i + 1 < len(N_) else 1e9; pv = i > 0 and a - (N_[i - 1][0] + N_[i - 1][1]) * k + s.lead < 0.045; leg = nx - e < 0.045; e = nx if leg else e; ev.append((a, e, p + s.tr, v, pv, leg, o.get('vow', s.vowel)))
            glot = np.cumsum(r.standard_normal(n)); glot = (glot - np.convolve(glot, np.ones(200) / 200, 'same')); glot = glot / (np.std(glot) + 1e-9) * 0.05
            for i, (a, e, p, v, pv, leg, vow) in enumerate(ev):
                q = s.pick(vow, p, e - a); A, E = W(a), min(n, W(e)); L = E - A
                if L < 4: continue
                M = len(q['sp']); start = r.integers(0, max(1, M // 5)); idx = start + np.arange(L + 24); per = 2 * (M - 1) if M > 1 else 1; idx = idx % per; idx = np.where(idx >= M, per - idx, idx); S = q['sp'][idx]; Q = q['ap'][idx]
                t = np.arange(L) * FP / 1000; dl, dep = s.vib[2], s.vib[1] * (1.15 if e - a > 0.9 else 1.0); on = np.clip((t - dl) / 0.35, 0, 1) if e - a > dl + 0.15 else np.zeros(L); rate = s.vib[0] * (1 + 0.05 * np.sin(2 * np.pi * 0.31 * t + i)); vb = dep * on * np.sin(2 * np.pi * np.cumsum(rate) * FP / 1000 + 0.6)
                m = p + vb + s.det
                if pv and i:      # glide from the previous note, slight overshoot
                    p0 = ev[i - 1][2]; g = np.clip(t / s.glide, 0, 1); c = 0.5 - 0.5 * np.cos(np.pi * g); m = m + (p0 - p) * (1 - c) + 0.10 * np.sign(p - p0) * np.exp(-((t - s.glide * 1.25) / 0.03) ** 2)
                else: m = m - 0.9 * np.exp(-t / 0.035)
                f0[A:E] = 440 * 2 ** ((m + glot[A:E] - 69) / 12)
                w = np.ones(L); x = min(W(0.085), L)
                if pv: w[:x] = 0.5 - 0.5 * np.cos(np.pi * np.arange(x) / x)
                sp[A:E] = (np.sqrt(sp[A:E]) * (1 - w[:, None]) + S[:L] * w[:, None]) ** 2 if pv else S[:L] ** 2; ap[A:E] = ap[A:E] * (1 - w[:, None]) + Q[:L] * w[:, None] if pv else Q[:L]
                env = np.ones(L) * v; at = W(0.05 + 0.05 * (1 - v))
                if not pv: env[:at] *= np.sin(np.linspace(0, np.pi / 2, at))[:L] if at <= L else 1
                env *= 1 - 0.16 * np.exp(-t / 0.10) + (0.12 * np.sin(np.pi * np.clip(t / max(0.2, e - a), 0, 1)) if e - a > 0.5 else 0)
                if pv and i: v0 = ev[i - 1][3]; env[:x] = env[:x] * w[:x] + v0 * (1 - w[:x]) * 0.94
                amp[A:E] = env
                if not leg:       # release: hold the last frames while the breath fades
                    R = min(W(0.16), n - E); 
                    if R > 0 and (i + 1 >= len(ev) or W(ev[i + 1][0]) > E): R = R if i + 1 >= len(ev) else min(R, W(ev[i + 1][0]) - E); f0[E:E + R] = f0[E - 1] * 2 ** (-0.35 * np.linspace(0, 1, R) / 12); sp[E:E + R] = S[L - 1] ** 2; ap[E:E + R] = Q[L - 1]; amp[E:E + R] = env[-1] * np.linspace(1, 0, R) ** 2
            fr = np.arange(K) * SR / 2048; tilt = db(s.bright * np.clip(np.log2(np.maximum(fr, 100) / 1500), -2, 3)) ** 2; sp = sp * tilt[None]; a2 = np.clip(ap ** (1 - 0.25 * s.air) + 0.04 * s.air, 1e-4, 1.0)
            y = pw.synthesize(f0.astype(np.float64), np.ascontiguousarray(sp + 1e-12), np.ascontiguousarray(a2), SR, FP); u = np.interp(np.arange(len(y)), np.arange(n) * SR * FP / 1000, amp); y = y * u; m = int(T * SR); y = y[:m] if len(y) >= m else np.pad(y, (0, m - len(y))); y = y / (np.quantile(np.abs(y[np.abs(y) > 1e-7]), 0.99) + 1e-9) * 0.4; return st(y)
        return cached('vx' + key(s.spec(), nkey(notes), bpm, round(T, 3)), go)
class Chorale:
    """several singers on the same line (small ensemble), spread in stereo"""
    def __init__(s, *vs): s.vs = vs            # (Voice, pan, dB)
    def spec(s): return ('chorale', [(v.spec(), p, g) for v, p, g in s.vs])
    def render(s, notes, bpm, T, cc=None, bend=None):
        y = 0
        for i, (v, p, g) in enumerate(s.vs):
            r = np.random.default_rng(i + 3); nt = [(max(0, n[0] + r.normal(0, 0.012) * bpm / 60), n[1], n[2], n[3], n[4]) for n in notes] if i else notes
            # keep legato intact after the timing jitter
            nt = sorted(nt); nt = [(a[0], (b[0] - a[0]) if b is not None and abs((notes_[1] + notes_[0]) - nn[0]) < 0.03 else a[1], *a[2:]) for a, b, notes_, nn in zip(nt, nt[1:] + [None], sorted(notes), sorted(notes)[1:] + [(1e9,)])]
            y = y + pan(v.render(nt, bpm, T), p) * db(g)
        return y.astype(np.float32)
