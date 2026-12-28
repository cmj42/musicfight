"""out/*.json -> the tables inside the game's music.js; also copies .ogg/.mid files into mf/music"""
import json, os, re, shutil, sys
import numpy as np, soundfile as sf
O = '/home/claude/studio/out/'; G = os.environ.get('MF', '/home/claude/mf6/'); os.makedirs(G + 'music', exist_ok=True)
EN = dict(p0='Inside the Noise', p1='Three Hundred Cycles', p2='Root Access', p3='Pursuit', p4='Forty-Five Seconds', c1_1='Vanguard', c1_2='Border Wall', c1_3='Encirclement', c1_boss='Redline', c1_self='Tether', c2_1='Freeland', c2_2='Sim Wall', c2_3='The Price', c2_boss='Ferry',
          c2_self='Burnt Offering', c3_1='Three Waves', c3_2='Asset Recovery', c3_3='Antidote', c3_self='Sustain', c3_escape='Collapse', c4_1='Heterodyne', c4_2='Calibration', c4_3='Ninety Seconds', c4_self='The Audience', c4_boss='The Rule', title='Unfinished Question')
ZH = dict(p2='ROOT 权限', p3='追兵', c4_3='九十秒')   # round 6: titles that follow the renamed levels / the edited script
ORDER = ['title', 'p0', 'p1', 'p2', 'p3', 'p4', 'c1_1', 'c1_2', 'c1_3', 'c1_boss', 'c1_self', 'c2_1', 'c2_2', 'c2_3', 'c2_boss', 'c2_self', 'c3_1', 'c3_2', 'c3_3', 'c3_self', 'c3_escape', 'c4_1', 'c4_2', 'c4_3', 'c4_self', 'c4_boss']
CLIMAX = dict(p0=32, p1=32, p2=32, p3=48, c1_1=32, c1_2=32, c1_3=36, c1_boss=52, c1_self=32, c2_1=32, c2_2=32, c2_3=32, c2_boss=68, c2_self=36, c3_2=32, c3_3=36, c3_self=36, c4_1=32, c4_self=48, c4_boss=44)   # bar where the last act starts; the game jumps there when the enemy is nearly down
WAVES = dict(c3_1=[8, 24, 40])
CUE = {}   # hand-set preview starts (bar); otherwise the loudest section of at least 4 bars
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def key(k):
    r = PC[k[0]] + (k[1:2] == '#') - (k[1:2] == 'b'); mode = 'min' if k.rstrip().endswith('m') else 'maj'; return dict(root=r % 12, mode=mode)
def js(o):
    if isinstance(o, dict): return '{' + ', '.join(f'{k}:{js(v)}' for k, v in o.items()) + '}'
    if isinstance(o, list): return '[' + ', '.join(js(v) for v in o) + ']'
    if isinstance(o, str): return "'" + o.replace("'", "\\'") + "'"
    if isinstance(o, float): return f'{o:.5f}'.rstrip('0').rstrip('.')
    return json.dumps(o)
def load(n): p = O + n + '.json'; return json.load(open(p)) if os.path.exists(p) and os.path.exists(O + n + '.ogg') else None
def cue(n, j):
    if n in CUE or n in CLIMAX: b = CUE.get(n, CLIMAX.get(n))
    else:
        x, sr = sf.read(O + n + '.flac', dtype='float32'); bar = 60 / j['bpm'] * j['bpb']; S = [s[0] for s in j['sections']] + [(j['introBeats'] + j['loopBeats']) / j['bpb']]
        r = [(np.mean(x[int(a * bar * sr):int(min(b, a + 12) * bar * sr)] ** 2) if b - a >= 4 else 0, a) for a, b in zip(S, S[1:])]; b = max(r)[1]
    return round(b * j['bpb'] * 60 / j['bpm'], 4)
def core(n, j): return dict(bpm=j['bpm'], bpb=j['bpb'], introBeats=int(j['introBeats']), loopBeats=int(j['loopBeats']), loopStart=float(j['loopStart']), loopEnd=float(j['loopEnd']), sting=float(j['sting']), stingDur=float(j['stingDur']))
def main():
    L = []; miss = []; files = []
    for n in ORDER:
        if n == 'c4_2':
            a, b = load('c4_2a'), load('c4_2b')
            if not a or not b: miss.append(n); continue
            e = dict(title='校准', title_en=EN[n], key=key('Am'), **core('c4_2a', a), cue=0.0, parts=['c4_2a', 'c4_2b'], partMeta=[core('c4_2a', a), core('c4_2b', b)], partBar=27, partLoopBar=28); files += ['c4_2a', 'c4_2b']
        else:
            j = load(n)
            if not j: miss.append(n); continue
            e = dict(title=ZH.get(n, j['title']), title_en=EN[n], key=key(j['key']), **core(n, j), cue=cue(n, j)); files.append(n)
            if n in CLIMAX: e['climax'] = CLIMAX[n]
            if n in WAVES: e['waves'] = WAVES[n]
            if n == 'c3_escape': e['keys'] = [[128, key('Bbm')]]
            if n == 'c3_2': e['key'] = dict(root=7, mode='min')      # D Freygish = fifth mode of G harmonic minor
        L.append(f'  {n}: {js(e)},')
    A = []
    for n in ('intranet', 'city', 'wild', 'camp', 'rain', 'mind'):
        j = load('amb_' + n)
        if not j: miss.append('amb_' + n); continue
        A.append(f"  {n}: {js(dict(title=j['title'], file='amb_' + n, **core(n, j)))},"); files.append('amb_' + n)
    p = G + 'music.js'; s = open(p, encoding='utf8').read()
    s = re.sub(r'(export const TRACKS = \{\n)(.*?)(\n\};)', lambda m: m[1] + '\n'.join(L or ['/*TRACKS*/']) + m[3], s, count=1, flags=re.S); s = re.sub(r'(export const AMBIENCE = \{\n)(.*?)(\n\};)', lambda m: m[1] + '\n'.join(A or ['/*AMBIENCE*/']) + m[3], s, count=1, flags=re.S); open(p, 'w', encoding='utf8').write(s)
    for f in files:
        for ext in ('.ogg', '.mid'):
            if ext == '.mid' and (f.startswith('amb_') or f in ('title', 'c4_2a', 'c4_2b')): continue
            src = O + f + ext
            if os.path.exists(src): shutil.copy2(src, G + 'music/' + f + ext)
    if os.path.exists(O + 'c4_2.mid'): shutil.copy2(O + 'c4_2.mid', G + 'music/c4_2.mid')
    shutil.copy2(O + 'fx_rise.ogg', G + 'music/fx_rise.ogg')
    print('tracks', len(L), 'ambience', len(A), 'missing', miss); print(f"music/ = {sum(os.path.getsize(G + 'music/' + f) for f in os.listdir(G + 'music')) / 1e6:.1f} MB")
main()
