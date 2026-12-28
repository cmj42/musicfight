"""Sound bank: own Vital patches, additive bells, curated sampled instruments with latency compensation."""
from inst import *
from voice import Voice, Chorale
from kit import K, get as kget, noise, fin
import kit
S_ = 'Strings - Performance/'; W_ = 'Woodwinds - Performance/'; B_ = 'Brass - Performance/'; P_ = 'Percussion/'; VS2 = LIB + 'vsco2/'
def E(*ds):
    r = {}
    for d in ds: r.update(d)
    return r
COMP = {'compressor_on': 1, 'compressor_mix': 0.7, 'compressor_attack': 0.4, 'compressor_release': 0.5}
def DIST(t=0, drive=8, mix=1.0): return {'distortion_on': 1, 'distortion_type': t, 'distortion_drive': drive, 'distortion_mix': mix}
POLY = {'polyphony': 16}; MONO = {'polyphony': 1, 'legato': 1}
SAWSOFT = harm([1 / k ** 1.25 for k in range(1, 400)])
# ---- supersaws and chords ----
def supersaw(det=18, cut=11000, v=7, oct2=0.32, rel=0.16, att=0.003, dec=0.7, sus=0.8, envamt=0.0, noi=0.05, sub=0.0, tail=0.9, name='ssaw', drive=0):
    c = E(POLY, osc(1, 0.52, v, det), osc(2, oct2, max(3, v - 2), det * 0.8, tr=12), osc(3, sub, 1, 0, tr=-12, on=1 if sub else 0), filt(1, cut, 0.12, 0, 1, 2, track=0.35), env(1, att, dec, sus, rel), env(2, 0.001, 0.22, 0.0, 0.15), {'sample_on': 1 if noi else 0, 'sample_level': noi, 'sample_destination': 0}, DIST(0, drive, 0.6) if drive else {})
    return Vital(name, c, [('env_2', 'filter_1_cutoff', envamt)] if envamt else (), wts=[[SAW], [SAW], [SAW]], tail=tail)
def pluck(det=12, cut=500, amt=0.42, dec=0.16, adec=0.32, v=5, res=0.25, oct2=0.3, rel=0.12, wave=None, tail=0.8, name='pluck', drive=0, noi=0.0):
    w = wave if wave is not None else SAW
    c = E(POLY, osc(1, 0.6, v, det), osc(2, oct2, 3, det, tr=12), osc(3, 0, on=0), filt(1, cut, res, 0, 1, 3, track=0.5), env(1, 0.0015, adec, 0.0, rel), env(2, 0.001, dec, 0.0, 0.1), {'sample_on': 1 if noi else 0, 'sample_level': noi}, DIST(0, drive, 0.6) if drive else {})
    return Vital(name, c, [('env_2', 'filter_1_cutoff', amt)], wts=[[w], [w], [w]], tail=tail)
# ---- monophonic leads, rendered as one part (real glide) ----
def lead(det=9, v=5, cut=9000, port=-5.2, sq=0.28, sub=0.25, drive=7, rel=0.12, dec=0.5, sus=0.85, envamt=0.12, name='lead', dtype=0, w1=None, res=0.15):
    c = E(MONO, {'portamento_time': port}, osc(1, 0.6, v, det), osc(2, sq, 3, det * 0.7, tr=12), osc(3, sub, 1, 0, tr=-12), filt(1, cut, res, 0, 1, 3, track=0.4), env(1, 0.002, dec, sus, rel), env(2, 0.001, 0.12, 0.0, 0.1), DIST(dtype, drive, 0.75))
    return Vital(name, c, [('env_2', 'filter_1_cutoff', envamt)], wts=[[w1 if w1 is not None else SAW], [pulse(0.3)], [SAW]], mono=True)
def screech(port=-5.0, cut=2600, res=0.62, drive=16, name='screech'):
    c = E(MONO, {'portamento_time': port}, osc(1, 0.7, 3, 14), osc(2, 0.35, 1, 0, tr=7), osc(3, 0.3, 1, 0, tr=-12), filt(1, cut, res, 1, 1, 10, track=1.0), env(1, 0.002, 0.4, 0.8, 0.08), env(2, 0.001, 0.18, 0.25, 0.1), DIST(1, drive, 0.9))
    return Vital(name, c, [('env_2', 'filter_1_cutoff', 0.22)], wts=[[SAW], [pulse(0.2)], [SQR]], mono=True)
