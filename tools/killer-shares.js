#!/usr/bin/env node
// What each kind is really killing with, once you take out how many of them there were.
//
// `tools/difficulty-arc.js` prints a killer table as a share of deaths, and a share of deaths on its
// own is not a statement about a kind - it is a statement about the crowd you were standing in. This
// was learned the hard way (session 218, 48 seeds, the careless hand): the drifter came top at 36% of
// deaths and every table this project had ever printed looked like an accusation of whatever happened
// to be the most numerous body. Sample what the arena was actually made of all the way through those
// same runs, and the drifter is **51.8% of the arena** taking **36% of the deaths** - an index of
// 0.70, meaning it ends fewer runs than its presence earns. The same batch puts the darter at 5.6% of
// the arena and 27% of the deaths (**4.91**) and the weaver at 6.7% and 27% (**4.10**). Read that way
// the two small fast kinds are the killers and the drifter is scenery people bump into.
//
// The index is the whole tool: share of deaths divided by share of the crowd. One is what ended you;
// the other is how often you were ever near one. Nothing about a body is measured until both are on
// the table, and a ceiling read on the raw share alone can only ever name the largest crowd.
//
// Four reads later (sessions 218 and 219, 48 seeds each) the shape has not moved: the weaver scores 4.50 and
// 4.21 on the two hands at twenty minutes and 4.80 and 4.53 at five, while the drifter sits at 0.68-
// 0.75 everywhere - the most common body in the game is the least dangerous one per body standing
// there. That stability is why the tool is worth its runtime, and why a batch under the arc's floor of
// deaths now prints a warning rather than a percentage.
//
//   node tools/killer-shares.js                                   the careless hand, 48 seeds
//   node tools/killer-shares.js --bot aware --shards 6            the yardstick, over six processes
//   node tools/killer-shares.js --seeds 1-200 --shards 8           a bigger batch
//
// Presence is sampled from the wave crowd only (`world.enemies`). The ambient drift is decoration -
// counting it would be counting wallpaper as a witness - and a sample every `--every` frames is twice
// a second at the shipped step, which is faster than the crowd rearranges.
//
// A shard plays through the shared plumbing (`tools/headless/shards.js`), one game per process like
// every other batch tool here.

import { pathToFileURL } from 'node:url';
import { playRuns, POLICIES, PICKS } from './headless/bot.js';
import { parseSeeds, playSharded, writeRows } from './headless/shards.js';
import { clock } from './headless/tables.js';
import { ARC } from './difficulty-arc.js';

const DEFAULTS = {
  seed: 1,
  runs: 48,
  // The arc's own window, so a batch here is comparable with the ceiling it reports. A careless run
  // middles its deaths at under three minutes; the window is only what lets the late kinds in.
  seconds: 1200,
  every: 30,
  shards: 1,
  policy: 'human',
  picks: 'random',
};

export function readArgs(argv) {
  const opts = Object.assign({}, DEFAULTS, { seeds: null, playOnly: false, outfile: '' });
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => { i++; return argv[i]; };
    if (arg === '--seeds') opts.seeds = value();
    else if (arg === '--seed') opts.seed = parseInt(value(), 10);
    else if (arg === '--runs') opts.runs = parseInt(value(), 10);
    else if (arg === '--seconds') opts.seconds = parseFloat(value());
    else if (arg === '--every') opts.every = parseInt(value(), 10);
    else if (arg === '--shards') opts.shards = parseInt(value(), 10);
    else if (arg === '--bot') opts.policy = value();
    else if (arg === '--picks') opts.picks = value();
    else if (arg === '--play-only') opts.playOnly = true;
    else if (arg === '--out') opts.outfile = value();
    else throw new Error('unknown option: ' + arg);
  }
  if (!POLICIES[opts.policy]) throw new Error('--bot wants one of: ' + Object.keys(POLICIES).join(', '));
  if (!PICKS[opts.picks]) throw new Error('--picks wants one of: ' + Object.keys(PICKS).join(', '));
  if (opts.every < 1) throw new Error('--every has to be at least a frame');
  if (opts.playOnly && opts.outfile === '') throw new Error('--play-only needs --out to write to');
  return opts;
}

/**
 * Share of the arena, share of the deaths, and the ratio the tool exists to print - as rows, so the
 * printing and the arithmetic can be read and tested apart from each other.
 *
 * `rows` is one record per run in the shape a shard writes below. A kind that never appeared gets an
 * index of 0 rather than a division by nothing: it cannot have killed anyone if there was none there.
 */
export function shareCount(rows) {
  const present = {};
  let samples = 0;
  const deaths = {};
  const hulls = {};
  let died = 0;
  let hullCount = 0;

  for (const row of rows) {
    samples += row.samples;
    for (const [kind, n] of Object.entries(row.seen)) present[kind] = (present[kind] || 0) + n;
    if (!row.died) continue;
    died++;
    const kind = kindOf(row.killedBy);
    if (kind !== '') deaths[kind] = (deaths[kind] || 0) + 1;
    for (const [cause, n] of Object.entries(row.hurtBy || {})) {
      const k = kindOf(cause);
      hulls[k] = (hulls[k] || 0) + n;
      hullCount += n;
    }
  }

  const bodies = Object.values(present).reduce((a, b) => a + b, 0);
  const kinds = new Set([...Object.keys(present), ...Object.keys(deaths), ...Object.keys(hulls)]);
  const out = [...kinds].map((kind) => {
    const presence = bodies === 0 ? 0 : (present[kind] || 0) / bodies;
    const dshare = died === 0 ? 0 : (deaths[kind] || 0) / died;
    return {
      kind,
      presence,
      deaths: deaths[kind] || 0,
      dshare,
      hulls: hulls[kind] || 0,
      hshare: hullCount === 0 ? 0 : (hulls[kind] || 0) / hullCount,
      index: presence === 0 ? 0 : dshare / presence,
    };
  }).sort((a, b) => b.index - a.index || b.dshare - a.dshare);
  return { out, died, runs: rows.length, samples, bodies };
}

