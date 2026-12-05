// Two things tools/line-ab.js promises, and neither is the numbers it prints.
//
// The `crowd` column: that a run says how full its arena was, and that a build which has outrun the
// arena says so, because at that point the damage column the whole table is read off has stopped
// being a measure of the card. Held below against the world - game/waves.js is a budget - and not
// against the code that prints it.
//
// `--weapon`: what one upgrade line is worth *on a gun*.
//
// A line's worth is not a property of the line alone. Three of the five primaries cannot spend
// `pierce` at all and two of them cannot spend `ricochet` or the shot-speed line either, so a number
// quoted for `pierce` on the default pulse says nothing at all about what the card does to a lance
// run - which is the question PLAN 10's dead-line item had to answer before it could be decided.
// This file holds the flag, not the answer: that a bad gun name is refused before a single run is
// played, and that a good one is played and *says so* in the header, because a printed table that
// does not name the gun it measured is a number nobody can use.
//
// The measurements themselves are in the weapon rows of game/balance.js and in NOTES session 97;
// the deck behaviour they bought is held by test/deck-per-gun.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const TOOL = path.join(ROOT, 'tools', 'line-ab.js');

function lineAb(args) {
  return spawnSync(process.execPath, [TOOL, ...args], { cwd: ROOT, encoding: 'utf8' });
}

test('a gun the game does not offer is refused before anything is played', () => {
  const run = lineAb(['--line', 'pierce', '--weapon', 'nonsense', '--seeds', '1', '--seconds', '5']);
  assert.equal(run.status, 2);
  assert.match(run.stderr, /--weapon wants one of: pulse, scatter, arc, lance, swarm/);
});

test('a line the game does not have is still refused, with or without a gun', () => {
  const run = lineAb(['--line', 'not-a-line', '--weapon', 'lance']);
  assert.equal(run.status, 2);
  assert.match(run.stderr, /--line wants one of/);
});

test('a loot hand is named in the table it prints', () => {
  // The flag and the heading, not the numbers: a table that says it was flown on a foraging hand
  // while the bot let the net feed it would be the same lie the `--weapon` flag exists to avoid.
  const run = lineAb(['--line', 'pierce', '--loot', '--seeds', '1', '--seconds', '5']);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /goes and gets its own loot/);
  assert.doesNotMatch(run.stdout, /lets the shard net bring the loot/);
});

test('a measured gun is named in the table it prints', () => {
  // One seed and a five-second window: the point is the header's claim and not the numbers, and a
  // table that says "flying the LANCE" for runs played on the pulse would mislead in exactly the
  // way the flag exists to avoid.
  const run = lineAb(['--line', 'pierce', '--weapon', 'lance', '--seeds', '1', '--seconds', '5']);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /flying the LANCE/);
  assert.equal(run.stdout.split('\n').filter((line) => /^(out|dealt|free)\s/.test(line)).length, 3,
    'all three conditions were played');
});

/**
 * The `crowd` column of a table, off the row the condition names - the mean bodies standing and,
 * in brackets, the mean share of the arena's budget they were worth.
 */
function crowdOf(stdout, condition) {
  const row = stdout.split('\n').find((line) => line.startsWith(condition + ' '));
  assert.ok(row !== undefined, 'the ' + condition + ' row was printed');
  const found = row.match(/\d+\.\d \((\d+)%\)/);
  assert.ok(found !== undefined, 'the row carries a bodies count and a budget share: ' + row);
  return Number(found[1]);
}

test('the crowd column says what a damage column can mean: a build ahead of its arena reads emptier', () => {
  // The claim the column exists to make, and it is checked against the world and not against the
  // code: game/waves.js keeps the crowd at `crowdBudget` points of enemy, so a build that kills
  // everything the arena sends stops buying room with its kills and its crowd falls under the
  // budget. Same seeds, same window, same everything else - one batch held at five ranks of the gun
  // and the fire rate, one left alone - so the only thing that can move the share is the arena.
  //
  // This is the check session 207 did not have. It priced a synergy at 0.994x/1.017x of a run's
  // damage with six and a half times the mines going off, and the number that would have told it the
  // column could not move was the share: a bare run sits near its budget early and drifts under it as
  // the budget grows 64 points of enemy a minute (waves.crowdPerMinute), and past that point the
  // damage the run does is the damage the arena paid out.
  const bare = lineAb(['--line', 'tribute', '--conditions', 'out', '--seeds', '2', '--seconds', '60']);
  assert.equal(bare.status, 0, bare.stderr);
  const full = lineAb(['--line', 'tribute', '--conditions', 'out', '--seeds', '2', '--seconds', '60',
    '--with', 'damage=5', '--with', 'fireRate=5']);
  assert.equal(full.status, 0, full.stderr);

  const bareShare = crowdOf(bare.stdout, 'out');
  const heldShare = crowdOf(full.stdout, 'out');
  assert.ok(bareShare > 0 && bareShare <= 100, 'the bare run read a share: ' + bareShare + '%');
  assert.ok(heldShare < bareShare,
    'a build five ranks deep in the gun and the fire rate leaves less of the arena standing: '
    + heldShare + '% against ' + bareShare + '%');
});
