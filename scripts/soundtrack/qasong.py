"""numbers a listener would notice: loop seam, beat alignment, loudness by section, clicks, ending"""
import sys, json, os, subprocess, numpy as np
sys.path.insert(0, '/home/claude/studio/eng')
from mix import lufs, loud_curve, SR
O = '/home/claude/studio/out/'
def dec(p): r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout; return np.frombuffer(r, np.float32).reshape(-1, 2).T.copy()
def env(x, hop=64):
    from scipy.signal import stft
    m = x.mean(0); f, t, Z = stft(m, SR, nperseg=512, noverlap=512 - hop, boundary=None, padded=False); S = np.log1p(200 * np.abs(Z)); d = np.maximum(0, np.diff(S, axis=1)).sum(0); return d - np.convolve(d, np.ones(101) / 101, 'same'), hop / SR, 256 / SR
def main(n):
    j = json.load(open(O + n + '.json')); y = dec(O + n + '.ogg'); T = y.shape[1] / SR; a, b = int(round(j['loopStart'] * SR)), int(round(j['loopEnd'] * SR)); k = 60 / j['bpm']; E = (j['introBeats'] + j['loopBeats']) * k
    w = int(.006 * SR); u, v = y[:, b - w:b], y[:, a - w:a]; seam = float(np.sqrt(((u - v) ** 2).mean()) / (np.sqrt((v ** 2).mean()) + 1e-6)); jump = float(np.abs(y[:, a] - y[:, b - 1]).max()); typ = float(np.quantile(np.abs(np.diff(y[:, a - 2000:a + 2000])), .995))
    e, h, off = env(y[:, :int(E * SR)]); t = np.arange(len(e)) * h + off; g = np.arange(int(E / k)) * k; lags = np.arange(-.06, .0601, .002); s = [np.interp(g + l, t, e).mean() for l in lags]; q = np.argsort(s)[::-1]; best = lags[q[0]]
    dj = np.abs(np.diff(y, axis=1)).max(0); clip = int((np.abs(y) > 1.0).sum()); tail = float(np.abs(y[:, -200:]).max()); st = y[:, int(j['sting'] * SR):]; pre = float(np.sqrt((y[:, int((j['sting'] - .15) * SR):int((j['sting'] - .03) * SR)] ** 2).mean()))
    print(f"{n:9s} {T:6.1f}s loop {lufs(y[:, a:b]):6.1f} LUFS  sting {lufs(st):6.1f}  seam diff {seam:.3f} jump {jump:.3f}/{typ:.3f}  beat lag {1000 * best:+.0f} ms  over {clip}  max step {dj.max():.2f}  tail {tail:.4f} gap {pre:.5f}  {os.path.getsize(O + n + '.ogg') / 1e6:.1f} MB")
for n in sys.argv[1:]: main(n)
