"""round 6: per-song settings for eng/war.py (which light instruments are re-voiced, which layers are added)."""
from bank import *
SS = lambda n, cut=5200: supersaw(15, cut, 7, .2, noi=0, name=n)
MB = lambda n, cut=620, drive=12: midbass(cut, .4, .1, drive, 9, name=n, sus=.45)
PL = lambda n, cut=560: pluck(10, cut, .5, .1, .2, drive=6, name=n)
POLY = lambda: Surge('Polysynths/Megasynth 2'); MOOG = lambda: Surge('Polysynths/Polymoog')
CFG = dict(
    p0=dict(on=dict(choir=False), dg=dict(gtr=-2, taiko=-1)),                       # the first fight: tense, not yet full weight
    p1=dict(), p2=dict(), p3=dict(), p4=dict(),
    c1_1=dict(swap=dict(slap=(MB('slapmb', 700), -3, dict(norm='rms')), clv=(PL('clvp'), -2), ep=(SS('ssep', 4200), -4)), mute=('talk',), gain=dict(br=1)),
    c1_2=dict(), c1_3=dict(), c1_boss=dict(), c1_self=dict(),
    c2_1=dict(swap=dict(kal=(PL('kalp', 900), -1), gtr=(PL('mrbp', 520), -1), ub=(MB('ubmb', 560), -2, dict(norm='rms'))), mute=('ep',), gain=dict(flt=-4, harp=-2, cg=-2, cm=-2), theme=['flt', 'kal'], own=dict(gtr=())),
    c2_2=dict(),
    c2_3=dict(swap=dict(acc=(POLY(), -2), pz=(STAC, -1), ub=(MB('ubmb2', 600), -3, dict(norm='rms')), cl=(MOOG(), -2)), mute=('xy',), theme=['acc']),
    c2_boss=dict(dg=dict(gtr=-1)),
    c2_self=dict(),
    c3_1=dict(),
    c3_2=dict(scale=(0, 1, 4, 5, 7, 8, 10), swap=dict(acc=(SS('ssacc'), -4), tba=(MB('tbmb', 640), -2, dict(norm='rms')), cl=(POLY(), -2)), mute=('xy', 'ub'), gain=dict(cow=-5, bon=1), theme=['tpt']),
    c3_3=dict(on=dict(gtr=False, arp=False)),                                       # already a guitar piece
    c3_self=dict(), c3_escape=dict(),
    c4_1=dict(swap=dict(ep=(SS('ssep4', 4200), -4))),
    c4_2a=dict(xf=dict(tr=-3, minor=True, key='Am'), on=dict(choir=False)),      # the calibration half was in C major: now A minor like the second half
    c4_2b=dict(),
    c4_3=dict(),
    c4_self=dict(swap=dict(acc=(ORGAN, -3), tba=(MB('tbmb4', 600), -2, dict(norm='rms'))), gain=dict(xy=-4, cal=-1)),
    c4_boss=dict(),
    title=dict(off=True),
)
CAP = dict(p0=32, p1=32, p2=32, p3=48, c1_1=32, c1_2=32, c1_3=36, c1_boss=52, c1_self=32, c2_1=32, c2_2=32, c2_3=32, c2_boss=68, c2_self=36, c3_1=40, c3_2=32, c3_3=36, c3_self=36, c4_1=32, c4_self=32, c4_boss=44)
for k, v in CAP.items(): CFG[k].setdefault('cap', v)          # full weight (power chords, choir, horns on the theme) is kept for the climax
