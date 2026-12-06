/**
 * A tape a browser can be handed back.
 *
 * The viewer (`viewer/index.html`) is only worth what it claims: that the frames it paints are the frames
 * that happened. That claim has one enemy, and it is not the simulation - it is the browser's own pointer.
 * Measured under Chromium on 2026-07-09: a `MouseEvent` built with `clientX: 640.9` arrives at a listener as
 * `640`, while a `PointerEvent` built the same way arrives as `640.9`. This game reads mouse events
 * (src/input/mouse.js), so a tape whose aim falls between pixels cannot be handed to a browser at all: the
 * page aims up to a pixel away, and the run parts company with the recording at the first frame where that
 * pixel matters - measured on a 60-second bot tape, the two ran apart at frame 140, where the browser's shot
 * hit a body the recording's missed, and they never agreed again.
 *
 * So the harness can round a pointer the way a browser does (`pointerRound`), and
 * `tools/replay.js --round-pointer` writes a tape of that kind: every aim in it is a whole CSS pixel, and it
 * is the thing the viewer can prove outright. Which it does - measured by hand in real Chromium
 * (`.scratch/viewer-probe.mjs`, 2026-07-09): 59 of 59 checkpoints agreed on a 60-second rounded tape, rewinds
 * included, and the whole-tape verdict read "identical to the recording". Stepping cost about 55 frames a
 * second in this sandbox, which only has software GL.
 *
 * One boot per process, like every harness file, so this file is the rounded side and `test/replay.test.mjs`
 * holds the exact side.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { recordRun, playTape, tapeWords, TAPE_VERSION } from '../tools/headless/record.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SEED = 20261006;

const game = await bootGame({ root: ROOT, seed: SEED, dpr: 1, pointerRound: true });

/** The pointer events in a tape, and how many of them fell between whole pixels. */
function aims(tape) {
  let count = 0;
  let fractional = 0;
  for (const event of tape.events) {
    if (typeof event.clientX !== 'number') continue;
    count++;
    if (event.clientX % 1 !== 0 || event.clientY % 1 !== 0) fractional++;
  }
  return { count: count, fractional: fractional };
}

test('the stub can round a pointer the way a browser does', () => {
  assert.equal(game.pointerPrecision, 'rounded', 'the stub said something other than what it is');
});

test('a rounded tape aims where a real mouse could have rested', async () => {
  await game.resetToTitle(SEED);
  const recorded = recordRun(game, { maxSeconds: 14, every: 30 });
  const tape = JSON.parse(JSON.stringify(recorded.tape));

  assert.equal(tape.version, TAPE_VERSION);
  assert.equal(tape.pointer, 'rounded', 'the tape did not say how its pointer was made');
  const seen = aims(tape);
  assert.ok(seen.count > 0, 'the run never aimed at anything, so this would prove nothing');
  assert.equal(seen.fractional, 0, 'a rounded tape kept ' + seen.fractional + ' aims between pixels');
  assert.ok(tapeWords(tape).includes('pointer rounded'), 'the listing hid how the pointer was made');

  // Rounding is not free, and saying so is the point: the same seed and the same policy flown with a browser's
  // aim is a different run, not a worse one (the exact 60s run scored 2172, this one 1711).
  await game.resetToTitle(tape.seed);
  const out = playTape(game, tape);
  assert.equal(out.firstDivergence, null, 'a rounded tape stopped replaying: ' + JSON.stringify(out.firstDivergence));
  assert.ok(out.matched > 0, 'the tape carried no checkpoints to agree with');
  assert.equal(out.matched, out.checkpoints, 'not every checkpoint agreed: ' + out.matched + ' of ' + out.checkpoints);
  assert.equal(out.end.score, tape.end.score);
  assert.equal(out.end.kills, tape.end.kills);
});
