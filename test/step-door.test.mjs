/**
 * The fixed-step door: handing the page a frame whose timestamp the caller chose.
 *
 * A browser gives this game the real elapsed time (clamped at 50 ms), so its frames are not a fixed step -
 * which is why a tape recorded in a browser does not replay byte for byte under a headless tool, and why the
 * tape viewer PLAN asks for needs a door it did not have: something that can say *this* is the next frame's
 * timestamp, at whatever rate a playhead likes, and get the same world the display would have got. That door
 * is `STARFALL.stepAt` in main.js, and the harness forwards it, so this file can hold it:
 *
 *   a frame handed in is the same frame the display would have handed - same seed, same inputs, same world;
 *   while a playhead holds the clock, a frame the display queued is dropped rather than run (the queued one
 *     was asked for before the playhead existed, and the playhead does not owe it);
 *   giving the clock back resumes the display, starting as a first frame again;
 *   the world only ever moves in whole fixed steps, whoever is timing it;
 *   and a timestamp that goes backwards steps nothing, rather than winding time back - a viewer that scrubs
 *     left restarts and steps forward, which is what tools/replay.js already does headlessly.
 *
 * One boot per process, like every harness test (tools/headless/bot.js), so the "two paths agree" test runs
 * both on the one page: the display's way first, then `resetToTitle` - which reseeds and reloads the step
 * clock exactly as a fresh page does - and the playhead's way second.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { BALANCE } from '../src/game/balance.js';
import { STATE } from '../src/game/state.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const game = await bootGame({ root: ROOT, seed: 20261006 });
const field = game.world;

const STEP = BALANCE.sim.step;          // seconds, and the only amount the sim ever moves by
const FRAME_MS = 16.7;                  // the cadence every headless tool has used since milestone 1

/** What the run looks like right now, reduced to what two paths must agree on. */
function fingerprint() {
  return JSON.stringify([
    field.state,
    Number(field.elapsed.toFixed(9)),
    field.score,
    Number(field.player.x.toFixed(6)),
    Number(field.player.y.toFixed(6)),
  ]);
}

/** Back to a fresh title on the same seed, and launch a run that holds the stick up. */
async function launch() {
  await game.resetToTitle(20261006);
  game.key('Space', true);            // the launch key
  game.key('Space', false);
  game.key('KeyW', true);             // and a hand on the stick, so the world has to move
  game.step(FRAME_MS);
  assert.equal(field.state, STATE.PLAY, 'the launch key launched the run');
}

/**
 * Lay down a playhead timeline. A fresh page's first frame is a baseline - it establishes `last` and steps
 * nothing - and `resetClock` is what the harness already does between runs on one boot for exactly that
 * reason; a playhead that starts a new timeline owes the same, or its first timestamps land behind the one the
 * display last used and get clamped to nothing.
 */
function playhead(from = 0) {
  game.resetClock();
  return (i) => game.stepAt(from + i * FRAME_MS);
}

test('a frame handed in is the frame the display would have handed', async () => {
  await launch();
  for (let i = 0; i < 120; i++) game.step(FRAME_MS);
  const byDisplay = fingerprint();

  await launch();
  const step = playhead();
  // 121 calls for 120 timed frames: the playhead's first is its baseline, exactly as a fresh page's first
  // frame steps nothing (core/clock.js), and the display's own first frame was spent in `launch` above.
  for (let i = 1; i <= 121; i++) step(i);
  const byPlayhead = fingerprint();

  assert.equal(byPlayhead, byDisplay, 'the same 120 frames, timed by a caller instead of a display');
  assert.equal(game.stepMode(), true, 'a playhead took the clock and never gave it back');
  game.stepLive();
  assert.equal(game.stepMode(), false, 'and let it go again');
});

test('while a playhead holds the clock, the display gets dropped rather than obeyed', async () => {
  await launch();
  playhead()(1);
  const held = fingerprint();
  assert.equal(game.stepMode(), true);

  // The frame the display queued before the playhead existed, and ten after it. None of them are the
  // playhead's frames, so none of them may move the world.
  for (let i = 0; i < 11; i++) game.step(FRAME_MS);
  assert.equal(fingerprint(), held, 'a display frame ran while a playhead had the clock');

  game.stepLive();
  const before = fingerprint();
  game.step(FRAME_MS);        // a hand-back is a first frame, which steps nothing...
  game.step(FRAME_MS);        // ...and the one after it is the display's again
  assert.notEqual(fingerprint(), before, 'after `stepLive` the display is the clock again');
});

test('the world moves in whole steps, whoever is timing it', async () => {
  await launch();
  const step = playhead();
  for (let i = 1; i <= 300; i++) step(i);
  const steps = field.elapsed / STEP;
  assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6,
    `the sim advanced by ${steps} steps, which is not a whole number of them`);
  game.stepLive();
});

test('a timestamp that goes backwards stands still instead of going back', async () => {
  await launch();
  const step = playhead();
  step(1);
  const forward = fingerprint();
  step(2);
  const later = fingerprint();
  assert.notEqual(later, forward, 'a frame of play changed nothing');

  step(1);                              // the playhead scrubs left
  assert.equal(fingerprint(), later, 'a backwards timestamp must not wind the run back');
  game.stepLive();
});
