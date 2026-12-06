/**
 * There is one door into the loss of a hull, and it keeps every promise a hit makes.
 *
 * `hitPlayer` in game/player.js is where a hull goes down, and it does five things at once: it notes what took
 * the hull (game/tally.js, which is why the over screen can name a killer), it makes a sound, it shakes the room,
 * it stops the frame for the longest freeze in the game, and it starts the grace period that keeps the crowd
 * from taking the next one for free. All five are promises to the player, and a hazard written anywhere else -
 * a spike on the floor, a new boss sweep, a challenge that bites - can quietly do one of the things that costs
 * hull: `world.player.hull--`, and the run loses a pip in silence, with no cause named, no freeze, no shake and
 * no grace, so the next hit lands a frame later and two hulls go where one should have.
 *
 * That is what this file holds: the door is the only place a hull is written, the door still does all five
 * things, and every channel that knocks through it waits for the grace to pass first. Measured on 2026-12-06:
 * five places write a hull at all (the hit, the death zero, the heal, and the plating and challenge override at
 * the start of a run), and five harm channels call the door - a body, a shot, a beam, a blast and a boss's arm.
 *
 * Like every rule here, it reads the source rather than running it, so it cannot see a hazard that writes hull
 * through an indirection (a helper that takes the ship as an argument, say). What it does catch is the shape the
 * mistake actually takes, which is a new line reaching into `player.hull` from a new file.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { CUE_ASK } from '../tools/testing/warning-taxonomy.mjs';
import { bodyOf, enclosing, functionsOf, readLines, scan, walkJs } from '../tools/testing/source-scan.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');
const SIM = path.join(SRC, 'game');

const HULL_WRITE = /\.hull\s*(?:\+\+|--|[-+]?=)(?!=)/;
const CALLER = /^\s*(?:export )?function\s/;

/** The only places a hull may be written, and the function each of them has to sit in. */
const DOORS = [
  { file: 'game/player.js', fn: 'hitPlayer' },    // the hit, and the zeroing when the last one goes
  { file: 'game/player.js', fn: 'healPlayer' },   // the only way back up
  { file: 'game/run.js', fn: 'resetRun' },       // the hangar's plating and a challenge's override, once
];

/** Every write to a hull anywhere under `src`, with the function it stands in. */
function hullWrites() {
  const out = [];
  for (const rel of walkJs(SRC)) {
    const lines = readLines(SRC, rel);
    const fns = functionsOf(lines);
    lines.forEach((text, i) => {
      if (!HULL_WRITE.test(text) || text.includes('maxHull')) return;
      const fn = enclosing(fns, i);
      out.push({ file: rel, line: i + 1, text: text.trim(), fn: fn === null ? '' : fn.name });
    });
  }
  return out;
}

test('the door is the only thing that writes a hull', () => {
  const writes = hullWrites();
  const strays = writes
    .filter((w) => !DOORS.some((door) => door.file === w.file && door.fn === w.fn))
    .map((w) => `${w.file}:${w.line} ${w.text}`);
  assert.deepEqual(strays, [], 'a hull lost outside hitPlayer is lost in silence: no sound, no shake, no freeze,'
    + ' no grace, and no cause on the over screen');
  // And the rule has to still see the door's own writes, or it is guarding nothing.
  assert.ok(writes.length >= 5, `only ${writes.length} hull writes were found where 5 were there on 2026-12-06`);
});

test('the door keeps all five promises a hit makes', () => {
  const door = bodyOf(SIM, 'player.js', 'hitPlayer');
  assert.ok(door !== '', 'there is no hitPlayer in game/player.js any more');
  const promises = [
    ['names what took the hull', /noteHullLoss\s*\(/],
    ['makes a sound', CUE_ASK],
    ['shakes the room', /shakeIt\s*\(/],
    ['stops the frame so it is felt', /hitStop\s*\(/],
    ['opens the grace period', /\.invuln\s*=/],
  ];
  for (const [promise, need] of promises) {
    assert.ok(need.test(door), `hitPlayer no longer ${promise}`);
  }
});

test('every channel that knocks waits for the grace to pass', () => {
  const callers = scan(SIM, /\bhitPlayer\(/).filter((site) => !CALLER.test(site.text));
  assert.equal(callers.length, 5, 'the harm channels were a body, a shot, a beam, a blast and a boss arm on'
    + ' 2026-12-06; one of them has gone quiet, or something new can hurt you and this file has not been read');
  const ungated = callers
    .filter((site) => !/isInvulnerable/.test(site.body))
    .map((site) => `${site.file}:${site.line} in ${site.fn}()`);
  assert.deepEqual(ungated, [], 'a channel that hits during the grace period takes two hulls for one hit');
});
