// What an enemy kind *is*: its numbers, how it walks, what it leaves behind, and
// how one of them is built.
//
// `KINDS` below is the one table every enemy in the game is described by. Its
// numbers are not written here - they live in BALANCE.kinds, where every tuning
// number in the game lives - and each row points at its own entry, so a number is
// still only ever written down once. What a row adds is behaviour:
//
//   walk(enemy, step)   moves one enemy for one step, and turns it: which way it
//                       faces follows from how it moves, so the two are one thing.
//   onArrive(world, enemy) optional; what the world does when the wave director
//                       lands one of them - the announcement, and the first beat of
//                       its own clock. A body planted by a test or by the title
//                       screen's crowd is not an arrival and never hears about it.
//   onDeath(world, e, byPlayer) optional; whatever a corpse goes on to make,
//                       whoever it was that did the killing.
//
// An enemy built by `makeEnemy` keeps a reference to its own row as `enemy.kind`,
// so stepping a crowd asks the enemy what it does instead of looking its name up
// once per enemy per step.
//
// Adding an enemy is then two writes and no editing of the crowd's update loop: its
// numbers in balance.js, its row here. `test/kinds.test.mjs` fails if either half
// is missing, so the two cannot drift apart.
//
// A behaviour reads the world and moves the one enemy it was handed. It may not
// spend numbers from the `logic` stream unless its comment says it does: a walk
// runs once per enemy per step, and a run is a function of its seed, so a walk that
// drew one would quietly rewrite every run after it. `hatch` is the only one that
// does, and only when something dies. Queuing a sound cue is allowed: a cue is a
// note to the audio layer, not a number the simulation keeps.

import { BALANCE } from './balance.js';
import { STATE } from './state.js';
import { PALETTE } from '../core/palette.js';
import { logic } from '../core/rng.js';
import { clamp, TAU, hypot } from '../core/math.js';
import { cueBeep } from './cues.js';
import { burst, ring, spray } from './effects.js';
import { enemyShotAt } from './enemyshots.js';
import { blast } from './blast.js';
import { collapseField } from './shields.js';
import { isBraced, isDiving, packOf } from './flock.js';
import { noteArrival } from './tally.js';
import { hullGrowth, speedGrowth } from './endless.js';
import { crowdSpeedOf } from './challenges.js';

/**
 * Every enemy in the game, one row each. `stats` points at the kind's numbers in
 * balance.js; `walk` and `onDeath` are what it does.
 */
export const KINDS = {
  drifter: {
    stats: BALANCE.kinds.drifter,
    walk: walksStraight,
  },
  weaver: {
    stats: BALANCE.kinds.weaver,
    walk: walksWeaving,
  },
  darter: {
    stats: BALANCE.kinds.darter,
    walk: walksHunting,
    onDeath: shattersAlongItsAxis,
  },
  spitter: {
    stats: BALANCE.kinds.spitter,
    walk: walksSpacing,
  },
  tank: {
    stats: BALANCE.kinds.tank,
    walk: walksHeavy,
    onDeath: hatch,
  },
  bomber: {
    stats: BALANCE.kinds.bomber,
    walk: walksBomber,
    onDeath: detonate,
  },
  shielder: {
    stats: BALANCE.kinds.shielder,
    walk: walksGuarding,
    // Its death is the field going out; the shields it held come down with it,
    // which game/shields.js finds out for itself on the next step.
    onDeath: collapseField,
  },
  mender: {
    stats: BALANCE.kinds.mender,
    walk: walksMending,
  },
  pulsar: {
    stats: BALANCE.kinds.pulsar,
    walk: walksPulsing,
  },
  swarmling: {
    stats: BALANCE.kinds.swarmling,
    walk: walksFlocking,
  },
  sniper: {
    stats: BALANCE.kinds.sniper,
    walk: walksWatching,
    onArrive: groundItself,
  },
};

/**
 * The shape of the `step` every behaviour is handed. game/enemies.js refills one
 * object per step and passes it to the whole crowd, so a behaviour reads it and
 * never keeps it:
 *
 *   world  the world, for anything beyond the one enemy
 *   ship   whoever this body is chasing this step. Almost always world.player, spelled out
 *          because every walk wants it - but a body standing next to one of the images a dash
 *          left behind is chasing that instead (game/afterimage.js), and a walk never asks
 *          which of the two it was handed: all it may ever read of it is x and y
 *   dt     the step, in seconds
 *   drag   how much of a leftover shove survives one step
 */

/**
 * The row for a kind name. A name nobody defined is an error, not a silent no-op. */
export function kindOf(type) {
  const kind = KINDS[type];
  if (!kind) throw new Error('no enemy kind is called ' + type);
  return kind;
}

/**
 * The numbers an enemy's kind was given. A behaviour reaches for its numbers
 * through the enemy it was handed rather than by naming a kind, so two kinds can
 * share a walk.
 */
function statsOf(enemy) {
  return enemy.kind.stats;
}

/**
 * One value from `opts`. Giving no value leaves the kind's default standing -
 * and giving zero means zero, which `opts.r || default` would have eaten.
 */
function chosen(opts, key, fallback) {
  return opts && opts[key] !== undefined ? opts[key] : fallback;
}

/**
 * The row a body is built from: the one its kind name names, or the one `opts.kind`
 * hands over. The second door exists for the bosses (game/bosses.js): a boss is a body
 * like any other - it is stepped by the crowd, shot at by everything, and dies paying out
 * - but it is not on the wave director's menu, and `KINDS` *is* that menu, so a boss row
 * lives with its boss and is handed in here instead. One `makeEnemy`, both doors, and the
 * "every field is written" rule is kept in exactly one place.
 */
