#!/usr/bin/env node
// What the ship's own movement numbers are worth, measured on the hand the difficulty band is read on.
//
//   node tools/motion-ladder.js                        every lever, sixteen seeds, the escape habit
//   node tools/motion-ladder.js --lever speed          one lever
//   node tools/motion-ladder.js --seeds 1-32           the argument that matters
//   node tools/motion-ladder.js --dash off             the hand every number in NOTES was measured on
//   node tools/motion-ladder.js --shards 8             eight processes instead of one
//   node tools/motion-ladder.js --values 0.8,0.9,1,1.16,1.4   one lever's ladder, as shares of the ship
//   node tools/motion-ladder.js --ship needle          price it on another of the five bodies
//
// The flags are `--lever speed|wait|reach|all` `--seeds 1-24` `--seconds N` `--bot naive|aware|human`
// `--picks wise|random` `--dash off|escape|dive|along` `--ship <id>` `--values <shares>`
// `--shards K` `--out FILE` (a shard's own rows) and `--play-only` (be a shard). A flight writes its
// progress to stderr and its page to stdout, so `> file` keeps the page and the progress.
//
// What a flight costs, because a ruler nobody flies is a ruler that stops matching the game: one
// lever on 24 seeds is about four minutes at `--shards 8`, and all three is about half an hour. A
// five-minute window is the cheapest one that says anything - the careless batch's middle death is
// around 2m30s without the dash and 3m54s with it, so a shorter window measures a crowd that has not
// arrived yet.
//
// Why this exists. PLAN 10 asks for a careless build to die between 4:00 and 9:00, and every dial
// anybody has swept so far - the crowd's budget and its clock, the weaver, the tank, the arrival
// distance, the price of the first card, the gun's rate, the wave's size - moves the tails of that
// batch and not its middle (PLAN, milestone 10). What all of those have in common is that **none of
// them is about the ship**: they are numbers about the crowd or about the gun. PLAN's own answer to
// the gap names the missing lever - "what decides a careless run's life is where the ship is
// standing, and no number in `balance.js` is about where the ship is standing" - and NOTES session
// 197 left the matching card unfinished: *a control line that pays, priced before it is shipped*,
// after CONCUSSION (shot knockback) was built, found to make the reference build worse, and reverted.
//
// So this file prices the three numbers a control card could actually be built from, before anybody
// builds one. A card is a lever at four or five ranks, so each lever is flown at the shares of the
// shipped number a card ladder would span: a fifth off and a third on for the engines, a ceiling and
// a lazier dash for the wait, a stub and two longer dashes for the reach. The shipped number is read
// off `BALANCE` at run time and is always in the list, so this file can never disagree with the game
// about what the ship is.
//
// Three rules, and each one is here because a version of it was got wrong before:
//
//   **The verdict is bought with the score and not with the middle of the deaths.** That is the
//   lesson `tools/dash-habit.js` was written for: a hand can stretch the deaths out by running away
//   from the crowd all game while making half the score. The middle of the deaths is printed beside
//   it because it is the number PLAN's band is read in, and it is not the number that decides.
//
//   **Every row is paired against the shipped one seed against seed** (`tools/headless/pairs.js`),
//   not compared by its middle. A middle of a batch of runs jiggles by tens of percent, and two
//   batches that share their seeds can be asked which one each seed preferred - the only reading
//   that survives a long-tailed score. A row is *shown* better or worse only when the sign test
//   agrees with the median ratio; anything else prints as `no call`, which on sixteen seeds is most
//   things and is the honest answer.
//
//   **One boot per process.** The modules hold the world (tools/headless/harness.js), so every row -
//   including the one at `--shards 1` - is played by a child of this same tool (`--play-only`). That
//   is what makes `--shards` a thing and what keeps a patch on `BALANCE` from leaking into the next
//   row, because a child that exits takes its table with it. The patch itself goes through
//   `tools/headless/patch.js`, the same door every other dial probe uses, and is remembered leaf by
//   leaf rather than by copying the row it covers.
//
// It prints and it does not judge, like `tools/balance-report.js`: there is no threshold in this file
// and no number in it is called good. What it answers is the question the unfinished card asked - is
// the ship's movement a lever worth a slot - and the answer it prints is the one that goes into
// `BALANCE.upgrades`, or into NOTES as the reason a card was not built.

import { pathToFileURL } from 'node:url';

