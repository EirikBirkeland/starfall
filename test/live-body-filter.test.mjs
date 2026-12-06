/**
 * A live body is asked about twice in the same step here, and the second ask must not be fooled.
 *
 * `game/bullets.js` walks the answer the broad phase gave at the top of the loop, `game/beams.js`
 * collects the bodies its line crossed and then cuts them, and `game/blast.js` takes its `victims`
 * list before the damage starts. In all three a body can be killed by the first thing it meets and
 * still be standing in the list when the second thing arrives - the grid is not rebuilt mid-step and
 * neither list is. Each of them re-checks that the body is alive, and this rule is about *how*.
 *
 * `hp <= 0` and `hp > 0` agree about every finite hull and disagree about everything else: a body
 * whose hull went NaN fails both comparisons, so `hp <= 0` waves it through as alive, it gets
 * damaged, `NaN > 0` is false so it "dies", and `removeEnemy` throws, on purpose, on a body that is
 * already gone. Session 221 watched exactly that happen - to a body the session had made itself, by a
 * mutation that deleted a row's `hull` field; no shipped row can produce a non-finite hull, and
 * `test/row-numbers.test.mjs` is what keeps the table that way. Writing the test as `hp > 0` - or
 * `!(hp > 0)` to skip the dead - makes a
 * non-finite hull read as not-alive, which is the safe answer to give about something you cannot
 * read, and it changes nothing at all about a body with a hull.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Every file that asks "is it still alive?" about a list it collected earlier in the step.
const GATED = ['src/game/bullets.js', 'src/game/beams.js', 'src/game/blast.js'];

test('a stale-list liveness filter is written as hp > 0, never hp <= 0', () => {
  for (const file of GATED) {
    const src = readFileSync(join(ROOT, file), 'utf8');
    // The comparison, not the prose: comments are allowed to name the wrong form to explain why.
    const code = src.split('\n').filter((line) => !line.trimStart().startsWith('//')).join('\n');
    assert.doesNotMatch(code, /hp\s*<=\s*0/,
      file + ' re-checks a list taken before the damage; `hp <= 0` lets a non-finite hull '
      + 'through as alive and it will be killed twice. Ask `hp > 0` instead.');
  }
});
