#!/usr/bin/env node
// The same hands, met by a different display - and what that costs the run.
//
//   node tools/retime.js --play .scratch/t60.json                      one line per pace
//   node tools/retime.js --play .scratch/t60.json --pace jitter --write .scratch/t60j.json
//   node tools/retime.js --play .scratch/t60.json --pace stall --stall 400 --every 240
//   node tools/retime.js --play browser.json --stamp --write browser.stamped.json
//
// `--stamp` is the other job: replay a tape on the clock it already carries and write the checkpoints that
// run produced back into it. A browser cannot compute a checkpoint - the digest lives in the tools - so a
// recording made in a page arrives with none, and stamping is what turns it into something every reader can be
// held to (`tools/replay.js --play`, and the viewer).
//
// Why this is a question at all: a simulation that only ever advances in whole fixed steps cannot see the
// difference between a 60 Hz display and a 144 Hz one - except through the one thing a display does decide,
// which is *when a press lands*. A frame carries two steps at 60 Hz and about one at 144, so a key pressed on
// frame 3,118 reaches the simulation on a different step depending on the machine that was showing the run.
// That is not a bug and the game is not wrong about it; it is why a recorded run has to say what its frames
// cost (`times`, tape version 2) before a second machine can be expected to land the presses where the first
// one did - and it is what this tool measures rather than asserts.
//
// The tool replays a tape's own events under a new pacing - the hands are the tape's, and nothing else about
// the run is allowed to change - and says how far the run moved: the first checkpoint where it parts company
// with the recording, and what the ending came out as. With `--write` it saves the result as a version 2 tape
// carrying the new frame times and a fresh set of checkpoints, which is a tape a browser can be handed back
// and be held to (viewer/index.html spends a tape's own frame times when it has them).

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bootGame } from './headless/harness.js';
import { playTape, tapeWords, TAPE_VERSION } from './headless/record.js';
import { fingerprint } from './headless/digest.js';
import { PACES, pacingFor, spread } from './headless/pacing.js';
import { STATE } from '../src/game/state.js';

const ROOT = path.resolve(import.meta.dirname, '..');

const DEFAULTS = { play: null, pace: null, by: 3, stall: 250, every: 60, write: null, stamp: false };

function readArgs(argv) {
  const opts = Object.assign({}, DEFAULTS);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => { i++; return argv[i]; };
    if (arg === '--play') opts.play = next();
    else if (arg === '--pace') opts.pace = next();
    else if (arg === '--by') opts.by = parseFloat(next());
    else if (arg === '--stall') opts.stall = parseFloat(next());
    else if (arg === '--every') opts.every = parseInt(next(), 10);
    else if (arg === '--write') opts.write = next();
    else if (arg === '--stamp') opts.stamp = true;
    else { console.error('unknown option: ' + arg); process.exit(2); }
  }
  if (!opts.play) { console.error('ask for --play <tape>'); process.exit(2); }
  if (opts.stamp) {
    // Stamping is its own job, not a pace: the tape is replayed on the clock it already carries, and the
    // checkpoints that run writes are put back into it, which is what makes a browser's recording - which
    // cannot compute a digest, because the digest lives in the tools - something every reader can be held to.
    if (opts.pace !== null) { console.error('--stamp replays the tape on its own clock; do not give it a --pace'); process.exit(2); }
    if (!opts.write) { console.error('--stamp wants --write <file>'); process.exit(2); }
    opts.pace = 'own';
  }
  if (opts.pace !== null && opts.pace !== 'own' && PACES.indexOf(opts.pace) < 0) {
    console.error('--pace wants one of: ' + PACES.join(', '));
    process.exit(2);
  }
  if (!(opts.every > 0) || !(opts.stall > 0)) { console.error('--every and --stall both want a positive number'); process.exit(2); }
  return opts;
}

/** What a run ended as, in the three numbers a run is remembered by, and whether it ended at all. */
function ending(out, state) {
  let word = String(state);
  for (const key of Object.keys(STATE)) if (STATE[key] === state) word = key.toLowerCase();
  return 'score ' + out.end.score + '  level ' + out.end.level + '  kills ' + out.end.kills + '  ' + word;
}

const opts = readArgs(process.argv.slice(2));
const tape = JSON.parse(readFileSync(opts.play, 'utf8'));
if (tape.version > TAPE_VERSION) {
  console.error('this tape is version ' + tape.version + '; this reader knows ' + TAPE_VERSION);
  process.exit(2);
}

