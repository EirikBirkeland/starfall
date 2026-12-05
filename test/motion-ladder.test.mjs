// The motion ladder: the lever table it is built from, the arithmetic that turns a batch of runs
// into a verdict, and the command line that prints it.
//
// A ruler is only worth what it cannot get wrong about the thing it measures, and there are three
// ways this one could be wrong that no flight would notice:
//
//   * it prices a number the game does not read. Every lever's path is checked against `BALANCE`
//     here, and against the ship row the game builds a body from, so a renamed field is a failure
//     and not a column of the shipped number repeated five times;
//   * it leaves a patch on the table. `playRow` puts one number on `BALANCE` for the length of a
//     child's life, and a test here plays a row and then reads the leaf back - the same tripwire
//     `tools/headless/patch.js` exists for;
//   * it calls a coin flip a finding. The verdicts are the sign test's, and made-up rows are enough
//     to hold down every branch of them: shown better, shown worse, no call, and nothing to compare.
//
// Two of these play the real game, briefly, because a harness that has only ever been handed
// made-up numbers has never met a run that ended before the window opened.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { BALANCE } from '../src/game/balance.js';
import { shipRow } from '../src/game/ships.js';
import { fieldAt } from '../tools/headless/patch.js';
import {
  LEVERS, readArgs, leversOf, pathOf, shippedOf, sharesOf, ladderOf, playRow,
  readingOf, verdictWords, leverWords, report, bySeedOf,
} from '../tools/motion-ladder.js';

const ROOT = path.resolve(import.meta.dirname, '..');

/** One made-up run, the shape `playRow` writes. */
function run(over) {
  return Object.assign({
    lever: 'speed', share: 1, value: 320, seed: 1,
    seconds: 200, died: true, won: false, score: 1000, level: 5,
    hullLost: 2, dashes: 3, killedBy: 'body:drifter',
  }, over);
}

/** One (lever, depth) group's rows: the same seeds, at one share of the ship's own number. */
function group(share, scores, lever) {
  const name = lever === undefined ? 'speed' : lever;
  const shipped = shippedOf(name, BALANCE.ships.default);
  return scores.map((score, i) => run({
    lever: name,
    share: share,
    value: shipped * share,
    shipped: share === 1,
    seed: i + 1,
    score: score,
  }));
}

/** A control the way `pairedRatio` wants one: the seed's score, seed by seed. */
function controlOf(rows) {
  return new Map(rows.map((row) => [row.seed, row.score]));
}

// --- the lever table agrees with the game -------------------------------------

test('every lever is read off a number the game has, on the ship a flight flies', () => {
  const ship = BALANCE.ships.default;
  // The two ship levers and the one field of the ship's row each reads, so a renamed field is a
  // failure here and not a column of the wrong number five times down the page.
  const FROM_ROW = { speed: 'maxSpeed', wait: 'dashCooldown' };
  for (const name of Object.keys(LEVERS)) {
    const lever = LEVERS[name];
    const path = pathOf(name, ship);
    const shipped = shippedOf(name, ship);
    assert.equal(typeof shipped, 'number', name + ' reads a number');
    assert.ok(shipped > 0 && Number.isFinite(shipped), name + ' reads a positive number at ' + path);
    assert.equal(fieldAt(BALANCE, path), shipped, name + ' reads the leaf it names');
    if (FROM_ROW[name] !== undefined) {
      assert.equal(shipped, shipRow(ship)[FROM_ROW[name]],
        name + ' reads the same leaf the ship body is built from (game/ships.js)');
    }
    assert.ok(lever.unit.length > 0, name + ' says what its number is in');
    assert.ok(lever.blurb.length > 20, name + ' says what it is for');
  }
  // The two dash levers need a hand that presses; the engines do not.
  assert.equal(LEVERS.speed.dashless, true);
  assert.equal(LEVERS.wait.dashless, false);
  assert.equal(LEVERS.reach.dashless, false);
});

