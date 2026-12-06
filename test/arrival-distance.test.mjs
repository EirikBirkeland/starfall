// Where a body is allowed to appear, at every window a person might be playing in.
//
// The simulation is told one thing about the screen - `world.view.w/h`, written by the frame loop on every
// resize (main.js `onResize`) - and the wave director stands every arriving body on the border of that
// rectangle pushed out by the body's own radius plus `waves.margin`, so a wave "comes in off the edge of the
// screen". Three consequences, and all three are checked here rather than assumed:
//
//   1. Nothing is landed in the player's face. `waves.minDistance` (260 px) is the floor for anything that
//      walks; the one kind that is deliberately landed inside the window - the sniper, `arrival: 'inSight'`,
//      because a body that can neither be run to nor run off has to be shootable - keeps its own slightly
//      smaller floor of `inSight.min` (250 px) as far as the window can offer it, and the furthest corner of
//      the glass otherwise (measured: 202 px at 480x360). Measured:`tools/window-fairness.js --distance` finds every
//      walking kind first appearing 256-262 px out, and the only kind appearing nearer than that is the
//      drifter at 51 px, which is not an arrival at all - a dying tank splits into two drifters eight px from
//      where it stood (BALANCE.kinds.tank.split), and a body you just shot is a body you could see.
//   2. When the window genuinely cannot hold an arrival - a 40x40 page, a window wider than the 3000 px arena
//      - the director answers null and nothing is placed, instead of putting a body on top of the ship.
//   3. The arrival ring *is* the window, and that is a decision rather than an accident. Measured
//      (session 237, one seed per window, `tools/window-fairness.js`): the mean distance a body first
//      appeared at was 307 px at 480x360, 500 px at 1280x720 and 913 px at 2560x1080 - a wide monitor is
//      spawned for from three times further off. The last test below pins that coupling so that changing it
//      has to be a decision somebody makes in this file, not a refactor that quietly changes what every
//      quoted balance number was flown at.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { bootGame } from '../tools/headless/harness.js';
import { BALANCE } from '../src/game/balance.js';
import { spawnEnemy } from '../src/game/waves.js';
import { kindOf } from '../src/game/kinds.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const game = await bootGame({ root: ROOT, seed: 20261006 });
const world = game.world;

const MIN = BALANCE.waves.minDistance;
const ARENA = BALANCE.arena;

/** The windows worth asking about, including the two that are really questions about `null`. */
const WINDOWS = [
  { name: 'a dot', w: 40, h: 40 },
  { name: 'a line', w: 1, h: 900 },
  { name: 'pocket', w: 480, h: 360 },
  { name: 'small', w: 960, h: 540 },
  { name: 'reference', w: 1280, h: 720 },
  { name: 'full hd', w: 1920, h: 1080 },
  { name: 'ultrawide', w: 2560, h: 1080 },
  { name: 'wider than the arena', w: 3440, h: 1440 },
  { name: 'tall', w: 700, h: 1200 },
];

/** Where a ship may be standing: mid-arena, against a corner, and against the right border. */
const STATIONS = [
  { name: 'centre', x: ARENA.w / 2, y: ARENA.h / 2 },
  { name: 'top left', x: 60, y: 60 },
  { name: 'bottom right', x: ARENA.w - 60, y: ARENA.h - 60 },
];

const WALKING = Object.keys(BALANCE.kinds).filter((k) => kindOf(k).stats.arrival !== 'inSight');

/** Ask for one arrival and take it back. Safe without a step: bodies are not pooled, and the grid is rebuilt
 *  from `world.enemies` at the next step rather than held between them. */
function ask(type, bearing) {
  const before = world.enemies.length;
  const body = spawnEnemy(world, type, bearing, false);
  const spot = body === null ? null : { x: body.x, y: body.y };
  if (body !== null) {
    assert.equal(world.enemies.length, before + 1, 'an arrival did not join the crowd');
    world.enemies.pop();
  }
  return spot;
}

function setWindow(win) {
  world.view.w = win.w;
  world.view.h = win.h;
}

function stand(station) {
  world.player.x = station.x;
  world.player.y = station.y;
}

function distanceFromShip(spot) {
  return Math.hypot(spot.x - world.player.x, spot.y - world.player.y);
}

function onScreen(spot) {
  return Math.abs(spot.x - world.player.x) <= world.view.w / 2
    && Math.abs(spot.y - world.player.y) <= world.view.h / 2;
}

/** Could an arrival at this window both clear the distance rule and fall outside the visible band? */
function ringFits(win) {
  return win.w + 2 * MIN <= ARENA.w && win.h + 2 * MIN <= ARENA.h;
}

test('nothing that walks is landed inside the distance the wave director keeps', () => {
  const bearings = [];
  for (let i = 0; i < 12; i++) bearings.push(i * Math.PI / 6);
  const violations = [];
  let asked = 0;
  let placed = 0;
  for (const win of WINDOWS) {
    setWindow(win);
    for (const station of STATIONS) {
      stand(station);
      for (const kind of WALKING) {
        for (const bearing of bearings.concat([undefined])) {
          asked++;
          const spot = ask(kind, bearing);
          if (spot === null) continue;
          placed++;
          assert.ok(Number.isFinite(spot.x) && Number.isFinite(spot.y),
            `${kind} at ${win.name} was landed nowhere`);
          assert.ok(spot.x >= 0 && spot.x <= ARENA.w && spot.y >= 0 && spot.y <= ARENA.h,
            `${kind} at ${win.name} was landed outside the arena`);
          const d = distanceFromShip(spot);
          if (d < MIN) {
            violations.push(`${kind} at ${win.name} from the ${station.name}: ${d.toFixed(0)}px`);
          }
        }
      }
    }
  }
  assert.deepEqual(violations, [], 'arrivals landed inside ' + MIN + 'px of the ship');
  assert.ok(placed > 500, 'the sweep barely asked anything: ' + placed + ' of ' + asked + ' placements');
});

