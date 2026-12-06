/**
 * The game can write down a person's own hands.
 *
 * `src/input/tape.js` is the recorder that lives inside the game: it counts the frames the page paints, writes
 * down what each one cost, and stamps every key and mouse event with the frame it arrived on - so a run flown
 * in a browser can be saved out and flown back here, which is what PLAN wanted when it asked for "a real
 * player's hands, saved out of a browser and flown against the bot's on the same seed".
 *
 * This file holds the claim that makes that worth having: **a tape written by the game replays exactly.** The
 * harness boots the same `main.js` a browser does, so recording here and replaying here is the same round trip
 * a browser's recording takes on its way to `tools/replay.js --play` - only faster, and with the browser's
 * own version of the proof next door in `.scratch/recorder-probe.mjs` (2026-07-09: a real page, real keys,
 * `STARFALL.recorder.save()`, and the file replayed headless at every checkpoint).
 *
 * One boot per process, like every harness file.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { bootGame } from '../tools/headless/harness.js';
import { playTape, TAPE_VERSION } from '../tools/headless/record.js';
import { STATE } from '../src/game/state.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SEED = 20261006;

const game = await bootGame({ root: ROOT, seed: SEED, dpr: 1 });
const recorder = game.recorder;

/**
 * Fly a short run through the game's own recorder: launch with a mouse press the way the title is answered,
 * hold a key or two, move the pointer, and stop.
 *
 * `aim` is where the pointer wanders; whole numbers keep the tape in the kind of coordinates a browser could
 * have produced, and a fractional one is what the tools' bot writes, which the recorder is expected to notice.
 */
function recordRun(aim, frames = 160) {
  const began = game.frame;
  recorder.start();
  game.step();                                     // the baseline frame, which steps nothing
  game.pressMouse(640, 240);                       // the launch, answered by the title like any press
  game.moveMouse(aim[0], aim[1]);
  game.key('KeyW', true);
  for (let i = 0; i < frames; i++) {
    if (i % 6 === 0) game.moveMouse(aim[0] + (i % 48), aim[1] - (i % 32));
    if (i === 40) game.key('KeyD', true);
    if (i === 90) game.key('KeyD', false);
    if (i === 110) game.key('KeyS', true);
    game.step();
  }
  game.key('KeyW', false);
  return Object.assign(recorder.stop(), { framesStepped: game.frame - began });
}

test('the game writes a tape in the format the tools read', async () => {
  await game.resetToTitle(SEED);
  const out = recordRun([640, 300]);
  const tape = out.tape;

  assert.equal(tape.version, TAPE_VERSION,
    'the recorder and the readers fell out of step about the format');
  assert.equal(tape.seed, SEED);
  assert.equal(tape.frames, out.framesStepped, 'the tape lost or invented frames');
  assert.equal(tape.times.length, tape.frames, 'every frame should have a length written down');
  assert.equal(tape.times[0], 0, 'the first frame of a tape has to be the baseline a replay starts on');
  assert.equal(tape.writtenBy, 'the game itself');
  assert.deepEqual(tape.checks, [], 'a browser cannot compute a checkpoint; the tools stamp them afterwards');

  const types = new Set(tape.events.map((e) => e.type));
  assert.ok(types.has('mousedown'), 'the launch press should be in the tape');
  assert.ok(types.has('keydown'), 'the keys should be in the tape');
  assert.ok(types.has('mousemove'), 'the aim should be in the tape');

  // Every stamp is a frame the recorder counted, and the frames are in order.
  let last = -1;
  for (const event of tape.events) {
    assert.ok(event.f >= 0 && event.f <= tape.frames, 'an event landed outside the recording: ' + event.f);
    assert.ok(event.f >= last, 'events have to be in frame order for a reader to walk them');
    last = event.f;
  }
  assert.ok(tape.end.seconds > 0, 'the run should have advanced some game time');
});

test('a tape written by the game replays exactly', async () => {
  await game.resetToTitle(SEED);
  const tape = recordRun([640, 300]).tape;
  assert.ok(tape.events.length > 20, 'a tape of two events would prove nothing: ' + tape.events.length);

  await game.resetToTitle(tape.seed);
  const out = playTape(game, tape);
  assert.equal(out.firstDivergence, null,
    'the game recorded something it could not play back: ' + JSON.stringify(out.firstDivergence));
  assert.equal(out.frames, tape.frames, 'the replay did not run the recorded number of frames');
  assert.equal(out.end.state, STATE.PLAY, 'the replay should still be flying the run, like the recording was');
  assert.equal(out.end.score, tape.end.score);
  assert.equal(out.end.kills, tape.end.kills);
  assert.equal(out.end.level, tape.end.level);
});

test('a pointer the browser could not have held is labelled as such', async () => {
  await game.resetToTitle(SEED);
  const whole = recordRun([640, 300]).tape;
  assert.equal(whole.pointer, 'rounded', 'whole-pixel aims were not labelled the way a browser aims');

  await game.resetToTitle(SEED);
  const fine = recordRun([640.91, 300.28]).tape;
  assert.equal(fine.pointer, 'exact', 'a sub-pixel aim was labelled as if a browser could deliver one');
});

test('a recording has to start where a replay starts: the title', async () => {
  await game.resetToTitle(SEED);
  recorder.start();
  game.step();
  game.pressMouse(640, 240);                  // the launch, and the run is away
  game.step();
  assert.equal(game.world.state, STATE.PLAY, 'the launch should have put the run in play');

  const out = recorder.stop();
  assert.equal(out.tape.end.died, false, 'the run was still flying, and the tape should say so');
  assert.throws(() => recorder.start(), /title screen/, 'starting mid-run was allowed');
  assert.equal(recorder.recording, false, 'a start that was refused must not leave a recording running');
});

test('saving hands the text back when there is no browser to download it', async () => {
  await game.resetToTitle(SEED);
  recordRun([640, 300]);
  const file = recorder.save();
  assert.equal(file.saved, false, 'the stub grew a download, and this test needs re-reading');
  assert.match(file.name, /^starfall-\d+-\d+f\.json$/);
  const read = JSON.parse(file.text);
  assert.equal(read.seed, SEED);
  assert.ok(read.frames > 0, 'the saved tape is empty');
  // The tape stays in hand until the next recording, so a page can save it twice or print it instead.
  assert.equal(recorder.text().text, file.text, 'the recorder forgot the tape it had just written');
});

test.after(() => game.stop());
