#!/usr/bin/env node
// One bad number in a row, fed to the game one flight at a time.
//
//   node tools/mutate.js                                    the whole body-table sweep: every kind, every field, two bad values
//   node tools/mutate.js --table weapons                    the gun rows instead (or --table ships, upgrades, or all)
//   node tools/mutate.js --kinds drifter,weaver             a few kinds of the body table
//   node tools/mutate.js --fields hull,radius               a few fields (`--fields all` is every number a row has)
//   node tools/mutate.js --values 0,-1                      which bad values to try
//   node tools/mutate.js --seconds 20 --seed 20261006       a longer flight, a named seed
//   node tools/mutate.js --prove                            rides a control and three known-bads on the end, to check the checker
//   node tools/mutate.js --strict                            count a degenerate-but-survivable row as a failure
//   node tools/mutate.js --quiet                              the last line and nothing else
//
// Why this exists. Session 221 lost a session to a mutation of my own making: it patched balance.js as *text*
// and appended `// MUT` to the middle of a row's line, which commented out the rest of that line and took the
// row's `hull` with it. The game filled with bodies nobody could kill or shoot and then crashed on a body
// killed twice, and every hour spent on it was spent on a bug the game does not have. So this tool mutates the
// **table object in memory** - `BALANCE.kinds.drifter.hull = 0` - which is what a row actually is at run time
// (`KINDS` in game/kinds.js holds these same row objects, and every behaviour reads its numbers off them), and
// which cannot lie about the shape of a line the way a text patch can.
//
// What it asks of each flight, and only these four things plus "did not throw":
//
//   **coordinates** - the ship's and every body's, every frame, because a coordinate that goes NaN and is
//     overwritten by a respawn is invisible to a look at the end (the same reason the hangar matrix checks per
//     frame, test/every-ship-gun.test.mjs).
//   **a body can be killed** - every body in the arena has a hull above zero. A row whose `hull` is zero or a
//     non-number puts bodies in the world that no shot can take down: the guards in game/bullets.js, game/blast.js
//     and game/beams.js deliberately walk past anything whose hull they cannot read (session 221), so a mutant
//     like that does not crash the game, it quietly fills the arena with something permanent. That is a soft
//     finding, not a crash, and the sweep says which is which.
//   **the crowd stayed inside its budget** - a runaway spawn loop is the failure mode a bad `weight` would cause
//     first, and it shows up as a number rather than an exception.
//   **the flight actually flew** - frames advanced and the score came back a finite number, because a mutant that
//     wedges the run before the first wave is a bug too and it looks like a pass if nothing counts frames.
//
// A hard failure is the game failing: it threw, lost a coordinate, ran away, or stalled. A degenerate row is a
// row that would be a mistake to ship while the game stays standing under it. `--strict` makes the second class
// fail the run as well; `test/mutants.test.mjs` runs a small slice of this in the suite.

import path from 'node:path';
import { playBatches } from './headless/bot.js';
import { crowdBudget } from '../src/game/waves.js';
import { makeEnemy } from '../src/game/kinds.js';
import { BALANCE } from '../src/game/balance.js';

// The numbers `makeEnemy` and the wave director read off a body's row (game/kinds.js, game/waves.js).
export const DEFAULT_FIELDS = ['hull', 'radius', 'speed', 'from', 'weight', 'cost', 'drop', 'score'];

// Each bad value stands for a way a row could be wrong: `-1` is a sign typed the wrong way round, `0` is a field
// emptied rather than deleted. `NaN` is available with `--values 0,-1,NaN` and is deliberately not a default:
// a NaN in a field a *position* is built out of walks a body to nowhere, and `core/grid.js` refuses to file an
// item at a place that is not anywhere - which is the honest failure, and it is fatal, so the sweep stops where
// it happens. Session 224 found that out by being surprised by it: the first thing to fall over was the off-screen
// arrow painter, with a message about `undefined` that told nobody anything, and the grid's assertion was behind
// it (render/indicators.js now declines to place an arrow for a body it cannot locate, so the grid gets to say
// what actually went wrong).
export const DEFAULT_VALUES = [0, -1];

