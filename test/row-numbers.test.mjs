/**
 * Nothing in the table may be set to a number the sim would divide by.
 *
 * Session 221 found a crash by mutating a balance row - parking one kind's speed at zero turned up
 * bodies with a NaN hull, and a NaN hull slipped past the "is it still alive" filter and got killed
 * twice. That hunt went through every division in `src/game` (74 sites with a runtime value under
 * the bar) and every one of them is already guarded:
 *
 *   `hypot(dx, dy) || 1`          - the shove and aim maths: arc, blast, mines, missiles, nova,
 *                                   orbitals, pickups, player, vacuum, bullets
 *   `if (dist === 0) return`      - afterimage-free steering in kinds, dashDirection in player
 *   `if (d2 > separationEpsilon)` - crowd separation, so two bodies standing in one spot are left
 *                                   alone instead of being pushed in a direction that does not exist
 *   `if (perCycle === 0)`, `if (total === 0)`, `if (gapRun <= 0)`, `stageTime > 0 ? ... : 1`
 *
 * So a zero in a row is not currently a crash - which is exactly why it can be added by the next row
 * anybody writes. These two rules keep the table on the side the code already stands on.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../src/game/balance.js';

// Names that some part of the sim divides by, or multiplies a cadence by, with the site that does it.
const DIVISORS = [
  ['every', 'game/vacuum.js `next`, game/magnetar.js, game/mines.js'],
  ['cycle', 'game/nova.js `nova.beat = spec.cycle / perCycle`'],
  ['perCycle', 'game/nova.js'],
  ['perScore', 'game/stardust.js `Math.floor(world.score / spec.perScore)`'],
  ['count', 'game/bosses.js, game/orbitals.js - seats and ring positions'],
  ['stepsPerOctave', 'game/pickups.js, the shard streak\'s pitch climb'],
  ['hpScaleWindow', 'game/kinds.js `makeEnemy`, the hull the clock hands out'],
  ['speedScaleWindow', 'game/kinds.js `makeEnemy`, the pace the clock hands out'],
  ['open', 'game/bosses.js `cageOpenShare`, how long the cage takes to open'],
];

/** Every number anywhere under the table, with the path it lives at. */
function numbers(node, path, into) {
  for (const [key, value] of Object.entries(node)) {
    const at = path ? `${path}.${key}` : key;
    if (value && typeof value === 'object') numbers(value, at, into);
    else if (typeof value === 'number') into.push([at, key, value]);
  }
  return into;
}

test('every number in the table is a number the sim can use', () => {
  const bad = numbers(BALANCE, '', [])
    .filter(([, , value]) => !Number.isFinite(value))
    .map(([at, , value]) => `${at} = ${value}`);
  assert.deepEqual(bad, [], 'a NaN or Infinity in BALANCE reaches a live run: ' + bad.join(', '));
});

test('nothing a row divides by is zero', () => {
  const names = new Map(DIVISORS.map(([name, site]) => [name, site]));
  const bad = numbers(BALANCE, '', [])
    .filter(([ , key, value ]) => names.has(key) && !(value > 0))
    .map(([at, key, value]) => `${at} = ${value}, divided by ${names.get(key)}`);
  assert.deepEqual(bad, [], 'a divided-by row read zero: ' + bad.join('; '));
});

/**
 * Why `speed` is not in the list above even though three places divide by a speed
 * (`game/mines.js`, `game/turret.js` - both behind `speed > spec.drifting` - and the bullet's own
 * heading in `game/bullets.js`, behind `|| 1`): a speed of zero is a shipped, meaningful value.
 * `kinds.sniper`, `bosses.warden` and `bosses.hive.cells` are all `speed: 0` because they are
 * bolted to the floor, and the separation code has a `free === 0` branch for the same reason.
 */
test('a zero speed is legal, and named bodies are the ones that have it', () => {
  for (const row of [BALANCE.kinds.sniper, BALANCE.bosses.warden, BALANCE.bosses.hive.cells]) {
    assert.equal(row.speed, 0, 'a body that is bolted down stopped being bolted down; if it now '
      + 'walks, re-read the note above this test before changing anything else');
  }
});