test('a path with no ship in it is the same path for every ship', () => {
  assert.equal(pathOf('reach', 'wisp'), 'player.dash.distance');
  assert.equal(pathOf('reach', 'needle'), 'player.dash.distance');
  assert.equal(pathOf('speed', 'bulwark'), 'ships.bulwark.maxSpeed');
  assert.equal(shippedOf('speed', 'bulwark'), BALANCE.ships.bulwark.maxSpeed);
  assert.notEqual(shippedOf('speed', 'bulwark'), shippedOf('speed', 'wisp'),
    'and the ships are not all the same speed, which is the whole hangar');
});

test('a lever whose number is missing says which path it wanted', () => {
  const was = BALANCE.player.dash.distance;
  BALANCE.player.dash.distance = undefined;
  try {
    assert.throws(() => shippedOf('reach', 'wisp'), /player\.dash\.distance/);
  } finally {
    BALANCE.player.dash.distance = was;
  }
});

// --- the ladder ---------------------------------------------------------------

test('a ladder always holds the ship, in order, whatever it was asked for', () => {
  const shipped = shippedOf('speed', 'wisp');
  const full = ladderOf('speed', 'wisp', undefined);
  assert.ok(full.some((row) => row.shipped), 'the defaults include the ship');
  assert.deepEqual(full.map((row) => row.share), full.map((row) => row.share).slice().sort((a, b) => a - b),
    'and they are in order');
  for (const row of full) {
    assert.equal(row.lever, 'speed');
    assert.ok(Math.abs(row.value - shipped * row.share) < 1e-9, 'each value is the share of the ship');
  }

  // A ladder asked for without the ship still holds it: a list of numbers with nothing to compare
  // against is not a measurement.
  const asked = ladderOf('speed', 'wisp', [0.5, 2]);
  assert.deepEqual(asked.map((row) => row.share), [0.5, 1, 2]);
  assert.equal(asked.filter((row) => row.shipped).length, 1);
  const only = ladderOf('wait', 'wisp', [1]);
  assert.equal(only.length, 1);
  assert.equal(only[0].value, shippedOf('wait', 'wisp'));
});

test('a share that is not a share is refused', () => {
  assert.deepEqual(sharesOf('0.8,1,1.2'), [0.8, 1, 1.2]);
  assert.throws(() => sharesOf('0.8,zero'), /shares of the shipped number/);
  assert.throws(() => sharesOf('-1'), /shares of the shipped number/);
});

// --- the reading --------------------------------------------------------------

test('a reading counts the deaths, the band and the middles', () => {
  const rows = [
    run({ seed: 1, seconds: 120, died: true, score: 900 }),
    run({ seed: 2, seconds: 300, died: true, score: 3000 }),
    run({ seed: 3, seconds: 420, died: true, score: 100 }),
    run({ seed: 4, seconds: 60, died: true, score: 500 }),
    run({ seed: 5, seconds: 300, died: false, won: false, score: 7000 }),
  ];
  const reading = readingOf(rows, null);
  assert.equal(reading.rows.length, 5);
  assert.equal(reading.died, 4, 'a run that never died has no death to be the middle of');
  assert.equal(reading.middleDeath, 300, 'the upper of the two middle deaths, as every ladder reads one');
  assert.equal(reading.survived, 1);
  assert.equal(reading.inBand, 2, '300 and 420 are inside 4:00-9:00');
  assert.equal(reading.middleScore, 900);
  assert.equal(reading.dashes, 3);
  assert.equal(reading.pair, null, 'the ship\'s own row is paired against nothing');
  assert.equal(verdictWords(reading), '-');
});