import { BALANCE } from '../src/game/balance.js';
import { SHIPS } from '../src/game/ships.js';
import { playOneRun, POLICIES, PICKS, DASH_HABITS } from './headless/bot.js';
import { bootGame } from './headless/harness.js';
import { table, clock, int, dec } from './headless/tables.js';
import { parseSeeds, writeRows, playSharded } from './headless/shards.js';
import { median, pairedRatio, pairWords, isBetter, isWorse } from './headless/pairs.js';
import { fieldAt, applyPatches } from './headless/patch.js';
import { ARC } from './difficulty-arc.js';

/**
 * The three numbers a control card could be built from, and where each one is written.
 *
 * `ratios` are shares of the shipped number and they are the ladder: a card at these depths is what
 * the row measures. They are shares and not absolute numbers so that the same ladder means the same
 * thing on every body - the Bulwark's engines are a fifth slower than the Wisp's, and a card that
 * takes a tenth off is a tenth off whichever ship flies it. `path` is a path under `BALANCE` with
 * `{ship}` for the ship the flight flies; the reach has no `{ship}` because the dash's reach belongs
 * to every ship (`BALANCE.player.dash`, read in game/player.js).
 */
const LEVERS = {
  speed: {
    asks: 'the engines',
    blurb: 'how fast the ship travels when the controls point somewhere',
    path: 'ships.{ship}.maxSpeed',
    unit: 'px/s',
    ratios: [0.8, 0.9, 1, 1.16, 1.4],
    // The two dash levers read nothing on a hand that never presses the dash. The engines are the
    // one lever that can be priced on either hand, which is what makes `--dash off` worth having:
    // that is the hand every number already in NOTES was measured on.
    dashless: true,
  },
  wait: {
    asks: 'the dash wait',
    blurb: 'how long the ship waits before the dash comes back',
    path: 'ships.{ship}.dashCooldown',
    unit: 's',
    ratios: [0.4, 0.6, 1, 1.36],
    dashless: false,
  },
  reach: {
    asks: 'the dash reach',
    blurb: 'how much ground one dash covers',
    path: 'player.dash.distance',
    unit: 'px',
    ratios: [0.68, 0.86, 1, 1.36, 1.73],
    dashless: false,
  },
};

const DEFAULTS = {
  lever: 'all',
  seeds: '1-16',
  seconds: 300,
  policy: 'human',
  picks: 'random',
  dash: 'escape',
  ship: undefined,
  values: undefined,
  shards: 1,
  playOnly: false,
  outfile: '',
};

/** The ship a flight flies, which is also the ship whose row the levers are read off. */
function shipOf(opts) {
  return opts.ship === undefined ? BALANCE.ships.default : opts.ship;
}

function readArgs(argv) {
  const opts = Object.assign({}, DEFAULTS);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => { i++; return argv[i]; };
    if (arg === '--lever') opts.lever = next();
    else if (arg === '--seeds') opts.seeds = next();
    else if (arg === '--seconds') opts.seconds = Number(next());
    else if (arg === '--bot') opts.policy = next();
    else if (arg === '--picks') opts.picks = next();
    else if (arg === '--dash') opts.dash = next();
    else if (arg === '--ship') opts.ship = next();
    else if (arg === '--values') opts.values = next();
    else if (arg === '--shards') opts.shards = Number(next());
    else if (arg === '--play-only') opts.playOnly = true;
    else if (arg === '--out') opts.outfile = next();
    else { console.error('unknown flag: ' + arg); process.exit(2); }
  }
  if (opts.lever !== 'all' && LEVERS[opts.lever] === undefined) {
    console.error('--lever wants one of: ' + Object.keys(LEVERS).join(', ') + ', or all');
    process.exit(2);
  }
  if (POLICIES[opts.policy] === undefined) {
    console.error('--bot wants one of: ' + Object.keys(POLICIES).join(', '));
    process.exit(2);
  }
  if (PICKS[opts.picks] === undefined) {
    console.error('--picks wants one of: ' + Object.keys(PICKS).join(', '));
    process.exit(2);
  }
  if (DASH_HABITS[opts.dash] === undefined) {
    console.error('--dash wants one of: ' + Object.keys(DASH_HABITS).join(', '));
    process.exit(2);
  }
  if (opts.ship !== undefined && !SHIPS.some((ship) => ship.id === opts.ship)) {
    console.error('--ship wants one of: ' + SHIPS.map((ship) => ship.id).join(', '));
    process.exit(2);
  }
  if (!Number.isFinite(opts.seconds) || opts.seconds <= 0) {
    console.error('--seconds wants a number of seconds');
    process.exit(2);
  }
  if (!Number.isFinite(opts.shards) || opts.shards < 1) {
    console.error('--shards wants a whole number of processes');
    process.exit(2);
  }
  return opts;
}

