/**
 * The game's own tables have to keep fitting the boxes the save remembers them in.
 *
 * `core/save.js` validates everything it is handed, and a list is judged whole: too many entries, or an entry
 * whose name is not the shape the store accepts, and the whole field is refused - `remember` throws, and the
 * callers that bank awards and the codex do not catch (game/awards.js:320, game/codex.js:192). So a table that
 * outgrows its ceiling is not a table trimmed a little. It is a run end that throws.
 *
 * Both ways that happens are ordinary edits, years before anyone thinks about storage:
 *
 *   **the table gets longer than the ceiling.** The awards rack is the one that already happened: the store's
 *     ceiling was 32 and the awards reached it, so `MAX_AWARDS` had to go up to 64 - which is exactly the shape
 *     of edit nobody makes while they are adding an award, because the award they are adding is fine and the
 *     sixty-fifth one is what breaks.
 *   **an id is not a name the store can hold.** The store's names are lower case and short (`NAME` in
 *     core/save.js), and card ids are not - `thermalShock` is a perfectly good id and an impossible name.
 *     `codex.js` already knows this and saves a `slugOf(id)` (`key`) instead of the id, but nothing kept that
 *     arrangement honest, and a new list added with the wrong column would lose the field silently on the read
 *     side and throw on the write side.
 *
 * So every list the game actually writes is put through the store here, and what comes back is compared with what
 * went in: awards, codex hosts and lines, ships, perk ranks, the run log at the length game/history.js keeps it,
 * and a best per challenge. The last test is the one that keeps the others honest: it puts a list through that is
 * far too long and requires the store to refuse it, because a round-trip test that passes on a store which
 * accepts anything is worth nothing.
 *
 * When one of these fails, the fix is normally in `core/save.js` - raise the ceiling and say why the game's own
 * table needs it - and not in trimming what the player earned.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { remember, section } from '../src/core/save.js';
import { AWARD_IDS } from '../src/game/awards.js';
import { CARDS, HOSTS, SYNERGIES } from '../src/game/codex.js';
import { SHIPS } from '../src/game/ships.js';
import { PERKS, maxRankOf } from '../src/game/perks.js';
import { CHALLENGES } from '../src/game/challenges.js';
import { BALANCE } from '../src/game/balance.js';

/** The store reads `window.localStorage` on every call, so the suite runs against a fake (test/save.test.mjs). */
function fakeBrowser() {
  const store = {};
  globalThis.window = {
    localStorage: {
      getItem: (key) => (key in store ? store[key] : null),
      setItem: (key, value) => { store[key] = String(value); },
    },
  };
  return store;
}

/** Write `values` into one section of a fresh save and read them back, exactly as a run end would. */
function roundTrip(name, values) {
  fakeBrowser();
  remember(name, values);
  const defaults = {};
  for (const key of Object.keys(values)) {
    defaults[key] = Array.isArray(values[key]) ? [] : {};
  }
  return section(name, defaults);
}

/** The names in `wanted` that did not come back. */
function lost(wanted, got) {
  return wanted.filter((one) => got.indexOf(one) < 0);
}

test('every award the game can win fits the rack the save remembers', () => {
  const back = roundTrip('awards', { won: AWARD_IDS }).won;
  assert.deepEqual(lost(AWARD_IDS, back), [], `${AWARD_IDS.length} awards exist and the store will not hold all`
    + ' of them at once - raise MAX_AWARDS in core/save.js, and say what the newest ones are');
});

test('every codex row fits the ledger, by the key the save remembers it by', () => {
  const hosts = HOSTS.map((row) => row.key);
  const lines = CARDS.concat(SYNERGIES).map((row) => row.key);
  const back = roundTrip('codex', { hosts, lines });
  assert.deepEqual(lost(hosts, back.hosts), [], 'a host row the store cannot name is a row the codex forgets'
    + ' between visits');
  assert.deepEqual(lost(lines, back.lines), [], 'a card remembered by a camelCase id is a card never remembered:'
    + ' the store names are lower case, which is what codex.js `key` is for');
});

test('every ship and every perk rank the hangar sells fits', () => {
  const ships = SHIPS.map((row) => row.id);
  const perks = {};
  for (const perk of PERKS) perks[perk.id] = maxRankOf(perk.id);
  const back = roundTrip('hangar', { ships, perks });
  assert.deepEqual(lost(ships, back.ships), [], 'a ship id the store will not hold is a ship the purse forgets');
  assert.deepEqual(Object.keys(back.perks).sort(), Object.keys(perks).sort(),
    'a perk line the store will not hold is a perk the player paid for and lost');
});

test('the run log holds as many runs as the game keeps, each one whole', () => {
  const keep = BALANCE.history.keep;
  const log = [];
  for (let i = 0; i < keep; i++) {
    log.push({ seed: 20261006 + i, ship: 'wisp', seconds: 60 + i, score: 1000 * (i + 1), won: false });
  }
  const back = roundTrip('runs', { log });
  assert.equal(back.log.length, keep, `the store will not hold the ${keep} runs game/history.js asks for`);
});

test('every challenge can hold a best score', () => {
  const bests = {};
  for (const rule of CHALLENGES) bests[rule.id] = 1234567;
  const back = roundTrip('challenges', { bests });
  assert.deepEqual(Object.keys(back.bests).sort(), Object.keys(bests).sort(),
    'a rule id the store will not hold is a rule whose best is never remembered');
});

test('the ceiling is still a ceiling, so the tests above mean something', () => {
  // Synthetic names in the store's own shape, so this is the *size* being refused and not the spelling. If this
  // ever passes quietly, the store has stopped refusing anything and every test above it has stopped guarding.
  const tooMany = [];
  for (let i = 0; i < 4000; i++) tooMany.push('award' + i);
  assert.throws(() => roundTrip('awards', { won: tooMany }), /refusing to remember/,
    'the store no longer refuses a list it was not built to hold');
});
