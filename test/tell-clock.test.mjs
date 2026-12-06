// A countdown tell is two numbers written together, and the day they are not, the tell lies.
//
// Session 217 found the shipped game drawing a pulsar's mark **faint on the very frame the blast fell**.
// Nothing about the blast was wrong. The mark's wind-up sets `timer` and `stageTime` to `warn` together;
// the step that finishes it sets `timer` to `every` - the wait to the *next* mark - and leaves `stageTime`
// behind. Anything dividing one by the other then got a negative number, clamped it, and drew a promise
// going quiet at the one moment it matters. The fix was `markOf`, which knows what the state means.
//
// Session 219 read every clock in the game by hand to see whether the pulsar was the only mismatch, and it
// was - which is worth something but not much, because reading them again is not how anyone will keep it
// true. So the rule is here instead:
//
//   1. wherever a telegraph clock starts, the duration it is measured against is set beside it to the same
//      number - with the exceptions named below, each of which is a clock that is not a drawn countdown;
//   2. nothing under src/render divides `timer` by that duration: a *countdown fraction* comes from an
//      accessor in the simulation, where the state can be understood once instead of re-guessed per painter;
//   3. an accessor either clamps or delegates to one that does.
//
// Writing this found that a blunt version of rule 1 and rule 2 both misfire on real, honest shapes - a
// clock cleared to 0, a beat that is a metronome rather than a tell, and a fade drawn from the time *left*
// rather than the time gone. They are named below rather than waved at, so the next person to trip one
// reads a reason instead of loosening a test.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

/** The files that own a telegraph clock: every `.timer` write in the simulation lives in one of these. */
const CLOCK_FILES = ['src/game/kinds.js', 'src/game/bosses.js', 'src/game/flock.js'];

/**
 * Clocks that run without a partner on purpose, and how many of each there are. A metronome is not a
 * tell: the pulsar's wait to the next mark and the mender's beat are intervals that nothing draws a
 * countdown from, so `stageTime` has no meaning for them - and the pulsar's case is the one `markOf`
 * was written to read correctly. The counts are part of the rule: a second clock hidden inside one of
 * these functions is a new decision, not a slip, and so is losing one.
 */
const METRONOMES = { walksPulsing: 1, walksMending: 1 };

function linesOf(file) {
  return readFileSync(path.join(ROOT, file), 'utf8').split('\n');
}

