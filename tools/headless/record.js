// Input tapes: record a run's hands, play them back, and prove the run is the same run.
//
// PLAN's replay viewer is "the seed and recorded input". The seed half has been true since milestone 1 -
// every tool here leans on it - and this file is the input half. It is deliberately built from the one
// seam the harness already funnels every input through (`fire`, in harness.js), which means a tape
// records what a *hand* did and nothing else: not which policy was flying, not which cards the picker
// liked, not how the dice were cut. Those are all resolved into key presses and pointer moves on the
// way in, so **playback needs no bot at all** - and that is the part worth proving, because it is what a
// viewer is: a seed, a tape, and the frames that came out of them.
//
// What a tape holds:
//
//   events  every event the visit was handed, each stamped with the frame it arrived on, relative to
//     the start of the recording (so a tape is the same whether it was written on a fresh boot or on a
//     page that had already flown a hundred runs - which is how the tools run their batches).
//   checks  `fingerprint` (game state digest, the same one `--trace` prints) every `every` frames, as
//     the run went. Playback recomputes them and says the first frame where they part.
//   a header  the seed, the ship/gun/rule chosen before the launch, the window, and the frame step - the
//     things that are asked of the *machine* rather than of the hands.
//
// Why fingerprints rather than a full state dump: the digest is already what this repo trusts to notice
// a behaviour change (it mixes the ship's place and velocity, every body's place and hull, and the run's
// counters), it is cheap enough to take every frame, and it turns "is this the same run" into a
// comparison of integers that a test can assert on. A divergence says *where*; a tool that wants *what*
// can stop there and read the world.

import { playOneRun, fingerprint, FRAME_MS } from './bot.js';

/**
 * What a tape is, and the only version a reader has to understand.
 *
 * Version 1 stamped every event with a frame number and said every frame was `frameMs` long, which is what a
 * headless tool does and what a display never does: a browser hands the game the real elapsed time, so its
 * frames are 8 ms and 34 ms and once 250 ms, and the same hands on such a clock land their presses on
 * different simulation steps. Version 2 lets a tape say what its frames actually cost, in `times`, which is
 * the difference between a recording of one run and a recording of "this run on this machine on this
 * afternoon". Version 1 tapes still play, and play exactly: a missing `times` means every frame was `frameMs`.
 */
export const TAPE_VERSION = 2;

/**
 * Fly one run and write its hands down.
 *
 * `game` must be sitting on its title screen with the seed set, which is exactly what `playOneRun`
 * asks for; everything else is passed straight through to it, so a recording is a normal run of the
 * tools - same policies, same picks, same dials - and not a special path.
 *
 * Returns `{ tape, summary }`: the tape to keep, and the run summary the fly produced (so a caller can
 * say what it recorded without replaying it).
 */
export function recordRun(game, options) {
  const opts = options || {};
  const every = opts.every === undefined ? 60 : opts.every;
  const base = game.frame;
  const checks = [];

  game.startTape();
  const summary = playOneRun(game, Object.assign({}, opts, {
    onFrame: (g) => {
      if ((g.frame - base) % every === 0) {
        checks.push({ f: g.frame - base, h: fingerprint(g) });
      }
      if (opts.onFrame) opts.onFrame(g, g.frame - base);
    },
  }));
  // The harness stamps absolute frames, because it knows nothing about a recording's start; the tape
  // is relative, so that a run recorded on a fresh boot and one recorded on a page that had already
  // flown a hundred runs are the same tape.
  const events = game.stopTape().map((event) => Object.assign({}, event, { f: event.f - base }));

  return {
    tape: {
      version: TAPE_VERSION,
      seed: summary.seed,
      // Asked of the machine before the first frame, and not events, so a replay has to be told.
      ship: opts.ship, weapon: opts.weapon, challenge: opts.challenge,
      // "Start the run already N seconds in" mutates the world rather than the input, so it too is
      // part of the machine's setup and not of the hands (bot.js).
      at: opts.at,
      // What the machine's pointer could say. `'rounded'` means every aim in this tape is a whole CSS pixel, so
  // a browser can be handed the tape back and land on the same frames; `'exact'` (every tape until
  // 2026-07-09, and every bot run by default) means the aims are as fine as the bot computed them, and a
  // browser - which rounds a mouse event to a whole pixel - will aim up to a pixel away from the recording
  // and part company with it at the first frame where that pixel matters. See harness.js `roundPointer`.
  pointer: game.pointerPrecision || 'exact',
  frameMs: FRAME_MS,
      every: every,
      // Every frame the visit stepped, including the title frames before the launch was pressed - which
      // is what a replay has to step to land the press on the same frame. `summary.frames` counts only
      // the run's own loop, and a tape built on that would come out short by the title.
      frames: game.frame - base,
      events: events,
      checks: checks,
      // What the run was, so a tape can be recognised without playing it.
      end: {
        score: summary.stats.score, level: summary.stats.level, kills: summary.stats.kills,
        died: summary.died, won: summary.won, seconds: summary.seconds,
      },
    },
    summary: summary,
  };
}