def fractured(name='fractured', port=-6):
    """burnt / splintered saw for the 'pyre' motif: down-sampled, folded, stuttering level"""
    c = E(MONO, {'portamento_time': port, 'lfo_1_frequency': lf(23), 'lfo_1_sync': 0}, osc(1, 0.7, 3, 10), osc(2, 0.45, 1, 0, tr=12), osc(3, 0.4, 1, 0, tr=-12), filt(1, 5200, 0.35, 1, 1, 8, track=0.5), env(1, 0.001, 0.35, 0.75, 0.07), env(2, 0.001, 0.09, 0.0, 0.05), DIST(5, 14, 0.55))
    return Vital(name, c, [('env_2', 'filter_1_cutoff', 0.3), ('lfo_1', 'osc_1_level', -0.35), ('lfo_1', 'osc_2_level', 0.3)], {1: ([(0, 1), (0.18, 1), (0.18, 0.2), (0.4, 0.2), (0.4, 0.9), (0.55, 0.9), (0.55, 0), (0.7, 0.6), (1, 1)], False)}, wts=[[SAW], [pulse(0.12)], [SQR]], mono=True)
# ---- basses ----
def sub(drive=3, rel=0.05, name='sub'): return Vital(name, E(MONO, {'portamento_time': -7}, osc(1, 0.8, 1, 0, phase=0, rnd=0), osc(2, 0, on=0), osc(3, 0, on=0), env(1, 0.004, 0.5, 1.0, rel), DIST(0, drive, 0.5)), wts=[[SIN]], mono=True)
def reese(det=16, cut=900, rate=0.23, drive=14, name='reese', port=-6, res=0.3, amt=0.16):
    c = E(MONO, {'portamento_time': port, 'lfo_1_frequency': lf(rate), 'lfo_1_sync': 0, 'lfo_1_sync_type': 0}, osc(1, 0.6, 3, det), osc(2, 0.6, 2, det * 1.7, tune=0.08), osc(3, 0.3, 1, 0, tr=12), filt(1, cut, res, 0, 1, 9, track=0.2), env(1, 0.003, 0.5, 1.0, 0.06), DIST(0, drive, 0.8))
    return Vital(name, c, [('lfo_1', 'filter_1_cutoff', amt, 1)], {1: ([(0, 0), (0.5, 1), (1, 0)], True)}, wts=[[SAW], [SAW], [SQR]], mono=True)
def neuro(rate=6.0, cut=700, name='neuro', drive=18, amt=0.3, dtype=2):
    fr = [formant([(2 + 5 * u, 3.0), (7 + 16 * u, 1.6)], 1.3, 0.8) for u in np.linspace(0, 1, 9)]
    c = E(MONO, {'portamento_time': -6.5, 'lfo_1_frequency': lf(rate), 'lfo_1_sync': 0}, osc(1, 0.8, 2, 6), osc(2, 0.4, 1, 0), osc(3, 0.3, 1, 0, tr=12), filt(1, cut, 0.45, 2, 1, 8, track=0.1), env(1, 0.002, 0.4, 1.0, 0.04), DIST(dtype, drive, 0.8), COMP)
    return Vital(name, c, [('lfo_1', 'osc_1_wave_frame', 0.9), ('lfo_1', 'filter_1_cutoff', amt)], {1: ([(0, 0), (0.45, 1), (1, 0)], True)}, wts=[fr, [SAW], [pulse(0.2)]], mono=True)