/** The levers this flight measures, in the table's order. */
function leversOf(name) {
  return name === 'all' ? Object.keys(LEVERS) : [name];
}

/** The path one lever's number lives at, for the ship this flight flies. */
function pathOf(lever, ship) {
  return LEVERS[lever].path.replace('{ship}', ship);
}

/** The shares `--values` asked for, each checked to be a share of something. */
function sharesOf(text) {
  return String(text).split(',').map((word) => {
    const share = Number(word);
    if (!Number.isFinite(share) || share <= 0) {
      throw new Error('--values wants shares of the shipped number, for example 0.8,0.9,1,1.2');
    }
    return share;
  });
}

/** The shipped number a lever is read off `BALANCE`, or an error naming the path that is missing. */
function shippedOf(lever, ship) {
  const path = pathOf(lever, ship);
  const value = fieldAt(BALANCE, path);
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error('BALANCE has no number called ' + path + ', which ' + lever + ' is read off');
  }
  return value;
}

/**
 * One lever's ladder: the shares asked for, each turned into the number it means on the shipped one.
 *
 * `asked` replaces the lever's own list so a probe can ask about a depth the defaults do not reach;
 * the shipped share is always put back in, because a ladder with nothing to compare against is a
 * list of numbers and not a measurement.
 */
function ladderOf(lever, ship, asked) {
  const shipped = shippedOf(lever, ship);
  const shares = (asked === undefined ? LEVERS[lever].ratios : asked).slice();
  if (!shares.includes(1)) shares.push(1);
  shares.sort((a, b) => a - b);
  return shares.map((share) => ({
    lever: lever,
    share: share,
    value: shipped * share,
    shipped: share === 1,
  }));
}

/**
 * Play one row - one lever at one depth, on these seeds - and return one row per run.
 *
 * This is what a child process does, and only that: one boot per process is the harness's rule, and
 * the patch goes on `BALANCE` for the length of this child's life and no longer.
 */
async function playRow(row, seeds, opts) {
  const path = pathOf(row.lever, shipOf(opts));
  const was = fieldAt(BALANCE, path);
  if (typeof was !== 'number') throw new Error('BALANCE has no number called ' + path);
  // The patch goes on before a single launch: a ship's engines and its dash wait are read off its
  // row when the run starts (game/ships.js), so a number moved after the launch is a number this
  // run never had.
  const restore = applyPatches([{ path: path, value: row.value, was: was }], BALANCE);
  try {
    const game = await bootGame({ seed: seeds[0] });
    const out = [];
    for (let i = 0; i < seeds.length; i++) {
      // Every run but the first gets a title screen that has never seen a frame, which is what makes
      // one seed one afternoon and not the same afternoon played twice (tools/headless/bot.js).
      if (i > 0) await game.resetToTitle(seeds[i]);
      const summary = playOneRun(game, {
        maxSeconds: opts.seconds,
        policy: opts.policy,
        picks: opts.picks,
        dash: opts.dash,
        ship: opts.ship,
      });
      const stats = summary.stats;
      out.push({
        lever: row.lever,
        share: row.share,
        value: row.value,
        seed: seeds[i],
        seconds: summary.seconds,
        died: summary.died,
        won: summary.won,
        score: stats.score,
        level: stats.level,
        hullLost: stats.hullLost,
        dashes: summary.tally.dashes,
        killedBy: stats.killedBy,
      });
    }
    game.stop();
    return out;
  } finally {
    restore();
  }
}

