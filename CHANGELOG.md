# Starfall — changelog

## 1.9.56 — 2026-12-08
Awards stop covering the DASH button on a phone.
- When several awards land at once — which is what a boss schedule does — the stack hangs down the middle
  of the glass, and on a phone that is where your thumb's DASH button lives. The fourth plate of a full
  stack was being painted 48 px *inside* the button at one common phone size, and stayed there for the
  four seconds it holds. Awards now stop above the button, and the ones that no longer fit are simply not
  shown — every one of them is still banked the moment it is earned and written out in full on the ending
  card, while a dash you cannot press is just gone.
- The pause plate is also held clear of the leech meter that hangs under the hull pips, not only the pips
  themselves.
- 2,859 tests green; the reference run is **74,371** / level 56 / 3,892 kills — unchanged.

## 1.9.55 — 2026-12-08
On a phone, the level and XP line no longer runs out from under the DASH button.
- The row that says `LEVEL 49 · 1818/2545 XP` sits along the bottom, and so does your thumb’s DASH
  button. On a narrow phone they were occupying the same pixels: the button’s bright ring cut through the
  end of the line, and the wider the numbers got the further it cut. At the smallest window the game will
  draw, a late-run line was already an inch into the button.
- The line now shifts left by exactly as much as it needs to stand clear of the button — and no more. On a
  keyboard, and on any window with room for both, it is centred exactly where it has always been.
- The touch controls are now measured at every phone size the game is asked for, which they never had
  been: both discs on the glass with the word across each, the two buttons not sharing pixels, the pause
  keeping out of the hull pips, the stick a lean worth making.
- 2,857 tests green; the reference run is **74,371** / level 56 / 3,892 kills — unchanged.

## 1.9.54 — 2026-12-07
Three fixes where the game was drawing past the edge of a small screen.
- On a phone in a rack of three, the **SYNERGY** badge was wider than the card it sits on, so it was
  painted hanging off both edges. It is sized to its card now.
- Same cards, same narrow window: the two upgrade lines a synergy is made of (`CHILL + DAMAGE`) could not
  fit either, and were being cut off. Where there is room they are still spelled out as they always were;
  where there is not, they are now drawn as the two lines’ own marks, in their own colours — the same
  symbols the codex and hangar use. A card too narrow for words is not a card that says nothing.
- The first-lesson plate was a fixed 340 px wide in a window that can be 320, so ten pixels of it were
  being painted off each side of the glass. It stays on the screen now, and a desktop window still sees
  the lesson at full size.
- A boss’s name arriving at the top of a short window was sitting exactly on the line under the clock;
  it now keeps a little air.
- Found by fixing the measuring stick rather than the picture: the headless test canvas had been guessing
  word widths with one flat per-character number, which was too narrow for capitals and too wide for
  lower case, so type could pass every fit test in the suite and still overflow in a real browser. It
  keeps a table of character classes now, checked against measurements from a real proportional face.
- 2,848 tests green; the reference run is **74,371** / level 56 / 3,892 kills — unchanged.

## 1.9.53 — 2026-12-06
If a boss is arriving and you just earned something, the boss goes first.
- Awards arrive on the same clock as bosses — `FIVE MINUTES` and the Warden both land at five minutes —
  and for the 3.1 seconds a plate holds, it was being painted **over** the boss warning: on a phone lying
  on its side, the award plate sat across `THE WARDEN`, `INCOMING` and the line explaining what the fight
  does, which is the one message you cannot afford to miss.
- **The order is now alarm, then the on-screen teaching, then awards.** The alarm is the only mark on the
  glass that says “in a moment, move”; missing it costs a hull, and reading a reward three seconds late
  costs nothing. So an award plate that would lie across the warning steps past it, the same way the stack
  already steps aside for the thumb’s tutorial. On a desktop window, where there is room above and below
  the warning together, all four awards still show — that is asserted, not assumed.
- An award you do not see at that moment is not an award you missed: it is banked the instant it is earned,
  and the ending card still writes out every one you picked up.
- Two new tests stage a real boss warning and measure where the plates actually come to rest against the
  band the warning paints in, at a 320 px window and at 1280x720.
- 2,842 tests green; the reference run is **74,371** / level 56 / 3,892 kills — unchanged.

## 1.9.52 — 2026-12-06
Award plates that the window cannot hold are not put up half-off the page.
- The game refuses a fifth award plate at once, because a pile is unreadable. What nothing had asked is
  how **tall the window** was: four plates start 104 px down and end **336 px down the glass**, which is
  past the 320 px the frame refuses to report under — and is the height of a phone lying on its side. So
  on a short window the fourth plate’s line about what you earned the award for was painted below the
  page, and on a narrow window every plate sat flush against both edges, which reads as a band across
  the glass rather than a plate. It matters at exactly the wrong moments: awards come in bunches at the
  times bosses arrive, so `FIVE MINUTES` and the Warden’s alarm are announced in the same second.
- **A plate must now fit the glass it is drawn on**: it keeps a margin at either side, and it comes to
  rest above the room the XP bar owns at the bottom — one shared number for “the bottom of the glass is
  spoken for”, rather than two that could drift. A plate that is not shown is not an award lost: it is
  banked the moment it is earned, and the ending card still writes the whole list out.
- A new test lays four plates at five window sizes and demands of every one that it is inset from the
  edges and clear of the XP bar — and that a window with the height still shows all four.
- 2,839 tests green; the reference run is **74,371** / level 56 / 3,892 kills — unchanged.

## 1.9.51 — 2026-12-06
The alarm that names a boss now fits the screen it is shouted on.
- Before a boss arrives the arena puts up its name, `INCOMING`, and one line about what the fight does.
  That line has always been shrunk to fit the window. **The name never was** — it was painted at a fixed
  46 px, and in a real browser `THE ECLIPSE` is 304 px wide and `THE WARDEN` 276 px, while the glass can
  be as narrow as 320 px. On a phone lying on its side, and on any narrow window, the name ran from edge
  to edge and spent none of the air the sentence underneath it keeps.
- The name also lands a third of the way down the window, which on a short window is *inside* the HUD’s
  own block of score, best, clock and gun: a boss’s name written across the clock. It is now held below
  the line the HUD keeps for that, and on a desktop window nothing moves at all.
- Three new tests stage the Eclipse’s warning in a 320 px window and measure the painted word — the
  margin it keeps, the clearance it holds from the HUD — and hold that at 1280x720 the name is still
  exactly 46 px at exactly a third of the way down, so the narrow case was not bought with a smaller
  headline everywhere.
- One thing measured on the way and now written where the tests can read it: the headless canvas that
  these fit tests measure with comes out about **7% under** what a real browser measures for the same
  words. A fit that squeaks past in the tests with less than about a twentieth of slack can still
  overflow in a window, so hairline fits are worth eyeballing.
- 2,837 tests green; the reference run is **74,371** / level 56 / 3,892 kills — unchanged.

## 1.9.50 — 2026-12-06
A panel too big for the window now loses its foot, not its head.
- The hangar, the codex, the settings and the pause are all measured and shrunk as one picture to fit the
  window, down to a floor of 60% — below that the type would not be readable, and a clipped panel still
  is. What nobody had noticed is that a panel taller than its window was **centred**, which loses both ends
  at once. In a 320 px square window the hangar lay from **142 px above the top of the glass to 142 px
  below the bottom**: its own title, your stardust, and the first ships were the part you could not see.
  The death card did the same thing inside the strip the HUD reserves, so a late run's card put its own
  score underneath the HUD’s score and ran off the bottom of the page.
- **A panel that cannot be shrunk enough is now hung from its top.** The heading, the purse, the first
  rows and — on the ending card — the score, the day and what killed you all stay on the glass, and what
  falls off the bottom is the last rows and the launch hint. Measured at 320x320: the hangar went from
  −142..462 to 24..629, and the death card from 14..322 to a card that starts below the HUD. On any
  window big enough for the panel, nothing has changed at all.
- This also puts a written rule behind a promise the code had been making in prose for a while — “the clip
  it leaves is on the rows below the fold” — and checks the arithmetic for the ending cards too.
- 2,833 tests green; the reference run is **74,371** / level 56 / 3,892 kills — unchanged, nothing in the
  simulation moved.

## 1.9.49 — 2026-12-06
A synergy card says what it is made of, even three-across in a window the width of a paperback.
- **The upgrade rack no longer writes outside its cards at a very narrow window.** Below about 360 px wide
  the game lays its three cards 76 px across, and the line a synergy wears in place of rank pips —
  `BURN 3 + CHILL 3` — was running **2.3 to 6.8 px past the edge of its card on each side**, worst on
  `CHILL 3 + DAMAGE 3`. That line is already on the same shrinking ladder as everything else on a card, and
  the ladder bottoms out at eight-pixel type long before a 76 px card is satisfied, so there was nothing
  left to shrink. It showed at 320 px wide and nowhere wider — but the game refuses to report a window
  smaller than 320 px, so that is a size a player can genuinely hand it.
- **What gives is the depth, not the parents.** A synergy is only dealt once your run has already earned it,
  so the numbers on that line are a receipt rather than a promise, while the names are the thing the card
  *is*. A row that still will not fit is now drawn as `BURN + CHILL`: both parents named, in their own
  tints, in a card that keeps everything inside itself. On any window with room, nothing has changed.
- The rack's fit tests now reach the frame's own floor of 320 px, and include a check that the cards and
  the row of asks beneath them stay on the glass across ten window sizes. 2,830 tests green; the reference
  run is **74,371** / level 56 / 3,892 kills — unchanged, render-only.

## 1.9.48 — 2026-12-06
Type that stays on the glass, however small you make the window.
- **The HUD no longer runs off a narrow window.** Its top-left line is the one line that grows with the run:
  `TIME … LV n`, then `ENDLESS` once you have outlasted the schedule, then `TODAY` on a daily, then the rule
  on a challenged run — each written after the end of the last, and nothing ever said about how wide the
  glass was. A run handed the worst row it can be given (seven-figure score, endless, a daily, under
  `SWIFT CROWD`) measured **404 px in a 320 px window**, so the rule was painted 84 px off the edge and cut.
  The frame refuses to report anything under 320 px a side, and a player can hand the game that size by
  dragging the window or by embedding it; at 320x320 and 400x300 it was happening, and at nothing wider.
- **The row now measures itself before painting and lets the least necessary word go**: the day first (the
  title and the ending card both say it), then `ENDLESS` (a status rather than something to act on), and the
  challenge rule last — a run flown under NO DASH or ONE HULL has to keep being told so. The clock and the
  level are never dropped, and a window with room still says all three, so nothing was silenced to make the
  narrow case work. Each word keeps its own colour, because the colour is part of what it means: gold is a
  reward, dim blue is where the arena came from, pink is the thing that hurts you.
- Four new tests hold the fit at six window sizes, the drop order, the colours, and the fact that a roomy
  display loses nothing — each proved to bite by never measuring, by turning the priority upside down, and by
  making the clamp greedier than it needs to be.
- 2,827 tests green; the reference run is **74,371** / level 56 / 3,892 kills — unchanged, as this is a
  render-only fix.

## 1.9.47 — 2026-12-06
Nobody looking is nobody looking, however the browser says it.
- **A hidden page now holds the run.** PLAN section 6 promises that a run stops when nobody is looking at it,
  and it was kept with one listener on `blur`. That is only half of how browsers say it: `visibilitychange`
  is fired at the *document* and never reaches a window listener, and a page inside an iframe does not get
  blurred at all when the reader changes tab - the page hosting it does. So an embedded copy kept fighting,
  taking hulls and ending, in a tab nobody was looking at. Now the game listens for both, on the targets the
  browser actually fires at; a hidden page is held exactly as hard as a blurred one, and coming back leaves
  it held until you press on. Checked in a real browser first: a window listener there heard a
  document-dispatched `visibilitychange` zero times, which is the whole hole measured.
- **One door for attention.** `core/attention.js` is now the only file allowed to know what "the player
  stopped looking" means; the two halves of the promise - hold the run, and let go of every control, which
  used to be registered in two separate files where an edit could put them out of step - both go through it,
  and a test fails if any other file hangs a `blur` or `visibilitychange` listener of its own.
- The headless browser grew the matching surface (`hidePage`/`showPage`, a `document` that takes listeners),
  with a test that fails if the stub is ever made more permissive than a real browser - a stub that bubbles
  what a browser does not is how a wrong listener would pass the entire suite.
- The alt-tab story itself is now tested end to end: hold a movement key, switch away, release the key in the
  other application so the browser never sees it - the ship no longer slides one way forever after you get
  back. The test tells that story twice, once with the guard deliberately bypassed, so it cannot go quiet.
- 2,822 tests green; the reference run is **74,371** / level 56 / 3,892 kills - unchanged, because this was
  always about a case only an iframe could reach.

## 1.9.46 — 2026-12-06
The game can write down your own hands, and five places a bad number could land got floors.
- **`STARFALL.recorder`: record a run in the browser and keep it.** From the title screen, `start()`, play,
  `stop()`, and `save()` writes `starfall-<seed>-<frames>f.json` - every key and mouse move stamped with the
  frame it landed on, and what each of those frames actually cost the display. That last part is the whole
  trick: a browser does not tick at a fixed rate, so a recording that only said which frame a press landed on
  could not be flown anywhere else. A real page under Chromium - frames of everything from 0 to 100 ms - was
  recorded, saved, and flown back by all three readers (the headless replay, the re-timer, the tape viewer),
  with every checkpoint agreeing and nothing diverging. It is a developer's door like `stepAt`, not a button.
- **The page can be handed a clock.** `STARFALL.stepAt(ms)` lets a caller give the game one frame at a chosen
  timestamp, and the display's own queued frame is dropped rather than run - which is what makes a real
  browser stepable, and is how the viewer scrubs a run one frame at a time.
- **Five places a bad number could land, now floored.** None of them are reachable from a table as it ships,
  all of them were found by flying one bad number at a time (502 mutants, `tools/mutate.js`): a painted
  position that is not a number used to crash the off-screen arrow ring; a negative top speed used to divide
  steering by zero; a counted upgrade with a negative step used to size an array to minus three; a negative
  drift threshold used to send a turret - and a mine's fallout - off to nowhere. No number moved: the
  reference run is untouched.
- New standing rules in the suite, each one proved to bite by reintroducing the bug it forbids: every
  scheduled boss phase must warn and the warning must be at least as long as `bosses.telegraphMin`; every
  warning the sim starts must also be said out loud; there is exactly one door through which a hull is lost,
  and every harm channel waits for the grace; every list the game banks must keep fitting the save store's
  ceiling (which `remember` throws at rather than trimming); every kind row must carry its numbers.
- 2,807 tests green; the reference run is **74,371** / level 56 / 3,892 kills.

## 1.9.45 — 2026-12-06
A tell that does not lie, and a crash that needed a freak to reach it.
- **A pulsar's mark now stays bright on the frame it lands.** The ring was drawn from a countdown
  computed in the painter, and on the one frame that mattered - the blast arriving - that countdown had
  already rolled into the wait for the *next* mark, so the circle you were dodging went faint for exactly
  one frame. There is one accessor for it now, `markOf`, and the painter only draws what it says.
- **A body whose hull could not be read can no longer take a run down.** A shot checks that a body is
  still alive before hitting it, and the old check was `hp <= 0` - which a hull that is not a number
  answers as "alive". Two shots in one frame could then kill the same body twice, and killing a body
  that is already gone is a bug the game throws on deliberately. The three places that re-check a list
  they collected earlier in the frame now ask `hp > 0`, which reads an unreadable hull as not alive.
  Nothing about a body with a hull changed - that fix moved no number anywhere in the suite.
- **Every ship against every gun now flies in the tests** - all 25 hangar combinations, which no test
  had done before, and the first thing the sweep's mutation testing found was the crash above.
- New standing rules in the suite: a telegraph's clock and its measured duration must be set together,
  and a painter may not compute a countdown for itself.
- 2,764 tests green; the reference run is **74,371** / level 56 / 3,892 kills.

## 1.9.44 — 2026-12-05
A fourth synergy: the loot pays for the ground.
- **TRIBUTE**, mines 3 + magnetar 3. Every crack in the magnetar's field now lays another row of mines
  behind the ship - the mine line's own row, at its own spacing, with its own sound - so a run that
  flies back over its own battlefield lays ground faster than it flies. The card adds no damage number
  and no radius: what it buys is ground that is already priced. Measured on 8 seeds, **+5.5% of the
  damage a run takes off bodies** at a two-minute window (1.055x dealt, 1.011x free), which is the band
  the other three synergies read in.
- **QUARTET**, the award for holding every synergy in one run, and TRILOGY now says *three*.
- A first version of this card - a crack tripping the nearest mine instead of laying one - was built,
  tested and **measured out**: 0.979x of a run's damage while 281 mines went off against 200, because
  a mine is a trap and a trap pulled early is a trap wasted. The numbers are in the balance row.
- 2,727 tests green; the reference run is unchanged at 73,953 / level 56 / 3,870 kills.

## 1.9.43 — 2026-12-05
A hull taken by a circle says whose circle it was.
- The death card asked *what took the run down* and answered `A BLAST` for the one body in the game
  whose whole design is the circle it draws. A blast now names what let it off, the way a shot, a beam
  and a blade already did: **TAKEN BY A PULSAR'S BLAST**, **TAKEN BY A BOMBER'S BLAST**, and the same
  words in the rack that costs the hulls. A blast with nobody to name it still reads `A BLAST`.
- Five ways to lose a hull name themselves now: contact, a shot, a beam, a blade and a blast.
- Nothing about a blast changed - damage, radius, shove, sound. The reference run is byte for byte the
  run it was.

## 1.9.42 — 2026-11-11
A ruler for the ship's own numbers, and a control card priced before it was built.
- **`node tools/motion-ladder.js`** flies the three numbers a control card could be built from - the
  engines' top speed, the dash's wait, the dash's reach - at the shares of the shipped number a card
  ladder would span, on the same seeds, and pairs every row against the ship's own seed by seed.
  `--lever`, `--values`, `--dash`, `--shards`; 14 tests in `test/motion-ladder.test.mjs`.
- **What it read, and why no card was built.** On 24 seeds of the careless hand a third more speed
  than the Wisp's is *shown worse* on 20 of 24 (p = 0.002, median 0.65x the score): the middle death
  falls 2m33s -> 1m59s, PLAN's band empties 3 of 22 -> 0 of 24, and the drifter rises to 50% of the
  deaths. The shipped 320 px/s sits at the top of the curve. The two dash levers cannot be priced:
  a 60% shorter wait buys three dashes in five minutes, because what bounds a player's dashes is how
  often the ship is cornered and not how long it waits.
- Nothing in `src/` moved; the reference run is byte for byte what it was.

## 1.9.41 — 2026-11-11
A new award: TRILOGY.
- **Hold all three synergies in one run** - THERMAL SHOCK, KINDLING and FROSTBITE - for 120 dust.
  It reads the same synergy count as IN COMBINATION, so it adds an objective without adding state.
- Priced in `BALANCE.awards.rows`; covered by the awards table and "every award can be earned" tests.

## 1.9.40 — 2026-11-11
PULSAR's mark now shows its clock.
- A solid orange arc fills clockwise inside the dashed circle over the 0.9-second wind-up, so the
  floor tells you *when* it will go off as well as *where*. A waiting `ready` mark shows a full
  circle because the blast is due.
- Paint only: the reference run and every simulation number are unchanged.

## 1.9.39 — 2026-11-11
Two PULSARs no longer overwrite each other's marks.
- A second pulse that is waiting its turn now **holds its marked place** instead of walking and
  replacing the coordinates with a direction. The warning circle also stays up until the blast is
  actually paid, rather than blinking out for the waiting step.
- Covered by a two-pulsar test in `test/pulsar.test.mjs`; the reference run is unchanged.

## 1.9.38 — 2026-11-11
Two small tells for the newest content.
- **FROSTBITE gets its own icon**: CHILL's snowflake with a crack through it and two chips leaving,
  so the card shows the break it sells instead of borrowing the parent's untouched mark.
- **PULSAR's mark now ticks**: a 60 ms low triangle when the dashed circle is fixed on the ground.
  It sits under the blast that follows and does not change the simulation.

## 1.9.37 — 2026-11-11
A third synergy: FROSTBITE.
- **Chill 3 + Damage 3.** A body that dies cold now comes apart with the rank-five shatter: it
  throws its frost outward, chills what it catches and can chain, using the cold line's own shatter
  spec. It is an unlock, not a second damage number.
- At 5 minutes on eight seeds with both parents held, it reads **1.012x score / 1.032x damage** when
  dealt and **1.014x / 1.065x** at the free ceiling. The reference run takes it and stays alive at the
  cap.
