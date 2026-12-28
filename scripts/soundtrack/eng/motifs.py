"""Recurring themes of the story, written in C minor (tonic = c5); m(NAME, 'F#') transposes to the nearest register."""
from score import *
_M = {
 'HERO':   ("c5/4. g/8 f/4 eb | d/4. eb/8 bb4/2 |", .85),                                      # a question; the second half is missing
 'HERO4':  ("c5/4. g/8 f/4 eb | d/4. eb/8 bb4/4 r | c5/4. g/8 bb/4 ab | g/4. f/8 d/2 |", .85),
 'FRAG':   ("g5/4. c/8 d/4 eb | f/4. eb/8 ab/4 r/4 |", .75),                                   # its mirror image, breaks off early
 'D302':   ("c5/4 eb/8 f g/4 f/8 eb | f/4 eb/8 c bb4/2 | c5/4 eb/8 f g/4 bb | g/2. r/4 | ab/4 g/8 f g/4 eb | f/4 eb/8 c bb4/4 c5 | eb/4 f/8 eb c/4 bb4 | c5/1 |", .8),   # a worker's small tune
 'COMPANY':("c4/16 c db c g c gb c c c db c g gb eb db |", .85),                              # cold machine figure
 'REDLINE':("g4/2.~ g4/16 ab bb c5 | d/4 c/16 bb4 ab g r/2 |", .88),
 'FERRY':  ("eb5/2 d/4 | c/4 d/8 eb g/4 | g/2 f/4 | eb/2. |", .85),
 'RULE':   ("c3/1 | ab2/1 | f2/1 | g2/1 |", .85)}
def m(name, key='C', octv=0, vel=None, **k):
    s, v = _M[name]; pc = PC[key[0].lower()] + (1 if '#' in key else -1 if key[1:2] == 'b' else 0); d = (pc + 6) % 12 - 6; o = dict(octv=5, vel=vel or v)
    if name == 'FERRY': o['bpb'] = 3
    return trans(seq(s, **o), d + 12 * octv)
