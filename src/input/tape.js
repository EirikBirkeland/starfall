/**
 * Recording a run's hands from inside the game.
 *
 * The headless tools have always been able to write a tape (`tools/headless/record.js` stamps every event the
 * harness is handed with the frame it arrived on), but that only ever records what a *tool* did. This is the
 * other half: a person plays in a browser, and their keys and their mouse go into a file that the tools can
 * fly - which is the raw material PLAN asked for when it wanted "a real player's hands, saved out of a
 * browser and flown against the bot's on the same seed".
 *
 * Three things make a browser recording mean something, and all three are format, not code:
 *
 *   it starts on the title screen, not mid-run. A tape is replayed by booting a seed and handing it the frames
 *     in order, so the recording's frame 0 has to be the same kind of frame: a fresh page's first frame,
 *     which steps nothing and only establishes the clock (`core/clock.js`). `start` therefore insists on the
 *     title, and `main.js` reloads the step clock as it does, so the first frame it writes down is a baseline
 *     with no time in it - which is exactly what a replay's first frame will be.
 *
 *   it writes down what every frame cost (`times`). A browser's frames are not 16.7 ms, they are whatever the
 *     display gave, and a frame's length is what decides how many whole simulation steps it buys - so a tape
 *     that says only "frame 3,118" cannot be honoured by a second machine. Version 2 of the format carries
 *     the frame times for precisely this, and both readers spend them (`playTape`, and `viewer/view.js`).
 *     Measured, and worth believing: three milliseconds a frame of wander puts a recorded hand out of
 *     register with its own reactions, and a run that lasted a minute is over in twelve seconds
 *     (`tools/retime.js`, 2026-07-09).
 *
 *   it says which hands it could see. Keys and the mouse are in the tape. A thumb on the glass, a gamepad
 *     stick, and a pad button are not, and a tape that quietly left them out would be a tape that lies, so
 *     `stop` puts a warning on the tape when the run used either (`stats().thumbUsed`, `stats().pad`).
 *     The mouse arrives in whole CSS pixels because that is the finest a browser can say, which is also the
 *     one kind of pointer a browser can be handed back - see harness.js `roundPointer`. The tape labels
 *     itself accordingly, by measuring what it recorded rather than by being told.
 *
 * It is a developer's door and not a player's: nothing in the game's own controls starts or stops it, and
 * `STARFALL.recorder` is where it lives. A recording is also independent of the tools' recorder on purpose -
 * the same format, written from the other side of the window.
 */

import { STATE } from '../game/state.js';

/** The format version this writes. Held equal to `tools/headless/record.js` by test/tape-recorder.test.mjs. */
export const TAPE_VERSION = 2;

/** The nominal frame a tape is spoken of by, when it has no frame times of its own. Version 2 tapes do. */
const NOMINAL_FRAME_MS = 1000 / 60;

/** The fields each kind of hand carries, and nothing else - a tape is JSON and a live event is not. */
function handOf(type, event, now) {
  if (type === 'keydown' || type === 'keyup') return { f: now, type: type, code: event.code, key: event.key };
  if (type === 'mousemove') return { f: now, type: type, clientX: event.clientX, clientY: event.clientY };
  if (type === 'mousedown' || type === 'mouseup' || type === 'click') {
    return { f: now, type: type, clientX: event.clientX, clientY: event.clientY, button: event.button || 0 };
  }
  return null;
}

/**
 * `start`/`stop` around a recording, `frame` fed by the game's own frame function, and a tape out of `stop`.
 *
 * `deps` is what the recorder needs from `main.js`: the world (for the state and the seed), `stats()` (for the
 * ship, gun, rule and the hands it cannot see), and the window to listen on.
 */
