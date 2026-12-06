#!/usr/bin/env node
/**
 * Is the headless canvas honest about how wide words are?
 *
 * `tools/headless/harness.js` answers `measureText` without a browser, and every fit test in the suite
 * trusts it. That trust is only worth what the estimate is, so this measures the game's own words - card
 * names, effects and flavour, boss names and blurbs, award lines, HUD words - against real Chromium and
 * says which way the estimate errs.
 *
 * Two findings, both from 7 Dec 2026, and the second is the one that changed the harness:
 *
 * 1. This sandbox has no font the game asks for. Its family list is `"Segoe UI", system-ui, sans-serif`,
 *    `fc-match sans-serif` answers `LiberationMono-Regular.ttf`, and so every word the game paints here -
 *    and every screenshot taken here - is set in a monospace face at exactly 0.600 of the size per
 *    character. That is not what the owner's browser does. It is why the flat 0.56 looked about 7%
 *    stingy for `THE WARDEN` and not at all stingy for a sentence: the comparison was against a typewriter.
 *
 * 2. Measured against a real proportional face (Liberation Sans, metric-compatible with Arial) the
 *    letterforms span more than a factor of four - apostrophe 0.238, `i` 0.278, digits 0.556, capitals
 *    0.61..0.78, `m` 0.889, `W` 0.944, `@` 0.975 - so no single number can bound them. The harness now
 *    keeps a class table instead, and this tool checks that table still bounds reality.
 *
 *     node tools/text-calibration.js                          # the corpus and what to do next
 *     node tools/text-calibration.js --mono <f> --sans <f>    # compare against real Chromium
 *
 * The real side comes from `.scratch/text-real.mjs`, which drives headless Chromium.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BALANCE } from '../src/game/balance.js';
import { LINES } from '../src/game/upgrades.js';
import { AWARDS } from '../src/game/awards.js';
import { advanceOf } from './headless/harness.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The one family list every painter asks for (render/cards.js, render/hud.js, render/toast.js). */
export const FAMILY = '"Segoe UI", system-ui, sans-serif';
/** A family that resolves to a real proportional face on this machine, for the comparison. */
export const PROPORTIONAL = 'Arial, sans-serif';

/**
 * The words the game paints, each at the size and weight its painter asks for in a normal window. Sizes
 * come off the renderers: a 236 px card sets its name near 20 px and its effect and flavour near 12; the
 * boss name is 46 (render/hud.js) with its blurb at 13; an award name 15 with its rule at 10.
 */
export function corpus() {
  const rows = [];
  const add = (text, size, weight, kind) => {
    if (typeof text === 'string' && text.length > 0) rows.push({ text, size, weight, kind });
  };
  for (const id of Object.keys(LINES)) {
    const line = LINES[id];
    add(line.name, 20, 800, 'card name');
    add(line.effect, 12, 600, 'card effect');
    add(line.flavour, 12, 600, 'card flavour');
  }
  for (const key of ['warden', 'hive', 'eclipse']) {
    add(BALANCE.bosses[key].name, 46, 800, 'boss name');
    add(BALANCE.bosses[key].blurb, 13, 600, 'boss blurb');
  }
  for (const award of AWARDS) {
    add(award.name, 15, 800, 'award name');
    add(award.says, 10, 600, 'award rule');
  }
  add('CHOOSE ONE   \u00b7   1 2 3 OR CLICK', 13, 600, 'rack ask');
  add('a dark sun that drags you in and bursts in every direction', 13, 600, 'boss blurb long');
  add('1,287,432', 30, 800, 'score');
  add('TODAY 2026-12-06', 11, 600, 'HUD day');
  add('ENDLESS +15m', 11, 600, 'HUD endless');
  add('W A S D   T O   F L Y', 16, 800, 'tutorial');
  add('SWARMLING', 11, 800, 'codex name');
  return rows;
}

/** Measure the harness's own estimate for every row, without a browser. */
export function estimateRows(rows) {
  for (const row of rows) row.estimate = row.size * advanceOf(row.text);
  return rows;
}

function readReal(file) {
  if (!fs.existsSync(file)) return null;
  return new Map(JSON.parse(fs.readFileSync(file, 'utf8')).map((r) => [r.text + r.size + r.weight, r.real]));
}

function report(label, rows, real) {
  let under = 0;
  const slack = [];
  const worst = [];
  for (const row of rows) {
    const trueWidth = real.get(row.text + row.size + row.weight);
    if (trueWidth === undefined) continue;
    const ratio = row.estimate / trueWidth;
    if (ratio < 1) {
      under += 1;
      worst.push({ ...row, ratio, trueWidth });
    }
    slack.push(ratio);
  }
  slack.sort((a, b) => a - b);
  const at = (q) => slack[Math.floor((slack.length - 1) * q)].toFixed(2);
  console.log(`vs ${label}`);
  console.log(`  estimate is under reality for ${under} of ${slack.length} words`);
  console.log(`  estimate/real: tightest ${at(0)}, median ${at(0.5)}, loosest ${at(1)}`);
  worst.sort((a, b) => a.ratio - b.ratio);
  for (const row of worst.slice(0, 6)) {
    console.log(`    ${(row.ratio * 100).toFixed(0)}% of reality  ${row.kind.padEnd(12)}`
      + ` "${row.text.slice(0, 44)}"`);
  }
  return worst.length;
}

/** Marks a reader would not want to leave at the table's default value without being told. */
const HAIR_KNOWN = " .,:;'`!|()[]{}/-+\u00b7";

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const flag = (name) => {
    const i = process.argv.indexOf(name);
    return i === -1 ? null : process.argv[i + 1];
  };
  const rows = estimateRows(corpus());
  const mono = readReal(flag('--mono'));
  const sans = readReal(flag('--sans'));
  console.log(`${rows.length} words the game paints, estimated by the harness's class table.`);
  console.log('This machine resolves the game\'s own family to a monospace face, so the two columns mean');
  console.log('different things: --mono is what a screenshot here looks like, --sans is what a browser');
  console.log('with a real UI face looks like. Only the second one is worth keeping a bound against.');
  if (mono === null || sans === null) {
    console.log('\nRun .scratch/text-real.mjs, then: node tools/text-calibration.js'
      + ' --mono .scratch/text-game.json --sans .scratch/text-sans.json');
    process.exit(0);
  }
  console.log('');
  report('the monospace fallback this box paints in', rows, mono);
  console.log('');
  const missed = report('a proportional face (Liberation Sans / Arial)', rows, sans);

  const unknown = new Set();
  for (const row of rows) {
    for (const ch of row.text) {
      if (/[A-Za-z0-9]/.test(ch) || HAIR_KNOWN.includes(ch)) continue;
      unknown.add(ch);
    }
  }
  console.log(`\nmarks taking the table's default value: ${[...unknown].join(' ') || 'none'}`);
  process.exit(missed === 0 ? 0 : 1);
}
