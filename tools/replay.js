#!/usr/bin/env node
// Record a run's hands, and play them back. The seed half of PLAN's replay viewer, and the half that
// can be proven without a browser: a tape plus a seed is the run, frame for frame.
//
//   node tools/replay.js --record .scratch/run.json --seed 20261006 --seconds 300
//   node tools/replay.js --play .scratch/run.json
//   node tools/replay.js --roundtrip --seconds 60
//
// `--round-pointer` rounds every aim to a whole CSS pixel as it is recorded, which is the only kind of
// pointer a browser can be handed back: measured under Chromium, a MouseEvent built with clientX 640.9
// arrives as 640 (harness.js `roundPointer`). A tape written that way is what `viewer/index.html` proves
// frame for frame in a real browser; a default tape is finer than a browser's mouse and will part company
// with the recording at the first frame where a pixel matters.
//
// `--record` flies one run with the ordinary bot and writes the tape. `--play` reads a tape back in a
// **fresh process with no bot at all** - just the seed, the tape, and the frames - and says whether the
// run came out the same, naming the first frame where it does not. `--roundtrip` does both in one
// process, which is the cheap version of the same question and what the tests use.
//
// Why anyone would want this: every balance tool here argues from a seed, and a seed only says what the
// arena did. A tape says what the *hands* did - so a run a person flew in a browser can be saved, flown
// back here, and compared against what the bot does with the same starting deal. It is also the invariant
// the whole suite leans on, in one command: if a tape ever stops replaying, something in the simulation
// has stopped being a function of its inputs, and that is a much bigger day than a bad card.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bootGame } from './headless/harness.js';
import { POLICIES, DEFAULT_POLICY } from './headless/bot.js';
import { recordRun, playTape, tapeWords, TAPE_VERSION } from './headless/record.js';

const ROOT = path.resolve(import.meta.dirname, '..');

const DEFAULTS = {
  record: null,
  play: null,
  roundtrip: false,
  seed: 20261006,
  seconds: 60,
  every: 60,
  policy: undefined,
  ship: undefined,
  weapon: undefined,
  challenge: undefined,
  // Round every aim to a whole CSS pixel, the way a browser does, so that a browser can be handed the tape
  // back and land on the same frames (harness.js `roundPointer`). Off by default: the default tape is as
  // exact as the simulation is, which is what every balance tool has always wanted.
  roundPointer: false,
};

function readArgs(argv) {
  const opts = Object.assign({}, DEFAULTS);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => { i++; return argv[i]; };
    if (arg === '--record') opts.record = next();
    else if (arg === '--play') opts.play = next();
    else if (arg === '--roundtrip') opts.roundtrip = true;
    else if (arg === '--seed') opts.seed = parseInt(next(), 10);
    else if (arg === '--seconds') opts.seconds = parseFloat(next());
    else if (arg === '--every') opts.every = parseInt(next(), 10);
    else if (arg === '--policy') opts.policy = next();
    else if (arg === '--ship') opts.ship = next();
    else if (arg === '--weapon') opts.weapon = next();
    else if (arg === '--challenge') opts.challenge = next();
    else if (arg === '--round-pointer') opts.roundPointer = true;
    else { console.error('unknown option: ' + arg); process.exit(2); }
  }
  const jobs = [opts.record !== null, opts.play !== null, opts.roundtrip].filter(Boolean).length;
  if (jobs !== 1) {
    console.error('ask for exactly one of --record, --play, --roundtrip');
    process.exit(2);
  }
  if (opts.policy !== undefined && !POLICIES[opts.policy]) {
    console.error('--policy wants one of: ' + Object.keys(POLICIES).join(', '));
    process.exit(2);
  }
  if (!(opts.seconds > 0) || !(opts.every > 0)) {
    console.error('--seconds and --every both want a positive number');
    process.exit(2);
  }
  return opts;
}

/** The flying options, from the command line, for `recordRun` (which passes them to the bot). */
function flyOptions(opts) {
  const fly = { maxSeconds: opts.seconds, every: opts.every, policy: opts.policy };
  if (opts.ship !== undefined) fly.ship = opts.ship;
  if (opts.weapon !== undefined) fly.weapon = opts.weapon;
  if (opts.challenge !== undefined) fly.challenge = opts.challenge;
  return fly;
}

function verdict(out, tape) {
  const words = [
    'replayed ' + tapeWords(tape),
    '  checkpoints ' + out.matched + ' of ' + out.checkpoints + ' agreed',
  ];
  if (out.firstDivergence === null) {
    words.push('  identical: the tape is the run');
    return { code: 0, lines: words };
  }
  const d = out.firstDivergence;
  words.push('  DIVERGED at frame ' + d.f + ' (about ' + (d.f / 60).toFixed(1) + 's in):'
    + ' expected ' + d.expected + ', got ' + d.got);
  words.push('  ended at score ' + out.end.score + ' level ' + out.end.level
    + ' where the tape had ' + tape.end.score + ' / ' + tape.end.level);
  return { code: 1, lines: words };
}

const opts = readArgs(process.argv.slice(2));

if (opts.play !== null) {
  const tape = JSON.parse(readFileSync(opts.play, 'utf8'));
  // Older tapes play too, and play exactly: version 1 differs from 2 by having no frame times of its own,
  // which means every frame was the step it names.
  if (tape.version > TAPE_VERSION) {
    console.error('this tape is version ' + tape.version + '; this reader knows ' + TAPE_VERSION);
    process.exit(2);
  }
  // A fresh boot, on the tape's own seed: no bot is imported by the playback path at all, which is the
  // point - the tape stands in for the hands. A tape written with a rounded pointer is read back the same
  // way, so the mode is the tape's and not the command line's.
  const game = await bootGame({ root: ROOT, seed: tape.seed, dpr: 1, pointerRound: tape.pointer === 'rounded' });
  const out = playTape(game, tape);
  game.stop();
  const v = verdict(out, tape);
  for (const line of v.lines) console.log(line);
  process.exit(v.code);
}

const fresh = await bootGame({ root: ROOT, seed: opts.seed, dpr: 1, pointerRound: opts.roundPointer });
const recorded = recordRun(fresh, flyOptions(opts));

if (opts.record !== null) {
  writeFileSync(opts.record, JSON.stringify(recorded.tape));
  console.log('wrote ' + opts.record);
  console.log('  ' + tapeWords(recorded.tape));
  console.log('  ' + recorded.tape.checks.length + ' checkpoints, every ' + opts.every + ' frames');
  fresh.stop();
  process.exit(0);
}

// The roundtrip: same process, put the page back to its title and play it again. Cross-process replay
// is `--play`, and it is the stronger claim; this one is the one a test can afford.
await fresh.resetToTitle(recorded.tape.seed);
const out = playTape(fresh, recorded.tape);
fresh.stop();
console.log('recorded ' + tapeWords(recorded.tape));
const v = verdict(out, recorded.tape);
for (const line of v.lines) console.log(line);
process.exit(v.code);