/**
 * The tables the sweep can read, the numbers in each that a body's or a gun's or a ship's behaviour is actually
 * made of, and the rig a mutant of that table is flown on. Every row here is one the hangar or the wave director
 * can put into a run, so every mutant is a mistake somebody could really make in a file they were editing.
 *
 * The rig matters: mutating a gun row while flying some *other* gun asks a question nobody cares about, so a
 * weapon mutant is flown on its own gun and a ship mutant on its own ship. The body table is flown on the
 * reference rig and gets its bodies from `plant` below.
 */
export const TABLES = {
  kinds: {
    rows: BALANCE.kinds,
    fields: DEFAULT_FIELDS,
    rig: () => ({ ship: 'wisp', weapon: 'pulse' }),
  },
  weapons: {
    rows: BALANCE.weapons,
    fields: ['fireRate', 'pellets', 'damage', 'speed', 'life', 'spread', 'knockback', 'recoil', 'gap'],
    rig: (row) => ({ ship: 'wisp', weapon: row }),
  },
  ships: {
    rows: BALANCE.ships,
    fields: ['hull', 'maxHull', 'maxSpeed', 'dashCooldown'],
    rig: (row) => ({ ship: row, weapon: 'pulse' }),
  },
  // The deck. A card's whole effect is a rank number - `takeOffer` in game/upgrades.js does nothing else to the
  // run but `world.upgrades[id]++`, and every line's effect is derived from that number when it is used - so a
  // mutant of this table grants its own rank on the first frame rather than waiting for three cards to be dealt.
  // `step`, the number each rank adds, is the field every line has; a line's own numbers are one `--fields all`
  // away. `ranks` is never mutated: a line with zero ranks is a line switched off, which is a content decision
  // rather than a mistake, and the grant path does not ask the row for it anyway.
  upgrades: {
    rows: BALANCE.upgrades,
    fields: ['step'],
    skip: ['ranks'],
    rig: () => ({ ship: 'wisp', weapon: 'pulse' }),
    grant: true,
  },
};

/** Which table a mutant belongs to - the body table when it did not say. */
export function tableOf(mutant) {
  const name = mutant.table || 'kinds';
  const table = TABLES[name];
  if (table === undefined) throw new Error('the sweep cannot read a table called ' + name);
  return table;
}

const HARD = 'hard';           // the game broke
const SOFT = 'soft';           // the row would be a mistake; the game stayed on its feet
const SKIPPED = 'skipped';     // never flown, because a mutant before it took the game down
const UNTESTED = 'untested';   // flew, but that kind never turned up, so the mutant was never exercised

export function readArgs(argv) {
  const opts = {
    kinds: null, fields: null, values: DEFAULT_VALUES, seed: 20261006, seconds: 12,
    tables: ['kinds'],
    plant: 10, plantAt: 90,
    prove: false, strict: false, quiet: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    const next = () => argv[++i];
    if (key === '--kinds') opts.kinds = next().split(',');
    else if (key === '--table') {
      const wanted = next();
      opts.tables = wanted === 'all' ? Object.keys(TABLES) : wanted.split(',');
      for (const name of opts.tables) {
        if (TABLES[name] === undefined) throw new Error('the sweep cannot read a table called ' + name);
      }
    }
    else if (key === '--fields') opts.fields = next().split(',');
    else if (key === '--values') opts.values = next().split(',').map(Number);
    else if (key === '--seed') opts.seed = Number(next());
    else if (key === '--seconds') opts.seconds = Number(next());
    else if (key === '--prove') opts.prove = true;
    else if (key === '--strict') opts.strict = true;
    else if (key === '--plant') opts.plant = Number(next());
    else if (key === '--no-plant') opts.plant = 0;
    else if (key === '--quiet') opts.quiet = true;
    else throw new Error('I do not know the flag ' + key);
  }
  if (!(opts.seconds > 0)) throw new Error('--seconds wants a number of seconds above zero');
  if (!opts.values || opts.values.length === 0) throw new Error('--values wants at least one value to try');
  return opts;
}