/** Every row of one flight: the levers asked for, at their ladders, on the seeds asked for. */
async function measure(opts) {
  const seeds = parseSeeds(opts.seeds);
  const asked = opts.values === undefined ? undefined : sharesOf(opts.values);
  const ship = shipOf(opts);
  const rows = [];
  for (const name of leversOf(opts.lever)) {
    for (const row of ladderOf(name, ship, asked)) {
      process.stderr.write('measuring ' + name + ' at ' + dec(row.value, 2) + ' '
        + LEVERS[name].unit + ' (' + Math.round(row.share * 100) + '% of the ship), '
        + seeds.length + ' seeds\n');
      // Always through a child, even at one shard: the row patches `BALANCE` and a child that exits
      // cannot leave the patch behind for the next row.
      rows.push(...await playSharded({
        name: 'motion-' + name + '-' + row.share,
        tool: import.meta.url,
        seeds: seeds,
        shards: opts.shards,
        pass: ['--lever', name, '--values', String(row.share), '--seconds', String(opts.seconds),
          '--bot', opts.policy, '--picks', opts.picks, '--dash', opts.dash]
          .concat(opts.ship === undefined ? [] : ['--ship', opts.ship]),
      }));
    }
  }
  return rows;
}

/** The shipped row's scores by seed, which is what the other rows of its lever are paired against. */
function bySeedOf(rows, lever) {
  return new Map(rows.filter((row) => row.lever === lever && row.share === 1)
    .map((row) => [row.seed, row.score]));
}

/** One (lever, depth) group's reading: the middles a table prints and the pair that decides. */
function readingOf(rows, control) {
  const deaths = rows.filter((row) => row.died).map((row) => row.seconds);
  return {
    rows: rows,
    middleDeath: median(deaths),
    died: deaths.length,
    middleScore: median(rows.map((row) => row.score)),
    middleLevel: median(rows.map((row) => row.level)),
    hullLost: median(rows.map((row) => row.hullLost)),
    dashes: rows.reduce((total, row) => total + row.dashes, 0) / Math.max(1, rows.length),
    survived: rows.filter((row) => !row.died && !row.won).length,
    inBand: rows.filter((row) => row.died && row.seconds >= ARC.from && row.seconds <= ARC.to).length,
    pair: control === null ? null : pairedRatio(new Map(rows.map((row) => [row.seed, row.score])), control),
  };
}

/** `better`, `worse`, or `no call` - the pair's verdict in the one word a table has room for. */
function verdictWords(reading) {
  if (reading.pair === null || reading.pair.compared === 0) return '-';
  if (isBetter(reading.pair)) return 'better';
  if (isWorse(reading.pair)) return 'worse';
  return 'no call';
}

/** The columns of one lever's table, and the row that fills them. */
const COLUMNS = {
  align: ['l', 'r', 'r', 'r', 'r', 'l', 'r', 'r', 'r', 'r', 'r', 'r'],
  header: ['value', 'of ship', 'middle death', 'died', 'in band', 'verdict', 'seeds', 'median',
    'middle score', 'level', 'hull lost', 'dashes'],
  cell: (reading) => {
    const row = reading.rows[0];
    const pair = reading.pair;
    const shown = pair !== null && pair.compared > 0;
    return [
      (row.shipped ? '* ' : '  ') + dec(row.value, 2),
      Math.round(row.share * 100) + '%',
      reading.middleDeath === null ? 'never died' : clock(reading.middleDeath),
      reading.died + '/' + reading.rows.length,
      reading.inBand + '/' + reading.died,
      verdictWords(reading),
      shown ? pair.wins + '/' + (pair.wins + pair.losses) : '-',
      shown ? dec(pair.medianRatio, 2) + 'x' : '-',
      int(reading.middleScore),
      dec(reading.middleLevel, 1),
      dec(reading.hullLost, 1),
      dec(reading.dashes, 1),
    ];
  },
};

/**
 * What the flight says about one lever, in the sentences a person reads.
 *
 * `shipped` is the ship's own reading and is what every comparison here is against.
 */
