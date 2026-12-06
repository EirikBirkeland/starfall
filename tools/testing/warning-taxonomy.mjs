/**
 * What counts as a warning, said once.
 *
 * `test/telegraph-floor.test.mjs` writes the full taxonomy out - a **warning** is a span in which an attack is
 * announced and cannot yet hurt you, a **danger window** is a span in which it already can - and this is the
 * machine half of it, shared with `test/announced-warning.test.mjs`, because a rule written out twice in two
 * files starts disagreeing the moment one of them is edited.
 *
 * The rows already name themselves honestly, so classification is read off the key names rather than copied by
 * hand: a duration is a warning when it is called `windup`, `warn`, `fuse` or `brace`, or when the row above it
 * is called `aim`/`wind`/`warn`/`windup`/`fuse`. That catches `spit.wind.time`, `hunt.aim.time`, `lock.aim.time`,
 * `pulse.warn`, `flock.brace` and every boss `windup`, and leaves `beam.time`, `lunge.time`, `dive.time`,
 * `beat`, `gather` and `rest.time` alone - the last four being waits and danger windows rather than promises.
 *
 * `brace` is in the list because a swarmling pack's telegraph *is* its bunching (game/flock.js: "which is the
 * telegraph, and is the bunching itself rather than anything drawn on top of it"), so the only warning that kind
 * gives is measured by that key. `CUE_ASK` is how the sim asks for a sound: `cues.js` exports the three kinds of
 * cue, and `kinds.js` wraps the common one in `shout`.
 *
 * This lives under `tools/testing/` rather than `test/` because `node --test` counts every file under a directory
 * called `test` as a test file, so a helper sitting there passes vacuously and adds itself to the total.
 */

export const WARNER = /^(windup|warn|aim|wind|fuse|brace)$/;
export const DURATION = /^(time|warn|windup|fuse)$/;
export const CUE_ASK = /\b(?:cueBeep|cueChord|cueNoise|shout)\s*\(/;

/** Every warning duration below `node`, as [path, seconds]. */
export function warningsIn(node, parentKey, path, into) {
  for (const [key, value] of Object.entries(node)) {
    const at = `${path}.${key}`;
    if (value && typeof value === 'object') { warningsIn(value, key, at, into); continue; }
    if (typeof value !== 'number') continue;
    if (WARNER.test(key) || (WARNER.test(parentKey) && DURATION.test(key))) into.push([at, value]);
  }
  return into;
}

/**
 * Does the source expression on the right of a clock assignment name a warning? The sim writes its clocks out in
 * full (`enemy.timer = spec.wind.time`), which is what makes this readable at all: `spec.wind.time` is a warning
 * because `wind` is a warning row and `time` is a duration, and `spec.gather` is not.
 */
export function isWarningExpr(expr) {
  const parts = expr.split('.');
  const last = parts[parts.length - 1];
  if (WARNER.test(last)) return true;
  return parts.length >= 2 && WARNER.test(parts[parts.length - 2]) && DURATION.test(last);
}
