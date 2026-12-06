/**
 * The mutation sweep, in the suite, at a size the suite can afford.
 *
 * `tools/mutate.js` writes a bad number over one row and flies it, one mutant per flight, in one boot -
 * which is the whole trick, since a process gets exactly one game (tools/headless/bot.js). The full sweep is
 * 326 mutants over the body, gun, ship and deck tables; this is a slice of it, because the point is
 * not to re-run the sweep on every commit but to keep three things from rotting:
 *
 *   that the sweep can still **see** (the control passes and the three known-bads are caught - the same control
 *   `--prove` runs, and the reason a sweep that reports "nothing" can be believed);
 *   that **the game still stands up to a sign flipped or a field emptied** in any of the three tables, which is
 *   what the sweep says as a whole today (326 mutants, none of them fatal, 51 degenerate rows, 2026-12-06), and
 *     at full depth with `--fields all` (498 mutants, none fatal, 52 degenerate rows, 2026-12-06);
 *   and that it still **notices** a hull that is not a hull: bodies with no hull to their name cannot be shot or
 *   killed, and a sweep that stopped noticing that would quietly stop being worth running.
 *
 * Everything here comes from one `flyAll`, so the whole file is one boot. A second `playBatches` in the same
 * process would fail at the title screen, which is the constraint the tool is built around.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { flyAll, judgeProbes, controlMutant, POISONS } from '../tools/mutate.js';

const OPTS = { seed: 20261006, seconds: 12, plant: 10, plantAt: 90 };

// A slice with one slow body and one fast one, over the three numbers that a body's shape is made of, plus one
// gun that has had its damage taken away and one ship that has had its speed taken away.
const SAMPLE = [];
for (const row of ['drifter', 'tank']) {
  for (const field of ['hull', 'radius', 'speed']) {
    for (const value of [0, -1]) SAMPLE.push({ row, field, value });
  }
}
SAMPLE.push({ table: 'weapons', row: 'pulse', field: 'damage', value: 0 });
SAMPLE.push({ table: 'ships', row: 'wisp', field: 'maxSpeed', value: 0 });
// Two cards: one whose line hands out a count of drones, and one whose line is a share of damage.
SAMPLE.push({ table: 'upgrades', row: 'orbitals', field: 'step', value: -1 });
SAMPLE.push({ table: 'upgrades', row: 'damage', field: 'step', value: -1 });

// The control goes first so it flies whatever happens; the known-bads go last, because one of them (a speed
// that is not a number) can take the game down on the grid's own assertion, and nothing must be hidden by it.
const reports = await flyAll(OPTS, [controlMutant(), ...SAMPLE, ...POISONS]);
const control = reports[0];
const sampled = reports.slice(1, 1 + SAMPLE.length);
const probes = [control, ...reports.slice(1 + SAMPLE.length)];

test('the sweep can still see: the control flies clean and every known-bad is caught', () => {
  assert.equal(probes.length, POISONS.length + 1);
  judgeProbes(probes);          // throws if the control was dirty or a known-bad slipped through
});

test('a sign flipped or a field emptied in a body row leaves the game standing', () => {
  const broken = sampled.filter((r) => r.kind === 'hard' || r.kind === 'skipped');
  assert.deepEqual(broken.map((r) => r.label + ' - ' + r.notes[0]), [],
    'the game could not fly these with a degenerate row');
});

test('a hull that is not a hull is still noticed', () => {
  // The three hull mutants (this sample has one row per hull value) must all be reported, because a body with
  // no hull is a body no shot can finish - and it must be reported as degenerate rather than a crash, since
  // what the guards in game/bullets.js now do with an unreadable hull is leave it alone.
  const hull = sampled.filter((r) => r.field === 'hull');
  assert.equal(hull.length, 4);
  for (const report of hull) {
    assert.equal(report.kind, 'soft', report.label + ' should read as a mistake in the table, not a crash');
  }
  assert.ok(sampled.some((r) => r.kind === null), 'the whole sample read as bad, which is how a broken checker looks');
});

/**
 * The gun and the ship each get one question of their own, and both answers have to come back even though a
 * later flight in this same list - the speed-that-is-not-a-number poison - can take the game down. Verdicts
 * used to be read out after the whole flight list came back, and a throw in it threw the summaries away with
 * it, so 26 of 49 findings quietly vanished whenever `--prove` was asked for; each batch is judged as it
 * lands now, and this is the assertion that keeps it that way.
 */
test('a gun that cannot damage and a ship that cannot move are both named', () => {
  const dead = sampled.find((r) => r.table === 'weapons');
  assert.equal(dead.kind, 'soft', dead.label + ' should read as a gun that did no damage');
  assert.match(dead.notes.join(' '), /did no damage/);

  const still = sampled.find((r) => r.table === 'ships');
  assert.equal(still.kind, 'soft', still.label + ' should read as a ship that never moved');
  assert.match(still.notes.join(' '), /never moved/);
});

/**
 * The deck gets flown too, and it gets to it by a different door: a card is a rank number, so an upgrades mutant
 * grants its own rank on the flight's first frame instead of waiting for the line to be dealt. `orbitals` is the
 * row that used to take the game down here - its drones are an array sized from `step * rank`, and a negative
 * step sized it to a length that cannot exist - and `damage` is the row that shows what a *soft* card mistake
 * looks like: the ship still flies, and after this card nothing in the arena can die.
 */
test('a card that hands out a negative number is a card the game survives', () => {
  const ring = sampled.find((r) => r.table === 'upgrades' && r.row === 'orbitals');
  assert.ok(ring.kind !== 'hard' && ring.kind !== 'skipped',
    'a negative drone count took the run down: ' + ring.notes.join(' '));

  const shares = sampled.find((r) => r.table === 'upgrades' && r.row === 'damage');
  assert.equal(shares.kind, 'soft', shares.label + ' should read as a card nothing can die after');
  assert.match(shares.notes.join(' '), /nothing died/);
});
