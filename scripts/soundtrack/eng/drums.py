"""Drum writing helpers: a Song gets its kit tracks once, then patterns are strings per lane."""
from bank import *
from score import *
from mix import Song
GM = {'k': 36, 's': 38, 'c': 39, 'h': 42, 'o': 46, 'cr': 49, 'rd': 51, 'g': 37, 'th': 48, 'tm': 45, 'tl': 41, 'p1': 60, 'p2': 63, 'p3': 75, 'im': 57, 'br': 56}
def kitset(S, k='k_dnb', s='s_dnb', h='h_c', o='h_o', c='clap', cr='crash', rd='ride', g='s_ghost', th='t_rock_h', tm='t_rock_m', tl='t_lo', p1=None, p2=None, p3=None, gains={}, room=-16):
    G = dict(k=0, s=-1.5, c=-6, h=-13, o=-12, cr=-9, rd=-13, g=-12, th=-5, tm=-5, tl=-4, p1=-9, p2=-9, p3=-9); G.update(gains)
    def t(n, smp, bus, pan=0, **kw):
        if smp: S.t(n, K(smp), bus, G[n], norm='peak', gm=GM[n], pan=pan, duck=0, **kw)
    t('k', k, 'kick', sc=True); t('s', s, 'drums', room=room + 2, plate=-22); t('c', c, 'drums', room=room, plate=-20); t('g', g, 'drums', 0.05); t('h', h, 'drums', 0.12); t('o', o, 'drums', -0.12); t('cr', cr, 'drums', -0.15, hall=-20); t('rd', rd, 'drums', 0.22)
    t('th', th, 'drums', 0.3, room=room); t('tm', tm, 'drums', 0.0, room=room); t('tl', tl, 'drums', -0.3, room=room); t('p1', p1, 'drums', -0.35, room=room); t('p2', p2, 'drums', 0.35, room=room); t('p3', p3, 'drums', 0.2, room=room)
def beat(S, bar, bars, step=0.25, vel=0.85, **lanes):
    """lanes: name='x...' strings (any length, repeated) ; bars can mix with '/' for alternate bars"""
    for n, p in lanes.items():
        P = p.replace(' ', '').replace('|', ''); L = len(P) * step; R = int(round(bars * S.bpb / L)); assert R >= 1 and abs(R * L - bars * S.bpb) < 1e-6, (n, len(P), bars)
        S.add(n, grid(P, step, bars=R, vel=vel), bar)
def fill(S, bar, frm, step=0.25, clear=('k', 's', 'h', 'o', 'c', 'g', 'rd'), vel=0.9, **lanes):
    """replace the drums of one bar from step `frm` on"""
    a = bar * S.bpb + frm * step; b = (bar + 1) * S.bpb
    for n in clear:
        if n in S.tr: S.tr[n]['notes'] = [x for x in S.tr[n]['notes'] if not (a - 1e-6 <= x[0] < b - 1e-6)]
    for n, p in lanes.items(): S.add(n, shift(grid(p.replace(' ', ''), step, vel=vel), frm * step), bar)
def fxset(S, g=0):
    S.t('riser', FX.Fx(FX.riser), 'fx', -8 + g, norm='peak', hall=-14, plate=-14, duck=0); S.t('up', FX.Fx(FX.sweep_up), 'fx', -13 + g, norm='peak', hall=-16); S.t('down', FX.Fx(FX.sweep_down), 'fx', -11 + g, norm='peak', hall=-14, duck=0.4)
    S.t('imp', FX.Fx(FX.impact), 'fx', -4 + g, norm='peak', hall=-14, gm=57); S.t('boom', FX.Fx(FX.boom), 'fx', -5 + g, norm='peak'); S.t('rev', FX.Fx(FX.rev_cym), 'fx', -10 + g, norm='peak', hall=-18); S.t('swell', FX.Fx(FX.swell_cym), 'fx', -11 + g, norm='peak', hall=-16); S.t('fall', FX.Fx(FX.drop_down), 'fx', -12 + g, norm='peak', plate=-12, dly=-12); S.t('subd', FX.Fx(FX.sub_drop), 'fx', -7 + g, norm='peak')
import fx as FX
def fxat(S, name, bar, beats, p=60, v=1.0, end=False):
    """end=True: effect ends at `bar`"""
    S.add(name, [N(-beats if end else 0, beats, p, v)], bar)
def vib(notes, depth=0.35, rate=5.6, delay=0.3, bpm=150, minlen=0.55, slide=None):
    """pitch-wheel vibrato (semitones) for notes longer than minlen seconds: list for Song.bend"""
    k = 60 / bpm; out = []; import math
    for b, d, p, v, o in sorted(notes):
        L = d * k; out.append((b, 0.0))
        if L < minlen: continue
        t = delay * 0.6
        while t < L - 0.02:
            on = min(1, max(0, (t - delay * 0.6) / 0.3)); out.append((b + t / k, depth * on * math.sin(2 * math.pi * rate * (t - delay * 0.6)))); t += 0.011
        out.append((b + d - 0.004 / k, 0.0))
    return out
