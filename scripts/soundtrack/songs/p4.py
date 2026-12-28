"""p4 逃出内网 — 四十五秒. Artcore: piano, strings, drum & bass. 32 bars = the whole run; lifts a minor third where the gate appears."""
from drums import *
from mel import *
def build():
    S = Song('p4', 172, 0, 32, key='Fm', sting=5, title='四十五秒', hall=2.3, plate=1.2, dly=0.75, target=-10.2)
    kitset(S, k='k_dnb', s='s_dnb', h='h_c2', o='h_o', rd='ride', p1='tamb', gains=dict(h=-11.5, g=-12, rd=-12, cr=-8.5, o=-11, p1=-12, k=-1, s=-2.5)); fxset(S)
    S.tr['s']['eq'] = [('peak', 205, -3, 1.2)]; S.t('bk', K('k_rock'), 'drums', -7, norm='peak', duck=0, room=-14); S.t('bs', K('s_rock'), 'drums', -7, norm='peak', duck=0, room=-12); S.t('bh', K('h_rock'), 'drums', -17, norm='peak', duck=0, pan=0.25)
    PEQ = [('hp', 150), ('peak', 240, -4.5, 0.8), ('peak', 3000, 3, 0.7), ('hs', 6500, 5)]
    S.t('pno', PIANO, 'lead', 1.5, eq=PEQ, comp=3, hall=-16, room=-14, duck=0.12, width=1.15, mid='LEAD')
    S.t('pno2', PIANO, 'mus', -4.5, eq=[('hp', 120), ('peak', 260, -4, 0.8), ('hs', 5000, 4)], comp=2.5, hall=-14, duck=0.35, width=1.3)
    S.t('ld', Layer((Surge('Damon Armani/Leads/Attacky'), 0), (Surge('Polysynths/Polymoog'), -4)), 'lead', -3.5, eq=[('hp', 260), ('peak', 3000, 1.5, 0.8)], plate=-13, dly=-15, duck=0.3, dec=0.25)
    S.t('vln', VLEG, 'orch', -1, eq=[('hp', 230), ('hs', 5000, 4)], hall=-9, width=1.2, duck=0.15); S.t('vc', CELLI, 'orch', -5, eq=[('hp', 90)], hall=-10, pan=-0.15)
    S.t('stac', STAC, 'orch', -2.5, eq=[('hp', 150), ('peak', 280, -2, 0.8), ('hs', 4200, 5)], comp=2.5, hall=-12, room=-12, duck=0.25, width=1.2)
    S.t('ss', supersaw(19, 9500, 7, 0.35, noi=0.05), 'mus', -5, eq=[('hp', 220), ('peak', 450, -2, 0.8)], plate=-16, duck=0.75, width=1.25)
    S.t('arp', pluck(12, 700, 0.4, 0.12, 0.22), 'mus', -8, eq=[('hp', 350)], plate=-14, dly=-10, duck=0.45, apan=(3.0, 0.45))
    S.t('gls', GLASS, 'mus', -9, eq=[('hp', 400)], hall=-8, dly=-10, duck=0.2)
    S.t('reese', reese(12, 800, 0.31, 8), 'bass', -7, eq=[('hp', 95), ('peak', 230, -3.5, 0.9), ('peak', 1600, 3, 0.8), ('lp', 7000)], norm='rms', duck=0.7, rel=130, width=1.1); S.t('sub', sub(4), 'bass', 2.5, norm='rms', eq=[('lp', 190)], mono=True, duck=0.8, rel=130)
    S.t('vox', Voice('f8', seed=1), 'orch', -2.5, eq=[('hp', 260), ('peak', 900, -2, 0.8), ('peak', 3000, 2, 0.8)], hall=-9, dly=-18, duck=0.1)
    # ------------------------------------------------ harmony
    I = prog('Fm9 | Dbmaj7 | Bbm9 | C7b9'); A = prog('Dbmaj7 | Eb6 | Cm7 | Fm9 | Dbmaj7 | Eb | Abmaj7 | C7b9'); B1 = prog('Bbm9 | Cm7 | Dbmaj9 | Eb7sus4 Edim7'); B = prog('Fm9 | C7/E | Eb6 | Bb/D | Dbmaj7 | Ab/C | Bbm7 | Eb7')
    fm = scale('F', 'min', 24, 108); fh = scale('F', 'hm', 24, 108); up3 = lambda ns: trans(ns, 3)
    # ------------------------------------------------ tunes
    M = seq("""f5/4. c6/8 bb/4 ab/4 | g/4. ab/8 eb/4 g/8 ab | bb/4. g/8 eb6/4 d/8 c | c/4. bb5/8 ab/4 g/8 ab |
               f5/4. c6/8 eb/4 db/8 c | bb5/4. c6/8 g5/4 bb/8 c6 | c6/4 eb/8 c ab5/4 bb/8 c6 | e6/4. db/8 c/4 r/4 |""", octv=5, vel=0.84)
    T = seq("""c6/2. bb5/8 c6 | bb5/4 g e/2 | bb5/2. ab/8 bb | ab/4 f d/2 | ab5/2. bb/8 c6 | c6/4 eb ab/4. g/8 | f/2 db/4 bb5 | g5/4 bb db6 eb |""", octv=5, vel=0.85, gate=1.0)
    ln = [line('f5 ab g ab f g ab bb'), line('e5 g f g e f g bb'), line('eb5 g f g eb f g ab'), line('d5 f eb f d f g ab'), line('db5 f eb f db f ab bb'), line('c5 eb db eb c eb ab bb')]; pd = ['c6', 'c6', 'bb5', 'bb5', 'c6', 'c6']
    toc = [x for i, l in enumerate(ln) for x in pedal(l, P(pd[i]), at=i * 4)] + seq("db6/16 bb5 f db f bb db6 f db bb5 f bb db6 f bb f | eb6/16 bb5 g eb g bb db6 eb g eb db bb5", at=24, octv=5, vel=0.8, gate=0.9, bpb=4)[:28]
    toc = [n for n in toc if n[0] < 31 - 1e-6] + run(31, 1, P('eb5'), P('b6'), scale('Ab', 'mix', 40, 108), 0.125)
    # ------------------------------------------------ 0-3: the count starts
    S.sec(0, '起跑'); H = seq("f5/4. c6/8 bb/4 ab | g/4. ab/8 eb/2 | f/4. c6/8 bb/4 ab | g/4 e/4 db6/8 c bb5 g |", octv=5, vel=0.86)
    S.add('pno', pianoize(H, I), 0); S.add('pno2', arp(I, '0 1 2 3 4 5 4 3 2 3 4 5 6 5 4 2', 0.25, 41, 0.62, 0.95, 'X...x...')); S.add('stac', cresc(ostinato(I, '0 1 2 1', 53) + [N(b + i * 0.5, 0.3, 41 + (c['bass'] - 41) % 12 - 0, 0.75) for b, d, c in I for i in range(8)], 0, 16, 0.6, 1.0))
    S.add('gls', shift(seq("r/2. c6/8 f | r/2 g/8 eb c bb5 | r/2. f6/8 ab | r/4 g/4 r/2 |", octv=6, vel=0.7), 0)); beat(S, 0, 2, h='x.xox.xox.xox.xo', k='X...x...x...x...'); beat(S, 2, 1, h='xoxoxoxoxoxoxoxo', k='X...x...x...x...'); S.add('s', roll(0, 3.5, 0.25, 0.125, 0.3, 0.85), 3); beat(S, 2, 1, s='x...x...x.x.x.x.', vel=0.5); beat(S, 3, 1, k='x.x.x.x.x.x.....', h='xxxxxxxxxxxx....')
    fxat(S, 'riser', 4, 8, 65, 1, True); fxat(S, 'rev', 4, 2.5, 60, 1, True); fxat(S, 'imp', 0, 3); S.add('sub', [N(0, 7.5, 29, .8), N(8, 3.5, 34, .8), N(12, 3, 36, .85)]); S.add('cr', [N(0, 1, 60, 1)])
    S.edit('tonal', 'gate', 15, 0.75, cell=0.125, pat='x.x.x.'); S.edit('all', 'mute', 15.75, 0.25)
    # ------------------------------------------------ drums for the drops
    def drop(bar, n, hard=False):
        for b in range(bar, bar + n, 2):
            beat(S, b, 2, k='X.........X..... X..x......X.....', s='....X.......X... ....X.......X...', g='.......x.x....x. ..x....x.x...x.x', h='x.xox.xox.xox.xo', o='..............x. ..x.............' if not hard else '..x...x...x...x.')
            beat(S, b, 2, bk='x.....x...x..... x..x......x.x...', bs='....x..o.o..x... ....x..o.o..x..o', bh='x.x.x.x.x.x.x.x.')
            if hard: beat(S, b, 2, rd='x...x...x...x...', p1='..x...x...x...x.')
        S.add('cr', [N(0, 1, 60, 1)], bar); fxat(S, 'imp', bar, 3, v=0.8); fxat(S, 'down', bar, 4)
    def bassy(pr, bar, tr=0):
        S.add('sub', trans(bassline(pr, 'R--.--R-R-.R--R-', 0.25, 29, 0.85), tr), bar); S.add('reese', trans([N(b, d * 0.97, 41 + (c['bass'] - 41) % 12, 0.8) for b, d, c in pr], tr), bar)
    # ------------------------------------------------ 4-11: the hook
    S.sec(4, '主题'); drop(4, 8); bassy(A, 4); S.add('pno', pianoize(M, A), 4); S.add('pno', run(30.5, 1.5, P('c5'), P('f6'), fh, 0.125), 4); S.add('ld', trans(M, 0), 4); S.add('ld', run(31, 1, P('c5'), P('f6'), fh, 0.125), 4)
    S.add('stac', ostinato(A, '0 2 1 2 3 2 1 2', 55, 0.25, 0.7), 4); S.add('ss', stabs(A, 'X..x..x.X..x..x.', 0.25, 56, 78, 4, 0.72, 0.8), 4); S.add('arp', arp(A, '0 2 4 1 3 5 2 4', 0.25, 72, 0.6), 4); S.add('pno2', arp(A, '0 2 4 5 4 2', 0.5, 37, 0.7, 1.0, 'X..'), 4)
    S.add('gls', seq("r/1 | r/2 bb6/8 ab g eb | r/1 | r/2 c7/8 ab6 f c | r/1 | r/2 g6/8 bb eb7 bb6 | r/1 | r/1 |", octv=6, vel=0.68), 4)
    fill(S, 7, 10, s='x.xx.x', tm='..x...', tl='....x.', k='x..x..'); fill(S, 11, 8, s='x.x.xxxx', th='x..x....', tm='..x..x..', tl='....x.x.', k='x..x..x.'); fxat(S, 'rev', 8, 1.5, end=True); S.add('cr', [N(0, 1, 60, .8)], 8)
    # ------------------------------------------------ 12-15: air
    S.sec(12, '悬空'); U = seq("f5/4. g/8 ab/4 bb | c6/2 g5/4 ab/8 bb | ab/4. bb/8 c6/4 f | eb6/4. db/8 bb5/4 g |", octv=5, vel=0.8, gate=1.0); S.add('vox', legato(U), 12); S.add('vln', legato(trans(U, 0)), 12); S.add('vc', [N(b, d, 41 + (c['bass'] - 41) % 12, 0.75) for b, d, c in B1], 12)
    S.add('pno2', arp(B1, '0 2 4 6 7 6 4 2 1 3 5 7 8 7 5 3', 0.25, 41, 0.66, 1.0, 'X...x...'), 12); S.add('pno', seq("r/2 c6/8 f ab f | r/2 bb/8 g eb c | r/2 c6/8 eb f ab | bb6/8 ab g eb g/16 bb db7 bb6 e g bb db7 |", octv=6, vel=0.72), 12); S.add('sub', [N(b, d * .95, 29 + (c['bass'] - 29) % 12, 0.7) for b, d, c in B1], 12); S.add('ss', cresc(pads(B1, 55, 77, 4, 0.7), 0, 16, 0.35, 1.0), 12)
    beat(S, 12, 2, k='X.........x.....', h='..x...x...x...x.', rd='x...x...x...x...', vel=0.7); beat(S, 14, 1, k='x...x...x...x...', h='x.x.x.x.x.x.x.x.', vel=0.75); S.add('s', roll(0, 7, 0.5, 0.125, 0.25, 0.9), 14); S.add('k', grid('x.x.x.x.........', 0.25), 15); fxat(S, 'riser', 16, 8, 68, 1, True); fxat(S, 'swell', 16, 4, end=True); fxat(S, 'imp', 12, 3, v=0.6); S.add('cr', [N(0, 1, 60, .8)], 12)
    S.edit('all', 'mute', 63.5, 0.5)
    # ------------------------------------------------ 16-23: toccata over a falling bass
    S.sec(16, '追逐'); drop(16, 8, True); S.add('pno', toc, 16); S.add('ld', velo(cut(toc, 24, 32), 0.9), 16); S.add('vln', legato(T), 16); S.add('vln', legato(trans(cut(T, 0, 32), -12)), 16); S.add('vox', legato(cut(T, 16, 32)), 16); S.add('vc', [N(b, d, 41 + (c['bass'] - 41) % 12, 0.8) for b, d, c in B], 16)
    S.add('sub', bassline(B, 'R-R.R-R-R.R-R-R-', 0.25, 29, 0.85), 16); S.add('reese', bassline(B, 'R-R-R-R-R-R-8-R-', 0.25, 41, 0.8), 16); S.add('stac', ostinato(B, '0 1 2 3', 48, 0.25, 0.7), 16); S.add('ss', stabs(B, 'X-----x-..x-..x-', 0.25, 56, 79, 4, 0.75, 0.9), 16)
    fill(S, 19, 12, s='xxxx', tl='x.x.', k='x.x.'); fill(S, 23, 0, k='X..X..X.X.......', s='X..X..X.X.......', tl='...x..x.........', cr='X...............'); S.add('cr', [N(0, 1, 60, .8)], 20); fxat(S, 'riser', 24, 4, 71, 1, True); S.edit('drums', 'mute', 95.5, 0.5); S.add('s', roll(2, 1.5, 0.125, 0.0625, 0.4, 0.95), 23)
    # ------------------------------------------------ 24-31: a minor third higher, everyone runs
    S.sec(24, '缺口'); A3 = prog('Emaj7 | F#6 | D#m7 | G#m9 | Emaj7 | F#6 | Bmaj7 | D#7b9'); drop(24, 8, True); bassy(A, 24, 3); M3 = up3(M); gs = scale('G#', 'min', 24, 110); gh = scale('G#', 'hm', 24, 110)
    S.add('pno', pianoize(M3, A3), 24); S.add('pno', run(28.0 + 2, 2, P('d#5'), P('g#6'), gh, 0.125), 24); S.add('ld', M3, 24); S.add('ld', velo(third(M3, gs, -2), 0.75), 24); S.add('vln', legato(M3), 24); S.add('vln', legato(trans(M3, 12)), 24); S.add('vox', legato(up3(seq("f5/2. ab/4 | bb/2 g | c6/2 bb | ab/1 | f5/2. ab/4 | bb/2 c6 | eb6/2 c | db/2 e |", octv=5, gate=1.0))), 24)
    S.add('stac', ostinato(A3, '0 2 1 2 3 2 1 2', 58, 0.25, 0.75), 24); S.add('ss', stabs(A3, 'X-.x-.x-X-.x-.x-', 0.25, 58, 82, 5, 0.8, 0.95), 24); S.add('arp', arp(A3, '0 2 4 6 5 3 1 2', 0.25, 75, 0.62), 24); S.add('pno2', arp(A3, '0 2 4 5 6 5 4 2', 0.25, 40, 0.66, 0.95, 'X...x...'), 24)
    S.add('gls', up3(seq("r/1 | r/2 bb6/8 ab g eb | r/1 | r/2 c7/8 ab6 f c | r/1 | r/2 g6/8 bb eb7 bb6 | r/1 | r/1 |", octv=6, vel=0.7)), 24)
    fill(S, 27, 8, s='x..x..xx', th='x..x....', tm='..x..x..', tl='......xx', k='x..x..x.'); S.add('cr', [N(0, 1, 60, .85)], 28); fill(S, 31, 0, k='X.X.X.X.X.X.XXXX', s='x.x.x.x.xxxxxxxx', tl='........x.x.x.x.', cr='X.......X.......'); fxat(S, 'riser', 32, 4, 73, 1, True); fxat(S, 'rev', 32, 2, end=True)
    # ------------------------------------------------ ending: out
    Z = prog('G#m9 | Emaj9 | F#6 D#7sus4 | G#sus2 | G#sus2')
    S.end('imp', [N(0, 3, 60, 1)]); S.end('cr', [N(0, 1, 60, 1)]); S.end('k', [N(0, 1, 60, 1)]); S.end('sub', [N(0, 7.5, 32, .9), N(8, 4, 30, .7), N(12, 5, 32, .8)]); S.end('ss', cresc(pads(Z[:2], 58, 80, 5, 0.8), 0, 8, 1.0, 0.25))
    S.end('pno', pianoize(seq("g#5/4. d#6/8 c#/4 b5/4 | a#5/4. b/8 f#/2 | g#/4 c#6 b5/4 a#/4 | g#5/1 |", octv=5, vel=0.72), Z)); S.end('pno2', arp(Z[:4], '0 2 4 6 7 6 4 2', 0.5, 44, 0.6, 1.0)); S.end('vln', legato(seq("d#6/1 | d#/1 | c#/2 a#5 | b5/1 |", octv=5, vel=0.6, gate=1.0))); S.end('vc', [N(0, 4, 44, .7), N(4, 4, 40, .65), N(8, 4, 42, .6), N(12, 5, 44, .6)])
    S.end('gls', seq("r/1 | r/2 c#7/8 b6 a# f# | r/1 | r/4 d#7/4 b6/4 g#/4 |", octv=6, vel=0.7))
    return S
