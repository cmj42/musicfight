"""Headless plugin helpers: JUCE state packing, Surge XT .fxp loading, sfizz SFZ loading."""
import os, re, struct, warnings
import numpy as np
from pedalboard import load_plugin
V = '/home/claude/studio/vst/'
_T = '.ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+'
_I = {c: i for i, c in enumerate(_T)}

def jb64_dec(s):
    n, d = s.split('.', 1); n = int(n)
    bits = np.zeros(len(d) * 6, np.uint8)
    v = np.array([_I[c] for c in d], np.uint8)
    for b in range(6): bits[b::6] = (v >> b) & 1
    return np.packbits(bits[:n * 8], bitorder='little').tobytes()

def jb64_enc(b):
    bits = np.unpackbits(np.frombuffer(b, np.uint8), bitorder='little')
    pad = (-len(bits)) % 6
    bits = np.concatenate([bits, np.zeros(pad, np.uint8)]).reshape(-1, 6)
    v = (bits * (1 << np.arange(6))).sum(1)
    return f'{len(b)}.' + ''.join(_T[i] for i in v)

def get_component(p):
    s = p.raw_state.decode('latin1')
    m = re.search(r'<IComponent>(.*?)</IComponent>', s, re.S)
    return jb64_dec(m.group(1)) if m else b''

def set_component(p, data):
    xml = f'<?xml version="1.0" encoding="UTF-8"?> <VST3PluginState><IComponent>{jb64_enc(data)}</IComponent></VST3PluginState>'.encode('latin1') + b'\x00'
    p.raw_state = b'VC2!' + struct.pack('<I', len(xml) - 1) + xml

def fxp_chunk(path):
    d = open(path, 'rb').read()
    assert d[:4] == b'CcnK' and d[8:12] == b'FPCh', path
    n = struct.unpack('>I', d[56:60])[0]
    return d[60:60 + n]

def load_surge(fxp):
    from mido import Message
    p = load_plugin(V + 'Surge XT.vst3')
    set_component(p, fxp_chunk(fxp))
    for _ in range(3):                       # the patch is swapped in on the audio thread
        p([Message('note_on', note=60, velocity=1, time=0.0), Message('note_off', note=60, time=0.01)], duration=0.2, sample_rate=44100, num_channels=2, reset=False)
    return p

def load_sfz(path, voices=256):
    q = load_plugin(V + 'sfizz.vst3', plugin_name='sfizz')
    c = get_component(q)
    b = os.path.abspath(path).encode('utf8') + b'\x00'
    rest = c[8 + 4 + 1:]
    rest = rest[:4] + struct.pack('<I', voices) + rest[8:]
    set_component(q, c[:8] + struct.pack('<I', len(b)) + b + rest)
    return q
