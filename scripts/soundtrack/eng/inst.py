"""Instruments: Surge XT patches, Vital patches (own sound design), SFZ libraries via sfizz, drum kits. Everything renders to stereo float32 and is cached."""
import os, sys, json, hashlib, base64, glob, re, struct
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(__file__))
from dsp import *
import plug
from mido import Message
CACHE = '/home/claude/studio/cache/'; os.makedirs(CACHE, exist_ok=True)
LIB = '/home/claude/studio/lib/'
SSO = LIB + 'sso/Sonatina Symphonic Orchestra/'
_inst = {}
def key(*a): return hashlib.sha1(repr(a).encode()).hexdigest()[:20]
NOSTORE = set(os.environ.get('NOSTORE', '').split(',')) - {''}      # key prefixes that are not written to disk
def cached(k, fn):
    f = CACHE + k
    if os.path.exists(f + '.npz'):
        try:
            with np.load(f + '.npz') as z: return z['x'].astype(np.float32) * z['g']
        except Exception: pass
    if os.path.exists(f + '.npy'):
        try: return np.load(f + '.npy')
        except Exception: pass
    x = np.asarray(fn(), np.float32)
    if any(k.startswith(q) for q in NOSTORE): return x
    g = np.float32(max(1e-9, float(np.abs(x).max()) if x.size else 1) / 32700); np.savez(f + '.tmp.npz', x=np.round(x / g).astype(np.int16), g=g); os.replace(f + '.tmp.npz', f + '.npz'); return x
def nkey(notes): return [(round(n[0], 4), round(n[1], 4), n[2], round(n[3], 3), sorted(n[4].items()) if n[4] else 0) for n in notes]
def midi(notes, bpm, cc=None, bend=None, lead=0.0, vel=(1, 126), curve=1.0):
    """notes -> mido messages; same-pitch retriggers are separated by 3 ms"""
    k = 60.0 / bpm; ev = []; last = {}
    for n in sorted(notes):
        on = max(0.0, n[0] * k - lead); off = max(on + 0.012, (n[0] + n[1]) * k - lead); p = n[2]
        if p in last and last[p][1] > on - 0.003: last[p][1] = max(last[p][0] + 0.008, on - 0.003)
        e = [on, off, p, int(np.clip(vel[0] + (vel[1] - vel[0]) * n[3] ** curve, 1, 127))]; last[p] = e; ev.append(e)
    m = []
    for on, off, p, v in ev: m.append((on, 1, Message('note_on', note=p, velocity=v))); m.append((off, 0, Message('note_off', note=p)))
    for c, pts in (cc or {}).items():
        pts = sorted(pts)
        for (b0, v0), (b1, v1) in zip(pts, pts[1:] + [(pts[-1][0] + 1e-3, pts[-1][1])]):
            steps = max(1, int((b1 - b0) * k / 0.02))
            for i in range(steps): m.append((max(0, (b0 + (b1 - b0) * i / steps) * k - lead), -1, Message('control_change', control=c, value=int(np.clip(v0 + (v1 - v0) * i / steps, 0, 127)))))
    for b, v in (bend or []): m.append((max(0, b * k - lead), -1, Message('pitchwheel', pitch=int(np.clip(v * 8191, -8192, 8191)))))
    m.sort(key=lambda x: (x[0], x[1])); out = []
    for t, _, e in m: e.time = t; out.append(e)
    return out

class Surge:
    """factory / third-party Surge XT patch: Surge('Leads/Classic Lead 1') ; dry=True bypasses the patch's own effects"""
    def __init__(s, patch, dry=False, tr=0, lead=0, bend_range=2, vel=(1, 126), curve=1.0, warm=0.4):
        s.patch, s.dry, s.tr, s.lead, s.br, s.vel, s.curve, s.warm = patch, dry, tr, lead / 1000, bend_range, vel, curve, warm
        f = [p for r in ('patches_factory', 'patches_3rdparty') for p in [f'/usr/share/surge-xt/{r}/{patch}.fxp'] if os.path.exists(p)]
        assert f, 'no Surge patch ' + patch
        s.file = f[0]
    def spec(s): return ('surge', s.patch, s.dry, s.tr, s.lead, s.br, s.vel, s.curve, 2)
    def render(s, notes, bpm, T, cc=None, bend=None):
        def go():
            ch = plug.fxp_chunk(s.file)
            if s.dry:
                n = struct.unpack('<I', ch[4:8])[0]; xml = ch[32:32 + n].decode('utf8', 'ignore')
                x2 = re.sub(r'(<fx_bypass type="\d" value=")\d+', r'\g<1>3', xml); b = x2.encode('utf8'); ch = ch[:4] + struct.pack('<I', len(b)) + ch[8:32] + b + ch[32 + n:]
            if 'surge' not in _inst: _inst['surge'] = plug.load_plugin(plug.V + 'Surge XT.vst3')
            p = _inst['surge']; plug.set_component(p, ch)
            kw = dict(sample_rate=SR, num_channels=2, reset=False)
            for _ in range(2): p([Message('note_on', note=60, velocity=1, time=0.0), Message('note_off', note=60, time=0.01)], duration=s.warm, **kw)
            p([], duration=1.5, **kw)
            nt = [(n[0], n[1], n[2] + s.tr, n[3], n[4]) for n in notes]
            y = p(midi(nt, bpm, cc, [(b, v / s.br) for b, v in bend] if bend else None, s.lead, s.vel, s.curve), duration=T, **kw)
            return y
        return cached('su' + key(s.spec(), nkey(notes), bpm, round(T, 3), cc, bend), go)

