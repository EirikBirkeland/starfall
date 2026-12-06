#!/usr/bin/env node
/**
 * Does the size of your window decide how hard the run is?
 *
 * It can. The simulation is told exactly one thing about the screen - `world.view.w` and `world.view.h` - and
 * three rules read it (grep `world.view` in `src/game`, and there are only four files):
 *
 *   - `waves.js` stands every arriving body on the border of the window, pushed out by its own body plus
 *     `waves.margin`, so a wave "comes in off the edge of the screen" (`borderOnRay`, `viewBox`);
 *   - `bosses.js` sizes the Warden's cage as at least the window plus `spec.beyond` (`cageBox`);
 *   - `ambient.js` wanders the menu crowd around a screen's worth of arena (`crowdBox`) - decoration, and no
 *     part of a run.
 *
 * So a person on a 3440x1440 monitor is spawned for from farther away than one on a 1024x768 laptop, and
 * nobody has ever measured by how much. This is the measurement. It is also the reason the tape viewer boots
 * its iframe at 1280x720 rather than fitting the page (session 234): a run is a function of its window, and
 * every number in PLAN.md and NOTES.md was flown at 1280x720, so that size is the reference row and a row
 * from anywhere else is a different game being described.
 *
 * `--distance` answers the mechanism directly instead of the outcome: for each window it flies one run and,
 * for every body that appears, writes down how far from the ship it appeared and whether it appeared inside
 * the visible band at all. Walking arrivals should be off-screen always; a nonzero on-screen share would mean
 * bodies materialising in the player's face, and the number that decides it is the spawn ring's radius, which
 * is `view.w/2 + margin` and therefore moves with the window by construction.
 *
 *   node tools/window-fairness.js                             the pricing hand, 24 seeds, five minutes
 *   node tools/window-fairness.js --hand careless --seconds 120
 *   node tools/window-fairness.js --distance                  what each window's spawn ring actually is
 *   node tools/window-fairness.js --sizes pocket,tall         a subset
 */
import { bootGame } from './headless/harness.js';
import { playOneRun, botFrame, startBotRun, FRAME_MS } from './headless/bot.js';
import { ARC } from './difficulty-arc.js';

/** The windows worth asking about. `reference` is the size every other number here was measured at. */
const SIZES = [
  { name: 'pocket', w: 480, h: 360, why: 'a window dragged down to nothing' },
  { name: 'old-laptop', w: 1024, h: 768, why: 'the old default' },
  { name: 'small', w: 960, h: 540, why: 'half of hd' },
  { name: 'reference', w: 1280, h: 720, why: 'what the harness and the viewer boot at' },
  { name: 'laptop', w: 1440, h: 900, why: 'a common work machine' },
  { name: 'fullhd', w: 1920, h: 1080, why: 'the common desktop' },
  { name: 'ultrawide', w: 2560, h: 1080, why: 'a 21:9 desk' },
  { name: 'superwide', w: 3440, h: 1440, why: 'the widest thing sold' },
  { name: 'tall', w: 700, h: 1200, why: 'a browser parked at the side of a screen' },
];

/**
 * The two hands this project quotes with, taken from `tools/difficulty-arc.js`'s own defaults rather than
 * invented here: the pricing hand (`aware` eyes, `wise` cards) and the careless one - a person's hands behind
 * the wheel and a die where the cards are offered.
 */
const HANDS = {
  aware: { policy: 'aware', picks: 'wise' },
  careless: { policy: 'human', picks: 'random' },
};

/** What the arena's own budget is, so the share column means something (game/balance.js). */
const CROWD_BUDGET_NOTE = 'waves.crowdBudget';

function readArgs(argv) {
  const opts = { hand: 'aware', seconds: 300, seeds: '20261006-20261029', distance: false, sizes: null };
  for (let i = 2; i < argv.length; i++) {
    const next = () => argv[++i];
    if (argv[i] === '--hand') opts.hand = next();
    else if (argv[i] === '--seconds') opts.seconds = Number(next());
    else if (argv[i] === '--seeds') opts.seeds = next();
    else if (argv[i] === '--sizes') opts.sizes = next().split(',');
    else if (argv[i] === '--distance') opts.distance = true;
    else throw new Error('window-fairness does not understand ' + argv[i]);
  }
  if (opts.hand !== 'aware' && opts.hand !== 'careless') {
    throw new Error('the hands are aware and careless, not ' + opts.hand);
  }
  return opts;
}

