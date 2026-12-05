// TRIBUTE: the fourth synergy (game/magnetar.js, game/mines.js) - mines 3 + magnetar 3, and every
// crack in the magnetar's field pays for another row of mines behind the ship.
//
// The other three synergies are about what a *death* does. This one is about two places the run has
// already made and the loot that joins them: the field lets go where the ship stands now, and the
// minefield is ground the ship has flown over. So what these tests hold is the one sentence the card
// sells - **the loot pays for the ground** - and the four things `game/mines.js` `layOnCrack` decides
// about it:
//
//   a crack lays a **row**, the line's own row: the same count, spaced behind the way the ship was
//     going, at the line's own spacing, with the line's own sound - `layDrop` and nothing else;
//   it lays it **where the ship is**, not where a mine already is, which is the whole difference
//     between adding ground and re-timing the ground that is there;
//   it **touches nothing already laid**. That is not a detail, it is the measurement: the first
//     version of this card lit the fuse of the nearest standing mine instead, and on 8 seeds at a
//     5-minute window that read 0.979x of a run's damage while 281 mines went off against 200,
//     because the nearest standing mine is the row the chase is already walking into. A trap pulled
//     early is a trap wasted, and the note on `BALANCE.upgrades.mines.weight` is the line saying so.
//     A run with this card blows *more* mines than a run without it and never blows one sooner;
//   and it costs the run **nothing of its own** - what goes off is a mine that is already priced, so
//     a body caught by a paid row loses exactly what it would have lost to one the beat dropped.
//
// And the control, because a synergy that does nothing without the card is not a synergy: a run with
// both parents and no tribute cracks, lays nothing, and leaves the field exactly as the beat left it.
//
// The scripted world's ship sits still in the middle of the arena pointing due north, so a row falls
// out due south of it at `gap` spacing and the first of the row is at the ship's own place. Every
// distance here is measured from the ship.

import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../src/game/balance.js';
import { feedField } from '../src/game/magnetar.js';
import { hasMines, layOnCrack } from '../src/game/mines.js';
import { effectOf, isSynergy, maxRanksOf, minesPerDropOf, needsOf } from '../src/game/upgrades.js';
import { scriptedRun, enemyAt, stepTheWorld } from '../tools/headless/scripted.js';

const MINES = BALANCE.upgrades.mines;
const MAG = BALANCE.upgrades.magnetar;
const GUN = BALANCE.bullets;
const STEP = BALANCE.sim.step;
const IMMORTAL = 1e9;

/** What one body inside a mine's blast loses, on a plain gun with no damage ranks. */
function weight() {
  return GUN.damage * MINES.weight;
}

/** A run wearing the two parents and, if it is asked to, the card that joins them. */
function flying(withCard) {
  const field = scriptedRun(1700 + (withCard ? 1 : 0));
  field.xpNeed = Infinity;
  field.upgrades.mines = 3;
  field.upgrades.magnetar = 3;
  if (withCard) field.upgrades.tribute = 1;
  return field;
}

/** Every mine the field holds, nearest to the ship first. The field is a pool and holds no order. */
function minesNear(field) {
  const ship = field.player;
  const laid = field.mines.laid;
  const rows = [];
  for (let i = 0; i < laid.count; i++) {
    const mine = laid.items[i];
    rows.push({ mine, d2: (mine.x - ship.x) ** 2 + (mine.y - ship.y) ** 2 });
  }
  rows.sort((a, b) => a.d2 - b.d2);
  return rows.map((row) => row.mine);
}

/** The mines that appeared between two reads of the field, in the order they were laid. */
function since(field, before) {
  const laid = field.mines.laid;
  const fresh = [];
  for (let i = 0; i < laid.count; i++) {
    const mine = laid.items[i];
    if (!before.includes(mine)) fresh.push(mine);
  }
  return fresh;
}

/** How many of the field have a lit fuse. */
function litCount(field) {
  let lit = 0;
  for (const mine of minesNear(field)) if (mine.fuse >= 0) lit++;
  return lit;
}

/** One step of the run, with whatever could pause it swept away first. */
function step(field) {
  field.xp = 0;
  field.freeze = 0;
  field.shards.clear();
  stepTheWorld();
}

/** Step for `seconds`, sweeping the same things every step. */
function runFor(field, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) step(field);
}

/**
 * Let the field crack: enough shards' worth in the bank, then one step for `updateMagnetar`. The
 * line's own beat is held off the step first, so the row counted below is the one the crack paid for
 * and not one the three-second clock happened to drop at the same instant.
 */
function crack(field) {
  field.mines.wait = 60;
  feedField(field, MAG.cost);
  step(field);
}

/** Lay a row of mines by stepping until one has finished winding up. */
function aRow(field) {
  runFor(field, MINES.arm + STEP * 2);
  assert.ok(field.mines.laid.count > 0, 'the line dropped something');
}

// --- the card ------------------------------------------------------------------

