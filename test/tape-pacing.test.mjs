/**
 * A tape can say what its frames cost, and a different clock is a different run.
 *
 * A simulation that only advances in whole fixed steps cannot see a display - except through the one thing a
 * display decides, which is how many whole steps each frame buys, and therefore which step a recorded press
 * lands on. Tape version 2 lets a recording carry its frame times (`times`), and this file holds both halves
 * of what that means: that a reader which spends them replays exactly, and that a reader which spends someone
 * else's is flying a different run.
 *
 * Measured with `tools/retime.js` over a 60-second bot tape (seed 20261006, 2026-07-09), which reported the
 * recording as score 2172 / level 12 / kills 141 at 59s of game:
 *
 *   pace     frame ms          game time      first check    ending
 *   smooth   16.70..16.70ms    59s game       never          score 2172  level 12  kills 141  play
 *   jitter   13.70..19.70ms    12s game       check 120      score 180   level 1   kills 13   over
 *   hz30     33.33..33.33ms     8s game       check 120      score 59    level 1   kills 4    over
 *   hz144     6.94..6.94ms      6s game       check 120      score 42    level 1   kills 3    over
 *   stall    16.70..250.00ms    8s game       check 120      score 90    level 1   kills 6    over
 *
 * That table is the reason this file exists, and it says something plainer than it looks: **a tape is a
 * trajectory, not a policy.** The hands in a tape are reactions to the one trajectory they were recorded on;
 * shift the timing by three milliseconds a frame and they are reacting to a world that stopped existing two
 * seconds ago, and the ship is dead at 12 seconds instead of running the full minute. It is why a viewer, a
 * netplay tool, or a regression harness has to spend a tape's own clock and not one of its own choosing.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { recordRun, playTape, tapeWords, TAPE_VERSION } from '../tools/headless/record.js';
import { fingerprint } from '../tools/headless/digest.js';
import { PACES, pacingFor, spread } from '../tools/headless/pacing.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SEED = 20261006;

const game = await bootGame({ root: ROOT, seed: SEED, dpr: 1 });

/** One short run's hands, as it would come out of a file. */
async function record(options = {}) {
  await game.resetToTitle(SEED);
  const recorded = recordRun(game, Object.assign({ maxSeconds: 12, every: 30 }, options));
  return JSON.parse(JSON.stringify(recorded.tape));
}

test('a tape that says what its frames cost is replayed on those frames', async () => {
  const tape = await record();
  const times = pacingFor('jitter', tape.frames, tape.frameMs, { by: 3 });

  // Walk it once on the new clock, taking the checkpoints the run that clock produced.
  await game.resetToTitle(tape.seed);
  const checks = [];
  const paced = playTape(game, tape, {
    pacing: times,
    watch: (frame, g) => { if (frame % 30 === 0) checks.push({ f: frame, h: fingerprint(g) }); },
  });
  assert.ok(checks.length > 5, 'a 12s run should have written checkpoints: ' + checks.length);
  // Said out loud so this test cannot be satisfied by a reader that quietly ignores the pacing it was
  // handed: the new clock has to have changed the run, or the checks below would agree with anything.
  assert.notEqual(paced.firstDivergence, null,
    'the pacing did not change the run at all, so nothing below could fail');

  const v2 = Object.assign({}, tape, { version: TAPE_VERSION, times: times, checks: checks });
  assert.match(tapeWords(v2), /clock the display itself \(\d+ times\)/);

  // And now the claim: a reader that spends the tape's own times lands every one of them.
  await game.resetToTitle(v2.seed);
  const out = playTape(game, v2);
  assert.equal(out.firstDivergence, null, 'a version 2 tape did not replay on its own frame times');
  assert.equal(out.matched, out.checkpoints);
  assert.ok(out.matched > 5);
});

test('the same hands on a clock of somebody else\'s choosing are a different run', async () => {
  const tape = await record();
  for (const pace of ['jitter', 'hz30', 'hz144', 'stall']) {
    await game.resetToTitle(tape.seed);
    const out = playTape(game, tape, { pacing: pacingFor(pace, tape.frames, tape.frameMs, {}) });
    assert.notEqual(out.firstDivergence, null,
      pace + ' changed nothing, which is not what was measured on a longer tape (re-read this file)');
  }
  // The control: the pace the tape was written on moves nothing at all.
  await game.resetToTitle(tape.seed);
  const smooth = playTape(game, tape, { pacing: pacingFor('smooth', tape.frames, tape.frameMs, {}) });
  assert.equal(smooth.firstDivergence, null, 'the tape\'s own clock stopped being its own clock');
});

test('a version 1 tape still plays, and a newer one does not get guessed at', async () => {
  const tape = await record({ maxSeconds: 8 });
  assert.ok(!Array.isArray(tape.times), 'a plain recording should not be writing frame times yet');

  const legacy = Object.assign({}, tape, { version: 1 });
  await game.resetToTitle(legacy.seed);
  const out = playTape(game, legacy);
  assert.equal(out.firstDivergence, null, 'a version 1 tape stopped playing exactly');
  assert.ok(out.matched > 0);

  assert.throws(() => playTape(game, Object.assign({}, tape, { version: TAPE_VERSION + 1 })), /version/);
});

test('the paces mean what they say', () => {
  const stalls = pacingFor('stall', 720, 16.7, { stall: 250, every: 240 });
  const s = spread(stalls);
  assert.equal(s.least, 16.7);
  assert.equal(s.most, 250);
  assert.equal(stalls.filter((t) => t === 250).length, 3);

  const jitter = spread(pacingFor('jitter', 2000, 16.7, { by: 3 }));
  assert.ok(jitter.least >= 13.7 && jitter.most <= 19.7, 'jitter went outside its band');
  assert.ok(Math.abs(jitter.mean - 16.7) < 0.5,
    'a wandering clock should still average the tape it wanders over: ' + jitter.mean);

  assert.equal(pacingFor('hz30', 3, 16.7)[0], 1000 / 30);
  assert.deepEqual(PACES, ['smooth', 'jitter', 'hz30', 'hz144', 'stall']);
});

test.after(() => game.stop());
