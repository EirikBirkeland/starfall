// The pulsar: a mark on the ground, a wait, then a blast at the mark.
//
// The promise of an area-denial body is that the circle is where the pain lands and that leaving it
// is an answer. This file watches the mark being taken, the blast arriving at the *old* place and not
// at the body, and the wind-up being short enough to walk out of.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { bootGame } from '../tools/headless/harness.js';
import { BALANCE } from '../src/game/balance.js';
import { makeEnemy, markOf } from '../src/game/kinds.js';
import { drawBlastZones } from '../src/render/entities.js';
import { camera } from '../src/render/camera.js';
import { stepWorld } from '../src/game/world.js';
import { STATE } from '../src/game/state.js';
import { causeWords, endingWords } from '../src/game/tally.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const STEP = BALANCE.sim.step;
const PULSE = BALANCE.kinds.pulsar.pulse;
const ARENA = BALANCE.arena;

/**
 * A 2D context that keeps what was asked of it. The only drawing that matters here is the circles, and
 * the only facts about them are where, how wide, and how bright - so this keeps those three and throws
 * the rest away. `globalAlpha` is read at the moment of each arc, which is how brightness is compared.
 */
function record(arcs) {
  let alpha = 1;
  return new Proxy({}, {
    get: (t, k) => {
      if (k === 'globalAlpha') return alpha;
      if (k === 'arc') return (x, y, r) => arcs.push({ x, y, r, alpha });
      return () => {};
    },
    set: (t, k, v) => { if (k === 'globalAlpha') alpha = v; return true; },
  });
}
const game = await bootGame({ root: ROOT, seed: 37 });
const world = game.world;

function step() { stepWorld(STEP, { moveX: 0, moveY: 0, moving: false, aimX: 0, aimY: 0, firing: false }); }

function clear() {
  world.enemies.length = 0;
  world.flocks.length = 0;
  world.rings.clear();
  world.particles.clear();
  world.nova.fronts.clear();
  world.nova.wait = Infinity;
  world.spawnTimer = Infinity;
  world.player.invuln = Infinity;
  world.freeze = 0;          // a previous blast's hit-stop must not eat this test's first step
  world.player.x = 700;
  world.player.y = 400;
  world.state = STATE.PLAY;
}

function holdFor(seconds) {
  const steps = Math.ceil(seconds / STEP);
  for (let i = 0; i < steps; i++) step();
}

test('a pulsar marks the ship where it stands, then waits out the wind-up', () => {
  clear();
  const body = makeEnemy(world, 'pulsar', 300, 400);
  world.enemies.push(body);
  const markX = world.player.x;
  const markY = world.player.y;
  step();
  assert.equal(body.stage, 'mark', 'the first beat starts a mark');
  assert.equal(body.dirX, markX, 'on the ship, not ahead of it');
  assert.equal(body.dirY, markY);
  assert.ok(body.timer > PULSE.warn - STEP * 2, 'with the whole wind-up still to run');
  holdFor(PULSE.warn * 0.5);
  assert.equal(body.stage, 'mark', 'and it holds the mark for that long');
  assert.equal(world.rings.count, 0, 'nothing has gone off yet');
});

test('the blast lands on the mark, not on the body, so walking out is enough', () => {
  clear();
  const body = makeEnemy(world, 'pulsar', 300, 400);
  world.enemies.push(body);
  const markX = world.player.x;
  const hull = world.player.hull;
  step();
  // The mark is down; the ship is a long way from the body and walks further away.
  world.player.x = markX + PULSE.blast.radius + 80;
  holdFor(PULSE.warn + STEP * 4);
  assert.equal(world.player.hull, hull, 'the ship left the circle and paid nothing');
  assert.ok(world.rings.count > 0, 'the blast still went off');
  assert.equal(body.stage, '', 'and the body is free to mark again');
});

test('standing in the marked circle costs a hull', () => {
  clear();
  const body = makeEnemy(world, 'pulsar', 300, 400);
  world.enemies.push(body);
  // A real hull and no grace: the ship does not move, so the mark is where it will be.
  world.player.invuln = 0;
  const hull = world.player.hull;
  step();
  holdFor(PULSE.warn + STEP * 4);
  assert.equal(world.player.hull, hull - 1, 'the blast found the ship on the mark');
});

test('and the hull it cost is written down as the pulsar\'s', () => {
  clear();
  const body = makeEnemy(world, 'pulsar', 300, 400);
  world.enemies.push(body);
  world.player.invuln = 0;
  const hull = world.player.hull;
  world.tally.hurtBy = {};
  step();
  holdFor(PULSE.warn + STEP * 4);
  assert.equal(world.player.hull, hull - 1, 'the blast found the ship again');
  // The circle is this body's whole promise, so the sheet says whose it was rather than writing the
  // ownerless `blast` it used to: `test/death-cause.test.mjs` reads the label back off a card.
  assert.equal(world.tally.hurtBy['blast:pulsar'], 1,
    'the tally is asked who let the blast off, and it is told: ' + JSON.stringify(world.tally.hurtBy));
  assert.equal(world.tally.hurtBy.blast, undefined, 'and not the ownerless blast');
  assert.equal(causeWords('blast:pulsar'), "A PULSAR'S BLAST");
  assert.equal(endingWords('blast:pulsar'), "TAKEN BY A PULSAR'S BLAST");
});