VOW = {'u': [(3, 3.0), (7, 1.0), (22, 0.5)], 'o': [(5, 3.0), (9, 1.6), (25, 0.6)], 'a': [(8, 3.0), (13, 2.4), (28, 1.2)], 'e': [(5, 2.6), (22, 2.2), (29, 1.6)], 'i': [(3, 2.6), (26, 2.4), (34, 2.0)]}
def growl(path='uoaei', rate=4.0, name='growl', drive=16, fm=0.18, cut=6000, lfo=None, dtype=0, comb=False, tail=0.35, noi=0.0):
    """talking dubstep bass: vowel wavetable swept by LFO 1, FM from a sine, OTT; per-note rate via opts v={'lfo_1_frequency': lf(Hz)}"""
    fr = []; P = [VOW[c] for c in path]
    for i in range(4 * (len(P) - 1) + 1):
        u = i / 4; j = min(int(u), len(P) - 2); w = u - j; fr.append(formant([(a[0] * (1 - w) + b[0] * w, a[1] * (1 - w) + b[1] * w) for a, b in zip(P[j], P[j + 1])], 1.0, 0.75))
    c = E({'polyphony': 2, 'lfo_1_frequency': lf(rate), 'lfo_1_sync': 0, 'lfo_1_sync_type': 0}, osc(1, 0.85, 2, 4, rnd=0, phase=0), osc(2, 0.35, 1, 0, rnd=0, phase=0), osc(3, 0.28, 3, 12, tr=12), filt(1, cut, 0.25, 0, 1, 6), filt(2, 900, 0.5, 6 if comb else 3, 0, 4, mix=0.6, on=1 if comb else 0), env(1, 0.002, 0.4, 1.0, 0.03), DIST(dtype, drive, 0.9), COMP, {'osc_1_distortion_type': 7, 'sample_on': 1 if noi else 0, 'sample_level': noi})
    return Vital(name, c, [('lfo_1', 'osc_1_wave_frame', 1.0), ('lfo_1', 'filter_1_cutoff', 0.12), ('lfo_1', 'osc_1_distortion_amount', fm)], {1: (lfo or [(0, 0), (0.5, 1), (1, 0)], True)}, wts=[fr, [SAW], [SAW]], tail=tail)
