/**
 * The tape viewer's driver.
 *
 * What this page is: a seed and a tape, stepped one frame at a time, painted by the real game. It is the
 * **prove** model PLAN chose for a viewer ("a playhead that can only move forward is a video and not a
 * viewer"), and it is only possible because of the door session 233 put in main.js: `STARFALL.stepAt(ms)`
 * lets a caller hand the game a frame whose timestamp the caller chose, so the page can be stepped at a
 * playhead's pace instead of a display's - and because a tape (`tools/headless/record.js`) is nothing but
 * key presses and pointer moves stamped with the frame they landed on, there is no bot here, no policy, and
 * no dice: the hands are in the file.
 *
 * Three things make this more than a slow-motion replay:
 *
 *  - the frame is painted by the same `index.html` a player plays, in an iframe at the 1280x720 layout the
 *    headless tools use, and scaled to fit this window rather than re-laid out: a tape's pointer
 *    coordinates mean something in that layout, and a viewer that resized the game would be asking a
 *    different question than the one the tape answered;
 *  - the tape's own checkpoints are recomputed with the same digest the tools wrote them with
 *    (`tools/headless/digest.js`), so the page can say *this frame is the frame that happened* rather than
 *    merely show a run that looks right;
 *  - and going backwards is honest about its cost: there is no rewind in a simulation that only steps
 *    forward, so rewinding re-mounts the game and re-steps from the launch. The status line says what that
 *    took.
 */

import { fingerprint } from '../tools/headless/digest.js';

const el = {
  stage: document.getElementById('stage'),
  stageWrap: document.getElementById('stageWrap'),
  restart: document.getElementById('restart'),
  back: document.getElementById('back'),
  play: document.getElementById('play'),
  fore: document.getElementById('fore'),
  speed: document.getElementById('speed'),
  seek: document.getElementById('seek'),
  marks: document.getElementById('marks'),
  file: document.getElementById('file'),
  drop: document.getElementById('drop'),
  verdict: document.getElementById('verdict'),
  frame: document.getElementById('rFrame'),
  time: document.getElementById('rTime'),
  score: document.getElementById('rScore'),
  level: document.getElementById('rLevel'),
  kills: document.getElementById('rKills'),
  hull: document.getElementById('rHull'),
  crowd: document.getElementById('rCrowd'),
  state: document.getElementById('rState'),
  pointer: document.getElementById('rPointer'),
  digest: document.getElementById('rDigest'),
  status: document.getElementById('rStatus'),
};

/** The layout every headless tool flies at (tools/headless/harness.js), and what a tape's pointer means. */
const STAGE_W = 1280;
const STAGE_H = 720;
/** Frames stepped between one paint and the next while seeking, so a long rewind keeps the page alive. */
const SEEK_CHUNK = 24;

let tape = null;
let game = null;            // the iframe's window.STARFALL
let frame = 0;              // frames of the tape the mounted page has run
let eventAt = 0;            // cursor into tape.events, which are in frame order
let checkAt = 0;            // cursor into tape.checks, same
let checked = 0;
let matched = 0;
let divergence = null;
let playing = false;
let busy = false;           // a rewind or a long seek is in progress
let raf = 0;
let atLeft = false;         // a tape's `at` still owes the world one assignment
let clockMs = 0;            // the playhead's own timeline; a mirror of what the headless clock accumulates
let aims = { aims: 0, fractional: 0, mode: 'exact' };

/**
 * How much of this tape's aim a browser can even be handed. A browser rounds a mouse event to whole CSS
 * pixels - measured under Chromium on 2026-07-09: a `MouseEvent` built with `clientX: 640.9` arrives at the
 * listener as `640`, while a `PointerEvent` built the same way arrives as `640.9`, and this game reads mouse
 * events (src/input/mouse.js). A bot aims at a point it computed rather than at a pixel a hand could have
 * rested on, so a default tape is finer than the browser it is being replayed in and the run parts company
 * with the recording at the first frame where that pixel matters. A tape recorded with
 * `tools/replay.js --round-pointer` has no such aims, and is the thing this page can prove outright.
 */