test('a batch that never died has no middle of deaths and says so', () => {
  const rows = [run({ seed: 1, died: false, seconds: 300, score: 4000 }),
    run({ seed: 2, died: false, seconds: 300, score: 5000 })];
  // Every seed made the same score as the ship did, which is what a window nothing dies in looks
  // like: no death to be the middle of and no seed with a preference to count.
  const reading = readingOf(rows, new Map([[1, 4000], [2, 5000]]));
  assert.equal(reading.middleDeath, null);
  assert.equal(reading.died, 0);
  assert.equal(reading.inBand, 0);
  assert.equal(reading.survived, 2);
  assert.equal(reading.pair.ties, 2);
  assert.equal(reading.pair.compared, 0);
  assert.equal(verdictWords(reading), '-');
});

test('a row is shown better only when the seeds and the median agree', () => {
  const control = controlOf(group(1, [1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000]));
  // Every seed preferred the faster row, by a tenth: shown better.
  const better = readingOf(group(1.4, [1100, 1100, 1100, 1100, 1100, 1100, 1100, 1100]), control);
  assert.equal(better.pair.wins, 8);
  assert.equal(better.pair.losses, 0);
  assert.equal(verdictWords(better), 'better');
  // The same eight seeds each preferring the slower row by a tenth: shown worse.
  const worse = readingOf(group(0.8, [900, 900, 900, 900, 900, 900, 900, 900]), control);
  assert.equal(verdictWords(worse), 'worse');
  // Four seeds each way: the median still leans one way and the split is a coin's, which is the
  // branch the whole file exists for - a middle of a batch jiggles by tens of percent and the seeds
  // are the only thing that says whether the jiggle is the lever or the batch.
  const coin = readingOf(group(1.16, [1000, 1100, 1100, 900, 900, 1100, 1100, 900]), control);
  assert.equal(coin.pair.wins, 4);
  assert.equal(coin.pair.losses, 3);
  assert.equal(coin.pair.ties, 1);
  assert.equal(coin.pair.medianRatio > 1, true, 'and the median still leans the way the middles do');
  assert.equal(verdictWords(coin), 'no call');
  // Nothing to compare at all reads as nothing to compare, not as a tie.
  assert.equal(verdictWords(readingOf(group(1.4, [1, 2]), new Map())), '-');
});

test('the words a lever gets say what was shown and what the ship stood at', () => {
  const control = controlOf(group(1, [1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000]));
  const shipped = readingOf(group(1, [1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000]), null);
  const better = readingOf(group(1.4, [1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200]), control);
  assert.equal(verdictWords(better), 'better', 'the case below is only about the words');

  const lines = leverWords('speed', [better], shipped, 'escape');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /SHOWN BETTER/i);
  assert.match(lines[0], /448\.00 px\/s \(140% of the ship\)/);
  assert.match(lines[0], /median 1\.20x the score/);
  assert.match(lines[0], /The ship itself stands at 320\.00 px\/s/);

  // A batch that showed nothing says it showed nothing rather than printing an empty verdict.
  const quiet = leverWords('speed',
    [readingOf(group(1.16, [1010, 990, 1000, 1005, 995, 1000, 1010, 990]), control)], shipped, 'escape');
  assert.equal(quiet.length, 1);
  assert.match(quiet[0], /no depth of it was shown/);

  // And the two dash levers on a hand that never presses say so, instead of printing a table of
  // zeros as though it were an answer.
  const dashless = leverWords('wait', [better], shipped, 'off');
  assert.equal(dashless.length, 1);
  assert.match(dashless[0], /nothing to read/i);
  assert.match(dashless[0], /--dash escape/);
  assert.equal(leverWords('speed', [better], shipped, 'off').length, 1,
    'the engines are not one of those two');
});

// --- the page -----------------------------------------------------------------

