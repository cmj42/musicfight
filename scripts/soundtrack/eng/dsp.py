"""Signal processing core (numba): time-varying filters, ducking, compressors, true-peak limiter, spectrum tools."""
import numpy as np
from numba import njit, prange
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly, firwin2, minimum_phase
SR = 44100

def db(x): return 10 ** (x / 20.0)
def todb(x): return 20 * np.log10(np.maximum(x, 1e-9))
def st(x):
    x = np.asarray(x, np.float32)
    return np.stack([x, x]) if x.ndim == 1 else x

@njit(cache=True, fastmath=True)
def _svf(x, fc, q, mode, sr):
    # TPT state-variable filter with per-sample cutoff; mode 0 lp, 1 hp, 2 bp
    ch, n = x.shape; y = np.empty_like(x); k = 1.0 / q
    for c in range(ch):
        ic1 = 0.0; ic2 = 0.0; lastf = -1.0; a1 = a2 = a3 = 0.0
        for i in range(n):
            f = fc[i]
            if f != lastf:
                g = np.tan(np.pi * min(max(f, 10.0), sr * 0.49) / sr); a1 = 1.0 / (1.0 + g * (g + k)); a2 = g * a1; a3 = g * a2; lastf = f
            v3 = x[c, i] - ic2; v1 = a1 * ic1 + a2 * v3; v2 = ic2 + a2 * ic1 + a3 * v3
            ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2
            y[c, i] = v2 if mode == 0 else (x[c, i] - k * v1 - v2 if mode == 1 else k * v1)
    return y
def svf(x, fc, q=0.707, mode='lp', sr=SR):
    x = st(x).astype(np.float32); n = x.shape[1]
    fc = np.full(n, float(fc), np.float32) if np.isscalar(fc) else np.asarray(fc, np.float32)
    if len(fc) < n: fc = np.concatenate([fc, np.full(n - len(fc), fc[-1], np.float32)])
    return _svf(x, fc[:n], float(q), {'lp': 0, 'hp': 1, 'bp': 2}[mode], sr)

def hp(x, f, order=2): return sosfilt(butter(order, f, 'hp', fs=SR, output='sos'), x, axis=-1).astype(np.float32)
def lp(x, f, order=2): return sosfilt(butter(order, f, 'lp', fs=SR, output='sos'), x, axis=-1).astype(np.float32)
def bp(x, a, b, order=2): return sosfilt(butter(order, [a, b], 'bp', fs=SR, output='sos'), x, axis=-1).astype(np.float32)

def rbj(kind, f, g=0.0, q=0.707):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; c = np.cos(w); s = np.sin(w); al = s / (2 * q)
    if kind == 'peak': b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    elif kind == 'ls':
        t = 2 * np.sqrt(A) * al; b = [A * ((A + 1) - (A - 1) * c + t), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - t)]; a = [(A + 1) + (A - 1) * c + t, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - t]
    elif kind == 'hs':
        t = 2 * np.sqrt(A) * al; b = [A * ((A + 1) + (A - 1) * c + t), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - t)]; a = [(A + 1) - (A - 1) * c + t, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - t]
    b = np.array(b) / a[0]; a = np.array(a) / a[0]; return np.concatenate([b, a])[None, :]
def eq(x, bands):
    """bands: list of ('hp',f)|('lp',f)|('peak',f,gain,q)|('ls',f,gain)|('hs',f,gain)"""
    for b in bands:
        if b[0] == 'hp': x = hp(x, b[1], b[2] if len(b) > 2 else 2)
        elif b[0] == 'lp': x = lp(x, b[1], b[2] if len(b) > 2 else 2)
        else: x = sosfilt(rbj(b[0], b[1], b[2], b[3] if len(b) > 3 else 0.707), x, axis=-1).astype(np.float32)
    return x

@njit(cache=True, fastmath=True)
def _duck(n, ks, depth, hold, rel, curve, pre):
    g = np.ones(n, np.float32)
    for k in ks:
        for i in range(max(0, k - pre), min(n, k)):               # tiny pre-ramp avoids clicks
            v = 1.0 - depth * (i - (k - pre)) / max(1, pre)
            if v < g[i]: g[i] = v
        for i in range(max(0, k), min(n, k + hold + rel)):
            j = i - k
            v = 1.0 - depth if j < hold else 1.0 - depth * (1.0 - ((j - hold) / rel) ** curve)
            if v < g[i]: g[i] = v
    return g