function rowFor(type, opts) {
  const given = chosen(opts, 'kind', null);
  return given === null ? kindOf(type) : given;
}

/**
 * What an elite is made of, as opposed to its plain kind: `BALANCE.elite`'s
 * multipliers, and nothing else. An elite is a flag on whichever enemy the wave
 * director rolled (game/waves.js), never a kind of its own, so the whole of it is
 * here: every number below is the kind's own multiplied, which is what keeps "four
 * of its kind" one fact instead of five that can drift apart.
 */
const PLAIN = { hullMul: 1, speedMul: 1, costMul: 1, scoreMul: 1, dropMul: 1 };

/**
 * Build one enemy of `type` at (x, y). `opts` overrides the kind's defaults: a
 * tank's hatchlings arrive smaller, tougher, and already flying apart, and `elite`
 * asks for the gold variant (PLAN 3.3) of whatever kind was rolled. `kind` hands over
 * the row itself instead of naming it, which is how a boss is built (game/bosses.js).
 */
export function makeEnemy(world, type, x, y, opts) {
  const kind = rowFor(type, opts);
  const stats = kind.stats;
  const elite = chosen(opts, 'elite', false) === true;
  const mul = elite ? BALANCE.elite : PLAIN;
  const e = BALANCE.enemies;
  // Two clocks, not one. The run's own bought the schedule's share inside the first three minutes and
  // stops there; the endless clock (game/endless.js) is what keeps going for a run that outlasted
  // the schedule, and is exactly 0 for every other run - so a body built by a normal run is built
  // from the same numbers it always was. The hull has no wall; the speed has one, and it is shared.
  const hpScale = 1 + clamp(world.elapsed / e.hpScaleWindow, 0, e.hpScaleMax) + hullGrowth(world);
  const speedScale = Math.min(
    1 + clamp(world.elapsed / e.speedScaleWindow, 0, 1) * e.speedScaleMax + speedGrowth(world),
    e.speedScaleCeil);

  const enemy = {
    type: type,
    kind: kind,   // the row it came from: game/kinds.js, so nothing has to look it up
    elite: elite, // gold, and worth a big shard and maybe a hull when it dies
    x: x,
    y: y,
    px: x,        // where it stood when the current step began; see render/interp.js
    py: y,
    r: chosen(opts, 'r', stats.radius),
    hp: chosen(opts, 'hp', Math.ceil(stats.hull * mul.hullMul * hpScale)),
    maxhp: 0,
    speed: chosen(opts, 'speed', stats.speed * speedScale) * chosen(opts, 'speedMul', 1) * mul.speedMul
      // ...and whatever a challenge says every body travels faster by (game/challenges.js). Last of
      // the multipliers and applied to the whole of what came before it, so a swift crowd is a swift
      // crowd whoever it is - plain, elite, a hatchling, or a cell off a wall.
      * crowdSpeedOf(world),
    drop: chosen(opts, 'drop', stats.drop) * mul.dropMul,
    score: chosen(opts, 'score', stats.score) * mul.scoreMul,
    // What this body is worth out of the wave director's budget, and therefore what
    // an arrow at the window edge is worth: an elite is `costMul` of its kind.
    cost: stats.cost * mul.costMul,
    rot: logic.range(0, TAU),
    spin: logic.range(-e.spinRange, e.spinRange),
    flash: 0,
    phase: logic.range(0, TAU),   // this enemy's place in the wobble and spin cycles
    // The small state machine a kind may keep for itself. Most kinds never look at
    // these: a darter spends its life in `stage` counting down `timer`, and the
    // line it locks on before a lunge lives in dirX/dirY. `stageTime` is how long
    // the beat it is in was when it started, so `aimProgress` can say how far
    // through it the enemy is. An enemy that has not been anywhere sits in '' with
    // nothing to count.
    stage: '',
    timer: 0,
    stageTime: 0,
    dirX: 0,
    dirY: 0,
    // A lock that has run out and is waiting for game/beams.js to fire it. The walk
    // raises it and the beam system spends it, in the same step, because a beam hurts
    // the crowd and a walk may not splice the crowd it is being called from.
    beamReady: false,
    // The shield a shielder is holding over this body, if anything (game/shields.js):
    // whose field reaches it, how many points of shield are up, and how long it still
    // has to go unsoaked before they start to grow back. The shield pass rewrites all
    // three from scratch every step of a run, so nothing may hold on to an answer.
    guard: null,
    shield: 0,
    shieldWait: 0,
    // How frozen this body is, 0..1 (game/chill.js): the share of its own walk that has been
    // taken off it by the hits landing on it, and what `glide` below subtracts from its pace.
    // It lives here and not in a list of its own because it is the body's own state - a body
    // that dies takes its frost with it, and the one thing frost does after a death is paid
    // out at the death (game/enemies.js). Zero for every body until something chills it.
    frost: 0,
    // How long nothing can hurt this body, in seconds (0 for everything always, so far).
    // It lives here rather than in whatever sets it because the veto belongs at the one door
    // damage comes through (game/enemies.js `damageEnemy`), where a bullet, a bolt, a fire
    // and a blast are all the same call. A boss in the middle of changing phase is what sets
    // one (game/bosses.js), and it is the only thing that may.
    immune: 0,
    // The pack this body flies with (game/flock.js), or null for everything that flies
    // alone. It is not derived: a pack is the group of bodies that arrived together, so
    // it is given to the body when it is built and kept for its whole life. What is
    // derived is what is *in* it - the middle, the heading, the beat - and those are
    // worked out again every step.
    flock: chosen(opts, 'flock', null),
    // The body this one is part of, and its place round it. Everything that flies with a pack
    // has a `flock` above; this is the other kind of relationship a body can have - a cell of
    // the mass a boss is built out of knows the core it keeps its place beside, and which of the
    // six places round it is its own (game/bosses.js `holdsItsPlace`). null for every body that
    // is a body of its own, which is nearly every body in the game.
    hub: chosen(opts, 'hub', null),
    seat: chosen(opts, 'seat', 0),
    ix: chosen(opts, 'ix', 0),
    iy: chosen(opts, 'iy', 0),
    ambient: false,
    // The run's own notes on this body, which game/tally.js writes and reads back
    // when it stops: when the world put it in play (`born`), the first time anything
    // landed on it (`firstHit`), the time of the last hit that landed (`lastHit`), how
    // many shots landed on it (`hits`), and how long it has spent being fired at
    // (`fired`). The first three are -1 until somebody notes them, which is how a body
    // that arrived some other way - a test, the title screen's crowd - stays out of
    // the balance tables.
    born: -1,
    firstHit: -1,
    lastHit: -1,
    hits: 0,
    fired: 0,
    vx: 0,   // only the slow title-screen crowd uses these
    vy: 0,
  };
  enemy.maxhp = enemy.hp;
  return enemy;
}