/** The name of the function a given line sits in, by the nearest preceding `function name(` header. */
function functionAt(file, index) {
  for (let i = index; i >= 0; i--) {
    const found = /^function ([A-Za-z_$][\w$]*)\s*\(/.exec(linesOf(file)[i]);
    if (found !== null) return found[1];
  }
  return '';
}

/** Every `thing.timer = value;` write, with the line it is on and the text of its value. */
function timerWrites(file) {
  const out = [];
  linesOf(file).forEach((line, i) => {
    const found = /^\s*([A-Za-z_$][\w$]*)\.timer\s*=\s*(.+);/.exec(line);
    if (found !== null) out.push({ obj: found[1], value: found[2].trim(), at: i });
  });
  return out;
}

/** The partner line for a clock: the same object's `stageTime` or `beat`, set within touching distance. */
function partnerOf(file, write) {
  const lines = linesOf(file);
  for (let i = write.at - 2; i <= write.at + 2; i++) {
    if (i === write.at || i < 0 || i >= lines.length) continue;
    const found = new RegExp('^\\s*' + write.obj + '\\.(stageTime|beat)\\s*=\\s*(.+);').exec(lines[i]);
    if (found !== null) return { kind: found[1], value: found[2].trim() };
  }
  return null;
}

/** A clock cleared alongside its stage is not starting a phase, so it has no duration to agree with. */
function isReset(file, write) {
  if (write.value !== '0') return false;
  const lines = linesOf(file);
  for (let i = write.at - 2; i <= write.at + 1; i++) {
    if (i < 0 || i >= lines.length) continue;
    if (new RegExp('^\\s*' + write.obj + '\\.stage\\s*=\\s*\\x27\\x27;').test(lines[i])) return true;
  }
  return false;
}

/** Every unpaired telegraph clock, counted by the function that sets it. */
function unpairedByHome() {
  const homes = {};
  for (const file of CLOCK_FILES) {
    for (const write of timerWrites(file)) {
      if (partnerOf(file, write) !== null) continue;
      if (isReset(file, write)) continue;
      const home = functionAt(file, write.at) || '(top level)';
      homes[home] = (homes[home] || 0) + 1;
    }
  }
  return homes;
}

test('every telegraph clock is set together with the duration it is measured against', () => {
  // Not merely "a line nearby": the same duration, so the fraction comes out of the pair rather than out
  // of whatever two numbers happened to be set in the same breath.
  const offenders = [];
  for (const file of CLOCK_FILES) {
    for (const write of timerWrites(file)) {
      const partner = partnerOf(file, write);
      if (partner === null || isReset(file, write)) continue;
      if (partner.value !== write.value) {
        offenders.push(file + ':' + (write.at + 1) + ' sets ' + write.obj + '.timer to ' + write.value
          + ' but its ' + partner.kind + ' to ' + partner.value);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test('the clocks that run without a partner are the two metronomes, one each, and nothing else', () => {
  // The pulsar's cooldown and the mender's beat: intervals that draw no countdown, which is exactly the
  // distinction `markOf` was written to get right. Read as counts, so a third one in a new place and a
  // second one hidden in an old place both read as the changes they are.
  const homes = unpairedByHome();
  const offenders = [];
  for (const [home, count] of Object.entries(homes)) {
    if (METRONOMES[home] === undefined) offenders.push(home + ' sets ' + count + ' unpaired clock(s)');
    else if (count !== METRONOMES[home]) {
      offenders.push(home + ' sets ' + count + ' unpaired clock(s), expected ' + METRONOMES[home]);
    }
  }
  for (const home of Object.keys(METRONOMES)) {
    if (homes[home] === undefined) offenders.push(home + ' no longer sets its metronome clock');
  }
  assert.deepEqual(offenders, []);
  const kinds = readFileSync(path.join(ROOT, 'src/game/kinds.js'), 'utf8');
  assert.ok(kinds.includes('enemy.timer = spec.every'),
    'the pulsar cooldown this test describes has moved; change it together with `markOf`');
});

test('no painter works out a countdown fraction for itself', () => {
  // The pulsar's faint frame was a renderer doing `1 - timer / stageTime` inline, and clamping there was
  // possible and still wrong, because the number being clamped was a misunderstanding of the state. A
  // painter may normalise a duration it has been given - `render/flock.js` fades a trail by the time
  // *left*, which is its own honest quantity - but the countdown itself comes from the simulation.
  const offenders = [];
  for (const file of readdirSync(path.join(ROOT, 'src/render')).map((n) => 'src/render/' + n)) {
    if (!file.endsWith('.js')) continue;
    const source = readFileSync(path.join(ROOT, file), 'utf8');
    for (const match of source.matchAll(/1\s*-\s*[\w.]+\.timer\s*\/\s*[\w.]*\.?(?:stageTime|beat)/g)) {
      offenders.push(file + ' works a countdown out itself: ' + match[0]);
    }
  }
  assert.deepEqual(offenders, []);
});

test('every countdown accessor clamps, or delegates to one that does', () => {
  const offenders = [];
  for (const file of CLOCK_FILES) {
    const source = readFileSync(path.join(ROOT, file), 'utf8');
    for (const match of source.matchAll(/export function ((?:\w*Progress)|markOf)\b[^{]*\{([\s\S]*?)\n\}/g)) {
      const body = match[2];
      const clamps = /clamp\(|Math\.min\(/.test(body);
      const delegates = new RegExp('\\w*Progress\\(|markOf\\(').test(body);
      if (!clamps && !delegates) offenders.push(file + ' returns ' + match[1] + ' unclamped');
    }
  }
  assert.ok(offenders.length === 0, offenders.join('; '));
});