def duck(n, times, depth=0.7, hold_ms=30, rel_ms=220, curve=0.7):
    ks = np.array(sorted(int(t * SR) for t in times), np.int64)
    if not len(ks): return np.ones(n, np.float32)
    return _duck(n, ks, depth, int(hold_ms * SR / 1000), max(1, int(rel_ms * SR / 1000)), curve, int(0.002 * SR))

@njit(cache=True, fastmath=True)
def _comp(x, det, thr, ratio, att, rel, knee, lookahead):
    ch, n = x.shape; y = np.empty_like(x); env = -120.0
    aa = np.exp(-1.0 / att); ar = np.exp(-1.0 / rel)
    for i in range(n):
        j = min(n - 1, i + lookahead); d = 20.0 * np.log10(det[j] + 1e-9)
        over = d - thr
        if over <= -knee / 2: gr = 0.0
        elif over >= knee / 2: gr = over * (1.0 - 1.0 / ratio)
        else: gr = (1.0 - 1.0 / ratio) * (over + knee / 2) ** 2 / (2 * knee)
        if env == -120.0: env = gr
        env = (aa * env + (1 - aa) * gr) if gr > env else (ar * env + (1 - ar) * gr)
        g = 10 ** (-env / 20.0)
        for c in range(ch): y[c, i] = x[c, i] * g
    return y
def comp(x, thr=-18, ratio=3, att=10, rel=120, knee=6, makeup=0, key=None, lookahead=0, rms_ms=5):
    d = np.max(np.abs(x if key is None else key), axis=0).astype(np.float32)
    if rms_ms > 0:
        k = np.exp(-1 / (rms_ms * SR / 1000)); from scipy.signal import lfilter
        d = np.sqrt(np.maximum(lfilter([1 - k], [1, -k], d ** 2), 0)).astype(np.float32) * 1.41
    y = _comp(x.astype(np.float32), d, thr, ratio, att * SR / 1000, rel * SR / 1000, knee, int(lookahead * SR / 1000))
    return y * db(makeup)

def xover(x, fs=(120, 800, 5000)):
    """Linkwitz-Riley style split with zero-phase filters (offline, sums flat)."""
    bands = []; rest = x.astype(np.float64)
    for f in fs:
        lo = sosfiltfilt(butter(2, f, 'lp', fs=SR, output='sos'), rest, axis=-1); bands.append(lo.astype(np.float32)); rest = rest - lo
    bands.append(rest.astype(np.float32)); return bands
def mbcomp(x, amt=0.5, fs=(120, 800, 5000), thr=(-20, -22, -24, -28), ratio=(3, 2.5, 2.5, 3), att=(20, 12, 8, 3), rel=(160, 140, 110, 80), up=0.0):
    out = 0
    for i, b in enumerate(xover(x, fs)):
        c = comp(b, thr[i], ratio[i], att[i], rel[i], 8)
        e = np.sqrt(np.mean(b ** 2) + 1e-12) / np.sqrt(np.mean(c ** 2) + 1e-12)      # level-matched bands: only dynamics change
        y = c * e
        if up > 0:                                                                    # gentle upward part (OTT style)
            y = y + up * upward(b, thr[i] - 10, 2.0)
        out = out + (1 - amt) * b + amt * y
    return out.astype(np.float32)
def upward(x, thr=-34, ratio=2.0, att=8, rel=100):
    from scipy.signal import lfilter
    d = np.max(np.abs(x), axis=0); k = np.exp(-1 / (0.02 * SR)); e = np.sqrt(np.maximum(lfilter([1 - k], [1, -k], d ** 2), 1e-12))
    l = todb(e); g = np.clip((thr - l) * (1 - 1 / ratio), 0, 12); g = np.where(l < thr - 30, 0, g)
    return x * (db(g) - 1).astype(np.float32)

@njit(cache=True, fastmath=True)
def _limgain(pk, ceil, la, rel):
    n = len(pk); g = np.ones(n, np.float32); need = np.ones(n, np.float32)
    for i in range(n):
        if pk[i] > ceil: need[i] = ceil / pk[i]
    # sliding minimum over the lookahead window
    dq = np.empty(n, np.int64); h = 0; t = 0; m = np.empty(n, np.float32)
    for i in range(n + la):
        if i < n:
            while t > h and need[dq[t - 1]] >= need[i]: t -= 1
            dq[t] = i; t += 1
        j = i - la
        if j >= 0:
            while dq[h] < j: h += 1
            m[j] = need[dq[h]]
    cur = 1.0; r = np.exp(-1.0 / rel)
    for i in range(n):
        cur = m[i] if m[i] < cur else 1.0 - (1.0 - cur) * r
        if cur > m[i]: cur = min(cur, max(m[i], cur))
        g[i] = min(cur, 1.0) if m[i] >= cur else m[i]
    # smooth attack: moving average over the lookahead
    c = np.cumsum(g.astype(np.float64)); y = np.empty(n, np.float32)
    for i in range(n):
        a = max(0, i - la + 1); y[i] = (c[i] - (c[a - 1] if a > 0 else 0.0)) / (i - a + 1)
    return y
