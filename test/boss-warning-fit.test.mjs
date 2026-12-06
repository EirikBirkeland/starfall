// The name that goes up before a boss does is fitted to the glass, and it keeps clear of the HUD.
//
// Two promises, both of which the code was making in prose and neither of which anything held:
//
// **It fits.** The sentence under the name has been fitted to the window for a long time, with the
// reason written next to it - "a warning that runs off the edge explains nothing". The name above it
// was painted at a fixed 46 px and never asked. Measured in a real browser (6 Dec 2026): at 46 px
// `THE ECLIPSE` is 304 px wide and `THE WARDEN` is 276, and the glass can be 320 px wide - that is
// the floor `render/canvas.js` will not report under - so the name crossed a 320 window from edge to
// edge and kept none of the 28 px margin the line below it is careful to leave.
//
// **It is where the HUD's words are not.** The name lands at a share of the window's height, which is
// a fine answer at 720 px and a poor one at 320, where 0.34 of the glass is *inside* the block of
// score, best, clock and gun. That is not a line to invent: `render/hud.js` already keeps one,
// `VACUUM_AT`, "under the GUN line's baseline", for the same question one line further down. So the
// top of the name - not its baseline - is held below it.
//
// The measurements here come from the headless canvas, which answers `measureText` with about 93% of
// what a real face measures (measured 6 Dec 2026: it says 258 px for a 46 px `THE WARDEN` that
// Chromium measures at 276). That is worth saying out loud, because the header of
// test/card-fit.test.mjs describes the estimate as generous: for capitals in an 800 weight it is a
// little stingy instead, so a fit test in here can pass at a width a browser would already overflow.
// The eclipse is the name that still catches it - 283 px in here, 304 in a browser, against 264 of
// usable glass - and the browser screenshots beside the real numbers are what settled the fix.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { BALANCE } from '../src/game/balance.js';
import { bossWarningBand } from '../src/render/hud.js';
import { advanceToasts, clearToasts, pushAwardToast, toastLayout } from '../src/render/toast.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const WARN_MARGIN = 28;    // px render/hud.js keeps clear at either edge
const HUD_BOTTOM = 118;    // VACUUM_AT: the line under the HUD's four words
const CAP_OF_SIZE = 0.72;  // how much of a font size a capital stands up

const game = await bootGame({ root: ROOT, seed: 11, width: 320, height: 320 });
const field = game.world;

// The title screen draws a menu crowd and no ship, so a run has to be launched before there is a
// HUD to measure, and the ship has to be made of steel before it is left to idle in one (both moves
// are the ones test/boss-art.test.mjs makes for the same reason).
game.pressMouse(160, 160);
game.step();
game.releaseMouse();
field.player.invuln = Infinity;
field.spawnTimer = Infinity;    // no crowd to fight while the warning is being measured

/** Stop the frame in the middle of the warning for schedule[index], in a W x H window. */
function stage(index, W, H) {
  game.setViewport(W, H);
  field.boss = null;
  field.bossIndex = index;
  field.elapsed = BALANCE.bosses.schedule[index].at - 0.05;
  let guard = 0;
  while (field.boss === null && guard < 600) { game.step(16); guard++; }
  assert.ok(field.boss !== null && field.boss.enemy === null,
    `schedule[${index}] never stood in its warning`);
  game.step(16);
}

/** The painted name, as the frame put it on the glass. */
function nameWord(name) {
  const word = game.texts().find((each) => each.text === name && !each.stroke);
  assert.ok(word !== undefined, `the glass never said ${name}: `
    + game.texts().map((each) => each.text).join(' | '));
  return word;
}

test('the name keeps the margin the sentence under it keeps, at the narrowest glass', () => {
  stage(2, 320, 320);
  const eclipse = BALANCE.bosses.eclipse.name;
  const word = nameWord(eclipse);
  assert.ok(word.w <= 320 - WARN_MARGIN * 2,
    `"${eclipse}" is ${word.w.toFixed(0)} px wide at size ${word.size.toFixed(1)} in a 320 px glass:`
    + ` that is ${((320 - word.w) / 2).toFixed(0)} px at each edge, and the line below the name`
    + ` keeps ${WARN_MARGIN}`);
});

