"""Drum sound design: synthesised kicks / snares / hats / claps, plus CC0 acoustic one-shots, all onset-aligned and peak-normalised."""
import numpy as np, glob, os, soundfile as sf
from dsp import *
from inst import cached, key, Sfz, LIB, SSO, Kit
R = lambda seed: np.random.default_rng(seed)
def T(d): return np.arange(int(d * SR)) / SR
def fin(x, peak=1.0, fade=0.004):
    x = st(x).astype(np.float32); n = int(fade * SR); x[:, -n:] *= np.linspace(1, 0, n, dtype=np.float32); return x / max(1e-9, np.abs(x).max()) * peak
def align(x, thr=0.06, pre=0.0008):
    x = st(x); m = np.abs(x).max(0); i = int(np.argmax(m > thr * m.max())); return x[:, max(0, i - int(pre * SR)):]
def noise(n, seed=0, stereo=False): return R(seed).standard_normal((2, n)) if stereo else R(seed).standard_normal(n)
def tsat(x, d): return np.tanh(x * d) / np.tanh(d)

def kick(f=48, a1=230, t1=0.030, a2=2600, t2=0.0035, dec=0.13, hold=0.05, drive=2.2, click=0.35, length=0.45, lpf=14000, body=0.0, seed=1):
    t = T(length); fr = f + a1 * np.exp(-t / t1) + a2 * np.exp(-t / t2); ph = 2 * np.pi * np.cumsum(fr) / SR
    amp = np.where(t < hold, 1.0, np.exp(-(t - hold) / dec)); amp *= np.minimum(1, t / 0.0006)
    x = np.sin(ph) * amp
    if body: x += body * np.sin(2 * np.pi * np.cumsum(f * 2.02 + a1 * 0.7 * np.exp(-t / (t1 * 0.8))) / SR) * np.exp(-t / 0.05)
    x = tsat(x, drive)
    n = noise(len(t), seed); c = bp(st(n), 1800, 9000)[0] * np.exp(-t / 0.0035); c /= np.abs(c).max(); x = x + click * c
    x = tsat(x * 0.95, 1.2); return fin(lp(st(x), lpf))
def kick_hard(f=50, length=0.42, dist=9, punch=1.0, seed=2):
    """gabber / hardstyle style kick: long pitch sweep into heavy clipping, separate punch and tail"""
    t = T(length); fr = f + 170 * np.exp(-t / 0.060) + 900 * np.exp(-t / 0.010) + 3000 * np.exp(-t / 0.002); x = np.sin(2 * np.pi * np.cumsum(fr) / SR)
    env_ = np.where(t < 0.26, 1, np.exp(-(t - 0.26) / 0.05)); a = np.tanh(x * dist) * env_
    a = eq(st(a), [('peak', 190, 5, 1.0), ('peak', 420, -5, 1.0), ('peak', 2600, 4, 0.9)])[0]; a = np.tanh(a * 2.2)
    low = np.sin(2 * np.pi * np.cumsum(f + 170 * np.exp(-t / 0.05)) / SR) * env_; x = 0.62 * hp(st(a), 95)[0] + 0.75 * lp(st(low), 130)[0]
    n = bp(st(noise(len(t), seed)), 2500, 11000)[0] * np.exp(-t / 0.004); x = x + punch * 0.3 * n / np.abs(n).max(); return fin(lp(st(np.tanh(x * 1.3)), 13000))
def snare(f=188, tone=0.7, t_tone=0.075, noi=0.8, t_noi=0.12, lo=900, hi=11000, snap=0.6, drive=1.8, length=0.4, f2=1.72, seed=3, wide=0.35, ring=0.0):
    t = T(length); fr = f * (1 + 0.9 * np.exp(-t / 0.010)); b = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / t_tone) + 0.5 * np.sin(2 * np.pi * np.cumsum(fr * f2) / SR) * np.exp(-t / (t_tone * 0.6))
    if ring: b += ring * np.sin(2 * np.pi * f * 2.9 * t) * np.exp(-t / 0.12)
    n1 = noise(len(t), seed); n2 = noise(len(t), seed + 50); e = 0.65 * np.exp(-t / 0.018) + 0.35 * np.exp(-t / t_noi); nz = np.stack([n1 + wide * n2, n1 - wide * n2]) * e; nz = eq(nz, [('hp', lo), ('lp', hi), ('peak', 5200, 3, 0.8)]); nz /= np.abs(nz).max()
    c = bp(st(noise(len(t), seed + 9)), 2500, 13000)[0] * np.exp(-t / 0.0022); c /= np.abs(c).max()
    x = st(tone * tsat(b, 1.5)) + noi * nz + snap * st(c) * 0.7; return fin(np.tanh(x * drive) / np.tanh(drive))