test('the report prints one table per lever with the ship marked, and no holes in it', () => {
  // One group per lever per depth, the way a flight writes them: the same eight seeds in every one.
  const scores = [900, 950, 1000, 1050, 1100, 1200, 800, 700];
  const rows = [];
  for (const lever of Object.keys(LEVERS)) {
    for (const share of [0.8, 1, 1.4]) rows.push(...group(share, scores, lever));
  }
  const text = report(rows, { lever: 'all', seeds: '1-8', seconds: 300, policy: 'human',
    picks: 'random', dash: 'escape' });
  assert.match(text, /THE ENGINES - ships\.wisp\.maxSpeed/);
  assert.match(text, /THE DASH WAIT - ships\.wisp\.dashCooldown/);
  assert.match(text, /THE DASH REACH - player\.dash\.distance/);
  assert.match(text, /\* 320\.00/, 'the engines\' own row is marked');
  assert.match(text, /\* 2\.50/, 'the dash wait\'s is marked at its own number');
  assert.match(text, /\* 220\.00/, 'and the reach\'s at its own');
  assert.match(text, /THE DASH WAIT: no depth of it was shown/, 'and each lever gets its sentence');
  assert.ok(!text.includes('undefined') && !text.includes('NaN'), 'and no hole in the numbers');
  // Every row of a lever shares the ship's seeds, which is what makes the pairing mean anything.
  assert.equal(bySeedOf(rows, 'speed').size, 8);
});

// --- the command line ---------------------------------------------------------

function ladder(args) {
  return execFileSync(process.execPath, [path.join(ROOT, 'tools', 'motion-ladder.js'), ...args],
    { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

test('the command prints the page and keeps its progress off stdout', () => {
  const out = ladder(['--lever', 'wait', '--seeds', '1', '--seconds', '20', '--values', '1']);
  assert.match(out, /THE DASH WAIT/);
  assert.match(out, /1 seeds of 0m20s/);
  assert.ok(!out.includes('measuring'), 'the progress lines belong on stderr');
  assert.ok(!out.includes('undefined') && !out.includes('NaN'));
});

test('the command refuses what it was not given', () => {
  const refused = (args, message) => {
    let error = null;
    try {
      ladder(args);
    } catch (caught) {
      error = caught;
    }
    assert.ok(error !== null, 'it should have refused: ' + args.join(' '));
    assert.match(error.stderr, message);
  };
  refused(['--lever', 'wings'], /--lever wants one of/);
  refused(['--bot', 'clever'], /--bot wants one of/);
  refused(['--picks', 'gut'], /--picks wants one of/);
  refused(['--dash', 'panic'], /--dash wants one of/);
  refused(['--ship', 'raven'], /--ship wants one of/);
  refused(['--seconds', 'soon'], /--seconds wants a number/);
  refused(['--shards', '0'], /--shards wants a whole number/);
  refused(['--values', '0.8,wide'], /--values wants shares/);
  refused(['--nope'], /unknown flag/);
});

test('the flags are read the way the header says they are', () => {
  const opts = readArgs(['--lever', 'speed', '--seeds', '1-24', '--seconds', '300', '--shards', '4',
    '--dash', 'off', '--bot', 'human', '--picks', 'random']);
  assert.equal(opts.lever, 'speed');
  assert.equal(opts.seeds, '1-24');
  assert.equal(opts.seconds, 300);
  assert.equal(opts.shards, 4);
  assert.equal(opts.dash, 'off');
  assert.deepEqual(leversOf('all'), Object.keys(LEVERS));
  assert.deepEqual(leversOf('reach'), ['reach']);
});

// --- the patch ----------------------------------------------------------------

test('a row puts its number on the table for its own life and not a step longer', async () => {
  const leaf = 'maxSpeed';
  const before = BALANCE.ships.wisp[leaf];
  const row = { lever: 'speed', share: 1.4, value: before * 1.4, shipped: false };
  const rows = await playRow(row, [7], { seconds: 15, policy: 'human', picks: 'random',
    dash: 'off', ship: undefined });
  assert.equal(rows.length, 1, 'one row per seed');
  assert.equal(rows[0].seed, 7);
  assert.equal(rows[0].lever, 'speed');
  assert.equal(rows[0].value, before * 1.4);
  assert.equal(rows[0].dashes >= 0, true);
  assert.equal(BALANCE.ships.wisp[leaf], before, 'and the table is exactly as it was found');
});