/**
 * Move one enemy along the unit vector (dx, dy) at `pace` px/s for one step,
 * carrying whatever shove is already in it (a bullet's kick, a dash's shoulder,
 * a neighbour making room), and let that shove die away on the way.
 *
 * The frost (game/chill.js) takes its share off the *walking* and none of the shove: what a
 * chilled body cannot do under its own engines it can still be made to do by something
 * hitting it, which is what keeps a knot of frozen bodies a thing you can push clear instead
 * of a wall you have to fly around.
 * Exported for the boss walks (game/bosses.js): a boss is stepped by the crowd, so it gets
 * the same treatment - frost off the walking, a shove carried, drag spent - and there is no
 * second copy of those rules for a future session to get wrong.
 */
export function glide(enemy, step, dx, dy, pace) {
  const walk = pace * (1 - enemy.frost);
  enemy.x += (dx * walk + enemy.ix) * step.dt;
  enemy.y += (dy * walk + enemy.iy) * step.dt;
  enemy.ix *= step.drag;
  enemy.iy *= step.drag;
}

/**
 * Walk this enemy one step along the line to the ship, `swerve` radians off it,
 * at `pace` px/s or at its own if nothing is given. Answers the direction it
 * walked, which is where a nose points unless the kind says so. A negative `pace` is walking
 * backwards along that line, which is how a body that wants the room backs off - and how a
 * fragment gives ground (game/bosses.js `stationOf` hands the walking back to `glide`, because a
 * body that has been told which side of the ship to keep is walking at a place and not at the
 * ship).
 */
function advance(enemy, step, swerve, pace) {
  const heading = Math.atan2(step.ship.y - enemy.y, step.ship.x - enemy.x);
  glide(enemy, step, Math.cos(heading + swerve), Math.sin(heading + swerve),
    pace === undefined ? enemy.speed : pace);
  return heading;
}

/**
 * Turn toward `want` at up to `rate` rad/s, and never past it.
 *
 * The frost (game/chill.js) takes its share off a turn as well as a pace, because turning is
 * how a body moves just as much as walking is: a chilled darter brings its nose around slower,
 * and a chilled sniper cannot get its eye on to you. What it never does is slow a lock that has
 * already been taken - that countdown is the telegraph and the telegraph is never stolen
 * (`walksWatching` fires down its own timer, not this one).
 */
function turnToward(enemy, step, want, rate) {
  let diff = (want - enemy.rot) % TAU;
  if (diff > Math.PI) diff -= TAU;
  if (diff < -Math.PI) diff += TAU;
  const reach = rate * step.dt * (1 - enemy.frost);
  enemy.rot += clamp(diff, -reach, reach);
}

/**
 * Pull an enemy back inside the arena by its own body, and say whether it had to.
 * Only the kinds that can throw themselves at a wall need this; the ones that walk
 * at the ship are always walking away from it.
 */
function heldByTheWall(world, enemy) {
  const r = enemy.r;
  const x = enemy.x;
  const y = enemy.y;
  enemy.x = clamp(x, r, world.arena.w - r);
  enemy.y = clamp(y, r, world.arena.h - r);
  return enemy.x !== x || enemy.y !== y;
}

/** Straight at the ship, nose first, and no ideas. */
function walksStraight(enemy, step) {
  enemy.rot = advance(enemy, step, 0);
}

/**
 * At the ship, but weaving from side to side so that leading it is hard. The nose
 * follows the weave and not the line, so what you see is the way it is going.
 */
function walksWeaving(enemy, step) {
  const stats = statsOf(enemy);
  const sway = Math.sin(step.world.elapsed * stats.wobble.rate + enemy.phase) * stats.wobble.amount;
  const heading = advance(enemy, step, sway);
  enemy.rot = heading + Math.sin(step.world.elapsed * stats.spin.rate + enemy.phase) * stats.spin.amount;
}

/**
 * At the ship like anything else, but too heavy to turn in a step: it rotates on
 * the spot at its own pace, which is the only thing about it that is quick.
 */
function walksHeavy(enemy, step) {
  advance(enemy, step, 0);
  enemy.rot += step.dt * statsOf(enemy).rotateRate;
}