def limiter(x, ceiling=-1.0, la_ms=2.0, rel_ms=70):
    os = 4; pk = np.zeros(x.shape[1], np.float32)
    for c in range(x.shape[0]):
        u = np.abs(resample_poly(x[c], os, 1)); u = u[:x.shape[1] * os]
        pk = np.maximum(pk, u.reshape(-1, os).max(1))
    la = int(la_ms * SR / 1000); g = _limgain(pk.astype(np.float32), db(ceiling), la, rel_ms * SR / 1000)
    gg = np.concatenate([g[la // 2:], np.full(la // 2, g[-1], np.float32)])
    y = x * np.minimum(g, gg)
    return y.astype(np.float32)

def softclip(x, drive=0.0, ceil=1.0, os=4):
    """oversampled tanh-ish clipper; transparent below ~-6 dB of the ceiling"""
    g = db(drive); y = np.empty_like(x)
    for c in range(x.shape[0]):
        u = resample_poly(x[c], os, 1) * g / ceil
        a = np.abs(u); v = np.where(a < 0.5, u, np.sign(u) * (0.5 + 0.5 * np.tanh((a - 0.5) / 0.5)))
        y[c] = resample_poly(v, 1, os)[:x.shape[1]] * ceil
    return y.astype(np.float32)
def sat(x, drive=6, mix=1.0, asym=0.0, os=4):
    g = db(drive); out = np.empty_like(x)
    for c in range(x.shape[0]):
        u = resample_poly(x[c], os, 1) * g + asym; v = np.tanh(u) - np.tanh(asym); out[c] = resample_poly(v, 1, os)[:x.shape[1]]
    r = np.sqrt(np.mean(x ** 2) + 1e-12) / np.sqrt(np.mean(out ** 2) + 1e-12)
    return ((1 - mix) * x + mix * out * r).astype(np.float32)

def width(x, w):
    m = (x[0] + x[1]) * 0.5; s = (x[0] - x[1]) * 0.5 * w; return np.stack([m + s, m - s]).astype(np.float32)
def mono_below(x, f=120):
    lo = sosfiltfilt(butter(2, f, 'lp', fs=SR, output='sos'), x, axis=-1); hi = x - lo; m = lo.mean(0); return (hi + m).astype(np.float32)
def pan(x, p):
    a = (p + 1) * np.pi / 4; return np.stack([x[0] * np.cos(a) * 1.4142, x[1] * np.sin(a) * 1.4142]).astype(np.float32)

THIRD = 1000 * 2 ** (np.arange(-16, 14) / 3)
def bands3(x, sr=SR):
    """long-term 1/3-octave spectrum in dB (mono sum of powers), loudest-half weighted"""
    x = st(x); n = 8192; hop = 4096; w = np.hanning(n)
    fr = max(1, (x.shape[1] - n) // hop + 1); P = np.zeros((fr, n // 2 + 1))
    for i in range(fr):
        for c in range(2): P[i] += np.abs(np.fft.rfft(x[c, i * hop:i * hop + n] * w)) ** 2
    e = P.sum(1); keep = e >= np.quantile(e, 0.5); p = P[keep].mean(0); f = np.fft.rfftfreq(n, 1 / sr); out = []
    for fc in THIRD:
        m = (f >= fc / 2 ** (1 / 6)) & (f < fc * 2 ** (1 / 6)); out.append(p[m].sum() if m.any() else 1e-12)
    return 10 * np.log10(np.array(out) + 1e-12)
def match_fir(gains_db, taps=2047):
    f = np.concatenate([[0], THIRD, [SR / 2]]); g = np.concatenate([[gains_db[0]], gains_db, [gains_db[-1]]])
    f = np.clip(f, 0, SR / 2); keep = np.concatenate([[True], np.diff(f) > 0]); h = firwin2(taps, f[keep], db(g[keep]) , fs=SR)
    return h
def fir(x, h):
    d = (len(h) - 1) // 2; return np.stack([fftconvolve(c, h)[d:d + x.shape[1]] for c in x]).astype(np.float32)
