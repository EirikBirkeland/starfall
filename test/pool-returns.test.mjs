// Do pooled objects come back? Nothing else in this suite can say.
//
// The game pools seventeen things (render/debug.js `POOLS`) because a run is long and a browser is not
// patient: a bullet that is drawn, killed and thrown away every time the gun is pulled would have the tab
// slower at ten minutes than it was at ten seconds, and no fingerprint, score line or card test would ever
// notice. A pool exposes `made` - objects ever built, which stops growing once the pool is warm - and
// `spawned`, lives lived. From those two everything else follows, and the whole file rests on one identity:
//
//     made === live + free        every object is either on the floor or in the drawer
//
// If an object is ever dropped instead of released - killed without `killAt`, or a live list emptied by
// someone touching `items` - the left hand side falls behind and the pool quietly allocates forever after.
//
// Why this is not just a code read: session 213 ran a probe over twenty minutes of real play (72,000
// frames, 2026-12-05) and found no frame anywhere with a lost object, a heap that climbs from 12.5 MB to a
// plateau around 18 MB while the pools stay warm, and a title-screen control that stayed flat at 10.7 MB
// over the same frame count - so the climb is V8 sizing itself to a busy frame and not a leak. That probe
// cannot live in the suite; what is checked here is the same identity, on a run short enough to belong.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { playOneRun } from '../tools/headless/bot.js';
import { POOLS } from '../src/render/debug.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SEED = 20261006;

const game = await bootGame({ root: ROOT, seed: SEED, dpr: 1 });

/** Every pool's numbers, read through the same list the F3 panel shows. */
function pools() {
  return POOLS.map(([name, get]) => [name, get(game.world).stats()]);
}

/**
 * Fly `seconds` of the ordinary bot, checking the identity twice a second, and report what each pool
 * ended up having built and lived. The window is two minutes on purpose: long enough for the mines, the
 * orbitals, a boss and a lot of sparks to all have been through a cycle, short enough to belong in a suite
 * that already takes two minutes.
 */
function fly(seconds) {
  const before = pools();
  let lost = 0;
  playOneRun(game, {
    maxSeconds: seconds,
    onFrame: (g, frame) => {
      if (frame % 30 !== 0) return;
      for (const [, get] of POOLS) {
        const s = get(game.world).stats();
        if (s.made !== s.live + s.free) lost++;
      }
    },
  });
  const after = pools();
  return {
    lost,
    built: after.map(([name, s], i) => ({ name, built: s.made - before[i][1].made, lives: s.spawned - before[i][1].spawned })),
  };
}

const cold = fly(100);

test('nothing is ever lost from a pool while a run is flying', () => {
  assert.equal(cold.lost, 0,
    'a pool whose made is behind live + free has an object on the floor and will build another');
});

test('the pools are doing the job they exist for', () => {
  // Reuse, not merely no losses: sparks live twenty thousand lives in this window and build a few hundred
  // objects, which is the whole point of the drawer. Two times is a margin nobody should ever trip by
  // accident and everybody should trip by breaking the pooling.
  const busy = cold.built.filter((row) => row.lives > 200);
  assert.ok(busy.length >= 4, 'this window should have stirred the busy pools: ' + busy.map((b) => b.name));
  for (const row of busy) {
    assert.ok(row.lives >= row.built * 2,
      row.name + ' lived ' + row.lives + ' lives on ' + row.built + ' objects - pooling is decoration only');
  }
});

test('a warm boot builds nothing new for the next run', async () => {
  // The sharpest claim available, and the one a future change is most likely to trip: the same seed flown
  // again on the same boot lives exactly as many lives and picks exactly none of them up off the heap,
  // because every object the first run used was put back. One dropped bullet somewhere and this builds one.
  await game.resetToTitle(SEED);
  const warm = fly(100);

  assert.equal(warm.lost, 0, 'and still nothing is lost on the second run');
  const grew = warm.built.filter((row) => row.lives > 0 && row.built > 0);
  assert.deepEqual(grew.map((row) => row.name + ' +' + row.built), [],
    'a warm drawer should cover the whole of a run it has already seen');
});

test.after(() => game.stop());