/**
 * The three beats of a darter's hunt that are not the walking between them. `''`
 * is the fourth: the walk, which is where an enemy starts and where it comes back
 * to after a rest.
 */
const AIMING = 'aim';
const LUNGING = 'lunge';
const RESTING = 'rest';

/**
 * The darter: it walks at you, stops dead to line itself up, comes down that line
 * in a straight dash, and rests. Which beat it is in is `enemy.stage`, and how long
 * it has left in that beat is `enemy.timer`; the renderer draws the warning line
 * out of the same three numbers (`isAiming`, `aimProgress`, `lungeReach`), which is
 * what makes the telegraph a promise rather than a threat.
 */
function walksHunting(enemy, step) {
  const hunt = statsOf(enemy).hunt;
  enemy.timer -= step.dt;
  if (enemy.stage === AIMING) return aiming(enemy, step, hunt);
  if (enemy.stage === LUNGING) return lunging(enemy, step, hunt);
  if (enemy.stage === RESTING) return resting(enemy, step, hunt);
  return hunting(enemy, step, hunt);
}

/**
 * The walk between lunges: a creeping pace at the ship, and the moment it is close
 * enough it stops to take aim. `timer` is the beat between one lunge and the next
 * look, so a darter that missed gets another look rather than another lunge.
 */
function hunting(enemy, step, hunt) {
  enemy.rot = advance(enemy, step, 0);
  if (enemy.timer > 0) return;

  const dx = step.ship.x - enemy.x;
  const dy = step.ship.y - enemy.y;
  if (dx * dx + dy * dy > hunt.commit * hunt.commit) return;

  const distance = hypot(dx, dy) || 1;
  enemy.dirX = dx / distance;
  enemy.dirY = dy / distance;
  enemy.stage = AIMING;
  enemy.timer = hunt.aim.time;
  enemy.stageTime = hunt.aim.time;
  shout(hunt.aim.sound);
}

/**
 * The telegraph. It stands still and brings its nose around onto the line it has
 * locked, and holds there for `aim.time`. Being shot still shoves it around - it
 * just cannot change its mind, so the line you were shown stays the line it goes.
 */
function aiming(enemy, step, hunt) {
  glide(enemy, step, 0, 0, 0);
  turnToward(enemy, step, Math.atan2(enemy.dirY, enemy.dirX), hunt.turn);
  if (enemy.timer > 0) return;

  enemy.stage = LUNGING;
  enemy.timer = hunt.lunge.time;
  enemy.stageTime = hunt.lunge.time;
  shout(hunt.lunge.sound);
}

/** The lunge itself: the locked line, at several times its walking pace. */
function lunging(enemy, step, hunt) {
  enemy.rot = Math.atan2(enemy.dirY, enemy.dirX);
  glide(enemy, step, enemy.dirX, enemy.dirY, enemy.speed * hunt.lunge.mul);
  // The arena ends a lunge that runs into it; the darter does not stick to a wall.
  if (heldByTheWall(step.world, enemy)) enemy.timer = 0;
  if (enemy.timer > 0) return;

  enemy.stage = RESTING;
  enemy.timer = hunt.rest.time;
  enemy.stageTime = hunt.rest.time;
}

/** Overshot and turning around, at a crawl, until the next beat comes round. */
function resting(enemy, step, hunt) {
  enemy.rot = advance(enemy, step, 0, enemy.speed * hunt.rest.crawl);
  if (enemy.timer > 0) return;
  enemy.stage = '';
  enemy.timer = hunt.beat;
  enemy.stageTime = hunt.beat;
}

/** The sound a beat was given, which is not a number the simulation keeps. */
function shout(spec) {
  cueBeep(spec.freq, spec.dur, spec.wave, spec.vol, spec.slide);
}

/** The one beat a spitter has, between holding its distance and holding it again. */
const SPITTING = 'spit';

/** The scratch answer `holdTheBand` refills: the line to the ship, and how far. */
const band = { nx: 0, ny: 0, distance: 0 };

/**
 * Hold the band a stand-off kind likes to keep: walk in from beyond `range.far`, back
 * off inside `range.near`, and shuffle sideways with `drift` in between so it is never
 * a fixed point to shoot at. Refills and returns `band`.
 *
 * The spitter and the shielder are the same stand-off problem; only what they do once
 * they are standing there is different.
 */
function holdTheBand(enemy, step, range, drift) {
  const dx = step.ship.x - enemy.x;
  const dy = step.ship.y - enemy.y;
  const distance = hypot(dx, dy) || 1;
  const nx = dx / distance;
  const ny = dy / distance;

  const inOrOut = distance > range.far ? enemy.speed
    : (distance < range.near ? -enemy.speed : 0);
  const sideways = Math.sin(step.world.elapsed * drift.rate + enemy.phase) * drift.speed;
  const vx = nx * inOrOut - ny * sideways;
  const vy = ny * inOrOut + nx * sideways;
  const pace = hypot(vx, vy);
  if (pace > 0) glide(enemy, step, vx / pace, vy / pace, pace);
  else glide(enemy, step, 0, 0, 0);      // standing still, but a shove still moves it
  // It walks backwards on purpose, so without this it would simply leave the world.
  heldByTheWall(step.world, enemy);

  band.nx = nx;
  band.ny = ny;
  band.distance = distance;
  return band;
}

/**
 * The spitter: it keeps its distance and spits from there. It walks in from beyond
 * `far`, backs off inside `near`, and shuffles sideways in between so it is never a
 * sitting duck. When its wait is up and the ship is within reach it stops dead for
 * `wind.time` - having already decided which way the shot goes, before the wind-up
 * began - and the shot leaves along that. The wind-up is the telegraph: a still,
 * warm, slowly brightening mouth, and then something slow and warm in the air.
 */
