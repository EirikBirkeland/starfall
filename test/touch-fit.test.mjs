/**
 * The thumb controls, on every phone the game is asked to fit.
 *
 * The touch controls are the only part of the interface a player touches, and until today nothing in the
 * suite had measured them at more than one window (test/tutorial.test.mjs asks that the lesson plate sits
 * above the dash button). These are the promises the layout makes in its comments - the two buttons share
 * a right edge without sharing pixels, the pause keeps out of the hull readout, the dash clears the XP
 * bar - written where they can fail.
 *
 * One real bug came out of writing this (8 Dec 2026): in a 320 px window the XP row ran into the dash's
 * ring - 1.5 px inside it with a level-100 row, and 1.7 px of margin with a level-2 row, so there was no
 * margin at all at that width. That is `render/hud.js`'s `xpRowX`, and it is tested here too.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { dashButton, pauseButton, stickReach, thumb } from '../src/input/touch.js';
import { drawTouch } from '../src/render/touch.js';
import { rightBlockBottom } from '../src/render/hud.js';
import { advanceToasts, clearToasts, pushAwardToast, toastLayout } from '../src/render/toast.js';

/** A full stack of awards, the way a boss schedule hands them out. */
const AWARDS = [['SUPERNOVA', 'score fifty thousand in one run'],
  ['STARFALL', 'score a hundred and fifty thousand in one run'],
  ['FIVE MINUTES', 'survive five minutes'], ['OLD HAND', 'reach level fifty in one run']];

const ROOT = path.resolve(import.meta.dirname, '..');

/** Every phone the game gets asked for, and the frame floor it refuses to go under. */
const PHONES = [[320, 320], [320, 480], [360, 640], [390, 844], [414, 896], [700, 1200], [1280, 720]];

const game = await bootGame({ root: ROOT, seed: 20261006, width: 320, height: 480 });
const world = game.world;

// The page has a finger: `hasFinger()` asks the browser and not the game, and the pause plate is painted
// only for a visit that could press it (input/touch.js).
globalThis.window.ontouchstart = null;
globalThis.navigator.maxTouchPoints = 1;

game.pressMouse(160, 240);
game.step();
game.releaseMouse();
world.player.invuln = Infinity;
world.spawnTimer = Infinity;

/** Put the controls on the glass in a W x H window, and return the frame's words plus the layout. */
function at(W, H, opts) {
  const setup = opts || {};
  game.setViewport(W, H);
  thumb.used = setup.thumb === undefined ? true : setup.thumb;
  world.player.level = setup.level || 2;
  world.player.xp = setup.xp || 0;
  world.xpNeed = setup.xpNeed || 2545;
  game.step(16);
  const before = game.texts().length;
  drawTouch(game.context, W, H);
  const words = game.texts().slice(before).filter((word) => !word.stroke)
    .map((word) => ({ text: word.text, left: word.x - word.w / 2, right: word.x + word.w / 2, y: word.y, w: word.w }));
  return {
    words: words,
    hud: game.texts().filter((word) => !word.stroke && word.text.startsWith('LEVEL '))
      .map((word) => ({ text: word.text, left: word.x - word.w / 2, right: word.x + word.w / 2,
        top: word.y - word.size * 0.72, bottom: word.y + 2, cx: word.x })),
    dash: dashButton(W, H),
    pause: pauseButton(W, H),
  };
}

/** Distance from a circle to a word's box; negative means the ring is through the word. */
function clearance(circle, box) {
  const nx = Math.max(box.left, Math.min(circle.x, box.right));
  const ny = Math.max(box.top, Math.min(circle.y, box.bottom));
  return Math.hypot(circle.x - nx, circle.y - ny) - circle.r;
}

test('both controls, and the word across each, stay on the glass', () => {
  for (const [W, H] of PHONES) {
    const seen = at(W, H);
    for (const name of ['dash', 'pause']) {
      const c = seen[name];
      assert.ok(c.x - c.r >= 0 && c.x + c.r <= W,
        `${W}x${H}: the ${name} disc runs ${c.x - c.r}..${c.x + c.r} across a ${W} px glass`);
      assert.ok(c.y - c.r >= 0 && c.y + c.r <= H,
        `${W}x${H}: the ${name} disc runs ${c.y - c.r}..${c.y + c.r} down a ${H} px glass`);
      const word = seen.words.find((each) => each.text === (name === 'dash' ? 'DASH' : 'PAUSE'));
      assert.ok(word !== undefined, `${W}x${H}: no ${name} to press: ${seen.words.map((w) => w.text)}`);
      assert.ok(word.left >= c.x - c.r && word.right <= c.x + c.r,
        `${W}x${H}: "${word.text}" runs ${word.left}..${word.right} outside the ${name} disc it names`);
    }
    // Two buttons on one edge, and the gap the layout promises between them.
    const gap = Math.hypot(seen.dash.x - seen.pause.x, seen.dash.y - seen.pause.y)
      - seen.dash.r - seen.pause.r;
    assert.ok(gap >= 0, `${W}x${H}: the dash and the pause overlap by ${(-gap).toFixed(1)} px`);
  }
});