- Three tests in `test/frostbite.test.mjs`; the card fits the phone rack and the rank object stays a
  fixed literal.

## 1.9.36 — 2026-11-11
A new enemy: the PULSAR.
- **A pink five-point star that marks your ground.** It keeps its distance, and every 3.4 seconds it
  draws a dashed circle where you are standing, waits 0.9 seconds, then drops a blast there (radius
  96, damage 5, shove 220). The circle is the promise: walk out of it and the blast costs nothing.
- **It stands still under its own mark** and can be caught in the blast if you lead the circle back
  over the star. It arrives from 9:20, cost 8, weight 1, so it is a late-run problem rather than
  weather.
- The mark is paid by its own pass after the crowd has walked, so the blast can never remove bodies
  while the crowd loop is reading them. The enemy keeps no new fields: the marked point reuses the
  direction pair and a `ready` stage, and the empty-arena alloc floor stays at 16 B.
- Five tests in `test/pulsar.test.mjs`; the reference run is `74,459 / level 57 / 3,938 kills /
  5,070 shards / hull 2` (the blast's own kills are unpaid; the run is alive at the cap).

## 1.9.35 — 2026-11-11
KINDLING now fits a phone card.
- **The card says `A BURNING KILL FEEDS 2`.** The old effect line ended `…TW…` in the two-across phone
  rack, and the five-line flavour crowded the `BURN 3 + LEECH 3` parent row. The effect is shorter and
  the flavour is one sentence (`A burning death feeds the leech twice.`), so the icon, effect, flavour
  and both parent names are whole inside a 390x844 card.
- A test paints the three-card phone offer with KINDLING in it and refuses a cut word or a word outside
  its card.

## 1.9.34 — 2026-11-11
A ninth challenge rule: **DROUGHT**.
- **Shards buy 40% less experience.** The score a shard pays on pickup is untouched; the build simply
  arrives slower, so the run feels the rule through fewer levels before it feels it in the score.
- **What it costs:** 24 seeds of the careless magnet hand at 5 minutes read **0.66x** plain's middle,
  with plain winning **19 of the 24** pairs (p = 0.007), deaths 15 against 14 and hulls 67 against 68.
  The quote re-flies under `--strict`.

## 1.9.33 — 2026-11-11
A second synergy, and a performance trap the twentieth line exposed.
- **KINDLING — burn 3 + leech 3.** A body that dies alight counts **twice** toward the leech. The card
  is dealt only once both parents are at rank 3, like THERMAL SHOCK, and it wears its two parents on
  its frame: fire outside, the leech's mint inside.
- **The rank object is fixed-shape again.** Adding the twentieth line turned `world.upgrades` into a
  dictionary, and the per-step leech read off it boxed: the alloc probe's empty arena jumped from 16 B
  to **720 B a step**. `newRanks` is now one fixed-shape object literal, held equal to the line table by
  a test; the floor is back to **16 B** and the schedule wall reads **333 B** (was 349).

## 1.9.32 — 2026-11-11
The mender shows the ground it can patch.
- **A faint mint floor ring at its 120 px support radius.** Before this, the mender's reach was only
  visible for the 0.3 s the pulse ring lived, which is after the heal. The ring sits under the crowd
  beside the shielder's dashed field - one thin solid ring in the shard colour, because a mender heals
  one body and never itself. The pulse still appears inside it on the beat.

## 1.9.31 — 2026-11-11
A new enemy: the **MENDER**.
- **A violet cross that patches the crowd.** It arrives at 8:20, rare, and stands off at 170-270 px.
  Every 2.6 seconds it heals the most wounded *other* body within 120 px by 2 hull - the lowest share
  of its own hull first, never itself - and a mint ring is the tell. Killing the one doing it is the
  answer; shooting the crowd through it is not.
- **A crowd that helps itself for the first time.** The roster had every way to hurt the ship and no
  way for the crowd to keep one of its own standing. The mender is a new decision, not a new damage
  system.
- The reference run is now **74,748 / level 57 / 3,997 kills / 5,068 shards** (was 73,354 / 3,898 /
  4,998); a four-run batch all survives the cap (median score 67,703). Shape, palette, codex, wave
  clock and heal tests all know it.

## 1.9.30 — 2026-11-11
PRESSURE is a pace rule now, and the sheet says so.
- **The score is a wash, so it carries no score quote.** At 0.3 a 48-seed flight reads 0.96x plain's
  middle (plain 28 of 48) with deaths 34 against 31 and hulls 156 against 132; at 0.15 it is 0.94x with
  a shorter life. A wave field pays its own shards, so the score barely moves however hard the director
  presses. PRESSURE keeps `gapMul: 0.3` (233% more waves), is reported unjudged by
  `tools/challenge-cost.js` beside NO DASH, and its cost is the deaths and hulls columns, not the score.

## 1.9.29 — 2026-11-11
PRESSURE was tuned from a flavour setting into a challenge.
- **The wave gap went from 0.45 to 0.3.** At 0.45 a 48-seed flight read 0.96x plain's middle - above
  the 0.95x bar the ladder calls a challenge - so the crowd now refills **233% faster** instead of
  122%. On the quote's 24 seeds it reads **0.89x**, plain winning 16 of the 24 pairs (p = 0.152),
  deaths 18 against 14 and hulls 75 against 68. It is paid for in the score column; the pair is still a
  lean and the row says so.

## 1.9.28 — 2026-11-11
A 360x640 phone can open the hangar.
- **The small-phone shop fits.** At the 0.6 fit floor the hangar was taller than a 640 px screen: the
  `HANGAR` title and the `CLOSE` chip were off the glass and the thirty-award rack made the shop taller
  than the shop's own purpose. A short-phone rule now lays the shop at phone width, stacks the two shop
  racks in one column, and hides the awards rack there; the awards are still in the codex, and a 390x844
  phone still shows them in the hangar. `HANGAR`, the purse, five ships, four perks, both hints and
  `CLOSE` fit at 360x640 with scale 0.671.

## 1.9.27 — 2026-11-11
A new challenge rule: **PRESSURE**.
- **The crowd refills 122% faster.** The wave director's gap between one wave and the next is
  multiplied by 0.45 under the rule, so the arena still fills to the same body wall but stops being
  quiet as soon. It is the eighth rule on the sheet, after THICK CROWD and before BY HAND; the cycle,
  title line, pause rack, codex rules rack and per-rule best all know it.
- **What it costs**, on 24 seeds of the careless magnet hand at 5 minutes: **0.86x** plain's middle
  score (plain won 13 of the 24 pairs - a lean, not a finding), with deaths **18 against 14** and hulls
  **87 against 68**. The rule is about pressure, and the deaths and hulls are where it shows.
- `tools/challenge-cost.js --gap` sweeps the number, and the 24-seed quote re-flies with `--strict`.

## 1.9.26 — 2026-11-11
A phone on its side says where the shops went.
- **The compact landscape title explains its three chips.** The HANGAR, CODEX and SETTINGS chips are
  hidden in landscape because those panels need a portrait-height plate, but nothing said so. One line
  now reads `HANGAR · CODEX · SETTINGS NEED PORTRAIT` under `TAP TO LAUNCH`, on the short-landscape title
  and nowhere else.

## 1.9.25 — 2026-11-11
The interface paints over the thumb's controls, so a landscape stick cannot hide the XP bar.
- **A meter is a reading; a stick is a control.** On a landscape phone a floating stick put down near
  the bottom reached across the XP bar and its `LEVEL · XP` caption, because the touch layer was painted
  after the HUD. The HUD now paints last: score, hull, boss bar and XP bar stay whole, while the ring is
  still visible around the bar. Nothing about the controls or their hit areas moved.

## 1.9.24 — 2026-11-11
A phone on its side gives its level cards the height they have.
- **The landscape level rack was short.** Three 236 px cards in a 390 px window were capped at 0.7 of
  the height, 179 px, and the longer flavour lines were cut with an ellipsis. A short, wide window now
  lets a card use 0.86, so the same cards are 220 px, sit at y 131-351, and still clear the ask row at
  358. The third description keeps its sentence.

## 1.9.23 — 2026-11-11
A phone on its side opens on a title instead of a blank screen.
- **The landscape title is the flying title.** At 844x390 the fourteen-row control list, the standing
  lines and six chips did not fit: the mark was above the glass and the launch hint below it, while the
  thumb rail sat over the last control rows. A short-landscape rule now shows the mark, `TAP TO LAUNCH`
  and TODAY/RULE/MUTE, and leaves the control list and the three shop chips for a turn of the phone -
  landscape is for flying, where the sticks and buttons are in-run paint. The shops (and settings) still
  want a portrait-height plate and are not offered there.

## 1.9.22 — 2026-11-11
The volume readout no longer lands on a phone's own controls.
- **On a thumb, the mixer plate sits above the stick and the DASH button.** Its keyboard position -
  the strip above the XP bar - is exactly where a thumb's floating stick and DASH button live, so
  turning the music down mid-fight covered the control the player was about to press. It is now lifted
  by two stick reaches on a thumb visit; a keyboard keeps the strip it had.

## 1.9.21 — 2026-11-11
On a phone, the pause is a plate now instead of a window.
- **The held run no longer reads through the pause.** The phone pause's translucent radial background
  let the HUD score, best, clock and `GUN PULSE` show through its title and its `SCORE · clock` line,
  and let the XP bar and the hull rail through the GIVE UP chip and the build rack. A phone now gets a
  solid plate, which is what a run that has been stopped is: the desktop keeps the dimmed window it had,
  where the card is centred and the arena around it is still part of the picture.

## 1.9.20 — 2026-11-11
A phone that tapped to launch is taught its own hands from the first frame, and the award plates stop
landing on the lesson or the HUD.
- **The first-run hint knows a tap is a finger.** The 1.9.19 thumb lines were chosen only after a thumb
  had been claimed by a control, so a phone that tapped the title still read `W A S D TO FLY`. The hint
  (and the debug readout) now ask the page's own fact as well, and a tapped launch reads `DRAG TO FLY` /
  `TAP DASH` at once.
- **An award stacks under a top hint.** When the thumb's hint moved to the top, the five-minute award
  plate could land on it; the award stack now starts below the hint, with its falling animation included,
  so even the arriving plate cannot cross it.
- **The award strip cleared the HUD.** It sat at 84 px, over `GUN PULSE`; it now starts at 104 px, under
  the boss bar and below the score, best, clock and gun lines.

## 1.9.19 — 2026-11-11
The phone's first-run tutorial speaks the phone's language, and stops hiding behind the controls it names.
- **A thumb is taught its own controls.** The three first-run prompts said `W A S D TO FLY`,
  `MOUSE TO AIM · HOLD LEFT TO FIRE` and `SPACE TO DASH` to a hand with no keyboard and no mouse. A
  thumb now reads `DRAG TO FLY`, `THE GUN AIMS AND FIRES ITSELF` (both assists ship on for a thumb)
  and `TAP DASH`. Keyboard and mouse visitors see exactly the lines they always did.
- **The hint sits above the controls on a phone.** The plate had always lived in the bottom strip,
  which on a thumb visit is the floating stick, the DASH button and the PAUSE plate - so `TAP DASH`
  was painted under the DASH button. A thumb's plate now sits at the top, under the score and the hull
  pips; a keyboard keeps the bottom strip.

## 1.9.18 — 2026-11-11
A phone can read the level-up cards now, and the banish chip no longer draws a missing glyph.
- **A portrait phone lays the level-up rack two across and one under.** Three cards in a 390 px row
  were 99 px each, so every card's effect line was cut to `+6 fewer kills p…` and the flavour paragraph
  was cut too - the one screen where the run chooses its build was not saying what the cards do. Two
  columns give each card 162 px, which fits the effect whole and the whole flavour paragraph. Desktop
  and short windows keep the row they had; only a window narrower than 520 px and taller than 600 px
  takes the grid.
- **The banish mark is a word and an arrow the phone can draw.** The tab and chip used the keyboard's
  Shift glyph (`⇧`), which the phone's fallback face does not have and drew as a tofu box. The tab now
  reads `↑1`, and the chip spells `SHIFT BANISH ×1`, fitted to the chip so the word stays inside the
  target a click is measured against.

## 1.9.17 — 2026-11-11
A real-browser audit of the screens the stub DOM cannot see found the one card that did not fit.
- **A late wreck or win no longer runs its bottom off the glass.** The ending card is the tallest thing in
  the game - a full build, every hull written down, the day, the rule, the awards - and as a bare flex
  column it put its restart hint on top of the XP bar at `1280x720` (the win's `PRESS SPACE TO KEEP
  FLYING` was drawn through it). Both endings are now one body (`.end-body`) and are fitted to the glass
  the HUD leaves them, the same way the hangar, codex, pause and settings panels already were. A late
  card scales to about 0.88 on a desktop and lands clear of the XP bar; the run itself is byte for byte
  what it was.
- **A phone ending card clears the HUD.** On a portrait phone the title started under the top-left score
  and clock, the long challenge and stats lines ran under the left HUD rail, and the hint crowded the
  bottom. The ending screens now reserve the top strip and the left rail (and a narrower card body under
  640 px), so a `390x844` card starts below the HUD and right of the rail; the win's invitation re-fits
  the card on the frame it arrives.
- **The page ships its own tab icon** - the same ship dart the game draws, inline as an SVG - so the
  browser stops asking for a `favicon.ico` that was never there and the console is clean on a first visit.

## 1.9.16 — 2026-10-19
Opened the game in a real browser (`playwright-core` + Chromium) for the first time since the stub DOM was
built, and fixed the three layout bugs that were hiding behind the stub's lack of a layout engine.
- **The title screen no longer paints `STARFALL` over the control list on windows under 950 px tall.**
  `#logoBox`'s only child is the screen-reader heading (`position: absolute`), so its content floor in the
  flex column was 0 px while the fourteen rows of `.controls` and four lines of `.standing` below it kept
  their full height (~950 px). On any `1280x800`, `1366x768` or `1280x720` window Flexbox took the entire
  overflow out of `#logoBox` first, collapsing it to `height: 0` so `measureLogo` dropped back to `home()`
  and drew the neon `STARFALL` tubes across the top four rows of `.controls`. `.logo` now carries
  `flex-shrink: 0` and the title column's gaps and key caps are sized for fourteen rows instead of ten.
- **The Hangar's three racks (`SHIPS`, `PERKS`, `AWARDS`) now stand side by side on a desktop window at
  full scale.** Unlike `.codex .rack` and `.pause .rack`, `.ship-list` and `.perk-list` had no width cap,
  and a `flex-wrap: wrap` row whose second and third lines carry `flex: 1 0 100%` reports a `max-content`
  width of all four spans on one line (~1,200 px) - so the three racks stacked into a 1,323 px column and
  `fitHangar` shrank the whole shop to `scale(0.605)`. Capping `.ship-list` and `.perk-list` at `31ch` puts
  all three racks on one row at `1280x720` and up, with no scaling needed.
- **Portrait phones (`max-width: 640px`) fit both the title and the Hangar on the glass.** A portrait phone
  is over 760 px tall, so `@media (max-height: 760px)` never fired while the narrow width wrapped the
  control list under `#thumbRail` and clamped `#hangarBody` to 342 px wide before `fitPanel` scaled it to
  0.6 (cutting `HANGAR`, `WISP`, `BULWARK` and the `CLOSE` chip off the top and bottom of the screen).
  `@media (max-width: 640px)` reserves the rail's height on `#startScreen` and lays `.hangar-body` out at
  580 px with a two-column award list so the whole shop fits inside a 390x844 screen.
- **And the loot ladder (`tools/loot-habit.js`) grew its fourth habit, `committed`**, and flew it out to
  128 seeds: the +5% lean from 64 seeds died (at 128 seeds `greedy` leads the middle 31,517 vs 30,607,
  shards tie 1,879 vs 1,880, deaths tie 45 of 128 each, paired ratio 0.98x, p = 0.331). `greedy` stays what
  `--loot` means.

## 1.9.15 — 2026-10-17
The byte ruler got stricter and found a real one straight away: after about ten minutes of fighting the
game was throwing away forty times the garbage it had always been measured at.
- **Why a long fight got hitchy.** Every spark on the glass is dragged a little each step, and the three
  drag numbers used were looked up out of one object keyed by the shape's name. As long as the compiler
  could see those numbers were plain doubles, fetching them cost nothing; around ten minutes of arena
  time it stopped being able to prove it, and every fetch started handing back a boxed number - twice a
  spark, with 900 sparks on the cap that is **29 KB a step instead of 716 bytes**, a young generation
  filled every third of a second and a collector to sit through each time. Three named lookups and two
  comparisons do the same job and cannot box. A run that has been going since the first boss is the one
  that was paying for it.
- **What made it visible.** `tools/alloc-probe.js` warms a load up before weighing it, and it used to
  stop as soon as the readings levelled off. A load does not level off: it falls in steps, each one flat
  for thousands of steps and each one cheaper than the last - so two processes weighing the same crowd
  reported 289, 369 or 410 bytes a step depending on which step of the fall they happened to stop on,
  which is why that file's checks went red on commits that had not touched a byte. The warm-up now ends
  when the cheapest reading has stopped falling *and* the readings agree, and the same crowd reads **241
  B a step in every process** - idle, or with 28 hogs on 32 cores.
- **And the numbers came down with it**: the empty arena 64 → **16 B** a step (most of the old floor was
  this one lookup), a full crowd about a fifth cheaper, the dearest gated load **713 B** against its 896
  budget, and the floor budget came down 128 → 48 B so that this class of bug is caught at the floor from
  now on. Putting the old lookup back reads 29 KB and fails the gate, which is how every budget here gets
  checked.
- **Nothing you see moved.** The same seed plays the same run, byte for byte - a drag has never fed back
  into a run. 2,619 checks pass.

## 1.9.14 — 2026-10-17
A seventh rule for the challenge key, and it is about the loot instead of the crowd.
- **BY HAND.** The shard pull reaches two fifths as far as it ships with, so loot that is not nearly under
  your ship stays where it fell and you have to fly at it. Everything else about a shard stands as it was:
  it drops where the body fell, waits the same twelve seconds, pays the same, and is taken up at the same
  touch - what the rule takes is the free half of every kill. Press the rule key past THICK CROWD and the
  title says `BY HAND · the shard pull reaches only 40% as far`; it keeps its own record on the ending's
  card and its own row on the codex's rack, like the six before it.
- **Why a share and not a fixed reach.** So the ATTRACTOR card still sells something under the rule: five
  ranks are five ranks of a shorter well, and the well keeps its shape as it shrinks, so a shard at the rim
  of the short one is tugged as hard as one at the rim of the wide one. A rule that left a card with
  nothing to do would be taking your level and not just your range.
- **What it costs**: **0.55x** a careless run's middle score, the plain run winning 29 of the 32 seeds it
  was flown on and the middle run dying at **3m03s against plain's 4m08s**. Swept, and the sweep is the
  story - no pull at all, a fifth and two fifths all read 0.55x, while three fifths reads 0.58x and three
  quarters 0.60x, so a run pays for the pull to stop being free and hardly anything for how much of it is
  left. Two fifths is the widest cut that still charges the whole price, and it still leaves a near miss
  worth flying for.
- **The honest caveat.** The bots here never go looking for loot - they walk the arena and let the pull do
  the collecting, because until this rule existed there was nothing to walk back for. On the best of them
  the rule reads 0.12x, which is a bot with no answer and not a player having a hard night. What a person
  who *means* to go and get the pile pays for it is a question for eyes on a screen - and the number is one
  row, so if it reads as a wall rather than a squeeze that is a small change and not a rebuild.
- Suite 2602, up 8: the pull under the rule at every rank of the attractor line and under no rule at all, a
  shard between the two nets lying still under the rule while the same shard comes in plainly, the rim tug
  being the same tug both ways, a shard laid on the ship still being banked, and the card saying the share
  it charges.

## 1.9.13 — 2026-10-17
A sixth rule for the challenge key, and the first one about the deck instead of the crowd.
- **ONE CARD.** When you level up the rack deals *one* card instead of three, and which one is the game's
  business and not yours. Everything else about a level stands as it was: it still stops the run, still
  pays one level, reroll and banish still ask what they always asked - and you can still be handed a second
  rank of a line you already opened. That last part had to be arranged on purpose: the deal promises that
  while any line is untouched, one card on the table is one, and on a rack with a single place keeping that
  promise would mean no line could ever be stacked twice. So the promise stands down when the table has no
  room for a choice, and a plain run's rack is always wide enough for it to matter.
- **What it costs, priced on the only hand that can price it**: **0.41x** a run's middle score, on a bot
  that answers the level-up on purpose (aware hand, 24 seeds x 8 minutes). Flown on a bot that picks with a
  die the same rule reads like nothing at all, because it never used the choice - and the ladder now says
  so out loud rather than passing it: it measures what its deliberate hand's taste for cards is *worth*
  before it believes any verdict about a choice, and refuses the verdict when the answer is "less than a
  die". That is what this rule measured on the default hand (0.75x), which is why the shipped number comes
  from the aware one.
- **Why not two cards**, the milder version of the same idea: it reads 1.15x - a *gift*, not a rule. A rack
  of two keeps the fresh-line promise and still leaves you something to choose between. A rack of one leaves
  you the card you are dealt.
- **The level-up line names only the keys that work.** It used to read `1 2 3 OR CLICK` whatever was on the
  table, which was the one lie this screen could tell - and it could tell it plainly before any rule was
  involved, whenever the deck was down to its last couple of lines.
- **One rule key, six rules now.** Press it past THICK CROWD and the title says `ONE CARD · the rack deals
  1 card, and you take it`; the rule keeps its own record on the ending's card and gets its own row on the
  codex's rack, like the five before it.
- Suite 2560, up 14: the rack's size under the rule and nobody else's, the one card being a real card that
  the one key takes, a synergy taking the only place there is, the reroll turning it over and costing the
  ask, forty levels under the rule proving a line can be stacked twice, and the fresh-line promise still
  alive where it has room.

## 1.9.12 — 2026-10-17
A fifth rule for the challenge key, and it is about the ship rather than the crowd.
- **SHORT GRACE.** A hit now leaves you half a second of safety instead of a second and a half, which is
  the difference between a mistake costing one hull and costing two or three. Press the rule key past NO
  DASH and the title says which one it landed on: `SHORT GRACE · a touch leaves barely a moment to get
  clear`. It keeps its own record like the other rules, on the title, on the ending's card and on the
  codex's fifth rack.
- **The axis the other four left empty.** ONE HULL says what one touch costs; this says how fast they can
  arrive. Everything else the game promises about being hurt stands: a run still opens with its own second
  of safety, a resumed run is still handed its breathing room, and a dash is still immunity whatever it
  lands in.
- **Why not take the gap away altogether**, which was the first idea: a body is shoved off a ship that was
  just hurt, and a blade, a spoke and a fan of shot are not - so anything that *stays* across you asks
  again every step, and this gap is the only thing saying how often "again" is. With no gap a boss's
  blade is a hull a frame and the run is over before you have seen the second frame of it. The number is
  a floor, and a test spends it at zero to show what the alternative was.
- **Measured, and the number was swept rather than picked.** On the same careless hand as the other rules
  (8 seeds, five minutes each) the middle run dies at 3m11s against plain's 3m39s and scores 0.77x
  plain's middle, having lost about the same hull in less time - which is the rule said as a number: the
  hulls did not dry up, they came in clusters. A whole second of gap reads 1.00x and three quarters of
  one reads 0.97x, neither of which the ladder will believe of a rule, and zero is the dearest of them at
  0.62x at the price of the beat you need to answer the hit you just took.
- **Two candidates died on the way here**, both of which looked like difficulty and neither was. Making
  every wave bring a gold body reads 3.69x a careless run's middle score, because an elite is worth five
  times the score and drops twice the shards; bringing the three fights forward reads 1.10x, because a
  boss's cage is worth more to a careless hand than the minutes of crowd it replaces.
- Suite 2546, up 7: the gap a hit leaves, a second touch at the one distance where the two runs differ,
  the run's opening second and a dash's immunity standing untouched, the floor, and the run ending once.
  The 10-minute reference run is byte for byte what it was - with no rule flying the same number as ever
  is written.

## 1.9.11 — 2026-10-16
The second boss stopped breeding in pairs, so the swarm's new ring has something to go round.
- **A beat lets out one flock.** Every mouth a mass lights on a beat used to push out its own two
  bodies on its own clock, so a late hive left thirty-odd pairs on the arena and the clump's ring and
  dive line drawn last release had nothing to draw. Now the bodies of one beat fly in one flock - the
  cells that light are neighbours round the ring, so the hive lets out a clump of four in phase 1 and
  one of six in phase 2, which bunch, commit and dive as one thing.
- **Nothing was added and nothing taken away.** Still four bodies a beat, then six, from the same mouths
  on the same wind-up; they simply arrive together. The pressure ruler says the room is the room: over
  three seeds the crowd, the things-per-second and the standable share barely move, and on its near
  watch - 8 s, which is what a run is actually left with - the worst moment of a phase is where it was
  or looser, because three dive bearings became one.
- **One buzz, not three.** The flock's warning is one rising cry per beat now, which is what the sound
  was always written for.
- **A fragment is still a pair, on purpose.** A piece of the split hive has three cells and one mouth,
  so two bodies is as big a flock as it can field - and three pieces are already three places to read,
  so the last phase keeps its nose lights instead of wearing a dozen rings.
- Suite 2514, up 1: a beat that lit two mouths has to fly one flock, and one flock must never come out
  of two different pieces. The 10-minute reference run is byte for byte what it was - a wave's swarm
  never went through the hive's code at all.

## 1.9.10 — 2026-10-16
A pack of the swarm is one thing made of many bodies, and now the glass says so once instead of fifteen times.
- **The clump gets a fuse.** When a flock bunches up to dive, a ring now stands round the whole clump -
  10 px outside its own bodies, wherever they happen to be bunched - and the arc left of it is eaten as
  the brace runs out. It is the same clock each body's own nose light has always counted down, so the
  two cannot disagree, and it is the same grammar as your own dash ring: a part of a circle closing
  over a circle is time. Up close you still read the bodies; from across the room, or through another
  clump, you read the ring.
- **The lunge gets a line.** When the pack commits, a soft trail reaches from it out to as far along
  the locked line as it still has to give, with a light at the far end: this is how far the wave gets,
  and it shortens as the dive spends itself and is gone when the dive is. That is the same measurement
  the pressure ruler counts as the pack's claim on the room, so the light draws what the instrument
  measures.
- **A pair is not a clump.** The hive's brood comes out of a mouth two bodies at a time, and two
  bodies already read with their own two lights; a ring round each of the thirty-odd pairs a late hive
  leaves standing would be thirty rings where the read wanted three. So only a pack big enough to be
  called a clump gets a tell, and the second boss is deliberately untouched.
- **Measured.** Three clumps of fifteen on the glass (what a late run's waves actually hold) cost three
  strokes and one light each while bracing, two lights each while diving: no blur, no gradient, and
  0.225 to 0.237 ms of a frame here. The reference run is byte for byte the run it was, because none of
  it is simulated - the pack's width and pace are read off the crowd every step and nothing feeds back.
- Suite 2512, up 16: the ring's sweep and its sizing, one clock shared by the arc and the body's light,
  the line reaching exactly as far as the pack then walks, a dive with nothing left drawing nothing,
  a pair drawing nothing at all, the cull, the frame's own drawing, and 12 mutations of the new code
  all caught.

## 1.9.9 — 2026-10-16
The sun's last phase grew a third thing to do, and it is the first one the sun has never had: bodies.
- **The Eclipse calls darters now.** Its third phase - the walking door, the fan of blades, the room
  at 86% night - lights three marks on the far side of its own rim and walks three of the crowd's
  darters out of them. They are lit for 0.95 s on the bearing you are *not* standing on, 40 px outside
  a rim whose hurt reaches 58, and out beyond the distance the sun's own drag lets go of you at: a
  place you can stand off with your engines rather than one you fall into. Nothing new to learn, which
  is the point - it is the same darter, arriving in the dark, while you are standing in a door.
- **The wall carries them.** The halt that throws the shell also lights the marks, is held for the
  longer of the two promises, and lands both on one step - so the door you were shown is the door three
  bodies are walking out through, and the answer is your gun rather than your engines. The ride between
  halts went 1.85 -> 2.0 s to pay for it, and the door is now held open 0.95 s instead of 0.72: the one
  kindness in the phase arrives in the same stop as the threat.
- **The marks are cut out of the night**, at full weight like a shot and not part weight like a door,
  because a mark is where a body is about to arrive and not a place to be standing. A promise the veil
  has eaten is no promise.
- **A call is a turn of the fight now, not a jump of it.** A phase's summons used to preempt its own
  rhythm whenever the last pack happened to be dead, which is a rule that punishes you for shooting
  back: over a minute of the Warden's last phase with every pack answered the step it landed, the
  fight spent all seventeen of its stops on calls and never lit its door once. Now a call is one turn
  of the rotation, a turn it cannot take goes to the beat behind it, and a pairing whose call finds the
  room occupied simply asks the one question it was always asking.
- **Measured**, at the game's own promise: the sun's last phase leaves 91.4% of the cage standable
  against 92.1%, but its worst moment went from 75.0% free to 70.3% and it hands you 6.60 separate
  things a second against 5.85. The tight place got tighter and the room did not - which is what a
  beat that walls nothing is for. The Warden's and the Hive's nine readings are byte for byte unchanged.
- Suite 2489, up 7: the call's timing, its marks and the bodies that arrive on them, the rule against
  a second pack over a live one, the summons going down with the sun, the marks punched through the
  veil, and the shape a summoner of a fight is not allowed to come back as.

## 1.9.8 — 2026-10-16
The Warden's last phase now walls the room off and asks you to stand in it, in the same beat.
- **A beat can carry one.** A phase row may now write one of its beats as *carrying* another
  (`with: 'spokes'` on the `bullets` row), and the framework halts once, draws both promises for
  the longer of the two wind-ups on one clock, and lands both on the same step. The carried beat is
  then not taken on its own any more: a fight that has started asking the big version of a question
  stops asking the small one beside it. That is the difference between a denser beat and a louder
  fight, and the price is paid out of the ride between halts rather than added to it. A pairing that
  cannot be played - a row its phase never wrote, a beat carrying itself, a carried beat carrying
  one of its own - is refused out loud at the table rather than quietly dropped, because the quiet
  version is a boss that stopped doing one of its attacks and nobody noticing which one.
- **The Warden's third phase spends it.** Its ring of shots and its eight spokes arrive in one halt
  now: get into the door the hoop is showing you, *and* off the eight lines the hoop is also
  showing you, on 0.72 s. The ride went 1.8 -> 2.4 s to pay for it, so the fight halts less often
  and each halt asks both questions. Measured with `tools/boss-pressure.js`, the phase goes from
  95.4% of the cage standable to 93.4% at the game's own promise, and from 86.8% to 79.6% three
  seconds out - worst moment 59.8% free to 51.7%, and the free glass going from 2.8 pieces to 4.6.
  Neither half of that pair ever cut the room into pieces on its own; the two of them together do.
- **`tools/boss-pressure.js` grew a `sent/s` column**, the count of separate things a fight puts
  into the room per second - shots, spokes, blades, bodies - read off the fight's own counters. It
  is the accounting column that tells a denser phase from a louder one: this phase went 6.15 ->
  11.05 things a second, and a ride long enough to pay that off in full (about 4.2 s) reads back to
  exactly where the phase started, which is why the ride pays what it can and not all of it.
- **What was *not* paired, and why.** The Eclipse's last phase tried the same thing and it went
  back: its door is 1.0 rad wide and a blade's band is 0.9, so a door that opens on a band has
  0.1 rad of standable wedge left in it. The fan and the wall are each about as wide as the other's
  only answer, so that pairing asks a question with no room in the answer - which is written on the
  phase now, before anybody tries it again. The Hive's last phase is untouched: its whole attack is
  bodies that steer, and a steering body cannot be projected, so this ruler reads that fight flat
  whatever is done to it.
- **One old rule had to be made honest.** The test that every Warden phase is harder than the last
  used to assert each phase's `wait` is shorter; patience stopped being the escalation on its own the
  day a phase could buy a second promise with a longer ride. It now refuses a *longer* ride that
  asks nothing more, and a new test measures what each phase actually sends per second (1.20, 4.90,
  11.05) instead of reading it off the table. Suite 2472 -> 2481.

## 1.9.7 — 2026-10-16
The hive no longer dies inside its own split, and there is a ruler for the room a fight leaves.
- **A hive that reached its last phase with the honeycomb whole could be killed by its own split.**
  The phase-3 split sheds the mass through the same door a run's gun does, so every shed cell charged
  the hull bar for the mass coming off - on top of the split paying that same share, which is 30% of
  the hive's whole length. Cross the last mark with the mass standing and the bar ran out *inside* the
  shed, and the split then buried a boss that was already buried and the frame threw. Coming off under
  a run's gun is the run's to pay for; a shed the framework does is not, and the shed lets go of the
  mass first now, which is what that guard was written for. It needed one fat late hit across a mark
  3% deep, and the reference run never happened to land one.
- **`tools/boss-pressure.js` is the ruler session 139 asked for.** It never asks whether a ship gets
  hit - every instrument here already measures the dodging, and the bot is too good at it to learn
  anything about the fight. It asks how much of the cage a ship may sit in and *stay* sitting in: the
  live box cut into hull-width cells, each attack claiming room with the test the attack itself would
  use, and a telegraph claiming a place only once there is not a whole promise left to leave it in.
  That last rule is the whole measurement - a spoke with 0.6 s to go is a place you may stand, the
  same spoke with 0.2 s left is a wall - and 0.6 s is `bosses.telegraphMin`, the game's own promise,
  so the headline column means "room left to a ship that has one promise to answer".
- **What the first reading says.** At the game's own promise the fights barely contest space: the
  third phase leaves 95.4% of the cage standable under the Warden, 96.6% under the Hive and 92.1%
  under the sun, and no reading of any phase of any fight ever had the ship in a corner. Ask the same
  room three seconds ahead and it does bite - the sun to 81.0%, its worst moment 52.5% free and its
  free glass split into pieces - so the wall exists and arrives only for a ship that is not watching.
  The finding, and the ruler to price the fix with, are in PLAN.
- **Three numbers came out of `game/bosses.js` on the way**, read helpers beside the ones the renderer
  already borrows: how many seconds are left of the beat a fight is holding (a duration, where
  `beatProgress` was a share), the shell a shell being armed will throw, and which way a lit fan
  turns. A warning and the harm it warns of are the same four or five numbers, which is the only
  reason a measurement like this can be made without guessing.
- 13 tests added (12 holding the ruler claim by claim, one holding the split), suite 2458 -> 2471,
  and the reference run is byte for byte what it was.

## 1.9.6 — 2026-10-16
The tank's six faces are bowed, so the biggest body in the arena stops leaving a sixth of itself in the air — and the ruler that measures the crowd can no longer lose a corner.
- **The tank covers 91% of its own hurtbox now**, up from 83%. Flat faces on a hexagon stand at
  cos 30 = 0.87 of the radius their corners reach, so 4 px at the middle of every face of the
  biggest body in the game — 26 px, the one a player most often shoots at — was air, and a shot that
  landed in it was seen to stop beside the tank. The faces are bowed to 0.93, which is halfway
  between the flat chord and the circle; the drifter's three faces were picked the same way. The
  corners have not moved, so the body still reaches exactly 1.00r and eats not one shot it did not
  eat before, and six faces are still six faces: a rolled weight, not a disc with hints.
- **It cost the crowd nothing, which is not the usual shape story.** The closest pair this body has
  is tank against bomber, two big warm bodies 8 px apart in size, and their outlines parted 4.1 px
  flat and part 5.3 bowed — a bowed face cannot line up flush with a stud the way a flat one could.
  Nothing changed hands between the three lists the audit prints, and the palette report moves by
  exactly that one line. `COVERS.tank` went up with the drawing, from 0.80 to 0.90, as the table is
  meant to.
- **The shape ruler was losing corners.** It reads an outline along 96 bearings, and a regular
  polygon has a corner exactly on one of them: the crossing belongs to both of the segments meeting
  there, once at each of their ends, and the arithmetic landed a ulp or two outside `[0,1]` on both,
  so both were refused and the body appeared to have no outline at all on that bearing. A lost
  bearing reads as the outline collapsing to the middle, which inflates that body's distance to
  everything else — the flattering direction, the one that lets a too-similar shape through a gate —
  and it answered 0% enclosed for a hexagon with bowed faces that provably encloses 81%. None of the
  nine shipped bodies tripped it at the radii they ship at; the tank's hexagon does at 25 px, the
  bomber's studded shell at five radii between 12 and 24, and the drifter's triangle at 17.5 px, so
  the crowd was one resize away from measuring wrong. A corner counts now, from either side.
- **Why the second one matters for the first**: the bow was drafted with the broken ruler and
  measured flattering by it. Every number above was re-measured after the fix, and no shipped
  measurement moved by it — the crowd's report is byte for byte what it was.
- Suite 2457, `palette-check --strict` and `contrast-check --strict` clean, and the reference run is
  byte for byte what it was.

## 1.9.5 — 2026-10-16
The sniper gets looked at on its own account for once: its eye fills four fifths of the circle that hurts you, it sits a step deeper in its red, and the three pairs the crowd owed it in colour are paid.
- **The eye covers 84% of its own hurtbox now**, up from 74% and from 53% before that — same two corners
  standing 1.5r fore and aft, flanks now 0.8r off the axis instead of 0.7. It reaches no further past the
  circle a bullet is stopped by than it did, and the pupil the frame lights inside it has room to sit in.
  It stops there on purpose: at 1.7 it would have covered 88% and come within 3.8 px of a bomber's studs,
  which spends a twelfth pair of bodies drawn as one shape — and past that an almond is a disc with two
  thorns in it, and what makes this body an eye is that it comes to a point at both ends.
- **The body went a step deeper in lightness** (#d81e5b -> #bd1250), hue and chroma left exactly where they
  were. That is the cheapest step the palette has, because this is the one body in the arena that never
  moves and so is not also being told apart by how it walks. Three bodies had landed within a step of it —
  the darter at 0.45 of a step, the swarmling at 0.76, the bomber at 0.92 — and they are 1.02, 1.33 and
  1.49 now, which takes the first two off the palette report's crowded list and `bomber / sniper` off its
  thin-outline one. Being the darkest red in the crowd is the kind's own argument anyway: the socket is
  meant to be dark so that the white of its pupil and of its beam are the loudest light on the glass.
- **The interior wash came up while the outline went down** (0.20 -> 0.26 of an opacity), or the body would
  have been a hoop with a hollow middle. Measured against the sky it clears its bar by 0.23 of a step now
  instead of by 0.08, which was the tightest number in that audit.
- **What it cost, said out loud**: the eye against the arena's own wall came from 1.32 of a step apart to
  0.75, against a promise of 0.4 — a wall is painted at very nearly the lightness the body now has, and for
  an eye with no hue a wall and a body have nothing else. It is the sixth-tightest of the table's 84
  promises, and the report prints it by name every time anybody runs it.
- **One more thing is measured instead of trusted**: `test/palette-read.test.mjs` now holds the sentence the
  palette has always leaned on in a comment — that the body which never moves wears the deepest colour the
  crowd has — and holds that it is still a red and not something else that happens to be dark. Suite 2431,
  `palette-check --strict` and `contrast-check --strict` clean, and the reference run is byte for byte what
  it was: what a body looks like is not what it does.

## 1.9.4 — 2026-10-16
The crowd's two commonest bodies fill their own hurtboxes now: the drifter's triangle is bowed out and the darter's head is filled, so a shot that looks like it landed did.
- **The drifter went from 42% of the circle that hurts you to 75%**, with its three corners exactly where they always
  were — the same body, no further out, and its faces standing at 0.8 of its radius instead of half. It is the
  commonest body in the game and the plainest, and three shots in five that the game counted were seen to stop in the
  air beside it. That is now nearer one in four.
- **The darter went from 56% to 78%** by filling its head out from a 0.6r cheek to a 0.9r one. The point stays 2.1r
  fore and the barbed tail stays a barbed tail, because a thing that stops dead and comes down a line at you should
  look longer than it is wide; the wide part is behind the point, which is the part the hurtbox is made of.
- **Everything in the crowd covers 74% or more of its own circle now except the swarmling at 45%**, and that is on
  purpose: it wears the ship's own silhouette because twenty of them arriving as a shoal is the kind's whole
  argument. `node tools/shape-lab.js` prints the whole table, and `--show drifter` draws one body in text with the
  empty air inside its own hurtbox marked out.
- **What it cost, said out loud**: a fuller body is a rounder body, and pairs the crowd draws as one shape went from
  8 of its 36 to 11 — the drifter came within 2.2 px of a spitter and 3.9 of a shielder's face, the darter within
  3.1 of the weaver's clover. Every one of those pairs is carried by colour, 1.21 to 2.43 steps for the worst eye
  that still keeps it, which is what 1.9.3's brightness visit bought; `test/crowd-art.test.mjs` writes the whole
  list down with what pays for each. One pair came out of the list for nothing — the fuller spear now stands 5.8 px
  from the swarmling's shape it used to share.

## 1.9.3 — 2026-10-16
The crowd's warm half gets a lightness ladder: four bodies move in brightness and two pairs that were one colour wearing two shapes are now a step apart.
- **Four palette entries moved, in brightness and only in brightness** - the hues are the ones each kind has always worn. The drifter went deeper into its violet (#7d5cf5), the shielder up out of its magenta
  (#f95fff), the darter down into its red (#e83a55) and the weaver a shade up out of its pink (#ff6ad0). Brightness is the one axis every eye keeps, and both pairs were short on exactly the axis their worst
  eye had left.
- **The two pairs that were nearly one colour are a step apart now**: drifter against shielder 0.56 -> 1.49 steps for an eye with no red cone, weaver against darter 0.43 -> 1.21 for an eye with no blue cone.
  The weaver/darter pair leaves the report's `thinly` list - the three bodies that hang on a thin outline alone are now written down in `test/crowd-art.test.mjs` as two fewer than they were.
- **Three neighbouring pairs came up for nothing**: spitter/shielder 1.25 -> 1.40, shielder/sniper 1.18 -> 1.68, bomber/shielder 0.33 -> 0.76. **One pair went down** and says why in
  `test/palette-read.test.mjs`: the darter and the sniper are now one colour (0.45), which the rule allows - they are 1.45x apart in size, 6.1 px of outline apart, and one of them never moves while the
  other is the fastest thing in the arena. Deepening the sniper's own red one step would buy it back along with `swarmling / sniper`, and is a decision for a session that wants a darker sniper on its own account.
- **What this buys is shapes, not colour**: the drifter can be bowed out from 42% of its own hurtbox to about 75% and the darter's head filled from 56% to about 81%, because both of those pairs are now
  carried by colour at the outline distance the fattening leaves them at. Neither shape is drawn yet; the item at the foot of PLAN.md says exactly what each one costs.

## 1.9.2 — 2026-10-16
Nine bodies are nine bodies, measured: what a body is drawn as is a shape a ruler can compare now, and the sniper's eye fills three quarters of the circle that hurts you.
- **The crowd's silhouettes live in one table** (`src/render/shapes.js`), which the renderer draws from and the
  tools measure. The palette audit used to keep a *word* next to each kind — 'triangle', 'hexagon' — and it
  treated two words as two bodies. A pentagon and a hexagon are one body to an eye, and a word cannot tell you
  that; an outline can.
- **`tools/shape-lab.js` is the ruler**, and it is a report now: `node tools/shape-lab.js` prints how much of its
  own hurtbox every body's drawing covers, worst first, and `--show drifter` draws one body in text with the two
  bad states marked — `o` where a shot was stopped in the air beside the body, `+` where a shot that looked like
  it hit did nothing. It also measures how far one body's edge stands from another's, in world px, with the pair
  allowed to turn freely against each other; `tools/palette-check.js` reads that number to say which pairs of the
  crowd are one shape and whether colour or size is left to pay for it. Read this way, the art 1.9.1 shipped with
  covered 41% to 90% of its own hurtboxes and six of the nine bodies sat under 60%; the crowd now covers 42% to
  100% and three sit under 60%, and every body that got fatter got fatter for a reason written where the shape is.
- **Four bodies were redrawn off that ruler**: the weaver wears a quatrefoil instead of the ship's own dart (it
  was a pink copy of a red spear, two fifths of a step away in colour), the spitter a fat back with a spout, the
  bomber a six-studded mine and the shielder a wider face. Measured against the art that shipped in 1.9.1, which
  the same ruler can still read: 12 of the crowd's thirty-six pairs used to be one shape, and now 8 are, and
  every one of those 8 is paid for by colour or size in coin a colour-blind eye can spend. The bodies that wear
  the ship's own dart went from two to one.
- **The sniper's eye is a lens now, and it was made taller and no longer** — same two corners, fuller flanks — so
  it covers 74% of the circle that hurts you against 53%, and the pupil the frame lights inside it has room to
  sit in. That is the item's own "try this first", and it is the last cheap one: the drifter (42%), the swarmling
  (45%) and the darter (56%) are drawn inside their hurtboxes for reasons that are now measured rather than
  assumed. Bowing the drifter's three faces out to 75% brings its outline within 3.9 px of the shielder's, and
  violet against magenta is 0.56 of a step and 1.13x of size, so the flat faces are what is telling those two
  bodies apart; the same story one pair over, between the darter and the weaver at 0.43 of a step.
- **What each body is held to is pinned one per kind** (`test/crowd-art.test.mjs`) rather than as one floor at the
  worst body's share, so a body cannot be quietly thinned back to a hairline, and the ruler itself has tests
  (`test/shape-lab.test.mjs`) against shapes whose answers are known from geometry — a disc, a quarter of a disc,
  a square's diagonal. 2427 pass.

## 1.9.1 — 2026-10-15
The afterimage's upper ranks buy ground now: the trail is laid along the way you actually came, and the fourth and fifth images are paid for by running on.
- **The dash arms the trail; the ship's own going lays it.** One image is left every 105 px of the way
  the ship actually came — dash and engines together. A trail that ran into a wall lays what it got to;
  a ship that stops still stops laying, and what it never got to is not banked for later.
- **Why that mattered**: all five images used to be spread over the dash's own 220 px, which put them
  44 px apart inside a 110 px lure reach — from the third rank on the line was one fat blob with more
  lures in it, and the ruler read 16.5% of the near crowd fooled at rank 1 against 37.0% at rank 5.
  Nearly all of the ladder's work was in its first two cards.
- **The shipped ladder now reads 16.5% / 30.2% / 37.3%** — same top rung, still under the bar at which
  the crowd stops coming, but with the whole 2.26x of the slope spread across the rungs. 105 px was
  chosen by sweep: at 100 px the fifth rank alone stops a third of the near crowd (over the ceiling),
  and at 120 px the trailing images stand outside the crowd the card is played on and the slope breaks.
  `tools/ghost-grid.js --spacing N` re-runs that sweep; `--strict` now passes on the shipped state.
- **PLAN's two seconds stand untouched.** The item had two candidate answers — a rank that buys ground,
  or a rank that buys the decoy's lifetime. The first one worked, so the card's timing is exactly what
  PLAN says it is.

## 1.9.0 — 2026-10-15
The codex has a thumb shape, and every screen in the game now has one: a phone visitor can read the record.
- **`CODEX` is the sixth chip on the title rail.** Nothing on that panel can be pressed in either hand — a row
  of the record answers no press, because there is nothing to do to a thing you have already met. What a finger
  was missing was not a verb but a shape.
- **A thumb is walked through the five racks one at a time.** Hosts, card lines, synergies, past runs and harder
  rules sit side by side in the window a keyboard is used on, and stack into a single column taller than a phone
  is long in a phone's. These panels are scaled to fit rather than scrolled, so the bottom of the record — the
  log, and the rules under it — was never going to be legible. Now the panel comes up on the hosts and `NEXT
  RACK` turns to the next, wrapping, with the panel re-fitted on every turn so one rack is shown at the size it
  is written at rather than shrunk to make five fit.
- **`CLOSE` stands on the record**, the same chip the settings and the shop have. A visit with a keyboard is
  shown neither chip: it has `C`, and a window wide enough for all five racks at once.
- **The line under the racks is written for whichever hand arrived.** A thumb reads `CLOSE TO LAUNCH` and is
  told nothing about `C` or `O`; a keyboard visit reads precisely the words the page already shipped.
- With this, the thumb's own milestone closes: the fight, the pause, the giving-up, the settings, the shop and
  the record all answer a finger. The one thing still not offered is the controls rack, deliberately — every
  verb behind that door is a key press.

## 1.8.0 — 2026-10-15
The hangar has a thumb shape: a phone visitor can open the shop, pick a ship, and spend the stardust a run has
been putting in its purse.
- **`HANGAR` is the fifth chip on the title rail**, and `CLOSE` stands on the shop for a finger to get out with.
  A visit with a keyboard is shown neither: it has `H`.
- **A tap on a bought ship row flies that ship.** One press, free, immediate, and the row lights with the same
  light the number key lights it with.
- **A row that costs stardust asks.** The first tap puts `TAP AGAIN TO BUY IT` in the row's own price line and
  turns it warm; the second tap on that row is the purchase. Another row, the glass between the rows, and the
  way out all take the ask off, and it never outlives the shop. This is the only press in the game that takes
  something from the purse, and a finger has no `SHIFT` to lean on, so the confirmation moved into the row.
- **An ask is only put on a row the purse could pay for**, and a purse too short is a silent press: the shop
  does not ask a question it already knows the answer to. The price stays on the row throughout, and buying is
  still not picking — paying for a ship never changes the one about to be flown.
- **A cursor gets the same two taps**, and the row says `CLICK AGAIN TO BUY IT` rather than claiming a finger
  it does not have. A keyboard visit's rows keep saying `SHIFT + 2 BUYS IT`, and the two lines under the racks
  are written for whichever hand arrived: a thumb reads `TAP A SHIP TO FLY IT · CLOSE TO LAUNCH` and is told
  nothing about `H`, `SPACE` or the Shift chords.

## 1.7.0 — 2026-10-15
The settings panel has a thumb shape: a phone visitor can open it, change it, and get out again.
- **`SETTINGS` is the fourth chip on the title rail.** It was left off the first three because a chip that
  opens a page a finger can neither use nor leave is a trap and not a control. The panel it opens now answers
  a tap, so the bar is met from the other side.
- **A tap on a row moves that row to its next value.** A row is pressed by the same arithmetic as a chip — the
  box the browser laid out, not one recomputed in JavaScript — and it answers with its own next step: a picture
  row walks its table and comes back round to its first, a slider goes past the top to its bottom, the mute
  flips, and the two switches a thumb run turns on go off. That last part is the reason a tap is not simply
  “the right arrow”: most of these rows ship at the top of their travel, where the right arrow answers nothing
  at all. The arrow keys keep their no-wrapping rule, unchanged.
- **`CLOSE`, standing on the panel.** It is the `O` key — the same toggle, so a panel shut from a chip over a
  held run puts the pause back up exactly as the key does. A visit with a keyboard is not shown one, because it
  has the letter.
- **The panel says what this hand can do.** A thumb reads `TAP A ROW TO CHANGE IT` and is no longer told about
  `O`, `Esc`, `M` and `[ ] - =`; a visit with a keyboard reads precisely the words the page ships.
- **The controls rack is not offered to a visit that has never pressed a key.** Every verb behind that door is a
  key press, so the row that opens it is painted only once a key has actually been pressed — which also keeps a
  finger out of a rack it could enter and could not leave.

## 1.6.2 — 2026-10-15
The keyboard answers the key you are looking at, not the place it happens to sit on.
- **Fixed: `D` doing nothing on some machines while the right arrow flew the ship.** A key event arrives with
  two names for the same key — `code`, a *place on the keyboard*, and `key`, *what that key prints*. The game
  read the place. A browser or an input method that reports no place had every letter of the control table go
  deaf while its arrows carried on working, because a browser spells an arrow the same way in both fields and
  spells nothing else twice. That is the whole of "D does not work for me, right-arrow does though".
- **A press is heard by what it prints now, and by its place only when it prints nothing the game can name.**
  Bindings are still *kept* as places, so a save means the same thing on somebody else's machine, and a board
  with no latin letters still flies the ship on exactly the keys the controls rack prints.
- **And the half nobody reported.** On a board whose letters do not sit where QWERTY puts them — Dvorak,
  Colemak, a Mac with an odd input source — the shipped table pointed at the wrong keycaps: the key that says
  D sits somewhere else, so the word on the screen named a key wearing someone else's letter while your own D
  key did whatever owns that place. Now the word beside a row is the word on the key, and a rebinding made by
  pressing a key remembers the key that was pressed.

## 1.6.1 — 2026-10-13
The three lines that send you off now speak to the hand that arrived.
- **TAP TO LAUNCH · TAP TO FLY AGAIN · TAP TO KEEP FLYING.** The title, the wreck's card and the win's card each
  said `PRESS SPACE OR CLICK …` and then a letter — `T` for today's arena, `O` for the settings, `R` for a new
  run. A thumb has no letters and no click; it taps the glass, which was always answered by the very launch key
  those lines were naming. It was the last place in the game that pointed a phone visitor at a keyboard.
- **The key clauses are put away, not thrown out.** Each line is two clauses and only the first is rewritten, so
  a visit with a keyboard reads precisely the words the page ships — and a rebound key still has somewhere to
  land. A test reads the shipped markup back and fails the day the two disagree.
- **What a thumb cannot do is simply not mentioned any more.** The settings, the hangar and the codex are still
  keyboard country; the lines used to name three letters at them, and saying nothing is the honest shape of it
  until they get their own thumb shape.

## 1.6.0 — 2026-10-13
A thumb can give a run up, the wreck's card lands once, and every past release has a page of its own.
- **GIVE UP, on the pause rack.** `G` was the only way to give a run up and a phone has no `G`. The rack a thumb
  sees now carries a chip for it, answered by the very handler `G` is answered by — banked, carded and
  cause-less, exactly as a run given up from a key is.
- **It takes two presses, on purpose.** Every other pixel of a thumb's pause screen means *tap back into the
  run*, so one careless tap must not be able to end it. The first press changes the word on the chip to
  `TAP AGAIN TO GIVE UP` and asks with a rising tick; the second is the run's own ending, and nothing ticks
  over the top of it. Any other press in the game leaves the question unanswered, and a rack that comes back up
  is a plain one — an ask never travels from one pause to the next.
- **A chip and not a plate.** A plate is a fight's control, claimed by the touch layer the way the dash is;
  this one sits on a panel over a run that is holding still, so it is the title rail's bargain — painted by the
  page, pressed by a hit test against the box the browser laid out, and asked *ahead* of the tap-resume rule
  that owns every other pixel there. It sits in the rack's own column so the panel is still measured as one
  thing, and a keyboard visit never sees it: that visit has `G` written under the hint.
- **Fixed: the death card knocked on every frame it was up.** One line that belonged to the win's branch was
  being taken by a death too, so the card was repainted — the card, the purse, the codex, the log, the awards
  and the rule racks — and its note re-played, sixty times a second over every death in the game. The win's
  card was already safe, and the test that let it through only ever asked whether the note had been played,
  which is as true of sixty as of one.
- **Every release has a page now.** The version menu still lists them all, and opening one gives its whole
  description — the changelog entry it was shipped with — beside a button to play it and links to the releases
  either side of it. The description is copied into the menu's own folder when the release is made, because the
  published site is that folder and nothing else.

## 1.5.0 — 2026-10-12
A phone can stop a run. The glass grows a **PAUSE plate** above the dash button, and the pause rack says what a
finger can actually do here.
- **One press holds the run, the next lets it go.** Before this, `Esc` and `P` were the only way to stop a run,
  so a phone could only stop one by backgrounding the tab. The plate is answered by the very handler those two
  keys are answered by, on the screens they are answered on and nowhere else: it is the pause key with a place
  on the glass, not a second kind of pause.
- **It is a plate, not a chip.** The title's chips are paint that the press handler hit-tests; a fight's
  controls are claimed by the touch layer, the way the stick and the dash are. So the plate is drawn from the
  same numbers that decide what a finger landed on - the disc you see and the disc you press are one disc - and
  a cursor on a machine that has both may press it too.
- **Where it sits, and how big.** The left half of the glass is the stick's, the bottom-right corner is the
  dash's and the top-right is the hull readout's, so the plate took what is left: the right edge, above the
  dash, where the same thumb already is. It is smaller than the dash on purpose - a dash is pressed a hundred
  times a run and a pause once - and the smaller of two neighbours is the one you can aim at without thinking.
- **Only a visit that arrived with a finger sees it.** A desktop with a mouse has `Esc` already and gets no
  plate over its arena, and a click where a plate would have been is still nothing at all.
- **The pause rack stopped naming keys this hand does not have.** Its line read "G GIVES THE RUN UP · O
  SETTINGS · ..." on a phone, offering two letters no phone has; a thumb visit now reads "THE HANGAR AND THE
  CODEX ARE BETWEEN RUNS", which is true of every hand. Giving a run up from a phone is still open work - it
  wants a confirm a single careless tap cannot set off.
- **Fixed: tapping back into a held run left the pause rack painted over the arena.** The tap resumed the run
  but not the screen, so the run flew on behind a full window of rack that had stopped meaning anything and
  nothing on the glass was left to close it. The tap now answers the whole way out, rack included.

## 1.4.0 — 2026-10-12
A phone visitor can do three more things. The title now has a **thumb's rail**: three chips at the bottom of
the page for the three keys a finger has no keyboard for.
- **TODAY · RULE · MUTE.** One tap flies the arena everybody else is flying today; one tap picks the harder
  rule for the next run and the title says which; one tap is the sound gone, and the next one is it back.
  A chip is its key: it is answered by the very handler `T`, `X` and `M` are answered by, so it cannot get
  out of step with the letter it stands in for.
- **Only a visit with a finger sees them.** The browser is asked whether this machine has touch, once, at
  boot - not whether a thumb has been used, because a phone sitting on its title has not been asked to do
  anything yet. A desktop with a mouse never sees the rail and a click where a chip happens to sit is
  still exactly the launch it always was.
- **Why not SETTINGS, HANGAR, CODEX?** A chip has to be a whole action in one press. Those three open
  panels, and a panel that is walked with arrow keys is a cage for a finger that can neither change a row
  nor leave the page - so they get their own thumb shape in a later version rather than a trap now. The
  pause is in the same boat: a held run is still only reachable from the keyboard.
- **The chips are 44px tall**, the same floor the dash button has, and a test reads the stylesheet to keep
  them there. Where they sit is the browser's decision, not a copy of it: the game asks the page where a
  chip was laid out and presses that box, so the chip you see and the chip you press are one chip.

## 1.3.0 — 2026-10-12
A fourth harder rule: **THICK CROWD**, which fills the arena. `X` now cycles nothing, ONE HULL, NO DASH,
SWIFT CROWD and THICK CROWD.
- **What it does.** The arena holds half again as much of the crowd as it ships: the wave director's budget
  and its ceiling on standing bodies both stand 50% taller for the whole run, so a late fight is 150 bodies
  instead of 100 and the crowd keeps climbing for longer before it stops. It is one number in one row
  (`BALANCE.challenges.thick.holdMul`) and it is spent in the two places the arena's two walls are already
  read, which is why nothing else about a run moved.
- **What it costs, measured.** On the careless hand the middle run dies at **2m48s against plain's 3m53s**
  and scores **0.60x** plain's middle. On the careful hand nobody dies either way and it still costs a run:
  **0.73x** its score and **11 hulls lost against plain's 3** - a hand that can clear the extra crowd pays
  for it in hull, not in its life.
- **It came with everything the other rules had.** A best under the rule on the title and on the ending's
  card, its own row on the codex's HARDER RULES rack, its word beside the score in PAST RUNS, the mark
  next to the clock and the line on the pause's rack: all of that was written once, last month, and a fourth
  rule joined it by being a row in a table.
- **What the ruler could not decide.** It could not tell a share of 1.3 from 1.5 from 1.75 (0.64x, 0.60x,
  0.62x on sixteen seeds), because a bigger crowd is also more bodies to shoot at, so the score column is
  not a straight line in the share the way it is for a swift crowd. The number was picked on the frame's
  account instead - 150 bodies is under the 200 a real frame has been timed against - and the flat sweep is
  said in the balance row rather than hidden.

## 1.2.1 — 2026-10-12
The run log now says which rule a run was flown under, so a score in that column comes with its units.
- **A ruled row says so.** The codex's PAST RUNS rack read `WISP · 40s · 90,000` whether the run stood on one
  hull or three, which is the exact thing the harder rules were put in to stop. A row now reads
  `WISP · 40s · 90,000 · ONE HULL`, beside the score it is the units of, and `CLEARED` still comes last.
- **Old saves are not wrecked and not rewritten.** Every run anybody has ever logged predates the rules, and
  the save store judges a row whole - a field a row was required to have and did not would have thrown away
  twenty rows of somebody's history the first time this version read them. So the rule is an *optional*
  field, and an ordinary run leaves it out instead of writing a word for "none": your log is the same text it
  was, nothing is migrated on your first read, and a row written before rules existed says exactly what a
  plain run says now - nothing, which is the truth about both of them.
- **A rule a page has never heard of still gets named.** Same rule as the unknown ships: a save written by a
  newer version than the page you opened it on keeps its row and prints its own word for the rule.
- **The store grew a kind for it.** `KINDS.optional` is the honest answer to "a field a row written before it
  existed is allowed to lack", and it is strict about what it does allow: a rule that is present and is not a
  rule id still condemns the row, and `''` is not a rule id - the document says "none" by not naming one.

## 1.2.0 — 2026-10-12
Every harder rule now has a number of its own, so a rule is something to beat and not just a harder night.
- **A best under each rule.** The save keeps the best score it has flown under ONE HULL, under NO DASH and
  under a SWIFT CROWD, separately from the all-time best and separately from today's - one map of rule to
  score, banked at an ending beside the other two. A run under a rule can beat the rule and still be nowhere
  near the save's best, and the card says both numbers for that reason.
- **Said where the rule is chosen and where a run ends.** Pressing `X` to set a rule now shows what that rule
  is worth to this save on the line under it, and an ending's card ends with **NEW BEST FOR THIS RULE** or
  with the number it did not beat - the same pair today's line makes about the day. A rule nobody has flown
  yet says nothing about a record, and an ordinary run still says nothing about any of it.
- **A fifth rack on the codex: HARDER RULES.** One row per rule, in the order the key cycles them, each with
  its best and the sentence about what it does, so all three can be read at once instead of being cycled
  blind. A rule this save has never been flown under keeps its row, says NOT FLOWN YET, and gives up its glow
  the way a thing not met does.
- **One old ratchet un-stuck.** `test/alloc-probe.test.mjs` bounded what 900 sparks and 60 shots may throw
  away on top of the crowd as a *ratio*, and the two numbers it divides do not move together: 38-42 B a step
  on a quiet box, 117-121 B with eight test files running at once, which made the suite fail about one run in
  five for no reason. It is bounded in bytes now, like the check beside it - 192 B of allowance against the
  38-121 B measured, and thousands if anyone ever puts an allocation back in the spark loop.
- **Nothing about an ordinary run moved.** `tools/simulate.js` traces byte for byte what 1.1.0 traced - seed
  1 gives the same 10 minutes, the same 73,399 and the same build, and so does seed 20261006's 73,982 - and
  the allocation and frame probes still PASS (dearest gated step 735 B, worst step 0.105 ms). 2,087 checks
  now, 18 of them about these records.

## 1.1.0 — 2026-10-12
A harder rule for the next run, picked with one key and said out loud everywhere a run's facts are said.
- **Three rules, one at a time**: `X` cycles the next run between nothing, **ONE HULL** (the ship stands on
  a single hull, whatever the body and whatever the hangar's plating bought), **NO DASH** (the jump is gone,
  and the two lines that fire off it - the tether and the afterimage - are no longer dealt) and **SWIFT
  CROWD** (every body and every enemy shot travels 40% faster). One rule at a time on purpose: two rules
  stacked is a third rule nobody has measured.
- **A rule is chosen between runs and cannot be changed underfoot.** A run that is flying, held, or waiting
  for a card keeps the rules it was flown under, and a won run keeps them until its card is answered. Like
  the ship and the gun, the choice lives for the visit and not in the save - nobody should come back weeks
  later to a game that is secretly harder.
- **And it is said everywhere**: on the title before you launch, in the glass beside the clock the whole run
  long, on the pause's rack, and on the ending's card, death or win. Under NO DASH the dash's ready ring is
  not drawn at all, because a ring promising a jump that never comes is a lie told sixty times a second.
- **What each rule costs, measured**: `tools/challenge-cost.js` flies the same eight seeds under every rule
  with a careless hand (the `human` bot answering its level-ups at random) and reads the price out of the
  score column - ONE HULL leaves a run worth **0.39x** plain and dead at **1m57s** against plain's 3m53s,
  a SWIFT CROWD **0.45x** at **2m53s**. NO DASH is printed and deliberately not judged: what the jump is
  worth is a question about a person's hands, and no bot here presses it ten times a quarter hour.
- **A run with no rule on it is the run it always was.** `tools/simulate.js` traces byte for byte what 1.0.0
  traced - same seed, same 73,399, same build - and a player who never touches the key pays nothing for it.
  2,069 checks now, 26 of them about these rules and about the ladder that prices them.

## 1.0.0 — 2026-10-12
The plan is finished. Every item of milestones 0 to 10 is done, and this is the game the plan described -
ninety-six releases of it, and 2,043 checks that keep it that way.
- **What a run is**: five ships and five guns, a fifteen-minute scheduled run with a boss at every fifth
  minute - the Warden, the Hive, the Eclipse, and a win when the last of them comes down - and then the
  endless door for anyone still flying; nine kinds of enemy; nineteen upgrade lines dealt three at a
  level-up, so a run is a different build almost every time it is played.
- **What grew around it**: the hangar and its unlock ladder, the codex, daily runs, awards, a history of
  every run you have played, and a difficulty band the last sessions measured rather than assumed. The
  whole interface is now measured too - every line of type in it is checked for contrast, for length, and
  for a voice that says what a thing does in one sentence.
- **What is in *this* version**: the three cards gated on the dash - tether, afterimage, overcharge - read
  again against the way the practice bot dashes now, which is the way a person does it. Nothing moved, and
  that is the finding: `tools/ghost-grid.js` is a new ruler for the afterimage's radius (it refuses to
  verdict a thin sample, and it re-checks the three promises that set the number in the first place), and
  the overcharge now counts its own loaded steps and spent pulls in a real run. No balance number moved.
- **What it costs a machine**: a crowded step throws away 735 bytes and steps in a tenth of a millisecond;
  the dearest painted arena averages 3,407 canvas operations against a 4,000 budget. Both budgets are
  checked on every release now, headless. The one thing left on the performance list is the half that cannot
  be checked here - what a real browser and a real canvas ask for - and it waits for a screen.
- **The rest of the story is the ninety-six releases above**, and the menu page plays every one of them.

## 0.10.20 — 2026-10-12
A crowded step now throws away a quarter less than it did, and the thing that was costing it was not the
crowd coming apart. It was the sound the crowd asks for: the game was building a fresh object for every
note, and a crowded step asks for several - a darter's beat, two shots landing, a body coming apart, the
shards it paid out.
- **One `queue.push` was 295 bytes of the 410** that separated the endless crowd dying (984 B a step) from
  the same 200 bodies standing still (574 B), which made the sound queue the dearest allocator left in the
  game once `Math.hypot` was gone. That was found by weighing the same load with one part of the game
  switched off at a time, in a copy of the tree, and by V8's own allocation sampler for names - the probe
  weighs a step and cannot name a cause.
- **A cue is a record off a pool now** (`game/cues.js`), the same trick the sparks, the rings, the floating
  labels, the shots and the shards already use. One shape for all four kinds of cue; every queue function
  writes every field, so a crash cannot be read as the beep that used the record before it; and a cue a
  drain hands out is **on loan** - it goes back the moment the frame's sounds have been looked at, which is
  what lets the mixer see a whole frame before it spends its voice budget. A real two-minute fight queues
  4,968 sounds and builds 15 records, and none of them are left over.
- **The same five loads, re-weighed**: the schedule's crowd 436 B a step down to **407**, the endless wall
  574 down to **514**, the same crowd dying 984 down to **735**, and PLAN's impossible 600-body scene 3.9 KB
  down to **3.3 KB**. A megabyte of garbage is now 11.9 s of the dearest load instead of 8.9 s, and a
  scavenge of that heap is a millisecond - which is what the debug plate's worst frames are made of.
- **The budget came down with the game** (a step 1,280 B to **896 B**, a body 8 B to **5**), and this time the
  gate was checked against the very thing that paid for it: putting an object per sound back reads 984 B a
  step and fails. A gate that the last fix would have passed is a gate nobody believes.
- **Two wrong guesses, written down so nobody spends a session on them**: the death FX are pooled already
  (a wreck, its ring and its floating number throw away nothing a pool does not take back), and the `'+9'`
  string a score label is worth **4 B a step** - which is what the optimiser leaves of a short concatenation,
  and why it was measured and left exactly where it was. 9 new tests, suite 2023; the reference run is byte
  for byte the run it was.

## 0.10.19 — 2026-10-12
The interface has been measured. The arena has had a colour ruler for five milestones - small bodies, fast,
told apart by hue - and the game's type has never once been measured against the field it sits on. Now it
has, with the ruler this question actually wants (WCAG 2.1's contrast ratio: 4.5 to 1 for a line you read,
3 to 1 for a heading), and nine lines of type failed it. Every one of them was dim on purpose, and every
one is legible now.
- **What was unreadable**: the codex's undiscovered entries (2.43 and 2.96 to 1), an award this save has
  not won (2.82), a ship the purse has not bought and its numbers (3.22 and 4.12), what a settings row
  does (3.65), the mixer's quiet slider (3.05), and the banish key on a card (3.31). The game dims these
  to say "quieter" - and it was paying for it in darkness, where the honest coin is colour: a quiet line
  is now greyer and keeps no glow, while sitting clearly below the line above it and clearly above the bar.
- **The ladder was stretched and not flattened.** The page's body blue went from 6.46 to 7.05 to 1 and its
  numbers from 5.03 to 5.60, so the quiet rungs could come up over the bar and still be one clear step
  below the rung they sit under. A locked ship row is greyer than an owned one, not merely nearer black;
  the glow is still what says "earned".
- **The mixer's untouched row** is half-lit instead of half-dark - 3.05 to 4.82 to 1 - so the slider you
  did not move is still a word and not a smudge, and still clearly the quiet one of the pair. The banish
  tab's cold mark went 3.31 to 6.43, in the same colour the interface uses for secondary text everywhere
  else.
- **New instrument**: `node tools/contrast-check.js` prints all 92 lines of type, worst first, page and
  glass (`--all` for the whole table, `--strict` to fail on a line under its bar). The page half is read
  out of `index.html` itself - every `color:` in its stylesheet, its size resolved through the page's own
  inheritance, over a veil parsed from the same file - so the audit cannot drift from the page and a new
  line of type is measured the day it is written.
- **The glass half is pinned to the drawing**, twice over: a test checks that the colour and the size each
  pinned line is measured in are the ones the function that paints it uses, and one test paints the mixer
  readout for real and reads the ink back off the canvas (the stub logs the colour and the alpha of every
  word now). That is what found the tab being audited in a colour it had not been painted in for a hundred
  sessions. The three interface plates are palette entries now - `plate`, `plateDeep`, `chipFace` - and a
  test refuses an inline rgba plate in the renderer.
- Suite 1985 to **1998**. Nothing about a run moved: the reference run traces the same bytes.

## 0.10.18 — 2026-10-12
Milestone 9 closes here, and this one ships nothing you can see, on purpose. What it fixes is the
instrument the last few releases were measured with. The palette is audited by shape as well as by
colour - "does this read as the same thing as that" - and while every colour in it is read out of the
game's own numbers, the shapes were written down by eye and three of them were wrong: the table said
the weaver, the darter and the swarmling are all little darts, where the renderer draws the darter a
dart and draws the other two with the ship's own silhouette, their noses pulled out long.
- **The shape table is read out of the renderer now.** A test opens `render/entities.js`, finds which
  silhouette each kind is given, and fails the audit the day the two disagree. That rule already held
  the sizes, which is why the sizes were never wrong.
- **What the honest numbers say**: the weaver (10 px) and the swarmling (7 px) borrow the shape your own
  ship is drawn with, so colour and size are all that says "that one is not you". Where a pair of
  different shapes is asked for half a step of colour, a body that borrows the ship's shape is asked for
  a whole step on every axis an eye keeps - and both clear it, the swarmling by 2.49 and the weaver by
  1.77, so they stay. Two bodies of one shape, one size and one colour would not, and now cannot.
- **A new section in the report** - *Who shares a silhouette* - prints which bodies are drawn the same
  shape and what each pair has left to carry the difference. Today it prints one pair, the weaver and
  the swarmling, 1.43x apart in size and 0.72 of a step apart in colour: size's job, and not colour's.
  Asking the report for `--strict` now exits on a shared shape that neither size nor colour pays for.
- **Nothing about a run moved.** The reference run - one seed, ten minutes, every frame hashed - is
  what it was, and the suite is 1985 tests with three new ones in it.
- **What milestone 9 shipped**, for the record: a title that writes itself, a pause worth reading, a
  wreck's card that says what took the run down, a settings rack, two assists that make a keyboard
  alone enough to fly with, thirteen keys you can move, a gamepad, a thumb on the glass, and a colour
  language measured instead of hoped for.

## 0.10.17 — 2026-10-12
The hangar reported this one on itself, and it was right: open it and the title screen kept shining
through - the key line, the big score on a wreck's card, the mark itself - so the panel you were reading
had a second, fainter panel underneath it and the picture looked broken. Now the page underneath a panel
is put to bed, and what is left of the menu behind the glass is a hint at a tenth.
- **Everything the menu said goes, not only the words**: the title, the wreck's card and the win's card
  fade to a tenth of what they were, and the STARFALL mark - which is painted on the canvas rather than
  typed into the page - steps back to the same share of its light, or the word would have gone on glowing
  behind the racks all on its own.
- **Every panel does it**: the hangar, the codex, the settings, and the controls rack behind them - and
  stepping from one to the next keeps the page asleep instead of letting it up in between. Whatever key
  closes the last panel lets the page back up.
- **It fades**, over the quarter of a second the page already fades its screens with, so the menu sinks
  rather than blinking. Ask your machine for as little movement as it will give and the change lands on
  a single frame instead, like everything else here that moves.
- **The arena is not part of it.** The crowd and the starfield keep drifting behind every panel exactly as
  they do behind the pause; that was always on purpose. It was the *other page's words* that had to go, and
  a tenth of them is left behind so the hangar stays a window onto the arena rather than a card pasted on
  black.
- **Eight new tests**, among them one that reads the page's own stylesheet to check that the class the code
  writes is a class the page actually styles (and that `hidden` still outvotes it), and one that prices the
  mark's strokes so a test can see the dim happen instead of assuming it. The reference run traces the
  same bytes as before it.

## 0.10.16 — 2026-10-11
There is a **MARKS** row now, one press inside the settings: on, every enemy shot is drawn with a dark
hole punched through its light and every shard with a lit spark in its middle. That is the whole feature -
a second way to tell what can hurt you from what you want, made of light and the lack of it rather than of
colour, for anyone who cannot read the game's warm-and-cool rule off the hues it is written in.
- **It is added, not swapped**: a marked shot keeps every bit of light it had, so it is no harder to *find*
  in a crowded screen - only harder to mistake for a shard, or for your own gun. A shard's mark fades away
  with the shard.
- **Two strengths**: `FULL`, and `FAINT` for the same picture with less ink in it, and `OFF`, which is what
  ships. `OFF` is the game exactly as it was yesterday, to the last thing it drew.
- **Only the two small fast things are marked**, because only they are ever mistaken for each other: no
crowd body, no beam, no wall, and not your own shots - yours are already the bright half of the pair.
- **It cannot undo the one colour rule the game runs on** (warm is harm, cool is help): a mark is a shade
  and not a colour, and there is a test that measures how far its hue moves, which is nowhere worth
  mentioning.
- **It was measured before it was shipped**, in the same Oklab ruler the last release added: with marks on,
every promise the palette makes still holds for all five kinds of eye, nothing painted on the arena goes
  invisible against the sky, and the two pairs the palette was thinnest on - a shard against an enemy's
  shot, and their shot against yours - go from 1.12 and 1.20 to 2.49 and 2.57 for an eye with no hue at
  all. The report is in `tools/palette-check.js` under *When MARKS is asked for*, and the faint step is
  what has to clear the bar, not the loud one.
- **It changes nothing about a run.** The test that already played one seed twice with every settings row
  at both ends of its travel now includes this one, and the world did the same thing both times.
- **Thirteen new tests**, and the reference run traces the same bytes as before it.

## 0.10.15 — 2026-10-11
The menu announces itself. Open the game and, wherever your browser is willing to let a page make a
sound on its own, the title screen's song is already playing - you should not have to press a key in
the right order to hear where you are.
- **The sound device is asked for when the page opens**, not when you press something. A browser that
  lets this page play - one with no such rule, or one that remembers you hearing sound here before -
  starts the song at once, before a hand has done anything.
- **Any press wakes it, including one the game does not answer.** A stray key is still a press, and the
  browser counts it as one, so the menu no longer waits for the `H` you happened to press last time.
- **A visit that came back muted gets its song the moment `M` lifts the mute** - no need to go and open
  a panel to be allowed to hear something.
- **Nothing is bought for a device nobody can hear.** The 8.7 MB of the song is fetched only once the
  browser is letting the page play, and the generated title pad waits for the same answer instead of
  writing half a second of music into a clock that is standing still.
- **Why the title is quiet is written down now**: `STARFALL.stats().menuTrack` says "asleep: no browser
  lets a page make a sound before a press", or "this visit came back muted", for whoever wonders.
- **The one thing a page cannot do**: a browser meeting this page for the first time, with its autoplay
  rule set the way browsers set it, will not make a sound before it is pressed once. That is the
  browser's rule and not the game's - and the press that launches a run buys that run its own music,
  which is the part of the soundtrack that listens to what you are doing.
- **Three new tests, eight amended**, and a stub browser that can finally model the rule at all -
  `autoplay: true` is a browser that lets the page play, and without it the device is built asleep and
  refuses to start until something is pressed. Suite 1928 → 1936, and the reference run traces the
  same bytes as before it.

## 0.10.14 — 2026-10-11
Every key the ship answers is yours to move. There is a **CONTROLS** rack one press inside the settings
panel - pick the row with the arrows, press the arrow that means "take a key", then press whatever is
under that finger. Nothing else about how the game plays has changed.
- **Thirteen controls on the rack**: the four that fly the ship, the dash, the pause, giving the run up,
  the hangar, the codex, the settings, today's arena, the reroll and the mute. Each row says in one line
  what its control is, and what key it is on right now.
- **A key can only be in one place.** Give the DASH row a key that was the HANGAR's and the hangar takes
  the key the dash just left - a table you can tie into a knot is a table you cannot escape, so nothing is
  ever stolen, only traded. One press of `←` puts a row's shipped key back, and the shipped keys are what
  the rack prints when nothing has been moved.
- **The arrow keys always fly the ship too**, whatever the rows say. They are the pair a keyboard with no
  letters to spare still has, and no panel can be put up over a run being flown - so a rack's cursor and
  the ship's movement can share them without a key ever meaning two things at once.
- **What stays put, and why**: `SPACE` to launch, the numbers that pick a card or a ship, `[ ]` and `- =`
  for the two volumes, `F3`, and `ESC`. A key that cancels a rebinding cannot be the key a rebinding
  takes, which is why the pause row is `P` and its line says `ESC` does it too.
- **Nothing is left holding an old key.** The title's list, the hints under the hangar and the codex, the
  pause's own line, the two ending cards and the little plate that teaches you to fly all say what the
  game currently hears, not what it shipped with. A visit that rebound its keys before its first run is
  taught its own keys.
- **It is kept**, in the same save as your ships and your perks, and a save that names a key the game
  will not take just leaves that one row on its shipped key.
- **Twenty-nine tests** - the table on its own, and then the machine around it: the door on the settings
  panel, the row lit amber while it waits, a rebound that has to move the actual ship, `Esc` refusing to
  be eaten twice, every page label checked against the table at once, and a save full of nonsense. Suite
  1899 → 1928; the reference run traces the same bytes as before.

## 0.10.13 — 2026-10-11
Plug a pad in and it is flying the ship on the next frame - no page reload, no option to find, nothing to
press first. It joins the keyboard and the mouse instead of replacing them, so the cards, the hangar and
the settings are still the screens they always were.
- **Left stick flies.** Push it and the ship goes: halfway out is half the ship, the end of its travel is
  the ship's own top speed, and a stick that is barely off its middle is a stick at rest. Let it go and
  the ship brakes. If you were holding WASD as well, the stick wins - the hand that is on a control is the
  one the game listens to.
- **Right stick aims, and fires while it is pointed.** Push it at a body and the nose follows; hold it
  there and the guns are held open. Let the stick come back to its middle and the nose *stays* where you
  left it instead of snapping back to a cursor you haven't touched in minutes - and one move of the mouse
  takes the aim back the moment you reach for it.
- **A shoulder dashes.** The right bumper, or the right trigger if that is where your pad keeps it - one
  press, one dash, and a trigger pulled and held at the end of its travel is one press, not a mash.
- **A launches, Start holds the run**, over the title, over the cards and over the wreck, which is
  whatever those keys already did.
- **Two families of pad, both read.** Pads disagree about where their triggers and their Start button
  live, and the game tells the two families apart by how many axes they report. A pad that fits neither
  still flies: both sticks, A and the right bumper are read wherever they are.
- **F3 now has a HANDS row** saying which pad the browser handed over, or `none` - the one place the game
  admits it is watching for a pad at all.
- **Fifteen tests** - the dead zone, a nudge that is not a lurch, the nose staying put after the stick
  comes home, a mashed bumper, a held trigger, both families' button layouts, a pad unplugged mid-run,
  and one that flies a whole run twice, once with a pad lying untouched on the desk, and asks for every
  number to agree. Suite 1899; the reference run traces the same bytes as before.

## 0.10.12 — 2026-10-11
The game plays on a phone now. One thumb flies the ship, the other presses the dash, and the gun looks
after itself. Nothing to configure, nothing to turn on: put a thumb on the left half of the glass and the
run is being flown on it.
- **A stick that appears where your thumb lands**, not one bolted to the corner. Every pair of hands
  holds a phone differently, so the stick is put down wherever the thumb was put down and its ring is
  painted there: push to the edge of the ring for the ship's own top speed, halfway for half the ship,
  and rest a thumb on the glass for nothing at all. Let go and the ship brakes.
- **DASH, the button at the bottom right.** One press, one dash, and mashing it through the wait gets
  exactly one dash the moment the wait is paid - the same answer the space bar gives. The ring you see
  and the ring your thumb presses are one ring: the button and the stick are painted from the input
  layer's own numbers, so neither can drift away from the other.
- **The gun looks after itself, and says so.** A run flown on a finger has no cursor to point with and
  no trigger to hold, so auto-aim and auto-fire ship on for it - and they are the same two rows that
  have been in the settings panel all along, which is how a thumb run can hand the trigger back. A visit
  that never touched the glass is the visit it always was: the same shots, the same run, the same bytes.
- **A tap means what a click meant.** The title launches, the level-up cards are answered, the wreck's
  card restarts - no screen had to learn the word "finger". A thumb has no Esc, so a tap is allowed back
  into a held run where a click is refused, and the pause rack and the cards say TAP where they used to
  say the thing a mouse does.
- **Thirteen tests for the driving, nine for the picture** - the stick's dead zone, a half lean, a
  mashed dash, a phone that comes back from being backgrounded under a thumb, and the promise that a
  keyboard and mouse visit is shown no control at all. Suite 1884; the reference run traces the same
  bytes as before.

## 0.10.11 — 2026-10-11
Every line of text in the game was read in one sitting - first by a tool that plays a whole visit and writes
down what it sees, then by a person. Four things had drifted, and all four are fixed where you see them.
- **A win with one kill on it said `1 KILLS`.** Both end cards join a number to a fixed plural, so a run
  that took one body and one fight read `1 KILLS · 0 SHARDS · 1 BOSS`. It says `1 KILL` now.
- **The clock beside the score was in seconds and the card under it was not.** A fifteen-minute run read
  `TIME 902s` at the top of the screen and `CLEARED IN 15m02s` when it ended. One wording now, everywhere
  the run's length is written: the HUD, the pause, both cards, the log of past runs.
- **The volume readout and the settings panel are one machine with two names for one thing** - the effects
  bus was `SOUND` on the readout the volume keys put up and `SOUNDS` in the panel. It is `SOUND` in both,
  and the readout's line of keys is in caps like everything else drawn on the glass.
- **Two lines in the control list read like the odd ones out** (`PICK A CARD, DURING A RUN`, `GIVE THE RUN
  UP, WHILE IT IS PAUSED`); they say `PICK A CARD WHEN IT IS DEALT` and `GIVE THE RUN UP WHILE PAUSED`.
  The codex said the sniper was "bolted down"; it "plants itself, draws a line, then fires down it".
- **And the gate, so it stays true:** `tools/text-survey.js` prints every sentence the game can put in front
  of you, grouped by the screen it lands on, and `test/words.test.mjs` keeps the three voices apart - the
  interface in caps, the catalogue in lower case, a card's copy a full sentence - along with the length
  ceilings, the separators and the plurals. Eleven tests new, suite 1862.

## 0.10.10 — 2026-10-11
The game teaches you now, one line at a time. There is no tutorial screen and nothing to click through: a
new save gets a small plate at the bottom of the glass, and it is gone the moment you have done the thing
it was telling you about.
- **Three prompts, in the order a run asks for them:** `W A S D TO FLY` from the first step, `MOUSE TO AIM
  · HOLD LEFT TO FIRE` when the first bodies come in, `SPACE TO DASH` when one of them is standing inside
  one dash's distance. One at a time, bottom of the window above the XP bar - the only corner of the
  screen nothing else ever asks for.
- **It stops when you have learned.** Every prompt is watching something you *do* and not waiting to be
  read: fly and the flying line goes, fire and the gun's line never comes, dash once and the dash line
  fades out. A first run that flies and shoots inside its first three seconds may never see a word of it,
  which is the point - it is a hint that can be proved wrong, not a lesson plan.
- **It never nags.** A prompt nobody answers stays nine seconds, steps back, and tries once more before it
  leaves it alone for that run. The three of them are offered across the first runs of a save and not
  after, so a save that has flown twenty runs is not about to be taught now, and what you have learned is
  remembered so the next run does not repeat it.
- **Nothing about a fight changed.** The cards still teach themselves (`CHOOSE ONE · 1 2 3 OR CLICK`, a
  number in every corner) and the level bar still teaches the loot. The tutorial is a watcher: the same
  seed played with all three lessons up and with nothing left to teach ends on the same run, to the
  fingerprint, and the ten-minute reference run is byte for byte what it was.

## 0.10.9 — 2026-10-11
There is one arena a day now, and everybody is flying it: press **T** and the run starts on a seed nobody
chose - today's date - and whatever you score on it is today's best until you beat it yourself.
- **The day is the seed.** The date written as a number (2026-10-11 is `20261011`) goes through the same
  mixer the game scrambles successive seeds with, so consecutive days are unrelated arenas rather than
  one arena with a drifter moved, and one date is one arena for everyone, everywhere, all day. Nobody can
  re-roll it: there is no seed box to type into and no second deal.
- **Nothing else about the run is different.** Same ship, same opening three, same cards, same purse, same
  awards - a daily run banks all of it, because being on everybody's seed is a challenge and not a fine.
  What it adds is the day's own best, banked as a fourth number on the title (`BEST · STARDUST · TODAY
  4,321`), written in full on the card that ends the run with `NEW TODAY` when it beats the day, named on
  the pause screen and marked beside the clock while you fly.
- **Today is your machine's today, and the day rolls when you are standing in it.** A run launched at
  23:59 belongs to the day it started on even if it is still flying after midnight. One day is kept, not
  a history: yesterday's best is a number nothing can be compared against once today has begun.
- **An ordinary visit does not change.** Every place the day is said is empty - takes up no room at all -
  until the day has been flown, and `T` is a launch rather than a mode: press it again for another run
  today, press `Space` for a run of your own, and the only thing a daily run leaves behind is the day
  written into the run that was flown on it.
- **One real bug came out of it**, three tests deep: the day's seed was being left in `world.seed`, so the
  ordinary run after a daily one kept flying the day - and that field is how the address bar, the
  simulator and the test harness hand a visit its seed.

## 0.10.8 — 2026-10-11
A step of the game throws away four to seven times less than it did, and that answers the thing the debug
plate has been reporting since the plate was built: the worst frames are the collector, and now it is
called seven times less often.
- **It was `Math.hypot`.** V8's `Math.hypot` takes any number of arguments, so it lays them out in a list
  on the heap and throws that list away again on every call. The crowd asks for a distance once or twice a
  body every step - the stand-off band a spitter and a shielder hold, the line a darter commits to, the
  middle of a swarm's flock, a bomber's circle, a missile's aim - **38 call sites**, and that was **2.7 KB
  of the 3.5 KB a crowded step threw away**. `core/math.js` has a two-argument `hypot` of its own now: a
  multiply, an add and a square root, which is the same number to within a rounding error and throws away
  nothing. Every call site in the game - the simulation and the painting of it - uses that one, and a
  structure test refuses the old one anywhere else in `src/`.
- **The same scenes, the same tool, the same box:** the schedule's crowd **3.4 KB a step down to 816 B**,
  the endless wall **6.1 KB down to 854 B**, the same crowd dying **8.5 KB down to 1.2 KB**, PLAN's
  impossible 600-body scene **19.6 KB down to 2.8 KB**. What one body costs went **31 B down to 3 B**, so
  a young generation of a browser is now about ten seconds of play instead of one and a half, and a
  scavenge of that heap costs a millisecond - which is the whole of the 1.4-1.7 ms worst steps the F3
  plate has been seeing.
- **The budgets came down with the game**: a body 52 B to **16 B** and a gated load 10 KB to **2.5 KB**,
  and each gate was mutation-checked by putting an allocation back into a copy of the tree. `Math.hypot`
  back in the crowd reads 8.5 KB a step and fails; a scratch object per step of a walk reads 15 KB and
  fails; a grid cell emptied with `cell.length = 0` reads 11.8 KB and fails. Under the old 10 KB budget,
  putting `Math.hypot` back would have passed - which is the argument for moving a ceiling when the floor
  drops, and for never tightening a gate without checking that it still bites.
- **Two wrong guesses, written down so nobody spends a session on them again**: this was not double boxing
  (writing a double into a live enemy's `x`, `rot`, `timer` or `hp` in a hot loop was measured to throw
  away *nothing* on this box) and it was not the `for..of` loops over the crowd (an iterator nobody can
  see). What found it was ablation taken one level finer than a system - copy the tree, switch one *part*
  of one function off, weigh the step again - plus V8's own allocation sampler for names.
- **The runs moved, and it is worth knowing.** `sqrt(dx*dx + dy*dy)` and `Math.hypot(dx, dy)` are the same
  number to within a rounding error, and a rounding error is enough to move a darter's aim: the reference
  run is a different run from frame ~11,000 on (10m00s / 73,982 / level 57 against 75,596 / level 58) and
  a four-seed batch's median score moved +16%, which is less than the spread between its own best and worst
  seed. No number in `balance.js` was touched. 6 new tests, suite 1809.

## 0.10.7 — 2026-10-11
The menu has a song of its own now, and a step of the game throws away a third of what it used to.
- **The owner's recording is the main menu music.** `assets/MenuMusic-SpaceRapBattle.flac` - 80 s of
  48 kHz stereo, 8.7 MB - plays on the attract screen and nowhere else, because the sequencer is what
  answers a run (the boss that walked in, the hull that went, the two minutes that bought the kit) and
  a fixed song would be deaf to all of it. While the song is up the generated title pad stands down,
  and when a run starts the song fades out over a third of a second instead of being cut.
- **You may not hear it on the first visit, and that is the browser's rule.** No page may make a sound
  before it has been given a press, and the first press is usually the one that launches. So the song
  starts for anybody who unlocks sound on the menu without launching - `H` the hangar, `C` the codex,
  `O` the settings, `M` the mute - and it plays under whatever they read there.
- **Which is why it is fetched late, and once.** The bytes are asked for only with the menu on the
  glass, only after an audio device exists, and never while the visit is muted: the ordinary visit
  spends neither the 8.7 MB nor the 31 MB of samples it turns into, and no network, a missing file, or
  a browser that will not decode FLAC all leave the title playing the pad it played before. The
  recorder sits on the music bus, so the music slider moves it, the mute out-mutes it, and the
  player-hit muffle ducks it like anything else.
- **What a frame costs, in bytes now as well as in milliseconds.** `tools/alloc-probe.js` weighs a step
  in garbage - one load per process, best of twelve windows, every window the collector came into
  thrown away and retried - and it answers the thing that had been puzzling the F3 plate: those worst
  steps of 1.4-1.7 ms are the collector, not the crowd, because the crowd at its wall throws away a
  megabyte every 1.4 s of play. Two real fixes came out of it: a grid cell is a count and a store now,
  so a rebuild and a query allocate nothing (94 bytes a body a step down to 31), and the awards rules
  stopped listing the ranks table once per rule per step. The budgets - 512 B an empty arena, 10 KB a
  gated load, 52 B a body - are the ratchet from here on.
- **29 new tests**, sixteen about the song (one visit that sits on the menu; a visit that launches
  before it unlocks sound and spends nothing; a song that is missing; a song that is not sound) and
  thirteen about the ruler that weighs a step. Suite 1803, and the reference run is byte for byte the
  run it was: a song is a frame's business, and the simulation still does not know music exists.

## 0.10.6 — 2026-10-11
Three of the five primaries were being offered cards that could do literally nothing for them. They are not in that deck any more.
- **What was dead, and how dead.** `PIERCE` and `RICOCHET` are a travelling shot's business, and the
  ARC throws no shot, the LANCE throws no shot, and the Swarm's shells are spent detonating on the
  body they find - so those three runs were being offered cards that did nothing, and the bot (which
  likes both cards) paid three or four levels a run on them. The same is true of `SHOT SPEED` on the
  arc and the lance, which nothing had counted yet: there is no projectile to speed up. That is one
  card in six on two of the five ships.
- **Measured before it was decided, and it was inert rather than weak.** `tools/line-ab.js` grew a
  `--weapon` flag so a line can be priced on a gun, and five free ranks of an inert line give a run
  *the same score* as a deck the line was taken out of - not close, the same number: 106,219 and
  106,219 on the arc, 113,614 and 113,614 on the lance, 126,877 and 126,877 on the Swarm, four seeds
  and a fifteen minute window each. Weak is not dead: the Swarm's shells do travel, and shot speed
  moves that run (126,904 against 128,405), so it stays in its deck like everyone else's.
- **So the deal asks the gun.** Three weapon rows now carry a `cannotSpend` list and
  `game/upgrades.js` keeps those lines out of the draw - and out of the "at least one of these cards
  must be new to you" promise, which walks the whole table of lines and would have dealt them by the
  back door. Nothing was written on a card and nothing was added to the hangar: a rule a player can
  never meet needs no disclaimer, and the codex still lists all nineteen cards, because that page is
  what the game has and not what one ship is shown.
- **Not a buff, and that was the worry.** Taking the dead cards off the rack could have been three
  guns quietly getting stronger. It was measured the other way first (with the cards on the rack the
  middle run moved +0.1%, +7.3% and -5.0%, which is noise in both directions) and it was measured
  after: the weapon ladder still reads **SWARM 127,258 over LANCE 112,668 = 1.13x against the 25%
  allowed, PASS**, and the two guns that can spend every line printed the scores they printed
  yesterday - PULSE 118,867, SCATTER 120,642, unchanged to the point, like the reference run.
- **11 tests**, eight of them dealing four hundred hands at a filtered gun and demanding both that
  the dead lines never came up and that everything the gun *can* spend did.

## 0.10.5 — 2026-10-11
Two of the five primaries were twenty times worse than the other three. They are in the band now, and the ladder prices a gun in bodies instead of in hull.
- **The gap, and what it was.** Sixteen seeds a gun and a fifteen minute window said SCATTER 120,642
  against LANCE 5,658 and SWARM 35,960 - 21.32x, against the 25% PLAN allows. The two knot tables said
  neither gun was short of damage: what a run is paid in is *bodies*, not hull, because a shard drops
  per kill and a level is bought with shards, and a lance run ended at level 7 where a pulse run ended
  at 66. So the two slow rows were re-priced in bodies. Same seeds, same window: SCATTER 120,642, SWARM
  125,756, PULSE 118,867, LANCE 111,963, ARC 110,868 - **1.13x, PASS**, all five outlasting the window.
- **A heavy gun buys bodies with pulls and not with weight.** The lance now pulls 2.6 times a second
  instead of 0.9, and that is the whole of its 6,736 → 111,963: a beam twice as wide did nothing
  (5,025), a fan of three beams a pull did nothing (4,891 with 20% more hull behind the pull), and a
  longer-reach missile on the other slow gun cost it runs (18,050). A press has to be thinned
  *continuously*, and no amount of size on a rare pull buys that. The Swarm keeps PLAN's three pulls a
  second and buys its bodies inside the pull instead: a pull is a pair of shells now, which was worth
  more than the bigger blast that would also have worked and would have made a liar out of "micro".
- **A body costs a body.** The lance used to pay 5 hull to remove a 3-hull body, eight hundred times a
  run, and the two hull past the body bought nothing at all; its line costs 3 now, and what it gave up
  there is what bought the rate. Every row in the table lands at 3.00-3.25 in the ladder's `cost/kill`
  column, and a test refuses any row that starts paying a multiple of a body for one again.
- **A kick and a freeze are felt per second, not per pull.** Firing a lance 2.6 times a second with its
  old recoil would have shoved the ship backwards at 572 px/s - more than it can fly - so the kick came
  to 90 and still leaves it the heaviest gun in the game; and its 30 ms stop would have held the world
  78 ms in every second, which is not a beat but a stutter, so it is 18 ms now. Both numbers are argued
  where they are written.
- **The ladder prints `bodies/s`**, because that is the currency it is now read on: 6.09 to 7.04 across
  the five guns, 1.16x, which is the first number this game has had that lets a shotgun and a beam be
  read against each other at all.
- **Still open, and now written down as its own item**: three of the five primaries cannot spend the
  deck's `pierce` line and two cannot spend `ricochet`, by design - so a lance run is dealt two dead
  cards in ten and pays for them out of the levels it is short of. Session 96 priced the guns and
  refused to answer that one with a number.
- Suite 1747 → 1748, and the reference run (`node tools/simulate.js --seed 20261006 --trace`) is byte
  for byte the run it was: the pulse is the yardstick, and the yardstick was not touched.

## 0.10.4 — 2026-10-11
Two pieces of a run stopped following it into the next one, and three rules that lived in prose are checks now.
- **Nothing a run learned comes with it.** The lance kept the last run's fan angles and the tether kept
  holding a body from a run that had already been paid for and written up in the log. Neither showed on
  screen: the lance reads only as many angles as its own current pull, and the tether's spare rider is
  only ever read straight after a yes. Both were the shape of bug that shows later, when someone reads
  the field for what it is now.
- **A machine reads both halves of `resetRun` now.** `tools/headless/reset-audit.js` snapshots the whole
  shape of the world - every field, every list's length, every pool's live count - and compares a world
  that was flown, ended and reset against one that was only ever reset. Those two findings are what it
  turned up on its first pass; the eight things a run *is* allowed to keep (the seed, the session clock,
  the screen, the best, the purse, the awards, the codex, the log) are named and argued in the open. The
  two fixes each have a test that says their name, and the sweep covers everything else.
- **"Every spawner writes every field" has a witness.** A pooled object comes out of the drawer wearing
  its last life, and until today the only thing between that and a bug was that the spawner remembered.
  `tools/headless/pool-audit.js` poisons every field of every object a pool hands out and reports
  whatever is still poisoned when the step ends. `test/pool-contract.test.mjs` runs it over the whole
  game - every line at its top rank, all five primaries, a crowd that keeps arriving, a dash whenever one
  is ready, a boss's blade - and promises twice: nothing left unwritten, and every one of the seventeen
  pooled lists actually reached. The first test poisons one on purpose.
- **Four dead exports are gone**, and a structure test refuses the next one: `hasAfterimage`,
  `fieldCentre`, `bossOf`, `pictureRows` - four accessors whose caller ended up reading something else.
- **`APOLOGY.md`** is the overlord's request of today, and it is the honest version: the mistakes this
  game has actually made, what each one cost, how each was found, and what now checks it - ending with
  what is still wrong and unfixed. Suite 1734 → 1747, and the reference run
  (`node tools/simulate.js --seed 20261006 --trace`) is byte for byte the run it was.

## 0.10.3 — 2026-10-11
`F3` puts up the developer's panel: what the frame is costing, what the arena is holding, and what the pools have built.
- **An instrument you can read while flying.** One key, over the title, over a fight, over the upgrade
  cards and over a wreck, and nothing about the run stops for it. Three sections, exactly what milestone
  10 asked for: the frames, the arena, and the pools.
- **What this frame is actually spending.** fps and frame ms, and then the mean and the worst of the last
  two seconds for the two things that can be spent - stepping the simulation and painting what it made.
  A single frame's number is a coin flip, so the plate gives you a window and its worst day in it; the
  two numbers that add up past a 60 fps budget go warm.
- **What is standing, and what was built for it.** Bodies against the crowd's ceiling, the ship's shots,
  their shots, shards, sparks, the collision grid's cells and the packs in them; then every pooled list
  in the game as `live / built`, so you can see a pool fill and stop filling, and the sprite cache's
  pixel bill beside it. A pool that has never built an object gets no row - a wall of zeros hides the
  one row that means something.
- **It cannot change the thing it measures.** It reads the numbers other modules already keep and writes
  nothing: the reference run (`--seed 20261006`) is byte for byte the run it was, and a test plays one
  seed twice - once with the panel on for the whole flight, once without touching it - and refuses the
  two the right to differ. It is off every time the page opens and it never touches the save, because a
  tool that quietly changes what the next visitor sees is a tool nobody trusts. Sixteen new tests, suite
  1734; a short window gets the same facts in fewer lines rather than in squeezed ones.

## 0.10.2 — 2026-10-11
The soundtrack gets a tune, a floor, and eight bars of harmony instead of four.
- **The song develops now.** The chord phrase is eight bars - Am - F - C - G, then Am - F - Dm - G -
  so the music states something and comes back for it instead of turning over the same four bars all
  run. Every line in the soundtrack is written against its own bar's chord, so nothing had to be
  rewritten for the second half of the phrase to sound different.
- **Nothing repeats every bar any more.** The bass has four bars that answer one another, the
  arpeggio has two, and the drum kit leaves a fill at the end of every eight-bar phrase. A pattern
  is an arrangement with a length now, and the game refuses to load one whose parts do not line up
  with the harmony.
- **There is a tune to hum.** When the drums join at two minutes a melody arrives with them: eight
  bars of long notes on the chord tones, in the register nothing else was playing. Before this the
  only melody the game owned was the vacuum's ten-second fanfare; now the tune carries most of a
  run, and the fanfare takes its place for the reward instead.
- **More oomph, not more volume.** A clean sine holds the root under the saw bass, which is the
  octave a laptop speaker can actually admit. It is paid for out of the pad and the bass and the
  drums rather than out of the loudness ceiling, so the heaviest bar of the hardest fight is *under*
  the level it was at, and the music is heavier at the end of it and not any louder.
- **Checked, not hoped.** New tests prove every note of every figure is a note of the key and a
  chord tone on every beat, that the pattern forms line up with the harmony, that the floor is the
  lowest thing playing, that the tune is the longest line, and that the loudness meter is reading
  the whole arrangement rather than its first bar.

## 0.10.1 — 2026-10-10
`VACUUM`: every 10,000 points the arena empties itself into the ship, and the music plays its fanfare.
- **A reward the game hands out by itself.** Every 10,000 points the well opens for ten seconds: every
  shard in the arena - not just the ones on screen, which is a tenth of the world - is carried to the
  ship, and anything you kill in the window is paid out the moment it drops. The first one lands about
  two and a half minutes into a good run, then one every minute or two.
- **It says what it did.** A ring opens wide round the ship and collapses in, so the pull shows how much
  floor it is emptying; the word `VACUUM` floats up and a gold countdown sits under the score for the
  ten seconds, so the moment has a length and not just a luck.
- **The fanfare is music and not a sound effect.** The run keeps its tempo, its drums and its chord and
  the arpeggio's slot is spent on a rising tune for the ten seconds - so the reward is heard *over* the
  fight it happened in, boss music and all, and the run's own pattern is waiting when it ends. It is
  metered against the same loudness ceiling as every other pattern, which is why it is a tune and not a
  wall.
- **It is worth half a card, measured and not hoped.** Ten runs either side of it: +13.9% score,
  +16.5% levels, +49.5% shards at the median. Free XP is the load-bearing thing in this game - levels
  are the only way to buy a build - so the size of a free pile is a balance number, and this one is
  deliberately smaller than a level spent on DAMAGE.
- **No shake, no freeze.** A reward is not extraordinary enough to move the window (the health rule),
  and freezing the run at the start of a flow is a stutter in the middle of the reward.
- **Inert until it is earned.** The ten-minute reference run replays byte for byte, every frame hash,
  right up to the frame the first well opens on.

## 0.10.0 — 2026-10-10
`ATTRACTOR`: the deck gets a card that buys how far off the loot is yours.
- **A new card, dealt like any other**: five ranks of +25% shard reach. The net that starts 145 px round
  the ship is 326 px wide at the fifth rank, and it is the first line in the game that buys *reach* -
  every other one multiplies the gun, adds a source of damage, or spends what the run already picked
  up.
- **A rank widens the well and deepens it.** The pull is measured over the reach itself, so a shard that
  used to sit on the rim now sits a little inside it and is tugged *harder*, not weaker. Nothing about
  the loot's own value changes and nothing about the ship does: it is a distance and nothing else.
- **It is worth levels, not damage.** Five free ranks read +43.5% of a run's score and +39.7% of its
  damage, where the DAMAGE line - the yardstick every card here is priced against - reads +31.2% and
  +51.5% on the same seeds. What the card actually buys is levels: the median run goes from level 35 to
  level 58, because shards are the only XP there is and levels are the only way to buy a build.
- **A rank you cannot feel is worse than no card at all.** At +5% to +12% a rank the same measurement
  came out *below* the game with the card taken out of the deck, because a level gets spent on it either
  way. That is why a rank is a quarter of the reach and not a tenth.
- **Nothing changed for a run that does not take it.** With the line out of the deck the ten-minute
  reference run replays byte for byte, every frame hash of it. The card wears the shard's own mint, so
  it costs the canvas no new sprite either.

## 0.9.5 — 2026-10-10
`AUTO-FIRE` and `AUTO-AIM`: the game can be flown with the keyboard alone.
- **Two new rows at the end of the settings panel** (`O`): AUTO-FIRE holds the trigger down for you,
  AUTO-AIM points the gun at the nearest body a shot can hurt. With both of them on, WASD is a whole set
  of controls - which is what the plan asked for when it said "playable with one hand or keyboard only",
  and what the game had never managed.
- **Both ship off**, and off is the game exactly as it was. With neither one on, the step asks for nothing
  and writes nothing: the ten-minute reference run is unchanged, byte for byte.
- **Auto-fire is the left button held, not a new kind of shot.** It is written into the same controls your
  hand writes into, and the test proves it: one seed played twice, once with the mouse held and once with
  the switch on, comes out the same run - same shots on the same steps, same ship pointing the same way.
- **Auto-aim keeps its mind.** It takes aim once per simulation step, on the nearest body a shot can
  actually hurt (a dead one, or one in the middle of a phase change, is not a target), and holds on to it
  until the nearest thing is forty per cent further out. Without that slack the nose snaps between two
  bodies circling in together and sprays shots between them, killing neither. And when there is nothing to
  aim at it leaves the nose where your hand left it, rather than swinging at empty sky.
- **They are the two rows on that panel that *can* change a run**, and they sit past the end of the walk
  for it: everything above them is the game's report about a run and cannot move one; these two are the
  hand, so a wander with the arrow keys will not quietly take the trigger away from you.
- **Kept like every other row** - two flags in the save's new `assists` section, read back at boot, and a
  value that is not yes or no is no value at all. The title's own control line now says where they are.

## 0.9.4 — 2026-10-10
`O` opens the settings, and none of it can change the run.
- **A fourth panel, on the fourth key**: `O` for options - because `S`, the first letter of the word,
  is the ship's own down key, and a key that moves the ship never moves anything else. It goes up over
  the title, over the death's card, or over a run you have paused, and nowhere else: over a run that
  is flying it would be a pause the run never agreed to.
- **Seven rows, and the panel owns none of them.** Screen shake, hit flash, score numbers and particles
  come out of a new `game/settings.js`; the music, the sounds and the mute come out of the mixer
  itself. The panel asks both owners and prints what they say, so it cannot offer a step the game has
  not implemented, and a bracket key pressed while it is up moves the slider and its row together.
- **`↑ ↓` put the cursor on a row, `← →` step it.** No numbers on the rows, because a number means the
  ship it means everywhere else - so the launch key and the ship numbers simply stand aside while the
  panel is on the glass, and closing the panel over a paused run puts the pause back up.
- **Every row ships at the end the game was built at.** The last step of every row is the game as it
  always was, so a fresh visit cannot be the first time the game looked wrong, and turning a row down
  makes the game *quieter* rather than making a different game.
- **And not one of them can move a run.** The shake moves the window and not the camera, sparks are
  thinned by counting rather than by gambling, the flash is a share of a bloom and the floating numbers
  are a label - and the new test plays one seed twice, once with every row at the top of its travel and
  once with every row at the bottom, and asks for the same score, the same kills and the same ship in
  the same place every half second. The ten-minute reference run is unchanged, byte for byte.
- **What `flash reduction` took, and what it did not**: the white bloom on a hurt body, which is the
  loudest strobe in the game. A boss's phase flare and the hull bar's white breath are deliberately
  still there - both say "nothing can hurt me just now", and a setting that takes news away is not an
  accessibility setting.
- **Your choices are kept, by name.** A step this build has never heard of is no setting at all and the
  row ships; and a first visit on a machine that was told to keep still (`prefers-reduced-motion`) starts
  with the window held still until it is told otherwise - a default, not an order, so a shake you chose
  for yourself outvotes it.

## 0.9.3 — 2026-10-10
The card a run ends on says what ended it.
- **A death names what took the last hull**, under the heading it happened to: `TAKEN BY A TANK`,
  `TAKEN BY A SPITTER'S SHOT`, `TAKEN BY THE ECLIPSE'S BLADE`. The run's tally has kept this since the
  day it was written and only the balance tables ever read it back; the card was the one place asked
  the question, and it answered nothing.
- **And it costs every hull the run spent**, one row apiece, the costliest first - `A TANK` /
  `TOOK TWO HULLS`, `A SNIPER'S SHOT` / `TOOK ONE HULL`. Going down to a drifter after losing two
  hulls to tanks is a different run from going down to a drifter after losing two to drifters, and
  the card could not tell them apart.
- **A win says all of them; a wreck may leave its last out.** A wreck's headline has just named what
  took the last hull, so a run that lost one hull has nothing left for a rack to say and the rack
  takes its space with it. A win has no such headline - nothing took it down - so it prints every hull
  it spent, down to a single one, and so does a run you gave up, whose headline is about the
  giving-up and not about a body.
- **A run given up with `G` is named for what it was**: `RUN GIVEN UP`, with no cause invented for it.
- **The names come out of the codex's own table**, so the card and the codex cannot call one body two
  different things - and a cause from a build this one has never met is named by what it was
  (`A GROTTO`) rather than breaking the card, the same bargain the run log strikes with a ship it does
  not know.
- **`G` has its own row on the title's control list**, beside `ESC / P`: the key that costs a run is
  said in its own words instead of tacked on the end of someone else's, and a short window takes the
  eleventh row out of the gaps and not out of the type.

## 0.9.2 — 2026-10-10
The run can be stopped, and while it is stopped it says what it is made of.
- **`Esc` or `P` holds the run where it stands** and puts up a panel of its own: the score and the clock
  it has taken, then two racks - the run's numbers (the body and the gun it is flown in, level, hull,
  kills, shards, which wave the crowd is coming out of, how many fights it has buried, what the run is
  worth into the purse, the best, and the seed it could be asked back for) and the build it is standing
  on - one row per line taken, in the order the cards are dealt, quoting each card's own words for what
  a rank is worth.
- **The lines the run refused are on there too**, dim, after the ones it took: a road not taken is part
  of what the run became, and until now that was written nowhere you could look while flying it.
- **`G` gives the run up** - offered on that panel and answered nowhere else, because it is the one press
  in the game that costs a run. Giving up is an ending and not a rewind: the best, the purse, the codex,
  the awards and the log all take it the way they take a death, so a run you stopped is worth exactly
  what it earned and is remembered as one run.
- **Losing the window holds the run as well** (PLAN section 6, arriving late): alt-tab away and the arena
  is where you left it instead of a wreck, and the panel says so instead of the game looking like it had
  frozen.
- **A held run is still the run it was, not a new screen.** The world keeps one flag and takes on no new
  state, so the HUD, the build rail and the crowd behind the panel are all still this run's. The camera
  keeps the lean it had the moment you stopped, the sparks and the sky carry on moving because they are
  the glass and not the arena, and a dash asked for during a pause is spent rather than banked, so
  nothing goes off late for a key you stopped pressing minutes ago.
- **One panel, one meaning.** `H` and `C` stay refused over a run, so the hangar and the codex remain
  between-run screens; Space, the number keys and the mouse keep their run meanings and so do nothing;
  `G` answers to nothing but the pause; and `Esc` means the pause and not "close whatever is up", which
  is why `H` and `C` are still the way out of the two panels they belong to.
- The title's control list says `ESC / P` now, because a key nobody mentions is a key nobody finds - and
  the title's column gets its tight layout from 760px of window rather than 620, because ten rows of
  controls and a logo do not fit in less than that at full size.
- The arena is unchanged by all of it: the reference run traces byte for byte the same game, because a
  pause is a fact about *whether* the run is stepped and not about what happens in it.

## 0.9.1 — 2026-10-10
The title writes its own name, and then keeps moving.
- **STARFALL is drawn, not typed.** `render/logo.js` builds the word out of an alphabet of six angular
  letters - each one a few straight lengths, stroked three times over: a wide cyan halo, a violet
  body, a white-hot core - so the logo is cut from the same straight edges as the ships and looks the
  same on a machine that has never heard of the typeface it is not using.
- **The title arrives by being written.** A pen lights one letter every tenth of a second, each letter
  drawing itself tube by tube with a spark at the pen tip; then the rule under the word shoots out from
  the middle, and the tagline, the controls and the standing lines rise in after it - a quarter of a
  second each, which is the fastest change in the game that still reads as a move and not a jump.
- **And it never quite sits still.** The word breathes, a shine travels along it, the attract crowd and
  the starfield drift behind it as they always did, and every seven seconds a star falls past - tilted
  the way the sky's own drift falls - lighting the letters it passes over.
- **It asks the page where it belongs.** The canvas cannot know what the layout did, so the mark is
  measured against an empty heading in the title's own column at boot and on every resize: the box says
  where, and bounds how big. A page that measured nothing gets a mark in about the right place rather
  than a windowful of letters.
- **`prefers-reduced-motion` is honoured in both halves.** The CSS stops its pulses and its arrivals,
  and the canvas puts the mark up already lit - all eight letters equally - and holds it there: no
  arrival, no breathing, no falling star.
- **A fix.** The win card's line of keys - "press space to keep flying" - was hidden by a class with no
  rule behind it, so it sat on the glass through the whole half-second the card is up but refuses every
  key, which is the exact thing that guard was put there to wait out. It waits now.
- The arena is unchanged by all of it: the mark is frame paint and nothing else, and the reference run
  traces byte for byte the same game.

## 0.8.7 — 2026-10-10
The awards have a page now, and the hangar says what you are saving up for.
- **`H` puts up a third rack: `AWARDS`.** All thirty of them in one column under the purse - the name,
  the one sentence about the run that earns it, and what it still pays. Ones this save has won are lit
  and give up their number; the ones it has not are dim and say what is still out there for it. The
  heading counts them, `AWARDS 7 OF 30`, which is the same number the title says and painted from the
  same list, so the two cannot fall out of agreement.
- **A correction.** The 0.8.5 entry promised awards "in four rows on the back of the hangar" and
  printed names that were never in the game - there was no such list. What had shipped was the plate
  that lands mid-run, the line on the ending's card, and a count on the title with nothing to open.
  This is that list, and these are the names in it: `CENTURY`, `THOUSANDFOLD`, `REAPER`, `BRIGHT SPARK`,
  `SUPERNOVA`, `STARFALL`, `WARMED UP`, `QUARTER HOUR`, `MAGNET`, `GOLD TOUCH`, `SWARM BREAKER`,
  `FIRST FIGHT`, `EVERY FIGHT`, `ARENA CLEARED`, one for every ship, and `FLAWLESS`, `NO DASHING`,
  `STREAKED`, `IN COMBINATION`, `FULL KIT`, `PAST THE END` among the rest.
- **The rack quotes the table rather than writing new words**, so the row, the plate and the card all
  say the same thing about an award - and it is painted when the visit opens and at every ending, so
  it is never one award behind the card that went up a moment before it.
- **An old or a newer save is read honestly.** An award this build has never heard of is counted out of
  the total rather than given a row it cannot print, and it still rides back out through the next write
  - a save is one document and this build is one page in its life.
- The arena is unchanged by any of it: the rack reads a list the ending had already written, and the
  reference run traces byte for byte the same game.

## 0.8.6 — 2026-10-10
There is a record of what you have flown now, and it writes itself.
- **`C` opens a fourth column in the codex: PAST RUNS.** One line per run, newest at the top, the last
  twenty kept: `SEED 41832` then `WISP · 12m04s · 18,300 · CLEARED`. The seed comes first because that
  is how a run is asked for again - put it in the address bar and the same arena walks out at you.
- **It remembers whether the run cleared the schedule**, not just how long it lasted: a fifteen-minute
  wreck and a fifteen-minute win are not the same memory, and the rack does not pretend they are.
- **Written by the ending, not by a key.** Nothing to press and nothing to keep: the row appears when a
  run stops, and a run that was won, handed back and finally buried keeps *one* row telling the truth
  about how it actually ended rather than two about the same run.
- **Remembered across visits**, like the purse and the codex, and in the order you flew them. The same
  seed twice is two runs and gets two rows; the twenty-first-oldest is the one that falls off the end.
- It is on the codex and not the hangar, and it is not a fifth screen on a fifth key: a row nobody can
  buy has no business among rows that can be, and "what this save has done" is the codex's subject.
- The arena is unchanged by its existence - every row is read off a run that has already stopped, and
  the reference run traces byte for byte the same game.

## 0.8.5 — 2026-10-10
There are awards now, and the game tells you the moment you win one.
- **Thirty-one of them, in four rows on the back of the hangar:** RUNS AND SCORE, FIGHTS, BUILDS AND
  SHIPS, DASHES, TIME AND PATIENCE. `FIRST BLOOD`, `FIRST BLOOD'S BLOOD`, `A THOUSAND FOLD`,
  `SCHEDULED`, `FLAWLESS`, `STREAKED`, `PATIENCE`, `BORN TO THE LANCE` - a name, one line about what
  it is made of, and what it pays.
- **Most are won in the middle of a run**, and you hear it: a plate falls in under the top of the
  window, the name in gold, what you did under it and what it paid beside it, and it fades on its
  own after three seconds. No panel to open, nothing to click, nothing that takes your hands off the
  ship. A run that wins four at once - a first win usually does - stacks them and says all four.
- **They pay stardust, once per save.** A hundred for the first boss, three hundred for outlasting
  the schedule, sixty for two hundred and fifty dashes, fifteen for a ship you have not flown before.
  The purse on the hangar now says `1,730 BANKED · +710 FROM AWARDS`, so you can see where the money
  came from.
- **Some are only true when a run stops**: that you won the schedule, that you flew a certain ship,
  that a fight beat you. Those are not announced, because there is no run left to announce them to -
  the ending's card says them instead, `AWARDS · THE HIBERNATOR · +300 STARDUST`.
- **Remembered across visits**, like the purse and the codex: an award is won once, and a second run
  that walks over the same line is not told twice. The title line says `AWARDS 7 OF 31` before you
  launch, and grows as you play.
- The arena is unchanged by their existence - every rule is read off the run's own tally after the
  step, and none of them feeds anything back into one.

## 0.8.4 — 2026-10-10
There is a codex now, and it fills itself in as you play.
- **`C` opens it**, from the title and from the death's card - the same two places the hangar lives,
  and one panel at a time: opening the codex closes the hangar and the other way round.
- **Thirty rows in three panels:** HOSTS - every body the arena sends, and every boss it schedules;
  CARD LINES - every card the table deals, in the card's own words; SYNERGIES - the cards that are
  not in any deck. A row is a name and one line about what the thing does: `SHIELDER - stands off and
  shields what stands near it`, `THE SENTINEL - turns, stops, and fires - and the way it stops is the
  tell`.
- **It remembers everything this save has met**, across visits: a body the moment a run has seen one
  arrive, a boss the moment you have stood in front of it - including the one that beat you - and a
  card the moment you have taken it. Nothing has to be found twice.
- **Undiscovered rows keep their place and give up their words**, so you can see how much of the
  arena you have not met and roughly where it sits: `UNKNOWN · NOT MET YET`, `NOT TAKEN YET`, `NOT
  FOUND YET`. The top of the panel says `MET 17 OF 30`, in the place the hangar prints its purse.
- **An ending tells you what you learned**: the card now says `· 15 NEW IN THE CODEX` when the run
  added rows, and the panel is already painted with them when you open it from that card.
- The game is unchanged by its existence - the codex is written when a run ends and never read back
  into one, so a run is not different because you have met things before.

## 0.8.3 — 2026-10-10
The hangar has something else to spend stardust on: permanent perks, bought a rank at a time.
- **Four perks, five ranks each, on a rising ladder.** `PLATING` is one more pip of hull per rank,
  `GLEANER` makes what a run leaves behind worth 10% more per rank, `REROLL` is one more time the
  table is dealt again, `BANISH` is one more card cut out of the run for good. The first rank of the
  cheapest is under two minutes of the arena; a whole ladder is an evening of it.
- **The keys after the ships' buy them:** `SHIFT + 6` through `SHIFT + 9`, in the hangar, where the
  price is on the glass like every other purchase. A plain 6-9 puts the hangar up instead, because a
  rank has nothing to *pick* - buy it once and it is on every run after.
- **A perk row says which rung the purse is on.** `RANK 1 OF 5 · +1 HULL PER RANK` and then what the
  next rung costs; a ladder walked out to the top keeps every word and stops asking for money.
- **The two racks are side by side now, and the panel is fitted to the window.** Nine rows in one
  column is taller than a short window is, and none of this screen scrolls, so the panel is measured
  and shrunk as one picture when it would not fit. Nothing is cut off at the bottom any more.
- Two of the plan's six candidate perks are deliberately not here: a starting shield (a pip you
  cannot spend, against hull you can) and a level of head start (a build somebody else played).

## 0.8.2 — 2026-10-10
The hangar has something to spend stardust on: four of the five ships now cost it.
- **Ships are bought, not just chosen.** The Wisp is free and always yours; the Bulwark costs 250
  stardust, the Volt 700, the Needle 1,300 and the Brood 2,200 - from about one run that went
  alright up to one run that beat the arena. What you buy is remembered, so the ships you paid for
  are waiting for you in the next visit too.
- **The rack says what it sells.** A ship you have not bought is dimmed and priced: `700 STARDUST
  · SHIFT + 3 BUYS IT`. Its hull, speed and dash stay printed, because those numbers are the reason
  anybody wants it.
- **SHIFT with the number buys it**, and only in the hangar, where the price is on the glass. A
  purse that is short is refused in silence and charged nothing; a ship you own is not for sale
  twice, and the free one never is.
- **A number for a ship you have not bought puts the hangar up** instead of doing nothing: the key
  that wants the ship is what takes you to the price of it. It works that way over your wreck as
  well; over the win it does nothing at all, because a number there means "fly this one, now" and
  that run is already flown.
- **One change worth saying out loud:** last release you could fly all five ships for nothing. Three
  of them are behind a price now. That is the plan's design arriving (PLAN 3.7), and it means the
  purse a run pays at last has something it is for - the next thing that will cost it is the
  permanent perks.

## 0.8.1 — 2026-10-10
A run pays stardust now, and there is a hangar to look at ships in.
- **Every run leaves something behind.** Stardust: 1 for each 100 of score, 100 for every fight
  the schedule sent that you brought down, and 500 for walking the whole schedule out. Both end
  cards say what the run paid and what your purse holds afterwards, and the purse is remembered
  between visits like the best score is. A run is paid once, whichever way it ended - including
  one you win, keep flying, and lose five minutes later.
- **H opens the hangar**: your purse, and the five ships with what each one actually is - hull,
  speed, how long its dash makes you wait, the gun it brings, and the Brood's free rank of
  Orbitals. Until now the five ships were one cramped line each on the title screen, and two
  ships could not be compared with each other at all.
- **A number key means the same thing everywhere.** Press 3 in the hangar, on the title or over
  your wreck and the next run flies the third ship; the answer is the line that names what you
  will fly. The death's card now has one of those lines, so pressing a number over a wreck is a
  key that answers instead of a key you have to trust.
- **The hangar keeps out of the way.** It goes over the title and over the death's card and over
  nothing else - not over a run in play, and not over the win, whose Space key means "keep flying
  this one" - and a click on it is never an accidental launch.

## 0.8.0 — 2026-10-10
The game remembers: one versioned save document, and the settings that live in it.
- **Your volume settings survive a reload.** `[ ]` and `- =` set the two buses, `M` shuts the
  master, and now where you left all three comes back next time you open the page. Until this
  release they lived for one visit and were forgotten by the refresh, because there was nowhere
  versioned to put them.
- **A game that comes back silent says so.** Come back to a tab you left muted and the mixer panel
  is up on the title screen saying MUTED — PRESS M TO HEAR IT AGAIN, instead of you standing in a
  quiet game wondering whether sound is broken. One line of consequence from remembering the mute:
  a remembered state nobody can see is a bug report.
- **One document, with a version on it.** Best score and settings live in one JSON document under
  `starfall.save`, with a schema naming every section and what kind of thing each field is. The
  best score keeps a mirror in the old plain key so the older releases on the menu still read it,
  and they get picked up from there the other way round too.
- **Nonsense in storage is a first visit, not a broken game.** Half-written JSON, somebody's own
  number typed into the console, a value of the wrong type: each field is checked on the way in
  and anything that fails is treated as never stored, so the game falls back to its shipped
  defaults and plays. The wreck is left where it is until the game has something of its own to
  remember — reading is never allowed to destroy — and a save that cannot be written at all (a
  private window, a full quota) is a run that simply is not remembered, not a run that ends badly.
- **A save from a newer build is left alone.** The menu serves every past version from one origin,
  so a document from the future is a real thing to find: this build reads the fields it knows and
  writes nothing at all, so playing an older release never trashes what a newer one saved.
- 25 new tests (1,368 in all) over the store itself and the three ways a browser can hand it
  something unexpected. The simulation is untouched: the same seed replays byte for byte.

## 0.7.4 — 2026-10-10
Two volume sliders, one mute above them, and a readout that says what the key you just pressed did.
- **The music and the sounds have their own sliders.** `[ ]` moves the music, `- =` the sounds — ten
  positions each, answered with a tick or a note and with the two rows painted on the glass for a
  moment and a half, because milestone 9 is where a settings page lives and a key that changes
  something invisible is a key that might not have been pressed. The top of either slider is
  exactly the mix the game shipped with, so a slider can only ever take loudness away: the
  headroom the effects are priced against and the ceiling the music is metered at stay measured.
- **A step is 2 dB and not a tenth of the gain.** Loudness is a ratio, so the slider is one: one
  exponential curve across a 20 dB span puts every press the same distance from the last, where a
  linear slider would spend half its presses on the loudest third of its own range. Zero is a hard
  zero — nothing on that bus — and a bus glides to wherever you put it over fifteen milliseconds,
  because a 2 dB jump under a pad that is mid-chord is a click out of the speakers.
- **A press is answered on the bus it changed.** The sounds slider ticks through the sounds bus —
  rising going up, falling coming down, the same two words every other tick in the interface is
  spoken in — and the music slider plays one note of the key through the music bus, so what you
  hear is the level you just set and not a beep about it. It is only played where there is music to
  sit under: on a death's card the bus is silent by choice and a note out of nowhere would be a
  lie. A slider already at the end of its travel is refused in silence and in ink, like every other
  refused press in the game.
- **The mute is still the one switch.** It hangs on the master above both buses, so it is the only
  value that goes quiet whatever is scheduled — music already queued half a second ahead, a slider
  at its top, all of it — and the music's muffle sits downstream of the music bus and is repriced
  by nothing. Mute also lights the readout now, and says MUTED while the master is shut, because
  that is the one thing a slider cannot describe.
- **The readout measures itself.** The mixer panel computes its whole layout in one function and is
  drawn over everything, cards included, and a test can ask whether the labels are out and the pips
  are in — which they were not when it was first written, arithmetic being the only thing that could
  have noticed. 1,343 tests, 21 of them new in `test/volume.test.mjs`, and the reference seed still
  traces byte for byte the same run: the sliders are a bus each and the simulation never learns.

## 0.7.3 — 2026-10-10
The music plays the run it is under: drums join at two minutes, a boss speeds the whole grid up, and one hull left strips it to a heartbeat.
- **Five patterns, and the run chooses.** The sequencer's layers became whole *patterns* — which lines play, how fast the grid runs, how the chord is voiced — and one is picked each frame out of what the world says about itself: the clock, whether a boss is standing in the arena, and how much hull the ship has got left. The title keeps its pad, a run drives on bass and arpeggio, and a run paused over its cards holds its music while you read.
- **Drums after 2:00.** A kick on the floor, a crack on the backbeat, a closed hat on the offbeats — all synthesis, the kick being a chip kick (one triangle falling through most of two octaves) and the snare a burst of the same noise buffer the explosions use, which is what stops a kit sounding like three beeps. Measured over a run: nothing beats before the threshold, and what arrives at two minutes is the kit and nothing else — the groove underneath voices exactly the notes it did before, 8.9 notes a second becoming 12.5.
- **A boss is faster and harsher, and it is the grid that speeds up.** Every part of the music, chord changes included, runs a third faster — a bar in 1.64 s instead of 2.18 — because a "faster pattern" that only hurries one layer is a stutter. The arpeggio fills its gaps in (11 notes a bar instead of 6), the bass goes to eighths, the pad's detune doubles and its chord gains the scale's second rubbing on the root: the sharpest rub A minor can ask for without leaving it. A fight measures 27.4 notes a second against 12.5, and the sequencer's own clock runs at 9.8 steps a second against 7.3.
- **One hull left strips it to nerves.** No groove, no kit, no arpeggio: a long low drone, one high note to a bar, and a heartbeat at about resting rate. It outranks a boss being in the arena on purpose — taking the groove away lands harder than adding to it — and the stripped pattern is thinner than the run it replaced, 5.1 notes a second. Heal and the fight comes straight back.
- **How loud the music may be is now measured.** It sits outside the voice budget on purpose, so `patternPeak` lays a pattern's bar out on its own grid, envelopes and all, and answers its loudest instant: title 0.18, run 0.36, driving 0.45, boss 0.50, last hull 0.33 — against a ceiling of 0.5 that a test refuses any pattern to pass, on a bus that halves it again before it meets the fight. The ledger now counts drum voices and the seconds spent in each pattern, so `tools/simulate.js --audio` prints a run's intensity curve: `run 2m02s, driving 3m05s, boss 4m54s`. 1322 tests, and the reference seed still traces byte for byte the same run — the music reads the simulation and never touches it.

## 0.7.2 — 2026-10-10
The interface answers you, a hit sounds like what you hit, and loot climbs as it comes in.
- **The interface makes a sound now.** Six ticks in `BALANCE.ui`: a ship picked, a run launched, a card taken, the table
  dealt again, a line cut out of the run for good, and a run's card landing — plus a short one for the mute switch coming
  back, because going quiet is already its own answer. These are the only sounds in the game the simulation did not ask
  for: a screen goes up on a frame and not on a step, so the presentation layers go straight to the synthesiser and the
  cue queue stays the only door the run has. Every tick answers a press that was *taken*, so a key the game refused stays
  silent and the sound never lies about what a key did — a reroll you have no asks left for is silent, a reroll you can
  afford goes down like the cards going away.
- **A hit is the body's own note.** Twice the radius, an octave down: a swarmling takes a shot at 617 Hz, a drifter at
  288, a tank at 166, a boss's framework at the floor of the band, and a body standing outside the crowd's sizes still
  makes a tick and not a whistle or a thud. Before this the whole crowd shared one 300–360 Hz click, so a sky full of
  bodies hitting was one held tone no matter what was hitting.
- **A shard pickup rises with the streak.** Half of a live run's loot lands inside 0.08 s of the last piece, so each
  shard inside a 0.15 s window lifts the note one semitone, up to one octave, and the note comes home when the loot
  stops: one kill's handful is a little run up the scale and a stroll between kills is the plain note again. The streak
  is timed and not counted — a counter would sit at the top of its range by the second minute and stop saying anything —
  and the ping's old 270 Hz of jitter, which was bigger than the entire climb, is 12 Hz now so what you hear is the
  climb. Measured over six bot runs: three pickups in ten land on the plain note and an eighth reach the top.
- **None of it can move a run.** Each of the three keeps exactly the one random draw it used to, and the reference seed
  traces byte for byte the same trace as before the session. 1314 tests, 22 of them new: `test/pitch.test.mjs` owns the
  two pitch stories at the cue queue — nine bodies, nine notes, an octave of ceiling, a row that goes cold — and
  `test/ui-sound.test.mjs` walks the whole interface once and reads back the note every press answered with, which the
  fake audio device can now see because it logs a voice's pitch.

## 0.7.1 — 2026-10-10
The game has a body. Every explosion is noise as well as a note now, and being hurt puts a blanket over the music.
- **A noise buffer, which the game never had.** The plan asked for "oscillators, noise buffers, and envelopes" and until
  now there were only oscillators — every explosion a sawtooth sliding down, which is a passable thing falling over and
  no imitation at all of air. There is one shared two-second buffer of grain now, and a voice that plays a slice of it
  through a low-pass swept while it fades: closing, a crack settles into a rumble; the other way up, it is air going past.
- **Small, medium and large.** Every body that comes apart gets a crump under its note, priced off the same number as the
  note itself, so a kind that arrives in twenties is quiet twice over and a crowd stays a sound instead of a wall. A
  bomber's blast gets the medium one; a boss's framework coming down and your own ship coming apart get the long ones —
  thirteen tenths of a second closing to the bottom of the band. The **dash whooshes** now, the only sweep that opens.
- **Being hurt pulls the music behind a wall.** The low-pass on the music's bus is slammed down to 320 Hz and let back up
  over three quarters of a second: the arpeggio and the top of the pad disappear and the bass is left holding the drive,
  which is a flinch rather than a mud. It is one filter on the bus and not a note, so it reaches the half-second of music
  that was already scheduled on its way — the plan's "low-pass sweep over the music", at last.
- **Measured, not hoped for.** A hiss is priced on the voice budget like any other voice and is always quieter than the tone
  it lies under, so in a crowded frame the note survives and the crump is what gets turned away: four three-minute runs ask
  for a sixth more voices than they used to, lose three fifths of the difference, and gain 5% more sound on a peak that did
  not move at all. The grain is drawn from outside the seeded stream — the same seed traced with the sound on is byte for
  byte the same trace with it off, and a test owns that now — and `tools/simulate.js --audio` prints what the mix made of a
  run. 1292 tests.

## 0.7.0 — 2026-10-10
The game has music. Milestone 7 opens, and the arena is no longer silent between the sound effects.
- **A generated score, not a song.** A step sequencer runs on a sixteenth-note grid at 110 BPM in A natural minor —
  Am F C G, one chord to a bar, four bars to a loop — with three synthesised layers over it: a slow detuned pad, a
  sawtooth bass that walks to the fifth and the octave, and a square-wave arpeggio two octaves up. The title screen
  breathes with the pad alone; a run gets the bass and the arpeggio on top; a run paused for its cards keeps its music;
  the win's hush and the death's card go silent and stay silent, because those moments belong to what the run just did.
- **It keeps time like a real sequencer.** Notes are queued half a second ahead on the audio clock, so a late frame
  never stutters the tune, and a clock that jumps — a backgrounded tab, a card left up for a minute — starts again
  from the top of the progression instead of dumping the missed past on the present at once.
- **Two buses under the compressor.** Sound effects and music now each have a bus of their own, so the score sits at a
  fixed level under the fight and can be balanced against it — or muted and slid, when settings come — without
  repricing a single sound effect. M is still one key for everything, and the master compressor still catches every
  transient that lands on a full mix.
- Nothing else moved: the simulation never learns music exists, the reference run's trace is byte for byte what it
  was, and a full ten-minute headless game plays out clean with the sequencer wound on every frame. 1282 tests.

## 0.6.12 — 2026-10-10
Endless keeps climbing. A run that went past its own win is no longer fought by the crowd it had already beaten.
- **A second clock.** Every ceiling the schedule spends in its first three minutes — a body's hull, its speed, the size
  of the crowd, how many bodies may stand at once — is behind the run now. From the moment the arena is handed back a
  slower clock starts counting, and it never stops: hull and the crowd's budget grow for as long as the run does, which
  is what ends it, while speed stops where the fastest body in the game has outrun what a ship can be asked to dodge and
  the count of bodies stops where the frame budget says to stop. `ENDLESS +7m` reads beside the clock, and the card that
  finally says where it ended says `ENDLESS FOR 7m12s`.
- **It ends, measured.** `node tools/endless-gauge.js` prints the curve out of the game's own functions and then plays a
  build into it and waits. Twenty runs of a build with every upgrade line maxed all went down, between 14 and 33 minutes
  past the win and a median of 22m, nearly every one with the crowd standing at the wall — the bodies outlasting the gun,
  which is the whole point of the hull row. A build kept two ranks deep, nearer what a real run has earned by the last
  fight, goes under in 6 to 16. A run the watch stopped early is no longer counted as one that ended, so the check cannot
  report a tidy median for a curve that buries nothing.
- **Nothing moved for a run that has not won.** Every growth is exactly zero until a run is handed its arena back, and the
  reference run's trace is byte for byte what it was: 1276 tests, and the same 10m fingerprint as session 66.

## 0.6.11 — 2026-10-09
A won run can keep flying, the room only shakes for the things that are worth it, and the last screen cannot be clicked away.
- **Endless.** The win's card is a door *into* the run and not only out of it. Press the launch key over ARENA CLEARED and
  the arena is handed back to the run that won it — the score it won, the hull it had left, the level it climbed to, the
  build it was built out of, every fight it buried still buried — and it goes on flying with the schedule spent, so what
  comes out of the dark from there is the wave director and never the same boss twice. `ENDLESS` sits next to the clock.
  R asks for a new run instead, and a number takes another ship and begins one, in one press. Nothing about the win is
  reset, because nothing was taken away: `winRun` stopped this exact world and this starts that one again.
- **The window stopped shaking all the time.** A ten-minute run used to spend 30% of its frames with the room moving and
  19% of them visibly rolling, and the crowd was shaking the window harder than a boss was — 1.73 px of trauma among the
  crowd against 0.9 px through a whole fight. Now the routine half of a run sits still for 99% of its frames: kills, the
  player's own guns, dashes and upgrade procs say what they used to say with hit-stop, rings, sparks and a voice, and the
  window is kept for what it was always for. Being hit still lands (a third of what it was, and less than a boss
  arriving), a boss fight still rolls 8% of its frames, and the loudest thing in the game is still a run coming apart.
- **Five seconds that belong to the ending.** "I finished the last boss, clicked, and the final screen was gone." Every
  door out of the win's card is shut for five seconds after the run ends — the launch key, a click, a number, R — and the
  card is up and readable through all of it. The line saying *press space to keep flying* now arrives when the keys start
  doing it rather than when the card does.
- **Measured, not felt.** `node tools/shake-meter.js` plays a run and reports how much the window moved: the share of
  frames it sat still, the share it was visibly rolling, a percentile spread and px·s of travel, crowd apart from boss,
  and the busiest minute. `test/shake-policy.test.mjs` walks the balance table and refuses any new shake outside a boss,
  a hit on the ship and the wreck, refuses any `shakeIt` that invents its own number, and re-measures a played run — and
  the release script runs the meter, so the rule cannot quietly rot. The whole suite is 1260 tests, and every fingerprint
  of the reference run is unchanged: nothing in the simulation ever read trauma back.

## 0.6.10 — 2026-10-09
The run can be won. Bring down the last fight on the schedule with the ship still flying and the arena stops: ARENA CLEARED.
- **A second ending, and not a gold-painted death.** A win freezes the arena exactly where a death does, so nothing still
  turning in the room can take a hull off a ship that has already finished — a blade mid-sweep, a drifter standing on the
  wreck. And a run that loses its last hull in the same second the Eclipse does is a wreck and not a win: the pretty name
  has to be earned standing up.
- **The hush.** The card does not arrive on the frame the fight comes down. The arena holds still for a second and a half
  — the going-down chord, the wreck, the night letting go of the room — and then the card lands on the tail of it, which
  is also the moment the run will take a key again. One number runs both, so the card and the key cannot come apart.
- **What the card says.** The score, the best, the level, the kills and shards, and the clock it took: `CLEARED IN 15m04s`.
  Below that, the three fights the schedule actually sent — THE WARDEN · THE HIVE · THE ECLIPSE — read out of the schedule
  itself, so the card can never advertise a fight the game does not field. Mint and not pink: the arena's whole colour
  language says warm is what is trying to kill you, and mint is what paid you.
- **The dark gives the room back over an ending.** The night the Eclipse brings used to only walk away while a run was
  still flying; now the sun coming down is the last thing that fight does, and the room brightens under the arriving card
  whether the run is won or lost. That is the reward the row always promised and never paid.
- **Everything that counts a run can tell the three endings apart now** — the headless simulation prints WON, the balance
  report separates a win from a survival from a run cut short, the tally writes down that the run was won and when, the
  agent bridge answers `won` — and 24 new tests hold the ending: that the schedule's last fight wins it and an earlier
  one does not, that a wreck outranks a win, that the hush cannot be pressed through, that the card says what the run was,
  and that a won run can be won again. The whole suite is 1224 tests, and every fingerprint of the reference run is
  unchanged.