function walksSpacing(enemy, step) {
  const spec = statsOf(enemy).spit;
  enemy.timer -= step.dt;
  if (enemy.stage === SPITTING) return winding(enemy, step, spec);
  return holding(enemy, step, spec);
}

/** Hold the band it likes, and start a spit when the wait is up and the ship is in reach. */
function holding(enemy, step, spec) {
  const toShip = holdTheBand(enemy, step, spec.range, spec.drift);
  enemy.rot = Math.atan2(toShip.ny, toShip.nx);   // its mouth points at the ship, always
  if (enemy.timer > 0 || toShip.distance > spec.range.far) return;

  enemy.dirX = toShip.nx;
  enemy.dirY = toShip.ny;
  enemy.stage = SPITTING;
  enemy.timer = spec.wind.time;
  enemy.stageTime = spec.wind.time;
  shout(spec.wind.sound);
}

/** The wind-up, and the shot at the end of it. */
function winding(enemy, step, spec) {
  glide(enemy, step, 0, 0, 0);            // it stops dead to spit
  enemy.rot = Math.atan2(enemy.dirY, enemy.dirX);
  if (enemy.timer > 0) return;

  enemyShotAt(step.world,
    enemy.x + enemy.dirX * enemy.r,
    enemy.y + enemy.dirY * enemy.r,
    enemy.dirX, enemy.dirY, spec.shot, enemy.type);
  enemy.stage = '';
  enemy.timer = spec.after;
  enemy.stageTime = spec.after;
}

/**
 * The shielder: the same stand-off walk a spitter walks, further out and with nothing
 * to throw. The flat face of it is turned to the ship, because that is what it is
 * standing between - and everything else about the kind happens in game/shields.js,
 * which is where the field it holds is worked out.
 */
function walksGuarding(enemy, step) {
  const spec = statsOf(enemy).guard;
  const toShip = holdTheBand(enemy, step, spec.stand, spec.drift);
  enemy.rot = Math.atan2(toShip.ny, toShip.nx);
}

/**
 * The pulsar: a ranged area-denial body. It holds the same kind of stand-off band as a spitter, and on
 * every beat it marks the ground the ship is standing on for `pulse.warn` seconds, then drops the
 * blast there through the game's own `blast` door. The mark is fixed when the wind-up begins, which is
 * the whole promise: where the circle was is where it lands, so the player walks out of it. The body
 * itself stands still during the warning and is hurt by its own blast if the ship brings the mark back
 * on top of it - that is a real answer, not a bug.
 *
 * During the mark, `dirX/dirY` hold the marked place (the body is not moving and has no use for a
 * direction then). The `ready` stage is the queued pulse; `updatePulses` reads the pair and pays it.
 */
const MARKING = 'mark';
const READY = 'ready';

function walksPulsing(enemy, step) {
  const spec = statsOf(enemy).pulse;
  if (enemy.stage === READY) {
    // Ready but not yet paid: updatePulses pays one pulse a step, so a second ready mark can stand
    // here for one more step. It must not walk - holdTheBand would overwrite dirX/dirY with a
    // direction and the blast would land on the ship's current line instead of the marked place.
    glide(enemy, step, 0, 0, 0);
    return;
  }

  if (enemy.stage === MARKING) {
    glide(enemy, step, 0, 0, 0);
    enemy.timer -= step.dt;
    if (enemy.timer > 0) return;
    // The body has finished the promise. `dirX/dirY` still hold the marked place; updatePulses()
    // pays it after the crowd has walked, and then clears the stage.
    enemy.stage = READY;
    enemy.timer = spec.every;
    return;
  }

  const toShip = holdTheBand(enemy, step, spec.stand, spec.drift);
  enemy.rot = Math.atan2(toShip.ny, toShip.nx);
  enemy.timer -= step.dt;
  if (enemy.timer > 0) return;

  enemy.stage = MARKING;
  enemy.timer = spec.warn;
  enemy.stageTime = spec.warn;
  // The body is facing the ship; during the mark this pair is the marked place rather than a
  // direction. It is the only state the mark needs and it costs no fields on every other body.
  enemy.dirX = step.ship.x;
  enemy.dirY = step.ship.y;
  const sound = spec.markSound;
  cueBeep(sound.freq, sound.dur, sound.wave, sound.vol);
}

/**
 * The pulses that finished winding up. This runs after updateEnemies(), never inside it: a blast
 * takes bodies out of world.enemies, and the crowd walk is reading that list all the way along. The
 * mark is fixed at the start of the wind-up, so the blast lands at pulseX/pulseY, not on the body.
 */
export function updatePulses(world) {
  // One pulse per step. A blast removes bodies, so the scan stops the moment one is paid; any other
  // ready mark waits for the next step rather than needing a list that would allocate every step a
  // pulse lands. One step of stagger is a sixteenth of a second and two pulsars never share a beat.
  for (let i = 0; i < world.enemies.length; i++) {
    const enemy = world.enemies[i];
    if (enemy.stage !== READY) continue;
    enemy.stage = '';
    const spec = statsOf(enemy).pulse;
    // And the body is named as the one that let it off: the circle is its promise, so a hull taken
    // by one is written down as the pulsar's and read back on the card as such (game/tally.js).
    blast(world, enemy.dirX, enemy.dirY, spec.blast, false, enemy.type);
    return world.state === STATE.PLAY;
  }
  return true;
}

