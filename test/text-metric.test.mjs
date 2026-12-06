/**
 * The headless canvas's idea of how wide words are must stay a bound on a real browser, because every
 * fit test in this suite measures against it. `tools/headless/harness.js` keeps a table of character
 * classes for this; the numbers below are what a real face actually paints, recorded once, and they are
 * the reason the table has classes at all.
 *
 * Recorded 7 Dec 2026 in this sandbox's Chromium, in a proportional face (`Arial, sans-serif`, which
 * resolves to Liberation Sans - metric-compatible with Arial, and a fair stand-in for the Segoe UI and
 * SF Pro that a Windows or macOS player gets). `node tools/text-calibration.js` re-measures the whole
 * corpus against it whenever a browser is to hand; this test is the part worth keeping when one is not.
 *
 * Why a flat constant could not do this job, which is what it used to be (0.56 of the font size per
 * character): capitals are not the width of lower case. `THE WARDEN` needs 0.67 per character and an
 * ordinary sentence needs 0.46, so one number was stingy for the marks that get set in capitals - a
 * boss's name, a card's name, an award - and generous for everything else, which is how a fit test came
 * to bless a headline that overflows in a window.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { advanceOf } from '../tools/headless/harness.js';

/** Measured widths, px, in a real proportional face. See the header for where these came from. */
const MEASURED = [
  { text: 'THE WARDEN', size: 46, weight: 800, px: 309.22 },
  { text: 'THE ECLIPSE', size: 46, weight: 800, px: 301.61 },
  { text: 'THERMAL SHOCK', size: 20, weight: 800, px: 175.55 },
  { text: 'FROSTBITE', size: 20, weight: 800, px: 113.33 },
  { text: 'PIERCE', size: 20, weight: 800, px: 74.46 },
  { text: 'DAMAGE', size: 20, weight: 800, px: 88.89 },
  { text: 'MOUSE TO AIM \u00b7 HOLD LEFT TO FIRE', size: 15, weight: 800, px: 271.11 },
  { text: 'W A S D TO FLY', size: 15, weight: 800, px: 114.18 },
  { text: 'ENDLESS +15m', size: 11, weight: 600, px: 83.45 },
  { text: '1,287,432', size: 30, weight: 800, px: 133.46 },
  { text: 'reach level fifty in one run', size: 10, weight: 600, px: 123.92 },
  { text: 'A burning death feeds the leech twice.', size: 12, weight: 600, px: 218.71 },
  { text: 'Less lead to hold, and less of it missing.', size: 12, weight: 600, px: 230.04 },
  { text: 'a ring that turns, stops, and fires down its spokes', size: 13, weight: 600, px: 306.99 },
  { text: 'A body that comes apart alight and frozen takes the room around it with it.',
    size: 12, weight: 600, px: 424.04 },
];

/** What the harness estimate would be for a measured row. */
function estimate(row) {
  return row.size * advanceOf(row.text);
}

test('the estimate is never narrower than the real face, for any of these words', () => {
  for (const row of MEASURED) {
    const mine = estimate(row);
    assert.ok(mine >= row.px,
      `"${row.text}" at ${row.size} px/${row.weight} weighs ${row.px} px in a real face and the `
      + `harness says ${mine.toFixed(1)}: a fit test measured against a stingy estimate blesses type `
      + 'that walks off the box it was drawn in');
  }
});

test('and it is not so padded that a fit test starts shrinking type a browser has room for', () => {
  // The other direction, because "generous" without a limit is just a bigger number: an estimate far
  // above reality makes every fitter in the game shrink earlier than a player would need, and the tests
  // would then be describing a browser nobody has. Slack here is measured against the same words.
  const slack = MEASURED.map((row) => estimate(row) / row.px).sort((a, b) => a - b);
  const median = slack[Math.floor(slack.length / 2)];
  assert.ok(Math.max(...slack) <= 1.40,
    `the loosest word is padded by ${Math.max(...slack).toFixed(2)}x over a real face`);
  assert.ok(median <= 1.30,
    `the middle word is padded by ${median.toFixed(2)}x over a real face: the table has drifted`
      + ' from a bound into a guess');
});

test('no single number per character could have done either of the above', () => {
  // This is the whole argument for the class table, kept as a test so nobody re-flattens it. Each word
  // implies the flat coefficient it would need; the spread between the hungriest and the least hungry is
  // far wider than the room between bounding reality and padding it.
  const needed = MEASURED.map((row) => row.px / (row.size * row.text.length));
  const spread = Math.max(...needed) - Math.min(...needed);
  assert.ok(spread > 0.15,
    `the words here need between ${Math.min(...needed).toFixed(3)} and ${Math.max(...needed).toFixed(3)}`
      + ` characters - a spread of ${spread.toFixed(3)}, which one number cannot cover`);
  // And the proof that the old flat 0.56 failed: name the worst word it ever blessed.
  const flat = 0.56;
  const stung = MEASURED.filter((row) => flat * row.size * row.text.length < row.px);
  assert.ok(stung.length >= 5,
    `a flat 0.56 under-sizes ${stung.length} of these words, which is the bug being guarded`);
});
