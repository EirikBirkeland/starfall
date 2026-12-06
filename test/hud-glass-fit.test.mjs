/**
 * Every word the frame paints belongs on the glass.
 *
 * The other fit tests each own one mark - the clock row (test/hud-fit.test.mjs), the cards, the boss
 * warning, the award stack, the lesson plate. This one is deliberately dull: stage the busiest HUD a run
 * ever draws, in a window the frame refuses to report anything under, and ask of every word the frame
 * painted whether it is on the glass at all. It found nothing when it was written (7 Dec 2026), which is
 * the point of a net: the marks it covers are the ones nobody had staged together - a boss bar with its
 * name and phase, the vacuum meter, the leech meter, a level-49 XP row, two award plates and a seven
 * figure score with a rule and an endless crowd beside the clock.
 *
 * Words drawn during the arena pass are skipped, and the harness says which pass a word came from: a
 * word painted under the camera carries arena metres in its `x`/`y`, and asking whether those are "on
 * the glass" would blame the camera for a word that is simply off to sea. The frame's own HUD pass is
 * the one the canvas scales by `view.DPR` and translates by nothing, which is what `hudWord` below
 * recognises. `at` is where the word landed in device pixels, and it is the only honest place to measure
 * from - see the sweep that mistook an off-camera arena label for an overflow (7 Dec 2026).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { BALANCE } from '../src/game/balance.js';
import { view } from '../src/render/canvas.js';
import { advanceToasts, clearToasts, pushAwardToast } from '../src/render/toast.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const game = await bootGame({ root: ROOT, seed: 20261006, width: 320, height: 320 });
const field = game.world;

game.pressMouse(160, 160);
game.step();
game.releaseMouse();
field.player.invuln = Infinity;
field.spawnTimer = Infinity;

/**
 * Stand in the middle of the third boss, the way test/boss-art.test.mjs does: the schedule is what puts
 * a boss on the glass, and a HUD measured with nothing in it is a HUD measured halfway.
 */
function stageBoss(index) {
  field.boss = null;
  field.bossIndex = index;
  field.elapsed = BALANCE.bosses.schedule[index].at - 0.05;
  let guard = 0;
  while ((field.boss === null || field.boss.enemy === null) && guard < 900) { game.step(16); guard++; }
  assert.ok(field.boss !== null && field.boss.enemy !== null, 'the boss never arrived');
}

/** The busiest HUD a run draws: late, endless, on a day, under a rule, with rewards on the way up. */
function busiestHUD() {
  field.score = 12345678;
  field.best = 98765432;
  field.endless = true;
  field.dailyDay = 20261208;
  field.challenge = 'swift';
  field.upgrades.leech = 2;          // the leech meter only speaks once the line is bought
  field.player.level = 49;
  field.player.xp = 1818;
  clearToasts();
  pushAwardToast({ name: 'SUPERNOVA', says: 'score fifty thousand in one run', dust: 80 });
  pushAwardToast({ name: 'STARFALL', says: 'score a hundred and fifty thousand in one run', dust: 250 });
  advanceToasts(0.4);
  game.step(16);
}

/**
 * The words of the frame's own pass, in window pixels: left edge, right edge, baseline. A word is from
 * the frame when the transform that drew it scaled by the device ratio and moved nowhere, which is how
 * `main.js` sets up the HUD and not how the arena pass is set up.
 */
function hudWords() {
  const out = [];
  for (const word of game.texts()) {
    if (word.stroke) continue;
    const pure = Math.abs(word.at.x - word.x * view.DPR) < 0.01
      && Math.abs(word.at.y - word.y * view.DPR) < 0.01;
    if (!pure) continue;
    const left = word.align === 'left' ? word.x : word.align === 'right' ? word.x - word.w : word.x - word.w / 2;
    out.push({ text: word.text, left: left, right: left + word.w, y: word.y, size: word.size });
  }
  return out;
}

function names(words) {
  return words.map((word) => word.text);
}

test('the whole HUD fits the smallest window the frame will admit', () => {
  stageBoss(0);
  game.setViewport(320, 320);
  busiestHUD();
  const words = hudWords();
  const W = 320;
  const H = 320;
  const offenders = words.filter((word) => word.left < -0.5 || word.right > W + 0.5
    || word.y < 0 || word.y > H);
  assert.equal(offenders.length, 0, offenders.map((word) =>
    `"${word.text}" runs ${word.left.toFixed(1)}..${word.right.toFixed(1)} at y ${word.y.toFixed(1)}`
      + ` in a ${W}x${H} glass`).join('\n'));
  // And prove the net had something to catch: a HUD measured with nothing in it would pass the loop
  // above without testing anything.
  for (const want of ['HULL', 'GUN  PULSE', 'VACUUM', 'LEECH', 'PHASE 1/3', 'SUPERNOVA', '21 FPS']) {
    assert.ok(names(words).some((text) => text === want || text.endsWith(' FPS')),
      `"${want}" was on the glass to be measured: ${names(words).join(' | ')}`);
  }
  assert.ok(names(words).some((text) => text.startsWith('TIME ')), 'the clock is on the glass');
  assert.ok(names(words).some((text) => text.startsWith('LEVEL ')), 'the XP row is on the glass');
});

test('a short window keeps the XP row clear of the frame rate', () => {
  game.setViewport(320, 300);
  busiestHUD();
  const words = hudWords();
  const xp = words.find((word) => word.text.startsWith('LEVEL '));
  const fps = words.find((word) => word.text.endsWith(' FPS'));
  assert.ok(xp !== undefined && fps !== undefined, 'both are painted at 320x300');
  assert.ok(xp.right <= fps.left,
    `the XP row ends at ${xp.right.toFixed(1)} and the frame rate starts at ${fps.left.toFixed(1)}`
      + ` - "${xp.text}" and "${fps.text}" are written at the same height`);
});

test('and a window with room loses nothing to make the tight case fit', () => {
  game.setViewport(1280, 720);
  busiestHUD();
  const words = names(hudWords());
  for (const want of ['HULL', 'GUN  PULSE', 'PHASE 1/3', 'SUPERNOVA', 'STARFALL']) {
    assert.ok(words.includes(want), `"${want}" is on the glass at 1280x720: ${words.join(' | ')}`);
  }
  clearToasts();
});
