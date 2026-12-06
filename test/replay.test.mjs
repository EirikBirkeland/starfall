// Input tapes: a recorded run replayed without a bot has to come out the same run.
//
// These are the only tests in the suite that ask whether the simulation is a function of its inputs at
// all. Everything else asks what a change did to a run; `tools/simulate.js --seed` fixes one seed and
// one bot and compares the totals, and if some code grew a dependency the tools do not model - a clock,
// a Math.random, a set iterated in a new order - the reference run would only show it if it landed on
// that one seed, flown that one way. A tape is the stronger question, asked twice: play the same hands
// back and say whether the world agrees, frame by frame, at every checkpoint.
//
// The playback path imports no bot (see record.js): the tape stands in for the hands. A test that flew a
// bot again while "replaying" would be comparing two policies instead of replaying anything.
//
// One page per process is the harness's rule, so these tests share it and take turns on it; every one of
// them puts the page back to its title first, which is also what the batch tools do between runs.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { recordRun, playTape, tapeWords, TAPE_VERSION } from '../tools/headless/record.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SEED = 20261006;

const game = await bootGame({ root: ROOT, seed: SEED, dpr: 1 });

/** Fly a short run and hand back its tape as it would look in a file. */
async function record(options = {}) {
  await game.resetToTitle(SEED);
  const recorded = recordRun(game, Object.assign({ maxSeconds: 20, every: 30 }, options));
  return JSON.parse(JSON.stringify(recorded.tape));
}

test('a recorded run replays frame for frame with no bot in the room', async () => {
  const saved = await record();
  assert.ok(saved.events.length > 100, 'a 20s run should have plenty of input: ' + saved.events.length);
  assert.ok(saved.checks.length > 10, 'the tape should carry checkpoints: ' + saved.checks.length);

  await game.resetToTitle(saved.seed);
  const out = playTape(game, saved);

  assert.equal(out.firstDivergence, null, 'the replay must not part company with the tape');
  assert.ok(out.matched >= saved.checks.length - 1, 'every checkpoint should agree: ' + out.matched);
  assert.equal(out.end.score, saved.end.score);
  assert.equal(out.end.kills, saved.end.kills);
});

test('a tape is JSON: nothing in it survives a round trip that should not', async () => {
  const saved = await record({ maxSeconds: 10 });
  assert.equal(saved.version, TAPE_VERSION);
  assert.equal(saved.seed, SEED);
  // JSON would have dropped them if they were there, and the game throws on an event that cannot
  // `preventDefault`, so their absence is what makes a tape a file and not a live object.
  let keys = 0;
  let last = -1;
  for (const event of saved.events) {
    assert.equal(typeof event.preventDefault, 'undefined');
    assert.equal(typeof event.f, 'number');
    assert.equal(typeof event.type, 'string');
    assert.ok(event.f >= last, 'events are in frame order');
    last = event.f;
    if (event.type === 'keydown') keys++;
  }
  assert.ok(keys > 0, 'a run holds keys down');
  assert.ok(saved.frames > 0 && saved.every > 0);
});

test("hands that are not the tape's hands do not replay it", async () => {
  // Non-vacuous: if playback ignored the tape and re-flew a bot, or if the comparison always passed,
  // this would still be green. A tape with one key press deleted is a different set of hands, and a
  // simulation that is a function of its inputs must notice.
  const saved = await record({ maxSeconds: 10 });
  const doomed = saved.events.findIndex((e) => e.type === 'keydown');
  assert.ok(doomed >= 0, 'the run pressed something');
  saved.events.splice(doomed, 1);

  await game.resetToTitle(saved.seed);
  const out = playTape(game, saved);

  assert.notEqual(out.firstDivergence, null, 'a different tape has to show up as different');
});

test('the second run on a page writes the same tape as the first', async () => {
  // The tools fly batches on one boot, resetting to the title between runs. If a tape carried the page's
  // own history - frames counted since the boot, keys still held from the last run - the batch would be
  // comparing runs that were never the same shape. The second recording here is thousands of frames into
  // the visit, and must be indistinguishable from the first.
  await game.resetToTitle(SEED);
  const first = recordRun(game, { maxSeconds: 15, every: 30 });
  await game.resetToTitle(SEED);
  const second = recordRun(game, { maxSeconds: 15, every: 30 });

  assert.deepEqual(second.tape.events, first.tape.events, 'same hands, same frames');
  assert.deepEqual(second.tape.checks, first.tape.checks, 'same checkpoints');
  assert.equal(second.tape.end.score, first.tape.end.score);
});

test('a tape says what it was without being played', async () => {
  const saved = await record({ maxSeconds: 10 });
  const words = tapeWords(saved);
  assert.match(words, /seed 20261006/);
  assert.match(words, /events/);
  assert.match(words, /score /);
});

test('the default pointer is as exact as the simulation, and finer than a browser', async () => {
  // The mode the balance tools fly in: the aim is the point the bot computed, not a pixel a hand could have
  // rested on. That is what a tape should record - and it is what a browser cannot be handed back, which is
  // why the rounded mode exists (test/tape-rounded.test.mjs).
  assert.equal(game.pointerPrecision, 'exact', 'the default boot started rounding, and every tool here moved');
  const saved = await record({ maxSeconds: 10 });
  assert.equal(saved.pointer, 'exact');
  assert.match(tapeWords(saved), /pointer exact/);

  let aims = 0;
  let between = 0;
  for (const event of saved.events) {
    if (typeof event.clientX !== 'number') continue;
    aims++;
    if (event.clientX % 1 !== 0 || event.clientY % 1 !== 0) between++;
  }
  assert.ok(aims > 0, 'the run never aimed at anything');
  assert.ok(between > 0, 'no aim falls between pixels any more - re-read why the viewer needs a rounded tape');

  await game.resetToTitle(saved.seed);
  const out = playTape(game, saved);
  assert.equal(out.firstDivergence, null, 'an exact tape stopped replaying: ' + JSON.stringify(out.firstDivergence));
});

test.after(() => game.stop());