function surveyAims(t) {
  let count = 0;
  let fractional = 0;
  for (const event of t.events) {
    if (typeof event.clientX !== 'number') continue;
    count++;
    if (event.clientX % 1 !== 0 || event.clientY % 1 !== 0) fractional++;
  }
  return { aims: count, fractional: fractional, mode: t.pointer === 'rounded' ? 'rounded' : 'exact' };
}

const words = (id) => ({ restart: el.restart, back: el.back, play: el.play, fore: el.fore })[id];

function status(text) { el.status.textContent = text; }

function say(text, klass) {
  el.verdict.textContent = text;
  el.verdict.className = klass;
}

/**
 * Put a fresh game in the frame and hand it the tape's machine half: the seed the address bar asked for,
 * then the ship, gun and rule the recording was made under, which were choices made *before* the launch and
 * so are not events in the tape (tools/headless/record.js says why). Then the playhead takes the clock and
 * the tape's first frame runs, which is a baseline frame that steps nothing - exactly what a fresh harness
 * run's first frame is, and the reason the numbers below line up with a tape's checkpoints.
 */
async function mount() {
  stopPlaying();
  const url = new URL('../index.html', window.location.href);
  url.searchParams.set('seed', String(tape.seed));
  const stage = document.createElement('iframe');
  stage.id = 'stage';
  stage.width = STAGE_W;
  stage.height = STAGE_H;
  stage.title = 'the run being watched';
  stage.src = url.href;          // set before it goes in the document, so the load below cannot be missed
  el.stage.replaceWith(stage);
  el.stage = stage;
  fit();

  await new Promise((done) => { stage.addEventListener('load', done, { once: true }); });
  const win = stage.contentWindow;
  game = await waitFor(() => win.STARFALL, 'the game in the frame never came up');

  if (tape.ship != null) game.chooseShip(tape.ship);
  if (tape.weapon != null) game.chooseWeapon(tape.weapon);
  if (tape.challenge != null) game.chooseChallenge(tape.challenge);

  frame = 0;
  clockMs = 0;
  eventAt = 0;
  checkAt = 0;
  checked = 0;
  matched = 0;
  divergence = null;
  atLeft = tape.at != null;

  game.resetClock();
  runOne();                                   // the baseline frame, which takes the clock in hand
}

/** Wait for the game inside the frame to exist. Polls on rAF because nothing else announces it. */
async function waitFor(ask, complaint) {
  for (let tries = 0; tries < 600; tries++) {
    const found = ask();
    if (found) return found;
    await new Promise((done) => requestAnimationFrame(done));
  }
  throw new Error(complaint);
}

/**
 * Hand over one recorded event as the real event it was. A tape stores what `fire` was given
 * (harness.js `plainForReplay`), which is the plain data of a browser event minus its functions, so this
 * is the place that puts the class back on.
 */
function handOver(event) {
  const win = el.stage.contentWindow;
  const base = { bubbles: true, cancelable: true };
  let real;
  if (event.type === 'keydown' || event.type === 'keyup') {
    real = new win.KeyboardEvent(event.type, Object.assign(base, { code: event.code, key: event.key }));
  } else if (event.type === 'mousemove') {
    real = new win.MouseEvent(event.type, Object.assign(base, { clientX: event.clientX, clientY: event.clientY }));
  } else if (event.type === 'mousedown' || event.type === 'mouseup' || event.type === 'click') {
    real = new win.MouseEvent(event.type, Object.assign(base, {
      clientX: event.clientX, clientY: event.clientY, button: event.button || 0,
    }));
  } else {
    throw new Error('this viewer does not know how to hand over a "' + event.type + '" event');
  }
  win.dispatchEvent(real);
}

/** The tape's frame counter, in seconds, for the read-out. Frame 1 is the launch's own frame zero. */
function frameSeconds(f) { return (f * tape.frameMs) / 1000; }