def clap(t_tail=0.11, lo=850, hi=9000, n=4, sp=0.0105, seed=5, length=0.42, wide=0.6):
    t = T(length); y = np.zeros((2, len(t)))
    for c in range(2):
        e = np.zeros(len(t))
        for i in range(n):
            d = i * sp * (1 + 0.12 * (c - 0.5) * wide); k = t - d; e += np.where(k >= 0, np.exp(-np.maximum(k, 0) / (0.0035 if i < n - 1 else t_tail)), 0) * (0.8 if i < n - 1 else 1.0)
        y[c] = noise(len(t), seed + c * 7) * e
    y = eq(y, [('hp', lo), ('lp', hi), ('peak', 1500, 6, 0.9), ('peak', 4200, 2, 0.9)]); return fin(np.tanh(y / np.abs(y).max() * 2))
def hat(dec=0.035, f=1.0, tone=0.6, lo=7200, seed=7, length=None, opn=0.0, wide=0.4):
    length = length or min(0.9, dec * 7 + 0.02); t = T(length); fs = np.array([205.3, 304.4, 369.6, 522.7, 540.0, 800.0]) * 8.1 * f / 2; m = sum(np.sign(np.sin(2 * np.pi * q * t + i)) for i, q in enumerate(fs)) / 6
    a = noise(len(t), seed); b = noise(len(t), seed + 1); x = np.stack([tone * m + (1 - tone) * (a + wide * b), tone * m + (1 - tone) * (a - wide * b)])
    e = np.exp(-t / dec) * (1 - 0.0) + opn * np.exp(-t / (dec * 4)); x = eq(x, [('hp', lo, 4), ('lp', 17500), ('peak', 9800, 3, 1.0)]) * e; return fin(x)
def rim(f=1700, dec=0.018, seed=8): t = T(0.12); return fin(np.sin(2 * np.pi * f * t) * np.exp(-t / dec) + 0.6 * np.sin(2 * np.pi * f * 0.415 * t) * np.exp(-t / 0.03) + 0.4 * noise(len(t), seed) * np.exp(-t / 0.002))
def tom(f=110, dec=0.16, drive=1.6, seed=9): t = T(0.6); x = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.9 * np.exp(-t / 0.03))) / SR) * np.exp(-t / dec); n = bp(st(noise(len(t), seed)), 900, 6000)[0] * np.exp(-t / 0.012); return fin(tsat(x + 0.25 * n / np.abs(n).max(), drive))
def perc_fm(f=420, ratio=1.41, idx=3, dec=0.06, seed=0): t = T(0.4); return fin(np.sin(2 * np.pi * f * t + idx * np.exp(-t / (dec * 0.5)) * np.sin(2 * np.pi * f * ratio * t)) * np.exp(-t / dec))
def sub808(f=46, dec=0.55, drive=2.0, length=1.4): t = T(length); x = np.sin(2 * np.pi * np.cumsum(f + 190 * np.exp(-t / 0.022) + 1500 * np.exp(-t / 0.003)) / SR) * np.exp(-t / dec); return fin(tsat(x, drive))

def smp(path, tr=0.0, cut=None, thr=0.06, bands=None, fade=0.02):
    """one-shot from a library file"""
    f = path if path.startswith('/') else LIB + path; x, sr = sf.read(f, dtype='float32', always_2d=True); x = x.T
    if x.shape[0] == 1: x = np.repeat(x, 2, 0)
    if sr != SR or tr:
        from soxr import resample
        x = resample(x.T, sr * 2 ** (tr / 12), SR).T
    x = align(x[:2], thr)
    if cut: x = x[:, :int(cut * SR)]
    if bands: x = eq(x, bands)
    return fin(x, fade=min(fade, x.shape[1] / SR * 0.5))
