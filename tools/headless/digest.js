// The digest of "what run is this", in one place, so that every reader of a run means the same thing.
//
// It used to live in bot.js, which is fine for the tools and impossible for the viewer: a browser page
// cannot import bot.js, because bot.js imports harness.js, which is a whole fake browser and installs
// it on import. So the digest - which is nothing but arithmetic on a game object - lives here, and both
// sides call this one. That matters more than it looks: a tape's checkpoints are the claim "this frame is
// the frame that happened", and the claim is only worth anything if the page that paints the frame and
// the tool that recorded it are asking the identical question.
//
// What it mixes, and why: the ship's place and velocity, every body's place and hull, and the run's
// counters. That is the set this repo already trusts to notice a behaviour change - it is what `--trace`
// prints and what every replay test asserts on - it is cheap enough to take on every frame, and it turns
// "is this the same run" into a comparison of integers.

/**
 * `game` is anything that walks like `window.STARFALL`: a live browser page or the headless harness.
 * The answer is an unsigned 32-bit integer, and two runs that differ anywhere the digest can see differ
 * in it.
 */
export function fingerprint(game) {
  let h = 2166136261;
  const mix = (n) => {
    h ^= Math.round(n * 100) >>> 0;
    h = Math.imul(h, 16777619);
  };
  const ship = game.player;
  mix(ship.x); mix(ship.y); mix(ship.vx); mix(ship.vy);
  for (const enemy of game.enemies) { mix(enemy.x); mix(enemy.y); mix(enemy.hp); }
  const stats = game.stats();
  mix(stats.bullets); mix(stats.shards); mix(stats.parts);
  mix(stats.score); mix(stats.xp); mix(stats.level); mix(stats.t); mix(stats.wave);
  return (h >>> 0);
}