/**
 * What one frame of the tape cost the machine that recorded it. A version 1 tape says every frame was
 * `frameMs`; a version 2 tape may carry its display's own times, and then the playhead has to spend them,
 * because a frame's length is what decides how many whole simulation steps it carries.
 */
function frameTime(i) {
  return Array.isArray(tape.times) && typeof tape.times[i] === 'number' ? tape.times[i] : tape.frameMs;
}

/**
 * Run exactly one frame of the tape: everything that was pressed on it, then the frame itself, then the
 * checkpoint it names - in that order, which is the order `playTape` uses, and the order is not free: a
 * press handed over after the step would move the run by a frame the recording never had.
 */
function runOne() {
  while (eventAt < tape.events.length && tape.events[eventAt].f <= frame) handOver(tape.events[eventAt++]);
  // The timeline is accumulated and not multiplied for the same reason the headless clock is: a tape may say
  // its frames were different lengths. And `(frame + 1)` matters on a tape that has no times of its own:
  // a clock treats a timestamp of 0 as "no frame has ever arrived" (core/clock.js tests `!last`), so a
  // timeline that starts at 0 spends *two* baseline frames and lands every input a frame early.
  clockMs += frameTime(frame);
  game.stepAt(clockMs);
  frame++;
  // "Start the run already N seconds in" is a mutation of the world rather than of the input, and the
  // tape says the tool applied it on the first frame (record.js). Same frame, same world.
  if (atLeft) { game.world.elapsed = tape.at; atLeft = false; }
  while (checkAt < tape.checks.length && tape.checks[checkAt].f === frame) {
    const want = tape.checks[checkAt++].h;
    const got = fingerprint(game);
    checked++;
    if (want === got) matched++;
    else if (divergence === null) divergence = { f: frame, expected: want, got: got };
  }
}

/** Step forward to `target`, yielding to the browser every chunk so a long walk stays interruptible. */
async function stepTo(target, quietly) {
  const from = frame;
  if (target <= from) return;
  if (!quietly) status('stepping to frame ' + target + '...');
  const began = performance.now();
  while (frame < target) {
    const until = Math.min(target, frame + SEEK_CHUNK);
    while (frame < until) runOne();
    if (frame < target) {
      await new Promise((done) => requestAnimationFrame(done));
      if (tape !== null && !playing) readOut();      // keep the read-out honest while it walks
    }
  }
  if (!quietly) {
    const ms = performance.now() - began;
    status((frame - from) + ' frames in ' + (ms / 1000).toFixed(1) + 's'
      + '  (' + Math.round(((frame - from) / ms) * 1000) + ' frames/s)');
  }
}

/** Get to `target` however it takes: forward is walking, backwards is a new game and the whole walk. */
async function goTo(target, quietly) {
  if (!tape || busy) return;
  // A playhead cannot stand outside the tape, and a control that was dragged past either end should land at
  // the end rather than step nothing forever.
  target = Math.max(0, Math.min(Math.round(target), tape.frames));
  busy = true;
  try {
    if (target < frame) {
      if (!quietly) status('rewinding: re-stepping from the launch...');
      await mount();
    }
    await stepTo(target, quietly);
  } catch (err) {
    say('the viewer broke: ' + err.message, 'bad');
    throw err;
  } finally {
    busy = false;
  }
  readOut();
}

function readOut() {
  if (!game) return;
  const stats = game.stats();
  el.frame.textContent = tape ? frame + ' / ' + tape.frames : '-';
  el.time.textContent = secondsOf(stats.t);
  el.score.textContent = stats.score;
  el.level.textContent = stats.level;
  el.kills.textContent = stats.kills;
  el.hull.textContent = stats.hull;
  el.crowd.textContent = stats.enemies;
  el.state.textContent = stateWord(stats.state);
  el.pointer.textContent = aims.mode === 'rounded'
    ? 'rounded - every aim a whole pixel, which a browser can land on'
    : (aims.fractional === 0 ? 'whole pixels'
      : aims.fractional + ' of ' + aims.aims + ' aims fall between pixels');
  el.digest.textContent = fingerprint(game);
  el.seek.value = String(frame);
  verdict();
}

