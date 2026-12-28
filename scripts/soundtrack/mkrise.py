"""music/fx_rise.ogg: 4 s of rising air (noise sweep + reversed cymbal), no pitch, so it fits every key; its end is lined up with the landing"""
import sys, os; sys.path.insert(0, '/home/claude/studio/eng')
import numpy as np, soundfile as sf, fx
from dsp import *
d = 4.0; a = fx.sweep_up(d, 60, 1) * .55; b = fx.sweep_up(d, 60, 1, seed=9)[:, :a.shape[1]]; b = svf(b, 5200, .8, 'hp') * .5; c = fx.rev_cym(2.4, 60, 1); y = a + b; n = c.shape[1]; y[:, -n:] += c * .5; u = np.linspace(0, 1, y.shape[1]); y = y * (.15 + .85 * u ** 1.3); y = width(y, 1.2) if 'width' in globals() else y
y = y / np.abs(y).max() * .42; k = int(.004 * SR); y[:, -k:] *= np.linspace(1, 0, k); sf.write('/tmp/rise.wav', y.T, SR); os.system('ffmpeg -v error -y -i /tmp/rise.wav -c:a libvorbis -q:a 4 /home/claude/studio/out/fx_rise.ogg'); print(y.shape[1] / SR, os.path.getsize('/home/claude/studio/out/fx_rise.ogg'))