export function createRecorder(deps) {
  const world = deps.world;
  const stats = deps.stats;
  const win = deps.window;

  let recording = false;
  let frames = 0;
  let times = [];
  let events = [];
  let sawTouch = false;
  let last = null;            // the tape `stop` produced, which is what `text` and `save` hand out

  function note(type, event) {
    if (!recording) return;
    if (/^touch/.test(type)) { sawTouch = true; return; }
    const hand = handOf(type, event, frames);
    if (hand !== null) events.push(hand);
  }

  // The kinds of hand a tape can hold, and the ones it can only notice. The type comes from the listener and
  // not from the event, because that is how this game's events arrive when a tool hands them over
  // (harness.js `fire(type, event)`); a browser's events carry it too, so reading it off the listener is the
  // only version that is true in both places.
  const HANDS = ['keydown', 'keyup', 'mousedown', 'mouseup', 'mousemove',
    'touchstart', 'touchmove', 'touchend'];
  let attached = [];

  function attach() {
    attached = HANDS.map(function (type) {
      const handler = function (event) { note(type, event); };
      win.addEventListener(type, handler, true);
      return [type, handler];
    });
  }

  function detach() {
    for (const [type, handler] of attached) win.removeEventListener(type, handler, true);
    attached = [];
  }

  /**
   * Begin recording. Only from the title, and only once: the frame a replay starts on is a fresh page's first
   * frame, and nothing recorded from a world that is already three minutes old can be met by one.
   */
  function start() {
    if (recording) throw new Error('a recording is already running');
    if (world.state !== STATE.START) {
      throw new Error('a tape has to start on the title screen, where the run has not begun yet');
    }
    recording = true;
    frames = 0;
    times = [];
    events = [];
    sawTouch = false;
    attach();
    // The game reloads its step clock here (main.js), so the first frame this recording writes down is a
    // baseline with no time in it - which is exactly what a replay's first frame will be.
    if (deps.started) deps.started();
    return true;
  }

  /** One painted frame, from the game's frame function: its length is what a replay has to spend. */
  function frame(dtSeconds) {
    if (!recording) return;
    frames++;
    times.push(dtSeconds * 1000);
  }

  /** What the tape says about the pointer it saw, measured rather than assumed. */
  function pointerMode() {
    for (const event of events) {
      if (typeof event.clientX !== 'number') continue;
      if (event.clientX % 1 !== 0 || event.clientY % 1 !== 0) return 'exact';
    }
    return 'rounded';
  }

  /**
   * Stop, and hand back the tape with the warnings it earned. The run does not have to be over: a tape is a
   * recording, and a half-minute of one is worth having.
   */
  function stop() {
    if (!recording) throw new Error('nothing is being recorded');
    detach();
    recording = false;

    const said = stats();
    const warnings = [];
    if (sawTouch) warnings.push('a thumb was on the glass during this recording, and touch is not in the tape');
    if (said.pad) warnings.push('a gamepad was plugged in during this recording, and its sticks and buttons are not in the tape');
    if (said.thumbUsed) warnings.push('the thumb control was used during this recording, and it is not in the tape');

    const tape = {
      version: TAPE_VERSION,
      seed: world.seed,
      ship: said.ship, weapon: said.weapon, challenge: said.challenge || undefined,
      frameMs: NOMINAL_FRAME_MS,
      times: times,
      frames: frames,
      events: events,
      // No checkpoints: the digest lives in the tools (tools/headless/digest.js), and a browser does not
      // carry it. `tools/retime.js --stamp` puts them in on the way back, and then every reader can be held
      // to the run frame for frame.
      checks: [],
      pointer: pointerMode(),
      end: {
        score: said.score, level: said.level, kills: said.kills,
        died: world.state === STATE.OVER, won: world.state === STATE.WON,
        seconds: world.elapsed,
      },
      writtenBy: 'the game itself',
    };
    return { tape: tape, warnings: warnings };
  }

  /** The tape as one line of JSON, filename included, for a page that wants to write it somewhere else. */
  function text() {
    if (last === null) throw new Error('nothing has been recorded yet - `stop` writes the tape');
    const name = 'starfall-' + last.seed + '-' + last.frames + 'f.json';
    return { name: name, text: JSON.stringify(last) };
  }

  /**
   * Hand the tape to the browser as a file. Where there is no browser to do that - the headless harness has no
   * object URLs and no body to click a link in - it says so and hands the text back instead, which is the
   * same information wearing different shoes.
   */
  function save() {
    const out = text();
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function'
      || typeof Blob === 'undefined' || typeof document === 'undefined' || !document.body) {
      return { saved: false, name: out.name, text: out.text };
    }
    try {
      const url = URL.createObjectURL(new Blob([out.text], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = out.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      return { saved: true, name: out.name, bytes: out.text.length };
    } catch (err) {
      return { saved: false, name: out.name, text: out.text, why: err.message };
    }
  }

  const wrapped = {
    start: start,
    frame: frame,
    /** Stop, remember the tape for `text`/`save`, and report the tape and its warnings. */
    stop: function () {
      const out = stop();
      last = out.tape;
      return out;
    },
    text: text,
    save: save,
    get recording() { return recording; },
    /** What a page would want to show while a recording runs: how far it is, and what it has caught. */
    info: function () { return { recording: recording, frames: frames, events: events.length }; },
  };
  return wrapped;
}
