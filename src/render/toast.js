// The awards on the glass: a plate that lands when a run wins one (game/awards.js).
//
// A run earns an award in the middle of a fight, and the fight is the reason the plate has to be
// small: the eye is on the crowd and not on a menu, and an award that stops the player to be read
// has cost more than it paid. So it is one plate of two lines - what the award is called, and what
// it was earned for with what it pays - that lands under the top of the window, holds, and fades.
//
// The mixer readout (render/volume.js) is the precedent, and it is the same shape for the same
// reasons: it is frame state and not run state, its clock is burnt by the frame (`advanceToasts`)
// and not by the step, and the arithmetic that says where everything goes lives in `toastLayout`
// so that a test with no pixels can still measure the boxes and read the words that landed in them.
//
// What arrives here has already been decided by the game: `game/awards.js` queues an id while the
// run is flying, main.js drains the queue into `pushAwardToast` once per frame, and nothing in
// here knows what a threshold is. An award won *at* an ending is never a plate at all - the
// ending's card names it instead (ui/screens.js), because a plate over the card that already says
// the same thing is two things to read at once.

import { PALETTE, withAlpha } from '../core/palette.js';
import { fitOneLine } from './fit.js';
import { haloText, RAIL_BOTTOM, bossWarningBand } from './hud.js';
import { dashButton, thumbUsed } from '../input/touch.js';
import { roundRect } from './shapes.js';
import { view } from './canvas.js';
import { tutorialLayout } from './tutorial.js';

const PLATE = {
  wide: 320,          // px: every plate the same width, so a stack of them reads as one stack
  tall: 52,           // px of one plate
  gap: 8,             // px between two plates in a stack
  top: 104,           // px from the top: under the boss bar and clear of the HUD's four lines
  radius: 10,         // px of corner on the plate
  side: 15,           // px of plate to the left of the words
  bar: 3,             // px of the gold edge that says "this one paid you"
  hold: 3.1,          // s a plate stays fully up
  fade: 0.55,         // s it spends going away at the end of that
  arrive: 0.18,       // s it spends coming in
  drop: 14,           // px it falls through on its way in
  max: 4,             // plates at once; a fifth is a queue nobody asked for and it goes on unread
  edge: 12,           // px of glass kept at either side, so a plate is a plate and not a band
};
const CONTROL_AIR = 8;      // px of glass to keep between a plate and the thumb's dash disc

const FONT_NAME = '800 15px "Segoe UI", system-ui, sans-serif';
const FONT_DUST = '700 11px "Segoe UI", system-ui, sans-serif';
const WHY_SIZE = 10;      // px of the line that says what the award was earned for
const WHY_FLOOR = 8;      // below this it is unreadable, so it gets cut short instead
const whyFont = (size) => '600 ' + Math.round(size) + 'px "Segoe UI", system-ui, sans-serif';
const NAME_Y = 21;      // px of the name's baseline inside the plate
const WHY_Y = 40;       // ...and the line under it
const DUST_WORD = '+';
const DUST_UNIT = ' STARDUST';

// Frame state: what is up, and how old each one is. Not run state - a plate is about the frame
// being drawn, and it outlives a run by the second or so it takes to fade (see the note above on
// awards won at an ending, which never get here at all).
let plates = [];

/**
 * Put one award on the glass. `award` is `{ name, says, dust }` - what a plate needs to say and
 * nothing else, so this module never has to know what an award *is* (game/awards.js).
 *
 * A fifth plate in a window is not information, it is a pile, and a pile is unreadable by the time
 * the second one lands: the oldest goes instead, mid-fade if it was mid-fade.
 */
export function pushAwardToast(award) {
  if (plates.length >= PLATE.max) plates.shift();
  plates.push({ name: award.name, says: award.says, dust: award.dust, age: 0 });
}

/** Burn the plates' clocks. main.js calls this on the frame's time, like the sky. */
export function advanceToasts(dt) {
  for (let i = plates.length - 1; i >= 0; i--) {
    plates[i].age += dt;
    if (plates[i].age >= PLATE.hold + PLATE.fade) plates.splice(i, 1);
  }
}

/** How many plates are up. For a test that wants to know whether anything was painted. */
export function toastCount() {
  return plates.length;
}

/** Take every plate off the glass at once. */
export function clearToasts() {
  plates.length = 0;
}

/**
 * Where everything goes, in window pixels: as many plates as the window has room for, newest at the
 * bottom of a stack that starts under the boss bar. Each plate carries its own brightness (`glow`, 0
 * to 1: in over `arrive` seconds, out over `fade` at the end of its hold) and how far it still has to
 * fall.
 */