/**
 * Two crowd numbers, and neither is my taste. The soft line is the arena's own budget, doubled - the director
 * spends in `cost` units (game/waves.js), so a row whose `cost` is wrong lets it over-fill, which is a mistake
 * in the table but not one the game cannot survive. The hard line is PLAN section 2's performance target, 600
 * enemies at 60 fps: a crowd past that is not a scene, it is a runaway, and nothing downstream of it is a fair
 * test of anything.
 */
const FLOOD = 600;

function crowdLines(game) {
  const budget = crowdBudget(game.world);
  return { over: budget > 0 ? Math.ceil(budget * 2) : FLOOD, flood: FLOOD };
}

/**
 * Bodies of the mutated kind, put where the flight is about to meet them. Without this the wave director decides
 * what a mutant gets to touch, and at a window short enough to fly 176 body mutants that means most kinds never turn
 * up - 144 of 176 mutants went unexercised at eight seconds when this was first measured. Half go on the glass
 * and half off it, because the off-screen arrows are a different piece of the painter and one of them is where
 * a lost body used to be found first. A mutant of the gun or ship table gets an ordinary body to shoot at, since
 * its own row is the thing under test.
 */
function plant(world, row, count) {
  const ship = world.player;
  for (let i = 0; i < count; i++) {
    const across = i % 2 === 0 ? 260 : -1500;
    world.enemies.push(makeEnemy(world, row, ship.x + across, ship.y + (i - count / 2) * 46, null));
  }
}

/**
 * The checks, run on every frame of one mutant's flight. Findings go into `report`, and each kind of finding is
 * told once: a body with no hull says it on every frame it stands there, and repeating it 700 times would bury
 * everything else the flight found. Two numbers are collected quietly on the way through - how many shots were in
 * the air at once, and how far the ship got from where it started - because a gun that never fires and a ship
 * that never moves are both perfectly finite, and only the flight can tell.
 */
function inspector(report, row) {
  const told = new Set();
  let from = null;
  const tell = (key, kind, note) => {
    if (!told.has(key)) { told.add(key); report.notes.push(note); }
    if (kind === HARD || report.kind === null) report.kind = kind;
  };
  return (game) => {
    const ship = game.player;
    if (from === null) from = { x: ship.x, y: ship.y };
    const gone = Math.hypot(ship.x - from.x, ship.y - from.y);
    if (Number.isFinite(gone) && gone > report.travelled) report.travelled = gone;
    const air = game.world.bullets.count;
    if (air > report.shots) report.shots = air;
    if (!Number.isFinite(ship.x) || !Number.isFinite(ship.y)) tell('ship', HARD, 'the ship lost its coordinates');
    const lines = crowdLines(game);
    if (game.enemies.length > lines.flood) {
      tell('flood', HARD, 'the crowd ran away to ' + game.enemies.length + ' bodies, past the ' + FLOOD
        + ' the frame is built for');
    } else if (game.enemies.length > lines.over) {
      tell('over', SOFT, 'the arena held ' + game.enemies.length + ' bodies against a budget of '
        + lines.over);
    }
    for (const enemy of game.enemies) {
      if (!Number.isFinite(enemy.x) || !Number.isFinite(enemy.y)) {
        tell('body', HARD, enemy.type + ' lost its coordinates');
        break;
      }
      if (!(enemy.hp > 0)) {
        tell('shell', SOFT, enemy.type + ' stood in the arena with no hull to its name (hp ' + enemy.hp + ')');
      }
      if (enemy.type === row) report.touched = (report.touched || 0) + 1;
    }
  };
}

/**
 * One flight's frame: plant the mutated kind when the run is properly under way, then run the checks.
 */
function driver(opts, report, mutant) {
  const check = inspector(report, mutant.row);
  const prey = mutant.table === undefined || mutant.table === 'kinds' ? mutant.row : 'drifter';
  let frames = 0;
  return (game) => {
    frames++;
    if (opts.plant > 0 && frames === opts.plantAt) plant(game.world, prey, opts.plant);
    if (tableOf(mutant).grant && frames === 1) {
      // One rank, granted before the run has done anything with its build, so every frame of the flight is
      // flown with the broken card in it. This is the state a card actually leaves behind (game/upgrades.js).
      game.world.upgrades[mutant.row] = 1;
      report.touched = 1;
    }
    check(game);
  };
}