/**
 * The mender: a stand-off support body. It holds the same kind of band a spitter or a shielder holds,
 * and on its own beat it patches the most wounded *other* body inside `mend.radius` by `mend.heal`.
 * It picks by the share of hull left rather than the absolute number, so a one-hull body at half
 * health is helped before a tank at nine of ten; it never picks itself, which is what makes it a
 * problem to shoot rather than a second health bar. The pulse is instant and the ring is the tell:
 * the heal goes on the step, the mint ring on the glass, and the beat is its own clock.
 */
function walksMending(enemy, step) {
  const spec = statsOf(enemy).mend;
  const toShip = holdTheBand(enemy, step, spec.stand, spec.drift);
  enemy.rot = Math.atan2(toShip.ny, toShip.nx);
  enemy.timer -= step.dt;
  if (enemy.timer > 0) return;
  enemy.timer = spec.every;

  const crowd = step.world.enemies;
  let target = null;
  let worst = 1;
  const reach = spec.radius * spec.radius;
  for (let i = 0; i < crowd.length; i++) {
    const other = crowd[i];
    if (other === enemy || other.hp <= 0 || other.hp >= other.maxhp) continue;
    const dx = other.x - enemy.x;
    const dy = other.y - enemy.y;
    if (dx * dx + dy * dy > reach) continue;
    const share = other.hp / other.maxhp;
    if (share < worst) {
      worst = share;
      target = other;
    }
  }
  if (target === null) return;

  target.hp = Math.min(target.maxhp, target.hp + spec.heal);
  ring(step.world, enemy.x, enemy.y, PALETTE.shard, spec.ring.radius, spec.ring.speed, spec.ring.life);
  cueBeep(spec.sound.freq, spec.sound.dur, spec.sound.wave, spec.sound.vol, spec.sound.slide);
}

/**
 * The swarmling: one body of the pack that arrives in twenties (PLAN 3.3). Where it
 * goes is three pulls added together - at the ship, back towards the middle of its
 * pack when it is straying, and along the way its neighbours are flying - and none of
 * them is its own: the middle, the heading and the beat belong to game/flock.js and are
 * worked out from the crowd every step. What is left to this walk is the arithmetic of
 * adding three pulls and turning slowly enough for the result to look like flight.
 *
 * Then the pack dives. Once a cycle every body in it bunches up for `brace` seconds -
 * which is the telegraph, and is the bunching itself rather than anything drawn on top
 * of it - and then they all fly the one line the pack locked when the brace ended. A
 * body with no pack (a spawn asked for by name, a test) has no middle and no beat, so
 * it chases and never commits.
 */
function walksFlocking(enemy, step) {
  const spec = statsOf(enemy).flock;
  const pack = packOf(enemy);
  if (pack !== null && isDiving(enemy)) return committed(enemy, step, pack, spec);
  return flying(enemy, step, pack, spec);
}

/** The dive: the line the pack locked, at several times its walking pace. */
function committed(enemy, step, pack, spec) {
  enemy.rot = Math.atan2(pack.dirY, pack.dirX);
  glide(enemy, step, pack.dirX, pack.dirY, enemy.speed * spec.dive.mul);
  // The arena ends a dive that runs into it. The pack's clock carries on, so the one
  // that hit the wall stops pushing rather than sticking to it.
  heldByTheWall(step.world, enemy);
}

/** The rest of the cycle: the three pulls, and a pace that drops while it bunches. */
function flying(enemy, step, pack, spec) {
  const braced = pack !== null && isBraced(enemy);
  const pace = enemy.speed * (braced ? spec.braceSpeed : 1) * holdingStation(enemy, pack, spec);
  turnToward(enemy, step, headingThePack(enemy, step, pack, spec), spec.turn);
  glide(enemy, step, Math.cos(enemy.rot), Math.sin(enemy.rot), pace);
  // A flock that is not chasing is walking sideways at a wall often enough to need it.
  heldByTheWall(step.world, enemy);
}

/**
 * How fast one body of a pack is allowed to go. A body already inside the pack has
 * nothing to come back for, so it loiters: `loiter` is the share of its speed it gives
 * up when it is at the middle of them. It is the only way a flock in which every body
 * has the same top speed can *stay* a flock while it travels - the ones in front make
 * room for the ones behind, which a straggler cannot do by turning, since turning is
 * slower than going straight.
 */
function holdingStation(enemy, pack, spec) {
  if (pack === null || spec.loiter === 0 || pack.n < 2) return 1;
  const off = hypot(pack.cx - enemy.x, pack.cy - enemy.y);
  const inside = 1 - Math.min(1, off / spec.keep);
  return 1 - spec.loiter * inside;
}

/**
 * Which way one body of a pack wants to go, out of the pulls on it. The answer is an
 * angle, and the walk turns towards it instead of jumping there, which is what makes a
 * flock curve instead of twitching.
 */