test('the pause plate keeps out of the whole right-hand readout, leech meter and all', () => {
  // The pips, and the leech bar that hangs under them once the run has bought the line (game/leech.js).
  // Measured 8 Dec 2026: the plate clears the pips by 36 px in a 320x320 window, and the leech bar by 4
  // px in a window 300 px tall or shorter - thin, and written down rather than smoothed over, because no
  // phone is that short and the plate's floor is what keeps the two buttons from sharing a corner.
  world.upgrades.leech = 2;
  const bottom = rightBlockBottom();
  assert.ok(bottom >= 90, 'a run that owns the leech line reaches lower than the pips alone: ' + bottom);
  for (const [W, H] of PHONES.concat([[320, 260]])) {
    const seen = at(W, H);
    const margin = seen.pause.y - seen.pause.r - bottom;
    assert.ok(margin >= 3,
      `${W}x${H}: the pause plate climbs to ${Math.round(seen.pause.y - seen.pause.r)} and the readout`
        + ` reaches ${bottom}, so it has ${margin.toFixed(1)} px to breathe`);
  }
  world.upgrades.leech = 0;
});

test('an award plate never lies across the thumb\'s dash button', () => {
  // Four plates at once is what a boss schedule actually hands out, and on a phone the bottom of that
  // stack is where the dash lives. Measured before the floor was raised: at 320x480 the fourth plate came
  // to 48 px inside the disc, and at 320x320 the second plate 24 px inside it, for the four seconds the
  // plate holds - over the button a run is leaning on. An award not shown is banked and repeated on the
  // ending card; a swallowed dash is not.
  for (const [W, H] of PHONES) {
    game.setViewport(W, H);
    thumb.used = true;
    clearToasts();
    for (const [name, says] of AWARDS) pushAwardToast({ name: name, says: says, dust: 30 });
    advanceToasts(0.4);
    const dash = dashButton(W, H);
    const plates = toastLayout();
    for (const plate of plates) {
      const gap = clearance(dash, { left: plate.x, right: plate.x + plate.w, top: plate.y,
        bottom: plate.y + plate.h });
      assert.ok(gap >= 0, `${W}x${H}: the plate "${plate.name}" at ${plate.y.toFixed(0)}..`
        + `${(plate.y + plate.h).toFixed(0)} lies ${(-gap).toFixed(1)} px inside the dash disc`);
    }
    if (H >= 480) {
      assert.ok(plates.length >= 2,
        `${W}x${H}: a phone with room still gets its awards - only ${plates.length} were laid`);
    }
  }
  clearToasts();
});

test('the stick is a stick: a lean worth making, inside the glass', () => {
  // 46 px up is "a fidget and not a stick" and 90 px is where "a full lean costs a wrist", in the words
  // over those two numbers in input/touch.js. Checked at every phone size, plus the geometric half: a
  // full lean must travel less way than the shorter side of the window it is drawn in.
  for (const [W, H] of PHONES) {
    const reach = stickReach(W, H);
    assert.ok(reach >= 46 && reach <= 90,
      `${W}x${H}: a full lean is ${reach.toFixed(1)} px, outside the 46..90 px the layout promises`
        + ' (below it the stick is a fidget, above it it costs a wrist)');
    assert.ok(reach * 2 <= Math.min(W, H) + 0.5,
      `${W}x${H}: a full lean travels ${reach * 2} px on a ${Math.min(W, H)} px side`);
  }
});

test('the XP row keeps clear of the dash ring, and the whole row stays on the glass', () => {
  // The widest row a run ever writes, in the narrowest window: the case that used to sit inside the disc.
  const tight = at(320, 320, { level: 100, xp: 12345, xpNeed: 12345 });
  const row = tight.hud[0];
  assert.ok(row !== undefined, 'the XP row is painted');
  assert.ok(row.left >= 0 && row.right <= 320,
    `"${row.text}" runs ${row.left.toFixed(1)}..${row.right.toFixed(1)} in a 320 px glass`);
  const gap = clearance(tight.dash, row);
  assert.ok(gap >= 6,
    `"${row.text}" comes within ${gap.toFixed(1)} px of the dash ring; the ring is not translucent and `
      + 'a bright arc through the end of the row is a row you cannot read');
});

test('a window with room, or a hand on keys, keeps the row centred on its bar', () => {
  const wide = at(1280, 720, { level: 100, xp: 12345, xpNeed: 12345 });
  assert.equal(wide.hud[0].cx, 640, 'a desktop window sees the row centred, thumb or no thumb');
  const keys = at(320, 320, { level: 100, xp: 12345, xpNeed: 12345, thumb: false });
  assert.equal(keys.hud[0].cx, 160, 'and a keyboard run keeps the centred row at every width');
});