class Sfz:
    """SFZ library patch through sfizz. lead = ms the notes start early to compensate a slow sample attack"""
    def __init__(s, path, tr=0, lead=0, vel=(1, 126), curve=1.0, cc=None):
        s.path, s.tr, s.lead, s.vel, s.curve, s.cc = path, tr, lead / 1000, vel, curve, cc or {}
        s.file = path if path.startswith('/') else (SSO + path + '.sfz' if os.path.exists(SSO + path + '.sfz') else LIB + path); assert os.path.exists(s.file), s.file
    def spec(s): return ('sfz', s.path, s.tr, s.lead, s.vel, s.curve, sorted(s.cc.items()), 1)
    def render(s, notes, bpm, T, cc=None, bend=None):
        c = {k: [(0, v)] for k, v in s.cc.items()}; c.update(cc or {})
        def go():
            if 'sfz' not in _inst: _inst['sfz'] = plug.load_plugin(plug.V + 'sfizz.vst3', plugin_name='sfizz'); _inst['sfzc'] = plug.get_component(_inst['sfz'])
            q = _inst['sfz']; base = _inst['sfzc']; b = os.path.abspath(s.file).encode() + b'\x00'
            rest = base[13:]; rest = rest[:4] + struct.pack('<I', 256) + rest[8:]
            plug.set_component(q, base[:8] + struct.pack('<I', len(b)) + b + rest)
            kw = dict(sample_rate=SR, num_channels=2, buffer_size=512, reset=False)
            q([Message('note_on', note=60, velocity=1, time=0.0), Message('note_off', note=60, time=0.05)], duration=0.5, **kw); q([], duration=4.0, **kw)
            nt = [(n[0], n[1], n[2] + s.tr, n[3], n[4]) for n in notes]
            return q(midi(nt, bpm, c, bend, s.lead, s.vel, s.curve), duration=T, **kw)
        return cached('sf' + key(s.spec(), nkey(notes), bpm, round(T, 3), c, bend), go)

# ---------------- Vital ----------------
def hz(f): return 69 + 12 * np.log2(f / 440.0)        # cutoff in Hz -> Vital semitones
def sec(t): return max(0.0, t) ** 0.25                # envelope seconds
def lf(f): return float(np.log2(f))                   # LFO Hz
def dbv(d): return (d + 80.0) ** 2                    # master volume dB
def wt(frames, name='wt'):
    """list of single-cycle arrays (2048) -> Vital wavetable json"""
    n = len(frames); kf = []
    for i, w in enumerate(frames):
        w = np.asarray(w, np.float32); w = w - w.mean(); w = w / max(1e-6, np.abs(w).max())
        kf.append({'position': int(round(i * 256 / max(1, n - 1))) if n > 1 else 0, 'wave_data': base64.b64encode(w.astype('<f4').tobytes()).decode()})
    return {'author': '', 'full_normalize': True, 'groups': [{'components': [{'interpolation': 1, 'interpolation_style': 1, 'keyframes': kf, 'type': 'Wave Source'}]}], 'name': name, 'remove_all_dc': True, 'version': '1.0.6'}
_ph = np.arange(2048) / 2048.0
def harm(amps, phases=None):
    y = np.zeros(2048)
    for k, a in enumerate(amps, 1):
        if a: y += a * np.sin(2 * np.pi * k * _ph + (phases[k - 1] if phases is not None else 0))
    return y