def acid(cut=420, res=0.78, amt=0.35, dec=0.17, name='acid', wave=None): return Vital(name, E(MONO, {'portamento_time': -4.6}, osc(1, 0.8, 1, 0), osc(2, 0, on=0), osc(3, 0, on=0), filt(1, cut, res, 3, 1, 7, track=0.3), env(1, 0.001, 0.5, 0.7, 0.03), env(2, 0.001, dec, 0.0, 0.05), DIST(0, 10, 0.7)), [('env_2', 'filter_1_cutoff', amt), ('velocity', 'filter_1_cutoff', 0.15)], wts=[[wave if wave is not None else SAW]], mono=True)
def midbass(cut=700, amt=0.35, dec=0.14, drive=10, det=8, name='midbass', sus=0.55): return Vital(name, E(POLY, osc(1, 0.7, 3, det), osc(2, 0.5, 1, 0), osc(3, 0.25, 1, 0, tr=12), filt(1, cut, 0.25, 0, 1, 6, track=0.3), env(1, 0.0015, 0.25, sus, 0.05), env(2, 0.001, dec, 0.0, 0.05), DIST(0, drive, 0.8)), [('env_2', 'filter_1_cutoff', amt)], wts=[[SAW], [SQR], [SAW]], tail=0.3)
def fmbass(name='fmbass', idx=0.35, drive=8): return Vital(name, E(POLY, osc(1, 0.8, 1, 0, rnd=0, phase=0), osc(2, 0.0, 1, 0, tr=12, rnd=0, phase=0), osc(3, 0.25, 1, 0, rnd=0), env(1, 0.001, 0.3, 0.5, 0.06), env(2, 0.001, 0.11, 0.12, 0.05), DIST(0, drive, 0.7), {'osc_1_distortion_type': 7}), [('env_2', 'osc_1_distortion_amount', idx)], wts=[[SIN], [SIN], [SQR]], tail=0.3)
# ---- pads, keys ----
def pad(cut=2600, det=14, att=0.25, rel=0.9, v=7, name='pad', wave=None, sus=0.9): return Vital(name, E(POLY, osc(1, 0.55, v, det), osc(2, 0.35, 5, det, tr=12), osc(3, 0.3, 1, 0, tr=-12), filt(1, cut, 0.12, 0, 0, 0, track=0.3), env(1, att, 1.0, sus, rel), env(2, 1.2, 2.0, 0.6, 1.0), {'chorus_on': 1, 'chorus_dry_wet': 0.35}), [('env_2', 'filter_1_cutoff', 0.12)], wts=[[wave if wave is not None else SAWSOFT], [SAWSOFT], [TRI]], tail=2.2)
def ember(name='ember', cut=1500, att=0.09): return Vital(name, E(MONO, {'portamento_time': -3.6}, osc(1, 0.6, 3, 6), osc(2, 0.4, 1, 0), osc(3, 0.35, 1, 0, tr=-12), filt(1, cut, 0.2, 0, 1, 6, track=0.6), env(1, att, 0.8, 0.95, 0.35), DIST(0, 9, 0.7), {'chorus_on': 1, 'chorus_dry_wet': 0.25}), wts=[[SAWSOFT], [TRI], [SAWSOFT]], mono=True)
def chip(duty=0.25, dec=0.25, sus=0.35, name='chip', v=1, det=6): return Vital(name, E(POLY, osc(1, 0.7, v, det), osc(2, 0, on=0), osc(3, 0, on=0), env(1, 0.001, dec, sus, 0.05)), wts=[[pulse(duty)]], tail=0.3)
class Bell:
    """additive bell / glass: partials (ratio, amp, decay s), detuned pairs, strike noise"""
    def __init__(s, parts, det=1.2, strike=0.12, bright=1.0, tr=0, tail=3.0, name='bell', damp=False): s.parts, s.det, s.strike, s.bright, s.tr, s.tail, s.name, s.damp = parts, det, strike, bright, tr, tail, name, damp
    def spec(s): return ('bell2', s.parts, s.det, s.strike, s.bright, s.tr, s.tail, s.damp)
    def one(s, p, v, d):
        n = int((d + s.tail if s.damp else s.tail + min(d, 1.0)) * SR); t = np.arange(n) / SR; f = 440 * 2 ** ((p - 69) / 12); y = np.zeros((2, n)); r = np.random.default_rng(p)
        for i, (q, a, dc) in enumerate(s.parts):
            if f * q > 17000: continue
            dc = dc * (261.6 / f) ** 0.32; g = a * (v ** (0.35 * i * s.bright)); e = np.exp(-t / dc); dd = s.det * (1 + 0.4 * i) / 1200
            for c, sg in ((0, -1), (1, 1)): y[c] += g * e * (0.72 * np.sin(2 * np.pi * f * q * 2 ** (sg * dd) * t + r.uniform(0, 6.28)) + 0.4 * np.sin(2 * np.pi * f * q * 2 ** (-sg * dd * 0.35) * t))
        if s.strike: nz = bp(np.random.default_rng(3).standard_normal((2, min(n, 2600))), 3500, 14000); y[:, :nz.shape[1]] += s.strike * v * nz * np.exp(-np.arange(nz.shape[1]) / (0.0035 * SR))
        if s.damp: k = int(d * SR); m = min(n - k, int(0.12 * SR)); y[:, k:k + m] *= np.linspace(1, 0, m) ** 1.5; y[:, k + m:] = 0
        y *= np.minimum(1, t / 0.0008); return (y * v).astype(np.float32)
    def render(s, notes, bpm, T, cc=None, bend=None):
        def go():
            y = np.zeros((2, int(T * SR) + 1), np.float32); k = 60 / bpm; mem = {}
            for b, d, p, v, o in notes:
                q = (p + s.tr, round(v * 16) / 16, round(d * k, 2) if s.damp else min(1.0, round(d * k, 1))); x = mem.get(q)
                if x is None: x = mem[q] = s.one(*q)
                i = int(b * k * SR); m = min(x.shape[1], y.shape[1] - i)
                if m > 0: y[:, i:i + m] += x[:, :m]
            return y
        return cached('be' + key(s.spec(), nkey(notes), bpm, round(T, 3)), go)