test('the card says what it does, and what it needs is written down', () => {
  assert.ok(isSynergy('tribute'), 'it is a synergy and not a line');
  assert.equal(effectOf('tribute'), 'A CRACK DROPS A ROW');
  assert.equal(maxRanksOf('tribute'), 1, 'and there is no second rank of it');
  const byLine = {};
  for (const need of needsOf('tribute')) byLine[need.line] = need.rank;
  assert.equal(byLine.mines, 3, 'mines three');
  assert.equal(byLine.magnetar, 3, 'magnetar three');
});

// --- the rule ------------------------------------------------------------------

test('a crack lays a row, and the row is the line\'s own row', () => {
  const field = flying(true);
  runFor(field, MINES.arm + STEP * 2);          // the beat has laid its first row by now
  const before = minesNear(field);
  assert.ok(before.length >= minesPerDropOf(field), 'a row is standing: ' + before.length);
  const droppedBefore = field.mines.dropped;

  crack(field);

  const fresh = since(field, before);
  assert.equal(fresh.length, minesPerDropOf(field),
    'a crack pays for one row, and a row is the rank of the line');
  assert.equal(field.mines.paid, 1, 'and the run counts the row the loot paid for');
  assert.equal(field.mines.dropped - droppedBefore, fresh.length,
    'and the row is counted by the line as ground it dropped, paid rows included');

  // The row falls out behind the ship the way every row does: at the ship's own place first, then
  // straight back along the way it was going, `gap` apart. A still ship pointing north drops south.
  const ship = field.player;
  for (let i = 0; i < fresh.length; i++) {
    assert.ok(Math.abs(fresh[i].x - ship.x) < 1e-6, 'the row is on the ship\'s own line, mine ' + i);
    assert.ok(Math.abs(fresh[i].y - (ship.y + i * MINES.gap)) < 1e-6,
      'and mine ' + i + ' is a gap behind the last');
    assert.equal(fresh[i].arm, MINES.arm, 'and it is winding up like any other mine in a row');
  }

  // ...and a row is a row: once it has wound up it is ground like any other, which is what makes it
  // worth paying for rather than watching.
  runFor(field, MINES.arm + STEP);
  for (const mine of fresh) assert.equal(mine.arm, 0, 'and it is standing by then');
});

test('a crack does not touch the ground that is already laid', () => {
  const field = flying(true);
  runFor(field, MINES.arm + STEP * 2);
  runFor(field, MINES.cycle);                   // two rows standing, neither lit
  const before = minesNear(field);
  assert.ok(before.length >= 2 * minesPerDropOf(field), 'two rows are standing');
  for (const mine of before) assert.equal(mine.fuse, -1, 'and nothing is going off yet');

  crack(field);

  // This is the finding the card is built on, held as a test: the loot pays for *more* ground and
  // re-times none of it. A mine that was waiting to be walked into is still waiting after a crack.
  for (const mine of before) {
    assert.equal(mine.fuse, -1, 'the crack left this mine to its own fate');
    assert.equal(mine.arm, 0, 'and did not un-arm it either');
  }
  assert.equal(litCount(field), 0, 'so the field has one more row and no more explosions');
});

test('and with no card, the same crack lays nothing at all', () => {
  const field = flying(false);
  runFor(field, MINES.arm + STEP * 2);
  const before = minesNear(field);

  crack(field);

  assert.equal(field.mines.paid, 0, 'and no row is counted by a run that owns no card');
  assert.equal(since(field, before).length, 0, 'the crack came and went and the ground waited');
});

// --- what it costs --------------------------------------------------------------

test('what a paid row is worth is the line\'s own price', () => {
  const field = flying(true);
  // One mine standing well away from the ship and from any row, so the hull that comes off the body
  // below is this blast's and not a neighbour's: mines are 56 px apart and a body big enough to
  // stand on one is near enough to light the next one (test/mines.test.mjs owns that).
  runFor(field, MINES.arm + STEP * 2);
  field.mines.laid.clear();
  const mine = field.mines.laid.spawn();
  mine.x = field.player.x;
  mine.y = field.player.y - 400;
  mine.arm = 0;
  mine.life = MINES.life;
  mine.fuse = -1;

  // A crack pays for a row, and this is not it: light this one by hand and step onto it.
  const body = enemyAt('tank', mine.x, mine.y, IMMORTAL);
  body.hpBefore = body.hp;
  runFor(field, MINES.fuse + STEP * 3);
  assert.equal(body.hpBefore - body.hp, weight(),
    'one mine, one blast - the paid row adds ground and not a second price');
  assert.equal(field.mines.hit, 1, 'and the field counts the body as its own line caught it');
});

test('a run that has not taken the line has no ground to pay for', () => {
  const field = scriptedRun(1701);
  field.xpNeed = Infinity;
  field.upgrades.magnetar = 3;
  field.upgrades.tribute = 1;
  assert.ok(!hasMines(field), 'the mine line is not there');
  assert.equal(layOnCrack(field), false, 'and the card will not lay a row on it');
  assert.equal(field.mines.paid, 0);
  assert.equal(field.mines.laid.count, 0, 'which is to say the field is still empty');
});