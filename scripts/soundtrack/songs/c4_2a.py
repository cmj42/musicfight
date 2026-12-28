"""c4_2 校准 (first part) — a company test template: Euclidean clicks, pure tones, one permitted chord change every four bars."""
from arr import *
def tracks(S):
    kitset(S, k='k_edm', s='s_tight', h='h_c2', o='h_909', c='snap', rd='ride', g='s_ghost', p1='blip', p2='rim', p3='fm3', gains=dict(k=.5, s=-6, h=-15, o=-13, c=-6, p1=-17, p2=-14, p3=-18, cr=-11)); fxset(S, -2)
    S.t('sin', Bell([(1, 1, .5), (2, .12, .25), (3, .05, .12)], det=.3, strike=.04, tail=.9), 'lead', -2, eq=[('hp', 250)], plate=-14, dly=-12, duck=.2, apan=(4.0, .4), mid='LEAD'); S.t('tst', Hetero((4, 2, 3, 1), 'sin', .95, .01, .1), 'mus', -8, eq=[('hp', 300)], plate=-15, duck=.3); S.t('fm', FMBELL, 'mus', -5, eq=[('hp', 350)], plate=-13, dly=-12, duck=.2, pan=.2); S.t('pl', pluck(6, 520, .4, .1, .2), 'mus', -4, eq=[('hp', 280)], dly=-13, plate=-15, duck=.35, apan=(3.0, .5)); S.t('pad', Surge('Kuniklo/Pads/Lullabye'), 'mus', -9, eq=[('hp', 200)], hall=-12, duck=.5, width=1.2); S.t('ss', supersaw(15, 6800, 7, .2, noi=0), 'mus', -6, eq=[('hp', 230)], plate=-15, duck=.8, width=1.3)
    S.t('bass', midbass(460, .36, .09, 7, 5, sus=.3), 'bass', 0, eq=[('hp', 75), ('peak', 250, -2, .9)], norm='rms', comp=2.5, duck=.6); S.t('sub', sub(3), 'bass', 1, norm='rms', eq=[('lp', 150)], mono=True, duck=.9)
def build():
    S = Song('c4_2a', 148, 3, 24, key='C', sting=1, title='校准 · 制式', hall=2.0, plate=1.3, dly=0.75, target=-10.6); tracks(S)
    A = prog('Cmaj7 | Cmaj7 | Cmaj7 | Cmaj7 | Am9 | Am9 | Am9 | Am9 | Fmaj7 | Fmaj7 | Fmaj7 | Fmaj7 | G6 | G6 | G6 | G6 | Em7 | Em7 | Fmaj7 | Fmaj7 | Dm9 | Dm9 | G7sus4 | G7')
    E = lambda k, n=16, r=0: ''.join('x' if ((i + r) * k) % n < k else '.' for i in range(n))
    # ---- 0-2 reference tone
    S.sec(0, '基准音'); S.add('tst', [N(0, 11.5, 69, .8)]); S.add('sin', [N(i * 1.0, .4, 81, .7) for i in range(12)]); beat(S, 1, 2, p1=E(5), p2='x...x...x...x...', vel=.7); beat(S, 2, 1, k='X...X...X...X...', vel=.85); fxat(S, 'rev', 3, 2, end=True); fxat(S, 'riser', 3, 6, 69, .7, True)
    # ---- 3-26 one variable at a time
    S.sec(3, '制式一'); beat(S, 3, 24, k='X...X...X...X...', c='....x.......x...', p2=E(7), p1=E(5), vel=.82); beat(S, 7, 20, o='..x...x...x...x.', vel=.72); beat(S, 11, 16, h='x.xxx.xxx.xxx.xx', p3=E(3, 16, 2), vel=.75); beat(S, 15, 12, g='.......g..g.....', s='....x.......x...', vel=.75); crash(S, 3, 11, 19, imp=.6)
    play(S, 3, A, bass=('bass', E(5).replace('x', 'R'), 36, .86), sub=('bass', 'R-R-R-R-R-R-R-R-', 24, .82), sin=('arp', '0 2 4 1 3 5 2 4 6 3 5 7 4 2 1 3', 72, .72, .25, .6, 'X..X..X..X..X.X.')); play(S, 3 + 4, A[4:] and [(x[0] - 16, x[1], x[2]) for x in A[4:]], tst=('pad', 60, 76, 3, .7)); S.sec(11, '制式二'); play(S, 11, [(x[0] - 32, x[1], x[2]) for x in A[8:]], pl=('arp', '4 2 0 3 1 5 2 4', 60, .7), pad=('pad', 55, 74, 4, .7)); S.sec(19, '制式三')
    S.add('fm', [N(i * 3.0, 1.0, p, .74) for i, p in enumerate([88, 83, 86, 81, 84, 79, 83, 76, 81, 79, 84, 83, 88, 86, 91, 88, 93, 91, 95, 91, 93, 89, 86, 83, 86, 91, 88, 83, 86, 91, 95, 98]) if i * 3 < 95], 3); play(S, 19, [(x[0] - 64, x[1], x[2]) for x in A[16:]], ss=('stab', 'X..X..X..X..X.X.', 57, 79, 5, .76, .8)); S.edit('tonal', 'stutter', 10 * 4 + 3, 1, cell=.125); S.edit('tonal', 'gate', 18 * 4 + 2, 2, cell=.125, pat='x.x.xxx.'); fil(S, 18, 6); fil(S, 26, 1)
    S.end('imp', [N(0, 1, 60, .5)])
    return S