function seedList(spec) {
  const m = /^(\d+)-(\d+)$/.exec(spec);
  if (m) {
    const out = [];
    for (let s = Number(m[1]); s <= Number(m[2]); s++) out.push(s);
    return out;
  }
  return spec.split(',').map((s) => Number(s));
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function clockOf(seconds) {
  if (seconds === null) return '-';
  const s = Math.round(seconds);
  return Math.floor(s / 60) + 'm' + String(s % 60).padStart(2, '0') + 's';
}

function mean(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** One row per window, the same seeds and the same hand through all of them. */
async function sweep(opts, sizes) {
  const seeds = seedList(opts.seeds);
  const game = await bootGame({ root: process.cwd(), seed: seeds[0], dpr: 1 });
  const rows = [];
  for (const size of sizes) {
    const summaries = [];
    for (const seed of seeds) {
      await game.resetToTitle(seed);
      game.setViewport(size.w, size.h);
      summaries.push(playOneRun(game, {
        maxSeconds: opts.seconds,
        policy: HANDS[opts.hand].policy,
        picks: HANDS[opts.hand].picks,
      }));
    }
    const died = summaries.filter((s) => s.died);
    rows.push({
      size: size,
      runs: summaries.length,
      deaths: died.length,
      middle: median(died.map((s) => s.seconds)),
      longest: Math.max(...summaries.map((s) => s.seconds)),
      score: Math.round(mean(summaries.map((s) => s.stats.score))),
      kills: Math.round(mean(summaries.map((s) => s.stats.kills))),
      crowd: +mean(summaries.map((s) => s.crowd)).toFixed(2),
      share: mean(summaries.map((s) => s.full * 100)),
      bosses: mean(summaries.map((s) => s.stats.bossesDown)),
    });
    console.log(`  ${size.name} ${size.w}x${size.h} (${size.why}): ${died.length}/${summaries.length} died,`
      + ` middle ${clockOf(rows.at(-1).middle)}, mean crowd ${rows.at(-1).crowd}`);
  }
  game.stop();
  return rows;
}

/**
 * What each window's arrival ring actually is: fly one run and, for every body the arena adds, write down the
 * distance from the ship at the frame it appeared and whether that was inside the visible band.
 */
async function rings(opts, sizes) {
  const seed = seedList(opts.seeds)[0];
  const game = await bootGame({ root: process.cwd(), seed: seed, dpr: 1 });
  const out = [];
  for (const size of sizes) {
    await game.resetToTitle(seed);
    game.setViewport(size.w, size.h);
    startBotRun(game);
    game.step(FRAME_MS);                       // the launch press, and the run is away
    const seen = [];
    const known = new Set();
    let guard = 0;
    while (game.world.state !== game.STATE.OVER && game.world.state !== game.STATE.WON && guard < opts.seconds * 60) {
      botFrame(game, HANDS[opts.hand].policy, HANDS[opts.hand].picks);
      game.step(FRAME_MS);
      // Every body the world is holding that this loop has not written down yet arrived this frame, and its
      // distance and visibility are true right now, one step after it was stood there.
      for (const e of game.world.enemies) {
        if (known.has(e)) continue;
        known.add(e);
        const dx = e.x - game.player.x;
        const dy = e.y - game.player.y;
        seen.push({
          kind: e.type,
          d: Math.hypot(dx, dy),
          onScreen: Math.abs(dx) <= size.w / 2 && Math.abs(dy) <= size.h / 2,
        });
      }
      guard++;
    }
    const ds = seen.map((s) => s.d);
    out.push({
      size: size,
      seed: seed,
      all: seen,
      spawns: seen.length,
      onScreen: seen.filter((s) => s.onScreen).length,
      mean: mean(ds),
      p05: percentile(ds, 0.05),
      p95: percentile(ds, 0.95),
    });
  }
  game.stop();
  return out;
}

function percentile(values, q) {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

function printSweep(rows, opts) {
  const ref = rows.find((r) => r.size.name === 'reference') || rows[0];
  // A short window at the aware hand kills nobody, and a middle death time that does not exist cannot be the
  // measure. Score per window is the honest substitute, and whichever it is gets said in the header rather
  // than left as a column full of dashes.
  const byDeath = ref.middle !== null;
  const measure = (r) => (byDeath ? r.middle : r.score);
  const refValue = measure(ref);
  console.log('');
  console.log(`window ${opts.hand} hand, ${opts.seconds}s window, ${rows[0].runs} seeds.`
    + ` Share is the mean of ${CROWD_BUDGET_NOTE}. The reference row is the size every other number here is.`);
  console.log(`The ratio column is ${byDeath ? 'middle death times' : 'mean score - nobody died in this'
    + ' window, so survival cannot be the measure'} over the reference's.`);
  console.log('');
  console.log('window        shape      death   middle   vs ref   score    kills  crowd  arena share  bosses');
  for (const r of rows) {
    const value = measure(r);
    const ratio = refValue && value !== null ? value / refValue : null;
    console.log(
      `${(r.size.w + 'x' + r.size.h).padEnd(14)}`
      + `${r.size.name.slice(0, 9).padEnd(11)}`
      + `${(r.deaths + '/' + r.runs).padEnd(8)}`
      + `${clockOf(r.middle).padEnd(9)}`
      + `${(ratio === null ? '-' : ratio.toFixed(2) + 'x').padEnd(9)}`
      + `${String(r.score).padEnd(9)}`
      + `${String(r.kills).padEnd(7)}`
      + `${r.crowd.toFixed(2).padStart(5)}`
      + `${(r.share.toFixed(1) + '%').padStart(13)}`
      + `${r.bosses.toFixed(2).padStart(8)}`);
  }
  console.log('');
  // Same discipline as `tools/killer-shares.js`: three deaths cannot carry a middle, and a verdict built out
  // of one is how the drifter got accused in session 218.
  const thinnest = Math.min(...rows.map((r) => r.deaths));
  if (thinnest < ARC.minDeaths) {
    console.log('warning: the thinnest row has ' + thinnest + ' deaths, and ' + ARC.minDeaths + ' is what'
      + ' `tools/difficulty-arc.js` requires before a middle or a share is read at all. The pace columns'
      + ' (score, kills, crowd) are measured on every run and stand; the middle death column does not,'
      + ' and neither does any verdict built on it.');
    console.log('');
  }
  const ratios = rows.map((r) => (refValue && measure(r) !== null ? measure(r) / refValue : null))
    .filter((x) => x !== null);
  const low = Math.min(...ratios);
  const high = Math.max(...ratios);
  const spread = low > 0 ? high / low : Infinity;
  const said = spread === Infinity ? 'more than the table can say' : spread.toFixed(2) + 'x';
  console.log(`widest/narrowest spread of ${byDeath ? 'the middle death' : 'the mean score'}: ${said}`
    + ` (${low.toFixed(2)}x to ${high.toFixed(2)}x of the reference).`);
  if (spread < (byDeath ? 1.1 : 1.2)) {
    console.log('verdict: the window does not decide the run - the arrival ring moves and this measure does not.');
  } else if (byDeath) {
    console.log('verdict: the window does decide how long you live, by up to ' + said
      + '. Either the arrival ring should stop reading the raw window, or every quoted number should name the'
      + ' size it was flown at.');
  } else {
    console.log('verdict: the window did not decide who lived in this window, but it does decide the pace - a'
      + ' wide screen is spawned for from further off, so there is less to shoot at per minute, by ' + said
      + '. Equal survival and unequal score is a fairness question, not a rounding one.');
  }
}

function printRings(rows) {
  console.log('');
  console.log('one run per window, every body written down at the frame it appeared (seed ' + rows[0].seed + ').');
  console.log('');
  console.log('window        spawns  on-screen  distance mean   p05    p95    half-width');
  for (const r of rows) {
    console.log(
      `${(r.size.w + 'x' + r.size.h).padEnd(14)}`
      + `${String(r.spawns).padStart(6)}  `
      + `${(r.onScreen + ' (' + (r.spawns ? (r.onScreen / r.spawns * 100).toFixed(1) : '0') + '%)').padStart(10)}  `
      + `${(r.mean.toFixed(0) + 'px').padStart(12)}  `
      + `${(r.p05.toFixed(0) + 'px').padStart(6)}  `
      + `${(r.p95.toFixed(0) + 'px').padStart(6)}  `
      + `${(r.size.w / 2 + 'px').padStart(10)}`);
  }

  // Which kinds were the ones that turned up already visible. Only one kind is allowed to be landed in sight
  // (BALANCE.kinds.sniper.arrival === 'inSight', and `inSightSpot` keeps it `min` px off the ship), and the
  // others that can appear inside the window are the ones the arena puts down where its own fight is: a swarm
  // pack's young (kinds.js) and a boss's own bodies and cells (bosses.js). A *wave* kind showing up here at
  // under `waves.minDistance` would be a body materialising in the player's face, which is what this table
  // is watching for.
  const byKind = new Map();
  for (const r of rows) {
    for (const s of r.all) {
      const row = byKind.get(s.kind) || { kind: s.kind, spawns: 0, onScreen: 0, min: Infinity };
      row.spawns++;
      if (s.onScreen) row.onScreen++;
      row.min = Math.min(row.min, s.d);
      byKind.set(s.kind, row);
    }
  }
  console.log('');
  console.log('kind            spawns  appeared already on screen   nearest appearance');
  for (const row of [...byKind.values()].sort((a, b) => b.onScreen - a.onScreen)) {
    console.log(
      `${row.kind.padEnd(16)}${String(row.spawns).padStart(6)}  `
      + `${(row.onScreen + ' (' + (row.onScreen / row.spawns * 100).toFixed(1) + '%)').padStart(26)}  `
      + `${(row.min.toFixed(0) + 'px').padStart(20)}`);
  }
}

const opts = readArgs(process.argv);
let sizes = opts.sizes === null ? SIZES
  : SIZES.filter((s) => opts.sizes.includes(s.name));
if (opts.sizes !== null) {
  // A name that matches nothing used to be dropped in silence, and a table of four rows when five were asked
  // for reads like a result rather than a typo.
  const unknown = opts.sizes.filter((asked) => !SIZES.some((s) => s.name === asked));
  if (unknown.length > 0) {
    throw new Error('no window is called ' + unknown.join(', ') + '; the names are '
      + SIZES.map((s) => s.name).join(', '));
  }
}
if (sizes.length === 0) throw new Error('no window selected');

if (opts.distance) {
  printRings(await rings(opts, sizes));
} else {
  console.log(`flying ${sizes.length} windows x ${seedList(opts.seeds).length} seeds at the ${opts.hand} hand...`);
  printSweep(await sweep(opts, sizes), opts);
}