function headingThePack(enemy, step, pack, spec) {
  const ship = step.ship;
  let vx = ship.x - enemy.x;
  let vy = ship.y - enemy.y;
  const away = hypot(vx, vy) || 1;
  vx /= away;
  vy /= away;

  if (pack !== null && pack.n > 1) {
    // Home, but only once it is outside the pack: a body already inside the circle it
    // is meant to be part of has nothing to come back for, and pulling on it anyway is
    // how a flock collapses into one point.
    const ox = pack.cx - enemy.x;
    const oy = pack.cy - enemy.y;
    const off = hypot(ox, oy);
    const keep = spec.keep * (isBraced(enemy) ? spec.braceKeep : 1);
    if (off > keep && off > 0) {
      const pull = spec.pull * Math.min(1, (off - keep) / keep);
      vx += (ox / off) * pull;
      vy += (oy / off) * pull;
    }
    // And the way its neighbours are going. The average of their noses is a short
    // vector when they disagree, so a scattered pack is pulled less than a settled one
    // without anybody having to say so.
    vx += pack.hx * spec.align;
    vy += pack.hy * spec.align;
  }

  // The shimmer every body carries on its own `phase`, so a pack is never one shape.
  const sway = Math.sin(step.world.elapsed * spec.sway.rate + enemy.phase) * spec.sway.amount;
  const cos = Math.cos(sway);
  const sin = Math.sin(sway);
  return Math.atan2(vy * cos + vx * sin, vx * cos - vy * sin);
}

/**
 * The two beats of a sniper that are not the waiting. `''` is the third: the wait, in
 * which it tracks the ship at `turn` rad/s and cannot hurt anything.
 */
const LOCKING = 'lock';

/**
 * The sniper: bolted to the floor, turning slowly to face the ship, and every
 * `wait` seconds locking onto it. A lock is the telegraph - the eye stops, the line
 * across the whole arena is drawn, and 1.25 s later the beam is fired down it. The
 * lock cannot be changed once it begins, so the band you were shown is the band that
 * hurts, which is the one thing this kind may not steal.
 *
 * The walk itself never fires anything: it raises `beamReady` and game/beams.js
 * spends it later in the same step, where hurting the crowd is allowed (game/beams.js).
 */
function walksWatching(enemy, step) {
  const spec = statsOf(enemy).lock;
  // A body bolted to the floor does not answer a shove. A bullet's kick, a blast and a
  // neighbour making room all arrive as an impulse, and all three are refused here -
  // which is what keeps the line it drew a minute ago the line it fires down.
  enemy.ix = 0;
  enemy.iy = 0;
  enemy.timer -= step.dt;

  if (enemy.stage === LOCKING) return lockedOn(enemy, step, spec);
  return tracking(enemy, step, spec);
}

/** Turn to face the ship, as slowly as its mount allows, until the wait is up. */
function tracking(enemy, step, spec) {
  const dx = step.ship.x - enemy.x;
  const dy = step.ship.y - enemy.y;
  turnToward(enemy, step, Math.atan2(dy, dx), spec.turn);
  if (enemy.timer > 0) return;

  const distance = hypot(dx, dy) || 1;
  enemy.dirX = dx / distance;
  enemy.dirY = dy / distance;
  enemy.stage = LOCKING;
  enemy.timer = spec.aim.time;
  enemy.stageTime = spec.aim.time;
  shout(spec.aim.sound);
}

/**
 * The telegraph. It does not turn - a locked eye keeps the line it took - and when the
 * countdown runs out the beam goes and the wait starts again.
 */
function lockedOn(enemy, step, spec) {
  if (enemy.timer > 0) return;

  enemy.beamReady = true;
  enemy.stage = '';
  enemy.timer = spec.wait;
  enemy.stageTime = spec.wait;
}

/**
 * What happens when the wave director lands one inside the player's window: the light
 * of it arriving, and the first wait started. A body that came to be here some other
 * way - a test, a repro - is not an arrival and starts with no wait at all, which is
 * what lets a test ask it for a lock straight away.
 */
function groundItself(world, enemy) {
  const spec = statsOf(enemy).lock;
  enemy.stage = '';
  enemy.timer = spec.wake;
  enemy.stageTime = spec.wake;

  const land = spec.land;
  ring(world, enemy.x, enemy.y, PALETTE.beamCore, land.ring.radius, land.ring.speed, land.ring.life);
  burst(world, enemy.x, enemy.y, statsOf(enemy).color, land.burst.count, land.burst.speed, land.burst.life);
  shout(land.sound);
}

/**
 * The bomber: the straight walk, and nothing in the way of ideas - its behaviour is
 * its death, and its warning is the circle it is drawn standing in. Below `arm` of
 * its hull left it stops being careful about the thing it is carrying and speeds up,
 * because the one that is about to go off is the one in a hurry.
 */
function walksBomber(enemy, step) {
  const spec = statsOf(enemy).blast;
  enemy.rot = advance(enemy, step, 0, enemy.speed * (isCritical(enemy) ? spec.rush : 1));
}

/** Is a bomber wounded far enough to be on its way into you in a hurry. */
export function isCritical(enemy) {
  const spec = statsOf(enemy).blast;
  return spec !== undefined && enemy.hp <= enemy.maxhp * spec.arm;
}

/**
 * How far one enemy's death reaches, in px - 0 for a kind that does not go off. The
 * renderer draws exactly this as a ring, which is what makes the ring the blast's
 * word and not the renderer's opinion about it.
 */
export function blastRadius(enemy) {
  const spec = statsOf(enemy).blast;
  return spec === undefined ? 0 : spec.radius;
}

/**
 * How close a bomber is to going off, 0 when whole and 1 the moment it is critical.
 * The ring is drawn out of this, so a whole one is a faint circle and a wounded one
 * is a shout - and the number is the walk's own, so the tell and the behaviour are
 * the same fact twice.
 */
export function blastPressure(enemy) {
  const spec = statsOf(enemy).blast;
  if (spec === undefined) return 0;
  const lost = enemy.maxhp - enemy.hp;
  const beforeItTurns = enemy.maxhp * (1 - spec.arm) || 1;
  return clamp(lost / beforeItTurns, 0, 1);
}

/** Is this darter holding its aim right now - i.e. should it be drawing a line. */
export function isAiming(enemy) {
  return enemy.stage === AIMING;
}

