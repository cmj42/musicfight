"""Song: tracks -> processed stems -> buses, sends, sidechain -> master -> loopable audio (+ ending sting) + companion MIDI."""
import os, sys, json, time
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(__file__))
from dsp import *
from inst import *
from score import *
import fx as FX
import plug
from scipy.signal import lfilter
OUT = '/home/claude/studio/out/'; os.makedirs(OUT, exist_ok=True)
BUSES = ('kick', 'drums', 'bass', 'mus', 'orch', 'lead', 'fx')

def kw_filter(x):
    """BS.1770 K-weighting"""
    y = sosfilt(rbj('hs', 1681.97, 4.0, 0.7071), x, axis=-1); return sosfilt(butter(2, 38.1, 'hp', fs=SR, output='sos'), y, axis=-1)
def loud_curve(x, win=0.4, hop=0.1, k=True):
    y = kw_filter(x) if k else x; p = (y ** 2).sum(0); c = np.concatenate([[0], np.cumsum(p, dtype=np.float64)]); w = int(win * SR); h = int(hop * SR); i = np.arange(0, max(1, len(p) - w), h); return -0.691 + 10 * np.log10((c[np.minimum(i + w, len(p))] - c[i]) / w + 1e-12)
def lufs(x):
    l = loud_curve(x); l = l[l > -70]
    if not len(l): return -70.0
    g = 10 * np.log10(np.mean(10 ** (l / 10))) - 10; l = l[l > g]; return float(10 * np.log10(np.mean(10 ** (l / 10))))
def chorus(x, depth_ms=2.2, rate=0.55, base_ms=9, mix=0.5, seed=0):
    n = x.shape[1]; t = np.arange(n); y = x * (1 - mix * 0.35); m = x.mean(0)
    for i, (r, ph, g) in enumerate([(rate, 0.0, (1, 0)), (rate * 1.19, 1.7, (0, 1)), (rate * 0.83, 3.1, (0.6, -0.4)), (rate * 1.37, 4.4, (-0.4, 0.6))]):
        d = (base_ms + i * 2.3 + depth_ms * np.sin(2 * np.pi * r * t / SR + ph)) * SR / 1000; v = np.interp(t - d, t, m, left=0).astype(np.float32); y[0] += v * g[0] * mix * 0.7; y[1] += v * g[1] * mix * 0.7
    return y.astype(np.float32)
def decorrelate(x, amt=0.5):
    """widen a narrow stem without phase holes in mono: complementary comb on the side only"""
    m = x.mean(0); d = int(0.011 * SR); s = np.zeros_like(m); s[d:] = m[:-d]; s = hp(s[None], 300)[0] * amt; return np.stack([x[0] + s, x[1] - s]).astype(np.float32)
def pingpong(x, step, fb=0.4, n=7, lo=450, hi=6500):
    y = np.zeros_like(x); s = bp(x.mean(0)[None], lo, hi)[0]; k = int(step * SR)
    for i in range(1, n + 1):
        a = i * k
        if a >= x.shape[1]: break
        g = fb ** (i - 1); L = s[:-a] * g; c = i % 2; y[c, a:] += L; y[1 - c, a:] += L * 0.25; s = lp(s[None], max(1800, hi * 0.86 ** i), 1)[0]
    return y.astype(np.float32)
_verb = {}
def verb(x, kind='hall', decay=2.4, pre=18, lo=180, hi=9500, size=24):
    """Dragonfly reverbs, wet only"""
    n = {'hall': 'DragonflyHallReverb', 'plate': 'DragonflyPlateReverb', 'room': 'DragonflyRoomReverb'}[kind]
    if n not in _verb: _verb[n] = plug.load_plugin(plug.V + n + '.vst3')
    p = _verb[n]; P = p.parameters
    def s(k, v):
        if k in P: lo_, hi_, _ = P[k].range; setattr(p, k, float(min(hi_, max(lo_, v))))
    s('dry_level', 0); s('predelay_ms', pre); s('decay_s', decay); s('low_cut_hz', 200 if kind != 'plate' else lo); s('high_cut_hz', hi); s('width', 110)
    if kind == 'hall': s('early_level', 25); s('late_level', 85); s('early_send', 30); s('size_m', size); s('diffuse', 85); s('low_boost', 0); s('late_damp_hz', 7500); s('early_damp_hz', 9000); s('wander', 35); s('spin_hz', 0.6)
    elif kind == 'plate': s('wet_level', 85); s('damp_hz', 9000); s('damp', 9000)
    else: s('early_level', 60); s('late_level', 60); s('early_send', 30); s('size_m', 12); s('diffuse', 80); s('late_damp_hz', 8000); s('early_damp_hz', 9000)
    y = p(x.astype(np.float32), SR, reset=True); y = hp(y, lo, 2); return y