/**
 * Mirrored from waves.js `sightBox`: how far the glass can offer an in-sight arrival, which is what decides
 * whether the kind gets the distance it asked for or the furthest corner the window has. Three lines of the
 * real rule rather than a call into it because the function is private and because what this file wants to
 * assert is a number a reader can check by eye.
 */
function sightReach(win, stats) {
  const inset = stats.inSight.inset;
  const halfW = win.w / 2 - stats.radius - inset;
  const halfH = win.h / 2 - stats.radius - inset;
  if (halfW <= 0 || halfH <= 0) return null;
  return { furthest: Math.hypot(halfW, halfH) };
}

test('an in-sight arrival is kept as far off as the window can offer', () => {
  const inSight = Object.keys(BALANCE.kinds).filter((k) => kindOf(k).stats.arrival === 'inSight');
  assert.equal(inSight.length, 1, 'exactly one kind is landed in sight, and this file names it');
  const kind = inSight[0];
  const spec = BALANCE.kinds[kind].inSight;

  for (const win of WINDOWS) {
    setWindow(win);
    stand(STATIONS[0]);
    const stats = kindOf(kind).stats;
    const reach = sightReach(win, stats);
    const spot = ask(kind, undefined);

    if (reach === null) {
      assert.equal(spot, null,
        `${kind} was landed at all on a ${win.name} window, too small to hold it inside its own inset`);
      continue;
    }
    assert.ok(spot !== null, `${kind} found nowhere to land at ${win.name} ${win.w}x${win.h}, mid-arena`);
    // waves.js keeps `spec.min` when the glass can offer it and, when it cannot, lands the body on the
    // furthest corner of the glass it may use rather than not arriving - its own comment: "the same rule read
    // as far as the screen allows". The promise is therefore the lesser of the two. Measured (session 237):
    // 202px at 480x360, which is that rule working rather than broken.
    const d = distanceFromShip(spot);
    const promise = Math.min(spec.min, reach.furthest);
    assert.ok(d >= promise - 0.5,
      `${kind} was landed ${d.toFixed(0)}px away at ${win.name} ${win.w}x${win.h}; it promised`
      + ` ${promise.toFixed(0)}px`);
    // And it is landed where the player can see it, which is the whole reason the exception exists.
    assert.ok(onScreen(spot), `${kind} was landed outside the window at ${win.name}`);
  }
});

test('an arrival comes in off the edge of the window whenever the window fits inside the arena', () => {
  const bearings = [0, Math.PI / 4, Math.PI / 2, Math.PI, -Math.PI / 3];
  for (const win of WINDOWS.filter(ringFits)) {
    setWindow(win);
    stand(STATIONS[0]);
    for (const kind of WALKING) {
      for (const bearing of bearings) {
        const spot = ask(kind, bearing);
        if (spot === null) continue;          // the arena may not be there along that bearing
        assert.ok(!onScreen(spot),
          `${kind} arrived inside the visible window at ${win.name} ${win.w}x${win.h}, bearing ${bearing}`);
      }
    }
  }
});

test('the ring never allows what the in-sight exception forbids', () => {
  // The test above reads `waves.minDistance` from the table, so it moves when the table moves and cannot catch
  // the table being moved. This one can: the in-sight exception exists for a body that has to be near enough to
  // shoot back at, and it is allowed a slightly smaller floor (250 px against the ring's 260) than anything
  // that walks. If the ring's floor ever drops under the exception's, then landing bodies close to the ship is
  // no longer the exception - it is what happens whenever a spot is convenient.
  const floors = Object.keys(BALANCE.kinds)
    .filter((k) => kindOf(k).stats.arrival === 'inSight')
    .map((k) => BALANCE.kinds[k].inSight.min);
  assert.ok(floors.length > 0, 'no kind is landed in sight, so there is nothing to compare the ring to');
  for (const floor of floors) {
    assert.ok(MIN >= floor, `waves.minDistance is ${MIN}, under the in-sight floor of ${floor}`);
  }
});

test('the arrival ring is the window, which is why every quoted number names its size', () => {
  // Same kind, same station, three windows: the mean distance a body is stood at has to grow with the window,
  // because the ring is `view/2 + margin`. This is the coupling that makes "1280x720" part of every balance
  // quote in this project, and the reason the tape viewer boots its iframe at that size (session 234).
  function meanRing(win) {
    setWindow(win);
    stand(STATIONS[0]);
    const ds = [];
    for (let i = 0; i < 240; i++) {
      const spot = ask('drifter', undefined);
      if (spot !== null) ds.push(distanceFromShip(spot));
    }
    return ds.reduce((a, b) => a + b, 0) / ds.length;
  }
  const narrow = meanRing({ w: 640, h: 480 });
  const middle = meanRing({ w: 1280, h: 720 });
  const wide = meanRing({ w: 2560, h: 1080 });
  assert.ok(middle > narrow, `the ring did not grow from a small window: ${narrow} -> ${middle}`);
  assert.ok(wide > middle, `the ring did not grow from a wide window: ${middle} -> ${wide}`);
  // And by a real amount, not a rounding: the ring's half-width doubles between these windows.
  assert.ok(wide / narrow > 1.8, `the ring barely moved: ${narrow.toFixed(0)}px to ${wide.toFixed(0)}px`);
});