SAW = harm([1 / k for k in range(1, 500)]); SQR = harm([1 / k if k % 2 else 0 for k in range(1, 500)]); SIN = harm([1]); TRI = harm([((-1) ** ((k - 1) // 2)) / k ** 2 if k % 2 else 0 for k in range(1, 100)])
def pulse(w): return harm([np.sin(np.pi * k * w) / k for k in range(1, 400)], [np.pi / 2 - np.pi * k * w for k in range(1, 400)])
def formant(f0k, bw=1.2, tilt=1.0, n=300):
    """saw-like spectrum with formant bumps at harmonic numbers f0k -> vowel frames for growls"""
    k = np.arange(1, n + 1); a = 1.0 / k ** tilt; e = 0.06 + sum(g * np.exp(-((np.log2(k) - np.log2(f)) ** 2) / (2 * (bw / 6) ** 2)) for f, g in f0k); return harm(a * e * 4)
class Vital:
    """own Vital patch. ctrl: raw parameter values; mods: (src, dst, amount[, bipolar]); lfos: {i: (points, smooth)}; wts: [3 wavetables]"""
    def __init__(s, name, ctrl, mods=(), lfos=None, wts=None, tr=0, lead=0, vel=1.0, tail=1.2, mono=False, noise=True):
        s.name, s.ctrl, s.mods, s.lfos, s.wts, s.tr, s.lead, s.velk, s.tail, s.mono = name, ctrl, list(mods), lfos or {}, wts or [], tr, lead / 1000, vel, tail, mono
        s._k = key('vital3', sorted(ctrl.items()), s.mods, sorted(s.lfos.items()), [None if w is None else hashlib.sha1((json.dumps(w).encode() if isinstance(w, dict) else np.asarray(w, np.float32).tobytes())).hexdigest() for w in s.wts], tr, vel, mono)
    def spec(s): return ('vital', s._k, s.lead, s.tail)
    def js(s, over=None):
        import vita
        if 'vital_init' not in _inst: _inst['vital_init'] = vita.Synth().to_json()
        j = json.loads(_inst['vital_init']); S = j['settings']
        S['oversampling'] = 2.0
        for k, v in {**s.ctrl, **(over or {})}.items():
            assert k in S, 'unknown Vital control ' + k; S[k] = float(v)
        for i, m in enumerate(s.mods):
            S['modulations'][i] = {'source': m[0], 'destination': m[1]}; S[f'modulation_{i + 1}_amount'] = float(m[2]); S[f'modulation_{i + 1}_bipolar'] = float(m[3]) if len(m) > 3 else 0.0
            if len(m) > 4: S[f'modulation_{i + 1}_power'] = float(m[4])
        for i, (pts, sm) in s.lfos.items():
            xy = [c for p in pts for c in (p[0], 1 - p[1])]; pw = [p[2] if len(p) > 2 else 0.0 for p in pts]
            S['lfos'][i - 1] = {'name': f'L{i}', 'num_points': len(pts), 'points': xy, 'powers': pw, 'smooth': bool(sm)}
        for i, w in enumerate(s.wts):
            if w is not None: S['wavetables'][i] = w if isinstance(w, dict) else wt(w)
        return j
    def note(s, p, v, d, over):
        def go():
            import vita
            y = vita.Synth(); y.set_sample_rate(SR); j = s.js(over); assert y.load_json(json.dumps(j)); return y.render(p, float(v), float(d), float(d + s.tail))
        return cached('vn' + key(s._k, p, round(v, 2), round(d, 3), over, s.tail), go)
    def render(s, notes, bpm, T, cc=None, bend=None):
        def go():
            if s.mono: return s.track(notes, bpm, T, cc, bend)
            n = int(T * SR); y = np.zeros((2, n), np.float32); k = 60.0 / bpm
            for b, d, p, v, o in notes:
                x = s.note(p + s.tr, round(max(0.05, min(1, v)) * 20) / 20, d * k, dict(o.get('v', {})) or None); i = max(0, int((b * k - s.lead) * SR)); m = min(x.shape[1], n - i)
                if m > 0: y[:, i:i + m] += x[:, :m] * (v ** s.velk)
            return y
        return cached('vt' + key(s.spec(), nkey(notes), bpm, round(T, 3), cc, bend), go)
    def track(s, notes, bpm, T, cc, bend):
        """whole-part render through the Vitalium plugin: real legato, portamento, free-running modulation"""
        if 'vtl' not in _inst: _inst['vtl'] = plug.load_plugin(plug.V + 'vitalium.vst3'); _inst['vtlc'] = plug.get_component(_inst['vtl'])
        q = _inst['vtl']; c = _inst['vtlc']; i = c.find(b'{'); e = c.rfind(b'}') + 1; j = s.js(); j['synth_version'] = '1.0.6'; b = json.dumps(j).encode(); dl = len(b) - (e - i); h = bytearray(c[:i])
        a = h.find(b'CcnK'); struct.pack_into('>I', h, a + 4, struct.unpack_from('>I', h, a + 4)[0] + dl); struct.pack_into('>I', h, i - 4, struct.unpack_from('>I', h, i - 4)[0] + dl)
        plug.set_component(q, bytes(h) + b + c[e:]); kw = dict(sample_rate=SR, num_channels=2, buffer_size=256, reset=False)
        q([Message('note_on', note=60, velocity=1, time=0.0), Message('note_off', note=60, time=0.05)], duration=0.4, **kw); q([], duration=2.0, **kw)
        return q(midi([(n[0], n[1], n[2] + s.tr, n[3], n[4]) for n in notes], bpm, cc, bend, s.lead), duration=T, **kw)
def env(i, a=0.002, d=0.3, s=1.0, r=0.1, hold=0.0, dp=-2.0, rp=-2.0, ap=0.0): return {f'env_{i}_attack': sec(a), f'env_{i}_decay': sec(d), f'env_{i}_sustain': s, f'env_{i}_release': sec(r), f'env_{i}_hold': sec(hold), f'env_{i}_decay_power': dp, f'env_{i}_release_power': rp, f'env_{i}_attack_power': ap}
def osc(i, level=0.7, voices=1, detune=0, tr=0, tune=0, frame=0, spread=1.0, blend=0.8, phase=0.5, rnd=1.0, dest=0, pan=0, stack=0, on=1): return {f'osc_{i}_on': on, f'osc_{i}_level': level, f'osc_{i}_unison_voices': voices, f'osc_{i}_unison_detune': detune ** 0.5 if detune > 0 else 0, f'osc_{i}_transpose': tr, f'osc_{i}_tune': tune, f'osc_{i}_wave_frame': frame, f'osc_{i}_stereo_spread': spread, f'osc_{i}_unison_blend': blend, f'osc_{i}_phase': phase, f'osc_{i}_random_phase': rnd, f'osc_{i}_destination': dest, f'osc_{i}_pan': pan, f'osc_{i}_stack_style': stack}
def filt(i, f, res=0.2, model=0, style=1, drive=0, blend=0, track=0, mix=1.0, on=1): return {f'filter_{i}_on': on, f'filter_{i}_cutoff': hz(f), f'filter_{i}_resonance': res, f'filter_{i}_model': model, f'filter_{i}_style': style, f'filter_{i}_drive': drive, f'filter_{i}_blend': blend, f'filter_{i}_keytrack': track, f'filter_{i}_mix': mix}

class Layer:
    """several instruments playing the same part: Layer((inst, dB, semitones), ...)"""
    def __init__(s, *parts): s.parts = [p if isinstance(p, tuple) else (p, 0) for p in parts]
    def spec(s): return ('layer', [(p[0].spec(), p[1:]) for p in s.parts])
    def render(s, notes, bpm, T, cc=None, bend=None):
        y = 0
        for p in s.parts:
            nt = [(n[0], n[1], n[2] + p[2], n[3], n[4]) for n in notes] if len(p) > 2 else notes
            x = p[0].render(nt, bpm, T, cc, bend); r = np.sqrt(np.mean(x ** 2) + 1e-12); a = np.abs(x).max(0) > 0.02 * np.abs(x).max(); r = np.sqrt(np.mean(x[:, a] ** 2) + 1e-12) if a.any() else r
            y = y + x * (0.1 / r) * db(p[1])
        return y.astype(np.float32)
class Kit:
    """name -> list of one-shot arrays; parts are {name: notes}; velocity drives gain (and tone)"""
    def __init__(s, hits, tag): s.hits, s.tag = hits, tag
    def spec(s): return ('kit', s.tag)
    def render(s, notes, bpm, T, cc=None, bend=None):
        n = int(T * SR); y = np.zeros((2, n), np.float32); k = 60.0 / bpm; rr = 0
        for b, d, p, v, o in sorted(notes):
            h = s.hits[o.get('h', 0)] if isinstance(s.hits, dict) else s.hits; x = h[rr % len(h)] if isinstance(h, list) else h; rr += 1; x = st(x)
            if p != 60: 
                from soxr import resample
                x = resample(x.T, 44100 * 2 ** ((p - 60) / 12), 44100).T
            i = int(b * k * SR); m = min(x.shape[1], n - i)
            if m > 0: y[:, i:i + m] += x[:, :m] * v ** 1.4
        return y