BN = ['<60', '60-120', '120-300', '300-800', '.8-2k', '2-5k', '5-9k', '9k+']
def bandpow(x):
    e = [0, 60, 120, 300, 800, 2000, 5000, 9000, 20000]; n = 1 << 15; X = np.zeros(n // 2 + 1); w = np.hanning(n)
    for i in range(0, max(1, x.shape[1] - n), n): X += np.abs(np.fft.rfft(x[0, i:i + n] * w)) ** 2 + np.abs(np.fft.rfft(x[1, i:i + n] * w)) ** 2
    f = np.fft.rfftfreq(n, 1 / SR); return np.array([X[(f >= a) & (f < b)].sum() for a, b in zip(e, e[1:])]) + 1e-12
class Song:
    def __init__(s, name, bpm, intro, loop, bpb=4, key='Am', wrap=1, sting=4, tail=2.5, target=-10.5, hall=2.6, plate=1.5, dly=0.75, title=''):
        s.name, s.bpm, s.bpb, s.key, s.title, s.target = name, bpm, bpb, key, title, target; s.k = 60.0 / bpm; s.intro, s.loop, s.stingbars = intro, loop, sting
        s.L = intro * bpb; s.E = (intro + loop) * bpb; s.X = wrap * bpb; s.S0 = s.E + s.X + 2 * bpb; s.S1 = s.S0 + sting * bpb; s.T = s.S1 * s.k + tail; s.tail = tail
        s.tr = {}; s.order = []; s.halld, s.plated, s.dlyb = hall, plate, dly; s.edits = []; s.sweeps = {}; s.sections = []; s.buscfg = {}; s.tilt = 0.0; s.match = 0.3; s.votes = {}; s.busg = {}; s.table = True; s.busmatch = {}
    # ---- writing ----
    def t(s, name, inst, bus='mus', g=0.0, **c): s.tr[name] = dict(inst=inst, bus=bus, g=g, notes=[], cc={}, bend=[], **c); s.order.append(name); return s
    def add(s, name, notes, bar=0): s.tr[name]['notes'] += shift(notes, bar * s.bpb); return s
    def end(s, name, notes, bar=0): s.tr[name]['notes'] += shift(notes, s.S0 + bar * s.bpb); return s
    def cc(s, name, num, pts): s.tr[name]['cc'].setdefault(num, []).extend([(b * s.bpb, v) for b, v in pts]); return s
    def bend(s, name, pts, bar=0): s.tr[name]['bend'] += [(bar * s.bpb + b, v) for b, v in pts]; return s
    def sec(s, bar, name): s.sections.append((bar, name)); return s
    def edit(s, bus, kind, beat, beats, **k): s.edits.append((bus, kind, beat, beats, k)); return s
    def sweep(s, bus, mode, pts, q=0.8): s.sweeps.setdefault(bus, []).append((mode, pts, q)); return s
    # ---- helpers ----
    def wrapn(s, ns): return ns + [(n[0] + s.E - s.L,) + tuple(n[1:]) for n in ns if s.L - 1e-6 <= n[0] < s.L + s.X - 1e-6]
    def curve(s, pts, log=False, n=None):
        """automation (bar, value) -> per-sample array; region after the loop end repeats the loop start"""
        n = n or int(s.T * SR); t = np.arange(0, n, 64) / SR / s.k; w = (t >= s.E) & (t < s.S0 - 0.5 * s.bpb); t = np.where(w, t - s.E + s.L, t); b = np.array([p[0] * s.bpb for p in pts]); v = np.array([p[1] for p in pts], float)
        y = np.exp(np.interp(t, b, np.log(v))) if log else np.interp(t, b, v); return np.interp(np.arange(n), np.arange(0, n, 64), y).astype(np.float32)
    def stem(s, name):
        c = s.tr[name]; ns = sorted(s.wrapn(c['notes'])); ins = c['inst']
        if not ns: return None
        ns = [n for n in ns if n[0] < s.S1 + 0.01]
        if c.get('hum'): ns = human(ns, c['hum'], c.get('humv', 0.05), s.bpm, seed=len(name) * 7 + ord(name[0]))
        spec = ('stem7', ins.spec(), nkey(ns), s.bpm, s.bpb, s.T, s.L, s.E, s.S0, [(k, repr(v)) for k, v in sorted(c.items()) if k not in ('inst', 'notes', 'bus', 'g', 'pan', 'duck', 'hall', 'plate', 'room', 'dly', 'auto', 'sc', 'rel', 'midi', 'kduck')])
        def go():
            x = ins.render(ns, s.bpm, s.T, {k: sorted(v) for k, v in c['cc'].items()} or None, sorted(c['bend']) or None); n = int(s.T * SR); x = x[:, :n] if x.shape[1] >= n else np.pad(x, ((0, 0), (0, n - x.shape[1]))); x = np.nan_to_num(x)
            if c.get('eq'): x = eq(x, c['eq'])
            for kind, pts, q in c.get('filt', []): x = svf(x, s.curve(pts, True), q, kind)
            if c.get('sat'): x = sat(x / max(1e-6, np.quantile(np.abs(x), 0.999)) * 0.5, c['sat'], c.get('satmix', 0.6))
            if c.get('crush'): FX.ed_crush(x, 0, x.shape[1], *c['crush'])
            if c.get('gatep'): FX.ed_gate(x, 0, x.shape[1], int(c.get('gstep', 0.25) * s.k * SR), c['gatep'])
            if c.get('comp'): r = np.sqrt(np.mean(x[:, np.abs(x).max(0) > 1e-3] ** 2) + 1e-9); x = x * (0.1 / r); x = comp(x, -20, c['comp'], c.get('att', 12), c.get('crel', 110), 8)
            if c.get('ott'): r = np.sqrt(np.mean(x[:, np.abs(x).max(0) > 1e-3] ** 2) + 1e-9); x = mbcomp(x * (0.12 / r), c['ott'], up=c['ott'] * 0.7)
            if c.get('chorus'): x = chorus(x, mix=c['chorus'])
            if c.get('dec'): x = decorrelate(x, c['dec'])
            if c.get('width', 1) != 1: x = width(x, c['width'])
            if c.get('mono'): m = x.mean(0); x = np.stack([m, m])
            if c.get('apan'): r, d = c['apan']; ph = np.arange(x.shape[1]) / SR / s.k / r; q = d * np.sin(2 * np.pi * ph); x = np.stack([x[0] * np.cos((q + 1) * np.pi / 4), x[1] * np.sin((q + 1) * np.pi / 4)]) * 1.4142
            nm = c.get('norm', 'k')
            if nm == 'peak': x = x / max(1e-6, np.quantile(np.abs(x[:, np.abs(x).max(0) > 1e-3]), 0.9995)) * db(-8)
            else: l = loud_curve(x, k=nm == 'k'); l = l[l > l.max() - 25]; x = x * db(-20 - np.quantile(l, 0.9))
            return x.astype(np.float32)
        return cached('st' + key(spec), go)
    # ---- mixing ----
    def mix(s, quiet=False, solo=None, only=None, win=None, mute=()):
        t0 = time.time(); N0 = int(s.T * SR); wa, wb = (int(win[0] * SR), min(N0, int(win[1] * SR))) if win else (0, N0); s.win = (wa, wb) if win else None; n = wb - wa; cv = lambda *a, **k: s.curve(*a, **{**k, 'n': N0})[wa:wb]; kt = [b * s.k for nm in s.order if s.tr[nm].get('sc') for b, *_ in s.wrapn(s.tr[nm]['notes'])]; kt = [t - wa / SR for t in kt if t - wa / SR > -0.6]; B = {b: np.zeros((2, n), np.float32) for b in BUSES}; send = {k: np.zeros((2, n), np.float32) for k in ('hall', 'plate', 'room', 'dly')}; s.lev = {}; s.bandtab = {}; dk = {}
        for nm in s.order:
            if (only and nm not in only) or nm in mute: continue
            c = s.tr[nm]; x = s.stem(nm)
            if x is None: continue
            x = x[:, wa:wb]
            g = np.full(n, db(c['g']), np.float32)
            if c.get('auto'): g = g * db(cv(c['auto']))
            d = c.get('duck', {'mus': 0.6, 'bass': 0.85, 'orch': 0.35, 'lead': 0.25}.get(c['bus'], 0))
            if d and kt:
                r = c.get('rel', 230 if s.bpm < 150 else 170)
                if r not in dk: dk[r] = 1 - duck(n, kt, 1.0, 25, r, 0.8)
                g = g * (1 - d * dk[r])
            y = x * g
            if c.get('pan'): y = pan(y, c['pan'])
            B[c['bus']] += y; s.lev[nm] = float(np.quantile(loud_curve(y), 0.9)); lc = loud_curve(y); lc = lc[lc > -55]; s.lev[nm] = float(np.quantile(lc, 0.85)) if len(lc) else -99
            if s.table: s.bandtab[nm] = bandpow(s.body(y))
            for k in send:
                if c.get(k) is not None: send[k] += y * db(c[k])
        def rng(b, l): a = int(b * s.k * SR) - wa; return a, int((b + l) * s.k * SR) - wa - a
        s._send = send
        dl = pingpong(send['dly'], s.dlyb * s.k) if send['dly'].any() else send['dly']; send['hall'] += dl * 0.25
        wet = {}
        for k, kind, dec, pre in (('hall', 'hall', s.halld, 24), ('plate', 'plate', s.plated, 14), ('room', 'room', 0.55, 4)):
            if send[k].any(): wet[k] = verb(hp(send[k], 160), kind, dec, pre, lo=220 if k != 'room' else 150)
        kd = 1 - duck(n, kt, 1.0, 25, 230, 0.8) if kt else np.zeros(n, np.float32)
        W = dl * (1 - 0.35 * kd)
        for k, x in wet.items(): W = W + x * (1 - (0.45 if k != 'room' else 0.1) * kd)
        # bus processing
        if B['drums'].any(): x = B['drums']; p = comp(x, -26, 6, 3, 90, 6); r = np.sqrt((x ** 2).mean() / max(1e-12, (p ** 2).mean())); B['drums'] = softclip(x * 0.8 + p * r * 0.35, 0, 0.9)
        if B['kick'].any(): B['kick'] = softclip(B['kick'], 0, 0.95)
        if B['lead'].any() and B['mus'].any():      # carve room for the lead in 900-5000 Hz
            l = lp(np.abs(bp(B['lead'], 900, 5000)).max(0)[None], 8, 1)[0]; a = np.clip(l / max(1e-6, np.quantile(l, 0.9)), 0, 1); bands = xover(B['mus'], (900, 5000)); B['mus'] = bands[0] + bands[1] * db(-s.buscfg.get('carve', 2.5) * a) + bands[2]
        B['wet'] = W
        for b, (amt, lim) in s.busmatch.items():
            if B[b].any(): d = role(b) - bands3(s.body(B[b])); f = THIRD; w = ((f >= (90 if b != 'bass' else 45)) & (f <= 14000)).astype(float); d = d - np.average(d, weights=w); d = np.where(w > 0, d, np.where(f < 100, d[np.argmax(w > 0)] * 0, d[len(w) - 1 - np.argmax(w[::-1] > 0)])); d = np.convolve(np.pad(d, 2, 'edge'), [0.1, 0.2, 0.4, 0.2, 0.1], 'valid'); B[b] = fir(B[b], match_fir(np.clip(d * amt, -lim, lim)))
        for b, g in s.busg.items(): B[b] = B[b] * db(cv(g) if isinstance(g, list) else g)
        for b, L in s.sweeps.items():
            for bus in (BUSES + ('wet',) if b == 'all' else ('mus', 'orch', 'lead', 'bass', 'wet') if b == 'tonal' else (b,)):
                for mode, pts, q in L: B[bus] = svf(B[bus], cv(pts, log=True), q, mode)
        for bus, kind, beat, beats, k in s.edits:
            a, m = rng(beat, beats); k = dict(k)
            if a < 0 or a + m > n: continue
            if 'cell' in k: k['cell'] = int(k['cell'] * s.k * SR)
            for b in (BUSES + ('wet',) if bus == 'all' else ('mus', 'orch', 'lead', 'bass', 'wet') if bus == 'tonal' else (bus,)):
                if B[b].any(): FX.EDITS[kind](B[b], a, m, **k)
        s.B = B; y = sum(B.values()); s.pre = y; y = s.master(y)
        if not quiet: print(f'[{s.name}] mixed {s.T:.0f}s of audio in {time.time() - t0:.0f}s', flush=True)
        return y
    def body(s, x): return x if getattr(s, 'win', None) else x[:, int(s.L * s.k * SR):int(s.E * s.k * SR)]
    def master(s, y):
        y = hp(y, 24, 2); y = mono_below(y, 110); lb = lufs(s.body(y)); y = y * db(-16 - lb)
        y = comp(y, -14, 1.8, 28, 160, 8); y = mbcomp(y, 0.32)
        if s.match: d = target_curve() - bands3(s.body(y)); d -= np.average(d, weights=tw()); s.tonal = d.copy(); d = np.convolve(np.pad(d, 2, 'edge'), [0.1, 0.2, 0.4, 0.2, 0.1], 'valid'); y = fir(y, match_fir(np.clip(d * s.match, -4.5, 4.5)))
        if s.tilt: y = eq(y, [('hs', 4500, s.tilt), ('ls', 160, -s.tilt * 0.5)])
        base = y; g = s.target - lufs(s.body(base)); 
        for _ in range(4):
            z = softclip(base * db(g), 0, db(-0.6)); z = limiter(z, -1.2); e = s.target - lufs(s.body(z)); g += e * 1.15
            if abs(e) < 0.12: break
        s.drive = g; return z
    def finish(s, y, ogg=True):
        """cut, crossfade the loop seam, append the sting, write files"""
        S = lambda b: int(round(b * s.k * SR)); L, E, X = S(s.L), S(s.E), S(s.X); a = y[:, :E + X].copy(); n = int(0.045 * SR); w = np.linspace(0, 1, n) ** 0.5; v = np.linspace(1, 0, n) ** 0.5
        a[:, E + X - n:E + X] = a[:, E + X - n:E + X] * v + y[:, L + X - n:L + X] * w; post = y[:, L + X:L + X + int(0.35 * SR)] * np.linspace(1, 0, int(0.35 * SR)); pad = np.zeros((2, int(0.4 * SR)), np.float32)
        b = y[:, S(s.S0) - int(0.02 * SR):].copy(); f = int(1.2 * SR); b[:, -f:] *= np.linspace(1, 0, f) ** 1.5; b[:, :200] *= np.linspace(0, 1, 200); z = np.concatenate([a, post, pad, b], 1).astype(np.float32); so = a.shape[1] + post.shape[1] + pad.shape[1] + int(0.02 * SR)
        meta = dict(name=s.name, title=s.title, bpm=s.bpm, bpb=s.bpb, key=s.key, loopStart=round((L + X) / SR, 5), loopEnd=round((E + X) / SR, 5), introBeats=s.L, loopBeats=s.E - s.L, sting=round(so / SR, 5), stingDur=round((z.shape[1] - so) / SR, 3), sections=[(b, nm) for b, nm in s.sections])
        sf.write(OUT + s.name + '.flac', z.T, SR, subtype='PCM_16'); json.dump(meta, open(OUT + s.name + '.json', 'w'), ensure_ascii=False)
        if ogg: os.system(f'ffmpeg -v error -y -i {OUT}{s.name}.flac -c:a libvorbis -q:a 5 {OUT}{s.name}.ogg')
        return z, meta
    def preview(s, y, path, loops=0):
        """what a listener should hear: intro + loop + ending"""
        S = lambda b: int(round(b * s.k * SR)); a = y[:, :S(s.E)]; b = y[:, S(s.S0):]; n = 300; a = a.copy(); a[:, -n:] *= np.linspace(1, 0, n); z = np.concatenate([a, b], 1); f = int(1.5 * SR); z[:, -f:] *= np.linspace(1, 0, f) ** 1.5; sf.write(path, z.T, SR, subtype='PCM_16'); return z
    def report(s, y):
        b = s.body(y); pk = todb(np.abs(y).max()); l = lufs(b); c = np.corrcoef(b[0], b[1])[0, 1]; cr = todb(np.quantile(np.abs(b), 0.9999)) - 10 * np.log10(np.mean(b ** 2)); print(f'  LUFS {l:.1f}  peak {pk:.1f}  crest {cr:.1f}  corr {c:.2f}  drive {s.drive:.1f}')
        secs = sorted(s.sections) + [(s.intro + s.loop, 'end')]; bar = s.bpb * s.k
        print('  sections:', ' | '.join(f'{nm}@{a}({a * bar:.0f}s) {lufs(y[:, int(a * bar * SR):int(b2 * bar * SR)]):.1f}' for (a, nm), (b2, _) in zip(secs, secs[1:])))
        if s.match: names = [25, 31, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000]; print('  target-mix (dB):', ' '.join(f'{f}:{v:+.0f}' for f, v in zip(names, s.tonal) if 40 <= f <= 16000))
        print('  stem level (LUFS while playing):', ' '.join(f'{k}:{v:.0f}' for k, v in s.lev.items()))
        if s.bandtab:
            tot = sum(s.bandtab.values()); print('  who fills each band:', ' | '.join(f'{nm} ' + ' '.join(f'{k}{100 * p[i] / tot[i]:.0f}' for k, p in sorted(s.bandtab.items(), key=lambda q: -q[1][i])[:5]) for i, nm in enumerate(BN)))
    def midi(s, path=None):
        """companion MIDI: tempo, LOOP marker, drums on channel 10, named melodic tracks (fallback synth), ACCENT (one note per beat, velocity = how strong the music hits there), ENERGY (one note per bar), VOTE_* markers"""
        import mido
        m = mido.MidiFile(ticks_per_beat=480); a = mido.MidiTrack(); m.tracks.append(a); a.append(mido.MetaMessage('track_name', name=s.name)); a.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(s.bpm))); a.append(mido.MetaMessage('marker', text='LOOP', time=int(s.L * 480))); a.append(mido.MetaMessage('end_of_track', time=int((s.E - s.L) * 480)))
        def put(name, ch, ev):
            t = mido.MidiTrack(); m.tracks.append(t); t.append(mido.MetaMessage('track_name', name=name)); ev.sort(key=lambda e: (e[0], e[1])); last = 0
            for tk, on, p, v in ev: t.append(mido.Message('note_on' if on else 'note_off', channel=ch, note=int(np.clip(p, 0, 127)), velocity=v, time=tk - last)); last = tk
        dr = []
        for nm in s.order:
            c = s.tr[nm]; gm = c.get('gm'); ns = [n for n in c['notes'] if n[0] < s.E - 1e-6]
            if gm: dr += [(n[0], gm, n[3]) for n in ns]; continue
            if not c.get('mid') or not ns: continue
            longish = np.median([n[1] for n in ns]) > 1.4; ch = {'bass': 1, 'lead': 3}.get(c['bus'], 2 if longish else 0); ev = []; off = getattr(c['inst'], 'tr', 0) + c.get('midtr', 0)
            for b, d, p, v, o in ns: ev += [(int(b * 480), 1, p + off, max(1, int(v * 110))), (max(int(b * 480) + 20, int(min(b + d, s.E) * 480) - 4), 0, p + off, 0)]
            put(c['mid'] if isinstance(c['mid'], str) else nm, ch, ev)
        put('DRUMS', 9, [e for b, p, v in dr for e in ((int(b * 480), 1, p, max(1, min(127, int(v * 120)))), (int(b * 480) + 60, 0, p, 0))])
        w = s.accents(dr); put('ACCENT', 14, [e for i, x in enumerate(w) for e in ((i * 480, 1, 60, 1 + int(126 * x)), (i * 480 + 120, 0, 60, 0))])
        en = s.energy(dr); put('ENERGY', 15, [e for i, x in enumerate(en) for e in ((i * s.bpb * 480, 1, 60, 1 + int(126 * x)), (i * s.bpb * 480 + 120, 0, 60, 0))])
        for nm, bar in s.votes.items(): put(nm, 13, [(int(bar * s.bpb * 480), 1, 72, 40), (int(bar * s.bpb * 480) + 240, 0, 72, 0)])
        m.save(path or OUT + s.name + '.mid')
    def accents(s, dr=None):
        """0..1 per beat: drums + melody onsets + chord hits, so the attack chart follows what is actually being played"""
        if dr is None: dr = [(n[0], s.tr[nm]['gm'], n[3]) for nm in s.order if s.tr[nm].get('gm') for n in s.tr[nm]['notes'] if n[0] < s.E - 1e-6]
        W = {36: 1.0, 35: 1.0, 38: .92, 40: .92, 39: .8, 37: .5, 49: .95, 57: .95, 52: .8, 55: .7, 51: .35, 41: .7, 43: .7, 45: .65, 47: .65, 48: .6, 50: .6, 46: .3, 42: .15, 44: .15}
        n = int(round(s.E)); D = np.zeros(n); B = {k: np.zeros(n) for k in ('lead', 'orch', 'mus', 'bass')}; near = lambda t: (int(round(t)), abs(t - round(t)))
        for t, g, v in dr:
            i, d = near(t)
            if d < 0.07 and 0 <= i < n: D[i] = max(D[i], W.get(g, .4) * min(1.1, v))
        for nm in s.order:
            c = s.tr[nm]; b = c['bus']
            if b not in B or c.get('gm'): continue
            for t, d, p, v, o in c['notes']:
                i, e = near(t)
                if e < 0.07 and 0 <= i < n: B[b][i] = max(B[b][i], min(1.1, v) * (0.72 + 0.14 * min(2, d)) * db(min(0, c['g'] + 2)))
        w = 0.55 * D + 0.55 * B['lead'] + 0.30 * B['orch'] + 0.20 * B['mus'] + 0.14 * B['bass']
        for b, _ in s.sections:
            if 0 <= b * s.bpb < n: w[int(b * s.bpb)] += 0.35
        return np.clip(w / max(1e-6, np.quantile(w, 0.97)), 0, 1)
    def energy(s, dr=None):
        """0..1 per bar: how busy and loud the arrangement is (from the rendered mix when there is one, otherwise from the score)"""
        n = int(round(s.E / s.bpb)); y = getattr(s, '_mixed', None); p = OUT + s.name + '.flac'
        if y is None and os.path.exists(p): y = sf.read(p, dtype='float32')[0].T
        if y is None: return np.full(n, .6)
        x = hp(y, 60, 2); bar = s.bpb * s.k; r = np.array([10 * np.log10(np.mean(x[:, int(i * bar * SR):int((i + 1) * bar * SR)] ** 2) + 1e-9) for i in range(n)])
        t = np.array([max(0, sum(1 for b, g, v in dr if g in (36, 35, 38, 40, 39) and i * s.bpb <= b < (i + 1) * s.bpb)) for i in range(n)], float); t = np.minimum(1, t / max(1, np.quantile(t, .8)))
        q = np.clip((r - (np.quantile(r, .9) - 9)) / 9, 0, 1); e = 0.6 * q + 0.4 * t; e = np.convolve(np.pad(e, 1, 'edge'), [.2, .6, .2], 'valid'); return np.clip(e, 0, 1)
_tc = None
ROLE = {'orch': [(90, -4), (125, -1), (250, 0), (500, 0), (1000, -1), (2000, -2), (3150, -2.5), (4000, -3.5), (6300, -5.5), (8000, -7), (10000, -9), (14000, -13)],
        'lead': [(90, -14), (160, -8), (250, -3), (400, 0), (1000, 1), (2000, 1.5), (3150, 1), (4000, 0), (6300, -3), (8000, -4.5), (10000, -6), (14000, -10)],
        'mus': [(90, -10), (160, -4), (250, -1), (500, 0), (1000, 0), (2000, -0.5), (3150, -1), (4000, -1.5), (6300, -3), (8000, -4), (10000, -5.5), (14000, -9)]}
def role(b): p = ROLE[b]; return np.interp(np.log(THIRD), np.log([a for a, _ in p]), [v for _, v in p])
def tw(): f = THIRD; return np.where((f >= 45) & (f <= 14000), 1.0, 0.0)
def target_curve():
    """average long-term 1/3-octave balance measured on finished commercial masters (numbers only), smoothed"""
    global _tc
    if _tc is None: _tc = np.array(json.load(open('/home/claude/studio/eng/target.json')))
    return _tc