function stateWord(state) {
  if (!game) return '-';
  if (game.world.paused) return 'PAUSED';
  const names = game.STATE;
  for (const key of Object.keys(names)) if (names[key] === state) return key;
  return String(state);
}

function secondsOf(t) {
  const whole = Math.max(0, Math.round(t));
  return Math.floor(whole / 60) + 'm' + String(whole % 60).padStart(2, '0') + 's';
}

/** The claim this page exists to make, in one line: is this the run the tape recorded? */
function verdict() {
  if (!tape) { say('no tape loaded', 'wait'); return; }
  if (divergence) {
    say('DIVERGED at frame ' + divergence.f + ': the tape said ' + divergence.expected + ', this page says '
      + divergence.got, 'bad');
    return;
  }
  if (tape.checks.length === 0) {
    say('this tape carries no checkpoints, so nothing here can be proved', 'wait');
    return;
  }
  if (checked === 0) {
    say('nothing checked yet - the first checkpoint the tape wrote is at ' + secondsOf(frameSeconds(tape.checks[0].f)), 'wait');
    return;
  }
  if (frame >= tape.frames) {
    say('THE WHOLE TAPE: ' + matched + '/' + checked + ' checkpoints agreed  \u00b7  identical to the recording'
      + (aims.fractional > 0 ? pointerCaveat() : ''), 'ok');
    return;
  }
  say(matched + '/' + checked + ' checkpoints agreed so far  \u00b7  nothing has diverged'
    + (aims.fractional > 0 ? pointerCaveat() : ''), 'ok');
}

/** Said out loud once, and not hidden in a footnote: what could not be handed over, and why. */
function pointerCaveat() {
  return '  \u00b7  note: ' + aims.fractional + ' of ' + aims.aims + ' aims fall between pixels, and a browser '
    + 'rounds a mouse event to a whole one, so this page aimed up to a pixel away from the recording'
    + '  (record with tools/replay.js --round-pointer for a tape a browser can prove)';
}

function playTick() {
  if (!playing || busy) return;
  const each = Number(el.speed.value) || 1;
  for (let i = 0; i < each && frame < tape.frames; i++) runOne();
  readOut();
  if (frame >= tape.frames) { stopPlaying(); status('the tape is over'); readOut(); return; }
  raf = requestAnimationFrame(playTick);
}

function startPlaying() {
  if (!tape || playing || busy) return;
  if (frame >= tape.frames) { goTo(0, true).then(begin); return; }
  begin();
  function begin() {
    playing = true;
    el.play.textContent = '\u23f8';
    el.play.classList.add('on');
    raf = requestAnimationFrame(playTick);
  }
}

function stopPlaying() {
  playing = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  el.play.textContent = '\u25b6';
  el.play.classList.remove('on');
}

/** Keep the frame at the 1280x720 layout it must have, and scale the picture to fit this window. */
function fit() {
  const room = Math.min(
    1,
    (window.innerWidth - 24) / STAGE_W,
    (window.innerHeight - 170) / STAGE_H
  );
  el.stage.style.transform = 'scale(' + room.toFixed(4) + ')';
  el.stageWrap.style.height = Math.round(STAGE_H * room) + 'px';
}

/** Take a tape in, whatever came it, and start at its first frame. */
async function accept(source) {
  let text;
  if (typeof source === 'string') text = source;
  else text = await new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error || new Error('the file could not be read'));
    reader.readAsText(source);
  });
  let read;
  try {
    read = JSON.parse(text);
  } catch (err) {
    say('that is not a tape: ' + err.message, 'bad');
    return;
  }
  if (!read || !Array.isArray(read.events) || !Array.isArray(read.checks) || !read.seed) {
    say('that JSON is not a tape: it has no seed, no events, or no checkpoints', 'bad');
    return;
  }
  tape = read;
  aims = surveyAims(read);
  el.drop.classList.add('hidden');
  el.seek.max = String(tape.frames);
  el.seek.value = '0';
  fillMarks();
  status('mounting seed ' + tape.seed);
  await mount();
  status(tapeHead(tape));
  readOut();
}