// One page for the whole run of replays - `bootGame` imports the game once per process, so a second boot
// would not boot anything. `resetToTitle` puts a page back exactly as a fresh one, which is what a second
// replay of the same tape needs, and the tape's own pointer mode is the boot's too (a rounded tape aimed at
// whole pixels when it was written, and a browser could not have aimed any other way).
const game = await bootGame({ root: ROOT, seed: tape.seed, dpr: 1, pointerRound: tape.pointer === 'rounded' });

/** Replay the tape's hands on one named pace, and take a checkpoint every `every` frames as it goes. */
async function replay(pace) {
  const times = pace === 'own'
    ? (Array.isArray(tape.times) ? tape.times.slice() : pacingFor('smooth', tape.frames, tape.frameMs, opts))
    : pacingFor(pace, tape.frames, tape.frameMs, opts);
  const checks = [];
  await game.resetToTitle(tape.seed);
  const out = playTape(game, tape, {
    pacing: times,
    watch: (frame, g) => { if (frame % opts.every === 0) checks.push({ f: frame, h: fingerprint(g) }); },
  });
  // How much *game* the pace got through, which is the first thing a pace changes and the thing a reader is
  // most likely to misread: a 30 Hz clock spends the same 61 s of frames on 121 s of arena, and a 144 Hz
  // one on 25 s, because a frame carries as many whole steps as its length buys.
  return { out: out, times: times, checks: checks, seconds: game.world.elapsed, state: out.end.state };
}

/** One line: what the pace cost, and where the run stopped being the recorded one. */
function line(pace, run) {
  const s = spread(run.times);
  const parting = run.out.firstDivergence === null ? 'never' : 'check ' + run.out.firstDivergence.f;
  return pace.padEnd(7) + (s.least.toFixed(2) + '..' + s.most.toFixed(2) + 'ms').padEnd(20)
    + (run.seconds.toFixed(0) + 's game').padEnd(14) + parting.padEnd(14) + ending(run.out, run.state);
}

console.log(tapeWords(tape));
console.log('recorded on ' + (Array.isArray(tape.times) ? tape.times.length + ' frame times of its own'
  : 'a fixed ' + tape.frameMs + 'ms frame') + ', ending ' + 'score ' + tape.end.score
  + ' / level ' + tape.end.level + ' / kills ' + tape.end.kills);
console.log('');

if (opts.pace === null) {
  console.log('pace    frame ms            game time       first check  ending');
  for (const pace of PACES) console.log('  ' + line(pace, await replay(pace)));
  game.stop();
  process.exit(0);
}

const run = await replay(opts.pace);
const s = spread(run.times);
console.log(opts.pace === 'own'
  ? 'replayed on the clock the tape carries: ' + s.least.toFixed(2) + '..' + s.most.toFixed(2)
    + ' ms a frame, ' + s.mean.toFixed(2) + ' mean'
  : 'replayed on a ' + opts.pace + ' clock: ' + s.least.toFixed(2) + '..' + s.most.toFixed(2)
    + ' ms a frame, ' + s.mean.toFixed(2) + ' mean');
console.log('  ' + ending(run.out, run.state) + '  (' + (run.out.end.score >= tape.end.score ? '+' : '')
  + (run.out.end.score - tape.end.score) + ' score, ' + (run.out.end.kills - tape.end.kills)
  + ' kills) against the recording');
if (run.out.firstDivergence === null) {
  console.log('  the run did not move: this clock carries the same steps as the one that recorded it');
} else {
  console.log('  it parted company at frame ' + run.out.firstDivergence.f + ' ('
    + (run.out.firstDivergence.f * tape.frameMs / 1000).toFixed(1) + 's in), '
    + run.out.checkpoints + ' of the tape\'s own checkpoints compared');
}

if (opts.write !== null) {
  const saved = Object.assign({}, tape, {
    version: TAPE_VERSION,
    times: run.times,
    checks: run.checks,
    // The retimed run is a different run, so it gets its own ending; `seconds` stays the wall time the tape
    // covers, which is what the tape's frame count means.
    end: {
      score: run.out.end.score, level: run.out.end.level, kills: run.out.end.kills,
      died: run.state === STATE.OVER, won: run.state === STATE.WON, seconds: tape.end.seconds,
    },
  });
  writeFileSync(opts.write, JSON.stringify(saved));
  console.log('wrote ' + opts.write + '  (version ' + TAPE_VERSION + ', ' + run.times.length
    + ' frame times, ' + run.checks.length + ' fresh checkpoints)');
}
game.stop();
process.exit(0);
