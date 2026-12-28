// 双人 · 节奏拔河 end-to-end test (headless). Usage: node test/duel_test.mjs [--real] [--shots]
//  · serves the game with a python-http.server-style directory listing (same href quoting as server.py), so the
//    LocalMusic/ scan is exercised exactly like on a real PC; the real LocalMusic/ folder is listed READ-ONLY if it exists,
//    plus a virtual LocalMusic/_test/ folder holding a generated 128 BPM drum loop (test/duel_beat128.wav, gitignored)
//  · two synthetic players are fed through the REAL detector (duelPoseFrame → processHand / zones → duelPunch):
//    ready gesture (both fists cross), then 1P hits every note while 2P hits every other one → 1P must win;
//    then position mode: 2P perfect, 1P idle → 2P wins by KO; pause menu, rematch, exit + restore are checked too
//  · --real: also decodes + beat-tracks the first real mp3 found in LocalMusic/ (nothing is copied anywhere)
//  · --shots: saves screenshots to test/duel_*.png
import { launch, boot } from './smoke.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = +(process.env.PORT || 8151);
const REAL = process.argv.includes('--real'), SHOTS = process.argv.includes('--shots');
const WAV = path.join(ROOT, 'test', 'duel_beat128.wav');

// ---- fixture: 75 s drum loop at 128 BPM (kick every beat, snare on 2/4, hats on 8ths, a bass line) ----
function makeBeatWav(file, bpm = 128, sec = 75, sr = 22050) {
  const n = sr * sec, f = new Float32Array(n), beat = 60 / bpm;
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  const add = (t0, dur, fn) => { const i0 = Math.round(t0 * sr), m = Math.round(dur * sr); for (let i = 0; i < m && i0 + i < n; i++) f[i0 + i] += fn(i / sr); };
  for (let b = 0; b * beat < sec; b++) {
    const t = b * beat;
    add(t, 0.3, x => Math.sin(2 * Math.PI * (50 * x + 70 / 30 * (1 - Math.exp(-x * 30)))) * Math.exp(-x * 8) * 0.9);   // kick
    if (b % 2 === 1) add(t, 0.22, x => rnd() * Math.exp(-x * 16) * 0.45);                                              // snare
    for (const h of [0, 0.5]) add(t + h * beat, 0.05, x => rnd() * Math.exp(-x * 70) * 0.12);                            // hats
    const root = [55, 55, 65.4, 49][Math.floor(b / 4) % 4];
    add(t, beat * 0.9, x => (Math.sin(2 * Math.PI * root * x) > 0 ? 1 : -1) * 0.08 * Math.exp(-x * 2));                 // bass
  }
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(f[i] * 26000))), 44 + i * 2);
  fs.writeFileSync(file, buf);
}
if (!fs.existsSync(WAV)) makeBeatWav(WAV);