/** A tally label is `how:kind` ("body:drifter", 'shot:spitter'); this wants the kind. */
function kindOf(label) {
  if (!label) return '';
  const at = label.indexOf(':');
  return at === -1 ? label : label.slice(at + 1);
}

function percent(share) {
  return (share * 100).toFixed(1) + '%';
}

/**
 * The table, with its conditions named in its own first line. A killer share without the window it was
 * counted over and the hand that was measured is a number nobody can use - which is the whole complaint
 * this tool exists to make about somebody else's table, so it cannot make it about its own either.
 */
export function shareWords(words, ctx) {
  const lines = [];
  lines.push(`${words.runs} runs of the ${ctx.policy} hand, ${picksWords(ctx.picks)}, at a `
    + `${clock(ctx.seconds)} window: ${words.died} deaths, out of `
    + words.samples.toLocaleString() + ' samples of the crowd ('
    + words.bodies.toLocaleString() + ' body-samples).');
  if (words.died > 0 && words.died < ARC.minDeaths) {
    // The same floor the ceiling is judged against, kept in one place: below it a share of deaths is a
    // coin with a percentage stuck on it. A short window on a good hand gets thin fast - the aware
    // hand at five minutes had 16 deaths in a batch of 48 - and the table is still worth printing,
    // so it prints with its own warning rather than pretending to be a measurement.
    lines.push('only ' + words.died + ' deaths: under the floor of ' + ARC.minDeaths
      + ' that a killer share is read against here, so every share below is a direction, not a'
      + ' number.');
  }
  lines.push('kind         of the arena   deaths   of deaths    hulls   of hulls   index');
  for (const row of words.out) {
    if (row.presence === 0 && row.deaths === 0 && row.hulls === 0) continue;
    lines.push(row.kind.padEnd(12)
      + percent(row.presence).padStart(11)
      + String(row.deaths).padStart(8)
      + percent(row.dshare).padStart(11)
      + String(row.hulls).padStart(8)
      + percent(row.hshare).padStart(11)
      + row.index.toFixed(2).padStart(8));
  }
  if (words.died === 0) {
    lines.push('nothing died in this batch, so there is no lethality here to read - widen --seconds or'
      + ' give it more seeds.');
    return lines.join('\n');
  }
  const top = words.out.find((row) => row.index > 0);
  const mostDeaths = [...words.out].sort((a, b) => b.deaths - a.deaths)[0];
  if (top !== undefined) {
    lines.push('most deaths: ' + mostDeaths.kind + ' at ' + percent(mostDeaths.dshare)
      + ' of them. Deadliest per body actually standing there: ' + top.kind + ', at '
      + top.index.toFixed(2) + ' times its share of the arena'
      + (top.kind === mostDeaths.kind
        ? ' - the same body, so this crowd blamed the right thing.'
        : ' - not the same body, which is the whole reason this tool exists.'));
  }
  return lines.join('\n');
}

/** How the cards were chosen, in the words the other batch tools use. */
function picksWords(picks) {
  return picks === 'random' ? 'cards by die' : 'cards chosen by the wise picker';
}

/** One shard: play the seeds, and write one row per run with its own crowd sample. */
async function playShard(seeds, opts) {
  const seen = {};
  let samples = 0;
  let lastSeen = {};
  let lastSamples = 0;
  const rows = [];

  await playRuns({
    seeds,
    maxSeconds: opts.seconds,
    policy: opts.policy,
    picks: opts.picks,
    onFrame: (game, frames) => {
      if (frames % opts.every !== 0) return;
      samples++;
      for (const enemy of game.enemies) seen[enemy.type] = (seen[enemy.type] || 0) + 1;
    },
    // The sample is cumulative across the shard and the runs inside it are sequential, so the
    // difference between one `onRun` and the next is that run's own crowd and nobody else's.
    onRun: (run) => {
      const mine = {};
      for (const [kind, n] of Object.entries(seen)) {
        const before = lastSeen[kind] || 0;
        if (n > before) mine[kind] = n - before;
      }
      lastSeen = Object.assign({}, seen);
      rows.push({
        seed: run.seed,
        died: run.died,
        won: run.won,
        killedBy: run.tally.killedBy,
        hurtBy: Object.assign({}, run.tally.hurtBy),
        seen: mine,
        samples: samples - lastSamples,
      });
      lastSamples = samples;
    },
  });
  return rows;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  let opts;
  try {
    opts = readArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  const seeds = opts.seeds !== null ? parseSeeds(opts.seeds)
    : Array.from({ length: opts.runs }, (unused, i) => opts.seed + i);

  if (opts.playOnly) {
    writeRows(opts.outfile, await playShard(seeds, opts));
  } else if (opts.shards > 1) {
    const pass = ['--seconds', String(opts.seconds), '--every', String(opts.every),
      '--bot', opts.policy, '--picks', opts.picks];
    const rows = await playSharded({
      name: 'killer-shares', tool: import.meta.url, seeds: seeds, shards: opts.shards, pass: pass,
    });
    console.log(shareWords(shareCount(rows), opts));
  } else {
    console.log(shareWords(shareCount(await playShard(seeds, opts)), opts));
  }
}
