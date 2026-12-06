// Alt-tab away and come back to the arena you left, not to its wreck (PLAN section 6).
//
// Two listeners sit on `blur`, in two different files, and the promise only exists because of both:
// `input/index.js:42` hangs `clearInput` on it (every held key forgotten, the trigger released, the thumb and
// the pad let go) and `main.js:1647` hangs `loseFocus` on it, which holds the run through `game/run.js`
// `pauseRun` and puts the pause panel up. Neither half is enough alone: pausing without letting go is a run
// that lurches the moment it is resumed, and letting go without pausing is a run that keeps fighting while
// nobody is looking at it.
//
// The failure this is really about is the one every game eventually gets: the player alt-tabs while holding a
// movement key, releases the key in the other application, and the browser never sees the `keyup` at all.
// Without `clearInput` on blur the ship then slides one way forever. The fourth test tells that story twice -
// once with the let-go deliberately bypassed, once as the game ships it - so the file cannot go quiet.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { bootGame } from '../tools/headless/harness.js';
import { keys, mouse } from '../src/input/index.js';
import { STATE } from '../src/game/state.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = 20261006;
const game = await bootGame({ root: ROOT, seed: SEED });
const world = game.world;
const ship = game.player;

/** A fresh run in play, with nothing but the ship in the world to confuse a measurement. */
async function running() {
  await game.resetToTitle(SEED);
  game.setViewport(1280, 720);
  game.step();
  game.pressMouse(640, 360);
  game.step();
  assert.equal(world.state, STATE.PLAY, 'the launch should have put the run in play');
  world.spawnTimer = Infinity;
  world.enemies.length = 0;
  ship.invuln = Infinity;
}

function blur() { game.fire('blur', {}); }

function held(key) {
  game.key(key, true);
  for (let i = 0; i < 8; i++) game.step();
}

function everyKeyReleased() {
  return Object.keys(keys).filter((code) => keys[code] === true);
}

function escape() {
  game.key('Escape', true);
  game.key('Escape', false);
  game.step();
}

test('a blur holds the run where it stands', async () => {
  await running();
  held('KeyD');
  const before = {
    elapsed: world.elapsed, x: ship.x, y: ship.y, hull: ship.hull,
    bodies: world.enemies.length, score: world.score,
  };
  blur();
  assert.equal(world.paused, true, 'a blur during play did not hold the run');

  for (let i = 0; i < 60; i++) game.step();

  assert.equal(world.elapsed, before.elapsed, 'the clock ran while nobody was looking');
  assert.equal(ship.x, before.x, 'the ship moved while held');
  assert.equal(ship.y, before.y, 'the ship moved while held');
  assert.equal(ship.hull, before.hull, 'the ship took harm while held');
  assert.equal(world.score, before.score, 'the run scored while held');
  assert.equal(world.enemies.length, before.bodies, 'the crowd changed while held');
});

test('a blur lets go of every control the window was holding', async () => {
  await running();
  held('KeyD');
  game.key('KeyW', true);
  game.step();
  assert.ok(everyKeyReleased().length >= 2, 'the test should be holding two keys before the blur');
  assert.equal(mouse.down, true, 'the test should be holding the trigger before the blur');

  blur();

  assert.deepEqual(everyKeyReleased(), [], 'a blur left keys held: ' + everyKeyReleased().join(', '));
  assert.equal(mouse.down, false, 'a blur left the trigger held');
});

test('a blur is nothing at all when there is no run to hold', async () => {
  // The title, and an ended run: `pauseRun` answers false outside PLAY (game/run.js), so no pause panel
  // goes up over a screen that has no run to come back to.
  await game.resetToTitle(SEED);
  blur();
  assert.equal(world.paused, false, 'the title was told it was paused');

  world.state = STATE.OVER;
  blur();
  assert.equal(world.paused, false, 'an ended run was told it was paused');
  world.state = STATE.START;
});

test('a key released in another application does not push the ship forever', async () => {
  // First the bypassed version - the pause without the let-go - so the file proves what it is protecting.
  await running();
  held('KeyD');
  assert.ok(ship.vx > 0, 'holding right should have the ship moving right');

  world.paused = true;
  for (let i = 0; i < 5; i++) game.step();
  escape();
  assert.equal(world.paused, false, 'Escape should have let the bypassed run go again');
  const bypassedFrom = ship.x;
  for (let i = 0; i < 90; i++) game.step();
  const bypassedTravel = ship.x - bypassedFrom;
  assert.ok(bypassedTravel > 1, 'the bypassed run stopped on its own after ' + bypassedTravel.toFixed(1)
    + 'px - the test has lost what it was measuring');

  // ...and the game as it ships: the same blur, which also lets go.
  await running();
  held('KeyD');
  assert.ok(ship.vx > 0, 'the shipped case should be moving before the blur too');
  blur();
  assert.deepEqual(everyKeyReleased(), [], 'the blur did not let go of the keys');
  escape();
  assert.equal(world.paused, false, 'Escape should have let the run go again');

  const resumedFrom = ship.x;
  for (let i = 0; i < 90; i++) game.step();
  const travel = ship.x - resumedFrom;
  assert.ok(Math.abs(travel) < bypassedTravel / 2,
    'the ship still slid after a blur that should have let go: ' + travel.toFixed(1) + 'px against the'
    + ' bypassed ' + bypassedTravel.toFixed(1) + 'px');
  assert.ok(Math.abs(ship.vx) < 20, 'the ship is still travelling at ' + ship.vx.toFixed(1) + 'px/s');
});

test('holding a run twice is one hold, and one Escape is one way out', async () => {
  await running();
  blur();
  const elapsed = world.elapsed;
  blur();
  blur();
  assert.equal(world.paused, true, 'a second blur undid the first hold');
  for (let i = 0; i < 20; i++) game.step();
  assert.equal(world.elapsed, elapsed, 'the doubled hold let the clock run anyway');

  escape();
  assert.equal(world.paused, false, 'Escape is always the way out (core/keymap.js `CANCEL_KEY`)');
  game.stop();
});
