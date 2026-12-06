/**
 * Every warning is long enough to answer - which was a sentence in the table until now, and is a test.
 *
 * `BALANCE.bosses.telegraphMin` says it out loud: "nothing a boss does may land less than this far after it was
 * shown. Every phase of every boss is held to it." Nine rows across three bosses say they are "held to
 * `bosses.telegraphMin`" in their own comments, and `game/bosses.js` sets every boss timer to the row's own
 * `windup` verbatim - nothing scales it or shortens it with difficulty, which I checked rather than assumed
 * (there is no `windup *` anywhere in `src/game`). So the table value *is* what the player gets, and a
 * floor written in the table is a floor the player gets. But nothing read `telegraphMin` except a comment, so the
 * promise was decoration.
 *
 * **The taxonomy**, which session 220 said was the thing missing. Two different kinds of time live in these rows
 * and only one of them is a promise:
 *
 *   a **warning** is a span in which an attack is announced and cannot yet hurt you. The spitter squaring up,
 *     the darter's aim line, the pulsar's lit mark, the sniper's lock, a boss's wind-up. This is the span a
 *     floor is about, because it is the only span you spend *deciding*.
 *   a **danger window** is a span in which the attack is hurting or about to hurt and you are already out of
 *     time by definition: the sniper's beam after the lock (`lock.beam.time`, 0.30 s), a darter's committed
 *     lunge (`hunt.lunge.time`, 0.45 s), a warden beam mid-sweep (0.22-0.26 s). Short is not a bug in these,
 *     it is the attack being an attack. A rest between attacks (`hunt.rest.time`) is neither.
 *
 * The rows already name themselves honestly, so the classification is read off the key names rather than copied
 * by hand: a duration is a warning when it is called `windup`, `warn` or `fuse`, or when the row above it is
 * called `aim`, `wind`, `warn`, `windup` or `fuse`. That catches `spit.wind.time`, `hunt.aim.time`,
 * `lock.aim.time`, `pulse.warn`, every boss `windup` and the arrival `warn.time`, and leaves `beam.time`,
 * `lunge.time`, `dive.time` and `rest.time` alone. `render/` may draw any of them; the promise is about time,
 * and this is the only place the two classes are separated.
 *
 * **The floors.** Bosses are held to `telegraphMin` itself, the game's own number - today 0.6 s against a
 * shipped minimum of 0.7 s (measured 2026-12-06, 15 boss warnings). Bodies are held to `KIND_MIN`, which is a
 * decision rather than a row: about a quarter of a second is what it takes a person to notice something and
 * start moving, and a warning that ends before they have started is a warning they never had, so the floor is
 * 0.4 s and the shortest shipped body warning is 0.45 s - the spitter's wind-up, unchanged since it was
 * measured on 2026-12-06 (4 warnings). The floor sits under the shipped minimum on purpose: it is a line the
 * game cannot cross by accident, not a number tuned to one row so that changing that row means changing a test.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../src/game/balance.js';

const KIND_MIN = 0.4;        // seconds a body must give you to answer, as opposed to `telegraphMin` for bosses
const WARNER = /^(windup|warn|aim|wind|fuse)$/;
const DURATION = /^(time|warn|windup|fuse)$/;

/**
 * Every warning duration below `node`, as [path, seconds]. A number is a warning when its own name says so, or
 * when the row it sits in does (`aim: { time: 1.25 }` is the sniper's lock, `wind: { time: 0.45 }` the spitter's).
 */
function warningsIn(node, parentKey, path, into) {
  for (const [key, value] of Object.entries(node)) {
    const at = `${path}.${key}`;
    if (value && typeof value === 'object') { warningsIn(value, key, at, into); continue; }
    if (typeof value !== 'number') continue;
    if (WARNER.test(key) || (WARNER.test(parentKey) && DURATION.test(key))) into.push([at, value]);
  }
  return into;
}

test('every phase of every boss warns for at least telegraphMin', () => {
  const floor = BALANCE.bosses.telegraphMin;
  assert.ok(Number.isFinite(floor) && floor > 0, 'bosses.telegraphMin has to be a number above zero');

  const short = [];
  const silent = [];
  let seen = 0;
  for (const entry of BALANCE.bosses.schedule) {
    const boss = BALANCE.bosses[entry.boss];
    assert.ok(boss !== undefined, `${entry.boss} is on the schedule but has no row`);
    (boss.phases || []).forEach((phase, i) => {
      const found = warningsIn(phase, entry.boss, `${entry.boss}.phase${i}`, []);
      if (found.length === 0) { silent.push(`${entry.boss} phase ${i}`); return; }
      for (const [at, seconds] of found) {
        seen++;
        if (!(seconds >= floor)) short.push(`${at} = ${seconds}s, shown for less than ${floor}s`);
      }
    });
  }
  assert.deepEqual(silent, [], 'a boss phase with no warning at all is a phase that arrives unannounced');
  assert.deepEqual(short, [], 'a boss attack that lands before its warning has run');
  assert.ok(seen >= 14, `only ${seen} phase warnings were found, and 14 were there on 2026-12-06: a rename`
    + ' or a restructure has hidden some of them');

  // The arrival is the biggest promise of the three and it does not live inside a phase: the siren, the name on
  // the glass and the shudder before the cage opens. It is held to the same floor as everything else, and today
  // it is 2.6 s (measured 2026-12-06) - long enough to read the name and let go of whatever you were doing.
  const arrival = BALANCE.bosses.warn.time;
  assert.ok(arrival >= floor, `the arrival warning is ${arrival}s, below the game's own floor of ${floor}s`);
});

test('every body that warns, warns for long enough to answer', () => {
  const found = warningsIn(BALANCE.kinds, 'kinds', 'kinds', []);
  const short = found
    .filter(([, seconds]) => !(seconds >= KIND_MIN))
    .map(([at, seconds]) => `${at} = ${seconds}s`);
  assert.deepEqual(short, [], `a body attack shown for less than ${KIND_MIN}s is one nobody can be`
    + ' expected to step out of');

  // The four kinds that warn are known, and a rename that hid one of them would quietly shrink this rule to
  // nothing - which is the failure mode every other rule in this family has had to guard against.
  const kinds = new Set(found.map(([at]) => at.split('.')[1]));
  for (const kind of ['darter', 'spitter', 'pulsar', 'sniper']) {
    assert.ok(kinds.has(kind), `${kind}'s warning is no longer being found by this test`);
  }
});