export function toastLayout() {
  // The glass bounds the stack as surely as `max` does. A plate whose foot falls off the window - or
  // lands on the XP bar, which owns the bottom `RAIL_BOTTOM` px of it - is a plate nobody can read,
  // and a plate that cannot be read is not an award that was lost: game/awards.js banks the award and
  // the ending card writes the whole list out. Measured 7 Dec 2026: at 320 px of window height the
  // fourth plate ran to 336, so its "why" line - 40 px down a 52 px plate - was painted below the
  // glass, and at a 320 px width every plate was flush with both edges at once.
  const wide = Math.min(PLATE.wide, view.W - PLATE.edge * 2);
  const x = (view.W - wide) / 2;
  // The bottom of the region a plate may be laid in. The XP bar owns the last band of glass (hud.js
  // `RAIL_BOTTOM`), and on a phone the thumb's dash button lives in it too - and a plate painted over
  // the button that saves your run is worse than a plate nobody saw: an award is banked the moment it is
  // earned and repeated on the ending card, a dash is not. Measured 8 Dec 2026 with a finger on the
  // glass: the fourth plate of a full stack came to 48 px inside the dash disc at 320x480, and the
  // second plate 24 px inside it at 320x320, for the four seconds a plate holds. So when the thumb is up
  // the floor rises to the top of the disc, and the plates that no longer fit simply are not shown.
  const dash = dashButton(view.W, view.H);
  const floor = thumbUsed()
    ? Math.min(view.H - RAIL_BOTTOM, dash.y - dash.r - CONTROL_AIR)
    : view.H - RAIL_BOTTOM;
  const alarm = bossWarningBand(view.H);
  // A thumb's tutorial plate lives at the top (render/tutorial.js): the bottom is the stick's and
  // the buttons'. An award must not land on the sentence teaching the hand, so a stack starts under
  // that plate when there is one. A keyboard's hint is at the bottom and changes nothing here.
  const hint = tutorialLayout(view.W, view.H);
  const top = hint !== null && hint.y < PLATE.top + PLATE.tall
    ? hint.y + hint.h + PLATE.gap + PLATE.drop : PLATE.top;
  const out = [];
  let at = top;
  for (let i = 0; i < plates.length; i++) {
    const plate = plates[i];
    const age = plate.age;
    const arrived = age < PLATE.arrive ? age / PLATE.arrive : 1;
    const left = PLATE.hold + PLATE.fade - age;
    const away = left < PLATE.fade ? left / PLATE.fade : 1;
    // The alarm outranks an award. A plate that would lie across the band the boss warning writes in
    // steps past it, the same way the stack already steps past the thumb's tutorial plate: moving an
    // award is better than hiding one, because an award is worth reading the moment it lands.
    if (alarm !== null && at < alarm.bottom && alarm.top < at + PLATE.tall) {
      at = alarm.bottom + PLATE.gap;
    }
    // Decided where the plate comes to rest, not where it is mid-fall, so that a plate is not put up
    // only to be taken away again a tenth of a second later.
    const rest = at;
    if (rest + PLATE.tall > floor) break;
    const y = rest - PLATE.drop * (1 - arrived);
    at = rest + PLATE.tall + PLATE.gap;
    out.push({
      name: plate.name,
      says: plate.says,
      dust: plate.dust,
      x: x,
      y: y,
      w: wide,
      h: PLATE.tall,
      glow: Math.min(arrived, away),
      // Where the three pieces of the plate go, said separately because that is where a test
      // looks: the plate moves and its words move with it, and a number nobody can read back is a
      // decoration. `dustX` is the *right* edge of the money, which is drawn right-aligned.
      nameY: y + NAME_Y,
      dustY: y + NAME_Y,
      dustX: x + wide - PLATE.side,
      whyY: y + WHY_Y,
      textX: x + PLATE.side + PLATE.bar,
      textW: wide - (PLATE.side + PLATE.bar) * 2,
    });
  }
  return out;
}

export function drawToasts(ctx) {
  if (plates.length === 0) return;
  const layout = toastLayout();

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  for (const plate of layout) {
    ctx.globalAlpha = plate.glow;
    ctx.fillStyle = PALETTE.plateDeep;
    roundRect(ctx, plate.x, plate.y, plate.w, plate.h, PLATE.radius);
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.elite, 0.45);
    ctx.lineWidth = 1;
    roundRect(ctx, plate.x + 0.5, plate.y + 0.5, plate.w - 1, plate.h - 1, PLATE.radius);
    ctx.stroke();
    // The gold edge. A reward is written in gold everywhere in this game - the purse, NEW BEST, the
    // shards' own outline - and the edge says which plate it is before a word has been read.
    ctx.fillStyle = withAlpha(PALETTE.elite, 0.85);
    roundRect(ctx, plate.x + 4, plate.y + 8, PLATE.bar, plate.h - 16, 1);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = FONT_NAME;
    haloText(ctx, plate.name, plate.textX, plate.nameY, PALETTE.elite, PALETTE.elite);

    // What it paid, at the other end of the same line, in the gold every reward in this game is
    // written in: the name is the thing that happened and the number is what it was worth, and
    // they belong together rather than one line under the other.
    ctx.textAlign = 'right';
    ctx.font = FONT_DUST;
    ctx.fillStyle = PALETTE.elite;
    ctx.fillText(DUST_WORD + plate.dust + DUST_UNIT, plate.dustX, plate.dustY);

    // And what it was earned for, on its own line under them. It is fitted rather than trusted,
    // because these are the longest words the awards write and a plate is not.
    ctx.textAlign = 'left';
    ctx.font = whyFont(WHY_SIZE);
    const line = fitOneLine(ctx, plate.says, {
      widest: plate.textW, size: WHY_SIZE, minSize: WHY_FLOOR, fontFor: whyFont,
    });
    ctx.fillStyle = withAlpha(PALETTE.uiDim, 1);
    ctx.fillText(line.text, plate.textX, plate.whyY);
  }
  ctx.restore();
}
