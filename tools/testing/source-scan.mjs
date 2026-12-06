/**
 * Reading the sim's own source, which a few tests have to do.
 *
 * Some promises are not about a value you can ask for - they are about how the code is arranged: that there is
 * one door into hull loss, that every warning clock is announced. Those can only be checked by reading the
 * files, so this holds the reading part in one place (test/announced-warning.test.mjs and
 * test/one-hull-door.test.mjs both need it, and two copies of a function slicer is how two rules start
 * disagreeing).
 *
 * The slicing is deliberately simple: a function is a top-level `function name(` line, and its body runs to the
 * next one. The sim is written that way on purpose - one top-level function per step of the simulation, with the
 * helpers beside it - so a simple slice is an honest one, and a test that went hunting for nested closures would
 * be reading a style rather than a rule.
 *
 * Why this lives under `tools/` and not `test/`: `node --test` treats every file under a directory called `test`
 * as a test file, so a helper sitting in `test/` is run on its own and counted as an empty passing test - which
 * quietly inflated the suite by one per helper until it was moved (session 231, 2026-12-06).
 */

import fs from 'node:fs';
import path from 'node:path';

const FUNCTION = /^(?:export )?function\s+([A-Za-z0-9_]+)/;

/** Every `.js` file in `dir`, sorted, so two scans walk them in the same order. */
export function jsFiles(dir) {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
}

/** Every `.js` file under `dir`, recursively, as paths relative to `dir`. */
export function walkJs(dir, base = dir, into = []) {
  for (const entry of fs.readdirSync(base, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(base, entry.name);
    if (entry.isDirectory()) walkJs(dir, full, into);
    else if (entry.name.endsWith('.js')) into.push(path.relative(dir, full));
  }
  return into;
}

export function readLines(dir, file) {
  return fs.readFileSync(path.join(dir, file), 'utf8').split('\n');
}

/** The top-level functions of a source file as `[{ name, start, end }]`, in line numbers. */
export function functionsOf(lines) {
  const found = [];
  lines.forEach((line, i) => {
    const m = FUNCTION.exec(line);
    if (m) found.push({ name: m[1], start: i, end: lines.length });
  });
  found.forEach((fn, i) => { if (i + 1 < found.length) fn.end = found[i + 1].start; });
  return found;
}

/** The function a given line stands in, or `null` if it is above the first one. */
export function enclosing(fns, line) {
  return fns.find((fn) => line >= fn.start && line < fn.end) || null;
}

/** The text of a named top-level function, or '' if the file has no such function. */
export function bodyOf(dir, file, name) {
  const lines = readLines(dir, file);
  const fn = functionsOf(lines).find((f) => f.name === name);
  return fn === undefined ? '' : lines.slice(fn.start, fn.end).join('\n');
}

/**
 * Every line in `dir` matching `pattern`, as `{ file, line, match, fn, body }` - `fn` the top-level function it
 * stands in and `body` that function's whole text, because a rule about a call site is nearly always a rule
 * about what surrounds it.
 */
export function scan(dir, pattern) {
  const out = [];
  for (const file of jsFiles(dir)) {
    const lines = readLines(dir, file);
    const fns = functionsOf(lines);
    lines.forEach((text, i) => {
      const match = pattern.exec(text);
      if (!match) return;
      const fn = enclosing(fns, i);
      out.push({
        file, line: i + 1, match,
        fn: fn === null ? '' : fn.name,
        text,
        body: fn === null ? lines.join('\n') : lines.slice(fn.start, fn.end).join('\n'),
      });
    });
  }
  return out;
}
