/**
 * Every warning the game gives, it gives out loud as well as in pictures.
 *
 * The reason is not politeness. A warning is the only span in which a player is being asked to decide, and the
 * screen is a crowded place - a body mid-wind-up in the middle of a crowd, or in the Eclipse's night
 * (render/darkness.js), is a shape that can be missed, and the game already spends a sound on every one of them:
 * a darter's aim, a spitter's wind, a sniper's lock, a pulsar's mark, a pack's brace, every boss wind-up. This
 * is the same rule `test/tell-clock.test.mjs` enforces for the *clock* side of a tell, on the audio side: it is
 * easy to add a state that counts down and forgets to say so, and a silent warning is invisible until someone
 * plays it.
 *
 * The rule, mechanically: wherever the sim starts a warning clock - which is always a paired write today,
 * `x.timer = <warn>` with `x.stageTime = <warn>` or `x.beat = <warn>` on the next line, and `<warn>` names a
 * warning row in the table (test/warning-taxonomy.mjs) - the function that starts it asks for a cue within
 * itself. The one exception is a group of warnings that start on a single beat: a hive lighting a share of its
 * cells (`lightTheCore`) is announced once, by the beat that lights them (`lightCells`), which is the same
 * decision game/flock.js makes in words for a pack - "twenty bodies drawing a warning each would be a wall of
 * noise and nobody would read it". That exception is not taken on trust: the caller is read and has to cue.
 *
 * Measured on 2026-12-06: 11 warning-clock starts in `src/game`, 10 of them cueing in their own function and
 * 1 in the group case. Six are boss wind-ups, four are body warnings, one is a pack's brace.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { CUE_ASK, isWarningExpr } from './warning-taxonomy.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SIM = path.join(ROOT, 'src', 'game');

const TIMER_START = /^\s*([A-Za-z_.]+)\.timer\s*=\s*([A-Za-z_.]+);\s*$/;
const CLOCK_PAIR = /^\s*([A-Za-z_.]+)\.(?:stageTime|beat)\s*=\s*([A-Za-z_.]+);\s*$/;
const FUNCTION = /^(?:export )?function\s+([A-Za-z0-9_]+)/;

/** A warning clock that a group of bodies shares, and the function that has to announce the group. */
const GROUPS = [{ file: 'bosses.js', fn: 'lightTheCore', announcedBy: 'lightCells' }];

/** The top-level functions of a file, as [{ name, start, end }] in line numbers. */
function functionsOf(lines) {
  const found = [];
  lines.forEach((line, i) => {
    const m = FUNCTION.exec(line);
    if (m) found.push({ name: m[1], start: i, end: lines.length });
  });
  found.forEach((fn, i) => { if (i + 1 < found.length) fn.end = found[i + 1].start; });
  return found;
}

/** Every warning-clock start in `src/game`, as { file, line, expr, fn, body }. */
function warningStarts() {
  const out = [];
  for (const file of fs.readdirSync(SIM).filter((f) => f.endsWith('.js')).sort()) {
    const lines = fs.readFileSync(path.join(SIM, file), 'utf8').split('\n');
    const fns = functionsOf(lines);
    for (let i = 0; i + 1 < lines.length; i++) {
      const start = TIMER_START.exec(lines[i]);
      if (!start) continue;
      const pair = CLOCK_PAIR.exec(lines[i + 1]);
      if (!pair || pair[1] !== start[1] || pair[2] !== start[2]) continue;
      if (!isWarningExpr(start[2])) continue;
      const fn = fns.find((f) => i >= f.start && i < f.end) || { name: '', start: 0, end: lines.length };
      out.push({
        file, line: i + 1, expr: start[2], fn: fn.name,
        body: lines.slice(fn.start, fn.end).join('\n'),
      });
    }
  }
  return out;
}

/** The body of a named top-level function in a file, or '' if the file has no such function. */
function bodyOf(file, name) {
  const lines = fs.readFileSync(path.join(SIM, file), 'utf8').split('\n');
  const fn = functionsOf(lines).find((f) => f.name === name);
  return fn === undefined ? '' : lines.slice(fn.start, fn.end).join('\n');
}

const SILENT = warningStarts().filter((site) => {
  if (CUE_ASK.test(site.body)) return false;
  const group = GROUPS.find((g) => g.file === site.file && g.fn === site.fn);
  // A group is only an exception if the function that starts the beat actually says something.
  return group === undefined || !CUE_ASK.test(bodyOf(group.file, group.announcedBy));
});

test('every warning the sim starts, it also says out loud', () => {
  assert.deepEqual(SILENT.map((s) => `${s.file}:${s.line} ${s.expr} in ${s.fn}()`), [],
    'a warning that only exists on screen is a warning a player misses when the room is busy');
});

test('the rule still sees every warning clock the sim starts', () => {
  // Written as a count on purpose: a clock start that stops looking like a paired write - a duration hidden in
  // a local, a stage entered by a table lookup - would slip past this file, and a rule that quietly stops
  // covering things is worse than one that fails. 11 starts were there on 2026-12-06: six boss wind-ups, four
  // body warnings (darter, spitter, pulsar, sniper) and a pack's brace.
  const sites = warningStarts();
  assert.equal(sites.length, 11, `only ${sites.length} warning-clock starts were found where 11 were expected`);
  const files = new Set(sites.map((s) => s.file));
  for (const file of ['bosses.js', 'flock.js', 'kinds.js']) {
    assert.ok(files.has(file), `${file} used to start warning clocks and now does not: the scan went blind`);
  }
});
