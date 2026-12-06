# Starfall: the full plan

A top-down arena survival shooter for the browser. The player pilots a small glowing ship through
escalating waves, collects shards, picks upgrades, fights bosses, and unlocks new ships between runs.

A first playable version already exists as a single `index.html`. This plan grows it into a deep,
beautiful, finished game. It is many days of work. Go through the milestones in order.
Tick items as `[x]` when done. Each item is sized to fit one session; split it if it turns out bigger.

The file "EDICT.md" contains outstanding urgent hotfixes. Prioritize maximally. When a request is completely finished, move the whole entry, with your note on what shipped, to the end of "archive/COMPLETED_OVERLORDS_REQUESTS", so only open requests are left to read.

---

## 1. Pillars

Every decision should serve these. When in doubt, re-read them.

1. **Feel first.** Moving and shooting must feel crisp within the first three seconds. Input lag, floaty
   movement, or weak hit feedback are bugs, not polish.
2. **Readable chaos.** The screen gets very busy. The player must always be able to see their ship,
   enemy bullets, and danger zones. Anything harmful uses warm colours (red, orange, magenta).
   Anything helpful uses cool colours (cyan, green, white). Never break this.
3. **A run tells a story.** Fifteen to twenty minutes, with a clear arc: fragile start → growing power →
   boss → absurd power → final stand.
4. **Choices matter.** Upgrades combine in ways that change how the player plays, not only bigger numbers.
5. **Zero friction.** Loads instantly, no accounts, no downloads, restarts in under a second.

---

## 2. Technical ground rules

- Plain JavaScript ES modules, loaded natively by the browser. No build step, no bundler, no libraries.
- `index.html` holds only the canvas, minimal CSS, and `<script type="module" src="src/main.js">`.
- Rendering on one 2D `<canvas>` filling the window. Offscreen canvases are allowed for caching.
- All sound is synthesised with the Web Audio API. No audio files. (**One exception, on the owner's
  order:** the attract screen plays their recording - see milestone 10 and `src/audio/track.js`. It is
  the only file the game plays, it plays nowhere else, and it is fetched lazily or not at all.)
- All art is drawn in code. No image files.
- Saved data lives in `localStorage` under the single key `starfall.save`, as versioned JSON.
- **Game logic must not touch the DOM, canvas, or audio.** Logic modules take input and time, and
  change state. Rendering and audio read state. This split is what makes headless testing possible.
- Fixed simulation step of 1/120 s with an accumulator; rendering interpolates. Clamp long frames
  to 100 ms so a background tab does not explode the simulation.
- All randomness in game logic goes through one seeded generator (`src/core/rng.js`), so a run can be
  replayed exactly from its seed.
- Performance target: 60 fps with 600 enemies, 1500 bullets, 4000 particles on a mid-range laptop.
  Use object pools for bullets, particles, and enemies. No allocation inside the per-frame loops -
  `tools/alloc-probe.js` weighs a step in bytes and `test/alloc-probe.test.mjs` holds the budgets, and
  that rule is also why every distance in the game comes from `hypot` in `core/math.js`: V8's
  `Math.hypot` takes any number of arguments, so it lays them out in a list on the heap and throws the
  list away on every call, which was three quarters of what a crowded step threw away. The other big
  single win was the sound queue: a cue was an object per sound, and a crowded step asks for several.
- Use a uniform spatial grid for collision. Never test every bullet against every enemy.

### Folder layout to work towards

```
index.html
src/
  main.js              boot, main loop, screen switching
  core/                rng, math, pool, grid, events, save, clock
  game/                state, player, enemies, bullets, pickups, waves, upgrades, bosses, balance
  render/              camera, background, entities, particles, hud, postfx, palette
  audio/               engine, sfx, music
  ui/                  screens (title, hangar, pause, upgrade pick, game over, codex, settings)
  input/               keyboard, mouse, gamepad, touch
tools/
  simulate.js          headless full-run simulation, run with node
  balance-report.js    prints time-to-kill and survival tables
test/                  node --test files
releases/              one folder per release
```

---

## 3. Design reference

These are the target numbers. Keep them all in `src/game/balance.js`, never scattered through the code.
Tune them when the simulation or your judgement says so, and note the reason in `NOTES.md`.

### 3.1 Player

| Property | Start value | Notes |
|---|---|---|
| Max speed | 320 px/s | |
| Acceleration | 2400 px/s² | reaches full speed in about 0.13 s |
| Friction | stops in about 0.10 s | crisp, not floaty |
| Hit radius | 6 px | much smaller than the drawn ship (16 px) |
| Hull | 3 | lost one per hit |
| Shield | 0 | upgrades add it; recharges after 6 s without damage |
| Invulnerable after hit | 1.5 s | ship blinks |
| Pickup radius | 70 px | shards inside it fly to the ship |
| Dash | 220 px in 0.12 s, 2.5 s cooldown | invulnerable during the dash; Space or right mouse |

### 3.2 Weapons

The player has one primary weapon, chosen with the ship, and up to three secondary systems from upgrades.

| Weapon | Fire rate | Damage | Behaviour |
|---|---|---|---|
| Pulse | 6 /s | 10 | straight fast shots; the reliable default |
| Scatter | 2.2 /s | 7 × 6 pellets | 30° cone, short range, heavy knockback |
| Lance | 0.9 /s | 60 | piercing beam line, brief charge-up, hits everything on the line |
| Swarm | 3 /s | 6 | slow homing micro-missiles, small blast |
| Arc | 4 /s | 8 | lightning that chains to 3 nearby enemies, 20% less damage per jump |

Secondary systems (automatic, from upgrades):

| System | Behaviour |
|---|---|
| Orbitals | drones circle the ship and bite whatever they touch: a pair per rank, so the two of them are rank 1 |
| Mines | drops a mine every 3 s; explodes when an enemy comes near |
| Nova | every 8 s, a ring of damage expands from the ship |
| Turret | a stationary turret is placed every 12 s and lasts 10 s |
| Tether | a damaging beam links the ship to its last dash position for 2 s |

### 3.3 Enemies

| Enemy | Hull | Speed | Appears from | Behaviour |
|---|---|---|---|---|
| Drifter | 20 | 70 | 0:00 | walks straight at the player |
| Darter | 12 | 230 | 1:00 | pauses, aims, lunges in a line; telegraph with a thin warning line |
| Tank | 160 | 45 | 2:00 | slow; splits into 2 Drifters on death |
| Spitter | 40 | 60 | 3:00 | keeps its distance, fires slow aimed shots |
| Weaver | 30 | 150 | 4:30 | moves in a sine wave, hard to hit |
| Bomber | 50 | 90 | 6:00 | explodes on death in a telegraphed circle; hurts other enemies too |
| Shielder | 70 | 60 | 7:30 | projects a shield onto nearby enemies; kill it first |
| Splitter swarm | 8 each | 180 | 9:00 | arrives in packs of 20, flocks |
| Sniper | 35 | 0 | 10:30 | stationary, long telegraphed laser across the whole arena |
| Elite variants | × 4 hull | × 1.15 | 8:00 | any type with a gold outline; drops a large shard and a chance of a heal |

Enemy hull scales with time: multiply by `1 + minutes × 0.12`.

### 3.4 Bosses

One boss at 5:00, one at 10:00, the final boss at 15:00. Normal spawning pauses during a boss and its
music takes over. Each boss has three phases at 100%, 66%, and 33% hull. Every attack is telegraphed
at least 0.6 s ahead.

- **The Warden (5:00).** A large ring-shaped ship. Phase 1: rotating spoke lasers. Phase 2: adds
  expanding bullet rings with gaps. Phase 3: spins faster and summons Darters.
- **The Hive (10:00).** A hex-celled mass. Phase 1: spawns swarms from its cells; cells can be destroyed
  one by one. Phase 2: fires spiral bullet patterns. Phase 3: breaks into three smaller hives.
- **The Eclipse (15:00).** A dark sun that pulls the player inwards. Phase 1: gravity plus radial bursts.
  Phase 2: the arena darkens, and only areas near the player and near bullets are lit. Phase 3: sweeping
  arms, bullet walls with moving gaps, and everything from before.

After the Eclipse, the run is won. Endless mode then continues with all values scaling for as long as the
player lasts.

### 3.5 Upgrades

On every level-up the game pauses and offers three cards. The player picks one. Each upgrade has up to
5 ranks. Offer cards weighted towards what the player already has, but always at least one new option
while slots remain.

Stat upgrades: Damage, Fire rate, Bullet speed, Move speed, Max hull, Shield, Pickup radius, Dash cooldown,
Critical chance, XP gain.

Behaviour upgrades:

- **Ricochet**: shots bounce to another enemy, 1 extra bounce per rank. Each bounce
  carries a share of the weight the body it just hit took, and a bounce is only spent
  where the shot would otherwise have died *and* there is nothing left ahead of it to go
  through - so this line buys the crowd beside you while pierce keeps buying the column in
  front of you, and taking both is a shot that ploughs until the plough runs out.
- **Pierce**: shots pass through 1 extra enemy per rank. Each body past the first takes
  a share of the weight the one before it took, so the line buys depth into a column
  rather than multiplying the gun.
- **Split shot**: 1 extra projectile per rank in a fan. Each extra carries a share of the
  aimed shot's damage, so the fan buys coverage across the crowd rather than multiplying
  the gun.
- **Burn**: hits ignite for damage over time; burning enemies spread it on death at rank 3.
  *Done in 0.4.10* (`src/game/burn.js`). The shot that kills a body is what lit it, and a dying
  body is given the share a jump carries rather than a whole burn - that share is the only decay a
  chain has, and what keeps a late run's kill rate from torching the arena.
- **Chill**: hits slow by 8% per rank; frozen enemies shatter for area damage at rank 5.
  *Done in 0.4.11* (`src/game/chill.js`). The frost a body carries **is** its slow: every hit
  takes `step x rank` of that body's own walk away (PLAN's 8% is exactly one hit at one rank),
  a shove is not a walk so bullets and neighbours still push a frozen body clear, and what is
  not being hit melts back through in `melt` seconds - the cold is something a run keeps up
  with aim, not a tax the crowd pays once.
  The second half is the one place this departs from the plan's letter, and a measurement is why:
  a shatter is scaled by how cold the body was (`weight x frost`, and `share x frost` of cold
  thrown to what it catches) rather than paid out only by a body frozen solid. A strong gun
  kills a body with about the first shot that touches it, so three hits to freeze meant one body
  froze solid in a five minute run and the fifth rank bought nothing; now the killing hit's own
  frost is what the corpse is worth, which is the same lesson Burn had in session 38. "Frozen"
  is still what the shell and the full weight mean - only a body kept under fire gets that cold,
  and a lock that has already been taken is never slowed, whatever is frozen.
- **Leech**: every 60 kills heals 1 hull (fewer kills per rank).
  *Done in 0.4.12* (`src/game/leech.js`). The price is what a rank buys - sixty bodies at the
  first rank and six fewer for every rank after it - and the second half is the one place this
  departs from the plan's letter: PLAN's "fewer" cannot mean `60 / rank`, because a fifteen-minute
  crowd comes down at eight bodies a second and at twelve kills a hull the ship would be paid
  back faster than the arena could take hull off it. Flat is what keeps it a recovery and not a
  second game: `60 - 54 - 48 - 42 - 36`. What is not in PLAN and was added because the plain
  reading wastes the card: a charge that comes due while the ship is **whole** is held, one at a
  time, and spent on the next hull the arena takes - so the hit that hurts you is refunded on
  the step it landed rather than the card doing nothing until you are already bleeding.
  Measured on the two bots that can see it (NOTES session 40): handed four ranks, the naive bot
  went from dying on 4 seeds in 16 to dying on none, and its score median went up; paying its
  own levels for it, it did worse, which is the same story every defensive line tells a bot
  whose gun is the only thing keeping it alive.
- **Overcharge**: standing still for 1 s doubles the next shot.
  *Done in 0.4.13* (`src/game/overcharge.js`). PLAN's two numbers are the code's two numbers - the
  first rank is exactly a doubling of the pull, and one second of standing still buys it - and a
  rank buys *weight* rather than a shorter wait, because a shorter wait would make the fifth rank a
  permanent double and stop the card being a decision. Two things the plan does not say, both
  decided and measured: **what spends the charge is a pull of the trigger and all of it** (a
  scatter's six pellets and an arc's whole chain are one shot to the player, and one pellet of six
  is a doubling nobody could see), and **a charge interrupted is cooled and not wiped** - moving
  takes it off at twice the rate it came on, so the card asks the ship to *settle* rather than to
  never twitch, and a dodge between two threats costs a quarter of a charge instead of all of it.
  "Standing still" is two questions - is the ship asking to move, and is it moving - so leaning
  into a wall is not standing and being kicked by your own gun is. Measured on the ladder (a ship
  that never moves: 1.96x at five ranks, between burn and the damage line) and in real runs (6.3
  loaded pulls a minute for a bot that never meant to use the card): this is the one line in the
  deck that is a playstyle rather than a rate, and NOTES session 41 has both numbers.
- **Afterimage**: the dash leaves a decoy that enemies chase for 2 s.
  *Done in 0.4.14* (`src/game/afterimage.js`). PLAN's two numbers are the code's two - one decoy
  at the first rank, chased for two seconds - and a rank buys another decoy laid along the streak
  the dash covered, because that is what makes a rank a different crowd rather than the same crowd
  again (the reach a body has to be inside to be taken in is the near field and not the arena, so
  one decoy fools the bodies you left at a point and five fool the bodies along a line). Two things
  the plan does not say, both decided and measured: **a decoy is a place and not a body** - it is
  not in the crowd, nothing can shoot it, it cannot be hurt and cannot hurt, and it expires on its
  own clock, which is what keeps a ghost from being a second gun that fires itself; and **who chases
  what is worked out again every step** and held nowhere, so a body that walks into a ghost's reach
  starts chasing it and goes back to the ship the moment it goes out, with nothing to remember and
  nothing to clean up. A fooled body is not a stunned one - it walks at full pace, and a promise is
  never broken: a darter mid-lunge and a sniper mid-lock finish what they started whatever walks
  past them. Measured on the share of the near crowd it diverts (6% of it at one rank, 30% at five,
  on a bot given the dash to press - `tools/simulate.js --dash` is new for this card and every
  number in NOTES before it belongs to a bot that never dashed); the deck itself cannot see it, and
  NOTES session 42 says why both bots are the wrong shape for it.
- **Magnetar**: collected shards deal small area damage around the ship.
  *Done in 0.4.15* (`src/game/magnetar.js`). PLAN's sentence is the code: a shard that comes in
  charges the field round the ship and when the field has swallowed `cost` of them it lets go,
  taking one shot of the ship's own gun off every body inside its reach for every rank. Three things
  the plan does not say, each decided and measured. **The field is a bank and not a timer** -
  nothing in the file counts seconds, so the line's rate is the run's own collection rate (measured
  at about one crack a second, from about 220 shards a minute) and a shard picked up in a quiet
  moment is charged for the next crowded one, with the bank carrying its remainder so a gold shard
  is worth six and not "one, rounded down"; and **the light runs inwards, born at exactly the
  reach the damage was paid out at**, because a crack is instant and a nova front travels - the
  ring you watch is the field collapsing back into the ship from the rim it hurt, never claiming a
  wider circle than it came round and never a smaller one. The third rank is the second half: a
  body the field kills leaves a shard, so the crack that clears the pocket pays for the next one,
  and the mint off a corpse is the only tell a crack-kill has. It is deliberately *not* a hit: no
  frost and no fire ride on it, which is the one place the deck's other damage systems stop short,
  because a source that fires once a second would keep the whole near field frozen and alight for
  free and do those two cards' work for them. Measured on the run rather than the ladder, which
  cannot see a line whose trigger is picking something up: five free ranks are 10.7% of a run's
  whole damage and +4.9% on its score, in burn's family and a shade under a rank of the gun
  (`BALANCE.upgrades.magnetar` has the three-condition A/B and the two surprises in it - the near
  field of a fleeing ship is nearly empty, and a better run empties it further).
- **Mines**: drops a mine every 3 s; explodes when an enemy comes near.
  *Done in 0.4.16* (`src/game/mines.js`). PLAN's sentence is the code: every three seconds a rank of
  the line drops a mine out behind the ship and a body that comes inside the ring drawn on the floor
  lights its fuse. Four things the plan does not say, each decided and measured. **A mine is a place
  and not a body** - it is not in `world.enemies`, no body aims at it, nothing can shoot it and the
  crowd walks over it as if it were paint on the floor, which is the contract the afterimage's ghosts
  and the nova's ring already keep and the only way a field of a dozen costs a frame a dozen rings and
  one sprite. **It may never hurt the ship that laid it**, so the card cannot kill its own owner and a
  mine coming apart under your own hull is purely good news. **It winds up before it is live** (`arm`,
  0.6 s), because a mine live the instant it lands is a gun that fires backwards and is paid for
  standing still, which is the mistake the dash line had to be taught out of; and a live mine also
  takes no body twice - it pays its damage the instant it lights and spends the rest of its fuse out
  of the pool, because five mines on one drifter are five detonations and not one. **And the blast is
  strictly wider than the ring on the floor**, which is what lets the ring be drawn at exactly its own
  reach: the circle you are shown is never bigger than the reach the mine has yet, and the light of it
  coming apart is what teaches you the circle was the small number. The mines fall out along the way
  the ship was *going* and not the way it is pointed, so the card pays for running, and a rank buys a
  mine per drop rather than a heavier one, so a rank-five run keeps a whole wake of them standing.
  Measured on the run rather than the ladder, which cannot see a line paid for by a body walking into
  a place: five free ranks are 4.9% of a run's whole damage and +1.1% on its score, and most of that
  damage replaces the gun's instead of adding to it (`BALANCE.upgrades.mines` has the three-condition
  A/B, the front-loading, and why the bot is the wrong customer for a trap).
- **Tether**: a damaging beam links the ship to its last dash position for 2 s.
  *Done in 0.4.17* (`src/game/tether.js`). PLAN's two numbers are the code's two: a dash ties it and
  it is live for two seconds. Four things the plan does not say, each decided and measured. **The far
  end is the place the dash left and the near end is the ship, wherever it gets to** - so the tether is
  born as the dash's own streak, a blade the length of the 220 px the ship threw itself through, and
  then stretches and swings: the tether is the only damage in the deck that is a *line* rather than a
  circle round the hull, and the only piece of ground a run owns by moving instead of by aiming. **It
  pays for turning**: a ship flying straight drags one thread along its own wake and a ship that turns
  sweeps a lane, which is the whole skill of the card and why `reach` is narrow (34 px: a thread, not a
  beam) while its length is free - bounded by nothing but the ship's own speed, since two seconds at
  320 px/s is 640 px of tether. **A rank is another thread, tied along the streak the dash covered**,
  so five ranks are a fan of five cords converging on the ship and a rank buys breadth on the next turn
  rather than the same crowd hit five times - and the whole fan pulses as one weapon, so a body under
  two overlapping threads pays once (`hit / pulses` is the instrument that says whether a rank buys a
  different crowd, and it reads 1.07 bodies a pulse against a mine's 1.11 a blast). **It is a shove off
  the line and never a slowing of the body on it**, and it can never hurt the ship that tied it, which
  is the mines contract and the afterimage contract: a thread is a place, not a body - nothing can cut
  one, nothing can shoot one, and there is nothing to clean up when it lets go. Measured on the run and
  on the dash bot only, because nothing else in the game can see it: the ladder reads 1.00x, and a run
  that never presses dash is *bit-for-bit identical* with five free ranks in it (116,141 score against
  116,141), which is the cleanest gate in the deck - the card is the dash, or it is nothing. On a bot
  that does press it, five free ranks are +3 to 5% of a run's whole damage and about 6% of the damage
  the run deals is the threads' own (`BALANCE.upgrades.tether` has the A/B, the weight sweep that found
  it four times too small, and what the line did to a batch that was dying at eight and a half minutes).
- The five secondary systems from 3.2, each as its own upgrade line.

Synergies (give these a special card frame, and discover them in the codex):

| Needs | Becomes |
|---|---|
| Burn 3 + Chill 3 | **Thermal shock**: enemies that are both burning and chilled explode |
| Ricochet 3 + Arc weapon | **Storm**: every bounce triggers a chain |
| Orbitals 3 + Pierce 2 | **Saw ring**: orbitals grow and spin twice as fast |
| Mines 3 + Magnetar 2 | **Minefield**: shards occasionally turn into mines |
| Overcharge 3 + Lance weapon | **Railgun**: the charged lance crosses the whole arena |
| Nova 3 + Shield 3 | **Aegis burst**: losing the shield triggers a nova |

Built: the first of them, and the mechanism the rest will use. A synergy is a card with `needs` and
one rank, dealt by the run's own build rather than drawn from the deck - the moment both parents are
deep enough it is face up on the next level, in the right-hand place, unbannishable (a run refusing
what its build became is not a choice), and gone for good once taken. Its frame is the two parents'
edges, flame outside and rime inside, with a SYNERGY plate where the banish tab would be. The rule
the card buys is one corpse, one ending: a body that came apart alight *and* frosted detonates
**instead of** shattering and **instead of** passing its fire, paying out hull, cold and fire at once
in one blast scaled by how cold the corpse was. `game/shock.js` argues it, `test/shock.test.mjs`
tests it, and `BALANCE.upgrades.thermalShock` has the measurement.

Storm, the saw ring and the minefield can be built the same way whenever a session takes one; the
railgun has nothing left to wait for now that the lance is in (0.5.0), but its reward needs re-reading
first, because a plain lance already crosses the whole arena - what a *loaded* one should be worth is
the open question, argued in NOTES session 52; and the Aegis burst waits on a shield line the game does
not have yet
(milestone 5 and 3.7).

### 3.6 Experience curve

XP needed for level n: `8 + n × 6 + n² × 0.9`, rounded. A good run reaches about level 35 by the final boss.

The shape and the last two terms are what the code uses. The **base is 90, not 8**, and a
shard is worth **14**, not 1 (both in `BALANCE`), and both were measured (NOTES session 27):
a quadratic cost spends its first levels absurdly cheaply, so at base 8 the whole first
minute of a run is a slot machine, and PLAN's unit was written for an XP income far above
what a run actually collects. The pair is one coupled tuning: the target is that the last
rank of the card pool lands about where a median run ends. Do not "fix" either number back
without measuring that again.

### 3.7 Between runs

Each run awards **stardust**: 1 per 100 score, plus bonuses for bosses. Spend it in the hangar on:

- **Ships.** Wisp (Pulse, balanced, free), Bulwark (Scatter, 4 hull, slow), Needle (Lance, 2 hull, fast),
  Brood (Swarm, starts with Orbitals), Volt (Arc, short dash cooldown).
- **Permanent perks**, 5 ranks each, with rising cost: starting hull, starting shield, stardust gain,
  one reroll per run, one card banish per run, start at level 3.
- **Codex.** Fills in as enemies are met, upgrades taken, and synergies found. Shows silhouettes for
  the undiscovered ones.

Achievements, around 30: first boss kill, win without dashing, win with each ship, reach level 50,
kill 1000 in one run, find every synergy, and so on. Each gives a little stardust.

---

## 4. The look

- Palette, defined once in `src/render/palette.js`: background `#050a1e` → `#0a1638` vertical gradient;
  player cyan `#5ef6ff`; helpful green `#7dffb0`; shards gold `#ffd76a`; enemies in the red to magenta range
  `#ff4d6d`, `#ff7a3d`, `#e04dff`; elites outlined in gold; UI text `#e8f1ff`.
- Three parallax star layers, plus slow drifting nebula clouds drawn once to an offscreen canvas.
- Every entity is drawn as layered shapes: a soft outer glow, a solid body, a bright core. Glows are
  pre-rendered sprites on offscreen canvases. `shadowBlur` every frame is too slow for hundreds of entities.
- Additive blending (`globalCompositeOperation = 'lighter'`) for bullets, particles, and glows.
- Particles: sparks on hit, debris and a shockwave ring on death, thruster trail behind the player,
  shard sparkle, dash streak. Larger enemies leave more.
- Screen shake with a trauma value that decays, so many small hits add up and fade smoothly.
  (Milestone 6 put a gate on this on the owner's asking - it is spent on a boss, a hit on the
  ship and the end of a run, and on nothing else, because a window that moves all run makes a
  player sick. `BALANCE.screen` says who may shake, `test/shake-policy.test.mjs` holds it, and
  `tools/shake-meter.js` measures what a run cost. The trauma model below is unchanged.)
- Hit-stop: freeze the simulation for 40 ms on big kills and 90 ms when the player is hit.
- Enemies flash white for 60 ms when damaged.
- Damage numbers float up and fade; critical hits are bigger and gold. They can be switched off in settings.
- A subtle vignette, and a brief chromatic split on player hit.
- The arena is larger than the screen, 3000 × 3000, with a camera that follows the player and leans
  slightly towards the cursor. The edges are a glowing energy wall.
- An arrow at the screen edge points to off-screen bosses and elites.

### Interface

- Title screen with the logo drawn in code, animated, with the starfield live behind it.
- HUD: hull pips and shield bar top-left; score and time top-centre; XP bar full width at the bottom
  with the level number; dash cooldown as a small ring around the ship; boss hull bar at the top during
  boss fights; small icons for owned upgrades down the left edge.
- Upgrade cards slide in with a short stagger. Choose with the mouse or keys 1, 2, 3. Each shows an icon
  drawn in code, the name, the rank as pips, and one plain line on what it does.
- Pause with Esc or P: resume, settings, give up. Shows current upgrades and stats.
- Game over: score, time survived, kills, level, stardust earned, the best of each, and what killed
  the player. One key to restart instantly.
- All screens work with keyboard alone and with a gamepad.
- Transitions between screens are short fades, never longer than 250 ms.

---

## 5. The sound

Everything synthesised. One `AudioContext`, started on the first key or click.

- Sound effects from oscillators, noise buffers, and envelopes: a distinct shot per weapon; hits pitched
  by enemy size; small, medium, and large explosions; shard pickup that rises in pitch with a streak;
  level-up chime; dash whoosh; player-hit thud with a low-pass sweep over the music; boss warning siren;
  UI ticks.
- Limit how many of the same sound play at once, or the mix turns to mush at 500 enemies.
- Music is generated: a step sequencer with bass, pad, arpeggio, and drums built from synthesis, at 110 BPM,
  in a minor key. Layers come in as intensity rises: pad only on the title; bass and arpeggio in a run;
  drums after 2:00; a faster, harsher pattern for bosses; a stripped, tense version at 1 hull.
- The title's share of that is the one thing here that is not generated: the owner's recording plays on
  the attract screen and the sequencer stands down while it does (`src/audio/track.js`). The run is
  left to the sequencer because a file cannot hear a boss walk in or a hull go.
- Separate volume sliders for music and effects, and a mute key (M).
- A master compressor so nothing clips.

---

## 6. Controls and accessibility

- Keyboard and mouse: WASD or arrows to move, mouse to aim, left mouse to fire, Space or right mouse to dash.
- An auto-fire toggle and an auto-aim toggle (aims at the nearest enemy), so the game is playable with
  one hand or keyboard only.
- Gamepad: left stick to move, right stick to aim and fire, a shoulder button to dash.
- Touch: a virtual stick on the left, auto-aim and auto-fire, a dash button on the right.
- Settings: screen shake strength, flash reduction, damage numbers on or off, particle amount,
  a colour-blind palette that separates harmful and helpful by brightness and shape as well as hue,
  key rebinding, volume sliders.
- The game pauses itself when the tab loses focus.

---

## 7. Milestones

### PRIORITY: firepower first (owner's order, 2026-10-08)

**This is now the current milestone. Do it before any other unchecked item in this plan,
including the rest of milestone 3. Start in your very next session.**

Why: the owner plays the releases, and cannot get far enough to see the new features. The default
weapon is fine for thirty seconds and then the game is only dodging. The player needs to grow
strong, quickly and visibly. More pew pew.

The goal: **median survival of at least 5:00**, reached through the player's weapons and upgrades.

Hard rule for this milestone: **do not make the game easier.** Do not lower enemy hull, speed,
damage or numbers, do not slow the spawn budget or the difficulty ramp, and do not raise the
player's hull. The enemies stay as they are; the player's firepower rises to meet them.

One item per session, as always:

- [x] Level-up choice: the XP curve from 3.6, a pause on level-up, and three cards to pick from
      (mouse, or keys 1, 2, 3). Start with the stat upgrades Damage, Fire rate and Bullet speed,
      5 ranks each. Teach the simulation bot to pick a card, so headless runs still play through.
      **Release as soon as this works**, so the owner can play it.
      (Done in session 27 and released as 0.4.0 - ticked now, three releases late. The XP curve
      needed a base of 90 rather than PLAN's 8 for the first card to land a quarter minute in;
      see PLAN 3.6 and NOTES session 27.)
- [x] Split shot (3.5): one extra projectile per rank, in a fan.
      (Done. The extras carry a share of the aimed shot's damage rather than all of it -
      see `BALANCE.upgrades.split` and NOTES session 28 - so a rank buys coverage instead
      of multiplying the gun, and the aimed shot stays the heaviest thing in the fan.)
- [x] Pierce (3.5): shots pass through one extra enemy per rank.
      (Done. Each body past the first carries `share` of the one before it - see
      `BALANCE.upgrades.pierce` and NOTES session 29 - so the line buys depth into a
      column instead of multiplying the gun, and a rank is worth nothing to a run that
      is fighting one body at a time.)
- [x] Ricochet (3.5): shots bounce to another enemy, one extra bounce per rank. Release.
      (Done, released 0.4.3. A shot that would have died turns on to the nearest body it
      has not been through, within 220 px, and carries `share` of what the body it just
      hit took - see `BALANCE.upgrades.ricochet` and NOTES session 30. A turn is only
      spent where the shot would otherwise have ended *and* there is nothing ahead of it
      to pierce: the two lines divide the work - straight down the line you aimed while it
      lasts, sideways into the crowd the moment it does not - instead of one cancelling
      the other out.)
- [x] Orbitals (3.2): two drones circle the ship and damage on touch, as an upgrade line.
      (Done. A pair per rank, five ranks, on a ring 64 px out that turns at 3.2 rad/s and
      bites whatever stands in it once every 1.5 s - and a bite is one shot of the ship's
      own gun, damage line and all, which is what keeps the line worth taking as the gun
      grows (session 31 measured the flat version of that number and it cost the run a rank
      of the gun every time it was picked). The middle of the ring is a dead zone on
      purpose: it is a wall at a distance you can see, not an aura that forgives you for
      standing in it. See `BALANCE.upgrades.orbitals`, `game/orbitals.js` and NOTES
      session 31.)
- [x] Nova (3.2): every 8 s a ring of damage expands from the ship, as an upgrade line.
      Release.
      (Done. A rank buys one more front inside an eight-second cycle, so rank 1 is exactly
      PLAN's "every 8 s" and rank 5 is one every 1.6 s. A front leaves the ship where it
      stood, travels out to 220 px at 900 px/s, and hurts a body when it comes over it -
      once and only once - so the ring you watch is the ring that hurt you to the pixel, and
      a body that walks in after the front went by takes nothing: it is a wave and not an
      aura, and it throws everything it crosses off the ship on the way. What a crossed body
      loses is one shot of the ship's own gun times 4.5, which is priced on the crowd a
      front really comes over (two and a third bodies, counted over twelve bot runs) rather
      than on a measurement knot, and that is what makes a rank of it worth a rank of the
      damage line - 2.97x a plain gun on a crowd that keeps its distance, in the family with
      every other line. Over 40 seeds the bot took it at face value and lost nothing by it.
      See `BALANCE.upgrades.nova`, `game/nova.js`, `tools/power-ladder.js` and NOTES session
      32.)
- [x] A second primary weapon, Scatter (3.2), and a third, Arc (3.2). Until the hangar exists,
      let the player pick the weapon on the title screen with a key.
      **Scatter done** in 0.3.5: weapons are data (`BALANCE.weapons`) read by one module
      (`game/weapons.js`), the title screen picks with a number key, and the HUD and the
      game-over card say which gun was flown. **Arc done** in 0.4.7: three primaries on the
      rack, and the third is not a bullet with a number on it - `game/arc.js` is a system of its
      own, like the nova and the orbitals, because a bolt that chains is a thing that happens
      *between* bodies. Two deviations from 3.2, both measured and both written beside the
      numbers in `BALANCE.weapons.arc`: the bolt finds the nearest body itself rather than the
      one you are pointing at (that is the gun - the pulse is the weapon you aim, the scatter is
      the weapon you point, this is the weapon you fly), and a landing is worth a whole pulse
      shot rather than PLAN's four fifths of one, because a bolt cannot miss and a landing is
      therefore worth more than a shot. At PLAN's ratio it was worse than the pulse on one body
      *and* worse than the scatter on every crowd, which is not a third primary. It inherits
      neither pierce nor ricochet - those are a shot's business, and PLAN's own Storm synergy is
      where the two meet again - and the split line reads as extra *chains*, because on a gun
      that aims itself the only way to cover more ground is a second place to start from.
      The measurements are in NOTES session 34.
- [x] Survival check. Add a median to `tools/simulate.js` and run at least 20 seeds with the `aware`
      bot picking upgrades. The median must be 5:00 or more. If it is not, add firepower: stronger
      ranks, more ranks, another upgrade from 3.5. Never by weakening the enemies (see the hard rule).
      Write the numbers in `NOTES.md`. Release.
      (Done in 0.4.8, and it passes by the whole width of the window, which is the one thing worth
      reading carefully: `node tools/simulate.js --runs 24 --seconds 900 --need 300` now reports a
      **median of 15m00s - the cap itself - on all three primaries**, with 22/24, 23/24 and 23/24 seeds
      still flying when the window shuts, and at a thirty-minute cap the pulse and scatter batches
      are 8/8 still up. The median is therefore a **floor**, and the tool prints the at-cap count on
      the same line so nobody reads it as a survival time. Under the floor: the `naive` bot, same
      seeds, mediating 2m43s with all 24 of them dying - so the ramp is intact and nothing was softened
      to make the headline number look good. Full table in NOTES session 35.
      *This closes the milestone: go back to the first unchecked item of milestone 3, which is the
      sniper - the one body in PLAN 3.3 that has not been built.*)

How it should feel: by two minutes in, the screen is visibly full of the player's own shots, and
every level-up changes what the weapon does, not only a number.

When an item here is also listed under milestone 4 or 5, tick it there as well.
When every item above is ticked, go back to the first unchecked item of milestone 3.

### Milestone 0: take stock
- [x] Read the existing `index.html` end to end. Write a summary of what works and what is broken in `NOTES.md`.
- [x] Fix any syntax error or crash you can find by reading.
- [x] Create `CHANGELOG.md` and `NOTES.md`. Release `0.0.1` as the starting point.

### Milestone 1: foundations
- [x] Split the single file into the module layout from section 2, with no change in behaviour.
- [x] `core/rng.js`: seeded generator, with tests.
- [x] `core/pool.js`: object pool, with tests.
- [x] `core/grid.js`: spatial grid with insert, clear, and query by circle, with tests.
- [x] Move every tuning number into `game/balance.js`.
- [x] Fixed-step simulation with interpolated rendering.
- [x] Separate logic from rendering completely: `game/` must import nothing from `render/`, `audio/`, or `ui/`.
- [x] `tools/simulate.js`: runs a whole run headless with a simple bot (move away from the nearest enemy,
      shoot the nearest enemy) and prints time survived, kills, and level. Must not throw.
- [x] Set up `node --test` and make it pass.
- [x] Release `0.1.0`.

### Milestone 2: feel
- [x] Player movement to the numbers in 3.1: acceleration, friction, small hit radius.
- [x] Dash with invulnerability, cooldown ring, and streak.
- [x] Arena 3000 × 3000 with the following camera, cursor lean, and energy walls.
- [x] Pre-rendered glow sprites; remove per-frame `shadowBlur`.
- [x] Hit flash, hit-stop, trauma-based screen shake.
- [x] Particle system on a pool: sparks, debris, shockwave rings, thruster trail.
- [x] Knockback on enemies when hit.
- [x] Parallax starfield in three layers and the nebula backdrop.
- [x] Release.

### Milestone 3: enemies and waves
- [x] Enemy definitions as data in one table, with behaviours as small functions.
- [x] Add each enemy from 3.3, one per session, each with its telegraph and death effect.
      Nine kinds, in the order PLAN 3.3 gives them, and the last of them is the sniper below.
- [x] Enemy bullets, in warm colours, with their own pool.
- [x] The wave director: a spawn budget that grows with time and is spent on the enemy types unlocked so far.
      Spawns happen off-screen, never on top of the player.
- [x] Elite variants.
- [x] Off-screen indicators.
- [x] Extend the simulation bot to dodge bullets - and the telegraphs, which turned out
  to be the same item: `tools/headless/threats.js`, `--bot aware` by default, the plain
  bot kept as `--bot naive`.
- [x] Make an elite actually arrive: the seat in a wave was rolled over `waves.maxMembers`
      while a wave is usually half that long, so a real run of eight minutes or more saw
      almost no gold (measured: 0 gold bodies in 6 runs, one of them 11 minutes long).
      The wave now buys its leader first, out of the same room, and deals itself round it:
      20% of waves after 8:00 carry one, which is what the roll always meant.