GLASS = Bell([(1, 1, 1.5), (2.0, 0.42, 0.9), (2.76, 0.34, 0.65), (4.07, 0.18, 0.42), (5.4, 0.16, 0.3), (8.93, 0.08, 0.14)], det=2.2, strike=0.10, tail=3.2)
MUSICBOX = Bell([(1, 1, 0.75), (2.0, 0.10, 0.5), (3.0, 0.16, 0.35), (6.27, 0.14, 0.13), (11.2, 0.05, 0.06)], det=0.8, strike=0.2, tail=1.8)
FMBELL = Bell([(1, 1, 1.0), (1.41, 0.10, 0.5), (3.5, 0.5, 0.55), (7.0, 0.22, 0.22), (10.5, 0.1, 0.1)], det=1.6, strike=0.05, tail=2.2)
KALIMBA = Bell([(1, 1, 0.5), (2.02, 0.05, 0.3), (5.95, 0.2, 0.09), (6.3, 0.1, 0.07)], det=0.5, strike=0.35, tail=1.2)
# ---- sampled, onset compensated (lead in ms) ----
def smp_(p, **k): return Sfz(p, **k)
PIANO = Sfz(LIB + 'salamander/Salamander Grand Piano V3.sfz', lead=12, vel=(20, 124))
class Split:
    """several patches across the keyboard: [(lowest key, inst), ...]"""
    def __init__(s, parts, tag): s.parts, s.tag = parts, tag
    def spec(s): return ('split', s.tag, [(lo, i.spec()) for lo, i in s.parts])
    def render(s, notes, bpm, T, cc=None, bend=None):
        y = 0; L = s.parts
        for j, (lo, ins) in enumerate(L):
            hi = L[j + 1][0] if j + 1 < len(L) else 999; nt = [n for n in notes if lo <= n[2] < hi]
            if nt: y = y + ins.render(nt, bpm, T, cc, bend)
        return y