def sfzhit(path, k, vels=(0.75, 0.9, 1.0), dur=1.2, cc=None, bands=None, ctl=None):
    """render hits of a mapped SFZ kit (all microphones mixed) -> list of one-shots, soft to loud"""
    out = []
    ins = Sfz(path, cc=cc or {})
    notes = [(1.0 + i * 8.0, 0.5, k, v, {}) for i, v in enumerate(vels)]
    y = ins.render(notes, 120, (len(vels) * 8 + 2) * 0.5)
    for i in range(len(vels)):
        a = int((1.0 + i * 8) * 0.5 * SR); x = y[:, a:a + int((dur + 0.1) * SR)]
        if np.abs(x).max() < 1e-4: continue
        x = align(x)[:, :int(dur * SR)]; out.append(fin(eq(x, bands) if bands else x, fade=0.05))
    assert out, (path, k); return out
def layer(*xs):
    """layer((sample, gain), ...)"""
    n = max(st(x).shape[1] for x, _ in xs); y = np.zeros((2, n), np.float32)
    for x, g in xs: x = st(x); y[:, :x.shape[1]] += x * g
    return fin(np.tanh(y * 1.1))
_c = {}
def get(name):
    """named one-shots used by the kits (built once, kept in memory)"""
    if name in _c: return _c[name]
    B = 'k_big-rusty-drums/Programs/'; VC = 'vcsl/Idiophones/Struck Idiophones/'; VM = 'vcsl/Membranophones/Struck Membranophones/'; VT = 'virtuosity/Programs/01-basic-kit.sfz'; FR = 'k_frankensnare/Programs/'
    D = {
        # kicks
        'k_edm': lambda: kick(49, 240, 0.028, 2800, 0.0032, 0.115, 0.055, 2.4, 0.32), 'k_house': lambda: kick(50, 200, 0.034, 1900, 0.004, 0.16, 0.06, 1.8, 0.22), 'k_dnb': lambda: kick(54, 260, 0.020, 2600, 0.003, 0.075, 0.035, 2.8, 0.42, 0.3, body=0.25),
        'k_dub': lambda: kick(47, 300, 0.024, 3200, 0.003, 0.14, 0.05, 3.0, 0.45, 0.45, body=0.2), 'k_hard': lambda: kick_hard(50), 'k_hard2': lambda: kick_hard(46, 0.5, 14), 'k_soft': lambda: kick(52, 120, 0.03, 700, 0.005, 0.12, 0.04, 1.2, 0.08, lpf=6000), 'k_808': lambda: sub808(),
        'k_ind': lambda: layer((kick(46, 280, 0.026, 2600, 0.003, 0.14, 0.06, 4.0, 0.4), 1.0), (smp(VC + 'Brake Drum/BrakeDrum1_Hammer_v3_rr1_Mid.wav', -5, 0.12, bands=[('hp', 700)]), 0.18)),
        'k_rock': lambda: [layer((x, 0.75), (kick(54, 170, 0.02, 2400, 0.003, 0.06, 0.025, 2.0, 0.5, 0.25), 0.62)) for x in sfzhit(B + '02-basic.sfz', 36, dur=0.5)], 'k_brush': lambda: sfzhit(VT, 36, dur=0.6),
        # snares and claps
        's_edm': lambda: layer((snare(196, 0.75, 0.07, 0.8, 0.13), 1.0), (clap(0.12), 0.45), (sfzhit(FR + '07-14x65maple.sfz', 38, (0.95,), 0.35, bands=[('hp', 250)])[0], 0.35)), 's_dnb': lambda: layer((snare(204, 0.72, 0.05, 1.0, 0.095, 1400, 15000, 1.0, 2.2, 0.28), 1.0), (sfzhit(FR + '06-14x5maple.sfz', 38, (1.0,), 0.25, bands=[('hp', 320)])[0], 0.45)),
        's_dub': lambda: layer((snare(182, 1.0, 0.10, 0.9, 0.20, 700, 11000, 0.9, 2.6, 0.55), 1.0), (clap(0.18), 0.35), (sfzhit(FR + '10-14x8alrims.sfz', 38, (1.0,), 0.5, bands=[('hp', 200)])[0], 0.4)), 's_tight': lambda: snare(235, 0.8, 0.045, 0.7, 0.06, 1500, 14000, 0.9, 2.0, 0.2), 's_soft': lambda: snare(180, 0.4, 0.06, 0.6, 0.10, 900, 7000, 0.3, 1.2, 0.3),
        's_ind': lambda: layer((snare(170, 0.9, 0.09, 0.8, 0.16, 800, 9000, 0.8, 3.0, 0.5), 1.0), (smp(VC + 'Brake Drum/BrakeDrum2_Hammer3_v3_rr1_Mid.wav', 0, 0.5), 0.35), (smp(VC + 'Anvil/Anvil_Hit1_v3_rr1_Mid.wav', -4, 0.35), 0.16)),
        's_rock': lambda: [layer((x, 1.0), (snare(190, 0.7, 0.07, 0.5, 0.12, 1200, 10000, 0.5, 1.8, 0.35), 0.35)) for x in sfzhit(B + '02-basic.sfz', 38, dur=0.6)], 's_ghost': lambda: sfzhit(B + '02-basic.sfz', 38, (0.35, 0.45), 0.3), 's_rim': lambda: sfzhit(B + '02-basic.sfz', 40, dur=0.5), 's_march': lambda: sfzhit(FR + '17-60ssymp.sfz', 38, (0.6, 0.8, 1.0), 0.5),
        'clap': lambda: clap(), 'clap_real': lambda: [smp(VC + f'Claps/Clap_rr{i}.wav', cut=0.35) for i in range(1, 7)], 'clap_solo': lambda: [smp(VC + f'Claps/SoloClap_vl{i}.wav', cut=0.3) for i in (3, 4)], 'snap': lambda: layer((rim(2300, 0.012), 1.0), (clap(0.05, 1800, 12000, 2), 0.5)), 'rim': lambda: rim(),
        # hats and cymbals
        'h_c': lambda: hat(0.028), 'h_c2': lambda: hat(0.020, 1.07, 0.45, 8200, 17), 'h_o': lambda: hat(0.17, 1.0, 0.55, 6800, 7, 0.6), 'h_909': lambda: hat(0.045, 0.94, 0.75, 6500, 27), 'h_real': lambda: sfzhit(VT, 42, (0.55, 0.75, 0.95), 0.2, bands=[('hp', 3500)]), 'h_real_o': lambda: sfzhit(VT, 46, (0.7, 0.95), 0.6, bands=[('hp', 3000)]), 'h_rock': lambda: sfzhit(B + '02-basic.sfz', 42, (0.6, 0.8, 1.0), 0.25, bands=[('hp', 2500)]), 'h_rock_o': lambda: sfzhit(B + '02-basic.sfz', 46, (0.8, 1.0), 0.7, bands=[('hp', 2000)]),
        'ride': lambda: sfzhit(VT, 51, (0.6, 0.8, 1.0), 1.4, bands=[('hp', 1500), ('peak', 5000, 2, 0.8)]), 'ride_bell': lambda: sfzhit(VT, 53, (0.8, 1.0), 1.4, bands=[('hp', 900)]), 'ride_rock': lambda: sfzhit(B + '02-basic.sfz', 51, (0.7, 1.0), 1.4, bands=[('hp', 1200)]), 'crash': lambda: sfzhit(B + '02-basic.sfz', 49, (0.8, 0.9, 1.0), 2.6, bands=[('hp', 500), ('hs', 8000, 2)]), 'crash2': lambda: sfzhit(VT, 49, (0.9, 1.0), 2.6, bands=[('hp', 600), ('hs', 7000, 2)]), 'china': lambda: sfzhit(B + '02-basic.sfz', 57, (0.9, 1.0), 1.8, bands=[('hp', 500)]),
        'splash': lambda: sfzhit(VT, 55, (0.9, 1.0), 1.2, bands=[('hp', 900)]), 'cym_orch': lambda: [smp(VC + f'Clash Cymbals 1/cymbal_crash1_ff{i}.wav', cut=4.0) for i in (2, 3)], 'cym_swell2': lambda: smp(VC + 'Suspended Cymbal 1/susCymb1_cresc_2s.wav', thr=0.002), 'cym_swell4': lambda: smp(VC + 'Suspended Cymbal 1/susCymb1_cresc_4s.wav', thr=0.002), 'gong': lambda: smp(VC + 'Gong 1/gong_fff.wav', cut=7.0), 'tamtam': lambda: smp(VC + 'Gong 1/gong_f.wav', cut=6.0),
        # toms and world percussion
        't_hi': lambda: tom(175), 't_mid': lambda: tom(130), 't_lo': lambda: tom(92, 0.2), 't_rock_h': lambda: sfzhit(B + '02-basic.sfz', 47, (0.8, 1.0), 0.8), 't_rock_m': lambda: sfzhit(B + '02-basic.sfz', 45, (0.8, 1.0), 0.9), 't_rock_l': lambda: sfzhit(B + '02-basic.sfz', 43, (0.8, 1.0), 1.0),
        'bd_orch': lambda: [smp(VM + f'Bass Drum 1/BDrumNew_hit_v7_rr{i}_Sum.wav', cut=2.2) for i in (1, 2)], 'taiko': lambda: [layer((smp(p, -3, 1.3), 1.0), (kick(62, 60, 0.03, 500, 0.004, 0.2, 0.03, 1.4, 0.15, 0.6), 0.5)) for p in sorted(glob.glob(LIB + 'vsco2/VSCO 1 Percussion/drums/other/ethnic/giant/sticks/*.wav'))[-4:]],
        'dbk_d': lambda: [smp(VM + f'Darbuka/Darbuka_1_hit_vl2_rr{i}.wav', cut=0.6) for i in (1, 2)], 'dbk_t': lambda: [smp(VM + f'Darbuka/Darbuka_3_hit_vl2_rr{i}.wav', cut=0.4) for i in (1, 2)], 'dbk_k': lambda: [smp(VM + f'Darbuka/Darbuka_5_hit_vl2_rr{i}.wav', cut=0.3) for i in (1, 2)], 'frame': lambda: [smp(VM + f'Frame Drum/HDrumL_Hit_v3_rr{i}_Sum.wav', cut=1.2) for i in (1, 2)], 'frame_m': lambda: [smp(VM + f'Frame Drum/HDrumL_HitMuted_v3_rr{i}_Sum.wav', cut=0.5) for i in (1, 2)],
        'conga_o': lambda: sfzhit(VT, 63, (0.8, 1.0), 0.6), 'conga_m': lambda: sfzhit(VT, 62, (0.8, 1.0), 0.4), 'conga_l': lambda: sfzhit(VT, 64, (0.8, 1.0), 0.7), 'bongo_h': lambda: sfzhit(VT, 60, (0.8, 1.0), 0.4), 'bongo_l': lambda: sfzhit(VT, 61, (0.8, 1.0), 0.4), 'shaker': lambda: sfzhit(VT, 82, (0.6, 0.8, 1.0), 0.2, bands=[('hp', 2500)]), 'tamb': lambda: sfzhit(VT, 54, (0.7, 0.9, 1.0), 0.35, bands=[('hp', 2500)]), 'cowbell': lambda: sfzhit(VT, 56, (0.8, 1.0), 0.4), 'agogo_h': lambda: sfzhit(VT, 67, (0.9,), 0.5), 'agogo_l': lambda: sfzhit(VT, 68, (0.9,), 0.5), 'clave': lambda: sfzhit(VT, 75, (0.9,), 0.2), 'cabasa': lambda: sfzhit(VT, 69, (0.7, 0.9), 0.2, bands=[('hp', 2500)]), 'triangle': lambda: sfzhit(VT, 81, (0.9,), 1.5), 'belltree': lambda: sfzhit(VT, 84, (0.9,), 2.5),
        'anvil': lambda: [smp(VC + f'Anvil/Anvil_Hit{i}_v3_rr1_Mid.wav', cut=1.0) for i in (1, 2, 3)], 'brake': lambda: [smp(VC + f'Brake Drum/BrakeDrum{a}_v3_rr1_Mid.wav', cut=0.9) for a in ('1_Hammer', '2_Hammer3')], 'woodblock': lambda: sfzhit(VT, 76, (0.9,), 0.2), 'woodblock_l': lambda: sfzhit(VT, 77, (0.9,), 0.2),
        'blip': lambda: perc_fm(900, 2.0, 2, 0.03), 'zap': lambda: fin(np.sin(2 * np.pi * np.cumsum(200 + 5200 * np.exp(-T(0.14) / 0.016)) / SR) * np.exp(-T(0.14) / 0.04)), 'fm1': lambda: perc_fm(310, 1.73, 5, 0.07), 'fm2': lambda: perc_fm(640, 2.41, 4, 0.05), 'fm3': lambda: perc_fm(1250, 1.37, 3, 0.04),
        'vinyl': lambda: fin(bp(st(noise(int(0.05 * SR), 3)), 1500, 7000)[0] * np.exp(-T(0.05) / 0.006)),
    }
    f = D[name]; p = __import__('hashlib').sha1((name + open(__file__).read()).encode()).hexdigest()[:12]; import pickle; pf = f'/home/claude/studio/cache/kit_{name}_{p}.pkl'
    if os.path.exists(pf): x = pickle.load(open(pf, 'rb'))
    else: x = f(); pickle.dump(x, open(pf, 'wb'))
    _c[name] = x; return x
def K(name): return Kit(get(name), 'kit:' + name)