/** Write a mutant over the table, or take it back off again. */
function applyPatch(mutant, value) {
  tableOf(mutant).rows[mutant.row][mutant.field] = value;
}

/**
 * What a finished flight says about the row it flew. A flight that ended in under a second is a mistake in the
 * table rather than a fault in the game - a ship whose own `hull` is zero dies on the first frame, which is
 * exactly the kind of thing the sweep should name and not treat as the game failing - so only a flight that never
 * started at all, or one whose score is not a number, is hard.
 *
 * Each table then gets the question that belongs to it: a gun has to have fired and have killed, a ship has to
 * have moved. Both of those are perfectly finite numbers when they go wrong, which is why they cannot be caught
 * by a frame check at all.
 */
function judgeFlight(report, run, mutant, opts) {
  const frames = run && run.frames ? run.frames : 0;
  if (report.kind === null) {
    if (frames === 0) { report.kind = HARD; report.notes.push('the flight never started'); }
    else if (frames < 60) { report.kind = SOFT; report.notes.push('the run was over in ' + frames + ' frames'); }
    else if (!(run.stats && Number.isFinite(run.stats.score))) {
      report.kind = HARD;
      report.notes.push('no score came back');
    }
  }
  if (report.kind !== null) return;
  const table = mutant.table || 'kinds';
  if (table === 'weapons') {
    // The question a gun row has to answer is whether it still takes anything down. How it does that is its own
    // business - pulse and scatter throw pooled shots, arc and lance do not - so the shot count is only ever a
    // diagnostic in the message, never the verdict: an unmoved `arc` has no shot in the air either and is fine.
    if (run.stats.kills === 0) {
      report.kind = SOFT;
      report.notes.push('the gun did no damage in ' + opts.seconds + 's (' + report.shots
        + ' shot(s) were in the air at the busiest moment)');
    }
  } else if (table === 'ships' && report.travelled < 1) {
    report.kind = SOFT;
    report.notes.push('the ship never moved from where it started');
  } else if (table === 'upgrades' && run.stats.kills === 0) {
    // A card is allowed to be bad at its job - that is what a build choice is - but a card after which nothing in
    // the arena can die has broken something underneath the choice. It says "nothing died" rather than "the gun
    // did no damage" because the two are not the same finding: a negative `burn.bite` leaves the gun firing
    // happily and heals every body it burns instead (game/burn.js reads bite as a share of a shot's damage), so
    // what the window measures is bodies surviving it, not bullets missing (session 228, 2026-12-06).
    report.kind = SOFT;
    report.notes.push('nothing died in ' + opts.seconds + 's with ' + mutant.row + ' ranked up');
  }
}

/**
 * Fly every mutant in one boot, which is the only way: the modules hold the world, so a process plays one game
 * (tools/headless/bot.js) and `playBatches` resets it between runs. So each mutant is a *batch*, its patch going
 * on before the batch and coming off in `onBatch`, which runs in between - and that is also how a throw gets
 * attributed: the batch that never came back is the one that was patched when the game died, and everything
 * after it is marked as never having flown rather than being allowed to look clean.
 */
