// Punch-judgment checks: synthetic wrist trajectories (with pose jitter) fed through the real detector
// (processHand → classify → registerPunch, plus the position-mode zones). No camera needed.
// Usage: node test/judge_test.mjs            (needs index.test.html: node test/make_test_page.mjs)
//        SRC_PAGE=index.old.test.html node test/judge_test.mjs   (compare an older build; position cases are skipped)
import { serve, launch, boot } from './smoke.mjs';
const PORT = +(process.env.PORT || 8129);
const srv = await serve(PORT);
const { browser, page, logs } = await launch();
await boot(page, `http://localhost:${PORT}/${process.env.SRC_PAGE ? process.env.SRC_PAGE : ''}`);
await page.evaluate(() => { window.__mf.disablePose(); });
const res = await page.evaluate(() => {
  const M = window.__mf, out = [];
  M.tapPunches();
  const body = { cx: 0.5, shoY: 0.30, hipY: 0.60, torso: 0.30, shoW: 0.20 };
  // deterministic jitter
  let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += rnd(); return (s - 2) * 0.9; };
  let J = 0.0035;                                        // ~pose-landmark jitter (normalised image units)
  const lerp = (a, b, u) => a + (b - a) * u, ease = u => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  // a track = list of keyframes [tMs, vy, hx]; between keys the hand moves with ease-in-out
  function sample(track, t) {
    if (t <= track[0][0]) return track[0];
    for (let i = 1; i < track.length; i++) { const a = track[i - 1], b = track[i]; if (t <= b[0]) { const u = ease((t - a[0]) / Math.max(1, b[0] - a[0])); return [t, lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; } }
    return track[track.length - 1];
  }
  const GUARD_L = [0.30, -0.55], GUARD_R = [0.30, 0.55];
  let clock = 100000;                                    // synthetic game clock (ms)
  function run(trackL, trackR, opts = {}) {
    const fps = opts.fps || 30, dur = Math.max(trackL[trackL.length - 1][0], trackR[trackR.length - 1][0]) + 500;
    M.hands.left.zone = null; M.hands.right.zone = null;
    const log0 = window.__punchLog.length;
    const t0 = clock;
    const pat = opts.frames || [1000 / fps]; let fi = 0;      // opts.frames: an irregular frame-interval pattern (bunched frames under load)
    for (let t = opts.phase || 0; t <= dur; t += pat[fi++ % pat.length]) {
      const now = t0 + t;
      for (const [side, tr] of [['left', trackL], ['right', trackR]]) {
        const [, vy, hx] = sample(tr, t);
        const x = body.cx - hx * body.shoW + gauss() * J, y = body.shoY + vy * body.torso + gauss() * J;
        M.processHand(side, { x, y, z: 0, visibility: opts.vis || 0.98 }, { z: 0 }, body, now);
      }
      if (M.updateZones) M.updateZones(body, now);
    }
    clock = t0 + dur + 2000;
    // settle at guard for 600 ms so the next case starts clean
    for (let t = 0; t <= 600; t += 33) { for (const [side, g] of [['left', GUARD_L], ['right', GUARD_R]]) M.processHand(side, { x: body.cx - g[1] * body.shoW, y: body.shoY + g[0] * body.torso, z: 0, visibility: 0.98 }, { z: 0 }, body, clock + t); if (M.updateZones) M.updateZones(body, clock + t); }
    clock += 1000;
    return window.__punchLog.slice(log0).map(e => ({ hand: e.hand, lane: e.lane, at: Math.round(e.now - t0) }));
  }
  const still = (ms, g) => [[0, g[0], g[1]], [ms, g[0], g[1]]];
  // seq(guard, ...moves): each move = [tStart, toVy, toHx, dur, hold, ret] — from wherever the hand is, go to (toVy,toHx)
  // in `dur` ms, stay `hold` ms, then come back to the guard in `ret` ms (ret=0 → stay there).
  function seq(g, ...moves) {
    const k = [[0, g[0], g[1]]]; let cur = [g[0], g[1]];
    for (const [t, vy, hx, dur, hold = 120, ret = 180] of moves) {
      k.push([t, cur[0], cur[1]]); k.push([t + dur, vy, hx]); k.push([t + dur + hold, vy, hx]); cur = [vy, hx];
      if (ret > 0) { k.push([t + dur + hold + ret, g[0], g[1]]); cur = [g[0], g[1]]; }
    }
    return k;
  }
  const Ls = (...m) => seq(GUARD_L, ...m), Rs = (...m) => seq(GUARD_R, ...m);
  const lanes = (ev, hand) => ev.filter(e => !hand || e.hand === hand).map(e => e.lane).join(',');
  const tags = ev => ev.map(e => e.hand[0].toUpperCase() + ':' + e.lane).join(' ');
  const check = (name, ok, info) => out.push([name, !!ok, info]);
  M.phase = 'practice';
  const mode = (m) => { if ('judge' in M.cfg) M.cfg.judge = m; };
  const hasPos = !!M.updateZones;

  // ---------------- swing (motion) mode ----------------
  mode('motion');
  let ev;
  ev = run(Ls([400, -0.45, -0.5, 160]), still(1200, GUARD_R));
  check('S1 normal high from the chest', lanes(ev, 'left') === 'high', tags(ev));
  ev = run(Ls([300, 0.9, -0.5, 700, 300, 0], [1400, -0.4, -0.5, 180]), still(2200, GUARD_R));
  check('S2 uppercut from the waist (start below the low line)', lanes(ev, 'left') === 'high', tags(ev));
  ev = run(Ls([300, -0.55, -0.5, 700, 300, 0], [1400, 0.85, -0.5, 180]), still(2200, GUARD_R));
  check('S3 hammer from overhead (start above the high line)', lanes(ev, 'left').endsWith('low'), tags(ev));   // 0.7 秒把手举过头顶这一下可能被记成一次上拳,可以接受
  ev = run(Ls([400, -0.26, -0.5, 160]), still(1200, GUARD_R));
  check('S4 modest high (chin height)', lanes(ev, 'left') === 'high', tags(ev));
  ev = run(Ls([400, 0.3, 0.2, 160]), still(1200, GUARD_R));
  check('S5 hook across the centre', lanes(ev, 'left') === 'mid', tags(ev));
  ev = run(Ls([400, 0.32, 0.11, 160]), still(1200, GUARD_R));
  check('S6 short hook (just past the centre)', lanes(ev, 'left') === 'mid', tags(ev));
  // same hand ×3, one beat apart (140 BPM ≈ 430 ms): out-back-out-back without resting
  ev = run(Ls([400, -0.45, -0.5, 150, 60, 170], [830, -0.45, -0.5, 150, 60, 170], [1260, -0.45, -0.5, 150, 60, 170]), still(1900, GUARD_R));
  check('S7 same hand ×3, one beat apart, no rest', lanes(ev, 'left') === 'high,high,high', tags(ev));
  // alternating jab-cross at one beat
  ev = run(Ls([400, -0.45, -0.5, 150], [1260, 0.85, -0.5, 150]), Rs([830, -0.45, 0.5, 150]));
  check('S8 alternating L-high / R-high / L-low, one beat apart', tags(ev) === 'L:high R:high L:low', tags(ev));
  ev = run(Ls([300, -0.45, -0.5, 1400, 300, 0]), still(2200, GUARD_R));
  check('S9 slow raise is not a swing', ev.length === 0, tags(ev) || 'none');
  ev = run(still(1500, GUARD_L), still(1500, GUARD_R));
  check('S10 standing still → nothing', ev.length === 0, tags(ev) || 'none');
  ev = run(Ls([400, 0.62, -0.5, 160]), still(1200, GUARD_R));
  check('S11 short low punch (just past the waist line)', lanes(ev, 'left') === 'low', tags(ev));
  ev = run(Ls([400, -0.45, -0.5, 160]), still(1200, GUARD_R), { vis: 0.4 });
  check('S12 low wrist visibility (edge of frame) still counts', lanes(ev, 'left') === 'high', tags(ev));
  ev = run(Ls([400, 0.85, -0.5, 160]), Rs([420, 0.85, 0.5, 160]));
  check('S13 both hands down together', lanes(ev) === 'low,low', tags(ev));
  ev = run(Ls([400, -0.45, -0.5, 220, 120, 300]), still(1400, GUARD_R));
  check('S14 slower high (220 ms) + slow return', lanes(ev, 'left') === 'high', tags(ev));
  ev = run(Ls([400, 0.3, 0.2, 160, 100, 160], [830, 0.3, 0.2, 160, 100, 160]), still(1400, GUARD_R));
  check('S15 hook ×2, one beat apart', lanes(ev, 'left') === 'mid,mid', tags(ev));
  ev = run(still(1200, GUARD_L), Rs([400, 0.32, -0.2, 150, 60, 170]));
  check('S18 right hook across the centre', lanes(ev, 'right') === 'mid', tags(ev));
  ev = run(Ls([400, 0.32, 0.2, 150, 60, 170]), Rs([1300, 0.32, -0.2, 150, 60, 170]));
  check('S19 left hook, then right hook 2 beats later', tags(ev) === 'L:mid R:mid', tags(ev));
  // a hook right after a high / low with the SAME hand (≈ one beat later). Round 4 bug found by the 2-player test: the detector
  // re-armed while a fast swing was still decelerating and fired again mid-swing, splitting the hook into two halves that
  // both failed the line test (missed 70–95 % of the time). Checked at several sampling phases and with bunched frames.
  { const all = [];
    for (const [pre, gap] of [['high', 470], ['low', 470], ['high', 560], ['low', 560]]) for (const ph of [0, 8, 17, 25]) {
      const P = pre === 'high' ? [-0.45, -0.5] : [0.85, -0.5];
      ev = run(Ls([400, P[0], P[1], 150, 60, 170], [400 + gap, 0.32, 0.2, 150, 60, 170]), still(1800, GUARD_R), { phase: ph });
      all.push(lanes(ev, 'left') || '-'); }
    check('S20 hook one beat after a high / low (same hand), 16 timings', all.every(x => x === 'high,mid' || x === 'low,mid'), all.filter(x => !/^(high|low),mid$/.test(x)).join(' | ') || '16/16'); }
  { const all = [];
    for (const ph of [0, 9, 19, 29]) { ev = run(Ls([400, 0.32, 0.2, 140, 60, 170], [870, 0.85, -0.5, 140, 60, 170], [1340, 0.32, 0.2, 140, 60, 170]), still(2000, GUARD_R), { frames: [9, 57], phase: ph }); all.push(lanes(ev, 'left') || '-'); }
    check('S21 hook / low / hook with bunched frames (9 + 57 ms)', all.every(x => x === 'mid,low,mid'), all.join(' | ')); }
  J = 0.009; ev = run(still(4000, GUARD_L), still(4000, GUARD_R)); J = 0.0035;
  check('S16 heavy landmark jitter at rest → nothing', ev.length === 0, tags(ev) || 'none');
  ev = run(Ls([300, 0.1, -0.4, 350, 200, 350], [1400, 0.45, -0.65, 350, 200, 350], [2500, 0.2, -0.3, 300, 200, 300]), Rs([600, 0.15, 0.4, 350, 200, 350], [1900, 0.4, 0.7, 350, 200, 350]));
  check('S17 fidgeting inside the guard band → nothing', ev.length === 0, tags(ev) || 'none');

  // ---------------- position mode ----------------
  if (hasPos) {
    mode('position');
    ev = run(Ls([300, -0.45, -0.5, 1400, 400, 500]), still(2800, GUARD_R));
    check('P1 slow raise → one high (position)', lanes(ev, 'left') === 'high', tags(ev) || 'none');
    ev = run(Ls([400, -0.4, -0.5, 300, 300, 300], [1500, -0.4, -0.5, 300, 300, 300]), still(2600, GUARD_R));
    check('P2 raise, lower, raise → two highs', lanes(ev, 'left') === 'high,high', tags(ev) || 'none');
    const wob = [[0, GUARD_L[0], GUARD_L[1]], [300, GUARD_L[0], GUARD_L[1]], [600, -0.22, -0.5]]; for (let i = 0; i < 16; i++) wob.push([700 + i * 90, i % 2 ? -0.16 : -0.24, -0.5]); wob.push([2400, 0.3, -0.55]);
    ev = run(wob, still(2600, GUARD_R));
    check('P3 hovering at the line = one entry (hysteresis)', lanes(ev, 'left') === 'high', tags(ev) || 'none');
    ev = run(still(1500, GUARD_L), still(1500, GUARD_R));
    check('P4 guard position → nothing', ev.length === 0, tags(ev) || 'none');
    ev = run(Ls([400, 0.32, 0.15, 300, 300, 300]), Rs([400, 0.85, 0.5, 300, 300, 300]));
    check('P5 left across + right low', ev.map(e => e.hand + ':' + e.lane).sort().join(',') === 'left:mid,right:low', tags(ev));
    mode('motion');
  }
  return out;
});
let fail = 0; for (const [name, ok, info] of res) { console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + '  (' + info + ')'); if (!ok) fail++; }
for (const l of logs) if (!/GL Driver|gl_context|GPU stall/.test(l)) console.log(l);
console.log(fail ? `${fail} FAILED` : 'all judgment checks passed');
await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
