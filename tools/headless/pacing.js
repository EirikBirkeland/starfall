// The clocks a tape can be replayed on.
//
// A simulation that only ever advances in whole fixed steps cannot see the difference between one display and
// another - except through the one thing a display decides, which is how many whole steps each of its frames
// buys, and therefore which step a recorded press lands on. These profiles exist to be handed to
// `playTape({ pacing })` (and to `STARFALL.stepAt` in the viewer) so that claim can be measured instead of
// argued: tools/retime.js runs a tape's own hands across all of them, and test/tape-pacing.test.mjs holds
// what the measurements came out as.

/** The names a caller can ask for, in the order a report should print them. */
export const PACES = ['smooth', 'jitter', 'hz30', 'hz144', 'stall'];

/**
 * A wandering frame length, drawn from a stream that does not care what machine it runs on: multiply, xor,
 * shift, and only then divide - so `jitter` means the same wandering on every host, which a
 * trig-on-the-frame-index would not have promised.
 */
export function wander(i, by) {
  let x = ((i + 1) * 0x9e3779b9) >>> 0;
  x ^= x << 13; x >>>= 0;
  x ^= x >>> 7;
  x ^= x << 5; x >>>= 0;
  return (x / 0xffffffff) * 2 * by - by;
}

/**
 * The frame lengths, in ms, for one named pace over `frames` frames.
 *
 * `frameMs` is what the tape was recorded at, and a pace is always spoken of as a change from that: `jitter`
 * wanders `by` ms either side of it, `hz30` and `hz144` are the two common displays, and `stall` is a smooth
 * clock interrupted by a `stall`-long frame every `every` frames - a background tab, or one collection the
 * game was drawn during. A stall longer than the game's own `sim.maxFrameDt` is *lost* time, which is the
 * honest behaviour of a browser tab and worth seeing in a report rather than hiding.
 */
export function pacingFor(pace, frames, frameMs, options) {
  const opts = options || {};
  const by = opts.by === undefined ? 3 : opts.by;
  const stall = opts.stall === undefined ? 250 : opts.stall;
  const every = opts.every === undefined ? 60 : opts.every;
  const out = [];
  for (let i = 0; i < frames; i++) {
    if (pace === 'jitter') out.push(frameMs + wander(i, by));
    else if (pace === 'hz30') out.push(1000 / 30);
    else if (pace === 'hz144') out.push(1000 / 144);
    else if (pace === 'stall') out.push(i % every === every - 1 ? stall : frameMs);
    else out.push(frameMs);
  }
  return out;
}

/** `{ least, most, mean }` of a list of frame lengths, for one honest line about a pace. */
export function spread(times) {
  let least = Infinity, most = -Infinity, sum = 0;
  for (const t of times) { if (t < least) least = t; if (t > most) most = t; sum += t; }
  return { least: least, most: most, mean: times.length ? sum / times.length : 0 };
}