/**
 * Play a tape back and say whether the run came out the same.
 *
 * No bot is imported, called, or needed: the tape *is* the hands. Each frame, every event stamped with
 * it is handed over in the order it was recorded - then the frame is stepped, then the fingerprint is
 * compared wherever the tape has one.
 *
 * Returns `{ frames, checks, matched, firstDivergence, end }`. `firstDivergence` is null when every
 * checkpoint agreed, and `{ f, expected, got }` at the first that did not.
 *
 * Two options exist for readers that are up to something other than checking a recording:
 *
 *   `pacing` - an array of frame lengths in ms, used instead of the tape's own. What a frame's length decides
 *     is how many whole simulation steps it carries, so a different pacing is the same hands met by a
 *     different display, and the run that comes out is a different run (tools/retime.js measures by how
 *     much). Checkpoints are then expected to disagree, which is the point of doing it.
 *   `watch(frame, game)` - called after every frame, for a reader that wants to take its own measurements
 *     as it goes (tools/retime.js writes a fresh set of checkpoints this way).
 */
export function playTape(game, tape, options) {
  const opts = options || {};
  const at = tape.at;
  if (tape.version > TAPE_VERSION) {
    throw new Error('this tape is version ' + tape.version + ' and the reader knows ' + TAPE_VERSION);
  }
  if (tape.ship !== undefined && tape.ship !== null) game.chooseShip(tape.ship);
  if (tape.weapon !== undefined && tape.weapon !== null) game.chooseWeapon(tape.weapon);
  if (tape.challenge !== undefined && tape.challenge !== null) game.chooseChallenge(tape.challenge);

  const base = game.frame;
  // Events come out of the visit in order, so a cursor walking the list is the whole of the scheduler -
  // no per-frame bucket list, and no chance of re-ordering two presses that landed on one frame.
  let next = 0;
  let checkpoint = 0;
  let matched = 0;
  let firstDivergence = null;
  const limit = tape.frames;
  // The clock this reader steps on: a caller's, then the tape's own frame times, then the fixed step the
  // tape was written with. Only the *length* of a frame matters, and only because of how many whole steps
  // that length carries - the simulation itself never sees a frame.
  const times = opts.pacing || (Array.isArray(tape.times) ? tape.times : null);

  for (let played = 0; played < limit; played++) {
    const before = game.frame - base;
    while (next < tape.events.length && tape.events[next].f <= before) {
      const event = tape.events[next++];
      const copy = Object.assign({}, event);
      delete copy.f;
      delete copy.type;
      // The game asks every event to be able to cancel its own default, and the recorder drops
      // functions to keep a tape JSON (harness.js `plainForReplay`).
      copy.preventDefault = () => {};
      game.fire(event.type, copy);
    }
    game.step(times ? (times[played] === undefined ? tape.frameMs : times[played]) : tape.frameMs);
    const after = game.frame - base;
    if (opts.watch) opts.watch(after, game);
    if (played === 0 && at !== undefined && at !== null) game.world.elapsed = at;

    // Checkpoints are matched on the frame they name and not on a rhythm of the reader's: the tape was
    // written on the run's own clock, which counts the title frames before the launch, and a modulo
    // here would compare every one of them one step early and call the whole tape wrong.
    while (checkpoint < tape.checks.length && tape.checks[checkpoint].f === after) {
      const want = tape.checks[checkpoint++].h;
      const got = fingerprint(game);
      if (want !== got) {
        if (firstDivergence === null) firstDivergence = { f: after, expected: want, got: got };
      } else {
        matched++;
      }
    }
  }

  return {
    frames: game.frame - base,
    // The tape's checkpoints are read, never consumed: a tape is played once and can be played again.
    checkpoints: checkpoint,
    matched: matched,
    firstDivergence: firstDivergence,
    end: {
      score: game.stats().score, level: game.stats().level, kills: game.stats().kills,
      state: game.stats().state,
    },
  };
}

/**
 * A tape as one JSON string, with the events left out - which is what a listing prints, because a
 * five-minute tape is tens of thousands of events and a reader wants to know what it *was*.
 */
export function tapeWords(tape) {
  return 'seed ' + tape.seed
    + '  ' + tape.frames + ' frames (' + (tape.frames * tape.frameMs / 1000).toFixed(0) + 's)'
    + '  ' + (Array.isArray(tape.times) ? 'clock the display itself (' + tape.times.length + ' times)'
      : 'clock fixed ' + tape.frameMs + 'ms')
    + '  ' + tape.events.length + ' events'
    + '  pointer ' + (tape.pointer === 'rounded' ? 'rounded' : 'exact')
    + '  score ' + tape.end.score + '  level ' + tape.end.level + '  kills ' + tape.end.kills
    + '  ' + (tape.end.won ? 'WON' : tape.end.died ? 'died' : 'ran to the window');
}