test('a mark that never fires is queued, not fired from the crowd walk', () => {
  clear();
  const body = makeEnemy(world, 'pulsar', 300, 400);
  world.enemies.push(body);
  body.stage = 'mark';
  body.timer = 0;
  body.dirX = world.player.x;
  body.dirY = world.player.y;
  // One step ends the mark and queues the blast; updatePulses runs after the non-empty crowd list.
  step();
  assert.equal(body.stage, '', 'the pulse has already been paid');
  assert.ok(world.rings.count > 0, 'and paid once');
});

test('two ready marks are paid one step apart, and neither loses its place', () => {
  clear();
  const first = makeEnemy(world, 'pulsar', 300, 400);
  const second = makeEnemy(world, 'pulsar', 300, 600);
  world.enemies.push(first, second);
  first.stage = 'ready';
  second.stage = 'ready';
  first.dirX = 400;
  first.dirY = 450;
  second.dirX = 800;
  second.dirY = 450;
  step();
  assert.equal(first.stage, '', 'one pulse is paid a step');
  assert.equal(second.stage, 'ready', 'the other waits its turn');
  assert.equal(second.dirX, 800, 'and the waiting mark is not overwritten by a walk');
  assert.equal(second.dirY, 450);
  world.freeze = 0;   // the first blast's hit-stop is not a step of the game
  step();
  assert.equal(second.stage, '', 'the second is paid on the next step');
});

test('it arrives at its own minute, not before', () => {
  const stats = BALANCE.kinds.pulsar;
  assert.equal(stats.from, 560);
  assert.ok(stats.from > BALANCE.kinds.mender.from, 'after the mender, in the last third');
  assert.ok(stats.cost <= BALANCE.waves.waveMinPoints, 'a wave can afford one');
  const list = Object.values(BALANCE.kinds);
  assert.ok(stats.score <= Math.max(...list.map((kind) => kind.score)), 'it is worth what a body of its size is');
});

test('markOf is one promise told once: the place, the reach, and how far the fuse has run', () => {
  // Three readers want this - the light drawn on the floor, the bot that has to leave the place, and
  // these tests - and there is nothing to stop any of them from keeping their own copy of the number
  // except that this exists. So it is asserted against the row the blast itself is paid from.
  clear();
  const body = makeEnemy(world, 'pulsar', 300, 400);
  world.enemies.push(body);
  assert.equal(markOf(body), null, 'a body that has promised nothing has no mark to read');

  step();                                    // the first beat stamps where the ship was standing
  const fresh = markOf(body);
  assert.ok(fresh !== null, 'it is readable the moment it is stamped');
  assert.equal(fresh.x, world.player.x, 'at the place on the floor, not at the body');
  assert.equal(fresh.y, world.player.y);
  assert.equal(fresh.reach, PULSE.blast.radius, 'the reach is the balance row the blast pays from');
  assert.ok(fresh.progress < 0.1, `a fresh fuse has barely run: ${fresh.progress}`);

  holdFor(PULSE.warn * 0.5);
  const half = markOf(body).progress;
  assert.ok(half > 0.4 && half < 1, `half way down the fuse reads half way: ${half}`);

  // The step before it lands carries the countdown to the *next* mark, which would read as no urgency
  // at all, so the accessor has to call this what it is: the end of the fuse.
  body.stage = 'ready';
  assert.equal(markOf(body).progress, 1, 'ready is the last step of this promise, not the start of the next');

  assert.equal(markOf(makeEnemy(world, 'drifter', 100, 100)), null, 'a kind with no pulse has nothing to promise');
});

test('the circle on the floor is drawn where the promise was made, and brightest as it lands', () => {
  // The renderer used to work the mark out for itself - the place off `dirX/dirY`, the width off the
  // stats row, the brightness off `1 - timer / stageTime` - and the third of those was wrong for one
  // step out of every beat: a `ready` mark carries the countdown to the *next* mark, so its own
  // arithmetic came out negative, was clamped, and the circle went faint on the very step the blast
  // fell. Now all three come out of `markOf`, and this is the step that says so.
  clear();
  const body = makeEnemy(world, 'pulsar', 300, 400);
  world.enemies.push(body);
  step();                                       // it stamps the ship's place and starts the fuse
  const mark = markOf(body);

  camera.w = ARENA.w;                            // the renderer culls against a camera it owns
  camera.h = ARENA.h;
  camera.x = 0;
  camera.y = 0;

  const drawn = () => {
    const arcs = [];
    drawBlastZones(record(arcs), world.enemies, 1);
    return arcs;
  };
  const fresh = drawn();
  assert.ok(fresh.length > 0, 'the promised place is drawn at all');
  assert.ok(fresh.every((a) => Math.abs(a.x - mark.x) < 0.001 && Math.abs(a.y - mark.y) < 0.001),
    'every stroke of it is at the place on the floor, not at the body that drew it');
  assert.ok(fresh.some((a) => Math.abs(a.r - mark.reach) < 0.001),
    'and as wide as the blast that will land there');

  body.stage = 'ready';                          // the last step before it falls
  const last = drawn();
  assert.ok(last.length > 0, 'a mark one step from landing is still drawn');
  assert.ok(last[0].alpha > fresh[0].alpha,
    `and it is brighter than when it was stamped, not faint: ${last[0].alpha} against ${fresh[0].alpha}`);

  body.stage = '';                               // and once it has been paid, nothing is promised
  assert.equal(drawn().length, 0, 'a pulsar with no mark draws no zone');
});
