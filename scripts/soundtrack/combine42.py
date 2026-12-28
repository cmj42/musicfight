"""c4_2 = part A (bars 0-26) + part B (bars 27-59) in one chart file; the audio stays in two files"""
import mido, json
O = '/home/claude/studio/out/'; A, B = mido.MidiFile(O + 'c4_2a.mid'), mido.MidiFile(O + 'c4_2b.mid'); ja, jb = json.load(open(O + 'c4_2a.json')), json.load(open(O + 'c4_2b.json'))
cut = int((ja['introBeats'] + ja['loopBeats']) * 480); end = cut + int((jb['introBeats'] + jb['loopBeats']) * 480); assert cut == 27 * 4 * 480 and ja['bpm'] == jb['bpm'], (cut, ja, jb)
m = mido.MidiFile(ticks_per_beat=480); c = mido.MidiTrack(); m.tracks.append(c); L = int(ja['introBeats'] * 480)
c += [mido.MetaMessage('track_name', name='c4_2'), mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(ja['bpm'])), mido.MetaMessage('marker', text='LOOP', time=L), mido.MetaMessage('end_of_track', time=end - L)]
for src, off, lim in ((A, 0, cut), (B, cut, end)):
    for t in src.tracks[1:]:
        n = mido.MidiTrack(); m.tracks.append(n); n.append(mido.MetaMessage('track_name', name=t.name)); k = 0; last = 0; ch = None
        for e in t:
            k += e.time
            if e.is_meta: continue
            at = min(k + off, lim); n.append(e.copy(time=at - last)); last = at
m.save(O + 'c4_2.mid'); print('c4_2.mid', len(m.tracks), 'tracks', end / 480 / 4, 'bars')