/** One line about what the tape was, from its header, without playing it (record.js `tapeWords`). */
function tapeHead(t) {
  return 'seed ' + t.seed + '  ' + t.frames + ' frames (' + Math.round(frameSeconds(t.frames)) + 's)'
    + '  clock ' + (Array.isArray(t.times) ? t.times.length + ' of the display\'s own'
      : 'fixed ' + t.frameMs + 'ms')
    + '  ' + t.events.length + ' events'
    + '  score ' + (t.end ? t.end.score : '?')
    + '  kills ' + (t.end ? t.end.kills : '?')
    + '  ' + (t.end && t.end.won ? 'WON' : t.end && t.end.died ? 'died' : 'ran to the window');
}

/** The jumps the tape can vouch for: every frame it wrote a checkpoint at. */
function fillMarks() {
  el.marks.classList.remove('hidden');
  el.marks.innerHTML = '';
  const first = document.createElement('option');
  first.value = '0';
  first.textContent = 'jump to...';
  el.marks.appendChild(first);
  for (const check of tape.checks) {
    const option = document.createElement('option');
    option.value = String(check.f);
    option.textContent = secondsOf(frameSeconds(check.f));
    el.marks.appendChild(option);
  }
}

// ---------------------------------------------------------------- the controls

el.play.addEventListener('click', () => { if (playing) { stopPlaying(); status('held'); } else startPlaying(); });
el.fore.addEventListener('click', () => { stopPlaying(); goTo(frame + 1); });
el.back.addEventListener('click', () => { stopPlaying(); goTo(frame - 1); });
el.restart.addEventListener('click', () => { stopPlaying(); goTo(0); });
el.speed.addEventListener('change', () => { if (playing) { cancelAnimationFrame(raf); raf = requestAnimationFrame(playTick); } });
el.seek.addEventListener('input', () => { stopPlaying(); goTo(Number(el.seek.value)); });
el.marks.addEventListener('change', () => { stopPlaying(); goTo(Number(el.marks.value), false); });
el.file.addEventListener('change', () => { if (el.file.files[0]) accept(el.file.files[0]); });

window.addEventListener('keydown', (event) => {
  if (!tape) return;
  if (event.code === 'Space') { event.preventDefault(); if (playing) stopPlaying(); else startPlaying(); }
  else if (event.code === 'ArrowRight') { event.preventDefault(); stopPlaying(); goTo(frame + 1); }
  else if (event.code === 'ArrowLeft') { event.preventDefault(); stopPlaying(); goTo(frame - 1); }
  else if (event.code === 'Home') { event.preventDefault(); goTo(0); }
  else if (event.code === 'End') { event.preventDefault(); goTo(tape.frames); }
});

// Drag a tape anywhere onto the page and it becomes the tape.
['dragover', 'drop'].forEach((type) => window.addEventListener(type, (event) => {
  event.preventDefault();
  if (type === 'drop' && event.dataTransfer && event.dataTransfer.files[0]) accept(event.dataTransfer.files[0]);
}));
window.addEventListener('resize', fit);

// A probe's door: what the page thinks the frame is, and whether it agrees with its tape.
window.STARFALL_VIEWER = {
  // `frame` is how far the playhead has walked, `total` is how long the tape is. `digest` is null until a
  // game is standing in the frame, which makes it the thing a caller waits on.
  state: () => ({
    frame: frame, total: tape ? tape.frames : 0, seed: tape ? tape.seed : null,
    digest: game ? fingerprint(game) : null, checked: checked, matched: matched,
    divergence: divergence, playing: playing, busy: busy,
  }),
  goTo: (n) => goTo(n, true),
  tape: () => tape,
};

fit();
const asked = new URLSearchParams(window.location.search).get('tape');
if (asked) {
  fetch(asked).then((reply) => {
    if (!reply.ok) throw new Error(reply.status + ' asking for ' + asked);
    return reply.text();
  }).then(accept).catch((err) => say('the tape did not arrive: ' + err.message, 'bad'));
}