export async function flyAll(opts, mutants) {
  for (const mutant of mutants) {
    const table = tableOf(mutant);
    if (table.rows[mutant.row] === undefined) {
      throw new Error('no row in the ' + (mutant.table || 'kinds') + ' table is called ' + mutant.row);
    }
    if (!(mutant.field in table.rows[mutant.row])) {
      throw new Error('the ' + mutant.row + ' row has no ' + mutant.field + ' to mutate');
    }
  }
  const reports = mutants.map((m) => ({
    label: (m.table && m.table !== 'kinds' ? m.table + '/' : '') + m.row + '.' + m.field + ' = '
      + String(m.value),
    row: m.row, field: m.field, value: m.value, table: m.table || 'kinds',
    kind: null, notes: [], touched: 0, shots: 0, travelled: 0,
  }));
  const originals = mutants.map((m) => tableOf(m).rows[m.row][m.field]);
  let lastBack = -1;
  const judge = (i, summary) => {
    judgeFlight(reports[i], summary, mutants[i], opts);
    // A mutant on a kind the window never met is not a pass. This is the difference between "the game stood
    // it" and "nothing happened", and at 12 seconds only the first two kinds have turned up. Only the body
    // table can fail this way: a gun row and a ship row are in the run by definition.
    if (reports[i].kind === null && reports[i].touched === 0 && mutants[i].table !== 'weapons'
      && mutants[i].table !== 'ships' && mutants[i].table !== 'upgrades') {
      reports[i].kind = UNTESTED;
      reports[i].notes.push('no ' + mutants[i].row + ' turned up in ' + opts.seconds + 's');
    }
    reports[i].judged = true;
  };
  applyPatch(mutants[0], mutants[0].value);
  try {
    await playBatches(
      mutants.map((unused, i) => Object.assign({
        seeds: [opts.seed], maxSeconds: opts.seconds, policy: 'aware',
        onFrame: driver(opts, reports[i], mutants[i]),
      }, tableOf(mutants[i]).rig(mutants[i].row))),
      // Judged here, as each batch lands, and not afterwards from the returned summaries: a mutant that
      // takes the game down throws out of `playBatches` and the summaries of everything that flew before it
      // are gone with it - which silently dropped the run's own verdicts for the whole sweep before it, until
      // a known-bad riding at the end of the list made 26 of 49 findings disappear (session 225).
      (summaries, i) => {
        lastBack = i;
        judge(i, summaries.flat()[0]);
        applyPatch(mutants[i], originals[i]);
        if (i + 1 < mutants.length) applyPatch(mutants[i + 1], mutants[i + 1].value);
      },
    );
  } catch (err) {
    const at = lastBack + 1;
    reports[at].kind = HARD;
    // The frame that threw is the useful half: a mutant can break the game, the yardstick, or the
    // harness, and the message alone cannot tell them apart.
    reports[at].notes.push('threw: ' + err.message + '  at ' +
      String(err.stack || '').split('\n')[1].trim());
    for (let i = at + 1; i < reports.length; i++) reports[i].kind = SKIPPED;
  } finally {
    mutants.forEach((m, i) => applyPatch(m, originals[i]));
    // Anything that finished without being judged - which should be nothing, since every finished batch
    // reports itself - is said out loud rather than left looking like a pass.
    reports.forEach((report, i) => {
      if (report.judged || report.kind !== null) return;
      report.kind = HARD;
      report.notes.push('the flight came back with no verdict, which is a tool bug, not a clean row');
    });
  }
  return reports;
}

/**
 * Every mutant the options ask for, in a fixed order so two runs can be compared line by line. Rows that are not
 * rows (`BALANCE.weapons.rateMax` is a ceiling, not a gun) and fields a particular row does not carry are
 * skipped: mutating a number the row never had is a different mistake, and `test/row-numbers.test.mjs` is where
 * that one is caught.
 */
export function mutantsFor(opts) {
  const out = [];
  for (const name of opts.tables) {
    const table = TABLES[name];
    const rows = opts.kinds && name === 'kinds' ? opts.kinds : Object.keys(table.rows);
    // `--fields all` asks for every number a row carries, which is the wide sweep - the one that found the
    // negative drone count and the two `drifting` thresholds (session 228). A table can name numbers it does
    // not want read, and the deck's is `ranks`.
    const every = opts.fields !== undefined && opts.fields.length === 1 && opts.fields[0] === 'all';
    for (const row of rows) {
      const rowValues = table.rows[row];
      if (rowValues === undefined || typeof rowValues !== 'object') continue;
      const fields = every
        ? Object.keys(rowValues).filter((f) => typeof rowValues[f] === 'number'
          && !(table.skip || []).includes(f))
        : opts.fields || table.fields;
      for (const field of fields) {
        if (!(field in rowValues)) continue;
        for (const value of opts.values) out.push({ table: name, row, field, value });
      }
    }
  }
  return out;
}

/**
 * Two mutants that are known to be bad, so a sweep that finds nothing can be told apart from a sweep that could
 * not have found anything. The first is exactly the accident that cost session 221 its afternoon: a row that
 * lost its `hull` reads as `undefined` to `makeEnemy`, and `Math.ceil(undefined * ...)` is a NaN hull.
 */