STAC = Split([(0, Layer((Sfz(S_ + 'Basses Staccato', lead=52), 0), (Sfz(S_ + 'Celli Staccato', lead=42, tr=12), -5))), (36, Sfz(S_ + 'Celli Staccato', lead=42)), (50, Sfz(S_ + 'Violas Staccato', lead=34)), (60, Layer((Sfz(S_ + '1st Violins Staccato', lead=50), 0), (Sfz(S_ + '2nd Violins Staccato', lead=40), -2)))], 'stac')
SPIC = Sfz(S_ + 'Violin Solo 1 Spiccato', lead=30); MARC = Sfz(S_ + 'All Strings Marcato', lead=55); VMARC = Layer((Sfz(S_ + '1st Violins Marcato', lead=70), 0), (Sfz(S_ + '2nd Violins Marcato', lead=60), -2))
SUS = Sfz(S_ + 'All Strings Sustain', lead=90); VLEG = Layer((Sfz(S_ + '1st Violins Legato', lead=110), 0), (Sfz(S_ + '1st Violins Marcato', lead=70), -7)); VIOLA = Sfz(S_ + 'Violas Legato', lead=100); CELLI = Sfz(S_ + 'Celli Legato', lead=100); TREM = Sfz(S_ + 'All Strings Tremolo', lead=60); PIZZ = Sfz(S_ + 'All Strings Pizzicato', lead=12)
SOLOVN = Layer((Sfz(S_ + 'Violin Solo 1 Marcato', lead=38), 0), (Sfz(VS2 + 'SViolinVib.sfz', lead=60), -5)); SOLOVC = Sfz(S_ + 'Cello Solo Legato', lead=90); BOWVC = Sfz(LIB + 'karoryfer-bigcat.cello/Programs/01- Bowed (velocity layer).sfz', tr=-12, lead=50)
FLUTE = Sfz(W_ + 'Flute Solo 1 Legato', lead=50); FLSTAC = Sfz(W_ + 'Flute Solo 1 Staccato', lead=28); PICC = Sfz(W_ + 'Piccolo Solo Staccato', lead=30); OBOE = Sfz(W_ + 'Oboe Solo Legato', lead=35); CLAR = Sfz(W_ + 'Clarinet Solo Legato', lead=50); BSN = Sfz(W_ + 'Bassoon Solo Legato', lead=28); WSTAC = Sfz(W_ + 'All Woodwinds Staccato', lead=30)
HORNS = Sfz(B_ + 'Horns Sustain', lead=70); HORNM = Sfz(B_ + 'Horns Marcato', lead=60); HORNST = Sfz(B_ + 'Horns Staccato', lead=60); TPTS = Sfz(B_ + 'Trumpets Sustain', lead=40); TPTST = Sfz(B_ + 'Trumpets Staccato', lead=22); BRST = Sfz(B_ + 'All Brass Staccato', lead=38); BRMARC = Sfz(B_ + 'All Brass Marcato', lead=50); BONEM = Sfz(B_ + 'Trombones Marcato', lead=62); TUBA = Sfz(B_ + 'Tuba Sustain', lead=60)
CHOIR = Sfz('Chorus - Performance/Large Chorus', lead=140); CHOIR2 = Sfz('Chorus - Performance/Mixed Chorus', lead=130)
HARP = Sfz('Concert Harp', lead=5); HPSI = Sfz('Harpsichord/Harpsichord Full', lead=6); ORGAN = Layer((Sfz('Organ/Great - Open Diapason 8ft', lead=60), 0), (Sfz('Organ/Great - Principal 4ft', lead=60), -4), (Sfz('Organ/Great - Fifteenth 2ft', lead=50), -9)); PEDAL = Sfz('Organ/Pedal - Bourdon 16ft', lead=90, tr=12)
CELESTA = Sfz(P_ + 'Celeste', lead=9); GLOCK = Sfz(P_ + 'Glockenspiel', lead=2, tr=-24); XYLO = Sfz(P_ + 'Xylophone', lead=1, tr=-24); MARIMBA = Sfz(P_ + 'Marimba Hits', lead=5); VIBES = Sfz(P_ + 'Vibraphone', lead=2); TIMP = Sfz(VS2 + 'Timpani.sfz', lead=8); TBELL = Sfz(VS2 + 'TubularBells.sfz', lead=2)
EBASS = Sfz(LIB + 'k_black-and-blue-basses/Programs/05-darkblack_pluck.sfz', tr=12, lead=26); UBASS = Sfz(LIB + 'k_meatbass/Programs/pizz_basic.sfz', lead=10); JBASS = Sfz(LIB + 'k_big-little-bass/Programs/01-big_little_pluck.sfz', tr=12, lead=25)
class Hetero:
    """two carriers a few hertz apart: the beating is locked to the tempo (rates in beats per beat), one rate per chord voice"""
    def __init__(s, rates=(2, 3, 4, 1.5, 6), wave='tri', depth=.9, att=.01, rel=.25, tr=0): s.rates, s.wave, s.depth, s.att, s.rel, s.tr = rates, wave, depth, att, rel, tr
    def spec(s): return ('het3', s.rates, s.wave, s.depth, s.att, s.rel, s.tr)
    def render(s, notes, bpm, T, cc=None, bend=None):
        def go():
            y = np.zeros((2, int(T * SR) + SR), np.float32); k = 60 / bpm; by = {}
            for n in notes: by.setdefault(round(n[0], 4), []).append(n)
            for b, L in by.items():
                for i, (b_, d, p, v, o) in enumerate(sorted(L, key=lambda q: q[2])):
                    m = int((d * k + s.rel) * SR); t = np.arange(m) / SR; f = 440 * 2 ** ((p + s.tr - 69) / 12); r = s.rates[i % len(s.rates)] / k; A = 0
                    H = [(1, 1), (3, -.11), (5, .04), (2, .12)] if s.wave == 'tri' else [(1, 1), (2, .5), (3, .33), (4, .22), (5, .17), (6, .12)] if s.wave == 'saw' else [(1, 1)]
                    for h, g in H:
                        if f * h < 15000: A = A + g * (np.sin(2 * np.pi * f * h * t) + s.depth * np.sin(2 * np.pi * (f + r) * h * t + np.pi))
                    e = np.minimum(1, t / s.att) * np.where(t < d * k, 1, np.exp(-(t - d * k) / (s.rel / 4))); q = (i % 2) * 2 - 1 if len(L) > 1 else 0; a = int(b * k * SR); x = (A * e * v * .3).astype(np.float32); m = min(m, y.shape[1] - a)
                    if m > 0: y[0, a:a + m] += x[:m] * (1 - .35 * max(0, q)); y[1, a:a + m] += x[:m] * (1 + .35 * min(0, q))
            return y[:, :int(T * SR)]
        return cached('ht' + key(s.spec(), nkey(notes), bpm, round(T, 3)), go)
