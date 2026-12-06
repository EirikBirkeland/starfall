// The clock row of the HUD, on the narrowest window the frame is willing to report.
//
// `render/canvas.js` refuses to tell the game about a window under 320 px on a side, so that is the size the
// interface has to survive. The panels have had fit tests for a long time (test/card-fit.test.mjs,
// test/hangar-fit.test.mjs, test/end-card-fit.test.mjs); the HUD's top-left row had not, and it is the one
// line that grows with the run: `TIME … LV n`, then `ENDLESS +12m` once the schedule has been outlasted,
// then `TODAY 12-06` on a daily, then the rule on a challenged run - each written after the end of the
// previous one. With a seven-figure score and all three marks at once that row measured **404 px wide in a
// 320 px window** (session 240, measured off the harness's own word records, which carry the `x` and the
// measured `w` of every word a frame paints), so the rule was running 84 px off the glass and being cut.
//
// `render/hud.js` now measures the row before painting any of it and drops the least necessary mark until
// it fits, in this order: the day first (the title and the ending card both say it too), then ENDLESS (a
// status, not something to act on), then the rule last - a run flown under NO DASH or ONE HULL has to keep
// being told so. The clock and the level are never dropped. These tests hold the fit *and* the order, and
// one of them holds the other direction too: a window with room still says all three, so the clamp cannot
// quietly eat marks on a normal display.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { bootGame } from '../tools/headless/harness.js';
import { PALETTE } from '../src/core/palette.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = 20261006;
const game = await bootGame({ root: ROOT, seed: SEED, dpr: 1 });
const world = game.world;

/** The longest rule name there is (game/challenges.js `swift`). */
const RULE = 'SWIFT CROWD';

/**
 * Fly the worst row the line can be handed - fat score, fat best, endless, a daily, under the longest rule -
 * in a window of the size asked for, and give back the words it painted.
 */
async function worstRowAt(w, h) {
  await game.resetToTitle(SEED);
  game.setViewport(w, h);
  game.step();
  game.pressMouse(Math.round(w / 2), Math.round(h / 2));
  game.step();
  world.score = 1287432;
  world.best = 9999999;
  world.endless = true;
  world.elapsed = 742;                 // 12m22s, so the clock is not a short word either
  world.player.level = 56;
  world.dailyDay = 20261206;
  world.challenge = 'swift';
  game.step();
  return game.texts().filter((t) => /TIME|ENDLESS|TODAY|CROWD/.test(t.text));
}

/** Where a painted word ends, given the alignment it was drawn with. */
function rightEdge(t) {
  if (t.align === 'right') return t.x;
  if (t.align === 'center') return t.x + t.w / 2;
  return t.x + t.w;
}

function said(words, needle) {
  return words.find((t) => t.text.includes(needle));
}

const NARROW = [[320, 320], [400, 300], [480, 360], [640, 360], [960, 540], [1280, 720]];

test('the clock row never runs off a window the frame will hand the game', async () => {
  for (const [w, h] of NARROW) {
    const words = await worstRowAt(w, h);
    assert.ok(words.length >= 2, 'nothing of the clock row was painted at ' + w + 'x' + h);
    for (const t of words) {
      assert.ok(rightEdge(t) <= w + 0.5,
        `${JSON.stringify(t.text)} ends at ${rightEdge(t).toFixed(0)}px in a ${w}px window`);
    }
  }
});

test('a window with room still says all three marks, in their own colours', async () => {
  const words = await worstRowAt(1280, 720);
  const endless = said(words, 'ENDLESS');
  const day = said(words, 'TODAY');
  const rule = said(words, RULE);
  assert.ok(endless, 'a wide window dropped ENDLESS: ' + words.map((t) => t.text).join(' | '));
  assert.ok(day, 'a wide window dropped the day: ' + words.map((t) => t.text).join(' | '));
  assert.ok(rule, 'a wide window dropped the rule: ' + words.map((t) => t.text).join(' | '));
  // The colours are part of what the words mean: gold is a reward, dim blue is where the arena came
  // from, pink is the thing that hurts you. Measuring the row must not have flattened them.
  assert.equal(endless.ink, PALETTE.elite, 'ENDLESS is not written in the reward gold');
  assert.equal(day.ink, PALETTE.uiDim, 'the day is not written in the cool dim blue');
  assert.equal(rule.ink, PALETTE.pink, "the rule is not written in the pink of harm");
});

test('what comes off first is the day, and the rule is the last to go', async () => {
  const middle = await worstRowAt(400, 300);
  assert.ok(!said(middle, 'TODAY'), 'the day was kept while a narrower mark was dropped');
  assert.ok(said(middle, 'ENDLESS'), 'ENDLESS should outlast the day');
  assert.ok(said(middle, RULE), 'the rule should outlast the day');

  const tight = await worstRowAt(320, 320);
  assert.ok(!said(tight, 'TODAY'), 'the day survived the tightest window');
  assert.ok(!said(tight, 'ENDLESS'), 'ENDLESS survived the tightest window');
  assert.ok(said(tight, RULE),
    'the rule is the last thing that should come off - a NO DASH run has to keep being told: '
    + tight.map((t) => t.text).join(' | '));
});

test('the clock and the level are never the thing that gets dropped', async () => {
  const tight = await worstRowAt(320, 320);
  const clock = said(tight, 'TIME');
  assert.ok(clock, 'the clock row is missing altogether at 320x320');
  assert.ok(clock.text.includes('LV 56'), 'the level went missing with it: ' + clock.text);
  assert.ok(rightEdge(clock) <= 320 + 0.5, 'the clock on its own does not fit 320px: '
    + rightEdge(clock).toFixed(0) + 'px - the marks cannot be what is saving this');
});