export const POISONS = [
  { row: 'drifter', field: 'hull', value: undefined, why: 'a row that lost its hull' },
  { row: 'drifter', field: 'hull', value: 0, why: 'a hull emptied to zero' },
  // The one the sweep found on its own run: a NaN speed walks a body to a place that is not anywhere,
  // and the off-screen arrows used to fall over there (render/indicators.js).
  { row: 'drifter', field: 'speed', value: NaN, why: 'a speed that is not a number' },
];

/** A mutant that changes nothing, for the checker's own check. */
export function controlMutant() {
  return { row: 'drifter', field: 'hull', value: BALANCE.kinds.drifter.hull };
}

/**
 * Check the checker, from reports that have already been flown. The control must be clean and every poison must
 * be caught; a `blind` result is the interesting one, because it means the sweep would say "nothing found" for
 * a table it cannot actually read. Pass `--prove` and this runs on the front of the same boot the sweep flies,
 * which is the only way: a process gets one game (tools/headless/bot.js).
 */
/** The probes ride at the end of the flight list, so a mutant that takes the game down cannot hide them. */
export function judgeProbes(probeReports) {
  const [control, ...poisons] = probeReports;
  if (control.kind === UNTESTED) {
    throw new Error('the control flight never met a body of its own kind, so nothing here was exercised:'
      + ' ask for a longer --seconds');
  }
  const lost = probeReports.find((r) => r.kind === SKIPPED);
  if (lost !== undefined) {
    throw new Error('the checker never flew, because something before it took the game down; '
      + 'run it on its own with --fields hull');
  }
  if (control.kind !== null) {
    throw new Error('the untouched flight did not pass its own checks: ' + control.notes.join('; '));
  }
  const blind = [];
  POISONS.forEach((poison, i) => {
    const report = poisons[i];
    if (report.kind === null || report.kind === SKIPPED) blind.push(report.label + ' (' + poison.why + ')');
  });
  if (blind.length > 0) throw new Error('the checker is blind to: ' + blind.join('; '));
  return poisons.length;
}

/** The sweep itself, and the count of what it counts as a failure. */
export async function sweep(opts) {
  // One boot answers both questions: the probes ride at the end of the same flight list.
  const probes = opts.prove ? [controlMutant(), ...POISONS] : [];
  const mutants = [...mutantsFor(opts), ...probes];
  if (!opts.quiet) console.log('flying ' + mutants.length + ' mutants at ' + opts.seconds + 's each');
  const reports = await flyAll(opts, mutants);
  const flown = reports.slice(0, reports.length - probes.length);
  if (probes.length > 0) {
    judgeProbes(reports.slice(reports.length - probes.length));
    if (!opts.quiet) console.log('checker: control clean, ' + POISONS.length + ' poisons caught');
  }
  const hard = flown.filter((r) => r.kind === HARD);
  const soft = flown.filter((r) => r.kind === SOFT);
  const skipped = flown.filter((r) => r.kind === SKIPPED);
  const untested = flown.filter((r) => r.kind === UNTESTED);

  console.log('mutants flown: ' + (flown.length - skipped.length)
    + '   game broke on: ' + hard.length + '   degenerate rows: ' + soft.length
    + (untested.length ? '   never exercised: ' + untested.length : '')
    + (skipped.length ? '   never flown: ' + skipped.length : '')
    + (opts.strict ? '   (--strict counts degenerate as failure)' : ''));

  const list = (title, rows) => {
    if (opts.quiet || rows.length === 0) return;
    console.log(title);
    for (const one of rows) console.log('  ' + one.label + (one.notes.length ? ' - ' + one.notes[0] : ''));
  };
  list('the game could not stand these:', hard);
  list('a mistake in the table, though the game stayed standing:', soft);
  list('these never flew, because something before them took the game down:', skipped);
  list('these flew but the kind never turned up, so the mutant was never exercised:', untested);
  return opts.strict ? hard.length + soft.length : hard.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const opts = readArgs(process.argv.slice(2));
  const failures = await sweep(opts);
  process.exitCode = failures > 0 ? 1 : 0;
}