// ---- server: static files + python-style directory listings ----
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.mid': 'audio/midi',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.png': 'image/png' };
const pyQuote = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());   // = urllib.parse.quote
function listing(urlPath, entries) {          // entries: [{name, dir}] — same markup as http.server.SimpleHTTPRequestHandler.list_directory
  const items = entries.slice().sort((a, b) => a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1)
    .map(e => `<li><a href="${pyQuote(e.name) + (e.dir ? '/' : '')}">${e.name.replace(/&/g, '&amp;').replace(/</g, '&lt;')}${e.dir ? '/' : ''}</a></li>`);
  return `<!DOCTYPE HTML>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Directory listing for ${urlPath}</title>\n</head>\n<body>\n<h1>Directory listing for ${urlPath}</h1>\n<hr>\n<ul>\n${items.join('\n')}\n</ul>\n<hr>\n</body>\n</html>\n`;
}
const srv = http.createServer((req, res) => {
  let u; try { u = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); res.end(); return; }
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
  if (u === '/LocalMusic/_test/') return send(200, 'text/html; charset=utf-8', listing(u, [{ name: 'duel_beat128.wav' }]));
  if (u === '/LocalMusic/_test/duel_beat128.wav') { res.writeHead(200, { 'content-type': 'audio/wav' }); fs.createReadStream(WAV).pipe(res); return; }
  const p = path.join(ROOT, u === '/' ? '/index.test.html' : u);
  if (!p.startsWith(ROOT)) return send(404, 'text/plain', 'nf');
  if (u === '/LocalMusic/' || (u.startsWith('/LocalMusic/') && u.endsWith('/'))) {
    const ents = fs.existsSync(p) && fs.statSync(p).isDirectory() ? fs.readdirSync(p).map(name => ({ name, dir: fs.statSync(path.join(p, name)).isDirectory() })) : null;
    if (u === '/LocalMusic/') return send(200, 'text/html; charset=utf-8', listing(u, [...(ents || []), { name: '_test', dir: true }]));
    if (!ents) return send(404, 'text/plain', 'nf');
    return send(200, 'text/html; charset=utf-8', listing(u, ents));
  }
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return send(404, 'text/plain', 'nf');
  res.writeHead(200, { 'content-type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => srv.listen(PORT, r));

const { browser, page, logs } = await launch();
await boot(page, `http://localhost:${PORT}/`);
let fails = 0; const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async name => { if (SHOTS) await page.screenshot({ path: path.join(ROOT, 'test', 'duel_' + name + '.png') }); };

// ---- the in-page synthetic two-player driver (installed once) ----
await page.evaluate(() => {
  const M = window.__mf;
  M.disablePose();
  const ZONE = { left: { high: [-0.45, -0.5], low: [0.85, -0.5], mid: [0.32, 0.2] }, right: { high: [-0.45, 0.5], low: [0.85, 0.5], mid: [0.32, -0.2] } };
  const GUARD = { left: [0.30, -0.55], right: [0.30, 0.55] };
  const ease = u => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const lerp2 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  let seed = 3; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const mk = vx => ({ vx, plan: { left: [], right: [] }, planned: new Set(), n: 0 });
  const D = window.__duelBot = { players: [mk(0.3), mk(0.7)], lat: 110, mode: 'motion', skip: [0, 0], run: false, frames: 0 };
  D.addMove = (pi, hand, lane, tHit) => {
    const to = ZONE[hand][lane], pl = D.players[pi].plan[hand];
    if (D.mode === 'motion') pl.push({ t0: tHit - 90, dur: 150, to, hold: 60, back: 170 });
    else pl.push({ t0: tHit - 160, dur: 200, to, hold: 200, back: 200 });
    pl.sort((a, b) => a.t0 - b.t0);
  };
  const posOf = (pl, hand, now) => { let cur = GUARD[hand];
    for (let i = 0; i < pl.length; i++) { const m = pl[i]; if (now < m.t0) break;
      const nx = pl[i + 1], end = (nx && nx.t0 <= now) ? nx.t0 : now, from = cur, t1 = m.t0 + m.dur, t2 = t1 + m.hold, t3 = t2 + m.back;
      cur = end < t1 ? lerp2(from, m.to, ease((end - m.t0) / m.dur)) : end < t2 ? m.to : end < t3 ? lerp2(m.to, GUARD[hand], ease((end - t2) / m.back)) : GUARD[hand]; }
    return cur; };
  D.landmarks = (pi, now) => {      // 33 MediaPipe-style landmarks for a player standing at view x = vx (mirrored view)
    const p = D.players[pi], mir = M.cfg.mirror, cx = mir ? 1 - p.vx : p.vx, shoY = 0.36, hipY = 0.66, torso = hipY - shoY, shoW = 0.11;
    const lm = Array.from({ length: 33 }, () => ({ x: cx, y: shoY, z: 0, visibility: 0.97 }));
    const side = mir ? 1 : -1;      // the person's LEFT shoulder is on the view's left
    const set = (k, x, y) => { lm[k] = { x, y, z: 0, visibility: 0.97 }; };
    set(0, cx, shoY - 0.12); set(11, cx + side * shoW / 2, shoY); set(12, cx - side * shoW / 2, shoY); set(23, cx + side * shoW * 0.4, hipY); set(24, cx - side * shoW * 0.4, hipY);
    for (const [hand, kw, ke, ks] of [['left', 15, 13, 11], ['right', 16, 14, 12]]) {
      const [vy, hx] = posOf(p.plan[hand], hand, now - D.lat), jit = () => (rnd() - 0.5) * 0.004;
      const wx = cx - (mir ? 1 : -1) * hx * shoW + jit(), wy = shoY + vy * torso + jit();
      set(kw, wx, wy); set(ke, (wx + lm[ks].x) / 2, (wy + lm[ks].y) / 2 + 0.03);
    }
    return lm;
  };
  D.tick = () => {
    if (!D.run) return;
    if (!M.pauseMenuOpen) {
      const now = M.gameNow(), DU = M.DUEL;
      if (D.lastNow != null && now < D.lastNow - 1000) for (const p of D.players) { p.plan = { left: [], right: [] }; p.planned = new Set(); p.n = 0; }   // the clock restarted (new round)
      D.lastNow = now;
      if (M.phase === 'duel') for (let pi = 0; pi < 2; pi++) { const P = DU.p[pi], bp = D.players[pi];
        for (const b of P.balls) if (b.missed && !b._log) { b._log = 1; (D.missLog = D.missLog || []).push({ pi, hand: b.hand, lane: b.lane, tHit: Math.round(b.tHit), planned: bp.planned.has(b.tHit + b.hand) }); }
        for (const b of P.balls) { if (b.hit || b.missed || bp.planned.has(b.tHit + b.hand)) continue;
          if (b.tHit - now < 1400) { bp.planned.add(b.tHit + b.hand); bp.n++; if (D.skip[pi] && bp.n % D.skip[pi] === 0) continue; D.addMove(pi, b.hand, b.lane, b.tHit); } } }
      const wN = performance.now(); if (D.lastW && M.phase === 'duel') (D.gaps = D.gaps || []).push(wN - D.lastW); D.lastW = wN;
      const lms = [D.landmarks(0, now), D.landmarks(1, now)].filter((_, i) => !D.present || D.present[i]);
      if (D.frames++ % 2) lms.reverse();                     // detection order is arbitrary — assignment must go by position
      M.duel.duelPoseFrame(lms, now);
      if (D.clsLog !== undefined) for (const side of ['left', 'right']) { const h = M.DUEL.p[0].hands[side], c = h.lastCls; if (c && c !== h._seenCls) { h._seenCls = c;
        D.clsLog.push({ t: Math.round(now), side, lane: c.lane, valid: c.valid, ret: c.ret, vyS: +c.vyS.toFixed(2), vyE: +c.vyE.toFixed(2), hxE: +c.hxE.toFixed(2) }); } }
    }
    setTimeout(D.tick, 33);
  };
  D.start = () => { if (!D.run) { D.run = true; D.tick(); } };
  D.reset = mode => { D.mode = mode; for (const p of D.players) { p.plan = { left: [], right: [] }; p.planned = new Set(); p.n = 0; } };
  D.readyGesture = () => { const now = M.gameNow(); for (let pi = 0; pi < 2; pi++) { D.addMove(pi, 'left', 'mid', now + 400 + pi * 150); D.addMove(pi, 'right', 'mid', now + 430 + pi * 150); } };
});
const waitPhase = async (ph, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await page.evaluate(() => window.__mf.phase) === ph) return true; await sleep(100); } return false; };

// ---- 1. menu entry + LocalMusic scan ----
const scan = await page.evaluate(async () => {
  const M = window.__mf; M.duel.openDuelMenu();
  for (let i = 0; i < 200 && !M.DUEL.scanned; i++) await new Promise(r => setTimeout(r, 50));
  return { phase: M.phase, scanned: M.DUEL.scanned, poseMax: M.duel.poseMax, local: M.DUEL.local.map(i => ({ name: i.name, dir: i.dir, url: i.url })), n: M.DUEL.list.length };
});
ok(scan.phase === 'duelmenu' && scan.scanned, 'duel menu opens and the LocalMusic scan finishes');
ok(scan.poseMax === 2, 'pose model switched to 2 people in the duel menu');
const test = scan.local.find(i => i.name === 'duel_beat128' && i.dir === '_test');
ok(!!test, 'scan finds the wav in a sub-folder (LocalMusic/_test/)');
const real = scan.local.filter(i => i.dir !== '_test');
console.log(`     local tracks: ${scan.local.length} (${real.length} real) · list total ${scan.n} (including the built-in battle tracks)`);
if (real.length) { console.log('     e.g. ' + real.slice(0, 3).map(i => i.dir + '/' + i.name).join(' | '));
  ok(real.every(i => !/%[0-9A-F]{2}/i.test(i.name) && !/%[0-9A-F]{2}/i.test(i.dir)), 'real file / folder names are decoded (no %xx left)'); }
await sleep(400); await shot('menu');

// keyboard: ↓ moves the selection, Esc leaves to the main menu and back
const kb = await page.evaluate(async () => { const M = window.__mf, s0 = M.DUEL.sel;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown' })); const s1 = M.DUEL.sel;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); const ph = M.phase, pm = M.duel.poseMax;
  M.duel.openDuelMenu(); return { s0, s1, ph, pm }; });
ok(kb.s1 === kb.s0 + 1 && kb.ph === 'menu' && kb.pm === 1, 'keys: ↓ selects next · Esc → main menu (pose model back to 1 person)');

// ---- 2. pick the 128 BPM loop → ready check through the real detector ----
const idx = await page.evaluate(() => window.__mf.DUEL.list.findIndex(i => i.name === 'duel_beat128'));
await page.evaluate(i => { const M = window.__mf; M.cfg.judge = 'motion'; M.cfg.duelLen = 60; M.duel.duelPick(i); }, idx);
ok(await waitPhase('duelready', 20000), 'picking the track → decode + beat analysis → ready screen');
const an = await page.evaluate(() => ({ bpm: window.__mf.songAnalysis && window.__mf.songAnalysis.bpm, using: window.__mf.usingSong, cfgBpm: window.__mf.cfg.bpm }));
ok(an.using && Math.abs(an.bpm - 128) < 1.5, `beat tracker on the 128 BPM loop: ${an.bpm && an.bpm.toFixed(2)} BPM`);
await page.evaluate(() => { window.__duelBot.reset('motion'); window.__duelBot.start(); if (window.__mf.duel.tap) window.__mf.duel.tap(); });
if (process.env.DUEL_DEBUG) await page.evaluate(() => { window.__duelBot.clsLog = []; });
await sleep(800); await shot('ready');
const seen = await page.evaluate(() => window.__mf.DUEL.p.map(P => performance.now() - P.seenW < 1500));
ok(seen[0] && seen[1], 'both synthetic players are tracked');
await page.evaluate(() => window.__duelBot.readyGesture());
await sleep(1500);
const rdy = await page.evaluate(() => ({ r: window.__mf.DUEL.p.map(P => P.ready), cd: !!window.__mf.DUEL.countFrom,
  x: window.__mf.DUEL.p.map(P => Math.round(P.cx * 100) / 100) }));
ok(rdy.r[0] && rdy.r[1] && rdy.cd, `both players cross their fists → ready → countdown (1P at x=${rdy.x[0]}, 2P at x=${rdy.x[1]})`);
ok(await waitPhase('duel', 6000), 'countdown → the round starts');

// ---- 3. round 1 (swing judgment): 1P hits every note, 2P every other one ----
await page.evaluate(() => { window.__duelBot.skip = [0, 2]; });
const scoreTL = []; for (let k = 0; k < 5; k++) { await sleep(3000); scoreTL.push(await page.evaluate(() => [Math.round(window.__mf.gameNow()), window.__mf.DUEL.p[0].score, window.__mf.DUEL.p[0].balls.length])); }
await shot('play');
const pz = await page.evaluate(async () => { const M = window.__mf, w = ms => new Promise(r => setTimeout(r, ms)); M.openPauseMenu(); const items = M.gmenu ? M.gmenu.items.map(i => i.label) : [];
  await w(250); const t1 = M.gameNow(); await w(600); const t2 = M.gameNow(); M.closePause(); return { open: M.pauseMenuOpen, items, frozen: Math.abs(t2 - t1) < 5 }; });
ok(pz.items.length === 4 && pz.frozen, `Esc menu in a round: ${pz.items.join(' / ')} (clock frozen while open)`);
ok(await waitPhase('duelover', 75000), 'round 1 ends');
const r1 = await page.evaluate(() => { const D = window.__mf.DUEL; return { w: D.winner, why: D.reason, rope: Math.round(D.rope), endAt: D.endAt, cut: D.cut,
  p: D.p.map(P => ({ ...P.stats, maxCombo: P.maxCombo, score: P.score })) }; });
const acc = s => { const t = s.perfect + s.good + s.miss; return t ? Math.round((s.perfect + s.good) / t * 100) : 0; };
console.log(`     1P ${JSON.stringify(r1.p[0])} · 2P ${JSON.stringify(r1.p[1])} · rope ${r1.rope} · ${r1.why}`);
if (process.env.DUEL_DEBUG) { console.log('     score timeline (1P, per 3 s):', JSON.stringify(scoreTL));
  const g = await page.evaluate(() => { const a = (window.__duelBot.gaps || []).slice().sort((x, y) => x - y); window.__duelBot.gaps = []; return a.length ? [a[a.length >> 1], a[Math.floor(a.length * 0.9)], a[a.length - 1]].map(Math.round) : []; });
  console.log('     frame gaps (median / p90 / max ms):', g.join(' / '), '· fps', await page.evaluate(() => Math.round(window.__mf.fps)));
  const d = await page.evaluate(() => ({ miss: (window.__duelBot.missLog || []).filter(m => m.pi === 0), log: window.__duelLog || [] }));
  const cl = await page.evaluate(() => window.__duelBot.clsLog || []);
  for (const m of d.miss) console.log('     cls near', m.tHit, JSON.stringify(cl.filter(c => Math.abs(c.t - m.tHit) < 700 && c.side === m.hand).map(c => [c.t - m.tHit, c.lane, c.valid, c.ret, c.vyS, c.vyE, c.hxE])));
  for (const m of d.miss) console.log('     1P miss', JSON.stringify(m), 'punches near:', JSON.stringify(d.log.filter(e => e.pi === 0 && Math.abs((e.hitT ?? e.now) - m.tHit) < 900).map(e => [e.hand[0], e.lane, Math.round(e.hitT ?? e.now) - m.tHit]))); }
ok(r1.w === 0, `1P (hits everything) beats 2P (every other note): winner ${r1.w === -1 ? 'draw' : (r1.w + 1) + 'P'} by ${r1.why}`);
ok(acc(r1.p[0]) >= 90, `1P hit rate through the real detector: ${acc(r1.p[0])}%`);
ok(acc(r1.p[1]) >= 35 && acc(r1.p[1]) <= 65, `2P hit rate ≈ half: ${acc(r1.p[1])}%`);
ok(r1.endAt === 60000 && r1.p[0].perfect + r1.p[0].good + r1.p[0].miss > 20, `round length 60 s, ${r1.p[0].perfect + r1.p[0].good + r1.p[0].miss} notes each`);
await sleep(700); await shot('over');

// ---- 4. rematch (Enter) → countdown → round 2 in position mode: 2P perfect, 1P idle → 2P wins by KO ----
await page.evaluate(() => { const M = window.__mf; M.cfg.judge = 'position'; window.__duelBot.reset('position'); window.__duelBot.skip = [1, 0];
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' })); });
ok(await page.evaluate(() => window.__mf.phase === 'duelready' && !!window.__mf.DUEL.countFrom), 'Enter on the result screen = rematch with a countdown');
ok(await waitPhase('duel', 6000), 'rematch starts');
ok(await waitPhase('duelover', 70000), 'round 2 ends');
const r2 = await page.evaluate(() => { const D = window.__mf.DUEL; return { w: D.winner, why: D.reason, rope: Math.round(D.rope), p: D.p.map(P => ({ ...P.stats })) }; });
console.log(`     1P ${JSON.stringify(r2.p[0])} · 2P ${JSON.stringify(r2.p[1])} · rope ${r2.rope}`);
ok(r2.w === 1 && r2.why === 'ko', `position judgment: 2P wins by KO (rope ${r2.rope})`);
ok(acc(r2.p[1]) >= 90, `2P hit rate in position mode: ${acc(r2.p[1])}%`);

// ---- 5. one player leaves the frame → "not tracked" + assignment by nearest position ----
const solo = await page.evaluate(async () => { const M = window.__mf, B = window.__duelBot;
  M.duel.duelBackToList(); B.present = [false, true]; await new Promise(r => setTimeout(r, 2200));
  const D = M.DUEL, w = performance.now(), res = { phase: M.phase, seen: D.p.map(P => w - P.seenW < 1500) }; B.present = null; return res; });
ok(solo.phase === 'duelmenu' && !solo.seen[0] && solo.seen[1], 'with only the right-hand person in view, the frames go to 2P and 1P shows as not seen');

// ---- 6. real mp3 (optional) ----
if (REAL && real.length) {
  const pickName = real.find(i => /bad name/i.test(i.name)) || real[0];
  const t0 = Date.now();
  await page.evaluate(n => { const M = window.__mf; M.cfg.judge = 'motion'; M.duel.duelPick(M.DUEL.list.findIndex(i => i.name === n)); }, pickName.name);
  const got = await waitPhase('duelready', 60000);
  const info = await page.evaluate(() => ({ bpm: window.__mf.songAnalysis.bpm, dur: window.__mf.songBuf.duration, onsets: window.__mf.songAnalysis.onsets.length }));
  ok(got, `real mp3 "${pickName.name}" decoded + analysed in ${((Date.now() - t0) / 1000).toFixed(1)} s: ${info.bpm.toFixed(1)} BPM, ${Math.round(info.dur)} s, ${info.onsets} onsets`);
  await page.evaluate(() => window.__mf.duel.duelConfirm());
  await waitPhase('duel', 6000); await sleep(6000);
  const ch = await page.evaluate(() => { const M = window.__mf, a = M.atkChart; return { n: a.length, span: a.length ? (a[a.length - 1].tMs - a[0].tMs) / 1000 : 0, cut: M.DUEL.cut, endAt: M.DUEL.endAt }; });
  ok(ch.n > 40 && ch.cut && ch.endAt === 60000, `chart from the real song: ${ch.n} attacks over ${Math.round(ch.span)} s (${(ch.n / ch.span * 60).toFixed(0)}/min); round cut at 60 s with a fade`);
  await shot('real');
}

// ---- 7. leave: main menu restores single-player state ----
const fin = await page.evaluate(() => { const M = window.__mf; M.exitToMenu(); return { phase: M.phase, poseMax: M.duel.poseMax, using: M.usingSong }; });
ok(fin.phase === 'menu' && fin.poseMax === 1 && fin.using === false, 'exit → main menu, 1-person model, your own-music setting restored');

const errs = logs.filter(l => !/GL Driver|gl_context|GPU stall|OpenGL/.test(l));
ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
console.log(fails ? `\n${fails} FAILED` : '\nall duel checks passed');
await browser.close(); srv.close();
process.exit(fails ? 1 : 0);