/** Is it mid-lunge - i.e. should it be dragging a blur behind it. */
export function isLunging(enemy) {
  return enemy.stage === LUNGING;
}

/**
 * The ground a pulsar has promised, or `null` for a body that has not: the place, how wide the
 * blast will be, and how far its fuse has run - the three facts a body standing on the mark needs,
 * and the only way anything outside this file asks about a mark.
 *
 * `dirX/dirY` hold the marked place while the mark stands (see `walksPulsing`), and the reach is
 * read from the balance row, so the light drawn on the floor, the blast that pays it, and anything
 * dodging between the two are agreeing about one number instead of keeping three opinions. A
 * `ready` mark is one step from landing, which is the end of a fuse and not the start of the next
 * one: the countdown it carries is the wait to the *next* mark, and would read as no urgency at all.
 */
export function markOf(enemy) {
  if (enemy.stage !== MARKING && enemy.stage !== READY) return null;
  const pulse = statsOf(enemy).pulse;
  if (pulse === undefined) return null;
  const span = enemy.stageTime > 0 ? enemy.stageTime : 1;
  const run = enemy.stage === READY ? 1 : Math.max(0, Math.min(1, 1 - enemy.timer / span));
  return { x: enemy.dirX, y: enemy.dirY, reach: pulse.blast.radius, progress: run };
}

/** Is a spitter winding one up right now - i.e. should its mouth be lighting up. */
export function isSpitting(enemy) {
  return enemy.stage === SPITTING;
}

/** Is a sniper holding a lock right now - i.e. should its line be drawn across the arena. */
export function isLocking(enemy) {
  return enemy.stage === LOCKING;
}

/**
 * Does this kind stand where it was put: the crowd walks round it instead of shoving
 * it along, and nothing that kicks a body can move it (game/enemies.js). It is what
 * makes a sniper's telegraph a fixed line rather than one that drifts as it is written.
 */
export function isRooted(enemy) {
  return statsOf(enemy).rooted === true;
}

/**
 * How far off its axis a body on a sniper's beam is hurt, in px - 0 for a kind that
 * fires no beam. The band the renderer paints is drawn at twice this, which is the
 * same arrangement as a bomber's circle: the warning is measured out of the damage.
 */
export function beamHalfWidth(enemy) {
  const lock = statsOf(enemy).lock;
  return lock === undefined ? 0 : lock.beam.halfWidth;
}

/**
 * How far through the beat it is holding, 0..1 - the countdown a telegraph is drawn
 * from. It reads `stageTime` rather than the kind's numbers so that any beat can be
 * counted down, whoever declared it.
 */
export function aimProgress(enemy) {
  return clamp(1 - enemy.timer / (enemy.stageTime || 1), 0, 1);
}

/**
 * How far one darter's lunge carries it, in px. The warning line is drawn exactly
 * this far, which is the whole reason the number is here and not in the renderer.
 */
export function lungeReach(enemy) {
  const hunt = statsOf(enemy).hunt;
  return enemy.speed * hunt.lunge.mul * hunt.lunge.time;
}

/**
 * A dart comes apart along its own axis: a jet of sparks out of the nose and the
 * same again out of the tail, on top of the wreck every kind makes. This spends
 * the `fx` stream, which is the cosmetic one, so it cannot move a run.
 */
function shattersAlongItsAxis(world, enemy) {
  const stats = statsOf(enemy);
  const jet = stats.death.jet;
  const noseX = enemy.x + Math.cos(enemy.rot) * enemy.r;
  const noseY = enemy.y + Math.sin(enemy.rot) * enemy.r;
  spray(world, noseX, noseY, stats.color, jet.count, jet.speed, jet.life, enemy.rot, jet.spread);
  spray(world, noseX, noseY, stats.color, jet.count, jet.speed, jet.life, enemy.rot + Math.PI, jet.spread);
}

/**
 * A bomber's death is the circle it spent its life drawing, closing. `byPlayer` comes
 * straight from the death, so a chain the player lit pays them for all of it.
 */
function detonate(world, enemy, byPlayer) {
  // The corpse is named as what let it off, which is also true of a bomber caught in somebody
  // else's circle: the hull it took with it is this body's going off, whoever started it.
  blast(world, enemy.x, enemy.y, statsOf(enemy).blast, byPlayer, enemy.type);
}

/**
 * A tank comes apart into `split.into` of `split.type`, thrown outwards from where
 * it died. This is the one behaviour that spends `logic`: one draw per hatchling,
 * for the direction it flies. It does not care who killed the tank, so it ignores
 * the `byPlayer` a death effect is handed.
 */
function hatch(world, parent) {
  const spec = statsOf(parent).split;
  const kidHp = Math.max(1, Math.ceil(parent.hp * spec.hpFactor));
  for (let i = 0; i < spec.into; i++) {
    const angle = logic.range(0, TAU);
    const kid = makeEnemy(world, spec.type,
      parent.x + Math.cos(angle) * spec.offset,
      parent.y + Math.sin(angle) * spec.offset,
      {
        r: spec.radius,
        hp: kidHp,
        drop: spec.drop,
        score: spec.score,
        speedMul: spec.speedMul,
        ix: Math.cos(angle) * spec.impulse,
        iy: Math.sin(angle) * spec.impulse,
      });
    // The crowd grew after this step's grid was rebuilt, so a hatchling can be
    // shot from the next step. It is thrown clear as it appears; nobody notices.
    world.enemies.push(kid);
    noteArrival(world, kid);
  }
}
