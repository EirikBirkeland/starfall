// Every ship behind every gun, flown once, in one boot.
//
// Nothing in this suite had ever done that. The pricing tools quote one gun at a time and the deck tests
// sit on the scripted world with the default gun, so a hangar combination - and the hangar offers all of
// these in two keystrokes - was only ever flown by accident. The kind of failure that hides is not a bad
// number: it is a combination that throws on the first volley, NaNs a coordinate, or never fires at all,
// and all three are invisible to a test that flies one rig and assumes the rest behave like it.
//
// So this asserts that it *runs*, and says nothing about whether it is good: the world reaches play, the
// frames actually advance, every body's coordinates stay finite the whole way, and the gun hits something.
// Balance is the tools' business (tools/gun-tune.js prices these guns against each other with real seeds);
// this is the floor under them.
//
// One boot for the lot: the modules hold the world, so a process plays one game and `playBatches` resets
// it between runs the way a second run in a browser gets reset (tools/headless/bot.js).

import test from 'node:test';
import assert from 'node:assert/strict';
import { playBatches } from '../tools/headless/bot.js';
import { BALANCE } from '../src/game/balance.js';

const SHIPS = Object.keys(BALANCE.ships).filter((id) => id !== 'default');
const GUNS = ['pulse', 'scatter', 'arc', 'lance', 'swarm'];
const SECONDS = 30;             // long enough to buy a level and meet three kinds
const SEED = 20261006;          // the reference seed, so a failure is reproducible by name

/** One label per flight, in the order the batches below are built. */
const labels = [];
const batches = [];
for (const ship of SHIPS) {
  for (const gun of GUNS) {
    labels.push(ship + ' / ' + gun);
    const nonFinite = [];
    batches.push({
      seeds: [SEED],
      ship: ship,
      weapon: gun,
      maxSeconds: SECONDS,
      policy: 'aware',
      // Checked every frame rather than at the end, because a coordinate that goes NaN and then gets
      // overwritten by a respawn would be invisible in a final look - and the interesting failures
      // are the ones that last one frame.
      onFrame: (game) => {
        const bodies = [{ name: 'ship', body: game.player }].concat(
          game.enemies.map((enemy, i) => ({ name: enemy.type + '#' + i, body: enemy })));
        for (const one of bodies) {
          if (!Number.isFinite(one.body.x) || !Number.isFinite(one.body.y)) {
            nonFinite.push(one.name);
          }
        }
      },
      nonFinite: nonFinite,
    });
  }
}

const results = await playBatches(batches);
const runs = results.flat();

test('every ship and gun combination the hangar offers is on the list', () => {
  assert.equal(runs.length, SHIPS.length * GUNS.length);
  assert.equal(labels.length, SHIPS.length * GUNS.length);
});

test('every combination plays frames rather than throwing or freezing at the title', () => {
  const stalled = [];
  runs.forEach((run, i) => {
    // A full 30 seconds is ~1,800 frames; anything under a second of play means the run never really
    // started, which is what a throwing key handler or a refused launch would look like.
    if (run.frames < 60) stalled.push(labels[i] + ' ran only ' + run.frames + ' frames');
  });
  assert.deepEqual(stalled, []);
});

test('no combination NaNs a coordinate on the way', () => {
  const offenders = [];
  batches.forEach((batch, i) => {
    if (batch.nonFinite.length > 0) {
      offenders.push(labels[i] + ' lost its coordinates: ' + [...new Set(batch.nonFinite)].join(', '));
    }
  });
  assert.deepEqual(offenders, []);
});

test('every gun actually hits something in half a minute of play', () => {
  // The quiet failure of a gun wiring mistake is a run that plays perfectly and kills nothing. Each gun
  // on each ship is flown by the same hand here, so a zero is a statement about the gun, not the hand.
  const silent = [];
  runs.forEach((run, i) => {
    if (run.stats.kills === 0) silent.push(labels[i] + ' killed nothing in ' + run.seconds + 's');
  });
  assert.deepEqual(silent, []);
});

test('every combination scored, which means the run was a run and not a stub', () => {
  const blank = [];
  runs.forEach((run, i) => {
    if (!(run.stats.score > 0)) blank.push(labels[i] + ' scored ' + run.stats.score);
  });
  assert.deepEqual(blank, []);
});
