// What tools/killer-shares.js promises is arithmetic and plumbing, not a number.
//
// The index is the whole tool - a kind's share of the deaths divided by its share of the arena - and
// it exists because a raw share of deaths is a statement about the crowd you were standing in, not
// about the body that ended you. Session 218 learned that the hard way on 48 careless seeds: the
// drifter topped the killer table at 36% of deaths, and turned out to be 50.5% of the arena while it
// was at it, an index of 0.72 - less lethal than its presence earns. The same batch had the weaver
// at 30% of deaths from 6.6% of the crowd (**4.50**) and the darter at 20% from 5.2% (**3.93**).
// Every table printed before that day was read without the denominator.
//
// So this file holds the ratio's behaviour at the edges (a kind that was never there, a batch nobody
// died in, a death dealt by a shot rather than a body) and the shard plumbing that lets a 48-seed
// batch be measured at all. The numbers themselves live in NOTES session 218 and the PLAN item of the
// same name as the finding.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { readArgs, shareCount, shareWords } from '../tools/killer-shares.js';
import { ARC } from '../tools/difficulty-arc.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const TOOL = path.join(ROOT, 'tools', 'killer-shares.js');

function killerShares(args) {
  return spawnSync(process.execPath, [TOOL, ...args], { cwd: ROOT, encoding: 'utf8' });
}

/** One run's row, as a shard writes it. Override only what a test is about. */
function row(over) {
  return Object.assign({
    seed: 1, died: true, won: false, killedBy: 'body:drifter',
    hurtBy: {}, seen: {}, samples: 0,
  }, over);
}

function find(words, kind) {
  return words.out.find((r) => r.kind === kind);
}

test('a body that ends as many runs as there were of it around scores exactly one', () => {
  const seen = { drifter: 50, weaver: 50 };
  const words = shareCount([
    row({ killedBy: 'body:drifter', seen, samples: 100 }),
    row({ killedBy: 'body:weaver', seen, samples: 100 }),
  ]);
  assert.equal(find(words, 'drifter').presence, 0.5);
  assert.equal(find(words, 'drifter').dshare, 0.5);
  assert.equal(find(words, 'drifter').index, 1);
  assert.equal(find(words, 'weaver').index, 1);
});

test('the rare body that ends runs is the one with the big index, not the crowd up top', () => {
  // The session 218 shape in miniature: two in ten of the arena, half the deaths.
  const seen = { drifter: 90, darter: 10 };
  const words = shareCount([
    row({ killedBy: 'body:darter', seen, samples: 100 }),
    row({ killedBy: 'body:darter', seen, samples: 100 }),
    row({ killedBy: 'body:drifter', seen, samples: 100 }),
    row({ killedBy: 'body:drifter', seen, samples: 100 }),
  ]);
  assert.equal(find(words, 'darter').index, 5);
  assert.equal(find(words, 'drifter').index, 0.5 / 0.9);
  assert.equal(words.out[0].kind, 'darter', 'and the table is sorted so the real killer is on top');
});

test('a kind that was never sampled cannot be infinitely lethal', () => {
  // A death credited to a body that was never in the sampled crowd - a kind that arrived and went in
  // the same sample window - would divide by nothing. It reads 0, and the death still counts.
  const words = shareCount([row({ killedBy: 'body:wraith', seen: { drifter: 100 }, samples: 100 })]);
  const wraith = find(words, 'wraith');
  assert.equal(wraith.presence, 0);
  assert.equal(wraith.deaths, 1);
  assert.equal(wraith.index, 0);
});

test('a death is credited to the body that owns it, however it was dealt', () => {
  // The arc's own rule, and the tool has to keep it: a spitter's shot is the spitter's. The tally
  // writes `how:kind`, so dropping the cause word is the whole of the mapping - and if it ever
  // changed shape, this is where the loud noise happens.
  const words = shareCount([row({
    killedBy: 'shot:spitter',
    hurtBy: { 'shot:spitter': 2, 'beam:sniper': 1 },
    seen: { spitter: 40, sniper: 60 },
    samples: 100,
  })]);
  assert.equal(find(words, 'spitter').deaths, 1);
  assert.equal(find(words, 'spitter').hulls, 2);
  assert.equal(find(words, 'sniper').hulls, 1);
});

test('a batch nobody died in says that, instead of naming a deadliest body', () => {
  const words = shareCount([
    row({ died: false, won: true, killedBy: '', seen: { drifter: 10 }, samples: 10 }),
    row({ died: false, won: true, killedBy: '', seen: { drifter: 10 }, samples: 10 }),
  ]);
  assert.equal(words.died, 0);
  assert.match(shareWords(words, { policy: 'human', picks: 'random', seconds: 300 }),
    /nothing died in this batch/);
});

test('the table names its own window and hand, because a share without them is unusable', () => {
  // The complaint this tool makes about a raw killer share - "a share of deaths says nothing without
  // the window it was counted over" - is a complaint about its own output if its first line does not
  // say when it ran and who was flying. Session 218 wrote that sentence about another tool and then
  // shipped a table that did the same thing, so this is where it stays fixed.
  const words = shareCount([row({ seen: { drifter: 10 }, samples: 10 })]);
  const printed = shareWords(words, { policy: 'aware', picks: 'random', seconds: 300 });
  assert.match(printed, /the aware hand/);
  assert.match(printed, /cards by die/);
  assert.match(printed, /at a 5m00s window/);
});

test('a batch too thin to carry a share says so above the table', () => {
  // Five deaths is a real shape: the aware hand at five minutes lost only 16 of 48 in session 218,
  // which is useful and is also under the floor a killer share is normally judged against. The table
  // is still worth printing - it just has to say it is a direction and not a number.
  const rows = [];
  for (let i = 0; i < 5; i++) {
    rows.push(row({ killedBy: 'body:weaver', seen: { weaver: 10, drifter: 90 }, samples: 10 }));
  }
  const printed = shareWords(shareCount(rows), { policy: 'aware', picks: 'random', seconds: 300 });
  assert.match(printed, new RegExp('only 5 deaths: under the floor of ' + ARC.minDeaths));
});

test('a bad hand, a bad cadence and a shard with nowhere to write are all refused', () => {
  assert.throws(() => readArgs(['--bot', 'nonsense']), /--bot wants one of/);
  assert.throws(() => readArgs(['--picks', 'nonsense']), /--picks wants one of/);
  assert.throws(() => readArgs(['--every', '0']), /at least a frame/);
  assert.throws(() => readArgs(['--play-only']), /--play-only needs --out/);
  assert.throws(() => readArgs(['--nonsense']), /unknown option/);
});

test('one shard plays, writes rows, and the parent reads them back as a batch', () => {
  // The end to end plumbing at the cheapest depth that still exercises it: two seeds, two processes,
  // pooled and printed. A second of run time each is enough - the point is that a shard's rows are
  // readable and that the crowd was sampled while the runs were going.
  const run = killerShares(['--seeds', '1-2', '--shards', '2', '--seconds', '6']);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^2 runs of the human hand, cards by die, at a 0m06s window: \d+ deaths/m);
  const samples = /out of ([\d,]+) samples of the crowd/.exec(run.stdout);
  assert.ok(samples !== null, 'the header says how much crowd was sampled: ' + run.stdout);
  assert.ok(Number(samples[1].replace(/,/g, '')) > 0, 'and it sampled something');
});