test('the name is held below the four HUD words in a short window', () => {
  stage(0, 320, 320);
  const warden = BALANCE.bosses.warden.name;
  const word = nameWord(warden);
  const top = word.y - word.size * CAP_OF_SIZE;
  assert.ok(top >= HUD_BOTTOM,
    `the top of "${warden}" is at ${top.toFixed(1)} and the HUD writes its last line's baseline at`
    + ` ${HUD_BOTTOM}, so the name was written across the clock`);
});

test('and a window with room sees exactly the name it always saw', () => {
  stage(0, 1280, 720);
  const warden = BALANCE.bosses.warden.name;
  const word = nameWord(warden);
  assert.equal(word.size, 46, 'no shrink where there is room for 46 px');
  assert.ok(Math.abs(word.y - 720 * 0.34) < 1,
    'and it sits where it always sat, a share of the way down the glass: ' + word.y.toFixed(1));
});

test('an award steps past the alarm instead of lying across it', () => {
  // The alarm is the one mark on the glass that says "in a moment, move", and awards bunch on the boss
  // schedule - `FIVE MINUTES` at 300 s, the Warden at 300 s - so the two really do arrive together. The
  // stack's answer is to step past the band, the same way it already steps past the thumb's tutorial
  // plate: moving an award beats hiding one. Decided 7 Dec 2026, as the priority order alarm > tutorial
  // > awards; the geometry that made it necessary is written up in PLAN.
  stage(0, 320, 320);
  const band = bossWarningBand(320);
  assert.ok(band !== null, 'a warning is up, so there is a band to keep clear of');
  clearToasts();
  pushAwardToast({ name: 'FIVE MINUTES', says: 'survive five minutes', dust: 30 });
  pushAwardToast({ name: 'QUARTER HOUR', says: 'survive fifteen minutes', dust: 120 });
  advanceToasts(0.4);
  const stack = toastLayout();
  for (const plate of stack) {
    assert.ok(plate.y + plate.h <= band.top || plate.y >= band.bottom,
      `"${plate.name}" rests at ${plate.y.toFixed(0)}..${(plate.y + plate.h).toFixed(0)} across the`
      + ` alarm's band at ${band.top.toFixed(0)}..${band.bottom.toFixed(0)}`);
  }
  // At this size the alarm owns the middle of the glass and there is nowhere to step to: the one plate
  // that fits above the band is inside it, and the first plate below it would end 268.1 px down a 320 px
  // glass, one pixel past the room the XP bar keeps (measured 7 Dec 2026). So the awards wait. That is
  // not an award lost - game/awards.js banks each one the moment it is earned and the ending card writes
  // the whole set out - and it is the same standing that already refuses a fifth plate.
  assert.equal(stack.length, 0, 'the alarm holds the glass at 320 px, and the awards wait for it');
  // ...and it is the alarm that took them, not a stack that stopped working.
  field.boss = null;
  advanceToasts(0.4);
  assert.equal(toastLayout().length, 2, 'the same two plates come back the moment the warning is down');
  clearToasts();
  stage(0, 320, 320);
});

test('a desktop window with an alarm up still shows all four awards, clear of the band', () => {
  stage(0, 1280, 720);
  const band = bossWarningBand(720);
  clearToasts();
  for (const award of ['FIVE MINUTES', 'QUARTER HOUR', 'BUILT DIFFERENT', 'OLD HAND']) {
    pushAwardToast({ name: award, says: 'for the sake of the test', dust: 30 });
  }
  advanceToasts(0.4);
  const stack = toastLayout();
  assert.equal(stack.length, 4, 'there is room for the whole stack, above and below the alarm together');
  for (const plate of stack) {
    assert.ok(plate.y + plate.h <= band.top || plate.y >= band.bottom,
      `"${plate.name}" rests at ${plate.y.toFixed(0)}..${(plate.y + plate.h).toFixed(0)} across the`
      + ` alarm's band at ${band.top.toFixed(0)}..${band.bottom.toFixed(0)}`);
  }
  clearToasts();
  field.boss = null;
  assert.equal(bossWarningBand(720), null, 'and with no warning up, there is no band to keep clear of');
});