- [x] Add `tools/balance-report.js`.
- [x] The swarm (PLAN 3.3's "splitter swarm", 9:00): up to twenty small fast bodies that
      arrive as *one member of one wave* and fly as one thing. `game/flock.js` holds each
      pack's middle, its heading and its beat; a body has no opinion of its own about
      where the pack is going. Every few seconds the pack bunches up - which is the
      telegraph, not a decoration on top of it - and then every body flies the one line
      the pack locked when it stopped bunching. "Splitter" was taken by the tank, so this
      kind's word is the flock; see NOTES session 26 for what "8 hull each, 180" became
      and why.
- [x] The sniper (PLAN 3.3's last body, 10:30): bolted to the floor, an eye that turns
      slowly onto the ship, and every few seconds a lock - 1.25 s in which the band of
      light it is about to fire is drawn across the whole arena and the eye *cannot
      change its mind*, so the band you were shown is the band that hurts, edge for
      edge. `game/beams.js` is the fourth damage system and the only one an enemy owns:
      the damage is instantaneous, paid out on the step the beam is born, and the light
      hangs on for a fifth of a second as the record of it - so a body that walks onto a
      beam after it fired is not hurt by it. Its line is clipped to the arena, not the
      screen, and it is drawn whatever the camera is doing, because the whole world is
      the danger zone and the whole world can be read. Being unable to walk also means it
      cannot be kited or run off, so it is landed *inside* the window at a distance and
      announced (`waves.arrival: 'inSight'`), which is the one exception to arriving off
      the edge of the glass. "35 hull" became 12, same rescaling as every other kind.
- [x] Release.

### Milestone 4: upgrades
- [x] XP curve from 3.6, level-up pause, and the three-card choice screen.
- [x] Upgrade definitions as data. Stat upgrades first.
- [x] Each behaviour upgrade from 3.5, one per session, each with a test of its logic.
      (All nine are in, and each has its own module and its own test file: Ricochet, Pierce, Split
      shot (0.4.1-0.4.3), Burn 0.4.10, Chill 0.4.11, Leech 0.4.12, Overcharge 0.4.13, Afterimage
      0.4.14 and Magnetar 0.4.15. Of the five secondary systems of 3.2, Orbitals and Nova went in as
      upgrade lines in 0.4.4 and 0.4.5, Mines in 0.4.16, Tether in 0.4.17 and Turret in 0.4.18, which
      is the last of the five secondary systems of 3.2.)
- [x] Each secondary system from 3.2, one per session.
      (All five are in as their own lines with their own tests: Orbitals 0.4.4, Nova 0.4.5,
      Mines 0.4.16, Tether 0.4.17 and Turret 0.4.18 - "a stationary turret is placed every 12 s and
      lasts 10 s", which went in as a gun planted across the road the ship is travelling down, so that
      the two lines that own the arena floor own opposite halves of it: mines arm where you have been
      and turrets arm where you are going.)
- [x] Card offer weighting, reroll, and banish.
      (The weighting was already in - `BALANCE.cards.bias` favours the lines a run already
      has, and the deal never lets a table go without one line the run has never taken. The
      two asks went in as `rerollOffer` and `banishOffer`: a reroll deals the table again
      from everything that is *not* already face up, a banish takes a line out of the run's
      deck for good and fills its slot, and neither spends the level, which is still paid by
      taking a card. A run is granted one of each (`BALANCE.cards.rerolls`, `.banishes`),
      spent with R and Shift + a card's number or with the two chips under the cards, and an
      ask that could buy nothing is refused and kept. The hangar of 3.7 sells more of both.)
- [x] Synergies, with their special card frame.
      (The first one is in: **Thermal shock** - Burn 3 + Chill 3, and a body that comes apart both
      alight and frozen takes the room around it with it (`game/shock.js`, `BALANCE.upgrades.thermalShock`).
      A synergy is a fifth kind of card, not a line: one rank, never drawn out of the deck, dealt only
      to a run that has earned it (`needs` in its balance entry, `readySynergies` in `game/upgrades.js`),
      never banishable, and worth a whole `+5.9%` of a run's damage at weight 4. On a body that wore
      both parents it pays one ending and not two: the detonation stands in for the fire's jump and for
      the shatter, and the corpse's fire is spent inside the blast. The special frame is in `render/cards.js`:
      the flame as the card's outside edge, a line of rime just inside it, a SYNERGY plate where a line's
      banish tab would be, and the two parents named where a line's rank pips are - both parents' colours
      and no new hue and no new sprite, because the glow cache had no room for one.) (The frame and the first of the six are in -
      `game/shock.js`, and the table above says which four are left and what each is waiting for.)
- [x] Owned-upgrade icons on the HUD.
      (The rail: one row per line the run has taken, down the left edge, in the deck's own order,
      wearing the mark the card sold it in with one pip per rank - `render/hud.js`. The icon shapes
      and tints moved out of `render/cards.js` into `render/icons.js` so the rack and the rail name
      the same thing with the same picture, and a line's own module now answers how near its next
      beat is (`dueOf` in `game/nova.js`, `game/mines.js`, `game/turret.js`), which the three lines
      the arena cannot show - a nova front already in the air, mines dropped behind the ship, the
      gap after the last crew - wear an arc over. Rows shrink with a short window and the rail wraps
      into another column rather than cut a build short. `test/build-rail.test.mjs` owns it, and the
      art files now measure the arena with the interface subtracted (`tools/headless/frame-cost.js`),
      because a frame costs a mark for every line a run owns.)
- [x] Release.
      (Shipped as 0.4.0 through 0.4.21 - the tick was left behind at the time.)

### Milestone 5: weapons and ships
- [x] Weapon definitions as data; the five primaries from 3.2, one per session.
      (Done. The data half has been true since 0.3.5: `BALANCE.weapons` is the whole of a gun and
      `game/weapons.js` reads it, so the title screen and the tools grow by themselves when a primary
      lands. All five are in now - Pulse and Scatter (0.3.5), Arc (0.4.7), Lance (0.5.0) and Swarm
      (0.5.1), each with its own test file and its own module wherever it needed one. Three of them
      are not a fan of shots at all: the arc finds its own bodies (game/arc.js), the lance lays down a
      line (game/lance.js) and the Swarm's shots steer and go off where they land (game/missiles.js).
      `tools/power-ladder.js --weapon` and `tools/gun-clock.js` are the two instruments a new row is
      priced on, and `test/weapons.test.mjs` asks each row for the numbers its own kind of pull needs.)
- [x] Ships with different hull, speed, weapon, and drawn shape.
      (Done in 0.5.2. `BALANCE.ships` and `game/ships.js` hold what a ship is - hull, top
      speed, how long its dash takes to come back, the primary it brings, any upgrade rank
      it arrives with, and the silhouette `render/shapes.js` draws it as - and the title
      screen's rack is the five ships of 3.7: WISP - PULSE, BULWARK - SCATTER, VOLT - ARC,
      NEEDLE - LANCE, BROOD - SWARM, in the primaries' own order so a number key still means
      the gun it always meant. A ship is the body and the gun in one pick, which is what keeps
      it five combinations to balance rather than twenty-five, and what lets the ship pick
      replace the gun pick without taking one thing off the title screen. The hitbox and the
      drawn radius are deliberately *not* ship numbers: every ship is hurt by the same 6 px
      core and drawn at the same scale, so the five read differently without one of them being
      a bigger target than another.)
- [x] Release.
      (0.5.2 - the five ships, and with them milestone 5.)

### Milestone 6: bosses
- [x] Boss framework: phases, hull bar, intro warning, spawn pause, arena lock.
      (`game/bosses.js` owns the five duties and `game/field.js` owns the box the duel is fought
      inside. A boss is an enemy - same `makeEnemy` through `opts.kind`, same `damageEnemy`, same
      `killEnemy` - so nothing in the game has to remember to shoot it. The schedule is
      `BALANCE.bosses.schedule` read off the run's clock; the warning is a siren and a name on the
      glass for `bosses.warn`; the director holds while `world.boss` is anything at all; the cage
      closes when it arrives and opens the instant it stops existing; three phases at
      `bosses.atHull` each with a flare, a moment of immunity and a volley dropped.
      `test/bosses.test.mjs`, `test/warden.test.mjs`, `test/boss-art.test.mjs`, and
      `tools/simulate.js --at <seconds>` to measure a run that starts at five minutes.)
- [x] The Warden, one phase per session.
      (Shipped, all three. Phase 1 is the whole attack in miniature: a ring that rides, stops
      dead, shows its spokes and fires down them. Phase 2 throws a ring of shots with a door in it
      between the spoke volleys, lit as a wedge for `bullets.windup` before it leaves, opened on
      the ship's own bearing and then held - two beats taking one another's turns, so one rhythm
      holds two things to read. Phase 3 prices both harder and adds the third beat: a call of
      darters out of its own hoop, telegraphed as marks on the rim at the exact bearings and size
      of the bodies that come out of them, on the far side of the ring from the ship, and made
      only when nothing is left of the last call - so the summons are a beat the ring borrows and
      not a third clock it keeps. `test/warden.test.mjs` owns all of it, and
      `test/bosses.test.mjs` holds every beat of every phase to `telegraphMin`.)
- [x] The Hive, one phase per session.
      (All three, and the three permissions the first two cost the framework: a row names its
      `rhythm` (`ring` for the Warden, `mass` for this one), a boss may walk, and a boss may be
      made of bodies. The Hive is a core with six rooted hex cells round it, and its one beat is an
      opening - a share of the cells that are still standing light for `windup`, then each of them
      lets out a pack of swarmlings out of the side facing away from the core. Breaking a cell
      takes a share of the hull off the bar, costs the hive a mouth, and pays its own score and
      shards, which is the whole of the reason the honeycomb is there. The third phase breaks it
      into three smaller hives: the flare is the coming apart, and what stands up in its place are
      three bodies each with a honeycomb of its own, each told a side of the ship to keep, sharing
      the hull the fight has left so that the bar does not move across the split and one hull bar
      is still one fight (`split` on the third phase of `bosses.hive`, game/bosses.js
      `spendSplit`). Not shipped from 3.4's Hive row: phase 2's spiral bullet pattern - the second
      phase is the brood priced hotter and turned faster instead, and the hive has no gun. Either
      a session gives it one or that half line becomes [skipped] with a reason.
      `test/hive.test.mjs` and the mass tests of `test/boss-art.test.mjs` own all of it.)
- [x] The Eclipse, one phase per session, including the darkness effect.
      (Shipped: the arrival, the drag, the shell, the dark, and the blades - three phases, one bar,
      one flare each, PLAN's phase-2 darkness, and PLAN's phase-3 sweeping arms. It asked the
      framework for one new permission and one new rhythm: **a fight may move the ship**.
      A phase row may carry `pull`, spent once per step along the line from the ship to whichever of
      the fight's bodies is standing, as a *place* the ship is taken to and not as a force on its
      engines (game/player.js `dragShip`) - the engines are steered back to the controls every step
      and would veto a force, which is not the bargain a dark sun offers. It stops at the rim of the
      body that hurts on contact, so it can never feed the ship into the fight, and it is off through
      a phase flare. The rhythm is `sun`: it turns on the spot like the ring *and* holds a band like
      the mass, which is why it is a third rhythm; and it is the first boss whose one beat is not
      alternated with another, so a beat a phase never wrote is now never taken (game/bosses.js
      `alternateBeats`). The beat is a shell of shots out of the rim with the Warden's own door, held
      open on your bearing - and because the drag points at the body it can only ever carry you down
      the door you were shown, never out of it. And phase 2 puts the arena under: a phase row may
      carry a `dark` ask and the framework owns the ramp to it, so the night arrives *through* the
      flare that opens the phase and walks back into the light by itself the moment nothing asks for
      it - there is no reset to forget (game/bosses.js `stepDarkness`, `world.darkness`). It is a
      **veil** and not a dimming (render/darkness.js): the room is covered up and what is left are the
      holes cut in the covering by what is shining - the ship, every shot in the air at its own
      reach, the fight's own bodies, and the door a shell is being promised through, which is let out
      of the same wedge its light is drawn from or the dark would be eating a promise. The pass is
      paint the simulation describes and never obeys: nothing in game/ reads `darkness` back, and
      every fingerprint of every run is unchanged by it. And the last phase lifts an arm: a beat may
      now be a **sweep** (`sweep`, game/bosses.js `showArms`), a fan of blades shown as the whole of
      the way each blade travels and then let go of, after which they are the world's business and not
      the fight's - one pool of their own (game/arms.js), turning, paying out a hull, still sweeping
      after the body that loosed them has gone down. A beat's harm that *moves* is the one exception to
      "a boss stands still while it shows", and it gets round the rule the way every other promise
      here does: the fan is the harm, edge for edge, and the frame and the night cut it out of the same
      question (render/arms.js), so the dark this fight brings cannot eat it. And PLAN's "bullet walls
      with moving gaps" is a **walking door** (`gapWalk`, `gapSettle` on the third phase's shell): the
      door is opened on the ship's own bearing as ever, then travels 1.2 rad over the wind-up and
      stands still for the last 0.26 s of it before the wall is thrown round the place it stopped, so
      the harm never moves and only the promise does - and the whole route is lit from the first step
      of the wind-up (render/entities.js `doorWedge` answers the route and `doorNow` the door, and the
      night leaves both out) for the same reason a fan is lit end to end. It alternates direction on
      the count of shells thrown, which is a rhythm and not a roll, and only the last phase has it.
      `test/eclipse.test.mjs`,
      `test/darkness.test.mjs`, `test/darkness-art.test.mjs`, `test/arms.test.mjs`,
      `test/arms-art.test.mjs` and the sun tests of `test/boss-art.test.mjs` own what is here.)
- [x] Victory screen and the endless mode that follows.
      (Shipped in two halves. **The win**: an ending that is not a pause - the arena stops, the fight's
      own going-down is heard over a still room for `victory.hush`, and a mint-and-gold card arrives
      late saying ARENA CLEARED, the fights it took, the score and the build; `world.overTimer` is one
      clock behind both the card going up and the keys answering it, and the keys answer to nothing at
      all for the first five seconds, because a card that can be clicked away before it has been read
      has not been shown (game/run.js `winRun`, `victoryCardIsUp`, `victoryCardIsAnswerable`; it is
      the last fight on the schedule coming down that wins the run, game/bosses.js, so adding a fourth
      boss moves the win and nothing else has to be told). **Endless**: that card is a door *into* the
      run - the same key that would have begun a new one unwinds this one back into `PLAY` with
      everything it earned (`continueRun`), and the schedule stays spent, so from there the wave
      director is all there is to fight. And it scales, which is the rest of the sentence: every
      ceiling the schedule spends in its first three minutes is behind the run now, so a **second
      clock**, counted from the hand-back and not from the start of the run, keeps a body's hull and
      the crowd's budget growing for as long as the run lasts, and lifts the ceiling on how many
      bodies may stand at once with them (game/endless.js, `BALANCE.endless.growth`). Two of the four
      are uncapped on purpose - hull and crowd are what end an endless run - and two have walls:
      speed stops where the fastest kind has outrun what a ship can be asked to dodge, and the body
      count stops where the frame budget says to stop. `tools/endless-gauge.js` prints the curve and
      then plays a fully-built run into it and waits: at these numbers every run it has buried went
      down, twenty maxed builds between 14 and 33 minutes past the win (median 22m), nearly each of
      them with the crowd standing at the wall, and a build that never went deeper than two ranks a
      line goes under in 6 to 16. The glass says where the run is: `ENDLESS +7m` beside the clock, and `ENDLESS FOR
      7m12s` on the card that finally says where it ended. `test/endless-growth.test.mjs`,
      `test/endless.test.mjs` and `test/victory-card.test.mjs` own all of it.)
- [x] Release. (0.6.0 - 0.6.12: three fights, their telegraphs and their doors, the night, the win, and the endless
      stretch that follows it.)

### Milestone 7: sound
- [x] Audio engine: context start on first input, master compressor, music and effects buses.
      (The compressor was already in - `buildMaster` in `audio/engine.js` runs the master bus through
      one and falls back to a bare gain on a browser that has no `createDynamicsCompressor`. Now the
      two buses too: effects and music each connect to a gain of their own hanging upstream of the
      master, so mute is still the one value that goes quiet whatever is scheduled, the effects' own
      loudness numbers (audio/mix.js) are repriced by nothing, and the music can be balanced against
      the fight without touching a voice of it. The effects bus sits at 1 for exactly that reason;
      the music bus at half, which puts the heaviest bar the sequencer can write at a tenth of full
      scale. `test/mix.test.mjs` owns the graph, including the machine that has no compressor.)
- [x] Effects for shots, hits, explosions, pickups, level-up, dash, player hit, UI.
      (Every one of those already had a voice - one row per gun, one per kind's going-down, a chime
      for a level, a thud for being hurt - and three of them were not what their name said. **A hit
      is now the body's own note**: twice the radius and an octave down, which is the one mapping
      that stays musical over bodies from 7 px to 60 (a swarmling takes a shot at 617 Hz, a drifter
      at 288, a tank at 166, a boss's framework at the floor of the band, clamped so a nonsense body
      still ticks and does not whistle), where the whole crowd used to share one 300-360 Hz click.
      **A pickup rises with a streak** (PLAN's own words): each shard that lands inside 0.15 s of
      the last lifts the note one semitone, to one octave over the plain note, and the note comes
      home when the loot stops - so a kill's handful is a little run up the scale and a stroll
      between kills is the plain note again. The streak is timed and not counted
      (`world.shardStreak`), because a counter would sit at the top of its range by the second
      minute and stop saying anything, and the ping's old 270 Hz of jitter - twice the whole climb -
      is 12 Hz now so what is heard is the climb (both numbers measured over six bot runs, NOTES 70).
      And **the interface finally answers**: `BALANCE.ui` has six ticks - a ship picked, a run
      launched, a card taken, the table dealt again, a line cut out of the run for good, and a run's
      card landing - plus one for the mute switch coming back, because going quiet is already its own
      answer. Those are the only sounds in the game the simulation did not ask for: a screen goes up
      on a frame and not on a step and `game/` may not know audio exists, so `main.js` and
      `ui/screens.js` go to `audio/sfx.js` `uiTick` directly and the cue queue stays the run's only
      door. Every tick answers a press that was *taken*; a key the game refused is silent, so the
      sound never lies about what a key did. `test/pitch.test.mjs` owns the two pitch stories at the
      cue queue (nine bodies, nine notes, the ceiling is an octave, the row goes cold) and
      `test/ui-sound.test.mjs` walks the interface in order and reads back the note each press was
      answered with - the fake audio device logs a voice's pitch now, which is how a test can tell a
      tick from a thud.)
- [x] Voice limiting.
      (`audio/mix.js`: the master bus is allowed `MIX.headroom` worth of sounding voice volume,
      priced in each cue's own `vol`, and a voice pays for as long as it can be heard - so a sky
      of hit ticks is deep and a sky of wrecks fills in four, which is the difference PLAN asked
      for between "how many sounds" and how much sound. A frame's cues are looked at all together
      and spent loudest first, so the bomber goes off and the thirtieth shard ping does not, and a
      chime is never turned away because a chime is the run talking and not another tick. A real
      three-minute run now peaks at 16 sounds in a frame instead of 21 and spends 14% less overall;
      `test/mix.test.mjs` owns all of it, including the machine with no compressor.)
- [x] The step sequencer and the base music pattern.
      (`audio/music.js`: a 16th-note grid at 110 BPM in A natural minor - Am F C G, one chord to a
      bar, four bars to a loop - with three synthesised layers over it: a detuned two-oscillator
      pad that owns the title, a sawtooth bass walking to the fifth and the octave, and a square
      chip arpeggio two octaves up. The frame loop winds it (main.js, next to the cue drain) and
      the schedule belongs to the audio clock, half a second ahead of it: a frame that arrives late
      finds the music already queued, and a clock that ran *past* the music - a backgrounded tab,
      a card left up, the hush, the death - is re-anchored and starts again from the top of the
      progression instead of dumping the past on the present. The state says which layers are on
      (the run paused for its cards keeps its music; the win's hush and the death's card are silent
      on purpose); the music is deliberately outside the voice budget - a sequencer knows what it
      will play, and even its loudest bar only peaks at two-fifths of what a full sky of effects is
      allowed once its bus has taken its half. Drums come in with the intensity item, since they
      enter *after* 2:00. `test/music.test.mjs`
      owns all of it - the clock, the density, the clean silences, and the no-chase rule.)
- [x] Intensity layers, boss music, low-hull variation.
      (`audio/music.js`: the sequencer's layers are now *patterns* - whole sets of parts, not
      switches - and `patternFor(world)` picks one from what the run says about itself. Five of
      them: the title's pad; the run's bass and arpeggio; **`driving`**, which is that same
      groove with a drum kit laid on it and is what a run gets from 2:00 (PLAN's own threshold,
      read off `world.elapsed`, measured as the kit appearing and nothing else changing - the
      groove under it voices the same notes either way); **`boss`**, which speeds the whole grid
      up by a third (166 BPM feel, chord changes included, because a "faster pattern" that only
      speeds one layer up is a stutter), writes sixteenths where the run writes eighths, doubles
      the detune on its pad and voices that pad with the scale's second rubbing on the root -
      the sharpest rub the key can ask for without leaving it; and **`last`**, the stripped one
      at one hull left, which is a long low drone, one high note to a bar and a heartbeat at
      about resting rate - no groove, no kit, no arpeggio. The last hull outranks a boss being
      in the arena, deliberately: taking the groove away lands harder than adding to it. Measured
      through the fake audio device, notes per second of run: 8.9 in a run, 12.5 driving, 27.4
      through a fight, 5.1 on one hull - and the grid itself measured at 9.8 steps a second
      under a boss against 7.3 everywhere else. The music now keeps its own books to prove it:
      the ledger counts drum voices and the seconds spent in each pattern, which is the line
      `tools/simulate.js --audio` prints as the run's intensity curve (`run 2m02s, driving
      3m05s, boss 4m54s`). And because the sequencer is deliberately outside the voice budget,
      its loudness is metered instead: `patternPeak` lays a pattern's bar out on its own grid,
      envelopes and all, and answers its loudest instant - title 0.18, run 0.36, driving 0.45,
      boss 0.50, last 0.33, with `MUSIC.peakLoad` at 0.5 and a test refusing any pattern over
      it, plus one that proves the meter still reads the tables it claims to. Drums are the
      noise buffer and a falling triangle for the kick, so nothing about them is a sample.)
- [x] Volume settings and mute.
      (Two sliders, one per bus, and the mute above them (`audio/engine.js`): 10 positions each,
      the top one being exactly the shipped mix - 1 on the effects bus, 0.5 on the music's - so
      the sliders can only ever take loudness away and cannot un-measure the game. A step is
      **2 dB**, not a twentieth of the gain: `levelGain` is one exponential curve over a 20 dB
      span, so ten presses cover the range in ten equal-sounding steps and 0 is a hard zero
      rather than a very quiet something (a linear slider spends half its presses on the loudest
      third of the range). Keys, not faders, until milestone 9's settings page: `[`/`]` for the
      music, `-`/`=` for the sounds, one step per press with auto-repeat ignored, and a press at
      the end of the travel refused in silence like every other refused press. **A press is
      answered on the bus it changed** - the sounds slider ticks through the sounds bus
      (`BALANCE.ui`'s new `up`/`down`, rising and falling like every other tick) and the music
      slider plays one A through the music bus (`auditionMusic`, only when there is a pattern to
      sit under, so the death's card stays honest), which means the answer is made of the very
      thing that moved. The mute is untouched by all of it: it is the master gain, upstream of
      which both buses hang, so it is still the one value that goes quiet whatever is scheduled,
      and the music's muffle sits downstream of the music bus and is repriced by nothing. Bus
      gains glide over 15 ms so a step cannot click a pad that is mid-chord. And because a key
      that changes something invisible is a key that might not have been pressed, the mixer is
      painted on the glass for a moment and a half after any of it (new `render/volume.js`, drawn
      over everything including the cards): both rows, which one moved, the keys, and `MUTED`
      while the master is shut - the readout computes its own layout in `panelLayout` so a test
      can measure it without pixels. The title's control list says the keys exist.
      `test/volume.test.mjs`, 21 tests: the shipped mix at the top of both, the graph built at
      wherever the sliders stand, the equal-dB curve, one bus per slider, the clamps, the refused
      press being silent *and* dark, mute above the sliders, every pitch each key answers with,
      the audition staying out of the sequencer's ledger, the readout answering over the cards
      and over the death's card and fitting its own plate. `STARFALL.stats()` reports the two
      levels and the mute, and the reference run still traces byte for byte the same game.)
- [x] Release. (0.7.4, which is the whole of milestone 7: the sound has a body, a vocabulary, an
      intensity ladder of its own, and now a player with a say in how loud each half of it is.)

### Milestone 8: between runs
- [x] The save module: versioned, validated on load, falls back to a fresh save if corrupt. With
      tests. (Done: one document under `starfall.save`, holding the best score and the two volume
      sliders with the mute. A document from a newer build is read and never overwritten, and the
      older releases' plain `starfall.best` key is read on load and mirrored on write for as long
      as the menu offers those versions.)
- [x] Stardust rewards and the hangar screen. (Done: a run pays stardust when it ends - 1 per 100
      score, 100 per fight the schedule sent that came down, 500 for walking the schedule out - and
      the purse lives in the save document. The hangar is an overlay over the title and over the
      death's card, opened with H: the rack with each ship's hull, speed, dash and gun, the purse,
      and the number keys that pick. Ship unlocks and the perks that spend the purse are the next
      item; they land in this screen.)
- [x] Ship unlocks and permanent perks. (**Ships:** four of the five are behind a price now -
      250 / 700 / 1,300 / 2,200 of stardust, the Wisp free - and what the purse has bought is
      remembered in the save document, so the next visit starts owning them. The rack dims a ship you
      have not bought, prints its price and the key that pays it (`SHIFT` with its number), and a
      number for a locked ship puts the hangar up instead of doing nothing. **Perks:** four of the
      six this plan listed, 5 ranks each on a rising ladder, bought the same way with the keys after
      the ships' (6-9): plating on the starting hull, a stardust gain, one reroll per run, one card
      banish per run - each one at the gate it buys (game/perks.js), and the whole ledger remembered
      in the save. The two left out are a starting shield (a pip that cannot be spent, against hull
      that can) and a level of head start (a build somebody else played); the reasons are in
      game/perks.js's header and NOTES, and the ladder can gain rows later.)
- [x] The codex. (Done: `C` puts it up - the same kind of overlay the hangar is, over the title and
      over the death's card, and never both at once. Three panels of rows: HOSTS (every kind in
      game/kinds.js, then every fight on the schedule, each named and said in one line), CARD LINES
      and SYNERGIES, all of them said in the card's own words, so nothing is described twice. What has
      been met is lit and what has not keeps its row and says `UNKNOWN`; the panel opens with `MET n
      OF 30`, and an ending whose run discovered something says how much on its card.
      **Met** means: the run's tally saw a body of that kind arrive, a fight's schedule entry was
      spent or that fight was standing when the run stopped, and a card was taken - all of it read
      from a run that has stopped, so none of it is in the step (game/codex.js). Remembered in the
      save document (`codex.hosts`, `codex.lines`) like the purse and the ships.)
- [x] Achievements, with a small toast when earned. (Done: thirty of them, each one sentence about a
      single run and each paying stardust once, the first time this save's tally passes its rule - and
      the purse's total says what the awards paid beside what the runs did. The whole table is
      **readable on the back of the hangar**, a third rack beside the ships and the
      perks, in the one place stardust is already said: the purse above and the thirty ways it was
      earned under it, a won row lit and needing no number, an unwon one dim and saying what it still
      pays. Its heading says `AWARDS 7 OF 30`, the same number the title says, painted from the same
      ids (ui/screens.js `showAwards`). Not a fifth codex rack: an award is stardust and not a thing a
      save met, the codex's `MET n OF 30` would otherwise have started meaning two things, and four
      racks is as tall a panel as a short window has. The rows quote the table - name, sentence, price
      - so the rack, the plate and the card cannot disagree (game/awards.js). Earned ones are
      remembered in the save (`awards.won`); the live ones are announced on the glass by a plate that
      falls in, holds and fades (render/toast.js), with the sound the codex opening uses. A rule is
      read off the run's tally and the schedule at the end of a step, never in the middle of one
      (game/awards.js), so a player who has already seen an award is not told twice and an old save
      starts clean.)
- [x] Run history: the last 20 runs with their seed, ship, time, and score. (Done: the codex's fourth
      rack, `PAST RUNS`, read with `C` and painted at boot and at every ending like the three panels
      beside it. It is not a fifth screen on a fifth key and not a row in the hangar: a run is a thing
      this save has done, which is the codex's subject, and a row with no key and no price has nothing
      to do among rows that can be bought - the same argument that put the codex on its own key. A row
      reads `SEED 41832`, then `WISP · 12m04s · 18,300 · CLEARED`: the seed first, because that is
      how a run is asked for again (`?seed=`), then the four facts - and a fifth the plan did not ask
      for and the row needs, whether that run cleared the schedule, because a cleared run and a wreck
      that both scored 18,300 are not the same memory.
      One row per run and not one per ending (game/history.js): a run that was won, handed back and
      finally buried rewrites the row it wrote at the win rather than adding a second one, so the log
      says how the run ended and not how many times it stopped; nothing is deduped, so the same seed
      flown twice is two rows, and the order is newest first because that is the information. Stored
      in the save document as `runs.log` - which needed a new kind in the store, a list of small
      *records*, judged whole rather than field by field and never reordered, unlike the sets and the
      tally it sits beside (core/save.js `records`). The visit reads at most what this build keeps
      (BALANCE.history), so a log left by a build that kept more is read as this one's log.)
- [x] Release. (0.8.7, which closes this milestone: the awards table became readable on the back of the
      hangar, which was the one part of it nobody could look at.)

### Milestone 9: interface and access
- [x] Animated title screen and logo. (`render/logo.js` draws STARFALL as neon tubes: an alphabet of
      six angular letters, each one a few straight lengths stroked three times from a wide halo to a
      hot core, and no font anywhere in it. The title arrives by writing itself - a pen lights a
      letter every 0.09 s, then the rule under the word shoots out from the middle - and the words
      below it rise in after it (index.html `.rise`, a quarter of a second each, which is section 4's
      rule for a screen changing). Then it never quite sits still: the word breathes, a shine travels
      along it, and a star falls past - tilted the way the sky's own drift falls - every seven
      seconds, lighting the letters as it passes. *Where* it sits is the DOM's answer and not the
      canvas's: `#logoBox` is an empty heading inside the flex-centred column and main.js measures it
      at boot and on every resize, because the canvas cannot ask what flexbox did. Its size comes from
      that box too, bounded by it rather than read off it, so a page that measured nothing cannot get a
      windowful of letters by accident. `prefers-reduced-motion` is read twice - the CSS stops its
      fades and the canvas puts the mark up already lit and holds it there - and the starfield and the
      attract crowd were already live behind the title.)
- [x] Pause screen with stats. (`Esc` or `P` holds a flying run where it stands and puts up a panel of
      its own, the third of them: the run's numbers on one rack - ship and gun, level, hull, kills,
      shards, wave, fights, what the run is worth into the purse, best, seed - and what it is built
      from on the other, one row per line taken in the cards' own order quoting the card's own words,
      with the lines the run cut out of its own deck after them, dim. `G` - offered on that panel and
      answered nowhere else, because it is the one press that costs a run - gives the run up: banked
      like any death, and up comes the same card. The world keeps a flag and not a sixth STATE
      (game/run.js `pauseRun`), because a held run is still the run it was and simply not being
      stepped; the window losing focus holds it the same way, silently, which is PLAN section 6's rule
      arriving late. The camera keeps its lean, a dash asked for during a pause is spent and not kept,
      and no other key changes meaning because the panel is up - except `O`, which is the settings and
      takes the pause down with it.)
- [x] Full game over summary. (The card already said score, clock, level, kills, shards, the fights,
      stardust, awards and build, and had never said the one thing a death is asked about: *what took
      the run down*. `game/tally.js` has kept that since the tally was built (`body:tank`,
      `shot:spitter`, `beam:sniper`, `arm:eclipse`, `blast`, and `blast:pulsar` since the PULSAR made
      its circle worth naming) and only the balance tables ever read it back. `causeWords` names a body
      by its codex name (`A TANK`) and gives a shot, a beam and a blade to whoever loosed one
      (`A SPITTER'S SHOT`, `THE ECLIPSE'S BLADE`) - by then the thing that fired it may be a wreck -
      and a run given up, which has no cause on the sheet because there was none, is `RUN GIVEN UP`
      rather than a blank line. The card prints that under its own heading and
      `hullLedger` costs every hull the run lost under that, costliest first. Which rows are kept is
      the interesting part: a wreck's headline has just named what took the last hull, so a one-hull
      run has nothing left for a rack to say and the rack hides itself; a win has no such headline -
      nothing took it down - so it says every hull it spent, down to a single one, and so does a
      give-up, whose headline is about the giving-up and not a body. The names come out of the codex's
      own table (`hostName`), so the card and the codex cannot call one body two things, and a label
      from a build this one has never met is named by what it was rather than breaking the card. "The
      best of each" is read as the three numbers the save actually keeps a best of - best score on its
      own line, the purse and the award count beside it - because nothing else in the game is
      remembered well enough to be compared against.)
- [x] Settings screen with everything from section 6. (`O` puts up the fourth panel - `O` because `S`,
      the first letter of the word, is the ship's own down key and a key that moves the ship must never
      move anything else - over the title, over the death's card, or over a run that is being held, and
      nowhere else: over a flying run it would be a pause the run never agreed to. Seven rows, and the
      panel keeps none of them: four come out of `game/settings.js` (screen shake, hit flash, score
      numbers, particles) and three out of the mixer (music, sounds, mute), each row printing what its
      owner says it is, what it is set to and one plain line on what it does. `↑ ↓` put the cursor on a
      row, `← →` step it, and there are no numbers on the rows because a number means the ship it means
      everywhere else - so the launch key and the ship numbers are simply refused while it is up. Three
      promises hold it together. **The last step of every row is the game as it shipped**, so a fresh
      visit cannot be the first time the game looked wrong, and `test/settings.test.mjs` says so without
      naming a number. **Nothing here can move a run**: the cosmetics draw from their own number stream
      (`core/rng.js` `fx`), the shake moves the window and not the camera's own follow, particles are
      thinned by a *stride* rather than a probability so a spray keeps the sparks it keeps, and the
      flash is a share of a bloom - and the test plays one seed twice, once with every row at the top
      of its travel and once with every row at the bottom, and asks for the same score, the same kills,
      the same levels and the same ship at every half second. **A row is the one description of itself**,
      so the panel cannot offer a step the game has not implemented and the save cannot hold a step
      nobody ever showed; choices are stored by *name* in the save's new `view` section, which means a
      step this build has never heard of is no setting at all and the row ships. `prefers-reduced-motion`
      is the one default that is not the shipped one - a first visit on a machine that asked for calm
      gets the window held still - and it is a default and not an order, so a save that has already got a
      shake in it outvotes it. What the row called *flash* took is the white bloom on a hurt body, and
      deliberately not a boss's phase flare or the hull bar's white breath: both are news, and a setting
      that takes news away is not an accessibility setting. Closing the panel over a held run puts the
      pause back up, because opening it never let the run go.)
- [x] An auto-fire toggle and an auto-aim toggle (section 6, and nothing in the milestone list asked
      for them): the game is supposed to be playable with one hand or keyboard only, and today it is
      not - aiming is the mouse and there is no way to stop holding the trigger. (`game/assists.js`, the
      last two rows of the settings panel: AUTO-FIRE holds the trigger and AUTO-AIM points the gun, so
      with both on WASD is a whole set of controls. They ship off, which is the game as it was built and
      balanced, and they are stored as two flags in the save's new `assists` section - a switch has two
      places and nothing in between them, and a value that is not yes or no is no value at all. They are
      the two rows on that panel that *can* change a run, which is why they sit past the end of the walk
      and why `test/settings.test.mjs`'s "nothing here can move a run" promise does not cover them: a
      wander with the arrow keys should not quietly take the trigger out of the player's hand. Auto-fire
      is written into the same input descriptor the hand writes into, so an auto-fired shot and a shot
      the player fired are one and the same shot - the test plays one seed twice, once with the left
      button held and once with the switch on, and asks for the same shots on the same steps. Auto-aim
      takes aim inside the step and not in the frame loop, because a frame owes a different number of
      steps on a different display and one step gets exactly one aim; it picks the nearest body a shot
      can actually hurt (`hp > 0`, not `immune`, the same question `damageEnemy` asks) and *keeps* it until
      the nearest one is forty per cent further out, because a nose that snaps between two bodies trading
      the lead every few steps sprays shots between them and kills neither. Nothing to aim at leaves the
      nose where the hand left it: the switch does not make a target out of empty sky. The body held is
      `world.aimLock`, derived state like the grid and the packs - it goes with the crowd, with the run,
      and with the switch that asked for it.)
- [x] Key rebinding. (**Thirteen controls** on a rack of their own one press inside the settings panel:
      the four that fly the ship, the dash, the pause, giving the run up, the hangar, the codex, the
      settings, today's arena, the reroll and the mute. `core/keymap.js` is the one table - it answers
      "which key" and "which control", both ways, and it is the only thing the input layer, the page and
      the save ask. `input/keyboard.js` hard-codes nothing but what no panel can offer a row for: the
      launch, the numbers that pick a card or a ship, the two volume pairs, `F3`, the arrows, and `Esc`
      (a key that cancels a rebinding cannot be the key a rebinding takes). **The four arrows are always
      movement as well**, whatever the rows say, because they are the pair a keyboard with no letters to
      spare still has - and no panel can be put up over a run being flown, so a cursor and a ship can
      share them without a key ever meaning two things at once. A row is changed by pressing the key:
      `\u2192` asks the keyboard for one (one listener in front of everything for exactly one keypress,
      and a key that cannot be taken is refused in silence), `\u2190` puts the shipped one back, and a
      key that is already somebody else's trades instead of being stolen. **Nothing is left holding an
      old key**: the title's list, the racks' hints, the two cards, the pause's line and the lesson plate
      in play are all written from the table (`ui/screens.js` `paintKeyWords`, `game/tutorial.js`
      `saysOf`), so a visit that rebound its keys is never handed a manual about somebody else's
      keyboard.)
- [x] Gamepad support. (PLAN section 6's three controls, and deliberately nothing else: **left stick
      to fly, right stick to aim and to fire, a right shoulder to dash**, plus the two presses every
      screen already means - A is the launch key and Start holds the run. `input/gamepad.js` is polled
      once a frame rather than listened for, because `gamepadconnected` says a device arrived and no
      event says a button moved: a pad plugged in mid-visit is flying the ship on the next frame with
      no listener registered and nothing to unsubscribe from when it leaves, and a pad unplugged
      mid-run stops driving it on the next one. **A stick is a direction and not a place on the glass**,
      which is the one thing that stops the pad being just another pointer: the left stick's push goes
      into the same field WASD writes into (a vector of at most 1, remeasured from its own dead zone so
      a lean that has just cleared the line is a nudge and not a lurch), and the right stick's direction
      is turned into an arena point a fixed distance in front of the ship by `main.js` - from the
      *stepped* ship and not the painted one, because the step reads that point too and an interpolated
      ship would put a shiver in the angle every gun is fired along. That stick also owns the nose after
      it has been let go, which is what a pointer cannot do for itself: it has kept the place it was left
      in, so `input/index.js` keeps one variable for "which hand spoke last" and one pointer moved
      since is a hand taking the aim back. Two families of pad answer through the API and the two
      buttons they disagree about - the right trigger and Start - are picked from the axis count, with
      a note on what a pad that fits neither family still gets (both sticks, A, and the right bumper are
      read unconditionally). **What is not bound is a decision**: the cards, the hangar, the codex and
      the settings stay keyboard and mouse racks, because a pad in a browser is never the only device -
      it arrives beside a keyboard and is polled beside it - and a fake cursor on the glass is a whole
      second interface to keep in step for no gain a player could name. Nothing is simulated and nothing
      is remembered: the reference run traces the same bytes with the whole feature in the tree, one of
      the 14 new tests flies a whole run twice - once with no pad and once with a pad lying untouched on
      the desk - and asks for every number to agree, and the only place a pad announces itself is the
      developer's panel, which now has a HANDS row saying `gamepad  none` or the device's own name.)
- [x] Touch support. (PLAN section 6's three halves, split three ways, because each one belongs to a
      different layer. `input/touch.js` knows where a thumb has to land for it to *mean* something and
      keeps the one fact everybody else reads, which is where the thumbs are; the stick is written into
      the same descriptor the keyboard writes into, so a thumb lean and a WASD lean are one lean and
      `game/player.js` cannot tell them apart - a half lean is a half-speed ship and the far end of the
      stick is the ship's own top speed, because `steer` clamps the target speed and a vector of half
      the length is half the ship. The stick is put down wherever the thumb lands rather than painted at
      a fixed spot, because every pair of hands holds a phone differently. And the aiming and the trigger
      are `game/assists.js`, because "point at the nearest body" is a question about the crowd and not
      about the glass, and those two switches were already written. **A thumb is those switches, on** -
      not a force and not a third control: they ship on for a visit that has claimed a control and off
      for one that has not, which is the only way the same two rows keep working as the accessibility
      rows they are, since a thumb run can have the held trigger handed back and a save that has moved a
      row outvotes the thumb in whichever direction it was moved. **What a touch means depends on the
      screen**, and the input layer does not know what screen the game is on, so the wiring answers
      `flying()` for it: while a run is being flown the left half is a stick and the button on the right
      is the dash, and every other touch is the press a click already was - the title launches, a card is
      answered, the wreck's card restarts, and not one screen had to learn the word "finger". A thumb has
      no Esc on it and no gun to fire with, so a tap is allowed back into a held run where a click is
      refused, and the pause rack says which of the two this visit owns (`TAP TO GO BACK TO THE RUN`).
      The button and the ring are painted from the input layer's own numbers (render/touch.js), which is
      the only way the ring an eye sees and a thumb presses are one ring by construction rather than by
      luck, and neither is shown to a visit that never put a thumb on anything. Touch is never simulated:
      `thumb.used` is set when a control *claims* a touch and not when a screen is tapped, so a laptop
      with a touchscreen that caught one accidental brush is not a visit that asked for auto-aim, and the
      reference run traces the same bytes with the whole feature in the tree. The hangar, the codex and
      the settings stay keyboard racks - section 6 asks that screens work with keyboard alone and with a
      gamepad, and 22 tests hold what a thumb was promised: `test/touch.test.mjs` for the driving and
      `test/touch-art.test.mjs` for the picture and for the promise that a mouse visit is untouched.)
- [x] Colour-blind palette. (Two halves, and the measuring came first. **The palette itself was
      measured** (`tools/colour-lab.js`: Oklab, and five eyes each named by the axis it keeps;
      `tools/sights.js`: 19 sights - nine bodies read out of `BALANCE.kinds`, an enemy shot, a beam, a
      blast, a mine, the ship, its shot, a shard at each size, the wall, a boss's cage - each with a
      *meaning*, the form the renderer really draws and a size, plus a promise matrix that says which
      pairs an eye is actually being asked to decide between: only pairs with harm in them, and where the
      shape cannot tell them apart, a full step on every axis the eye keeps. `tools/palette-check.js`
      prints the whole thing and `test/palette-read.test.mjs` holds it, in the same words, off the same
      function. **The shipped palette passed all 84 promised pairs** - so no colour moved, and the two
      thinnest pairs (a shard against an enemy's shot at 1.12, their shot against yours at 1.20) are
      documented rather than painted over: deepening the shot, the obvious candidate, lands it on top of
      the spitter's own body, which the audit catches and a screenshot would not.)
    **The row that came out of it is `MARKS`** - the fifth picture row on the settings panel, `FULL` /
      `FAINT` / `OFF`, shipping at `off` because it is the one row in the game that *adds* something and
      the last step of every row has to be the game as it shipped. On, it punches a dark centre through
      every enemy shot and lights one in every shard: a signature made of light and the lack of it and of
      nothing else, so it cannot undo the one colour rule the game runs on (`a mark is a shade and not a
      colour` is a test), and it is measured at the row's *faintest* step against every promise the
      palette makes - every pair still clears, nothing goes invisible on the sky, and the two thinnest
      pairs go from 1.12 and 1.20 to 1.58 and 1.61 for an eye with no hue at all, and further with the
      full step. Only the two small fast things are marked, because only they are ever mistaken for each
      other: no crowd body, no beam, no wall, and not the ship's own gun (`test/marks-art.test.mjs`,
      painted and counted on the canvas stub, and the ratios pinned out of the renderer's source so the
      audit cannot measure a picture nobody paints). It changes nothing about a run - the same seed
      played with every row at both ends of its travel is the same run, 1970 tests and a reference run
      that traces the same bytes as before it.)
- [x] Release. (**0.9.0 - 0.10.18** is this whole milestone: the title that writes itself, the pause
      and the give-up, the wreck's card that says what took the run down, the settings rack, the two
      assists, the CONTROLS rack, the pad, the thumb, and the palette measured with MARKS laid over it.
      The last release is the shape half of that measurement, which had a bug in it: the audit had
      three bodies sharing one silhouette when `drawEnemy` gives one of them a dart and two of them
      the ship's own shape, so the table is read out of the renderer now and the report says who shares
      a shape and what pays for it. Nothing on the screen moved, and the honest numbers are the reason:
      the two bodies that borrow the ship's silhouette clear a whole step from the ship on every axis
      every eye keeps, which is what says "that one is not you".)

### Milestone 10: balance and polish
- [x] An upgrade that widens the shard magnet (**the owner's request of 2026-10-10**, left in
      `OVERLORDS_REQUESTS`: "an Attractor mod ... increases attraction range allowing you to collect
      faster"). It shipped in 0.10.0 as **ATTRACTOR**, and it turns out to be PLAN 3.5's own
      "Pickup radius" stat line arriving seventeen releases late rather than a new idea: five ranks of
      +25% of `shards.magnetRadius`, so 145 px as the game shipped and 326 px at the fifth rank, read
      where a shard is drawn in (`game/upgrades.js attractorReachOf` at `game/pickups.js`) so a rank
      taken between two frames is felt by every shard already lying on the floor and not only by the
      ones dropped after it. The pull gradient is measured over the reach and not over the table's
      radius, which is the difference between a well that gets wider *and* deeper and one that gets
      stretched thin: the tug at the rim stays `pullFar` and the tug at the hull stays `pullNear`, so a
      shard that used to sit on the rim sits inside the new one and is pulled harder for it. The power
      ladder cannot see a line whose trigger is picking something up, so it was priced on runs
      (`tools/line-ab.js --line attractor --seeds 6 --seconds 600 --stats collected,level`): five free
      ranks are +43.5% of a run's score and +39.7% of its damage against the DAMAGE line's +31.2% and
      +51.5% on the same seeds, and what it really buys is levels - the median run goes from 35 to 58.
      A rank too thin to be felt (5% to 12%) reads *worse* than having no such card at all, because a
      player pays a level for it either way. The owner's name for it was "Speed-dating"; it lands with
      the plain word from their own first line instead.
- [x] The point vacuum (**the owner's request of 2026-10-10, second half of the same note**): "every
      10,000 points scored, every existing point on the screen should auto-stream to the player ship.
      During this 10 second event, play some excited music, inspired by the classical Final Fantasy
      fanfare." Shipped in 0.10.1 as **VACUUM** - `game/vacuum.js`, `BALANCE.vacuum`, and six tests'
      worth of behaviour in `test/vacuum.test.mjs` and `test/vacuum-art.test.mjs`. The two numbers are
      the owner's and neither was touched: every 10,000 points, ten seconds. The four decisions this
      list asked to be written down, and where they landed (all four argued in full in
      `balance.js`'s `vacuum` row):
      **in the arena, not on the screen** - the whole 3000 x 3000 floor, because a shard nobody saw is
      a shard they will swear was there; **a window and not a photograph** - everything that drops
      during the ten seconds is drawn in too, so a kill inside the reward is paid out at once; **a
      shard's own clock keeps running** - nothing is rescued from its expiry, because the farthest
      corner of the arena is a 3.7 s walk at the row's speed and a rule nobody can observe is a rule
      nobody keeps; and **priced like a card, not like a treat** - ten runs of the aware bot either
      side of it reads +13.9% score, +16.5% level and +49.5% shards at the median, which is about half
      of what the DAMAGE line is worth for a level spent on it, and that is what makes it a rhythm and
      not a build. The fanfare is `music.js`'s after all, and it is a *layer swap*: the run keeps its
      tempo, its drums and its chord and the arpeggio's slot is spent on a tune for the ten seconds,
      which is what lets a reward interrupt a boss fight without stopping it - and the four
      `-fanfare` patterns are metered against the same bus ceiling as every other pattern, which is the
      only reason "loud enough to be the reward" is a number and not a hope. The reference run
      (`--seed 20261006 --trace`) is byte-identical to the 0.10.0 one until the frame the first well
      opens on, which is the proof the whole feature is inert until it is earned.
- [x] The release list says how much each release changed (**the owner's request of 2026-10-11**, the
      second one in `OVERLORDS_REQUESTS`, and the note on what shipped is in
      `archive/COMPLETED_OVERLORDS_REQUESTS`). `tools/release-stats.js` counts a release's `added` and
      `removed` lines with `git diff --numstat` from the previous release's tag to this one, over
      `index.html`, `src/`, `tools/` and `test/` and nothing else - the copies under `releases/` are
      copies and the markdown and `loop.log` are the story about the work and not the work - and
      records `logBytes`, how far the session log had got when the release was made, which is what the
      menu turns into a rough token cost per release. `tools/release.sh` stamps all three on the entry
      it has just written, between the entry and the commit, and warns rather than fails if it cannot:
      metadata for a menu is not allowed to lose a release. With no arguments the tool back-filled the
      77 releases already out there from their tags - every one has its two counts (0.10.1 is +934 -35,
      0.0.1 is +1266 -0 from the empty tree) - and left `logBytes` out of the 56 whose own
      `Released v<version>. It is now in the menu.` line the harness elided from the log, because a
      position quoted in a later session or interpolated from timestamps is a number with no fact
      behind it and the menu shows nothing for a missing one. `--check` says which entries are still
      blank; nothing it writes ever overwrites a number that is already there.
- [x] Use the simulation to check the difficulty arc (**built, run, and the answer is that one half
      of PLAN's sentence holds and the other cannot be measured with the players there are** - what
      that asks for is the item under this one). PLAN's two numbers are its own and neither was
      moved: a careless build should usually die between 4:00 and 9:00, and no enemy type should take
      over 40% of the deaths. What had to be built first was a run that does *not* choose wisely:
      every number in NOTES.md is measured with the aware bot and its even spread across the gun
      lines, which is the careful build, so `tools/headless/bot.js` now answers a level-up a second
      way (`PICKS.random`) - one roll of a die over whatever is face up, on a stream of its own
      seeded from the run so a seed is always the same careless build, reached with `--picks
      wise|random` on `tools/simulate.js`. A die and not a hand-written bad picker, because "did not
      look" is what the sentence is about and a die has an average, while a picker written to choose
      badly would be an invention about bad play (the worst card on a table is almost never what a
      person takes). The careful default is untouched and proven so: the reference run
      (`--seed 20261006 --trace`) is byte for byte the run it was. Then the check itself,
      `tools/difficulty-arc.js` - a check and not a report, it exits non-zero so a release could be
      gated on it - which plays a batch and prints a histogram of when each run ended with the band
      marked, what took every last hull, and what every *hull* of the batch went to (game/tally.js
      again, and the wider sample is what tells a finisher from a chipper). "Usually" is at least half
      the batch, with a run that never died in the denominator and not the numerator, which is the
      strict reading; the looser one - of the runs that did die, when did they - is printed under it
      because it says where the arc actually is and not only that it missed. The ceiling needs 20
      deaths to be a share at all: two batches of 24 runs put the same body at 46% of one batch's 13
      deaths and 31% of the other's, so a smaller batch is told it has not measured anything.
      **Measured, aware bot with a die, seeds 1-48, a 15 minute window: 26 of 48 died, the middle one
      at 4m19s, and 11 of the 48 (23%) inside the band - FAIL.** 42% of the deaths themselves were in
      it; the whole of the miss is that 22 runs never died at all. **The ceiling holds: the widest is
      the drifter at 35% of the deaths, then the weaver at 27% and the tank at 15% - PASS** - and on
      the 244 hulls that batch lost the crowd is flatter again (drifter 30%, weaver 27%, tank 14%, the
      untitled blast 11%). **The naive bot with a die, seeds 1-24: 23 of 24 died, the middle one at
      2m47s and exactly one of them in the band - FAIL the other way, too soon** - ceiling PASS
      (drifter 35%), with the spitter's shots taking 49% of 196 hulls while landing 17% of the
      deaths, which is what a chipper looks like and is why both tables are printed. **Read together
      the two players bracket the band and neither sits in it**, and that is the item's real answer:
      what kills a careless person is positioning, which the naive bot has no notion of and the aware
      bot has far too much of - it steps off everything it can see coming, so 22 of 48 careless runs
      were still flying at fifteen minutes and one of them reached level 76. A careless build is not
      too weak so much as a coin toss, and the instrument the 4:00-9:00 sentence needs does not exist
      yet.
- [x] A bot that dodges like a person (**`tools/headless/human.js`: the aware bot's threat reading
      behind a person's hands. `--bot human`, and `tools/skill-ladder.js` reads the whole slope**). The
      aware bot is not a person: it reads every shot, telegraph and bomber circle in the world and steps
      off all of them (`tools/headless/threats.js`), re-deciding every simulation step, which is why
      half a careless batch outlives fifteen minutes and why `4:00-9:00` cannot be answered with it.
      The third policy keeps that reading and adds three human limits, every one of them in `HUMAN` and
      every one the bot's business and not the game's: it **re-decides on a human clock** - a look every
      0.20 s, plus or minus 30%, driving what the last look said in between, which is where "only once it
      is nearer than `SKILL` lets it see" comes from with no blindness invented, because a shot that
      appears just after a look is news for a fifth of a second and by then it has landed; **a quarter
      of its looks are not at the field**, and while they are elsewhere it is flying the ordinary line -
      back off from what is close, drift in towards the middle - rather than standing still; and **the
      hand commits up to 0.22 rad off what the eye saw**. It is a dial first and a number second:
      `RUNGS` patches it into *flustered* and *sharp*, and `tools/skill-ladder.js` plays one careless
      batch at flustered, ordinary, sharp and the aware bot ("program") on the same seeds and prints
      what each rung is worth and what the step between two of them is - PLAN's curve measured at
      several skills instead of two. `tools/difficulty-arc.js` measures with the human by default now,
      because the sentence is about a person and not a program. **Measured (48 seeds, a die for the
      cards, a 15-minute window), both halves of PLAN's sentence still fail and the band fails the other
      way up**: 43 of 48 died, the middle one at 2m33s, 7 of them (15%) inside 4:00-9:00 and 36 of them
      before it - *the batch dies too soon* - while the ceiling passes with the weaver sitting on the
      line and not under it, at exactly 40% of the deaths. What a careless person dies of is the crowd:
      of 217 hulls, weaver 40%, drifter 24%, darter 15%, tank 10%, and only 10% went to anything that
      travels (spitter shots 5%, a blast 4%, one beam 1%). On the same seeds the naive bot middles at
      2m20s and the aware one at 4m19s with 22 of 48 never dying, so the other question this item
      carried has a clean answer for a human hand: **a die-dealt build does not outlast the window** -
      5 of 48 did, against 22 of 48 on perfect hands. And the dial's worth, measured on 16 seeds at the
      middle of deaths: a look every 0.30 s is 103s, every 0.20 s is 153s, every 0.12 s is 164s, while
      attention reads 115s at 0.5, 153s at 0.75 and 161s at 1.0 and the fumble is inside the noise of
      the batch - the reaction clock is the whole of the model, and moving it does not reach the band.
      Tests: 10 in `test/human.test.mjs` (a look holds, the next one comes when the dial says and not on
      the dot, a threat that arrives between two looks is answered at the second one, one look in four
      is elsewhere, the hand is off by the fumble and no further, one seed is one afternoon, and a
      person is hit more than a program and far less than a statue) and 13 in
      `test/skill-ladder.test.mjs`.
- [x] The tuning the third player asks for, which is a design conversation and not a dial. **PLAN's
      `usually` is read on a careless build on a person's hands** - `--bot human --picks random`, the
      default of both `tools/difficulty-arc.js` and `tools/run-shape.js` - and reading it on the aware
      hand is declined, because 42% of that batch's deaths were in the band with 22 of 48 never dying
      at all, which makes the check a formality about a player nobody has. So the sentence stands as
      written, and its two named knobs are both spent, measured. What decided it was seeing the runs
      from the inside rather than only their endings (the new `tools/run-shape.js`; a histogram of
      deaths cannot tell an overrun crowd from a ship that never got strong, and these tables can).
      On 48 seeds the careless batch is not a ramp at all, it is a cliff: at 1m the middle run is
      level 4 with all three hull and 19 bodies on screen, at 2m level 5.5 with two hull, at 3m 20 of
      the 48 are still flying at level 6.5, at 4m it is 12 of 48 at level 12, and by 5m the six that
      are left are level 37 with their hull whole and cannot be killed - the five still flying at
      fourteen minutes are level 65 with 110,991 and three hull to spare. So 36 of 48 are dead before
      the fourth minute and the rest are immortal: nothing about the crowd moves a cliff that sharp,
      and the weaver's 40% is the fastest body in the arena doing what the fastest body does, not a
      kind to be fixed by taking it away. Everything the item named, and five more, measured as the
      middle of the batch's deaths - on seeds 1-24 unless a bullet says 48, where the shipped game
      middles at 2m32s and 2m33s, 7 of 48 in the band, the weaver widest at 40%:
      - the crowd budget, `crowdBase` 18 and `crowdPerMinute` 64 both down a quarter: **2m28s**,
        which is nothing. The budget is the run's income as much as its danger - fewer bodies are
        fewer shards, and the run dies of being poor.
      - the weaver on PLAN's own 4:30: **2m53s on 48 seeds** (3m17s on these 24), the band 15% to
        19%, and the ceiling quiet at last with the darter widest at 38%. Declined anyway, and the
        reason is on the row in `src/game/balance.js` and pinned in `test/waves.test.mjs`: of the runs
        still flying at four minutes the middle one stands at level 5 where it stood at level 12, the
        reference run falls from 75,596 to 57,249 - and that score is what the hangar is priced with -
        while 35 of 48 perfect hands never die where 22 did. The weaver is the cheapest kill in the
        game, so it is what the opening is paid in, and taking it away is "do not make the game easier"
        in disguise.
      - the tank on PLAN's 2:00: **1m43s**, with the weaver taking 54% of the deaths; both clocks
        together **2m11s**. Neither moves. Taxing the weaver instead of scheduling it, `cost` 3 to 5:
        **2m04s**, worse still, because the room a dearer weaver leaves is filled by two drifters.
      - `waves.minDistance` 260 to 400: the numbers did not move at all, so where an arrival lands is
        not a lever (they come in off the window, which is further than either number).
      - a cheaper first card, `progression.base` 90 to 60: **2m22s**. More cards are not more gun.
      - the hull the run starts on, 4 instead of 3: **3m48s with 38% of the batch inside the band** -
        the one dial that reaches, and it is not this item's to spend, because PLAN 3.1 says three
        hulls and the hangar sells that trade for 250 dust as the Bulwark (4 hull for a fifth of the
        speed, "a pip of hull for a fifth of speed"). Measured on the ship and not the dial, the same
        batch on the Bulwark *overshoots the whole window*: 31 of 48 never die, and the middle one of
        them stands at level 9 with all four hull a minute in against the wisp's level 4.
      - and firepower, which is the thing PLAN's own priority order named. Half again the pulse's
        rate, `fireRate` 4.4 to 6.6: the middle of the batch's deaths **does not move at all - 2m36s
        against the shipped 2m33s** - while the runs that never die go from 5 of 48 to 19 of 48. A
        quarter more of the same gun (5.5) middles at 2m06s with 18 never dying and the weaver back at
        50% of the deaths. Power does not buy a careless run time; it converts some of its deaths into
        immortality, sooner.
      - the wave clock, `waves.gap` 0.9-1.4 down to 0.5-0.8, nearly twice the arrivals a minute: the
        middle of a careless batch's deaths **2m13s against the shipped 2m36s**, 45 of 48 dead where 44
        were, and only **3 of 48 in the band** where 6 were - while the three that get through reach
        level 87 with 201,419 where the shipped six reach 65 and 110,991. A faster clock kills the weak
        sooner and feeds the strong, and the survivors lose no hull from the fifth minute on either way.
      - the wave size, `waves.waveMaxPoints` 30 to 60 (fewer, bigger waves on the same clock):
        **2m32s** and **7 of 48 in the band**, 15% against the shipped 13%. A nudge, and the cliff is
        where it was: four survivors, hull whole, nothing landing on them from the fifth minute.
      Both measured with the `--set` flag both arc tools now carry, which is what makes a dial probe a
      minute of `tools/run-shape.js --shards 8` instead of an edit to `balance.js` and a prayer that it
      got put back afterwards.
      So the answer to the item is the thing the item said it was. Every dial in reach moves the tails
      and not the middle: across the ten measurements above the middle of a careless batch's deaths
      sits somewhere between 1m43s and 3m48s - and only the extra hull for the ship gets past three
      minutes and a half - while the runs that never die at all swing from 1 of 48 to 31 of 48. What a
      careless run's life is worth is decided in its first hundred seconds and it is decided by where
      the ship is standing, not by what the ship owns - and no number in `balance.js` is about where
      the ship is standing. Naming the hand and spending the two knobs the item named is this session's
      part; the gap to PLAN's band wants a mechanic that punishes being cornered instead of killing for
      it, which is a feature and not a dial and belongs after the weapon ladder. Nothing here made the
      bot worse: its rungs are untouched and every number above is the middle of a batch of them, 48
      seeds where a single reading would have been a coin flip.

      **And the ship's own numbers have now been swept, which closes the easy way out of that gap**
      (session 205, `tools/motion-ladder.js`: three levers - the engines' top speed, the dash's wait,
      the dash's reach - each flown at the shares of the shipped number a card ladder would span, 24
      seeds of the careless hand, paired seed against seed against the ship). **The engines are the
      one lever with a shown answer and it is shown against a card**: a third more speed than the
      Wisp's is *shown worse* on 20 of 24 seeds (p = 0.002, median 0.65x the score), the middle of the
      batch's deaths falls from 2m33s to 1m59s, the band empties from 3 of 22 to 0 of 24, and the
      drifter - the slowest, most numerous body in the arena - rises to 50% of the deaths and 46% of
      the hulls. Movement here is all-or-nothing keys, so speed is a precision cost and not only a
      survival bonus, and the shipped 320 px/s sits at the top of the curve with 256, 288, 371 and
      448 all reading under it. **The two dash levers cannot be priced at all**, and the reason is a
      fact about the game rather than about the batch: a 60% shorter dash wait buys three dashes in
      five minutes (15.0 -> 18.0 a run), because what bounds a player's dashes is how often the ship
      gets cornered and not how long it waits. So a control card built on any of these three would be
      a card that sells the player less of the game, and the gap above still wants its mechanic.

      **The mechanism of the cliff, measured afterwards** (session 136, by the hit-rate column
      `tools/run-shape.js` now prints - the middle run's own hull losses since the previous row, read
      off each run rather than off the difference of two slices' medians). On 48 seeds those losses a
      minute run 0, 1, 1, 2, 2.5, 0.5, 1.5, then 0, 0.5, and then **nothing at all from the tenth
      minute to the cap**, at level 46 through 63 with 12 to 29 bodies on the screen - while bodies on
      the screen fall from 55 at 4m to 12 at 14m against a wall of 100. So the late game is not a
      crowd the survivor outruns, it is a crowd that stops existing: a ship that reaches the fifth
      minute out-kills the spawn rate, and a crowd that cannot reach the ship cannot hurt it.
      `waves.maxBodies` is a ceiling, and nothing in the game puts a floor under what the crowd is
      landing - which is the shape the mechanic named above has to be aimed at.

      **The cliff has an end, and the window was hiding it** (session 139). Both batch tools
      defaulted to a 900 s window, which is this item's band's far edge and also, exactly, the moment
      the last boss walks in (`bosses.schedule`) - so the `won the schedule` row both tools print has
      been a zero by construction since the day it was written. Played to the schedule's own length
      (now the default, and read off the schedule rather than written down: `tools/headless/window.js`)
      the shipped batch reads **44 of 48 died, the middle at 2m36s, 6 in the band, 0 never died and 4
      won the schedule**: the four runs the last two sessions called unkillable beat the Eclipse with
      all three hull standing, having lost nothing from the tenth minute. So the late game is not a
      hole the crowd falls through - it is a win - and the whole of the band's failure is the early
      half: 38 of 48 die before 4m00s.

      **Five more dials and two whole mechanics, all refused** (session 139, each one a minute of
      `tools/difficulty-arc.js --shards 8` now that the arc tool can be sharded):
      - the crowd's hull ramp, whose cap (`enemies.hpScaleMax` 1.6) is reached at 2m32s and never
        moves again: uncapped, to 10.5x by the fifteenth minute. **46 of 48 died, the middle at
        2m09s** - two of the four survivors gone, and the middle of the batch earlier still.
      - the XP curve, the one dial that taxes only the late game (the base dominates the early
        levels): `progression.quad` 0.9 → 2.5, → 4, and half the shard's worth. All three kill the
        survivors - 48 of 48 die where 44 did - and every one moves the middle *sooner*: 2m14s, 2m01s,
        2m11s. Worth setting against section 3.6: a careless survivor stands at level 65 at the
        Eclipse against "about level 35 by the final boss", and the curve that lands that number is a
        curve a careless batch dies sooner on. The two numbers PLAN gives are in tension with each
        other, and the level one is the cheaper of the two to keep.
      - how *near* a wave is landed, which no dial had ever touched: the arrival ring pulled to 40%
        and to 25% of the window's border. Landed near from the fifth minute it changes nothing at
        all; landed near from the first it kills the whole batch by 4m00s. The rule is powerful - the
        wave clock's supply is the cap, and a level-30 ship kills whatever the clock can deliver at
        any distance.
      - **a mechanic, not a dial: the arena's room closing in on the ship** - the boss cage's own
        machinery (`world.field`, game/field.js) walked inward from 5:00 to a 1000 px room, with the
        director told to land its waves on the edge of the room rather than of the arena. Refused, and
        the reason is worth keeping: it changes where the ship may *stand*, not whether anything
        reaches it, and the survivors are standing in the middle already.
      - **a second mechanic: the crowd hunting a ship it has not touched** - the wait since the last
        hull lost (`world.calm`) driving how near the waves land, at five settings. It does reach the
        survivors: at the hardest, 47 of 48 die and two of them at 8-9m, later than the shipped game
        ever kills anyone. It pulls the middle of the batch to 2m07s while doing it, because a weak run
        also goes forty-five seconds without losing a hull; and pushed late enough to spare the weak
        (a first trigger at 150-200 s of calm) it stops reaching the survivors at all. Declined, and
        not only on the numbers: the key is *you have not been hit lately*, which taxes playing well,
        and a run's safety is the last thing a game should bill for.
      - the director spending the room it is handed instead of waiting for its clock, so the arena
        stands at the budget `waves.crowdMax` already says it may hold: bodies on the screen at the
        fourteenth minute go 12.5 → 21.5 and at the fifth 38.5 → 61.5, the endings do not move at all,
        and the survivors' score goes 108,113 → 263,124. **The crowd is income**; that is the
        sixteenth time this item has measured the sentence.
      - the bosses' hull at ten and thirty times: the four winners still win. A boss's hull decides how
        long the fight is, not whether it is dangerous - that is the phase tables' business.

      **The law, said once, so the next session does not spend a seventeenth.** Every lever over the
      crowd or over the run's power moves both ends of the batch the same way, because a careless run's
      life is decided by one fight - its first hundred seconds - and the same number that buys a weak
      run another minute lets a strong one escape for good. The band wants the weak stronger and the
      strong weaker at the same time, so only a key about *which run* is standing there could do it,
      and every such key tried (untouched, over-levelled, out-killing its own budget) either taxes
      playing well or is out-scaled by the run it aims at. What is left of the sentence is a fact about
      the game's shape rather than a number to hit: **a careless build either loses its opening or wins
      the schedule, and 44 of 48 lose the opening.** If the late game is to be made to bite, it will
      not be by the crowd: the thing a strong ship cannot convert into shards is a fight, which is
      section 3.4's problem and the phase tables' to answer.
- [x] Tune every weapon so that none is over 25% better than the others in the balance report. One
      warning the item above leaves behind: raising the whole ladder is not how the difficulty arc gets
      fixed, because a stronger gun was measured to leave a careless batch's middle of deaths exactly
      where it was and turn more of its runs immortal instead. Tune this ladder for parity and for the
      feel of firing, and not against `tools/difficulty-arc.js`.
      **Measured first, and it fails by a wide margin.** `tools/balance-report.js` cannot see the
      primary at all - the gun is not an upgrade line - so the sentence needed its own instrument:
      `tools/weapon-ladder.js`, a check and not a report, exiting non-zero the way the arc's tool
      does. It prices every primary three ways on the same seeds: **the knots, chipped** (hull a
      second off `tools/power-ladder.js`'s three knots, which that file now exports so one knot
      geometry is shared and its own printed table came out byte-identical to before); **the knots,
      felled** (the same knots planted with the hull a body carries once the crowd's ramp is spent -
      3, asked of `game/kinds.js` - and a body that comes apart wound up and put back, so the answer
      is *bodies a second* plus a `cost/kill`); and **the run** (the bot, N seeds a gun, the middle
      run's score). Only the run column is gated: a knot is a geometry and a shotgun is supposed to
      own a press, so the scatter's 3x on a ring (NOTES session 33) is the gun's identity and not a
      failure. Sixteen seeds a gun, the aware bot with the careful build, a fifteen minute window:
      **SCATTER 120,642 over LANCE 5,658 = 21.32x against the 1.25x allowed - FAIL**, with the pack
      of three inside the band and of each other (scatter 120,642, pulse 118,867, arc 110,868,
      1.09x best over worst) and the two slow guns out of it (swarm 35,960, lance 5,658; the middle
      lance run dies at 3m40s where the other three are still flying at the cap).
      The knot columns say neither outlier is short of damage - the lance is the strongest of the
      five on the ring (15.0 hull/s) and on the column (30.0) and mid-pack on the near field (5.0
      against the pulse's 4.3) - so on the tool's own reading it is *above* the knots and below the
      run, which is the case where buffing the row would be a nerf of every player who can line a
      beam up. What the run is buying is bodies, not hull: XP is paid per body, levels are what a
      build is made of, and kills a second in those runs rank the guns exactly as the scores do
      (scatter 6.7, pulse 6.5, arc 6.1, swarm 2.1, lance 1.8). Two numbers say why the heavy guns
      are behind on it: the lance's own scorecard (`game/lance.js`: `pulls`, `fired`, `caught`,
      `dealt`) reads **1.9 bodies a beam in a live crowd** where the column knot plants it six, and
      its `cost/kill` on the near knot is **5.00 against the pack's 3.00-3.25** - it pays a whole
      5-hull beam for a body worth 3, and the hull past the body buys no XP at all.
      Four probes at six seeds and a ten minute window, against the shipped lance's 5,418, and all
      four are worth recording because three of them are refusals of good ideas: aim the bot down the
      fullest lane it can find (4.8 bodies on the lane per aim, which is what NOTES session 53 asked
      for) gives **4,554 - no better**, so the bot's aim is not the deficit; `beam.halfWidth` 16 to
      34 gives 4,915; `damage` 5 to 3 with `fireRate` 0.9 to 1.4 gives 5,508; all three together
      give 8,069, the only move of the four and still seven times short. So the item is not a dial:
      the five rows are priced as hull a pull times pulls a second, and the game pays per body.
      The item under this one is what closes it. Also `tools/run-shape.js` takes `--weapon` now, so
      a shape table can be read for the gun a ship actually carries.
      **Closed and re-measured in session 103**, on the tree that shipped the first-run tutorial, because
      the item under it had made this one true without this box being ticked: `--seeds 1-16 --shards 10`,
      the same sixteen seeds and the same fifteen-minute window as session 97, reads **SWARM 126,460 over
      LANCE 112,979 = 1.12x against the 1.25x allowed - PASS**, all five guns outlasting the window and
      `bodies/s` between 6.39 and 7.23 (session 97's reading was 1.13x, and the rows it tuned have not
      been touched since). Nothing in PLAN's sentence is left open: the five primaries are priced in
      bodies, they are inside the band, and the deck no longer deals a card a ship's own gun cannot spend.
- [x] Price the five primaries in **bodies a second**, not hull a second, and re-tune them against
      `tools/weapon-ladder.js` until its verdict reads PASS. The measurement above is the argument:
      a run's income is the body (a shard drops per kill, XP is the shard, levels are the build), so
      a gun that costs 5 hull to remove a 3-hull body is taxed a fifth of its income on every pull,
      and a gun that pulls its trigger 0.9 times a second cannot spend more than about two bodies a
      second however wide its line is. While this is open, decide the two questions it uncovers
      rather than skating over them: what a heavy gun should cost a body (the near knot says `damage`
      is bought at the wrong denomination above about 3), and what to do with the deck lines a beam
      cannot use - `pierce` and `ricochet` buy nothing for a beam by design (NOTES session 53), so a
      lance run spends two of its card slots on cards that do nothing, and a run that is already
      short of levels is short twice over. Nothing in this item is a nerf of the three guns inside
      the band; they are 1.09x apart and that is parity.
      **Shipped in session 96, and the verdict reads PASS**: the same sixteen seeds and the same
      fifteen minute window now give SCATTER 120,642, SWARM 125,756, PULSE 118,867, LANCE 111,963,
      ARC 110,868 - **1.13x best over worst against the 1.25x allowed**, with all five outlasting the
      window and every middle run between level 63 and 66 where the lance's was level 7 and dead at
      3m40s. Two rows moved, and the three inside the band were not touched (their three medians are
      byte for byte what the failing batch printed). The run table prints **`bodies/s`** now, because
      that is the currency: 6.09 to 7.04 across the five, which is 1.16x, and it is the first column
      this game has ever had that a shotgun and a beam can be read against each other on.
      **The first of the two questions is answered: a pull costs a body, and a body is worth three.**
      The lance's `damage` 5 → 3, which is what a swarmling is once the crowd's ramp has spent itself,
      and the `cost/kill` column comes down from 5.00 to 3.00 to sit with the other four's 3.00-3.25;
      `test/weapon-ladder.test.mjs` fails any row that starts paying a multiple of a body for one
      again. What the two points of hull per pull gave up is bought back with **pulls**: the lance's
      trigger 0.9 → 2.6 a second (and its recoil 220 → 90 and its hit-stop 0.03 → 0.018, because a
      kick and a freeze are felt per second and not per pull), which is the whole of the difference
      between 6,736 and 111,963 - after a beam twice as wide (5,025), a fan of three beams a pull
      (4,891 at 20% more hull a pull, 7,592 at 80% more) and, on the other slow gun, a longer-reach
      missile (18,050) had all been measured and had all done nothing. **A heavy gun buys bodies with
      pulls and not with weight**, because a press has to be thinned continuously. The Swarm's row
      takes the same lesson the other way round and keeps PLAN's three pulls a second: `pellets` 1 → 2,
      so a pull is a pair and is paid for two shells, which was worth more than the bigger blast that
      would also have worked (radius 90 medianed 68,678 against the pair's 75,996) and would have made
      a liar out of "micro".
      **The second question is still open and is now its own item below**, rather than being quietly
      folded into a number: three of the five primaries cannot spend `pierce`, and two of them cannot
      spend `ricochet` either, and nothing in the deck or the deal knows that yet.
- [x] Decide what the deck does with the lines a primary cannot spend. Session 96 priced the five
      primaries in bodies and left this behind: `pierce` buys nothing for a beam or for a shell that
      detonates on what it hits, and `ricochet` buys nothing for a beam, by design and on purpose
      (NOTES session 53) - so a LANCE run is offered two cards in ten that do literally nothing and a
      SWARM run two that do nothing, and takes them anyway (the bot's own picker puts `ricochet` and
      `pierce` third and fourth in its appetite, and a lance run is short of levels anyway, so it
      pays for them out of the very thing it is short of). Three ways out, and they are not the same
      game: **say it on the card** (the deal keeps offering them and the card's own line tells the
      player this gun cannot use it, which is honest and cheap and leaves the dead slot dead);
      **filter the deal** (game/upgrades.js is asked what this ship's gun can spend and the dead lines
      never come up, which is kind but silently shrinks the deck for three of the five ships and
      would have to be measured to be sure it is not just a buff); or **make them spendable** (a beam
      that reads `pierce` as something - a second body at the far end of the line, say - and a shell
      that reads it as passing through the first body to detonate at the second), which is a new
      mechanic with a feel to it and is the only one of the three that makes the deck bigger.
      Measure before choosing, and note that the tool for it is one flag short: `tools/line-ab.js`
      prices a line against a batch (`--line pierce --seeds 24`) but cannot yet say which primary the
      batch is flying, which `tools/simulate.js` and `tools/run-shape.js` both can. Add that flag as
      part of the work. And none of the three ways out may be a nerf of the pulse, which can spend
      every line in the deck and is the yardstick everything else is priced against.
      **Measured, and then filtered: a line the run's gun cannot spend is no longer dealt to it.**
      The flag came first (`tools/line-ab.js --line pierce --weapon lance`, which plays the whole
      batch on that primary and says so in the header, because a table that does not name the gun it
      measured is a number nobody can use; three tests in `test/line-ab.test.mjs`), and what it
      printed was sharper than "cannot spend" - these lines are inert *to the point*, not weakly.
      Five free ranks give the middle run the same score as a deck with the line taken out, and it is
      the same number and not a near one (four seeds, a fifteen-minute window, the aware bot, the
      `free` column against the `out` one). **pierce**: pulse 1.116x and scatter 1.030x - alive - and
      then the arc 106,219 with the line and 106,219 without it, the lance 113,614 and 113,614, the
      Swarm 126,877 and 126,877. **ricochet**: pulse 1.067x, scatter 0.999x, and the same three again
      at exactly 1.000x. And the item had missed one: **bulletSpeed** is the same story on the arc and
      the lance (111,680 and 111,680; 114,766 and 114,766) because a beam and a chain have no
      projectile to speed up, while the Swarm's shells do travel and the line does move that run
      (126,904 against 128,405) - weakly, and weak is not dead. So a LANCE or an ARC run had *three*
      dead cards in eighteen and not two in ten, which is one card in six.
      **Then the second question the item asked, which was whether filtering is secretly a buff, and
      the answer is that the dead card was not a tax either.** With the line on the rack the bot took
      3.5 to 4 of its five ranks and the middle run moved +0.1% on the lance, +7.3% on the arc and
      -5.0% on the Swarm against the same batch with the line gone - inside the noise of four seeds,
      in both directions, which is what it means for a level spent on nothing to buy nothing. The
      three ways out, read against that: saying it on the card leaves a hole in a three-card rack and
      asks the player to read a disclaimer to avoid a trap that was never a choice; making them
      spendable would be inventing a mechanic to fill a slot - a beam has nothing travelling in it,
      and "the second body at the far end of the line" is a length, which the row already has - and
      the honest version of it (a Swarm shell that passes through the first body to detonate at the
      second) is one gun's card bought with three guns' worth of new rules. So the deal asks the gun,
      and the dead lines are simply not in its deck: `cannotSpend` on the three weapon rows in
      `BALANCE.weapons` (the only place the lists are written), read by `spendableBy` in
      `game/upgrades.js`, honoured by the draw *and* by the "at least one card must be new" promise,
      which walks the whole table of lines rather than the deck and would have dealt them by the back
      door. Eight tests in `test/deck-per-gun.test.mjs`: 400 hands on each of the three guns, with
      the count of hands asserted so a silent empty loop cannot pass, and every line the gun *can*
      spend demanded too; the pulse still being dealt all eighteen; the back door; the banish's
      replacement; and a run whose live lines are all maxed being handed its level back and kept
      flying instead of being offered a dead one - which is now reachable three lines sooner than it
      was, and was already handled (`refreshOffer` never pauses on an empty rack). Take either filter
      out and the tests fail, each one on its own.
      **Nothing about the pulse moved, which was the condition on all three ways out.** Its deck is
      untouched by construction, the reference run (`--seed 20261006 --trace`) is byte for byte the
      run session 96 recorded (10m00s / 75,596 / level 58 / 4004 / 5162, every trace hash equal), and
      the weapon ladder's pulse and scatter rows came out the same *numbers* they were: the sixteen
      seeds now read SWARM 127,258, SCATTER 120,642, PULSE 118,867, ARC 117,729, LANCE 112,668 - the
      same verdict, **1.13x against the 1.25x allowed, PASS** - with the three filtered guns up
      +0.6%, +6.2% and +1.2% and the two untouched ones level to the point. The arc is the one that
      gained, and it gained about what the dead card was worth on it, which is the whole of the
      measurement loop closed: a card in six that bought nothing is gone, the band did not move. What
      is *not* in the game for it: no card text and no hangar line explains a rule a player never
      meets, and the codex still lists all nineteen cards, because it is the collection of what the
      game has and not of what one ship is shown.
      mechanic with a feel to it and is the only one of the three that makes the deck bigger.
      Measure before choosing, and note that the tool for it is one flag short: `tools/line-ab.js`
      prices a line against a batch (`--line pierce --seeds 24`) but cannot yet say which primary the
      batch is flying, which `tools/simulate.js` and `tools/run-shape.js` both can. Add that flag as
      part of the work. And none of the three ways out may be a nerf of the pulse, which can spend
      every line in the deck and is the yardstick everything else is priced against.
- [x] The music is monotonous (**the owner's request of 2026-10-11**: "the basic song should have
      more oomph, and it should be less repetitive. Expand-elaborate-develop the tune."). Shipped in
      four moves, each one a number and not a hope, and all of them inside the one bus ceiling the
      music has always been held to (`MUSIC.peakLoad`, measured by `patternPeak`).
      **The harmony is eight bars now, not four** (Am - F - C - G, then Am - F - Dm - G): a phrase
      that states something and comes back for it, with the subdominant in the seventh bar leaning
      home. **A pattern is a form, not a bar**: every part carries a list of bar figures - four bars
      of bass that answer each other, two of arpeggio, a kit whose eighth bar is a fill - and
      `checked` refuses any figure list that does not divide the form or any form that is not a
      whole number of chord phrases. **There is a tune**: `LEAD`, eight bars of long notes on the
      chord tones in the register nothing else occupies, arriving with the kit at two minutes, so
      the melody is heard for most of a run and not only over a vacuum; the fanfare now spends
      whichever slot was carrying the tune instead of being the only melody the game owns. **The
      oomph is a sine**: `SUB`, the bar's own root held most of a bar, which is where a saw bass has
      no fundamental and a laptop speaker has no answer - paid for out of the pad (0.03 to 0.02) and
      the saw bass (0.16 to 0.105) and the drums, so that the heaviest pattern of the heaviest
      fight still peaks at 0.457 of the 0.5 ceiling and the music is heavier at the end of it and
      not any louder. `patternPeak` walks a pattern's whole form now, because a form measured on its
      first bar would let the fill at the end of the phrase ask for what it liked. Seven new tests
      in `test/music.test.mjs`: every note of every figure proved a note of the key and a chord tone
      on every beat; the form arithmetic; "the basic song is not one bar on a loop"; the floor is a
      sine and is the lowest thing playing; the tune is the longest line and sits between the bass
      and the sparkle; the fanfare spends the melody slot or the sparkle's; and a mutation test that
      the load meter really is reading the last bar of the form. Suite 1704. The reference run is
      byte for byte what it was - the simulation still does not know music exists.
- [x] The menu's music (**the owner's request of 2026-10-11**: "use the file
      `MenuMusic-SpaceRapBattle.flac` as the main menu music and publish"). Their recording is in the
      game at `assets/MenuMusic-SpaceRapBattle.flac` - 80 s of 48 kHz stereo, 8.7 MB - and it plays on
      the attract screen and nowhere else, which is the only reading of "main menu music" that does not
      fight section 5: the sequencer earns its keep by answering the run (the boss that walked in, the
      hull that went, the two minutes that bought the kit) and a fixed song would be deaf to all of it,
      so `patternFor` stands the generated title pad down while the recording is up and the title has
      one soundtrack instead of two arguing. `src/audio/track.js` is the whole feature: it decodes to an
      `AudioBuffer` and loops it - gapless, which a media element is not, and it is the only way to hand
      the song to the **music bus**, so the music slider moves it, the mute out-mutes it and the
      player-hit muffle reaches it without this file knowing any of those things exist; it fades in and
      out on its own gain, because a whole song starting and stopping on a state change is a click
      waiting to happen; and it **asks for the bytes late and once**: not before an `AudioContext`
      exists (no browser allows sound before a press anyway), not while the visit is muted, and only
      while the attract screen is the screen being looked at - which matters, because the usual way to
      open this game is to press Space the moment the title appears, and that press is the launch, so a
      visit that never sits on the menu with sound unlocked spends neither the 8.7 MB nor the 31 MB of
      samples it turns into. No network, no file, or a browser that will not decode FLAC all leave the
      attract screen playing the pad it played before this file existed, with the reason written in
      `menuTrackLedger()` and `stats().menuTrack` for a tool to read - and the `tools/headless/harness.js`
      stub browser grew a `network` option and a decoder that refuses anything that does not begin with
      the bytes an audio file begins with, so all of that is testable here and not only on a laptop.
      Sixteen tests in four files - `test/menu-track.test.mjs` (one visit that sits on the menu: asked
      once and only once, sequencer stood down, the run taking the bus back over a fade and not a cut,
      and the song coming back on a new source), `test/menu-track-cheap.test.mjs` (the launch-on-the-
      first-press visit spends nothing), `test/menu-track-missing.test.mjs` (refused once, not once a
      frame) and `test/menu-track-broken.test.mjs` (bytes that are not sound), plus one that the shipped
      file is really a FLAC and that `release.sh` really copies `assets/`. Suite 1803. The reference run
      is byte for byte what it was: a song is a frame's business, and the simulation still does not know
      music exists at all.
- [x] Performance pass against the target in section 2. Add a debug overlay (F3) with frame time,
      entity counts, and pool usage. (**the overlay is in, from 0.10.3** - `src/render/debug.js`,
      `test/debug.test.mjs`, and `noteFrame` in the frame loop: F3 puts up a plate with the frame's
      own clock (fps, frame ms, and the mean and worst of the last two seconds of stepping and
      painting), the arena's counts (bodies against the crowd ceiling, shots, shards, sparks, grid
      cells, packs, arena and view), the pool table (`live / built` for every pooled list that has
      built anything) and the caches (glow sprites and what their pixels cost, device ratio). It is
      frame state and not a screen - it cannot move a run, and the same seed plays byte-identically
      with it on and off - and it is off at every page load and never stored. What is left is the pass
      itself, and it cannot be run honestly before one question is answered by measurement: PLAN
      section 2's target is 600 enemies, 1500 bullets and 4000 particles, and the shipped game stops
      its crowd at 200 bodies (`waves.maxBodies`, and `endless.growth.bodiesCeil` past the schedule).
      Either the target moves or the wall does, and the F3 plate is where the difference will be read
      from.)
      **Measured, and the answer is that the target moves and the wall does not.**
      `tools/perf-probe.js` is the pass: it plants a load, holds it standing (bodies walk off and shots
      leave the glass, so a scene has to be topped up, and the topping-up is timed separately and taken
      back out), and reads it twice - one `stepWorld` in **milliseconds** on this box, and one painted
      frame in **canvas operations**, because the harness's canvas is a stub that counts calls and holds
      no pixels and nothing in the tool pretends an operation is a millisecond. Five scenes, four of
      them gated and the fifth PLAN's own sentence planted for the record: the schedule's 100 bodies on
      the glass with the spark cap is **0.04 ms a step and 1,966 operations a frame**, the endless wall
      of 200 is **0.11 ms and 2,947** (dearest frame 3,008), the same crowd *dying* is **0.12 ms and
      3,407** (dearest frame 3,642 - a death is a ring, a fire and a floating number, and since session
      162 this file reads a step as the *middle* step of its best pass, on which a dying crowd is a shade
      dearer to simulate than a standing one and much dearer to look at; the 0.11 ms this paragraph used
      to quote was a mean over the window, and a dying crowd's tail pulled a mean the other way), the
      same crowd spread over the
      arena is **1,341** (the camera is worth more than half the painter), and PLAN's literal
      600/1500/4000 is **1.0 ms and 8,503** - measured, printed, gated against nothing, because the game
      cannot be told to hold 4,000 sparks (the spawner trims to `effects.particleCap`, 900) and no gun
      can hold 1,500 shots: `--peak` plays a real run per primary and the busiest was seen holding
      **12 shots and 900 sparks**, which is what turns that sentence from a comment into a reading.
      So the walls the game does have are nowhere near the end of what a *step* can afford - the crowd at
      its wall spends a sixteenth of a 60 fps frame - and what decides them is the half of the frame
      that cannot be weighed here at all, which is what a canvas operation costs a mid-range laptop.
      **The wall stays at 200** on the strength of that: moving it on an operation count would trade a
      measured number for an unmeasured one, and `endless.growth.bodiesCeil`'s own note now says so in
      those terms and quotes the new measurements instead of the draw-call guess it was written with.
      The gate is three numbers - a step <= 1.5 ms, a mean frame <= 4,000 operations, a dearest frame
      <= 4,400, each about a fifth over the busiest gated scene - and `test/perf-probe.test.mjs` is the
      ratchet: thirteen tests that the scenes read their body counts out of `BALANCE` and not out of a
      typed-in number, that a planted scene is still planted sixty frames later, that the step cost is
      the crowd's and not the harness's (20 bodies against 400), that dying is dearer to paint and no
      dearer to step and that culling is worth what the camera claims, that the load a scene was holding
      is the same number twice in a row (it was not: the counts came from whichever timed pass won the
      race, which is a fact about the box and not about the game), that a scene over any of the three
      budgets fails while PLAN's scene over all three fails nothing, that every flag is refused before it
      can print a wrong number, and - for the 1500-shot sentence - that a real minute of a real run holds
      12 shots and never more than the spark cap. Suite 1772. What is left of this item is one reading
      and not a feature, and it is the item below.
- [x] "No allocation inside the per-frame loops" (section 2), held to a ruler. `tools/alloc-probe.js`
      weighs a step in **bytes thrown away**: one load per process (measuring two loads in one process
      is a lie - a step that has only ever seen empty pools gets compiled for empty pools, and the same
      60 shots threw away 479 B a step as the first load a process saw and 3,145 B a step when an empty
      arena had been measured first); the best of twelve 300-step windows; and **every window the
      collector came into is thrown away and retried**, because a window the collector interrupted reads
      *low* and a plain best-of-N would keep the lies and call them the truth. It also runs with a 64 MB
      young generation so a window cannot fill it, and it reads the heap twice (`heapUsed` and V8's own
      new-space figure) and throws away a window where they disagree. The reading, on this box, with the
      crowd at its two walls: **the empty arena 184 B a step, the schedule's 100 bodies 3.4 KB (33 B a
      body), the endless wall of 200 6.1 KB (31 B), the same crowd dying 8.5 KB, PLAN's own impossible
      scene 19.6 KB** - which at the game's 120 steps a second is a megabyte of garbage every 1.4 s of
      play at the wall, and a scavenge of that heap measures **0.85-1.12 ms**: this is the answer to
      session 97's question about the F3 plate's 1.4-1.7 ms worst steps. They are not the crowd, they
      are the collector, and every byte above is a hitch a player waits through. Two real fixes came
      out of it and both are in `src/`: **`core/grid.js`** stopped emptying its cells (`cell.length = 0`
      throws the array's element store away and the next `push` buys a new one, so a cell is a count and
      a store now, and the hot door is `queryInto`, which answers with a count and never touches the
      caller's scratch array length - 94 B a body a step to 31 B), and **`game/awards.js`** stopped
      listing the ranks table once per rule per step. Three budgets are the ratchet - 512 B a step for
      the empty arena, 10 KB for a gated load, 52 B for a body - each about a quarter over what the
      commit that wrote them measured, because a ratchet with no room in it gets raised the first time
      anybody needs it. Thirteen tests in `test/alloc-probe.test.mjs`: that a crowd is visible against an
      empty arena, that the two pooled lists still throw away nothing extra (900 sparks, 60 shots), that
      the same load reads the same number twice in two processes, that every gated scene asks its body
      count of `BALANCE`, that the young-generation arithmetic is the arithmetic of a megabyte, and that
      every flag is refused before it can print a wrong number. Suite 1787. The reference run is byte
      for byte what it was: a step that allocates less does the same work.
- [x] The crowd still throws away what it throws away. **It threw away four to seven times what it needs
      to.** The reading when this item was written was **31 B a body** against a 52 B budget, and the
      ablation had named `updateEnemies` as three quarters of a step; it was right, and the thing inside
      `updateEnemies` was **`Math.hypot`**. V8's `Math.hypot` takes any number of arguments, so it lays
      them out in a list on the heap and throws that list away again on every call - and the crowd called
      it one or twice a body every step, in `holdTheBand`, in `hunting`, in `advance`, in the flock and
      the bomber's circle and the missile's aim: **38 call sites**, all of them two-argument.
      `core/math.js` now has a two-argument `hypot` of its own (a multiply, an add and a square root),
      every call site uses it, and `test/structure.test.mjs` refuses the old one anywhere in `src/`
      outside the file that explains it. The same scenes, same tool, same box: the **schedule crowd 3.4 KB
      a step down to 816 B, the endless wall 6.1 KB down to 854 B, the same crowd dying 8.5 KB down to
      1.2 KB, PLAN's own impossible scene 19.6 KB down to 2.8 KB** - and what a body costs went **31 B to
      3 B**, so a young generation is now a megabyte of play rather than a megabyte every 1.4 s.
      Measured with the same ablation doors, in the order they fell over: the walks are the crowd's
      garbage and everything else is rounding (`updateEnemies` is 731 B of the schedule's 816, and within
      it the separation pass is 259 B and the walk calls 727 B before they were made cheap; `updateShields`
      287 B, `updateBullets` 125 B, the grid rebuild 81 B, everything else under 40 B). It is *not* a
      double-unboxing story, which was the first guess and is wrong: writing a double into a live enemy's
      `x`, `rot`, `timer` or `hp` in a hot loop was measured to throw away nothing at all on this box, and
      a `for..of` over the crowd costs an iterator nobody can see.
      **The budgets came down with the game** - a body 52 B to **16 B**, a load 10 KB to **2.5 KB** - and
      all three were mutation-checked by putting the allocation back in a copy of the tree: `Math.hypot`
      back in the walk reads 8.5 KB a step and fails, a scratch object per `glide` reads 15 KB and fails,
      `cell.length = 0` back in `core/grid.js` reads 11.8 KB and fails. The old 10 KB budget would have
      passed the first of those, which is the whole argument for moving a ceiling when the floor drops.
      Six tests new (five in `test/math.test.mjs` for the helper itself - that it is the same number
      `Math.hypot` was, to within 1e-12, over every line the arena can draw - and one structure guard).
      Suite 1803 to 1809. What is left is small and diffuse: about 4 B a body, most of it inside the walk
      functions' own arithmetic, and getting that to zero would mean positions in typed arrays - which is
      a rewrite of the crowd's storage and not a sweep, and is not worth it at three bytes a body.
      One thing the reference run did move: `Math.hypot` and `sqrt(dx^2 + dy^2)` are the same number to
      within a rounding error and a rounding error is enough to move a darter's aim, so the run
      (`--seed 20261006`) is a different run from frame ~11,000 onward - 10m00s / 73,982 / level 57
      against 10m00s / 75,596 / level 58, well inside the seed-to-seed spread, and the four-seed batch
      moved +16% median score which is less than the spread between its own best and worst seed.

- [x] Cut what the crowd costs when it is dying, which was the dearest thing in the game and had not
      been looked at. **It was not the dying: it was the sound.** A cue - the note a darter's beat, a shot
      landing, a body coming apart or a shard being collected asks `audio/sfx.js` for - was a fresh object
      per sound, and a crowded step asks for 1.7 of them: that one `queue.push` was **295 B of the 410 B a
      step** that separated the crowd dying (984 B) from the same 200 bodies standing still (574 B), and it
      was the dearest allocator left in the game once `Math.hypot` was gone. The price of each suspect was
      read the way the `Math.hypot` hunt read it - copy the tree, switch one part off, weigh the same load
      again - because the probe weighs a step and cannot name a cause: cue objects off reads the dying crowd
      at 689 B and the endless wall at 507 B; the whole shard drop-and-pickup path off reads it at 533 B
      (the two overlap by ~155 B, which is the pickup pings); and the `'+' + enemy.score` string a floating
      label is worth **4 B a step**, which is what the optimiser leaves of a short concatenation - so it was
      measured and left exactly where it was, and a heap profile (`node --heap-prof`) named the queue by
      5 MB over a fight before any of that.
      **What shipped** is `game/cues.js` on a `core/pool.js` pool: one shape for all four kinds of cue, every
      queue function writing every field (the contract every other pooled list in the game keeps), and a
      drained cue *on loan* - the records go back the moment the drain is over, so `copyCue` is how you keep
      one and `drainCues` now hands the frame's whole batch to its listener at once, which is what
      `audio/sfx.js` needed anyway because it cannot spend a voice budget until it has seen the frame. Twelve
      listeners in `test/` listen through the new `tools/headless/hear.js`, and 9 tests in
      `test/cues.test.mjs` keep the loan, the wipe, the reuse and the `finally` that takes the records home
      even from a listener that throws: **a real two-minute fight queues 4,968 sounds, builds 15 records and
      leaves none live.**
      **The same five loads, re-weighed**: the schedule crowd **436 B → 407 B**, the endless wall **574 →
      514**, the crowd dying **984 → 735**, the same crowd spread out **582 → 499**, PLAN section 2's
      impossible scene 3.9 KB → **3.3 KB**; a megabyte of garbage now takes 11.9 s of the dearest load
      instead of 8.9 s, and a scavenge of that heap is what a worst frame is made of. `STEP_BYTES` came down
      1,280 → **896 B** and `BODY_BYTES` 8 → **5**, and for the first time the gate was checked against the
      regression that paid for it: putting an object per sound back reads 984 B a step and **fails** (exit 1),
      which is the mutation check this file has always run on its own budgets. What is left of the 735 B is
      small and diffuse - with the queue pooled the allocation sampler names nothing in `src/` above 200 KB
      over a whole fight, the same verdict the grid hunt reached about the walk, so it is typed-array
      positions or nothing now. The reference run is byte for byte the run it was (a cue never feeds back
      into a run, and 4,968 of them make sure of it), suite 2014 → 2023.
- [ ] The browser half of the performance pass, which this project cannot take by itself: open the game,
      put up the F3 plate, fly the endless door until the plate reads `bodies 200 / 200`, and write down
      what `step ms` and `draw ms` say. `tools/perf-probe.js` knows the arena (0.11 ms a step at that
      crowd, 2,947 canvas operations a frame) and the plate is the only thing in here that can say what
      a real canvas asks of a real machine. Until that is read, `endless.growth.bodiesCeil` stays at 200
      and PLAN section 2's 600-enemy sentence stays printed and ungated.
      **This one was the owner's alone until session 166, and it survived 1.0.0 for that reason**: there
      was no browser on this box and no canvas here to time, so a headless session could only say so.
      Everything the tool side can gate *is* gated (`tools/perf-probe.js` paints the arena into a recording
      painter and holds the step and the operation count), and it passes. Session 166 put a real Chromium
      here (playwright-core, a dev dependency), and **session 167 read the browser half with it**:
      `tools/plate-flight.js` drives the real frame loop one frame at a time with `performance.now` left
      alone, so the plate's own `frameCosts` is a real reading. What it read, three loads, two reads each:
      at **`bodies 200 / 200`** step **0.54 / 1.70 ms** avg/worst and draw **3.06 / 7.40 ms** (the dearest
      read 0.84 / 3.90 and 4.20 / 13.50); at THICK CROWD's **`150 / 150`** step **0.49 / 0.90** and draw
      **4.28 / 8.80** (a later read 0.34 / 3.00 and 2.61 / 11.70); at the brood's **42 bodies** step
      **0.28 / 2.40** and draw **2.75 / 10.10** (a later read 0.17 / 0.90 and 2.59 / 9.00). So these loads
      cost **2.6-4.3 ms of draw issue on average and 7-14 ms at their worst**: the means share a 16.7 ms
      frame with room to spare, and the worst draw is most of a frame on its own - a tail, not the load.
      **But every one of those numbers was painted by SwiftShader**, and the wall column says so: the same
      frames took **70-306 ms apiece in software**, which is not a laptop and not a GPU. **The ceiling stays
      at 200 and this item stays open**: the remaining reading is the owner's own machine - by hand with
      F3, or `tools/plate-flight.js --gpu` on a Chromium that will hand it the GPU. A `draw ms` worst near a
      whole frame *there* is what would move `endless.growth.bodiesCeil`; this box's software raster is not.
      **One more stop for the same flight, added in session 122**: a scheduled run under THICK CROWD holds
      150 bodies instead of 100, a crowd the arena has never been timed at, between the 100 the plate's
      scheduled scene stops at and the 200 endless may reach. Read `step ms` and `draw ms` there too while
      the plate is up - `crowdHoldOf` is capped by `bodiesCeil` and by nothing else, so if a real machine
      says 150 is too many the honest answer is a smaller share and not a raised ceiling.
      **One more from session 153, same flight**: the ruler now holds a brood - three clumps of fourteen
      swarmlings with their packs on - and reads 1,301 canvas operations a frame and 0.016 ms a step at
      those 42 bodies, so when the swarm is thick on the plate a real flight can be compared against a
      flock and not only against a crowd.
      **And one that does not need the flight, from session 155**: the plate's *step* half can be read
      headless after all, because `main.js` times its own step loop and hands it to the plate every
      frame whether the panel is up or not (`render/debug.js` `frameCosts`). A watched 60 s of the late
      schedule reads **0.066 ms a step on average and 3.1 ms at its worst** - the same tail the plate has
      been photographed with, which says the tail is the collector and not the GPU. The paint half stays
      the owner's: the stub canvas times its own bookkeeping. Beside it, `tools/alloc-probe.js --live`
      now weighs what such a run was *seen holding* - its mean crowd planted and weighed like any other
      load: **73 bodies, 1 shot and 52 sparks coming to 316 B a step and 3 B a body**, about three
      quarters of the planted schedule wall's 404 B, which is the comparison this box has been waiting
      for, in bytes. What a whole *painted* headless frame throws away cannot be weighed here at all - no
      window of frames survived the ruler at any length tried (40, 120, 360) and the dearest of them
      floors at 30 KB a step, all of it the fake browser's logging and none of it the game's - so the run
      is planted and not weighed, and that is measured rather than believed
      (`test/alloc-probe.test.mjs` measures it).
- [x] Hunt for memory growth over a 30-minute simulated run.
      `tools/memory-hunt.js` is the hunt, and it is a check - it exits non-zero when something is
      accumulating. It flies the endless door for the thirty minutes (a sample a minute, the heap read
      after a forced collection), and before them eight careless runs on one visit, because an ending
      is where a run's objects get built and thrown away, and a page that gets heavier per wreck needs
      a reload by lunchtime. The reading it ships with: the flight 0.030 MB a minute against a 0.12
      budget, the wrecks 0.063 MB a run against 0.20, the glow cache 8.9 MB of baked pixels against
      40. What does grow is the crowd and the pools holding it - the rings built 123 more objects and
      the fires 104 between minute 5 and the end, and the arena filled to exactly its 200-body wall -
      and the save document, and all of it is bounded: by the cap, by `BALANCE.history.keep`, by a
      palette that stops asking for new sprites. No leak found. One real change came out of looking:
      `render/glow.js`'s `stats()` now prices its own cache in bytes, because a headless canvas holds no
      pixels and a cache that baked one sprite per size would grow forever without a single heap reading
      in here noticing. Thirteen tests in `test/memory-hunt.test.mjs`, one in `test/glow.test.mjs`; suite
      1718. The reference run is byte for byte what it was. Notes, and the traps in reading a heap,
      in NOTES session 93.
- [x] Daily run: a seed taken from the date, the same for everyone that day, with its own best score.
      **Shipped as `src/game/daily.js` and one key, `T`.** A daily run is an ordinary run flown on a
      seed nobody chose - the day's own number, scrambled through the same mixer `core/rng.js` scrambles
      successive seeds with, so 2026-10-12 is not 2026-10-11 with one drifter moved but an unrelated
      arena (`seedFor`, tested over 400 consecutive days: 400 different seeds, none of them the date
      itself). The date is a whole number written the way a date is spoken - `20261012` - because it is
      a label and not a duration: nothing is ever measured between two of them, so it can sit in the save
      document and be read there without a decoder. The day's best is a fourth banked number on the
      title (`BEST · STARDUST · TODAY 4,321`), the run's own card says which day it was flown on
      and whether it beat the day, the pause names the whole date, and the HUD writes `TODAY 10-12`
      beside the clock - and every one of those four says nothing at all for a run that flew an arena of
      its own, so an ordinary visit is the visit it was, down to the pixels.
      **Four decisions, none of them free.** *The day is the player's own and not the clock's:* the date
      is read locally, so "today" is the day on the machine being played on. A shared UTC day is the
      more globally consistent answer and the less honest one - it calls yesterday's arena "today" for
      half the planet for a few hours and resets a best at four in the afternoon, and two people
      comparing scores are almost always in the same day already. *One day is kept, not a history:* the
      save holds the latest day it saw and the best on it, because once today has begun yesterday's best
      is a number nothing in the game can be compared against, and a stored field nobody reads is a
      field that quietly rots. *A daily run banks everything an ordinary one banks* - the all-time best,
      the purse, the codex, the awards, the log - because it is a run, and a run that paid half as much
      for being on everybody's seed would be a punishment for taking the challenge; the day's best is an
      extra line on top, which is what makes it a challenge and not a second mode. *`T` is a launch and
      not a mode:* one press flies today and the next launch is an ordinary run again, so nothing has to
      be remembered about "being on the daily", `Space` never changes meaning, and the only state a
      daily run leaves behind is the day written into the run that was flown on it.
      **The clock is asked for in exactly one place** (`todayDay`, and a new guard in
      `test/structure.test.mjs` refuses `new Date` anywhere else in `src/game`), and never during a step:
      a run launched at 23:59 belongs to the day it started on even if it is still flying after midnight,
      which is why the ending is banked *for the day it cares about* rather than for "today". **What the
      key is not:** a thirteenth row on the title's control list - the column is already exactly as tall
      as the window it was designed for (index.html's own comment says so, and the type adds up to it),
      so the key is written on the launch line instead, beside the launch key, which is where a first
      visit looks for it, and a test pins that sentence. `tools/agent-bridge.js` gained the same launch
      (`start { today: true }`, with the day answered back in the run result) so an agent can fly the
      arena everybody else is flying and know which day its score belongs to.
      **One real bug came out of it, in `main.js`:** the day's seed was being written into `world.seed`
      and left there, so the ordinary run after a daily one flew the day by default - and the same field
      is how the address bar, `tools/simulate.js` and the test harness hand a visit its seed, so three
      existing tests caught it before it shipped (`test/seed.test.mjs`, `test/history.test.mjs`,
      `test/agent-session.test.mjs`). `beginRun` now knows which seed an ordinary run comes back to, and
      a test pins the coming-back. Suite 1809 to **1837**: 25 tests in `test/daily.test.mjs` (the day and
      its words, the seed, nonsense in the save refused on the way in *and* on the way out, the key, the
      banking through a real death, a day that has turned, the three surfaces' words, and the page's own
      rules), one in `test/rng.test.mjs` for `seedFor`, and the clock guard - ten mutations checked, all
      ten caught. The reference run (`--seed 20261006 --trace`) is byte for byte what it was: a day is a
      label, and the simulation never learns what date it is.
- [x] A short first-run tutorial: three prompts that appear in play and vanish once done. **Shipped as
      `src/game/tutorial.js` (what is said, when, and what makes it stop) and `src/render/tutorial.js`
      (the plate it is said on).** Three lines and no more: `W A S D TO FLY`,
      `MOUSE TO AIM · HOLD LEFT TO FIRE`, `SPACE TO DASH` - the three physical acts of the game, in the
      order a run asks for them, on one plate at the bottom of the glass, gone the moment the run has
      proved it does not need them. **There is no tutorial screen and there is not going to be one**: a
      screen between a new visitor and the arena is a wall built out of the thing they came to look at,
      and everything in `BALANCE.tutorial` is therefore about being in the way - nine seconds on the
      glass, six before it will try again, two attempts per lesson per run, and a plate that dims out
      over half a second instead of blinking off.
      **The load-bearing decision is that a lesson is a latch and not a reading.** Every one of the three
      is checked every step - whether or not anything was ever put up for it - against something the run
      can see the ship doing: the hull has covered 260 px of arena (the *path* walked, so flying out and
      back counts), there is a shot in the air, the run's own tally has been granted a dash (game/`tally`
      `noteDash`, the same number an ending is asked about, and a dash *granted* rather than a finger
      pressed). A visit that arrives already knowing how to dash is never shown the dash, and a visit
      that flies and shoots inside its first three seconds sees nothing at all - which includes the very
      common case of launching with a click, because a held left button launches the run *and* fires it,
      so that visitor had shot before the game could tell them they could. That is the whole difference
      between a tutorial and a hint nobody asked for.
      **One lesson is on the glass at a time, and each arrives at the moment it is about**: flying from
      the first step, the gun once there is a body in the arena at all (deliberately not "within range of
      the gun" - the five primaries' reaches run from the arc's 260 px to the pulse's 700 and one number
      would be wrong for four of them), the dash when a body is standing inside `close` = 220 px, which
      is the dash's own distance (`player.dash.distance`) so the hint appears at exactly the range one
      dash can cover, and only while the dash is ready, because a hint about a move the ship cannot make
      yet is a hint about nothing.
      **The fourth lesson the game does not need is the cards**, and that is why there are three and not
      four: `render/cards.js` already prints `CHOOSE ONE · 1 2 3 OR CLICK` over the table with a number
      chip in every card's corner, and the level-up *is* the teaching - it stops the run, in front of
      three things with prices on them, until an answer is given. The shard-XP-level loop is taught by
      its own bar filling.
      **Offered for the first three runs of a save, and never after**, gated on how many rows the run log
      holds (game/history.js) rather than on a "have I shown the tutorial" flag - because that number is
      in the document already and it is the honest answer to *is this visitor new*: a save that arrived
      from an older build, twenty runs old and never taught, is a save that learned to play without these
      three lines and will not be taught now. What was learned is kept beside it as a set of lesson ids
      (`tutorial.learned`, and `names` is the kind a lesson is: learned once, no second rank of knowing
      how to dash), banked at an ending exactly like the codex, the awards and the log - a mirror, and
      written with the game's own ids only, so a document that picked up a name from somewhere else is
      tidied on the way out rather than carried.
      **The place on the glass is the design.** The top belongs to the score, the hull and the boss's bar,
      the top-centre to the award plates, the left edge to the build rail and the very bottom to the XP
      bar; the strip above the XP bar's caption is the only part of this window nothing else ever asks
      for, so that is where a lesson goes - and it is refused outright over the three screens that have
      taken the window (the cards, the pause rack, an ending), because a hint about the dash floating
      above a card that says the run died of not using it is a bad joke. Cool edge, no gold: gold is
      what pays you and a lesson pays nothing.
      **Verified as a watcher and not a system.** Suite 1837 to **1851**: 14 tests in
      `test/tutorial.test.mjs` - the three lines and the keys the title screen prints beside them, each
      lesson's words measured inside the plate that painted them, the plate's place and its fade out, the
      gun never shown to a run that had already fired, the dash waiting for a body inside one dash, a
      prompt stepping back and giving up after two asks, the three screens it keeps off, what an ending
      banks and what the next run then refuses to say, a document holding nonsense, and the one that
      matters most: **the same seed flown twice, once with all three lessons in front of it and once with
      nothing left to teach, ending on the same fingerprint** - this module reads the run and must not be
      able to move it. Sixteen mutations of the gates were run against the file and all sixteen were
      caught, including the four latches (a plate that never steps back, a lesson that is never learned,
      a veteran save taught anyway, a plate painted over the cards). The reference run
      (`--seed 20261006 --trace`) is byte for byte what it was - 10m00s / 73,982 / level 57 / 3,934
      kills / 4,934 shards - which it has to be, and `tools/reset-audit.js`'s list of what a run is
      allowed to keep grew by two rows with a reason next to each (`tips`, and the board's one reading
      of it) rather than by one silently.
- [x] Read every line of text in the game and make it short, clear, and consistent. **Done as a pass with an
      instrument, because the line count is the problem:** the game says something to the player in about
      three hundred and fifty places, and half of those sentences are built out of two or three string
      literals at the moment they are painted (`'RANK ' + held + ' OF ' + max`), so a grep reads the parts
      and not the writing. **`tools/headless/text.js` plays a whole visit instead** - title, hangar, codex,
      settings, mixer, a run flying, the card table, the pause, the wreck's card, the win's card - and
      takes back every word on the glass and on the page at each stop, plus the sentences written straight
      into `index.html`, which is where most of the interface's lines actually live and which the stub
      browser cannot see at all. `node tools/text-survey.js` prints that harvest for a human to read
      (`--counts` for the shape of it); **`test/words.test.mjs` is the same harvest with the rules on.**
      **The three voices, which is what "consistent" turned out to mean.** The interface speaks in caps
      (`HANGAR · BUY SHIPS AND PERKS`, `TAKEN BY A TANK`); the catalogue speaks in lower case with no full
      stop (`too heavy to turn, and comes apart in two`); a card's own copy is a sentence and ends like one
      (`A shot goes through one more body, and on to the next.`), which is the one place a full stop
      belongs. Eleven tests hold that: caps everywhere else a player reads, the catalogue's length ceilings
      (60 characters, and 130 for a card's sentence, which is `game/upgrades.js`'s own budget made
      enforceable), a middle dot with room either side, one noun for one thing, one wording for the run's
      clock, and no line that writes `1 KILLS`. Nine mutations were run against the file and all nine were
      caught. Suite 1851 to **1862**.
      **What the reading found, all of it still visible in the game until now.** The mixer's readout and
      the settings panel are one machine seen from two places and they called its effects bus `SOUND` in
      one and `SOUNDS` in the other - now `SOUND` in both, and a test pins that the two places cannot drift
      again. The readout's own line of keys was the only lower-case sentence on the glass (`M mute [ ]
      music - = sound`); it is caps like the rows above it, and the comment above it no longer claims there
      is no settings page. **`1 KILLS`**: both end cards join a count to a fixed plural, so a win with
      exactly one kill on it read `1 KILLS · 0 SHARDS · 1 BOSS` - `countWords` now says `1 KILL`, and the
      win this pass reached is the test. The HUD wrote `TIME 902s` while the card the same run ended on
      wrote `CLEARED IN 15m02s`, and `clockWords`'s own comment argued that a fifteen-minute run deserves
      better than `902s`; the wording moved to `core/words.js` (the palette's argument again: the page and
      the glass may not read each other) and the HUD reads it, with a test comparing the two clocks off one
      win. In the title's control list, two rows were the only ones joining their clauses with a comma -
      `PICK A CARD WHEN IT IS DEALT` and `GIVE THE RUN UP WHILE PAUSED` now read like the ten rows beside
      them and say the same thing in fewer characters. And the codex said the sniper was `bolted down;
      draws a line, then fires down it`, which is both the semicolon of the set and a phrase nobody would
      pick; it `plants itself, draws a line, then fires down it`.
      **Left as it is, on purpose.** The developer's plate (`F3`) is lower case like a terminal and stays
      that way - it is a readout and not a sentence, and the test file says so rather than leaving it
      unexplained. The one thing in the harvest that still reads telegraphically is a wreck's build line
      when the run took no cards at all (`WISP · PULSE · BUILT FROM · NO UPGRADES`); it was left alone
      because the only fix that reads better would split one sentence across two modules, and `NO UPGRADES`
      is the same clause the banished lines are said with (`NO TETHER`).
- [x] Measure every line of interface type, and make the quiet ones legible. (**The arena has had a
      colour ruler for five milestones and the interface has never had one**, which is how ten of the
      game's lines came to be written at 2.4 to 4.4 to 1 against the field they sit on - every one of them
      deliberate: the codex's undiscovered rows (2.43, 2.96), an award not yet won (2.82, 4.42), a ship the
      purse has not bought (3.22, 4.12), a settings row's own explanation (3.65), the mixer's quiet slider
      (3.05) and the banish tab (3.31). `tools/contrast.js` is the ruler - the WCAG 2.1 relative-luminance
      ratio, 4.5 to 1 for a line you read and 3 to 1 for a heading of 24px or more, because a line of type
      you cannot read is a fact the game is not telling you, and not a colour-vision question in the way a
      red body against a red sky is - and the Oklab step is printed beside every number so an interface
      figure can still be compared with an arena one. **The page half is read out of `index.html` itself**:
      every `color:` declaration in its stylesheet, its size resolved through the same inheritance a
      browser would use, dimmed by whatever `opacity` its own rule sets, composited over a veil parsed out
      of the same file - so the audit cannot drift from the page and a new line of type is measured the day
      it is written. **The glass half is a table** of the 27 lines `src/render/` paints, every colour read
      from `core/palette.js` by name and every plate a palette entry (`plate`, `plateDeep`, `chipFace`, and
      a test refuses an inline rgba plate in the renderer), pinned to the drawing twice: once by reading the
      function that paints it, once by painting the mixer readout in a test and reading the ink and the alpha
      back off the canvas stub. That pin is not decoration - the tab had been measured in `cardEdge` while
      the code had long since started painting it in the card's own key colour, so one of those ten failures
      was a phantom and nine were real. **What changed on the screen**: the quiet rungs are quiet in colour
      and no longer in darkness, because a line under the bar is not a quiet line, it is an absent one - the
      page's body blue went 6.46 to 7.05 and its numbers 5.03 to 5.60 so the ladder stayed stretched, and the
      eight dim rungs came up to 4.7-5.6 with the step below the rung above them intact (the glow, and not
      the colour, is the mark of a thing earned: it says so in the CSS and in a test). The mixer's untouched
      row went from alpha 0.5 to 0.7 - 3.05 to 4.82, still half as lit as the row you just moved - and the
      banish tab's cold ink from the card's blue to the interface's secondary text colour, 3.31 to 6.43.
      `tools/contrast-check.js` prints the whole thing (`--all`, `--strict`) and `test/contrast.test.mjs`
      holds it in 13 tests, including a named list of the five lines that are meant to be near their bar.
      Suite 1985 to **1998**, and the reference run traces the same bytes because nothing in `game/` moved.)
- [x] Release `1.0.0`. **Done.** The last milestone-10 item this project could take by itself: the two
      budgets it wanted re-checked were checked the same session (`tools/alloc-probe.js` - 4 gated loads,
      the dearest step 735 B, PASS; `tools/perf-probe.js` - 4 gated scenes, the worst step 0.103 ms and
      the dearest mean 3,407 operations, PASS), the whole suite of 2,043 tests passed, and a full headless
      run plays through to the cap. The only item left in this milestone is the browser half of the
      performance pass above, which needs a screen and a person in front of it.

### After 1.0
Keep going with whatever makes the game better. Ideas: new enemies, a fourth boss, challenge modifiers
(double speed, one hull, no dash), a second arena with obstacles, more ships, more synergies,
a replay viewer driven by the seed and recorded input. Write new items here before starting them.

- [x] A new area-denial body: **PULSAR**. A pink five-point star, 24 px, that holds a stand-off band at
      220-320 px. Every 3.4 s it marks the ground the ship is standing on for 0.9 s, then drops the
      game's own blast there (radius 96, damage 5, shove 220). The mark is fixed when the wind-up starts,
      so walking out of the circle is the answer; the body stands still while it waits and can be hit by
      its own blast if the ship leads the mark back over it. The warning is the same dashed floor
      grammar as a bomber's death zone, in `drawBlastZones`. `updatePulses` pays the queued marks after
      `updateEnemies`, because a blast removes bodies and may not run inside the crowd walk; the swarm
      test caught the first version doing exactly that. From 9:20, cost 8, weight 1. Reference:
      `74,459 / level 57 / 3,938 kills / 5,070 shards / hull 2` (was 74,748 / 3,997 / 5,068 / 3) - a
      late, rare body that removes a little score from the blast's own kills, not a difficulty lever.
      Five tests in `test/pulsar.test.mjs`; session 199, NOTES.

- [x] A fourth synergy: **TRIBUTE**, mines 3 + magnetar 3, and the first of the four that is not about
      a death: **the loot pays for the ground**. Every crack in the field lays another row behind the
      ship - `game/mines.js layOnCrack`, which is the beat's own `layDrop` and nothing else - so the
      card adds no damage number and no radius, and the ground it buys is priced by the mine line.
      The first version of this card was a **tripwire** (a crack lit the fuse of the nearest standing
      mine) and was measured out: 8 seeds, 5m, parents held at 3 + 3, **0.979x damage / 0.986x score**
      while 281 mines went off against 200, because the nearest standing mine is the row the chase is
      already walking into - a trap pulled early is a trap wasted. TRIBUTE as shipped reads **+5.5%
      damage dealt at a 2m window** (1.055x dealt, 1.011x free) and nothing at 5m, where the build
      out-kills its spawner and the damage column is a ceiling: 6.5x the mines going off moved it 1%.
      Six tests in `test/tribute.test.mjs`, the parents in `test/synergies.test.mjs`, and the fourth
      award **QUARTET** (hold every synergy in one run, 240 dust) so the table has something to award.
      Session 207, NOTES.

- [x] `tools/line-ab.js` grew a **`crowd` column** - the mean bodies standing, and the mean share of
      the arena's budget they were worth, sampled every frame of every run - because session 207 priced
      a synergy at 0.994x/1.017x of a run's damage with **six and a half times the mines going off**
      and had no way to say why. `game/waves.js` is a budget and not a clock: once a build kills
      everything the arena sends its crowd falls under the budget, the arrival rate becomes the ceiling
      and the damage column stops being a measure of the card. A five-minute row reads 58% of budget,
      a two-minute row 82% - which is the difference between a reading and a ceiling, and it is now
      printed. One test in `test/line-ab.test.mjs`, held against the budget and not against the code.
      Session 208, NOTES.

- [x] **Teach the bot to see the PULSAR's mark - and then pay for the re-baseline.** The arc's ceiling
      ("no one kind is the whole game", PLAN 10) is read on the careless hand, where it passes: WEAVER widest
      at 37%. Read it on the thinking hand and it **fails at PULSAR, 41% of deaths** - 17 of the 41 aware
      deaths on seeds 1-48, median death 8m16s, six runs winning the schedule (session 216, NOTES). Every
      one of those 17 reads `blast` and none reads `body`, which is the tell: the pulsar marks the ground the
      ship stood on and drops the blast a beat later (`kinds.js`, stage `mark`), the mark is drawn on the
      floor for a player to walk off (`render/entities.js`), and `tools/headless/threats.js` has **zero**
      entries for it - the bot dodges shots, darter lines, spitter mouths and bomber circles and simply does
      not see a fuse burning under its own feet. So the metric is not the game's: a third of the thinking
      hand's deaths come from the one mechanic the hand is blind to, and until that is fixed no ceiling, no
      ladder and no `line-ab` row can be read on the aware hand as a statement about fairness. The fix is
      small - a zone threat with a fuse, the same shape as the bomber's circle. The expensive half is what
      it moves: the aware bot is the yardstick every card in `balance.js` was priced with at the five-minute
      rule, and `tools/simulate.js --seed 20261006` is the reference run, so teaching it to dodge the mark
      re-baselines quotes across the whole deck. That is a session of its own, deliberately, and not a side
      effect of a diagnosis.

      **It is done, and the cost was smaller than feared but not zero** (session 216 priced it with a throwaway
      prototype; session 217 shipped it). Three facts came out of measuring rather than guessing. First, the
      reference run moves **73,953 → 74,371** - +0.6%, same level, same build, same hull - and *nothing stores
      that line*: it lives in prose in this file and in `NOTES.md`, so no expectation had to be chased down. The
      version that only moved 74,214 was the prototype's own bug, caught by the test in the end - see below.
      Second, five-minute rows are **byte-identical**, which is the important one: the pulsar arrives at 560 s,
      so `--seconds 300` cannot contain one, and the standing pricing rule from session 208 means the deck's
      quotes did not need retaking. Third - and this is where the earlier draft of this note was wrong - the
      long window moves a lot: the same `mines` row at its default 900 s went from **3 of 8 seeds alive** to
      **8 of 8**, dealt 0.898x → 0.979x, free 1.207x → 1.025x, because a fifteen-minute run is where pulsars
      live. Four comments in `balance.js` still quote that window, and each of them already says out loud that
      it was taken before the five-minute rule, so nothing recorded is now lying; but nobody should try to
      reproduce those four numbers with today's hand, because they cannot.

      And the hand's own arc, on the shipped code rather than the prototype, corrected far more than the
      ceiling: on 48 aware seeds the deaths went **41 → 24** and the runs that beat the whole schedule
      **6 → 23**, because the prototype had the same dead-centre hole the test later caught and half its
      benefit was the bot still standing on live fuses. **PULSAR's share of that hand's deaths fell from 41%
      to 4%** - seventeen deaths to one - so the enemy session 216 suspected of being over-tuned was never
      over-tuned at all, and the ceiling now passes with room: the widest killer is **DRIFTER at 29%**, against
      the 40% limit. On the default careless hand (48 seeds) the same fix moved the middle death from 2m17s to
      **2m36s**, schedule wins 2 → **4**, PULSAR's share of hull loss 16% → **12%**, and the ceiling is again
      DRIFTER, at **36%**. Note what is now at the top of both tables: not a late-game mechanic but the
      plainest drifting body in the game, close to the ceiling on a careless hand. Runs die by walking into
      things. That is the next thing worth a look, and it is a different question than the one this item was
      about.

      What shipped is not the twelve-line prototype. `kinds.js` now exports **`markOf(enemy)`** - the place, the
      reach read out of the balance row, and how far the fuse has run - and `isMarking` is gone, since one
      accessor saying the whole thing beat two saying half of it. `render/entities.js` draws the circle off
      `markOf` instead of working it out again, which turned out to be a **real visual bug fixed on the way**:
      the old arithmetic was `1 - timer / stageTime`, and a `ready` mark carries the countdown to the *next*
      mark, so that number came out negative, was clamped, and the circle drew **faint on the very step the
      blast fell** - the one moment the tell matters most. The threat itself lives in `threats.js` with two new
      `SKILL` numbers (`markRoom` 36, `markWeight` 1.4, measured on the 48-seed arc and written down where they
      sit), and dead centre is handled: a mark is stamped on the ship's own place, so the radius is nothing
      exactly when the ship most wants a way out, and the dodge falls back on coming away from the body that
      drew it. Two tests guard all of it - `markOf` against the balance row, and the drawn circle against the
      promise, including the faintness regression, which fails when the old arithmetic is put back.

- [x] **Who is really the biggest killer: DRIFTER, and nobody had looked.** Session 217's two 48-seed arcs put
      the plainest body in the game at the top of both tables once the hand can see a mark - 29% of the aware
      hand's deaths (7 of 24) and 36% of the careless hand's (16 of 44), that last one within four points of
      the 40% ceiling. Every killer table this project had ever printed said PULSAR, and every one of them was
      the bot failing to dodge a fuse, so the number was new and unexamined. Both readings came back, and the
      answer is that the table was accusing the largest crowd.

      **Reading one, is the hand leaving its own air on the table: no.** `personalSpace` was swept at
      ×0.7, ×1, ×1.5 and ×2 (91, 130, 195, 260 px) on 48 careless seeds at the 20-minute window, one knob at a
      time, and the drifter's share of the deaths went **28% / 36% / 28% / 46%** - it does not fall when the hand
      keeps more room; at twice the air it gets *worse*. So it is not an avoidance artefact. What the sweep did
      turn up is a caution about the band: the middle death **lengthens** with more air (1m48s, 2m40s, 3m27s,
      3m22s) while the runs that beat the schedule peak at the shipped value (2, 4, 0, 0). A hand that keeps its
      distance outlasts and under-kills. The shipped 130 px stays, being the one that wins; but a middle-death
      figure moves by about a third on that knob alone, so a band reading is a reading of the hand as much as of
      the game, and it should be quoted with the hand's own numbers next to it.

      **Reading two, was one ever there to walk into: that was most of it.** `tools/killer-shares.js` now
      samples what the arena was made of all the way through the same runs and divides a kind's share of the
      deaths by its share of the crowd. On the careless hand the drifter is **50.5% of the arena and 36.4% of
      the deaths - 0.72**, and on the aware hand **38.7% and 29.2% - 0.75**: fewer runs ended by drifter than
      its presence earns, on both hands, robustly. The bodies actually killing above their weight are the
      **weaver (4.50 careless, 4.21 aware)**, the **darter (3.93, 2.26)** and the spitter (2.59 careless). The
      aware table's top row is the Eclipse at **60.6**, which is the instrument working and not a finding: one
      final boss in 0.1% of the arena's minutes ended 8.3% of that hand's deaths, and that is what a last wave
      is for.

      The ceiling itself stays a raw share, deliberately. "No one enemy type owns the run's death" is a sentence
      about what a player remembers, and a body that is half the arena is memorable however harmless each
      individual one is; the index is a companion read, printed by its own tool, not a replacement verdict.
      Both are in `tools/difficulty-arc.js`'s header now so neither gets read alone again.

- [ ] **The weaver is the honest candidate for a dial.** Now that the shares have a denominator, one body is
      over-lethal on both hands by about the same amount: **weaver, 4.50 on the careless hand and 4.21 on the
      aware one** - 6.6% of the careless arena taking 29.5% of its deaths and 40.6% of its hulls, on 44 and 24
      deaths respectively (session 218, 48 seeds, 20-minute window). The drifter turned out to be scenery, the
      pulsar a blind spot, and the Eclipse is the Eclipse, so this is the first suspect with a denominator behind
      it - which is not the same as being innocent.

      What a weaver actually *is*, from its own balance row: **the fastest common body in the game** - 172 px/s
      against the drifter's 76 and the darter's 104 - with one hull, a wobble and `from: 0`, so it is in the
      arena from the first second and it kills by arriving at you at speed. That points straight back at the hand
      for a third reading, and a subtler one than the mark: `dodgeCrowd` pushes away from a body by **how far** it
      is and never by **how fast it is closing**, even though the same file models arrival time for a darter's
      lunge. A 172 px/s body crosses the hand's whole 130 px of personal space in three quarters of a second, so
      the fastest body is the one the threat model is structurally worst at avoiding - and the air sweep says so
      obliquely, because tripling the room does not reduce the weaver's share of the deaths, it **raises** it
      (28%, 30%, 33%, 33% across ×0.7 to ×2). Extra distance buys nothing when what is crossing it is fast.

      So the experiment is neither a nerf nor more air: put a closing-speed term into the crowd dodge and see
      whether the weaver's index falls toward 1. If it does, every killer table this project printed was skewed by
      a second blind spot and the balance was never the question. If it does not, the weaver is genuinely
      over-lethal and worth a dial - measured at the **five-minute pricing window** like a card rather than the
      arc's twenty, and remembering that fast-and-thin may be precisely the early pressure the game wants, in
      which case the fix is nothing at all.

      Taken at the **five-minute pricing window** the deck is priced at, which is what the item asked for before
      anything is tuned (session 218, same tool, same 48 seeds): the careless hand gives weaver **6.4% of the
      arena, 31.0% of the deaths - 4.80** and darter 4.29, against drifter 55.6% and 38.1% - **0.68**; the aware
      hand gives weaver **4.53**, darter 3.07, drifter 0.50. So the weaver's index has now been read four ways -
      4.50 careless and 4.21 aware at twenty minutes, 4.80 careless and 4.53 aware at five - and it sits between
      4.2 and 4.8 every time, which is about as stable a read as this project gets. Two cautions on that table:
      the aware five-minute batch only died **16 times**, under the floor of 20 the tool now prints a warning
      about, so its shares are directions rather than numbers; and at five minutes the late kinds are simply not
      in the arena, which is correct for a pricing question and misleading for any other.

      **The experiment has since been run as a probe and put back** (session 219). A body's `px` is where it stood
      when the step began, so `x - px` is where it is actually going, and the ship's own step taken off that makes
      a body merely keeping up with a fleeing ship read as what it is - nothing. Measured at the five-minute
      window on both hands, then reverted; the reference run came back to 74,371 to the digit. Three answers:

      - it does **not** dissolve the weaver - **4.80 → 4.30** on the careless hand, still far over one, so the
        small fast bodies are at least partly what they look like;
      - it does change **which** body is named: the darter takes the top row at **5.28**, above the weaver;
      - and it strengthens the hand more than anything else here did - the aware hand's deaths inside five
        minutes fell from **16 of 48 to 6**. That is the strongest case in this file for improving the yardstick
        before tuning anything with it, and it is the number the whole-deck bill has to be weighed against.

      The fourth thing it taught is the uncomfortable one. The **tank** went from 0.08 to **0.76** - nine deaths
      where it had one - with nothing whatsoever changed about the tank. A killer index is a property of the hand
      *and* the game together, not a constant of the game: whichever way a hand steers, some body ends up paying
      for it. So any claim that a kind is over-lethal has to name the hand that measured it, and one hand's table
      is a hypothesis rather than a verdict. The weaver survives that test and the drifter never was in question;
      what happens next is a decision about the hand first and the balance second.

      One warning about the bill, reasoned rather than measured. The mark fix of session 217 was cheap because the
      pulsar arrives at 9m20s, so the five-minute pricing window never contained one and no card quote moved. A
      closing-speed term is the opposite case: the crowd dodge runs from the first second of every run, so a hand
      with one in it would re-baseline **every** quote in `balance.js`, five-minute rows included - the whole
      re-take, not a footnote. Do it once, deliberately, with the suite's expectations in mind (nothing stores the
      reference line, session 217), or do not do it at all; a half-retaken deck is the one state worse than either.

- [ ] **Give the crowd dodge a closing-speed term - as a yardstick fix, judged as one.** The probe in the item
      above (session 219, since reverted) showed what shipping it would buy: the aware hand's deaths inside five
      minutes fall from **16 of 48 to 6**, which is a larger change to the measuring instrument than anything
      else in this file has produced in weeks, and it makes every quote sharper rather than different. It is not a
      balance change and should not be sold as one - the weaver stays over-lethal after it, so it settles no dial.
      The price is the one written below that item: it runs from the first second of a run, so the whole deck of
      quotes is retaken, not a footnote. Do it in one pass with the re-quote in the same session, or leave it
      alone; and keep in mind what it moved while it was at it - the weaver barely, the tank ninefold - because
      that is the shape of what a hand change does to a killer table.

- [x] **Flown every ship against every gun, which is how the NaN hull was found.** 2026-12-06: `test/every-ship-gun.test.mjs`
      flies the 5 ships x 5 guns the hangar offers (25 combinations, seed 20261006, 30 s each, aware hand) and checks
      each one scores, kills, and keeps its ship and its crowd on the board. Nothing in the suite had flown the matrix:
      every earlier test picked the rig it was about. Proven to bite by a mutation that broke a kind row - and the
      break it found is the next item, which turned out to be a fault in the mutation itself (session 223).

- [x] **A body with a non-finite hull could be killed twice, and the game throws on that.** The bullet loop re-checks
      that a body from its stale grid list is still alive with `hp <= 0`, and NaN fails that comparison, so a NaN body
      was let through, died (`NaN > 0` is false), and a second shot in the same step killed it again - `removeEnemy`
      throws deliberately, so that is a crash and not a miscount. `game/bullets.js` (both its filters), `game/beams.js`
      and `game/blast.js` now ask `hp > 0`, which reads a hull that is not a number as not-alive and changes nothing
      about a body with a hull: the reference run is unchanged at 74371 (seed 20261006, 2026-12-06). `test/live-body-filter.test.mjs`
      is the rule, and it is a source rule because the window is a single step wide inside `updateBullets` and no
      stable fixture could be built for it. **Corrected by session 223:** no shipped row can produce a non-finite
      hull. The NaN came from the mutation, which appended `//` to the middle of a row's line and so deleted that
      row's `hull` field on purpose - `Math.ceil(undefined * ...)` is NaN. Nothing here is undone by that: the
      safe spelling costs nothing, and `test/row-numbers.test.mjs` now catches a row that loses a field, which is
      the mistake that actually happened.

- [x] **Audited every division in the sim, and put the rule on the table rather than in the code.** 2026-12-06: 74
      sites in `src/game` have a runtime value under the bar, and every one of them is already guarded - `|| 1` on
      the shove and aim maths, an early `if (... === 0) return` for the steer and share readings, and the crowd
      separation loop's `d2 > separationEpsilon`, which is why two bodies in exactly one spot are left overlapping
      instead of pushed in a direction that does not exist. Nothing to fix there. `test/row-numbers.test.mjs` is
      the surviving rule: no number in `BALANCE` under a divided-by name may be zero, every number in it must be
      finite, and a zero **speed** stays legal - asserted for `kinds.sniper`, `bosses.warden` and
      `bosses.hive.cells`, which are bolted to the floor on purpose. All four rules proven to bite - and the fourth
      one (session 223: every kind row carries a finite `radius`, `speed`, `hull`, `score`, `drop`, `from`, `cost`,
      `weight`) is the one that names the mistake that started all this, a row that lost its `hull`. Two divisions
      stay unguarded on purpose (`1 /
      shotsPerSecond` in `player.js`, the same divisor in `tally.js`): a zero fire rate would mean a gun that never
      fires again, not a crash, and the table rule now rules that row out.

- [x] **`tools/mutate.js`: the body table, one bad number at a time.** 2026-12-06. The lesson session 222 wrote
      down (a mutation that appends a comment to a row line is a lie about the row) became a tool instead of a
      warning: it writes a bad value over `BALANCE.kinds` **in memory** - which is what a row is at run time,
      since `KINDS` in game/kinds.js holds these same objects - and flies one mutant per flight in one boot,
      swapping the patch in and out between batches. Each flight is planted with ten bodies of its own kind
      (half on the glass, half off it), because otherwise the wave director decides what a mutant touches: at an
      eight-second window **144 of 176** mutants were never exercised at all, which the tool now says out loud as
      "never exercised" instead of letting them read as passes. Full sweep, `--prove --seconds 12`, 2026-12-06:
      **176 flown, 0 fatal, 23 degenerate rows** - 22 of them `hull = 0` or `hull = -1` on every kind, which put
      bodies in the arena that no shot can finish, and one `cost = -1`, which lets the director over-fill (52
      bodies against a budget of 50). `--prove` rides a control and three known-bads on the same boot, so "the
      sweep found nothing" can be told apart from "the sweep cannot see". `test/mutants.test.mjs` keeps a slice
      of it in the suite, and both ways of breaking that slice were checked: blind the checker and it fails,
      put the old `hp <= 0` guard back and it fails.

      It also found one shipped crash, and that was the point. `render/indicators.js` turns an off-screen body's
      angle into a ring slot; a NaN angle picks `SLOTS[NaN]`, which is `undefined`, and the frame went down on
      `slot.threat` - while the line above it, `weight <= 0`, waved the NaN straight through, the same
      NaN-blindness as last session's `hp <= 0`. The loop now declines a body whose position it cannot read,
      which also means the honest failure is `core/grid.js` refusing to file an item at NaN,NaN - a message that
      names the problem - instead of a painter's `undefined` three steps downstream. Reference run unchanged
      (74371); paint-only for any state the shipped table can reach, so no release of its own.

- [x] **The mutation sweep reads the weapon rows and the ship rows too.** `tools/mutate.js` started as a body-table
      sweep (session 224), which left the two tables a player edits numbers in - a gun's cadence, a ship's hull -
      still never exercised by anything. Extending it needs more than a new list of rows: "did the game survive"
      is not the only question a weapon row asks, so each table gets the check that belongs to it. A weapon mutant
      has to leave a gun that still **does damage** (and the shot count rides along as a diagnostic only, because
      `arc` and `lance` have no pooled shot to count and were being mislabelled until that was fixed), and a ship
      mutant has to leave a ship that **moves**, since a `maxSpeed` of zero is a run that stands there. And a
      flight that ended in under a second is now a mistake in the table rather than the game failing: a ship whose
      own `hull` is zero dies on the first frame and deserves to be named, not treated as a fault in the game.
      Full sweep, `--table all --prove --seconds 12`, 2026-12-06: **290 mutants flown, 0 fatal, 49 degenerate
      rows** (23 body, 21 gun, 5 ship), about 43 s of wall clock.

      It turned up two things, one in the game and one in the tool. **The game**: `player.js` clamps the steering
      vector with `targetX *= maxSpeed / wanted`, and with a negative ceiling the standing-still case runs (`0 >
      -1` is true) and divides by zero, so `0 * -Infinity` turned the ship's velocity into NaN on the first frame
      the sticks were let go - and the next shot out of the muzzle asked the broad phase about a place that is not
      anywhere. `wanted > 0` is now part of the clamp; it cannot change anything for a ceiling above zero (the old
      test already implied it) and the reference run is unchanged at `74371` to prove that. **The tool**: verdicts
      were being read out after the whole flight list came back, so a mutant that throws took the summaries of
      everything that flew before it down with it - asking for `--prove` silently dropped **26 of 49 findings**,
      because one of the known-bads is the NaN speed and it throws on the grid's own assertion. Each batch is
      judged as it lands now, and `test/mutants.test.mjs` asserts the gun and ship verdicts come back even with
      that thrower riding at the end of the list; deleting the per-batch judging makes all four of its tests fail.

- [x] **The game's tables have to keep fitting the boxes the save remembers.** 2026-12-06: `core/save.js` judges a
      list whole - one entry out of shape, or more entries than its ceiling, and the whole field is refused, and
      `remember` **throws** rather than trimming, and the two callers that bank lists (game/awards.js:320,
      game/codex.js:192) do not catch. So the day the sixty-fifth award is added is not the day a player loses an
      award; it is the day every run end throws. That edit is waiting in the ordinary future - awards, codex rows
      and cards only ever get added - and the other way the same thing happens is a list remembered by the wrong
      column: the store's names are lower case and short, and card ids are not (`thermalShock` is a good id and an
      impossible name), which `codex.js` already handles by storing `slugOf(id)` and which nothing had ever kept
      honest. `test/save-ceilings.test.mjs` now puts every list the game really writes through the store and
      compares what comes back: the awards rack (**32 of a ceiling of 64** - a ceiling that already had to be
      raised once, from 32), the codex's 14 hosts and 22 lines against 96, the 5 ships and 4 perk lines against
      32, the 20 runs `history.keep` asks for against 64, and a best per each of the 9 challenges. Its last test
      refuses a 4,000-name list on purpose, because a round-trip test run against a store that would accept
      anything proves nothing. Four bites, one test each: `MAX_AWARDS` down to 16, `slugOf` returning the raw id,
      `history.keep` at 100, and the ceiling check deleted from `names`.

- [x] **One door into the loss of a hull, and it keeps all five promises.** 2026-12-06: session 230's rule was
      that a warning says something; this is the harm side of the pair. `hitPlayer` in `game/player.js` is where a
      hull goes down, and it does five things at once - it names what took the hull (which is why the over screen
      can say), makes a sound, shakes the room, stops the frame for the longest freeze in the game, and opens the
      grace period that stops two hulls going on one mistake. A hazard written anywhere else can cost hull in
      silence: `world.player.hull--`, no cause, no freeze, no grace, and the next hit landing a frame later. So
      `test/one-hull-door.test.mjs` holds three things: the only places a hull is written anywhere in `src` are
      the hit, the death zero, the heal, and the run's own plating and challenge override (**five writes**
      measured today); the door still does all five of its things; and every channel that knocks - **five of them,
      a body, a shot, a beam, a blast and a boss's arm** - checks `isInvulnerable` in its own function first. All
      three were proven to bite: a stray `ship.hull -= 0` in `blast.js`, deleting the door's `shakeIt`, deleting a
      channel's grace check, and deleting a channel outright each fail exactly one test. Writing it turned up a
      count that had been lying: `node --test` counts **every** file under a directory called `test` as a test
      file, so the two shared helpers added last session were being run as empty passing tests and the suite total
      was two more than the number of tests in it. They live in `tools/testing/` now (which is also where the new
      `source-scan.mjs` went, so the two source-reading rules share one function slicer instead of writing their
      own), and the honest number is **2785**.

- [x] **Every warning the game gives, it gives out loud too.** 2026-12-06: the audio twin of session 220's
      tell-clock rule. A warning is the only span in which a player is being asked to decide, and the screen is a
      crowded place - a body mid-wind-up in a crowd, or in the Eclipse's night, is a shape that gets missed - so
      a tell that exists only in pixels is a tell half the players will not get. `test/announced-warning.test.mjs`
      finds every place the sim starts a warning clock (always a paired `timer`/`stageTime`-or-`beat` write today,
      with the duration naming a warning row) and requires the function that starts it to ask for a cue:
      **11 starts, 10 cueing in their own function, 1 in a group** - a hive lighting a share of its cells on one
      beat (`lightTheCore`) is announced once by `lightCells`, which is flock.js's own decision said out loud
      ("twenty bodies drawing a warning each would be a wall of noise"). That exception is checked rather than
      trusted: the caller has to cue or the test fails, and it was proven to fail by deleting the caller's cue -
      as were a deleted pulsar cue and a clock hidden behind a local variable, which is what the assertion on the
      count of 11 is for. Two things came out of writing it. The first is that my first two readings of this were
      both wrong in opposite directions - scanning the *table* for a `sound` beside each warning row called 13 of
      19 warnings silent, because the game names those sounds `markSound` and `wind.sound` rather than always
      `sound`, and a first version of the code scan called 9 of 11 silent because its enclosing-function slicing
      was broken. Both were fixed by reading the code rather than the shape of my scan's output. The second is that
      the warning taxonomy is now one thing (`tools/testing/warning-taxonomy.mjs`) shared by the floor test and
      this one,
      and it gained `brace`: a swarmling pack's telegraph *is* its bunching, so `flock.brace` - 0.7 s - is the only
      warning that kind gives, and body warnings went from 4 to 5.

- [x] **The night cannot eat a promise that does not walk.** 2026-12-06: `render/darkness.js` punches holes for
      the ship, every shot and bullet, the boss's own bodies, its door, its blades and its call marks - and covers
      up everything else in the world pass, including a body mid-telegraph. `test/darkness.test.mjs` already priced
      the lit circle (`light.ship`, 300 px) against the fastest thing that *walks* at you, but four attacks do not
      walk the whole way, and the question of whether the dark swallows one of their warnings is a fairness
      question, so it was looked for before it was argued. Looked: seed 20261006, aware hand flown past the end of
      the Eclipse, every frame sampled - 1295 frames of dark, a crowd that peaked at 4 bodies, and **not one
      telegraph running** (a director that holds waves while a boss is out, in game/waves.js, means the night is
      fought against leftovers). Argued: each of the four is built out of the same numbers as its own harm, so the
      table settles it. A darter cannot begin a hunt outside `hunt.commit` (430 px) and its warning line is drawn
      as far as the lunge actually goes (243.4 px at base speed), so the furthest out its lit tip can be is 186.6 px
      - and scaling a darter up only pulls that tip nearer. A swarmling's telegraph is its pack bunching, which it
      does at `keep * braceKeep` = 31 px from the ship, so the dive was announced from inside the light however
      fast it is. A sniper's band is drawn edge to edge through the ship - `drawLocks` says a player who cannot see
      the sniper is still entitled to see the line - and its lock holds for 1.25 s. A spitter spits from 330 px,
      just outside the light, but its shot carries its own light and takes 1.22 s to arrive. All four are
      `test/darkness.test.mjs`'s now, each one proven to bite by breaking its row.

- [x] **The telegraph floor was a sentence in the table; it is a test now.** 2026-12-06:
      `BALANCE.bosses.telegraphMin` promises "nothing a boss does may land less than this far after it was shown.
      Every phase of every boss is held to it", and nine rows say they are held to it - and **nothing read the
      value**. `game/bosses.js` sets every boss timer to the row's own `windup` verbatim and no code anywhere
      scales a windup with difficulty or anything else (checked, not assumed), so the table number *is* what the
      player gets and the floor only had to be checked against the table. `test/telegraph-floor.test.mjs` does
      that, and writes down the taxonomy session 220 said was missing: a **warning** is a span in which an attack
      is announced and cannot yet hurt you (a spitter squaring up, a sniper's lock, a boss wind-up), a **danger
      window** is a span in which it already can (a sniper's beam after the lock at 0.30 s, a committed darter
      lunge at 0.45 s, a warden beam mid-sweep at 0.22-0.26 s) and shortness there is the attack being an attack,
      not a bug. The two are told apart by the names the rows already carry honestly - `windup`, `warn`, `fuse`,
      or a duration under an `aim`/`wind`/`warn` row - so nothing was hand-copied: 14 boss phase warnings plus the
      2.6 s arrival warning (minimum 0.7 s against the floor of 0.6), and 4 body warnings (minimum 0.45 s, the
      spitter's wind-up, against a decided floor of 0.4 s - a quarter of a second to notice and start moving,
      plus room to act). The body floor sits *under* the shipped minimum on purpose: a line the game cannot cross
      by accident, not a number tuned to one row. Every phase of every scheduled boss is also required to have
      *some* warning, which is the assertion that caught a renamed `windup` in the bite-checks, along with a boss
      windup at 0.4 s and a spitter wind at 0.3 s.

- [x] **The deck's own numbers, and two `drifting` thresholds that were not thresholds.** 2026-12-06: the sweep
      gained `--fields all` - every number a row carries, rather than the handful each table names by default - and
      the widest flight it can make is now **502 mutants, 498 flown, none fatal, 52 degenerate rows**
      (`tools/mutate.js --table all --fields all --prove --seconds 8`). The deck's own numbers found a second real
      one: `turret.drifting = -1` planted a crew at NaN and the grid refused to file it. `drifting` is the speed
      below which a ship counts as standing still - below it the road is the ship's nose, above it the road is its
      velocity divided by its own speed - and a negative threshold calls a standing ship a moving one and then
      divides `0 / 0` to find out which way it was going. Both halves of that arithmetic are floored now, in
      `roadOf` (`game/turret.js`) and in its mirror `falloutOf` (`game/mines.js`, which drops mines backwards along
      the same road), and each file says why in its own comment: floored, a threshold of none or worse means what a
      row like that can mean, which is that any movement at all counts. `test/turret.test.mjs` and
      `test/mines.test.mjs` each fly the case and take the floor back out to prove it bites. A third finding is
      worth writing down because it nearly was not believed: `burn.bite = -1` reports "nothing died", and the
      reason is not a dead gun - `game/burn.js` reads `bite` as a share of a shot's damage, so a negative one
      *heals* everything it burns and the ship's own damage is undone faster than it lands. The wording of that
      finding used to be "the gun did no damage", which was the wrong explanation of a thing the tool had seen
      correctly.

- [x] **The sweep ranks up a card, so the deck gets mutants too.** The 22 lines in `BALANCE.upgrades` are the most
      edited numbers in the game and the sweep could not reach them: the bot answers a level-up from whatever three
      cards are dealt, so waiting for a specific line to show up would need a long flight per mutant and would still
      cover nothing on most seeds. No waiting is needed, and that turns out to be a fact about the game rather than a
      trick: `upgrades.js`'s `takeOffer` does one thing to the run, `world.upgrades[id]++`, and every card's effect
      is derived from that number when it is used - no on-pick side effect to miss. So a card mutant grants its own
      rank on the flight's first frame and the whole flight runs with the broken card in the build. Default field is
      `step`, the number each rank adds, because that is the one every line has (44 mutants); a line's own numbers -
      `--table upgrades --fields cycle,radius,fuse` - are one flag away. `ranks` is deliberately not mutated here:
      a line with zero ranks is a line that is switched off, which is a content decision rather than a mistake, and
      the grant path does not consult it anyway.

      It found one on its first run (36 mutants at two bad values, 2026-12-06): `orbitals.step = -1` sized the
      drone array to a negative length - `game/orbitals.js` sizes `ring.drones` to `step * rank` - and threw
      `Invalid array length`, taking the flight and everything queued behind it down with it. `countOf` in
      `upgrades.js` now answers a count as a countable number (whole, never less than none of them), which is the
      identity for every build a real run can reach - the reference run did not move - and is tested at -1, -0.5
      and 1.5 in `test/orbitals.test.mjs`. The other two findings read as they should: a negative `step` on
      `damage` or `fireRate` leaves the ship flying and its gun never hurting anything, which is a bad row rather
      than a crash. The whole sweep is now **326 mutants, none fatal, 51 degenerate rows**.

- [x] **Input tapes, recorded and proven.** PLAN's replay viewer is "the seed and recorded input"; the
      seed half has been true since milestone 1 and the input half is what was missing.
      `tools/headless/record.js` writes a run's hands down - every event the harness is handed, stamped
      with its frame, plus the state digest `--trace` already prints every `every` frames - and
      `playTape` boots the same seed and fires them back with **no bot involved at all**: the tape is the
      hands. `tools/replay.js` is the door (`--record`, `--play`, `--roundtrip`). Five minutes of the
      aware bot (18,025 frames, 19,784 events, 1.6 MB) replayed in a separate process agreed at all 299
      checkpoints; so did two runs that ended in death, including the frames after. What this buys is not
      the viewer yet; it is the invariant every tool here already assumes and nothing but the reference run
      ever checked - that a seed plus an input tape is the run, byte for byte - now runnable on any seed
      and any hand. One harness change came out of it: a browser's pointer is where its mouse event says it
      is, so the stub's is too (harness.js `fire`), which is what lets a replayed tape aim.

      **A tape can now say what its frames cost** (session 235, tape version 2): `times`, the length of every
      frame in ms, which a reader has to spend because a frame's length is what decides how many whole steps
      it carries and therefore which step each recorded press lands on. `playTape({ pacing })` and the viewer
      both spend a tape's own times, and `tools/retime.js` plays one tape's hands on five clocks and says what
      each cost (seed 20261006, a 60-second aware run that ended score 2172 / level 12 / kills 141):

      ```
      pace     frame ms          game time      first check    ending
      smooth   16.70..16.70ms    59s game       never          score 2172  level 12  kills 141  play
      jitter   13.70..19.70ms    12s game       check 120      score 180   level 1   kills 13   over
      hz30     33.33..33.33ms     8s game       check 120      score 59    level 1   kills 4    over
      hz144     6.94..6.94ms      6s game       check 120      score 42    level 1   kills 3    over
      stall    16.70..250.00ms    8s game       check 120      score 90    level 1   kills 6    over
      ```

      Which is the plainest thing this line of work has found: **a tape is a trajectory, not a policy.** Three
      milliseconds a frame of wander and the hands in the tape are reacting to a world that stopped existing
      two seconds ago - the ship is dead at 12 seconds instead of running the minute. Version 1 tapes still
      play, and play exactly (`test/tape-pacing.test.mjs`, and `--play` of a retimed tape: 60/60).

- [x] **...and the viewer that watches one.** A page that steps a stored tape: it needs no new simulation,
      only a playhead over frames the game can already be handed, and it can draw from the same world a run
      draws from. Recorded runs are also the raw material the balance tools have never had - a real player's
      hands, saved out of a browser and flown against the bot's on the same seed.

      **The one thing measured about it (session 210, walking the real page under Chromium):** a browser
      does not step this game at a fixed rate - the frame handler is handed the real elapsed time, clamped
      at 100 ms (`sim.maxFrameDt` is `0.1`; several notes here had been saying 50 ms, and session 236 read the
      table) - while every headless tool steps at exactly 16.7 ms. So a tape recorded in a browser will
      *not* replay byte-identically here, and it is not a bug in either: the same hands met a different
      clock. That was the truth of a version 1 tape, which could only say which frame a press landed on; a
      version 2 tape carries what each frame cost and does replay exactly, which is what session 236 turned
      out and then used. It means the viewer has to choose, and the choice is the design:
      **watch** (dispatch the tape's events into a live, real-clock run - what a player expects, approximate
      by nature, nothing to prove) or **prove** (step the sim in lockstep from the tape at a fixed step,
      which is what `tools/replay.js` already does and what a scrubber needs to be able to go backwards).
      The honest answer is probably the second behind both, since a playhead that can only move forward is a
      video and not a viewer - but it needs a fixed-step door in `main.js`, which the game does not have
      today, and that is the first thing this item actually costs. Recorded headless tapes are exact either
      way, so the viewer can be built and checked against those before any browser-side recorder exists.

      **The fixed-step door is in** (session 233): `STARFALL.stepAt(ms)` hands the page one frame at a timestamp
      the caller chose, and the game stops scheduling frames of its own - the one the display had already queued
      is dropped, not run - until `stepLive` gives the clock back, with `stepMode` saying who holds it. The
      harness forwards all three plus `resetClock`, since a playhead laying down its own timestamps needs the
      same baseline a fresh page gets. Measured in a real browser: with a playhead in hand, 500 ms of wall clock
      moved the world `0.000 ms`; sixty frames at 20 ms a frame moved it 1.18 s; and a stepped frame paints for
      real (ship, bodies, HUD reading TIME 1s). Measured headless in `test/step-door.test.mjs`: the same 120
      frames, timed by a caller instead of a display, leave a byte-identical world - so what a viewer steps is
      what the player saw, and backwards is restart-and-step-forward, which `tools/replay.js` already does.
      What is left of this item is the viewer page, and the watch/prove choice above.

      **Built, and it proves** (session 234): `viewer/index.html` with `viewer/view.js`. The game runs in an
      iframe at the 1280x720 layout the headless tools use - scaled to fit the window, never re-laid out,
      because a tape's pointer means something in that layout - and the playhead drives it through the door
      above: rewind, one frame each way, play at 1-16 frames per display frame, a seek slider, and jumps to
      every checkpoint the tape wrote. The digest moved out of `bot.js` into `tools/headless/digest.js` so the
      page computes the *same* number the tools wrote the checkpoints with, and so the page proves as it
      steps rather than merely looking right. `prove` won, as it was always going to: going backwards re-mounts
      and re-steps, and the status line says what that cost.

      **What it cost to find out (2026-12-06, measured under Chromium):** a browser rounds a mouse event to
      whole CSS pixels - a `MouseEvent` built with `clientX: 640.9` arrives at a listener as `640`, while a
      `PointerEvent` built the same way arrives as `640.9` - and this game reads mouse events
      (`src/input/mouse.js`). A bot aims at a point it computed, not at a pixel a hand could have rested on,
      so an ordinary tape is finer than the browser replaying it can carry: on a 60-second tape the browser
      run parted company at frame 140, where its shot hit a body the recording's missed (`hp` 2 against 3),
      and they never agreed again - while the very same tape replays 59/59 headless. Not a bug in either.
      The answer is `tools/replay.js --round-pointer` (harness `pointerRound`), which records with a
      browser's aim: every pointer coordinate in the tape is then a whole pixel, `tape.pointer` says
      `'rounded'`, and the viewer proved it outright in real Chromium - **59 of 59 checkpoints agreed, rewinds
      included, verdict "identical to the recording"** at 2026-12-06, stepping about 55 frames/s in a
      sandbox that has only software GL. Rounding is not free and the page says so: the same seed and policy
      scored 1711 with a browser's aim and 2172 with an exact one, so the tools keep flying exact tapes and
      the viewer's read-out names which kind it is holding (`pointer rounded - every aim a whole pixel`, or
      `N of M aims fall between pixels`). Held by `test/tape-rounded.test.mjs` and one new test in
      `test/replay.test.mjs`; turning the rounding off fails two of them.

      The viewer is a tool and lives in the dev tree: `releases/` stays the playable game, and the page reads
      its tapes from disk (`?tape=`, a file picker, or drag-and-drop) rather than carrying one, because a
      60-second tape is 344 KB and every release folder would end up holding it.

- [x] **Record a run's hands in the browser, and save them out.** The viewer plays tapes the tools write; nothing
      writes one while a person plays. The recorder is the harness's `fire` seam moved into `main.js`: stamp
      every key and pointer event with the frame it landed on, hand back the JSON, and let a browser-saved run
      be flown against the bot's on the same seed - which is the raw material this whole line of work wanted.
      Session 234 made it easier than it looks: a browser's own pointer is already whole-pixel, so a
      browser-recorded tape would be provable in both places by construction, with no rounding mode involved.
      Session 235 paid the other prerequisite: a tape can carry its frame times (version 2), and both readers
      spend them - a jittered tape stepped through the viewer in Chromium matched all 60 of its checkpoints -
      so the recorder has only to write down what each of its frames cost the display and it will be exact on
      both sides without anyone asking a browser to be a fixed-step machine.

      **Built** (session 236): `src/input/tape.js`, hung on the game at `STARFALL.recorder` - `start` from the
      title screen (nowhere else a replay could start from), a frame count and a per-frame cost written by the
      game's own frame function, keys and mouse stamped with the frame they landed on, `stop`, and `save` to put
      the JSON on disk as `starfall-<seed>-<frames>f.json`. It is a developer's door, like `stepAt`: no control
      a player can press by accident, and the tape says which hands it saw - `pointer: 'rounded'` when every
      coordinate was whole, and a warning when a thumb or a gamepad was in play, because a tape that quietly
      left a hand out would be a tape that lies. It writes no checkpoints (a browser does not carry the digest);
      `tools/retime.js --stamp` replays the tape on its own clock and puts them in.

      Measured in a real browser (2026-12-06, `.scratch/recorder-probe.mjs`): a real page on a real - badly
      software-rendered - clock, frames from 0 to the clamped 100 ms (`sim.maxFrameDt` is `0.1`, not the 50 ms
      this file has said before), 647 frames and 493 events of a person's keys and mouse, dying at 9.3 s;
      `save()` wrote the file; **`tools/replay.js --play` on the stamped tape said 10 of 10 checkpoints agreed,
      "identical: the tape is the run", and the viewer page stepped the same tape to its last frame with
      10/10 agreed and nothing diverged.** Held headlessly by `test/tape-recorder.test.mjs` (5 tests: the format
      agrees with the readers', a recorded tape replays exactly, sub-pixel aims are labelled as such, a mid-run
      `start` is refused, and `save` degrades to handing the text back where there is no browser).

- [x] **Decided what window the deck is priced at**, because the crowd column showed that every
      `line-ab` quote carries one and none of them said which. It is not a free choice and the reason is
      worth more than the decision: **the ceiling is a property of how fast a hand kills, not of the
      clock.** `game/waves.js` grows its budget 64 points a minute; a hand that out-kills that drains
      the arena and its damage column becomes the arena's own payout. The aware hand gets there by about
      minute four - the reference run sits at **42%** of budget at its ten-minute cap. The `human` and
      `naive` hands never do, sitting at **89% and 87%**, because they die at about 2m00 and 2m45 first.
      So a long window can only be read on the one hand that survives to it, and that hand is past the
      ceiling there; and a short window on a weak hand is dominated by the survival cliff at its own
      edge - five free ranks of `mines` read **4.417x** score on the ordinary hand at 2m30, largely
      because they turn a 2m03 death into a run that outlasts the window. Neither end prices a card.
      The rule now, written where the quotes are taken: **aware hand, five minutes, printed with its
      share** - the one place that hand is both alive and near its budget (71-77% on the rows re-read).
      Fifteen-minute rows are endless notes. Weights are unchanged, deliberately: a line documented as
      needing a customer the bots do not have stays a floor until a human reads it, and no weight moves
      on data whose windows disagree by more than the card weighs. Session 208, NOTES.

- [x] Re-took the deck's remaining long-window quotes on the five-minute rule, same seeds, each with its
      share: `turret` free ranks read **1.168x score / 1.259x damage at 61-76%** against the +9% its row
      quoted; `attractor` 1.289x / 1.292x at 59-75%, and its own ten-minute window sits at **51%** of
      budget - which is why that row's instinct to leave the fifteen-minute window was right even though
      it blamed the deck running out of ranks; `tether` dealt 0.839x and free 1.010x, with its dealt row
      fuller (82%) than its own out row (68%) because a tether spends levels on not-killing;
      `bulletSpeed` on the swarm 1.029x dealt at 54%, still not 1.000x, which is all that row claims.
      **No weight moved**, and each row says so with its numbers: a size that moves with the window is
      not a reason to re-tune when the direction, the sweep shape and the reasoning all hold. Left alone
      deliberately: `pierce` on the arc and on the lance are byte-identical nulls - a mechanism proof,
      which a ceiling cannot fake. Session 208, NOTES.

- [x] A third synergy: **FROSTBITE**, chill 3 + damage 3. A body that dies cold is given the
      rank-five shatter early: the cold death comes apart for its frost's weight, chills what it
      catches and can chain, through `game/chill.js shatterAt`. The card reuses the shatter's own spec
      and adds no damage number; it is an unlock, not a second blast. `line-ab` (8 seeds, 5m, parents
      held at chill 3 + damage 3): **dealt 1.012x score / 1.032x damage, free 1.014x / 1.065x**;
      three tests in `test/frostbite.test.mjs` and the parents in `test/synergies.test.mjs`. Two
      earlier versions were measured and **withdrawn**: a dash-start nova (0 dashes in the bot, 0.977x
      dealt) and a leech-fed cold kill (1.000x free, full hull, 0.969x dealt). Session 200, NOTES.

- [x] A second synergy: **KINDLING**, burn 3 + leech 3. A body that dies alight counts **twice** toward
      the leech; the card carries the burn/leech colours on its frame and a flame-plus-diamond icon. It
      is dealt only when both parents are at rank 3, like THERMAL SHOCK. Adding the twentieth line made
      `world.upgrades` a dictionary and the alloc probe found the floor at **720 B a step** (the per-step
      leech read boxed); `newRanks` is now one fixed-shape literal, the floor is back to **16 B**, and the
      schedule's wall reads **349 B** on the full ten-kind tree (the 333 reading was before the later kind
      rows). The rank object is still held to `LINES` by a test, and the empty-arena floor is 16 B. Reference
      run unchanged at 74,748 / 3,997 kills. Session 194, NOTES.

- [x] A ninth challenge rule: **DROUGHT**. Each shard buys `xpMul` 0.6 of its experience; the score
      it pays is untouched. Applied at the one place a collected shard pays XP (`game/pickups.js`), so
      the build arrives slower and the run feels it before the score does. 24 seeds x 5m: **0.66x**
      plain's middle, plain winning **19 of 24** pairs (p = 0.007), deaths 15 against 14, hulls 67
      against 68. `tools/challenge-cost.js` judges it; the quote reproduces under `--strict`. Session
      196, NOTES.

- [x] A new support body: **MENDER**. A violet cross that stands off at 170-270 px and, every 2.6 s,
      patches the most wounded *other* body inside 120 px by 2 hull, never itself. It arrives at 8:20
      with weight 1 and cost 8, so it is a rare late-run problem rather than weather. `walksMending` in
      `game/kinds.js`; the cross is `CROWD_SHAPES.mender`; the mint ring is the pulse. Two tests in
      `test/mender.test.mjs` (one target by share of hull, never itself, no pulse without a wound).
      The reference run with it is `74,748 / level 57 / 3,997 kills / 5,068 shards` (was 73,354 /
      3,898 / 4,998 before the body); the 4-run batch survives its cap. Session 191, NOTES.

- [x] An eighth challenge rule: **PRESSURE**. The wave director's gap between one wave and the next is
      multiplied by `gapMul` at the one place it is drawn (`game/waves.js`), so the arena fills to the
      same wall and just stops being quiet as soon. 0.3 ships: 233% more waves, 48 seeds reading 0.96x
      plain's middle (plain won 28 of 48) with the cost in the deaths (34 against 31) and hulls (156
      against 132). The score is a wash because a wave field pays its own shards, so the rule carries no
      score quote and is reported unjudged by `tools/challenge-cost.js --gap`, like NO DASH. Session
      187, tuned in 189 and 190, NOTES.

- [x] Challenge modifiers: a harder set of rules for the next run, chosen between runs. Three of them,
      one at a time — **one hull** (the ship stands on a single hull, whatever the body and whatever the
      hangar's plating bought), **no dash** (the jump is gone, and the two lines gated on it are not
      dealt), and **a swift crowd** (every body and every enemy shot travels some share faster than it
      shipped). Each is a row in `BALANCE.challenges` plus a flag on the world that the simulation reads
      where the number is already read — nothing is cached into a ship and nothing is kept in two places.
      Chosen with one key that cycles them, on every screen the launch key launches from, remembered for
      the visit like the ship pick is and for the same reason: it is a choice about the next run, not a
      thing a save has to remember. Said out loud everywhere a run's facts are said — the title, the HUD
      beside the clock, the pause's rack, and the ending's card — because a rule the player has forgotten
      is a rule the game cheated with. Checked headlessly with the bot's yardstick: does the careless
      build die sooner under each one, by how much, and does the careful one still stand?
      A record per challenge (a best under each line, the way the day keeps its own) is a separate item,
      because it wants a save section and a panel of its own and this does not.
      Shipped as `game/challenges.js` (the table, the cycle, the four levers, the words) over
      `BALANCE.challenges`, with `tools/challenge-cost.js` as the ladder: a careless hand's middle score
      reads 0.39x plain under ONE HULL and 0.45x under a SWIFT CROWD of 1.4x speed, and both die sooner
      — while NO DASH is reported and never judged, because what the jump is worth is a question about a
      person's hands and no bot here presses it ten times a quarter hour. The ladder refuses to pass a
      rule that scores above 0.95x plain, and says out loud when a batch was blind to a rule instead of
      passing it as free.

- [x] A best under each rule: what this save has scored under every challenge, the way the day keeps
      its own. A rule with no number under it is a rule with nothing to beat, and a score flown under
      ONE HULL that is filed in the same column as an ordinary one is a number quoted without its
      units. So: a save section of challenge id to best score, banked at an ending beside the all-time
      best and the day's; the record of the *chosen* rule said on the title's challenge line, so the
      key that sets a rule also shows what that rule is worth to this save; the same record on the
      ending's card, with the NEW word the day's line uses when this run set it; and a fifth rack on
      the codex — one row per rule, its best and its sentence, dim and saying NOT FLOWN YET until it
      has been. The codex and not a panel of its own, because "what this save has flown" is already
      that panel's second question (the log is its fourth rack) and three rules do not earn a key.
      Written so an ordinary run never pays for it: no rule flying means no bank, no word and no row
      that was not there before.
      **Shipped over `SAVE.challenges.bests`** — one map of rule id to best score, in the same ledger
      shape the perk tally is, so a fourth rule is a row in a table and not a request for storage. It is
      banked in `bankRun` after the all-time best and the day's, as the narrowest of the three claims,
      and it keeps their bargain about a run that stops twice. `game/challenges.js` owns the reading
      (`bestsFromSave`, `bestOf`, `bankChallenge`) and the saying: the title's rule line ends with what
      the save has under that rule, and an ending's card ends with the same number or with NEW BEST FOR
      THIS RULE, which is the pair game/daily.js makes about the day. The codex's fifth rack has one row
      per rule in the order the key cycles them — its number and its sentence, or NOT FLOWN YET and no
      glow — so all three can be read at once instead of cycled blind, and it is repainted by the ending
      that changed it, like the log and the awards. `test/challenge-records.test.mjs` is 18 checks over
      the ledger, the store's refusals, the words, a real visit, and the rack. An ordinary run is still
      byte for byte the run it was: `tools/simulate.js` on seed 20261006 traces the same 10 minutes it
      traced before this existed.

- [x] The run log does not say which rule a run was flown under. A row of the codex's fourth rack is a
      seed, a body, a clock, a score and a win (game/history.js), and a 90,000 scored on ONE HULL sits in
      that column next to a 90,000 flown plain, which is the exact thing the last item was written to stop.
      It is not a line of code: `core/save.js` `records` judges every field of a row whole — a record that
      lost a field is a row that cannot be printed, and it is dropped — so a new required `challenge` field
      would silently throw away every row on every existing save the first time it was read. Either the
      store grows a honest kind for "a field a row written before it existed is allowed to lack", or the
      log is rewritten once on the way in with the plain answer filled in. Both are store work with a
      migration in it, which is why it is an item and not a patch.
      **Done, and the migration turned out to be the half that was not needed.** The store grew the honest
      kind — `KINDS.optional(inner)` wraps another kind and says *a record may arrive without this field*,
      which `records` reads as its own answer: an absent field is left **off the record** rather than filled
      with a stand-in, and a reader that owns the field decides what absent means. That is the whole trick,
      because it makes the absence the answer instead of a word for it: an ordinary run writes a row that is
      byte for byte the row it always wrote (`{"seed":…,"won":false}` and nothing more), a row written before
      rules existed reads back as exactly that same row, and so there is nothing to rewrite on anybody's
      way in — no migration, no save version bump, no first-read write that would break the store's own "a
      read never destroys" promise. A rule that *is* there is still judged by the inner kind, so "allowed to
      be absent" is not "allowed to be nonsense": a row with `rule: 'ONE HULL'` or `rule: ''` or `rule: 4` is
      a wrecked row and is dropped with its neighbours intact, and `''` is refused on purpose because the
      document says "none" by not naming one, the same way an unmapped control is simply not in `keys.binds`.
      `runs.log`'s row is therefore seed, ship, seconds, score, won, and `rule` when it had one
      (game/challenges.js's id, not its display name). The codex's fourth rack prints the rule next to the
      score it is the units of — `WISP · 40s · 90,000 · ONE HULL` — and says nothing for a plain row, which
      is the only sentence that is true of a row that predates the field; a rule id this build has never met
      is named by its own text, exactly as an unknown ship already was. Tested at every layer it touches:
      a test in `test/save.test.mjs` over the new kind (predecessor rows read whole, rubbish refused, a
      plain row's written text proved byte for byte), one in `test/history-rules.test.mjs` that a row keeps
      the rule its own run flew while the plain row above it says nothing, one in `test/history.test.mjs`
      over a real visit — ruled run, plain run, both rows in the save — and `test/history-saved.test.mjs`
      now arrives with a ruled row and a row under a rule that does not exist here. The reference run is
      untouched — `tools/simulate.js --trace` on seed 20261006 traces identically against a `git worktree`
      of the previous commit, which is what a mirror read at endings and never in a step is supposed to do.

- [x] The bot's dash habit is a dive in and not a get-out. `dashEscape` (`tools/headless/bot.js`) presses
      the dash at the screen point of the nearest body, and a dash taken with no movement key held goes
      the way the cursor points - at it. Measured on the same seeds it is a *negative* habit: the aware
      bot's careless middle death falls from 4m19s to 1m43s with `--dash` on, and the human's from 2m44s
      to 56s. Every line that lives on the dash was priced with it on (`game/afterimage.js` especially),
      so fixing which way it dashes means re-pricing those cards - a session, not a patch.
      **Done in NOTES session 114, and the habit turned out to be the smaller half of it.** The bot now
      dashes the way a person does - away from the crowd it is standing in, away from the edge where the
      crowd is not, when something actually gets within reach - and `tools/dash-habit.js` is the check that
      keeps it honest (`--strict`, four habits, and the columns say which way each dash was pointed and
      where it ended). What the sweep found is that *when* it presses matters far more than which way: at
      the old panic distance of 170 px the get-out habit was still worth roughly nothing (careless aware
      middle of deaths 5m11s against the 4m23s floor, 12 of 16 dead against 9), because a dash spent on
      every cooldown is a dash spent on nothing. At 45 px - about one body-reach - the same habit is worth
      more than anything else measured: careless aware 7m20s against that 4m23s floor with 1 of 16 dead
      instead of 9 and a score median of 42,893 against 12,914, and the careless human 4m32s against its
      own 2m33s floor. On the careful build nobody dies either way and the habit costs nothing, which is
      the other half of why it ships: 7.8 presses a quarter-hour against a bit over a hundred, and the
      same 15 minutes of flying.
- [x] Re-price the two dash lines against the habit that ships now. The get-out dash presses about ten
      times a quarter-hour where the dive habit pressed a hundred and thirty, and both these lines are
      gated entirely on the press: with the new habit `tools/line-ab.js --line tether --dash` says five
      free ranks are worth +1.5% score and nothing at all to the damage column, against the +2..5%
      the row was priced off, and a cord now stands for about 1% of a run instead of half of one.
      Neither is a retune on its own - the rate that card is bought at is a player spending dashes on
      purpose, which no bot here has ever done - but `tether.damage`, `afterimage.bait` and what the
      `overcharge` line is worth with its dash taken away all want reading again against an instrument
      that presses the way its buyer would. NOTES session 114 has every number.
      **Read again in session 117. No number moved, and that is a finding rather than a shrug: each
      of the three is now measured on the habit that ships, and two of them have an instrument that
      can say so again.** **`tether.weight` 5** - per event the line was never the problem: three
      ranks the bot bought for itself came round **1.68 bodies a pulse** and five free ranks 1.08
      (against a mine's 1.11 a blast), with 0.56 of a body standing on the threads averaged over a
      live step, so a sweep does exactly the work it always did and only the rate fell; the row keeps
      the weight on purpose, because at the press rate of someone who bought a card gated on the dash
      it paid 3-6% of a run's damage and +2.1..5.3% of its score - mines' family, not a beam-cannon -
      and at the get-out rate it is all but invisible. A line that is never too much and often nothing
      is priced on a wager on the player, which is what the row has always said it was. **
      `afterimage.bait` 110** - the prediction held: a get-out leaves its images in the road the crowd
      is walking down, and the share of the walking near crowd turned aside went from 6.4%/30.2%
      (rank 1/rank 5, session 42) to **16.5%/37.0%** on ten seeds of five minutes. The radius stays,
      for two reasons: the same instrument on a two-minute batch reads 36.9%/57.1% - a window that
      swings further than the radius does is not a yardstick to move a shipped number with - and the
      sweep of 72/90/110/130 px says the shipped radius is the best of the four on the habit that
      ships (130 px turns aside 51.1% at the fifth rank, which is the crowd stopping coming; 72 and
      90 px buy a *flatter* ladder, not a steeper one). `tools/ghost-grid.js` is that ruler, and
      session 42's three promises - a first rank felt, a fifth under the ceiling, a slope of at least
      twice - are now checks under `--strict`, with a floor of 25 presses of the dash under which the
      tool refuses to verdict at all. **`overcharge`** - worth more now, for the reason the item
      guessed: five free ranks are **+3.4%** of the damage column on the get-out habit against +1.5%
      on the dive habit, because a ship that dashes out and then stands its ground loads the gun and
      one that dashes every cooldown never stops moving long enough to. The line now counts its own
      loaded steps and loaded pulls (`overchargeLoaded`, `overchargeSpent`), so that claim can be
      re-read with a command instead of a guess.
- [x] The afterimage's fourth and fifth ranks buy very little over its third. The same ruler, ten
      seeds of five minutes on the habit that ships: the share of the walking near crowd turned aside
      is 16.5% at rank 1, **35.7% at rank 3 and 37.0% at rank 5** - the ladder does nearly all of its
      work in the first three cards. The reason is the geometry the row already admits: five images
      spread over the dash's 220 px stand 44 px apart and `bait` is 110, so from the third rank on the
      discs have merged into one shape and another rank makes it fatter, not longer - the very test
      session 42 used to refuse 150 px, now arrived at from the other side. Narrowing the radius is
      not the answer and was measured as not the answer (72 and 90 px come out flatter, not steeper).
      What would answer it is a rank that buys ground the images cannot overlap - the streak they are
      spread over is `BALANCE.player.dash.distance` divided by the rank, and nothing in the game says
      a decoy has to be left within the dash that made it - or a rank that buys the two seconds PLAN
      gave the card, which is PLAN's number and would have to be argued out of existence first. Both
      are decisions about how a card feels, and the one thing a headless session does not have is eyes
      on a screen to make them with.
      **Closed on the first of the two: a rank now buys ground. The dash arms the trail and the ship's
      own going lays it - one image every `BALANCE.upgrades.afterimage.spacing` px of the way the
      ship actually came, dash and engines together, so a trail that runs into a wall lays what it got
      to and a ship that stops still stops laying (the unspent images are not banked; the next dash
      arms afresh). The dash's own 220 px covers the first three, so ranks 4 and 5 are paid for by
      *keeping on running* after the get-out - the situation the card was always for. The spacing is
      its own number and not a share of the dash on purpose, and the ghost-grid chose it: on the
      shipped habit, 100 px reads 16.5/33.3/**41.6** (over the ceiling - five discs in 400 px stop a
      third of the near crowd by themselves), 105 px reads 16.5/30.2/**37.3** - PASS, slope 2.26x -
      and 120 px reads 16.5/29.8/**32.5** (the slope breaks at 1.97x: the later images fall outside
      the near crowd, and a rank buys distance the fight never sees). The second hand of the item -
      buying the two seconds instead - was not needed and PLAN's number stands untouched. The trail
      is now paced by ground in `game/afterimage.js` (`travelled`/`due`/`left`, not `gap`),
      `tools/ghost-grid.js --spacing N` sweeps the ladder at any spacing, and the afterimage tests
      measure what one dash lays, what the flying after it lays, and that nothing is banked.**
- [x] A fourth challenge rule: **THICK CROWD** — the arena holds more of the crowd than it ships. One
      row in `BALANCE.challenges` (`holdMul`), one lever (`crowdHoldOf`), and it is applied in the two
      places the arena's two walls are already read: the wave director's budget and its ceiling on
      standing bodies. One number for both walls because they are already tuned to meet (the budget's
      400 points is ~89 bodies at the crowd's 4.5 points a body and `waves.maxBodies` is 100), and the
      endless wall on bodies (`endless.growth.bodiesCeil`, 200) is deliberately left outside the
      multiply: it is a frame budget that has been timed on a real frame and a challenge may not move
      it. The rule is the fourth the After-1.0 list asked for and it costs the frame one row and one
      lever, exactly as the last three did — the record, the logged row, the title line, the glass
      beside the clock, the pause's rack and the codex's fifth rack all came free.
      1.5 ships. On the careless hand (8 seeds × 5m) the middle run dies at **2m48s against plain's
      3m53s** and scores **0.60x** plain's middle; on the careful hand nobody dies either way and it
      still costs a run — **0.73x** plain's middle score and **11 hulls lost against plain's 3**. The
      sweep could not choose between 1.3, 1.5 and 1.75 (0.64x, 0.60x, 0.62x on sixteen seeds), which is
      said out loud in the row rather than hidden: a bigger crowd is more bodies to shoot, so the score
      column is not monotonic in the share the way it is for a swift crowd. The number was picked on
      the frame's own account instead — 150 bodies in a scheduled run, under the 200 the browser half
      of the performance pass is meant to fly to. `tools/challenge-cost.js --hold` sweeps it and its
      verdict judges the rule like the other two; `test/challenge-thick.test.mjs` is seven checks over
      the lever, the endless wall, and the director filling the taller arena and not overflowing it.

- [x] A thumb can fight and nothing else. The touch layer (`input/touch.js`) puts a stick and a dash
      button on the glass and, when a run is not flying, hands a tap to the same handler a click uses -
      which is enough to launch and to answer a card. Every other action in the game is a letter: the
      day (`T`), the harder rule (`X`), the codex, the hangar, the settings, the controls rack, the
      pause, and the giving-up of a run. A visitor on a phone therefore sees a title rack listing eight
      keys they cannot press and can do exactly one thing with the eight they can. Reading the layer
      cold (session 122) found nothing broken in it - the stick, the dash, the auto-fire assist and the
      "a tap resumes a held run" rule are all honest and documented; the gap is that the screens around
      the fight were never given a thumb shape. What to decide before building: *which* of those
      actions is worth a tap target on the title (my short list is TODAY, the rule, and SETTINGS,
      because the other three are reading and can wait for a keyboard), where the chips go without
      moving the logo, how big a target a thumb needs at the window sizes the game is played at
      (`input/touch.js` already answers that question for its own two controls, through `STICK_MIN`
      and `DASH_MIN`), and whether a held run gets a pause chip at all - the pause is currently reached
      by `Esc`/`P` and by nothing else, so a phone can only stop a run by backgrounding the tab. Part
      of this wants eyes on a real screen for the feel of it; the wiring does not, and the harness can
      put a touch on the glass (`touchstart`/`touchend` go through the same handlers a browser's do).

      **Part of it is built (session 123, v1.4.0): the thumb's rail.** Three chips at the bottom of the
      title - `TODAY`, `RULE`, `MUTE` - in `.rail`/`.chip` (index.html), found and hit-tested by
      `ui/chips.js`, answered in `main.js` `pressChip` by the very handlers `T`, `X` and `M` are
      answered by, guards and all. The four questions above, answered:

      * *Which ones:* the three that are a whole action in one press. That is the bar a chip has to clear,
        and it is why **SETTINGS is not on the rail** even though the short list above said it was: the
        chip would open a rack of arrow-key rows that a finger can neither change nor leave (`onCanvasPressed`
        refuses every press over a panel, so such a panel is a cage until a keyboard arrives). The
        settings, the hangar and the codex each want their own thumb shape - a row that steps when it is
        tapped, and a way out - and that is the rest of this item, not a chip.
      * *Where they go:* pinned to the bottom of the page (`position: absolute` inside the fixed
        `.screen`, above the safe-area inset), because the title's flex column is exactly as tall as the
        window it was built for and a row in it would move the mark `render/logo.js` measures.
      * *How big:* `min-height: 44px`, the same floor as `DASH_MIN`, and a test reads the stylesheet to
        hold it against the thumb's own number rather than a remembered one.
      * *Which visits see them:* one that arrived with a finger - `input/touch.js` `hasFinger()`, which
        asks the browser (`ontouchstart`, `navigator.maxTouchPoints`) because `thumbUsed()` cannot: a tap
        on a screen is deliberately not a control, so a phone on its title has never claimed one. A mouse
        visit never sees the rail and a click on where it sits is still just the launch
        (`test/thumb-rail-mouse.test.mjs`).

      A chip is **paint and never a listener**: the page has no click handler on it, the press comes in
      through the glass exactly as a click always did, and `chipAt(x, y)` asks the browser where the chip
      was laid out - the same question `render/logo.js` asks of `#logoBox`, so the box that is seen and
      the box that is pressed are one box by construction. The harness grew `touch: true` (a browser that
      reports fingers) and gives the four new boxes a 0x0 rect until a test lays them out, which is the
      honest answer for a stub with no layout engine and the reason every old visit is untouched.

      **A pause plate is built (session 124, v1.5.0).** It is not a chip - a chip is a title's and a
      plate is a fight's: `input/touch.js` grew a third place on the glass (`pauseButton`, on the right
      edge above the dash button, smaller than it, claimed by the touch layer the way the dash is) and
      `render/touch.js` paints it out of the same numbers, so the disc a thumb presses and the disc an
      eye sees are one disc. It is answered by `onPauseKey` - the very handler `Esc` and `P` are
      answered by - from both doors: the touch layer claims a finger's press and the wiring answers a
      cursor's (`onPausePlate`), because both of them have to be the same pause or the plate is a lie.
      It is on the glass for a visit that arrived with a finger and for no other, and doing it turned up
      a live bug: the thumb's tap-resume path called `resumeRun` on its own and left the pause rack
      painted over a run that was flying again, with nothing on the glass left to close it.

      Still open in this item: the panels' thumb shape (above) - the settings and the codex, which want a
      row that steps when it is tapped and a way out - and the hangar, which is where a phone player
      cannot spend a coin of the stardust they have been earning.

      **The pause rack's GIVE UP is built (session 125).** It is a *chip*, not a plate: it is DOM paint on
      the pause rack, found and hit-tested by `ui/chips.js` like the title's three, and answered by
      `onGiveUp` - the very handler `G` is answered by - so a run ended from a chip is banked and carded
      exactly as one ended from a key. It is on the rack for a visit that has flown on a thumb and for no
      other, and it is asked **ahead of the tap-resume rule**, which owns every other pixel of that screen
      - which is the reason it takes two presses: a screen where every stray tap means "back into the run"
      must not let one careless tap end it. The first press changes the word on the chip to `TAP AGAIN TO
      GIVE UP` and answers itself with a new `BALANCE.ui.ask` tick; every other press in the game leaves it
      unanswered, and every rack that goes up is a plain one. `test/thumb-giveup.test.mjs` holds all of it,
      including that a cursor on a both-hands machine is allowed the same two presses.

      **The three "press to go" lines are written for the hand that arrived (session 126).** The title's,
      the wreck's card's and the win's each said a letter and a mouse - `PRESS SPACE OR CLICK TO RESTART · O
      SETTINGS` - and a thumb owns neither, so the biggest lines in the game were pointing a phone visitor at
      keys its machine does not have. `ui/screens.js` `paintLaunchHints`, once per visit beside `showChips`
      and on the same fact (`input/touch.js` `hasFinger`), writes the clause that means *go* as a tap and puts
      the clause that names a key away; each line is two clauses in `index.html` for exactly that, and the
      middle dot lives inside the second one so it is put away with it. A keyboard visit cannot tell it ran:
      the words the code writes for that hand are the words the page already shipped, which is what
      `test/thumb-hints-mouse.test.mjs` reads back off the markup. What a thumb is *not* offered is still the
      same list - the settings, the hangar and the codex - and the lines now say nothing about them instead of
      naming three letters.

      **The settings panel has a thumb shape (session 128, v1.7.0).** It is the first panel a finger can walk.
      `SETTINGS` joins the rail - the fourth chip, and the first one that is not a whole action in one press,
      which was the bar the other three cleared and the reason it was left off: the panel it opens now answers
      a tap, so the chip no longer opens a page a finger can neither use nor leave. `ui/chips.js` grew
      `settingRowAt` and `settingsCloseAt`, answering a press against the box the browser laid the row out in
      exactly as it answers a chip, and `main.js` `pressSettingsPanel` says what each press means: the CLOSE
      chip is `O` (the same toggle, so a panel shut over a held run puts the pause back up as the key does),
      and a row is its own **next value** - `cycle`, a verb beside the `step` the arrow keys use, answered by
      whoever owns the table (game/settings.js `cycleRow`, the sliders wrapped through their own door, the two
      switches flipped). A tap is deliberately not the right arrow: most of these rows ship at the top of their
      travel, where `step(+1)` answers nothing at all, and the two switches a thumb run turns *on* would never
      go off. The arrow keys keep their no-wrapping rule, and the reason is written beside it.

      Two decisions came out of writing it. The panel's two lines under the rows are now written for the hand
      that arrived (`ui/screens.js` `paintSettingsHints`, once per visit on `hasFinger`, beside `showChips` and
      on the same fact): a thumb reads `TAP A ROW TO CHANGE IT` and is not told about `O`, `Esc`, `M` and
      `[ ] - =`. And the door to the controls rack is painted only for a visit that has pressed a key
      (`input/keyboard.js` `hasKeyboard`, sticky, answered from the keyboard rather than from the browser
      because a press of a key is not an inference about a keyboard, it is one) - every verb behind that door
      is a key press, and a phone that has never pressed one is not offered a rack it can enter and cannot
      answer. That gate is also what keeps a thumb out of a trap: the rack has no chip and no press, so a
      finger that could not press `O` would have had no way back out of it.

      Eighteen tests: `test/thumb-settings.test.mjs` boots a browser with fingers and lays the panel's rows out
      (`layOutRows` in the harness, the same bargain as `layout: { logoBox: ... }` for a stub with no layout
      engine), then taps rows and reads the owners rather than the glass; `test/settings-rows-mouse.test.mjs`
      holds what did not move for a visit with no fingers - no rail, no CLOSE chip, the arrow words the page
      ships, the KEYS row present, and a rack that answers no press at all.

      **The hangar has a thumb shape (session 129).** The shop is the second panel a finger can walk, and it is
      the one that matters to a phone run: stardust has been arriving in the purse all game and there was no way
      on a phone to spend any of it. `HANGAR` is the fifth chip and `hangarClose` the second chip standing on a
      panel (`ui/chips.js` `panelChipAt`, one list of panel chips put up by one fact), `shipRowAt`/`perkRowAt`
      answer a press against the boxes the browser laid the two racks out in, and `main.js` `pressHangarPanel`
      says what each press means: the CLOSE chip is `H`, a bought ship row is the number key (free, immediate,
      and lit by the same `showShip`), and a row that costs stardust is `SHIFT + its number` - **in two taps**.
      The ask is the whole shape: the first tap puts the row into `TAP AGAIN TO BUY IT`, in the row's own price
      line and in warm amber, and the second tap on that row is the purchase; another row, the glass between the
      rows, and the way out all take it off, and it never outlives the panel (`openRack` clears it and repaints
      both racks from their owners on the way up). It is only ever put on a row the purse could actually pay for
      (`game/hangar.js` `priceAt`), because an ask the shop knew was unanswerable is a question and not a
      control. Buying is still not picking, and a purse too short is a silent press.

      A cursor gets the same two taps, because a press is one handler's business - and the row says `CLICK
      AGAIN TO BUY IT` rather than lying about a finger it does not have (`ui/screens.js` `buyWords`, which is
      also where a finger's rows stop saying `SHIFT + 2 BUYS IT` and start saying `TAP TO BUY IT`). The two
      lines under the racks are written for the hand that arrived, like every other line here
      (`paintHangarHints`). Eighteen tests: `test/thumb-hangar.test.mjs` and `test/hangar-rows-mouse.test.mjs`.

      **The codex has a thumb shape, and the item is closed (session 130).** The record is the one panel with no
      verb on it at all - a row of it answers nothing in either hand, because there is nothing to do to a thing
      you have already met - so what it wanted was not a press but a *shape*. Its five racks and forty-odd rows
      sit side by side in the window a keyboard is used on and stack into one column taller than a phone is long
      in a phone's, and these panels are scaled to fit rather than scrolled, so the honest reading of `RACK_MIN`
      is that the bottom of the panel - the log, and the rules under it - was never going to be legible. So
      `CODEX` is the sixth chip, and a thumb's record comes up on one rack with two chips under it: `NEXT RACK`,
      which walks the five and wraps, and `CLOSE`, which is `C`. `paintCodexHints` decides the paging once per
      visit on `hasFinger`, `openCodex` puts it back on the first rack, and the page is asked to fit itself again
      on every turn, because one rack is a shorter column than five. A keyboard visit sees all five at once, in
      the words the page ships, with no chips anywhere.

      Thirteen tests: `test/thumb-codex.test.mjs` and `test/codex-rows-mouse.test.mjs`. **The item is closed:**
      the fight, the pause, the giving-up, the settings, the shop and the record all have a thumb shape, and the
      one thing still not offered to a finger is the controls rack, deliberately - every verb behind that door
      is a key press (session 128).

- [x] The agent bridge: the game offered as tools on stdin and stdout, so a coding agent can be the
      player and a different one can be attached with a config line. `node tools/agent-bridge.js`,
      or `--demo` to watch the wire; `tools/agent/README.md` has the tools and why this is MCP over
      stdio rather than ACP. Shipped in 0.4.9.
- [x] Four bodies are drawn inside the circle that hurts them, and one of them is the commonest body
      in the game. `tools/shape-lab.js` measures how much of a kind's own `radius` disc its own
      silhouette covers, and the crowd reads: drifter 42%, swarmling 45%, sniper 53%, darter 56% -
      then 83% and up for the rest. A bullet is stopped at `bulletRadius + enemy.r` from the middle,
      so on a drift round three shots in five that the game counted were seen to stop in empty air
      beside the triangle. It is not new and it is not an emergency - the pointed shapes are what make
      those four readable, and `test/crowd-art.test.mjs` holds the floor at 40% and prints every
      body's share so the question is measured and not re-litigated - but the honest fix is a body
      that fills more of its own hurtbox without losing its outline, and that is a shape job with the
      ruler already in hand. The sniper is the one to try first: it never moves, its lens covers half
      its circle, and a body the player stands still in front of is a body whose edges get studied.

      **The sniper is done; the other three are blocked, and by what is now measured (session 141).**
      The eye is a `lens(tip, height)` now and it was made taller and no longer - the same two corners
      at 1.5r, the flanks standing 0.7r off the axis instead of half a radius - which takes it from 53%
      to 74% of its own circle without a pixel more of over-draw, and gives the pupil the frame lights
      inside it some room to sit in. (Session 144 stood the flanks to 0.8r off the axis, same corners:
      84%, and the reason it stops there is written where the shape is.) `tools/shape-lab.js` is a report now (`node tools/shape-lab.js`,
      and `--show worst` draws one body in text with the empty air marked), and the floors are pinned
      one per kind in `test/crowd-art.test.mjs` instead of as one floor at the worst body's share.

      The drifter and the darter cannot be fattened, and the reason is colour and not shape. Bow the
      drifter's three faces out - 75% covered, corners exactly where they were, a good shape - and its
      outline comes within 3.9 px of the shielder's, and a 15 px violet body against a 17 px magenta
      one has 0.56 of a step of colour and 1.13x of size, so nothing is left to pay for the pair and
      the palette report fails it: the *flatness* of those three faces is the only thing that says
      which of the two a body is. Fatten the darter's spear to 81% and its outline comes within 2.9 px
      of the weaver's clover, which is 0.43 of a step apart and 1.10x - the same failure, one pair
      over. The swarmling is left alone on purpose: it wears the ship's own dart because a shoal of
      twenty that borrow your silhouette is the kind's whole argument, and a 2.1r nose is what a nose
      costs. So what is left of this item is not a shape job; see the next one.
      **Session 142 did the colour**, and both shapes are now paid for: the drifter and the shielder
      stand 1.49 steps apart and the weaver and the darter 1.21, at the outline distance the fatter
      drawings leave them (3.9 px and 2.9 px). What is left is drawing them: the drifter's three faces
      bowed to a rounded triangle with its corners exactly where they are now, and the darter's head
      filled out from a 0.7r cheek to something nearer 1r. Re-run `node tools/shape-lab.js` after,
      because a fatter body moves the outline distances of everything it touches.

      **Both drawn (session 143), and the item is closed.** The drifter's faces are bowed to 0.8 of
      its radius with the corners exactly where they were - 42% -> 75% of its own circle, still
      1.00r of reach - and `render/shapes.js` draws it with a new `bulged(sides, tip, face)`, which
      is `lobed` with the arithmetic done from the face instead of from the control point, because
      "faces at 0.8r" is the number a body is called by and the number `hurtboxFit` measures. The
      darter's cheek went from 0.6r to 0.9r - 56% -> 78% - and its hand-written path became a
      `flanks` row, so every body in the crowd is now one of the three forms the ruler measures.
      Everything now reads 74% and up except the swarmling at 45%, which is the ship's own dart on
      purpose and stays.

      What it cost is the part that had to be measured and not hoped for: a fuller body is a rounder
      body, and the crowd has only so much outline to go round. Pairs drawn as one shape went from 8
      of the crowd's 36 to 11 - the drifter came within 2.2 px of a spitter, 2.8 of a sniper and 3.9
      of the shielder's face, the darter within 3.1 of the weaver's clover - and every one of them is
      paid for by colour, 1.21 to 2.43 steps for the worst eye that still keeps it. That is exactly
      what session 142's brightness visit bought, and this is where the receipt is; one pair came out
      of the list for nothing, the fuller darter standing 5.8 px from the swarmling's shape it used to
      share. `test/crowd-art.test.mjs` holds both lists and the floors are up (0.74 drifter, 0.77
      darter). `palette-check --strict` is clean and the reference run is byte for byte what it was,
      which it had better be: a silhouette is not a simulation.
- [x] Two pairs of the crowd are nearly one colour, and they are the lock on the crowd's shapes. The
      palette report's silhouette section prints every pair the eye has to tell apart and what carries
      it, and two of them carry nothing but outline: the drifter against the shielder at 0.56 of a step
      (violet against magenta, for an eye with no red cone, at 1.13x of size) and the weaver against
      the darter at 0.43 (pink against red at 1.10x). Because those pairs are carried by shape alone,
      neither the drifter nor the darter can be drawn any fatter than its outline - which is why three
      of the crowd's nine bodies still under-fill their own hurtboxes (42%, 45%, 56%: `node
      tools/shape-lab.js`) while the rest clear 74%. A colour visit to those two pairs - one step
      between the bodies, on the axis the worst eye keeps - is worth about 30 points of coverage on
      two of the commonest bodies in the game, and it is a palette session rather than a shape one:
      `PALETTE.violet`, `PALETTE.magenta`, `PALETTE.pink` and `PALETTE.red` are each used by more than
      the one body, and the whole promise list has to be re-read after them.
      **Done (session 142), and in brightness only**: the drifter went a shade deeper into its violet
      (#7d5cf5), the shielder a shade out of its magenta (#f95fff), the darter down into its red
      (#e83a55) and the weaver a shade up out of its pink (#ff6ad0). Hues moved a few degrees at most -
      these are still the same four colours, because brightness is the one axis every eye keeps and
      both pairs were short on exactly the axis that eye had left. Drifter against shielder is 1.49
      steps apart now and weaver against darter 1.21, each on its worst eye, and the darter and the
      weaver have left the report's `thinly` list. The promises were all re-read: `palette-check
      --strict` and `contrast-check --strict` are clean and 2428 tests pass. Three neighbouring pairs
      came up for nothing (spitter/shielder 1.25 -> 1.40, shielder/sniper 1.18 -> 1.68, bomber/shielder
      0.33 -> 0.76). One pair went down and is written down with a reason in
      `test/palette-read.test.mjs`: the darter and the sniper are one colour now (0.45), which the rule
      allows because they are 1.45x apart in size and 6.1 px of outline apart and one of them never
      moves - deepening the sniper's own red a step would buy it back, take `swarmling / sniper` out of
      the crowded list with it and lift `bomber / sniper` out of the thin one, and that is a choice the
      sniper should make on its own account rather than one borrowed here. What this bought is the item
      above: the drifter's bowed faces (42% -> 75%) and the darter's fuller head (56% -> 81%) are paid
      for, and both are drawn (session 143).

      **The sniper made that choice, and took its own lens with it (session 144).** The body went a step
      deeper - `PALETTE.sniper` #d81e5b -> #bd1250, lightness 0.574 -> 0.517, hue and chroma left where
      they were - and every promise the session had written as owed came off the report: the darter is
      1.02 steps from the eye instead of 0.45, the swarmling 1.33 instead of 0.76, and both are off the
      crowded list; `bomber / sniper` is off the thin one at 1.49. Deepening the one body in the arena
      that never moves is the cheapest step the palette has, because it is not also being told apart by
      how it walks, and it is the kind's own argument rather than a borrowed one: the eye is meant to be
      the darkest red on the glass so that the white of its pupil and of its beam are the loudest light
      on it. Its wash came up 0.20 -> 0.26 of an opacity to stay a body and not a hoop, and the sky audit
      it belongs to came from its own smallest margin (0.08) to 0.23. What it cost: the eye
      against the arena's own wall, 1.32 of a step to 0.75 against a promise of 0.4, because a wall is
      measured where it is painted and lands at 0.482 of lightness - the sixth-tightest promise of 84,
      and printed by name in the report and in `test/palette-read.test.mjs`, which now also holds the
      claim itself (the body that never moves wears the deepest colour the crowd has) instead of trusting
      the comment that says so. At the same time the lens was stood taller a second time, to 84% of its
      own circle: `--show sniper` is nearly solid now. `palette-check --strict`, `contrast-check
      --strict` and 2431 tests are clean and the reference run is byte for byte what it was.

- [x] Promote the shape sweep to a tool. Three sessions in a row (142, 143, 144) hand-wrote the same
      ninety lines in `.scratch/` to answer one question - what would the crowd say if this body were
      fatter, thinner, or a different red - and a harness that lives in a scratch file is a harness
      that quietly stops matching the gates two sessions later. `node tools/try-body.js draft.mjs` is
      those ninety lines with a file format on them: a draft exports `drafts`, one key per body it
      changes, and a change is `{ shape, colour, fill, covers }` written with the same builders
      `src/render/shapes.js` ships (`bulged`, `lens`, `lobed`, `flanks`, `studded`, `plainPolygon`,
      now exported for the purpose). The tool writes the draft into the real tables, measures it with
      the real rulers (`hurtboxFit`, `silhouettePairs`, `auditSights`, `auditSky`, `auditMarks`), puts
      every table back, and prints PASS or FAIL per draft - non-zero exit when nothing in the files
      would ship, so a sweep that found nothing cannot be mistaken for a result.
      **Nothing in it is a hand-written bar**, which is what the scratch versions kept getting wrong:
      the coverage floors are `COVERS` in `tools/shape-lab.js` (moved there from
      `test/crowd-art.test.mjs`, because a bar only a test can see is invisible to the tool that draws
      the proposal up), the ceiling on a nose is `noseCeiling()` measured off the crowd, the colour
      promises and the crowded list come from `tools/sights.js`. A draft that draws a body *thinner*
      than the one it replaces fails even when it clears the written floor - every floor in COVERS was
      read off the body that shipped, so a bar alone could not see ground being given up; saying "I
      meant to" is `covers: 0.62` on the draft, which is one line next to the argument the shape
      already keeps in `src/render/shapes.js`.
      **What the report prints besides a verdict**: the shipped numbers and the drafted ones in the
      same columns, the pairs that could be one shape either side of the change, and the crowd's three
      lists - one shape, thin outline only, one colour - counted against the shipped crowd with every
      pair that changed hands named next to what it now stands on. That is the finding a shape or
      colour visit ships with and it is usually not a failure: run the pre-session-144 sniper red
      through it and it says `5 stand under a step of colour (ships with 3)` and names `darter /
      sniper` at 0.45, which is the whole cost of that visit in three lines instead of a page of notes.
      Two loose ends were picked up on the way: `crowdedColours()` is now the ruler's (`tools/sights.js`)
      and `test/palette-read.test.mjs` pins its own list through it, so a session cannot have two
      answers to "how crowded is the crowd"; and `inscribedShare` prints beside the coverage bar in
      `tools/shape-lab.js`, which is what a written floor cannot express - a flat triangle reaches 1r
      at three corners and encloses a quarter of the circle it hurts with, whoever wrote the bar.
      22 tests in `test/try-body.test.mjs`; suite 2432 -> 2454 (measured off a worktree of HEAD, not off
      the last NOTES line, which was one out), and the reference run is byte for byte what it was - a
      ruler is not a game and had better not move one.

- [x] Make the last phase of each fight contest the room, with `tools/boss-pressure.js` as the ruler.
      Session 147 built that ruler - it asks how much of the cage a ship may sit in and *stay* sitting
      in, one cell per hull-width of glass, and prints it per phase of each of the three fights - and
      the first reading is flat at the short end and heavy at the long one. At the game's own promise,
      `bosses.telegraphMin` of 0.6 s, the third phase leaves 95.4% of the cage standable under the
      Warden, 96.6% under the Hive and 92.1% under the sun, and not one reading of not one phase of
      not one fight ever had the ship "in a corner" (under 40% free). Ask the same room three seconds
      ahead instead and the Warden falls to 86.8% and the sun to 81.0% - its worst single moment is
      52.5% free, its free glass split into 2.3 pieces - while the Hive, whose whole attack is bodies
      that steer and so cannot be projected, does not move at all. So the fights do know how to wall a
      room off, and do it only to a ship that is not watching; and the flattest of the three is the
      one the ruler is known to read most kindly. The lever
      is therefore not a bigger arena and not more bodies: it is *how many things a beat gives you to
      be out of at once*. Two candidate asks, in order of the damage they do to what is already good:
      give the last phase of each fight one more thing to dodge at the same time (a ring that comes
      with a spoke lock, a sweep that comes with a call), priced with `tools/ladder.js --boss <name>`
      so the fight stays winnable; or read a tier's telegraph scale into the bosses' own wind-ups.
      Either way the first two phases stay as they are - they are tutorials, and a wide first fight is
      a fact about the game that the table above says is currently true and should stay true.

      **Correction, session 169: the second ask named a number this tree does not have, and it is
      withdrawn.** There is no `tierBonus` anywhere in `src/`, `tools/` or `test/`, and no tier ladder of
      telegraphs, so "the bosses do not read `tierBonus.telegraph`" was not a missing line in
      `bosses.js` - it was a mechanism that was never built. Nor is there a shortening for them to miss:
      the crowd's depth scaling is hull and speed (`enemies.hpScaleMax`, `enemies.speedScaleMax`), and
      no telegraph is scaled by it. The "20% shorter tell" this paragraph used to cite is not in session
      139's notes either - the only place it was ever written down is this sentence, repeated later in a
      next-item list - so it cannot be re-read or re-checked. A tier ladder of tells is therefore a
      mechanism to design from scratch if anybody wants it, not a one-line read, and it is not kept here
      as a promise. The ask that was actually taken is the carried beat (`with`), below.

      Session 148 took the first of those two asks and found it wanted a mechanism and not a number: a
      phase can now write one beat as *carrying* another (`with` on a beat row), and the carried half is
      drawn into the same halt on one clock and paid for out of the ride, which is what keeps the result
      a denser beat rather than a louder fight. The Warden's last phase spends it - its ring and its
      spokes land in one stop now - and reads 93.4% standable at the promise against 95.4% before, and
      79.6% against 86.8% three seconds out, worst moment 51.7% against 59.8%, free glass in 4.6 pieces
      against 2.8. It is so far the only fight that can take it: the Hive's pressure is bodies, and a
      body cannot be promised, so the ruler reads that fight flat no matter what is done to it; and the
      Eclipse's door is 1.0 rad wide against a blade band of 0.9, so pairing its two beats would ask a
      question with no room in the answer. Both are worked out where the numbers live, NOTES session 148.
      What is left of this item is those two fights, and the lever for them is a beat that walls nothing
      - bodies on marks, which the sun has never had.

      Session 149 gave the sun that beat and found the framework already knew how to place it: the last
      phase now calls three of the crowd's darters onto three marks lit outside its own rim, and the
      shell carries the call (`with`) instead of trading turns with it - the note on the row is why the
      fan could not, and what the pairing cost (the ride 1.85 -> 2.0 s). Two findings were not in the
      plan. A phase's `call` row is now a *turn of the rotation* rather than a preemption, because a call
      that jumps the queue whenever the room happens to be clear makes a summoner of a fight: over a
      minute of the Warden's last phase with every pack answered the step it landed, the shipped rule
      spent all seventeen of its stops on calls and never lit its door once (test/warden.test.mjs keeps
      that shape from coming back). And the sun's marks stand 40 px off the rim and not the ring's 26,
      because its drag lets go of the ship at 92 px and a mark inside that floor is a place a ship
      arrives at by falling, which is no ask at all. Readings on the sun's last phase at the game's own
      promise: 91.4% of the cage standable against 92.1%, worst moment 70.3% free against 75.0%, 6.60
      things a second against 5.85 - the tight place tighter, the room as it was, which is what a beat
      that walls nothing is for. Its marks are punched out of the night beside the door
      (render/darkness.js), since a promise the veil has eaten is no promise. The Hive is what is left,
      and NOTES session 149 has the next move for it: the same lever, now that any fight can pull it.

      Session 150 went to give the Hive that lever and found the ruler was the flat thing, not the
      fight. A brood steers, so no instrument can say where it will be - but a flock is a clock, and
      two of its three beats say what is coming and exactly when (game/flock.js `nextDive`,
      `divePace`): a pack already diving is flying a line it locked, and a pack that is bunching has a
      dive whose time its own clock already says. The tool reads those two now - the lane for a locked
      line, and for the bunching an aim-free room round every body, because the dive it has not flown
      yet will be pointed at whichever place the ship turns out to be standing in. Read at all, the
      Hive is not the flattest of the three: its third phase leaves 78.1% of the cage standable at the
      game's own promise against the 96.6% above, its worst moment is 55.2% free against 95.4%, and
      its first two phases moved the same way (98.5 -> 92.9, 97.6 -> 84.3). The Warden's and the sun's
      nine numbers are byte for byte what they were, because neither of those fights makes a body that
      steers. Forty seconds is a long watch on a breeding fight, though, and nothing in the room is
      shooting the brood back, so the report gained a `crowd` column saying what each row was read
      against (41 bodies at eight seconds, 216 at eighty) and the shorter watch is the fair one: at
      eight seconds the phase reads 90.8% standable with a worst moment of 58.3% free, against the
      Warden's 93.7% / 87.6% and the sun's 91.3% / 69.6%. So the second boss wanted no fourth
      mechanism and the item ends on the asking rather than the adding: two of the three fights had to
      be made to contest the room and the third only had to be seen doing it. One thing the visit
      found
      in the tool and not the game: `claimed` was eight bits wide and the new dive bit is 256, so for
      one edit the column read 0.0 for every phase of every fight with nothing whatever wrong in the
      arithmetic. It is a Uint16Array now, and the test file paints one cell per claim bit and refuses
      a claim that comes back as nothing, or as something else.

- [x] A brood of fifteen is one threat to read and not fifteen, and until now it was drawn as fifteen
      nose lights. Session 150 left the question standing - the swarm commits in waves, and "a wave of
      40 bodies arriving out of a 200-body crowd may need something coarser than a circle" - and the
      census said the same thing from the other side: over a late run's waves there are three packs of
      14-17 bodies on the arena at a time, ~40 px of spread between them, and a dive that closes 170-340
      px of ground, so the clump has a size and a shape and nothing on the glass was drawing either.
      **`render/flock.js`** draws one tell per pack, off numbers `game/flock.js` now publishes: a ring
      round the clump standing 10 px outside its own spread with an arc of it left that gets eaten as
      the brace runs out (the grammar of the ship's own dash ring, spent as a fuse and not a refill),
      and for the dive a soft trail out to as far along the locked line as the pack still has to give -
      which is the same capsule `tools/boss-pressure.js` counts as the pack's claim, so the light draws
      what the ruler measures. The spread costs no extra walk of the crowd (mean square distance out of
      the sums the middle was worked out of) and the pace is the mean of the bodies actually flying it,
      so a half-chilled pack promises a shorter lunge, which is what it does. Neither is simulated and
      the reference run is byte for byte the run it was.
      Two findings, and the second is why the item ends where it does. `MIN_BODIES` is four, half the
      smallest flock the wave director sends, because **a hive's brood is pairs**: every mouth lets out
      `each: 2` bodies as its own pack, so over a 20 s watch of the second boss's cage the number of
      clumps big enough to be drawn is zero and this file changes nothing about that fight - the session
      150 note's "wave of 40 bodies" is thirty-two pairs on thirty-two clocks, and a per-pack tell
      would be thirty-two rings where the read wanted three. That is a fact about the fight worth having
      written down before anyone redesigns it. The other: 12 of 12 mutations of the new code were caught
      (`test/flock-tell.test.mjs`, 13 tests, plus 3 in `test/swarm.test.mjs` for the two published
      numbers and the one clock they share with the body's own light), including the renderer hook going
      missing and the ring ceasing to follow its clump. What three clumps on the glass cost: +3 strokes
      and +1 stamp each while bracing, +2 stamps each while diving, no blur and no gradient, and
      0.225 -> 0.237 ms of a frame on this box at 45 flock bodies - a twentieth of a percent of a 60 fps
      budget, against the one read in the game that a clump is a thing.

- [x] The second boss's brood is a flock and not a crowd of pairs. Session 151 drew the ring and the
      line and then found there was nothing to draw on the hive: every mouth let out `each: 2` bodies as
      a pack of its own, so a 40 s watch of the second boss's cage counted 6-12 packs of two bodies and
      exactly zero clumps for the new eye - while the comment on that very row was still selling "six
      bodies one threat to read instead of six". Settled on the fight's side and not on the prose's:
      **a mass's brood is one flock** (game/bosses.js `openTheCore`), made at the first mouth that
      opens, because the cells a beat lights are neighbours round the ring and their bevy should leave
      as one thing. Nothing was added and nothing taken away - phase 1 still sends 4 bodies a beat and
      phase 2 still 6, they simply arrive as one clump of four and one of six instead of two and three
      pairs on separate clocks, and one buzz per beat instead of three. `tools/boss-pressure.js` agrees
      the room is the room: over three seeds `crowd` and `sent/s` do not move at all, and on the near
      watch the standable share moves by under half a point while the worst moment (8 s, which is what a
      run is actually left with) is where it was or looser - 73.2/72.8/72.0 free becomes 72.1/72.3/71.6 in
      phase 1, and 58.3/49.5/51.8 becomes 57.9/62.5/55.9 in the third. The long 40 s watch is the one
      place it reads *tighter* (phase 3's worst 55.2/55.2/56.7 -> 46.6/42.8/49.9) and that is the
      ruler's own caveat doing it: nothing shoots back, so a passive ship is being camped by a hundred
      bodies after a minute and a clump that camps closer claims more of the room than a pair that
      drifts. The near watch is the one the tool tells you to read, and it says the fight is the same
      fight with three things to read where there were six. A *fragment* of the split hive still lets
      out a pair, and stays that way on purpose: a piece has three cells and a share of three rounds to
      one of them lighting, so two bodies is as big a flock as a piece can field, and three pieces are three
      places to read already - so the last phase keeps its nose lights and the row says so where it is
      written. `isClump` moved out of the painter into `game/flock.js`, next to the pack it is a fact
      about, so the eye and the fight answer one question off `pack.min` - four bodies, which is now not
      a coincidence but where a whole hive's beat sits. The reference run is byte for byte what it was
      (a wave's swarm never passes through `broodFrom`) and the suite is 2514, one up: a beat that lit
      two mouths has to fly one flock, and one flock must never come out of two different pieces.

- [x] A fifth rule for the ladder: **SHORT GRACE** - a hit leaves the ship barely a moment of safety
      instead of a second and a half. The four that shipped cover what a hull is worth, whether the ship
      can jump, and how big and how quick the crowd is; nothing covered the one number that decides
      whether a mistake can survive itself. `player.hitInvulnerability` is 1.5 s in which nothing can hurt
      you, bought with the shove that throws the crowd off a ship that was just hurt, and it is the time
      you spend walking out of the mistake rather than making another one. Take two thirds of it and a
      touch that cost one hull costs two and a slow one three.
      **Two other candidates were killed by the ruler before this one was built**, which is worth writing
      down because both *looked* like difficulty and neither was: *every wave brings a gold body* reads
      **3.69x** a careless run's middle score, because an elite is worth five times the score, drops
      twice the shards and the ladder calls a gift what it is (with the gifts switched off it still reads
      1.36x); and *the fights come early* - the whole schedule at two thirds of its marks - reads
      **1.10x**, because a boss's cage and what it drops are worth more to a careless hand than the
      minutes of crowd they replace. A rule the ladder cannot fail is not a rule, and
      `tools/challenge-cost.js` said so in three minutes of simming each.
      **Shipped as `BALANCE.challenges.merciless = { grace: 0.5 }`** over one new lever, `hitGraceOf(world)`,
      asked in `hitPlayer` where the number is spent and answering `player.hitInvulnerability` whenever no
      rule is flying - so an ordinary run is written by the same line it always was and the reference run is
      byte for byte the run it was. The number is a **floor** and not a preference, which is the one thing
      here that is not obvious: a body is shoved off a ship that was hurt, and a blade, a spoke and a fan of
      shot are not, so a hazard that *stays* across the ship asks again every step and only this gap says how
      often "again" is. With the gap taken whole the ask is a hull a frame and the run is over in a sixth of
      a second, which is not a harder rule but one nobody can read - `test/challenge-merciless.test.mjs`
      spends the row on 0 to show it, the only way to hold the claim since no batch of runs can be asked to
      stand in a blade on purpose. The cost, on the same careless hand as the other four (8 seeds x 5m,
      2026-10-17): the middle run dies at **3m11s against plain's 3m39s** and scores **0.77x** plain's
      middle, having lost about the same hull in less time - the rule said as a number: the hulls did not
      dry up, they came in clusters. The 0.5 was swept and not picked: a whole second of gap reads 1.00x and
      0.75 s reads 0.97x, both above what the ladder will believe of a rule, so the gap had to be cut by more
      than half before the card was a card, and 0 - the dearest at 0.62x - costs the beat a person needs to
      answer the hit they just took. `tools/challenge-cost.js` grew `--grace` for that sweep and the ladder's
      "this batch cannot see a rule about a touch" proviso now covers *both* rules about a touch, so the new
      one is never passed by a batch nobody wounded. Suite 2539 -> **2546**: 5 in the new file (the gap a hit
      leaves, a second touch at the one distance where the two runs differ, a run's opening second and a
      dash's immunity standing untouched, the floor, and the run ending once), 1 in
      `test/challenges.test.mjs` (the gap read off a run that was really flying) plus its lever checks
      extended to all five rules, and 1 in `test/challenge-cost.test.mjs` - plus the two tests that walked
      the key's cycle by hand, which now read the table instead of counting presses.

- [x] A sixth rule for the ladder, and it is about the **deck**: **ONE CARD** — the rack deals one card
      where it ships three, and which one is the game's business and not yours. The five that ship cover
      what a hull is worth, whether the ship can jump, what a hit leaves you, and how big and how quick
      the crowd is; the axis nobody has taken is PLAN 3.5 itself, the run as a build made out of choices.
      A rule on the rack is the cheapest thing that can be said about it — `cards.offer` is one number and
      the deal already fills whatever places there are — but it is the one rule here with a measurement
      problem in it, and the problem is the interesting half:
      **the ladder's careless hand picks at random, so it never used the choice this rule takes away.**
      Fly it on that hand and it reads whatever a random draw of one card is worth against a random draw
      of three, which is close to nothing, and a ladder that called it free would be grading its own bot
      and not the rule. So the ladder grows a second pass for the rules about a deal: the *same careless
      feet* answering the level-up on purpose (`tools/headless/bot.js`, `--picks wise`), which is a hand
      that still dies inside the window and still has an opinion about what it is dealt. A rule about a
      choice is priced on the hand that makes one, and the row is said in both places so the first pass
      does not silently pass what it could not see.
      **The guarantee is the trap**, and it is why this is an item and not a one-line row:
      `guaranteeSomethingNew` promises that while any line is untouched, at least one card on the table is
      one. On a rack with one place, keeping that promise means every card dealt is a fresh line, so no line
      could ever be stacked twice and the rule would be quietly two rules — a thin rack *and* a run that
      cannot commit to anything. So the promise sits out when the rack has no room for a choice, and a test
      takes a line to a second and third rank under the rule to hold that, because that test fails in
      silence if the sit-out is ever removed.
      To be measured before it ships, on the deliberate hand, at one card and at two (a sweep, in the
      pattern the last two rules were swept in) and written into `BALANCE.challenges` with the date on it
      if it holds, declined and measured if it does not.
      **It holds, and it took a second finding to price it.** At one card the rule costs a run 0.41x of its
      middle score on the hand that picks on purpose (aware policy, 24 seeds x 8m, 2026-10-17); at two
      cards it reads 1.15x, a gift, so one is the only size in the running. The finding is *why* that hand
      had to be the aware one: on the ladder's default `human` hand the deliberate plain scores **less**
      than the careless plain (4,843 against 5,333 on 32 seeds), so that hand's taste for cards is worth
      less than a die and a rule about a choice cannot be priced off it — the ladder now measures the taste
      of its deliberate hand (`dealTasteOf`) and refuses a deal verdict when the taste is not there, which
      is the same shape as the rule about a touch needing a batch that lost hulls.
      **Whether `wiseCard` had gone stale on that hand was asked next, and it has not** - but the asking
      broke the ladder it was asked with. `tools/pick-taste.js` is a ladder for the picker itself: the same
      seeds, the same feet, and five written-down appetites (the shipped one, the even spread with no order
      at all, the ring bought level with the gun, the nova and the ring bought early, and the shipped order
      turned round), each against the same bot rolling a die. Ranked the way the other ladders rank - one
      batch's middle over the other's - the shipped appetite read **0.91x** its own die on the `human`
      hands on 32 seeds and **1.18x** it on 12, which is two middles quarrelling and not a measurement.
      Ranked **seed against seed** (the same seeds were flown for a reason; `tools/headless/pairs.js`) it
      reads 0.95x a run per seed on `human` (17 of 32 seeds preferred it, a coin), 1.41x on `naive` (20
      of 32, a lean and not a shown difference) and **1.95x** on `aware` (20 of 24, p = 0.002) - and that
      last one is the only taste of the three the seeds will stand behind. Nothing beat the shipped
      appetite on any hand, so the table is not shaped to one pair of hands and broken for the other. The
      `level` column is why: **7-8**, **11-14**, **39**. A hand that is dead before the eighth level has
      no build for a taste to buy and every appetite reads as a die, while the `flat` control - take the
      shallowest line, no opinion about which - is worth 0.99x on the naive hands against the shipped
      order's 1.41x, which says the order itself is carrying something on a pair of hands it was never
      tuned on. Which is the same finding the rule needed, said with the rule taken out of it: a card
      choice is worth what a run's length makes it, and a rule about choosing is priced on a hand long
      enough to hold one - and by a ladder that ranks the seeds and not the middles.

- [x] Every challenge number carries the **window, the hand and the pair** it was measured on, or the
      ladder stops quoting it. Each of the six rules costs a number that sits in `BALANCE.challenges` as
      a bare ratio - ONE HULL 0.48x, SHORT GRACE 0.77x, SWIFT 0.56x, THICK 0.93x - and none of them says
      how long the window was, how many seeds were flown, or which pair of hands flew them. That is
      already costing readings: today the same ladder reads ONE HULL 0.63x and THICK CROWD 0.65x at 5m
      and 0.51x and 0.53x at 8m, and the crowd sweeps still cannot order a share of 1.3 from 1.75 at
      either window. The window is part of the number, the game has changed underneath most of these
      quotes, and nothing notices. So: a `measured { on, seeds, seconds, policy, picks, cost }` beside
      each rule's lever, and `tools/challenge-cost.js` printing the quote next to its own reading -
      saying whether it reproduced, called it stale, or that this ladder flew a different window and here
      is the command that would check it - with `--strict` refusing a row whose quote the seeds do not
      back.
      **The trap is re-quoting the wrong kind of number.** Every one of those ratios is a middle of a
      batch over another middle, which is what session 158 found can change sign with the seed count; a
      fresh date on a middle is a dated noise. The paired reading (`tools/headless/pairs.js`) is what the
      ladder should print and what the row should hold, and the sweeps for THICK's share and SWIFT's
      multiplier want re-running on pairs before either number is quoted again.
      Done on 2026-10-17, with one amendment written up in NOTES session 159: the row carries
      `{ on, seeds, seconds, policy, picks, cost, plainWon, ruleWon }` and the pair it holds is a
      **count**, not a paired size. Pairing the *size* was tried on 24 seeds and does not work - the same
      six seeds under ONE CARD came back at 0.15x, 0.24x, 0.56x, 1.20x, 4.05x and 5.14x of what they
      scored plain - so any size built out of per-seed ratios belongs to whichever seeds happened to be
      extreme, and the size stays a middle over a middle while the count says whether it is a finding.
      The sweeps were re-flown on 24 seeds with their counts: SWIFT's multiplier orders cleanly (1.2 at
      0.66x and 17 of 24 seeds, 1.4 at 0.57x and 21 of 24, 1.6 at 0.41x and 22 of 24) so 1.4 stands
      measured; THICK's share still does not (1.3 and 1.75 both read 0.76x, the weaker of them on a split
      the seeds would not stand up) so 1.5 stands ordered and says so; and NO DASH carries no number at
      all, because the only reading this ladder can take of it is a lean (0.70x, 17 of 24, p = 0.07).

- [x] A seventh rule for the ladder: **BY HAND** — the shard net reaches two fifths as far, and loot that
      is not nearly under the ship stays where it fell. The six that ship take a thing away (a hull, the
      jump, the gap after a hit, the crowd's patience, the rack's room) or add to the crowd; the axis
      nobody had taken is the one thing every run does a hundred times a minute and never thinks about,
      which is that the arena **brings the loot to you**. `shards.magnetRadius` is 145 px and the
      attractor line doubles it, so a kill pays out whether or not anyone went for it, and the whole XP
      curve is written in that generosity. Cut the net and the run has to decide, every time something
      dies, whether the pile is worth the flight. That is the greed the game is built on, said as a rule
      instead of left as furniture.
      **The row holds a share and not a radius**, which is the one real design trap here. A written radius
      would make the attractor line's five ranks worth the same nothing under the rule, and a card that
      can do nothing is not a small choice but no choice - the same reason `gatedOn` takes the two dash
      lines out of the deck under NO DASH rather than dealing them dead. A share leaves the line selling
      what it always sold (a wider well, and the well keeps its *shape*: the pull gradient is measured
      over the reach, so a shard at the rim of the short net is tugged as hard as one at the rim of the
      wide one, and a test holds that number for number rather than trusting the prose). Shipped as
      `BALANCE.challenges.byhand = { reachMul: 0.4 }` over one new lever, `shardReachMulOf`, applied in
      `game/upgrades.js` `attractorReachOf` - the one door the question "how far off does a shard let go
      of the floor" is asked at - so an ordinary run is written by the same line it always was and the
      reference run is byte for byte the run it was.
      **The sweep found the price is not about the net**, and that is the finding worth keeping. Same 32
      seeds, same 5-minute window, careless hand: no net at all **0.55x** (28 of 32 seeds), a fifth
      **0.55x** (27 of 32), two fifths **0.55x** (29 of 32), three fifths **0.58x** (28 of 32), three
      quarters **0.60x** (25 of 32) - and the control, the rule flying with the whole net it ships with,
      **1.00x** with not one seed disagreeing, which is the ladder proving the reading belongs to the rule
      and not to the window. A run pays for the net to stop being free, and pays nearly all of it however
      much net is left; two fifths is the widest cut that still charges the full price, and it was taken
      over the gentler ones for the reason SHORT GRACE was - a cut the eye does not read is not a small
      card, it is no card. The middle run dies at **3m03s against plain's 4m08s**.
      **Which hand can price it turned out to be the interesting half.** Every policy in this house walks
      the arena and lets the net do the collecting; none of them has ever walked *back* to a pile it
      walked away from, because until this rule flew there was nothing to walk back for. So the rule
      starves them all and it starves the best of them worst - on the `aware` hand over 8 minutes it
      reads **0.12x** with 9 of 16 runs dying inside a window the plain hand wins none of - and that is a
      bot with no answer to a net that stopped carrying, not a person playing a harder game. The row is
      flown on the careless hand the ship rules are priced on, `game/challenges.js` says out loud which
      hand cannot price it, and what a person who does go and get the loot pays for it is still a question
      for eyes on a screen. What it exposed is bigger than the rule and is filed in NOTES: **the ladder
      has no hand that goes looking for loot**, so every build every ladder here has ever priced was a
      build the net dealt it.
      **The next session built that hand** (`tools/headless/loot.js`, `tools/simulate.js --loot`, and
      `tools/loot-habit.js` to choose how far it walks). It answers one question - nothing is wrong, where
      do my feet go - and it can never outvote a dodge, which is what makes it safe to put on an
      instrument; it is opt-in, because every number already in the game was measured without it. What it
      measured is the finding, and it points the wrong way from the intuitive one: the walk is worth better
      than **seven times** a standing-still run's middle on the careless hand with eleven of twelve seeds
      behind it, which is what "the net dealt every build" had been worth all along; and it made this rule
      **dearer, not cheaper** - 0.09x careless, 0.07x aware, against the 0.55x the row carries, because a
      hand that flies for its pay loses an engine and not a bonus. The row keeps the magnet-fed number so
      the seven rules stay comparable on one hand, and `tools/challenge-cost.js` now counts the loot habit
      as part of which hand a quote names, so a `--loot` flight reports that it checked nothing instead of
      calling the whole sheet stale.
      **A second way of walking was flown after it, and it is a null.** `--loot-habit wary` discounts a
      pile for every body sitting on it, which is what a person means by choosing a pile; the ladder now
      ranks the ways of walking against each other instead of only against the bot that never moves. The
      look demonstrably moves the walk - it points the feet somewhere else on **23%** of the frames both
      habits answer, onto ground with **6.9** bodies on it against `greedy`'s **8.3**, and it banks a
      little more loot and dies a little less often - but the middle score sits 3% under and the seeds call
      it **16 of 32 each way** on 32 seeds, and no radius from 80 px to 500 px could be separated from the
      simpler habit at all. So what the instrument had been blind to was *whether the bot goes at all*
      (4-8x a run) and not *which pile it picks*, and the simplest habit that explains that stays shipped;
      the ladder re-takes the reading whenever it is flown, and a rival that wins both the middles and the
      seeds now fails it instead of being a note.
- [x] The byte ruler was reading a **rung**, and the rung was hiding **29 KB a step**. Session 162 left a
      note that `test/alloc-probe.test.mjs` was the suite's flakiest file and that the medicine, if it went
      red again, was to take a middle of several probes. It went red again on a tree that had not touched a
      byte, and the medicine in the note would not have cured it, because the disease was not a busy box:
      **the warm-up was stopping on a plateau.** A load does not cool smoothly - it falls in rungs, each one
      flat for thousands of steps and each one a background compile finishing. Measured on `the schedule
      crowd alone`: 1,300 B a step, then ~840, ~720, ~480, ~350, ~286. Six probes sit inside a 10% band on
      every one of those rungs, so the old rule stopped on whichever rung the compiler happened to have
      reached and two processes disagreed about the same crowd by **369 B against 289 B** - a fifth of the
      whole crowd, which is more than the differences the table is asked to resolve. The rule is now *"the
      cheapest probe has not fallen for 12,000 steps, and the six under the wheel agree"*, which a rung
      cannot satisfy because leaving one is a fall and a fall restarts the clock (`warmEnough`, with the
      rungs in its test). Warms to 24,000-51,000 steps a load instead of 20,000-47,000, and a full ladder
      is still about a minute.
      **What it found the moment it could see the bottom is the reason to have done it**: `the same crowd,
      dying` read **29.1 KB a step** and failed its gate, 40 times what it had been reporting.
      `game/effects.js` kept its three shape drags in one module object keyed by shape name and refilled it
      in place, under a comment saying the loop under it therefore allocated nothing. `dragOf[p.shape]` is
      a *keyed* read out of a dictionary-mode object, and a keyed read of a double has to be handed back
      tagged: **a HeapNumber, 16 B, twice a spark a step**, 900 sparks on the cap. The compiler had been
      proving it away, for about ten minutes of arena time - 73,000 steps - and then stopped being able to,
      which is a 10-minute endless run throwing away 3.5 MB a second and scavenging every 0.3 s. Three
      named loads and two comparisons cannot box, and the game's own numbers came down with it: the empty
      arena **64 B → 16 B** (most of the old floor was this lookup, which runs every step whatever is on the
      glass), the schedule crowd 407 → **354**, the endless wall 514 → **449**, the same crowd spread out
      499 → **454**, and the dying crowd - warmed to the bottom for the first time - **713 B** against the
      735 B every budget in this file has been quoting. `FLOOR_BYTES` comes down 128 → **48** (triple the
      reading, and now tight enough to be the tripwire for this whole class of bug: the old game fails it
      at 64 B); `STEP_BYTES` stays at 896, which is 25% over the dearest gated load and was checked the way
      every budget here is checked - **the old code fails it at 29 KB**. The reference run is byte for byte
      the run it was (a drag has never fed back into a run), the suite is 2,617 → 2,619, and the crowd rows
      now reproduce to within 15 B with 28 hogs on 32 cores, which is what the flake was and is.

- [x] **Measured what the size of the window does to a run, because the simulation reads it.** Only four files
      read `world.view` and three of them are gameplay: `waves.js` stands every arrival on the border of the
      window pushed out by the body's own radius plus `waves.margin` (`borderOnRay`, `viewBox`), `bosses.js`
      sizes the Warden's cage as at least the window plus `spec.beyond` (`cageBox`), and `ambient.js` wanders
      the *menu* crowd around a screen's worth of arena - decoration, and no part of a run. So the window is
      part of the run, and until now nobody had said by how much. `tools/window-fairness.js` is the standing
      tool, and `test/arrival-distance.test.mjs` holds the rules it leans on.

      The mechanism, one seed per window, every body written down at the frame it appeared
      (`--distance`, 2026-12-06): the mean distance a body first appeared at was **307px at 480x360, 500px at
      1280x720 and 913px at 2560x1080** - a wide monitor is spawned for from about three times further off.
      The floor under it holds: every walking kind first appeared **256-262px** out (`waves.minDistance` is
      260), and the only kind appearing nearer is the **drifter at 51px**, which is not an arrival at all - a
      dying tank splits into two drifters 8px from where it stood (`BALANCE.kinds.tank.split`), and a body you
      just shot is a body you could see. The one kind deliberately landed inside the window is the sniper
      (`arrival: 'inSight'`, because a body that can neither be run to nor run off has to be shootable): it
      keeps its own 250px floor wherever the glass can offer it and takes the furthest corner of the glass
      otherwise - **202px at 480x360**, measured, which is `waves.js`'s own "the same rule read as far as the
      screen allows" rather than the rule broken.

      What it costs a player (16 seeds, 5-minute window, 2026-12-06). Careless hand - the hand that dies, so
      the one that can be read for survival:

      ```
      window        death   middle   score    kills  crowd
      480x360       15/16   2m06s    4030     264    22.96
      960x540       13/16   2m25s    6508     410    24.84
      1280x720      16/16   1m58s    2385     168    19.68
      1920x1080     14/16   2m20s    6338     395    25.14
      2560x1080     13/16   2m27s    6517     401    26.09
      700x1200      15/16   2m31s    2453     177    23.42
      ```

      and the pricing hand, same seeds and window: **18,852** at 480x360, **21,679** at 960x540, **26,718** at
      1280x720, **19,577** at 2560x1080, with crowd means of 31.6 / 28.4 / 27.3 / 33.7 bodies - 84% to 87% of
      the wave budget, so no row here is short of things to shoot. The shape is the finding: **1280x720 - the
      shipped default, and the size every balance quote in this repo was flown at - is the harshest window and
      the fastest-scoring one at the same time.** Bodies arrive nearest there, so a hand that survives has more
      to kill per minute (26.7k against 19.6k on an ultrawide) and a hand that does not dies soonest (1m58s
      against 2m27s). Both readings are the same mechanism seen from either side of it, and neither is small:
      the same seed and the same hands score **2.7x** differently between 1280x720 and 2560x1080.

      Held by `test/arrival-distance.test.mjs` (5 tests, each proved to bite by reintroducing what it forbids:
      dropping the distance guard, drawing the ring inside the band, growing the sight box, switching the
      in-sight exception off, and decoupling the ring from the window): nothing that walks is landed inside
      `waves.minDistance` at any window from 40x40 to wider-than-the-arena; the ring's floor may never drop
      below the in-sight exception's own floor, so the exception cannot quietly become the rule; an in-sight
      arrival is kept as far off as the window can offer and inside the window it must be visible from; an
      arrival comes in off the edge whenever the window fits inside the arena with room; and the ring grows
      with the window, which is the coupling this item exists to make somebody choose. `test/camera.test.mjs`
      adds the frame's half: the renderer will not report a window under 320px a side (`render/canvas.js`), so
      0x0 and 1x1 both reach the simulation as 320x320 and no run ever has to spawn into a point. `tools/simulate.js` now prints
      `window 1280x720` on its line and takes `--window WxH`, so a quoted run says which game it describes.

- [ ] **Choose whether the arrival ring should stop reading the raw window.** The measurement above is the
      argument that something should be chosen: the same seed and the same hands live 1.28x longer and score
      2.7x differently between two real monitor shapes, and a player on a 21:9 desk is playing a different game
      from one on a laptop while comparing the same scoreboard. Three honest answers, and they are not free:
      **(a) pin the ring** - `ring = clamp(view/2 + margin, 640 + margin, 900)` would pull the ultrawide in and
      leave every window from 1280 down exactly as it is today, which means every quote already in this file
      survives untouched; **(b) leave it** and treat the window as part of the difficulty, in which case the
      run log and any future scoreboard has to record the size it was earned at, as `tools/simulate.js` now
      prints; **(c) compensate elsewhere** - score scaled by ring area, which is a machine nobody would notice
      working until it double-paid someone. Deliberately not chosen here: unlike the pulsar tell this is not a
      tell lying about what is about to happen, and unlike the closing-speed item it needs no yardstick fix
      first - it is a plain question of whether two windows should be one game, and that is the owner's call.

- [x] **Audited the alt-tab promise, and found it kept by two files that neither one alone could keep.**
      PLAN section 6 asks that a run stops when nobody is looking at it, and `main.js` says so on its own
      listener: "the same blur that makes the controls let go of every held key makes the run stop, so a
      player who alt-tabbed away comes back to the arena they left and not to its wreck." Nothing tested
      either half. Both halves turned out to be real, and they live apart: `input/index.js:42` hangs
      `clearInput` on `blur` (keys, trigger, thumb and pad all let go) and `main.js:1647` hangs `loseFocus`,
      which holds the run through `game/run.js` `pauseRun` and raises the pause panel. The comment in
      `keyboard.js` saying `clearKeys` is "called when the window loses focus" points at the first of those
      two rather than at itself, which is the only reason this took a session to be sure of.

      `test/lose-focus.test.mjs` (5 tests) holds it, and each half was proved to bite by taking it away:
      with `clearInput` off the `blur` listener, the let-go test and the alt-tab test fail; with `loseFocus`
      off the other listener, the hold test, the alt-tab test and the double-hold test fail. The alt-tab test
      is the one worth its runtime - it tells the story twice, first with the pause forced *without* the
      let-go (the ship, still believing a key is held because its `keyup` was spent in another application,
      travels a measurable distance after resuming and is still moving), then as the game ships it, where the
      same resume leaves the ship within a fraction of that and under 20 px/s. Also asserted: a blur on the
      title or over an ended run raises no pause (`pauseRun` answers false outside PLAY), and holding a held
      run twice is still one hold with one way out.

- [x] **Fixed the case where nothing told the game nobody was looking: a hidden page.** Continuing the focus
      audit (above), the `blur` listener turned out to be only half of what browsers use. Page Visibility
      fires `visibilitychange` at the **document** and gives it no bubbling, so it never reaches a window
      listener - and, more to the point, a page sitting inside an iframe is not the page that gets blurred
      when the reader changes tab; the host page is, and the embedded game hears nothing at all. This game is
      served as plain static files, which is exactly what people embed, so until now a run in an iframe went
      on fighting - taking hulls, and ending - in a tab nobody was looking at, in breach of PLAN section 6.
      Verified in a real browser before anything was written (`.scratch/attention-browser.mjs`, 2026-12-06):
      a `window` listener heard a document-dispatched `visibilitychange` **0 times**.

      The fix is one door, `src/core/attention.js`'s `watchAttention(onLost)`, which hangs the handler on the
      `blur` of the window *and* on the `visibilitychange` of the document when the page is hidden. Both
      halves of the old promise go through it - `input/index.js` lets go of every control, `main.js` holds the
      run - because the two used to be registered in two different files, where an edit to either could put
      them out of step; a test (`one file knows what losing attention means`) now fails if any other file
      hangs a `blur` or `visibilitychange` listener of its own. The harness grew the matching browser surface
      rather than a shortcut: the stub `document` takes listeners and carries `hidden`, and `game.hidePage()` /
      `game.showPage()` fire the event where a browser fires it - with a test
      (`the harness will not let a hidden-page event bubble`) that fails if the stub is ever made to bubble it
      to the window, because a stub more permissive than the browser is how a wrong listener passes a suite.

      Proven to bite by mutation: moving `watchAttention`'s second listener to the window, deleting it, and
      making the harness bubble - each fails exactly the test that should notice. Held in a real browser too:
      with `document.hidden` forced true and the event dispatched, `world.paused` went true and `world.elapsed`
      did not move across another 500 ms; coming back leaves it held for the player to let go of with Escape;
      no page errors. Three tests added on top of the five already there (8 in `test/lose-focus.test.mjs`), and
      the simulation is untouched - the reference run is byte for byte `74371`, so this is a tell-and-behaviour
      fix for a case that could only ever be seen in an iframe, released as its own small version because
      nothing else is queued to carry it.

- [x] **The HUD's clock row can no longer run off a narrow window.** Following the 320 px floor found in
      session 237 (the frame refuses to report a window smaller than that, `render/canvas.js`), the interface
      was asked the same question - and the panels answered it (card, hangar and end-card fit tests go down to
      phone sizes) but the in-play HUD never had one. Its top-left line writes `TIME … LV n`, then `ENDLESS`
      once the schedule is outlasted, then `TODAY` on a daily, then the rule on a challenged run, each after
      the end of the previous one and nothing said about the width of the glass. Measured with the harness's
      own word records (every painted word's `x` and measured `w`), a run handed the worst row it can be
      given - a seven-figure score, a seven-figure best, endless and 12m22s out, on a daily, under `SWIFT
      CROWD`, the longest rule name - reaches **404 px wide in a 320 px window**, so the rule was painted 84
      px off the glass and cut. It showed at 320x320 and 400x300 and nowhere wider.

      `render/hud.js` now measures the row before painting any of it and drops the least necessary mark until
      it fits: **the day first** (the title and the ending card both say it), **then ENDLESS** (a status, not
      something to act on), **the rule last** - a run flown under `NO DASH` or `ONE HULL` has to keep being
      told so. The clock and the level are never dropped. Colours went with the marks rather than being
      flattened into one style, and a test asserts which ink each one is painted in, because the colour is
      part of what the word means (gold is a reward, dim blue is where the arena came from, pink is the thing
      that hurts you). `test/hud-fit.test.mjs` (4 tests) holds the fit at six window sizes, holds the drop
      order, holds the fact that a window with room still says all three - so the clamp cannot quietly eat
      marks on a normal display - and holds that the clock is never what gets dropped. Proven to bite three
      ways: never measuring, turning the priority upside down, and making the clamp greedier than it needs to
      be (which the suite caught by noticing every mark had gone). Suite **2827 pass**, reference run
      unchanged, one render file touched, released as **v1.9.48**.

      Noted and not fixed: at 320 px a boss's introduction name - world-space, centred, and painted at a size
      meant for a real window - sits across the HUD's clock row. It is the same class of problem (type sized
      for a desktop in a window the size of a stamp) and the next small-window pass should take the banners
      in the same breath; the HUD row is the part that was running off the glass entirely.

- [x] **A synergy card says what it is made of at every size the game will accept.** Yesterday's HUD fix
      established the frame's floor - `render/canvas.js` will not report a window under 320 px a side - and
      said the next pass should take the banners in the same breath. Taking that breath started with the
      rack, because the fit tests had never been asked about the floor: their smallest window was 420x320.
      Adding `320x320` to the list found it immediately. A 320 px window lays **three cards 76 px wide**
      (the two-across rule needs the height as well as the width, and a 320-tall window does not have it),
      and the line a synergy wears instead of rank pips - `BURN 3 + CHILL 3` - ran **2.3 to 6.8 px past its
      card on each side**, worst on `CHILL 3 + DAMAGE 3`. Nothing was shrinking: that row is already on the
      same ladder every other line uses, and its ladder bottoms out at the eight-pixel type floor long
      before a 76 px card is satisfied. Everything from 360 px up was, and is, clean at every height.

      What gives is the **depths, not the parents**. A synergy is dealt only once the run has earned it
      (`game/upgrades.js`), so by the time the card is on the table the numbers are a receipt and not a
      promise - which the code already said in prose - while the names are the thing the card *is*. So
      `drawNeeds` tries the full receipt, and a row that still will not fit is drawn `BURN + CHILL`.
      Measured in a real browser at the floor: three synergy cards side by side, each with `SYNERGY`, its
      name, a cut short flavour row, and `BURN + CHILL` inside its frame with the parents' own tints on the
      edges. `test/card-fit.test.mjs` grows two tests and one size: the floor size in the fit sweep, a test
      that both parents are named at 1280 *and* at 320 with only the digits gone, and one that the cards and
      the row of asks under them are inside the window at ten sizes - which is the guard that would have
      caught the wrong fix here. Laying two across at any height does clear the text, and it pushes the asks
      over the cards at every short window (measured: cards to 299, asks at 288); the old rule needed its
      height condition all along, and now says so in a test rather than only in a comment.

      Still open, and deliberately not touched today: a boss's introduction name - world-space, centred,
      sized for a desktop - lies across the HUD clock row at 320 px. Same class, different painter.

- [x] **A panel that cannot be shrunk enough is hung from its top, so it loses its foot and not its head.**
      The panels are fitted by `scaleToFit`, which shrinks the whole panel as one picture down to a floor of
      `0.6` - and `test/hangar-fit.test.mjs` has said, in prose, that "the clip it leaves is on the rows
      below the fold". That sentence was a promise and it was not true. A centred panel taller than its
      window loses *both* ends at once: measured in real Chromium at 320x320 (6 Dec 2026) the hangar's body
      lay at **-142..462**, so the HANGAR title, the purse and the first ship rows were above the glass and
      the last rows below it. Same for the codex (-261..581) and the settings (-58..378). Prose found it
      while looking for something else: the short-window rule in `index.html` hides the shop chips and says
      "HANGAR · CODEX · SETTINGS NEED PORTRAIT", but the *keys* are bound in `core/keymap.js` and nothing in
      `src/` reads a media query - so a keyboard in a short window still opened a panel the page had just
      said would not fit, and got half of it above the glass. Widening the question also cleared up a
      misunderstanding worth writing down: `scaleToFit` fits *width* as well as height, so a narrow window
      was never the danger; only the height can reach the floor.

      `fitPanel` now flags a panel that is still taller than the window at the floor, and `index.html` hangs
      a flagged panel from its top (`justify-content: flex-start`, `transform-origin: top center`). Measured
      after: the hangar at 320x320 runs **24..629** - heading, purse and four ship rows on the glass, the
      fifth ship below the fold, which is the half of the panel a player can live without. The same floor
      and the same centring turn out to apply to the two ending cards, which reserve 64 px of HUD at the top
      and 84 at the bottom: a 320x320 window wants 0.34 of a death card and the floor gives 0.6, so centred
      it sat at 14..322 - its own score under the HUD's score, and 2 px off the glass. Hung from the top it
      starts below the HUD and gives up its launch hint instead of its headline.

      Tests: `hangar-fit` grows a test that a fitted panel is centred, that a floored one is flagged, and
      that it is centred again the moment the window has the height (proven to bite by pinning the flag off -
      which also cascades three later tests, since they share one game and a failed assertion leaves the
      window where the failure found it); `end-card-fit` grows the same arithmetic on a stand-in that now
      has to model a class list, because the fit writes one. Suite **2833 pass**, reference run unchanged,
      released as **v1.9.50**.

- [x] **The name that goes up before a boss fits the glass, and keeps out of the HUD.** The third and last
      of the small-window finds this week, and the one a phone in landscape actually sees. The sentence
      under a boss's name - `blurb`, the only words the arena ever spends on a fight - has been fitted to
      the window for a long time, with the reason written next to it ("a warning that runs off the edge
      explains nothing"). The name itself was painted at a fixed 46 px and never asked. Measured in a real
      browser at 46 px: `THE ECLIPSE` is **304 px** and `THE WARDEN` **276**, and the glass can be 320 px
      wide, so the name crossed a narrow window edge to edge wearing none of the 28 px margin the line
      below it keeps. It also lands at `0.34` of the window's height, which at 320 px tall is *inside* the
      block of score, best, clock and gun - a boss's name written across the clock.

      `render/hud.js` now runs the name through the same `fitOneLine` as the sentence below it (floor
      30 px: a headline smaller than that is not a headline) and holds the *top* of the name below the
      line the HUD already keeps for exactly that question - `VACUUM_AT`, "under the GUN line's baseline".
      On a landscape phone (844x390, 640x320) that moves the name down about 19 px, which is the whole
      difference between "the clock is under the alarm" and the two of them reading separately; at a
      desktop window nothing moves at all. `test/boss-warning-fit.test.mjs` (3 tests) stages the eclipse's
      warning in a 320 px glass and measures the painted word - margin, then the HUD clearance - and holds
      that at 1280x720 the name is still exactly 46 px at exactly `0.34` of the height, so nobody buys the
      narrow case with a smaller headline everywhere. Each holds by mutation: no fit, no floor, and a greedy
      `widest` each fail exactly the test that owns them.

      **The measurement that mattered more than the fix.** The warden's name did not make the headless test
      fail until the eclipse was used instead, and finding out why came to this: the headless canvas's
      `measureText` - whose header in `test/card-fit.test.mjs` says it is "a little generous, on purpose, so
      that text which fits in here fits in a browser" - measures about **7% under** real Chromium here
      (342 vs 367 on a line of body text, 146 vs 156 on a card title, 258 vs 276 on `THE WARDEN`). The
      claim is now written as what it is, with the numbers, in that file's header: a fit that clears its box
      in the harness with less than ~7% of slack can still overflow in a browser, which is a standing
      caution over every fit test in the suite and the reason a hairline fit wants a real window to settle
      it. Suite **2837 pass** (2833 + the release-notes case v1.9.50 earns + the 3 new), reference run unchanged, released as **v1.9.51**.

      *Corrected one session later, in the v1.9.54 entry: that comparison was not against what a player's
      browser does. The caution stands - a hairline fit wants a real window - but the gap is not a flat 7%.*

      Noted, not fixed: at 320x320 the award plates and the tutorial's `W A S D TO FLY` sit across the
      boss warning, because all three want the same band of a very short window. Neither the fix nor the
      collision is about the same pair of neighbours, and the plates-vs-alarm overlap is the next one in
      line if the floor size keeps mattering.

- [x] **An award stack that the window cannot hold stops at the last plate it can show whole.** The plates
      that announce an award are laid from 104 px down the glass, 52 px tall with 8 of air, and the module
      already refuses a fifth one ("a pile is unreadable by the time the second one lands") - but nothing
      asked how tall the *window* was. Four of them end **336 px down the glass**, which is not an exotic
      number: it is past the 320 px that `render/canvas.js` refuses to report under, and it is the height of
      a phone lying on its side. So on a short window the fourth plate's rule line - 40 px down a 52 px
      plate - was painted below the page, and on a narrow one a 320 px plate sat flush against both edges at
      once, which reads as a band across the glass rather than a plate. Worse, awards come in bunches at
      exactly the times bosses arrive (`FIVE MINUTES` at 300 s, the Warden at 300 s), so the cut plate and
      the alarm are not strangers.

      `toastLayout` now bounds the stack by the glass twice over: a plate must keep `PLATE.edge` px at either
      side, and it must come to rest above `RAIL_BOTTOM` - the room `render/hud.js` already reserves for the
      XP bar, exported now so there is one number for "the bottom of the glass is spoken for" instead of two
      that can drift. The bound is decided where the plate *comes to rest*, not where it is mid-fall, so a
      plate is not put up only to be taken away a tenth of a second later. A plate that is not shown is not
      an award lost: `game/awards.js` banks it and the ending card writes the whole list out - which is the
      same reasoning that already refused a fifth plate. `test/awards-art.test.mjs` grows a test that lays
      four plates at five window sizes and demands of every one that it is inset from the edges and clear of
      the XP bar's room, and that a window with the height still shows all four; it bites three ways - no
      bottom bound, no edge bound, and a bound tighter than the game needs. Suite **2839 pass**, reference
      run unchanged, released as **v1.9.52**.

      **Open, and wanting a decision rather than a patch**: at 320x320 there is genuinely no room for all of
      the alarm band (118..200), the thumb tutorial's `W A S D TO FLY` (about 195..215) and an award plate
      (104..156) - the three overlap each other, and on a phone at the five-minute mark the Warden's name is
      behind the `FIVE MINUTES` plate. Pushing the plates below the alarm only moves the collision onto the
      tutorial, so the honest fix is to say which of the three outranks which and let the losers go unshown
      for those seconds. That is a judgement about what a player must read *now* - my vote is alarm, then
      tutorial, then awards, since awards are the only one of the three the ending card repeats - and the
      geometry is written here so the next session can spend its time on the decision and not the measuring.

- [x] **The alarm outranks the award.** Yesterday's entry left a decision rather than a patch: in a 320 px
      window there is no room for the boss warning's band (118..200), the thumb tutorial's `W A S D TO FLY`
      (~195..215) and an award plate (104..156) at once, and on a phone at the five-minute mark the Warden's
      name was being painted *behind* the `FIVE MINUTES` plate - not a corner of it, the middle of it, for
      the whole 3.1 s a plate holds. Awards bunch on the boss schedule on purpose (`FIVE MINUTES` at 300 s
      and the Warden at 300 s), so that is not a contrived collision; it happens every run.

      **The order is: alarm, then the tutorial, then awards.** The alarm is the one mark on the glass that
      says "in a moment, move" - missing it costs a hull, and a reward you read three seconds late costs
      nothing. The tutorial is next because it is teaching a hand that has not learned the game yet, and it
      already gets the awards to step aside for it. The awards are last because they are the only one of the
      three that is written down again somewhere else: `game/awards.js` banks each one the instant it is
      earned and the ending card lists the whole set, so an award that misses its second on the glass is
      deferred, not lost.

      `render/hud.js` now says where the alarm writes (`bossWarningBand`, exported, spoken with the name at
      its full size so it is the tallest the band ever gets) and `render/toast.js` steps its stack past that
      band the same way it already steps past the thumb's tutorial plate. Stepping, not hiding: the plate
      that would have lain across `THE WARDEN` goes below it, and on a desktop window - where there is room
      above and below the alarm together - all four awards still show, which is asserted, not assumed. The
      two new tests stage a real warning and measure where the plates actually come to rest against the band
      the painter uses, at 320 px and at 1280x720; both bite when the step is removed and when the band is
      inflated. Suite **2842 pass** (2839 + the release-notes case v1.9.52 earns + the 2 new), reference run unchanged, released as **v1.9.53**.

      Still crowded at 320 px and accepted for now: the plate that steps past the alarm can land on the
      keyboard hint, because a 320 px window is full of things that each need a band of their own. The order
      above is what makes that survivable - the alarm reads, the hint reads, and the award is on the ending
      card either way.

      - [x] **The suite had been measuring type in a font nobody plays with.** That entry's
      caution was worth 7%, and being wrong about it turned out to be worth three shipped bugs.
      So the number was chased down with a standing tool, `tools/text-calibration.js`, which
      takes the words the game actually paints - every card name, effect and flavour, the boss
      names and blurbs, every award line, HUD words - and measures them against real Chromium.
      Two things fell out:

      1. **This sandbox has none of the fonts the game asks for.** The family everywhere is
        `"Segoe UI", system-ui, sans-serif`, and `fc-match sans-serif` here answers
        `LiberationMono` - so every word in every screenshot taken here, and every `measureText`
        in the earlier probes, was set in a **monospace** face at exactly 0.600 of the size per
        character. That is what the "7%" was comparing against: a typewriter.

      2. **Against a real proportional face the error is not a percentage at all.** Measured one
        character at a time in Liberation Sans (metric-compatible with Arial): apostrophe 0.238,
        space 0.278, `i` 0.278, digits 0.556, most capitals 0.61..0.78, `m` 0.889, `W` 0.944.
        `THE WARDEN` needs **0.672** per character and a lower-case sentence needs **0.460**, so
        the harness's flat 0.56 was stingy for the marks the game sets in capitals - boss names,
        card names, awards, `ENDLESS` - and roomy for everything else. A fit test could bless a
        caps headline that overflows in a browser, which is the exact failure its own header
        claimed to prevent. The harness now keeps a class table (hair 0.34, lower 0.66, caps
        0.80, wide 1.00, digits 0.60, unknown mark 0.62, every class at or above what the face
        measures) instead of one number. `tools/text-calibration.js` checks the table against
        reality when a browser is to hand - **0 of 121 words underestimated** against the
        proportional face, median 1.16x - and `test/text-metric.test.mjs` keeps the bound honest
        when one is not, holding it from both ends: never under the recorded measurements, never
        more than 1.40x over them, and recording in a test why no single flat coefficient could
        have done the job at all.

      **What that found, all three real and all three at the 320 px floor.** The `SYNERGY` plate
      was sized to its word and then clamped into the card, which cannot work when the word is
      wider than the card: at 76 px the plate needed 91 px and the clamp, given a room that did
      not exist, pushed it 10.8 px out on each side. It is sized to the card now. The parents'
      names - the fallback session 241 chose, correctly, over dropping the depths - need 62 px
      (`BURN + CHILL`) to 77 px (`CHILL + DAMAGE`) in a row with about 52 px to live in, so the
      next fallback is the parents' **marks**: two icons in their own tints joined by a `+`,
      which scale, so they always fit, and which say the same thing without spending type. And
      the tutorial plate was 340 px wide in a window that can be 320, so ten pixels of it were
      painted off each edge of the phone; it is clamped to the glass now and its width was now
      sized from from the longest lesson under the honest metric (366 px), so the lesson is
      still never shrunk where there is room. A third of the same finding: the boss name was
      being placed with its cap-top exactly *on* the clock row's baseline, one float rounding
      from its own promise, and now clears it by 6 px. Two of my own earlier tests disagreed
      with the corrected metric and both were the metric's fault, not the tests': `a synergy
      names both parents at every size` had been passing on the mono measurement, and the award-
      stack test at 320 px had assumed a plate always finds somewhere to go - it does not (it
      misses the room by one pixel), so the awards wait out the alarm and are on the ending card
      regardless, which is what v1.9.52 already decided that means.

      Verified in real Chromium rather than concluded: the rack at 320 px shows three tags
      inside their cards and three pairs of marks, the desktop rack still spells `CHILL 3 +
      DAMAGE 3` in full, and the lesson plate is inside a 320 px glass. Suite **2848 pass**,
      reference run unchanged at 74,371 - the harness is a test tool and nothing here touched
      the simulation - released as **v1.9.54** for the three floor fixes.

      - [x] **The whole frame, netted.** Every fit test so far owns one mark: the clock row, the
      cards, the boss warning, the award stack, the lesson plate, each staged on its own. That
      leaves the marks nobody staged together - a boss bar with its name and phase, the vacuum
      meter, the leech meter, a level-49 XP row, two award plates and a seven-figure score with
      a rule and an endless crowd beside the clock. So a probe staged the busiest HUD a run ever
      draws in a 320 px glass and asked of every word the frame painted whether it is on the
      glass at all. Nothing was off it, which is the whole value of a net: it is worth writing
      when it finds nothing, because then the next change is caught instead of shipped. The net
      is now a standing test, `test/hud-glass-fit.test.mjs` (3 tests), and it is cheap - the
      boss is stood by the schedule rather than flown to, so the file runs in under half a
      second. The probe did find one thing, about the harness: a word drawn during the arena
      pass carries **arena metres** in its `x` and `y`, so the first sweep reported an off-
      camera `VACUUM` label as running to 1535 px in a 320 px glass - blaming the camera for a
      word that is simply out at sea. The harness now records `at` (where the word landed in
      device pixels) and `scale` with every word, so a test can tell the frame's own pass from
      the world's; the HUD pass is the transform that scales by `view.DPR` and translates by
      nothing. Every fit test that has ever measured a word off `x`/`y` measured the HUD, which
      is the pass they meant, so nothing else needed changing. Three of them hold: nothing off
      the glass at 320x320, the XP row clear of the frame-rate readout at 320x300 (the one pair
      in the frame that is written at the same height and has never been compared), and a roomy
      window losing none of the marks the tight case is allowed to drop. They bite: 150 px of
      drift on the XP row trips the net, 60 px trips the clearance, and refusing to draw the
      boss's phase trips the roomy-window case. Suite **2852 pass** (2848 + the release-notes
      case v1.9.54 earns + the 3 new), reference run unchanged at 74,371 - nothing shipped is
      touched, so this rides out with the next release that has a reason to be made.

      - [x] **The thumb's half of the glass, measured.** The touch controls are the only
      interface a phone player actually touches, and nothing in the suite had looked at them at
      more than one window. The layout comments make promises - two buttons sharing a right edge
      without sharing pixels, the pause plate keeping out of the hull pips, the dash clearing
      the XP bar - and promises that are not run are not kept. Stood up `test/touch-
      fit.test.mjs` (5 tests) over six phone sizes and the frame floor: both discs on the glass
      with the word across each inside its own circle, the two buttons not overlapping, the
      pause plate below the hull readout (which needed `HULL_BOTTOM` said once out of
      `render/hud.js` rather than remembered as a magic 96 in two files), and the stick's reach
      held to the 46..90 px its own constants promise - "below it the stick is a fidget, above
      it it costs a wrist". One of those tests was vacuous when first written: "a full lean
      travels less than the short side" cannot fail at a share of 0.19, so it was replaced by
      the promise the constants actually make, which does fail when STICK_MAX is loosened. It
      found a real one. **The XP row ran under the dash's ring.** Measured 8 Dec 2026 with a
      finger on the glass at the floor size: a `LEVEL 100 · 12345/12345 XP` row came to 1.5 px
      *inside* the disc, a level-49 row 0.5 px inside and a level-2 row a hair's 1.7 px out, so
      the design had no margin at all at 320 px wide and the widest row a run ever writes was
      already through the button that says DASH. `xpRowX` in `render/hud.js` now pulls the row
      left by exactly what clearing the circle needs and not one pixel more, so a keyboard run
      and a desktop window see the row centred exactly where it always was. Two geometric notes
      worth keeping: the disc has to be measured at the row's own height, because a circle is
      thin at the bottom where the row lives; and the clearance has to be spent off the row's
      *corner*, because that is what comes nearest a centre sitting above and to the right of it
      - the first version measured the disc's left edge at the row's height, promised 6 px and
      delivered 2.5. Verified in a real page at 320x320 with `hasTouch`, tapping to claim the
      stick: the row stands clear of the ring, the bar under it clears too, and the page is
      quiet. Suite **2857 pass** (2852 + the 5 new), reference run unchanged at 74,371, released
      as **v1.9.55**.

      - [x] **What the thumb shares its corner with.** The session before last measured the two
      controls against the glass; this one measured them against their neighbours, and found the
      award stack painting over the button a phone run lives or dies by. A full stack is what a
      boss schedule actually hands out, it hangs down the middle of the glass, and on a phone
      the dash disc lives there: measured 8 Dec 2026 with a finger on the glass, the fourth
      plate of a stack came to **48 px inside** the dash disc at 320x480 and the second plate 24
      px inside at 320x320, for the four seconds a plate holds. The floor the stack may not
      cross now rises to the top of the disc when a thumb is up (`render/toast.js`, reading
      `dashButton` and `thumbUsed`), and the plates that no longer fit are not shown - the same
      standing that already refuses a fifth plate, and the cheap half of the bargain because
      every award is banked on being earned and repeated on the ending card, which a dash is
      not. On a desktop, where the disc and the stack have room for each other, all four still
      show, which is asserted rather than assumed. The second relation was thinner rather than
      broken: the pause plate's floor (96 px down the glass) was written when the only thing
      above it was the hull pips, and the leech meter grew under them since, so in a window 300
      px tall or shorter the plate's top sat **4 px** under the leech bar. Left where it is -
      the floor exists to keep the two buttons off each other's corner, and no phone is that
      short - but it is now measured and named: `rightBlockBottom()` says the readout's lowest
      pixel once, from the HUD's own constants, including the leech bar only when the run owns
      the leech line, and the test holds the plate 3 px clear of it at every phone size and at
      320x260. Lesson for the next neighbour: a floor constant written against one neighbour
      goes stale the day a second one grows beside it, and only a measurement says so. Suite
      **2859 pass** (2857 + the release-notes case v1.9.55 earns + the new pair), reference run
      unchanged at 74,371, released as **v1.9.56**. Verified by the layout arithmetic the
      painter itself uses - `toastLayout` is the single source for where a plate rests, which is
      why a test with no pixels can promise it - rather than by a screenshot, since staging four
      earned awards in a live page needs a door I chose not to add for a test.