function leverWords(name, others, shipped, dash) {
  const lever = LEVERS[name];
  if (!lever.dashless && dash === 'off') {
    return [lever.asks.toUpperCase() + ': nothing to read. This hand never presses the dash, so '
      + 'the ' + lever.asks + ' is a number about a press nobody made. Fly it with `--dash escape`.'];
  }
  const describe = (reading) => dec(reading.rows[0].value, 2) + ' ' + lever.unit + ' ('
    + Math.round(reading.rows[0].share * 100) + '% of the ship) '
    + (isBetter(reading.pair) ? 'shown better' : 'shown worse') + ' on ' + pairWords(reading.pair)
    + ', median ' + dec(reading.pair.medianRatio, 2) + 'x the score';
  const better = others.filter((reading) => isBetter(reading.pair));
  const worse = others.filter((reading) => isWorse(reading.pair));
  const base = 'The ship itself stands at ' + dec(shipped.rows[0].value, 2) + ' ' + lever.unit
    + ', middling at ' + (shipped.middleDeath === null ? 'no death in this window' : clock(shipped.middleDeath))
    + ' and ' + int(shipped.middleScore) + ' a run.';
  const lines = [];
  if (better.length > 0) lines.push(lever.asks.toUpperCase() + ': ' + better.map(describe).join('; ') + '. ' + base);
  if (worse.length > 0) lines.push(lever.asks.toUpperCase() + ': ' + worse.map(describe).join('; ') + '.');
  if (lines.length === 0) {
    lines.push(lever.asks.toUpperCase() + ': no depth of it was shown to be worth more or less than '
      + 'the ship on ' + shipped.rows.length + ' seeds, so ' + lever.blurb + ' is not a lever this '
      + 'batch can price. ' + base);
  }
  return lines;
}

/** The whole report: one table per lever, then what the flight says about each of them. */
function report(rows, opts) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.lever + '@' + row.share;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const readings = new Map();
  for (const [key, group] of groups) {
    readings.set(key, readingOf(group, group[0].share === 1
      ? null : bySeedOf(rows, group[0].lever)));
  }

  const out = [];
  const ship = shipOf(opts);
  const seeds = bySeedOf(rows, leversOf(opts.lever)[0]).size;
  out.push('the ship\'s own movement numbers: ' + seeds + ' seeds of ' + clock(opts.seconds) + ', '
    + opts.policy + ' bot answering the level-up ' + opts.picks + ', '
    + (opts.dash === 'off' ? 'no dash at all' : 'the `' + opts.dash + '` dash habit')
    + ', flying the ' + ship + '.');
  out.push('Every row flies the same seeds as the ship\'s own row (marked *) and is paired against it '
    + 'seed by seed (tools/headless/pairs.js). `verdict` is bought with the score, the way every '
    + 'ladder here buys it: `better` and `worse` need the sign test to agree with the median ratio, '
    + 'and `no call` is what a batch this size usually says. `in band` is the share of this row\'s '
    + 'deaths that fell inside PLAN\'s 4:00-9:00 - the sentence tools/difficulty-arc.js owns, printed '
    + 'here because a lever that moves it is a lever worth knowing about.');
  out.push('');

  for (const name of leversOf(opts.lever)) {
    const lever = LEVERS[name];
    const keys = [...groups.keys()].filter((key) => key.startsWith(name + '@'))
      .sort((a, b) => Number(a.split('@')[1]) - Number(b.split('@')[1]));
    const shipped = readings.get(name + '@1');
    const others = keys.filter((key) => key !== name + '@1').map((key) => readings.get(key));
    out.push(table(lever.asks.toUpperCase() + ' - ' + pathOf(name, ship) + ', '
      + dec(shippedOf(name, ship), 2) + ' ' + lever.unit + ' on the ' + ship, lever.blurb,
      COLUMNS.align, COLUMNS.header, keys.map((key) => COLUMNS.cell(readings.get(key)))));
    out.push('');
    for (const line of leverWords(name, others, shipped, opts.dash)) out.push(line);
    out.push('');
  }
  return out.join('\n');
}

/** Only run when called as a command, so a test can import the parts above. */
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const opts = readArgs(process.argv.slice(2));
  try {
    if (opts.playOnly) {
      // A shard: play this one row's seeds, write them, say nothing. The lever and the depth come
      // back in as `--lever` and `--values`, so being a shard needs no code path of its own.
      const share = Number(opts.values);
      const ladder = ladderOf(opts.lever, shipOf(opts), [share]);
      const row = ladder.find((entry) => entry.share === share);
      if (row === undefined) throw new Error('--values ' + opts.values + ' is not on this lever\'s ladder');
      writeRows(opts.outfile, await playRow(row, parseSeeds(opts.seeds), opts));
    } else {
      console.log(report(await measure(opts), opts));
    }
  } catch (err) {
    console.error(String(err && err.message ? err.message : err));
    process.exit(2);
  }
}

export { LEVERS, DEFAULTS, readArgs, leversOf, pathOf, shippedOf, sharesOf, ladderOf, playRow,
  measure, bySeedOf, readingOf, verdictWords, leverWords, report, COLUMNS };