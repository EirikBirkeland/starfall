// The rack's words stay inside the rack.
//
// This is the one bug report the game has ever received, and it was true: a card description was
// wrapped to the card's width but never bounded, so a paragraph longer than the card was painted
// straight off the bottom of it and across the rank pips on the way. Two things answer it now.
// render/fit.js will not let a line of text leave the box it was given - smaller type first, an
// ellipsis only when even the floor is not enough. And the rack itself keeps to a budget
// (game/upgrades.js), because a card that has been cut to fit is a card nobody can read: the fix is
// the guarantee *and* the writing.
//
// The measurements come from the headless canvas, which answers `measureText` with something the
// size of the word and the size of the font (tools/headless/harness.js). It is meant to be a little
// generous, so that text which fits in here fits in a browser - but read that as intent, not as
// measurement (6 Dec 2026, this sandbox's Chromium against this stub): it comes out about 7% *under*
// a real face. 342 px for a line of 600-weight body text Chromium measures at 367; 258 px for a
// 46 px `THE WARDEN` Chromium measures at 276. So a fit that clears its box here with less than ~7%
// of slack can still overflow in a browser, and a fit decided by a hair is worth seeing in a real
// window. The name that goes up before a boss does is the case that found this out - see
// test/boss-warning-fit.test.mjs, which is written to catch what this file's model lets through.
//
// The rack is painted by hand here (`drawCards`, the same entry point main.js uses) on a game sitting
// on the title screen: the card painter reads the offer and nothing else, so this sees the cards and
// no HUD noise, and can put any three lines on the table it likes.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { bootGame } from '../tools/headless/harness.js';
import { FRAME_MS } from '../tools/headless/bot.js';
import { askLayout, cardLayout, drawCards, needsMarksRow } from '../src/render/cards.js';
import { ellipsize, fitOneLine, fitParagraph, wrapRows } from '../src/render/fit.js';
import { LINES } from '../src/game/upgrades.js';
import { BALANCE } from '../src/game/balance.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const game = await bootGame({ root: ROOT, seed: 7 });
const world = game.world;
const ctx = game.context;
const ELLIPSIS = '\u2026';
const WIDE = [1280, 720];
// Down to the size the frame itself refuses to go under: `render/canvas.js` will not report a window
// narrower than 320 px, so if the rack cannot live there, nobody can hand the game a smaller one to try.
const SMALLS = [[560, 400], [420, 320], [320, 320], [390, 844], [844, 390]];

/** A font string for the tests that measure by hand. */
const fontFor = (size) => '600 ' + size + 'px "Segoe UI", system-ui, sans-serif';

/** Paint the rack with these cards and hand back every word it put on the canvas. */
function paint(ids, W = WIDE[0], H = WIDE[1]) {
  world.offer.length = 0;
  for (const id of ids) world.offer.push(id);
  // Fully arrived: the cards slide in a tenth of a second apart and nothing here is about that.
  world.offerTime = world.time - 1;
  game.setViewport(W, H);
  game.step(FRAME_MS);                  // a frame: it clears the word log, and shows no cards
  const before = game.texts().length;   // whatever the title screen painted, which is not the point
  drawCards(ctx, null);                 // and then the rack, and nothing else
  // A haloed word is stroked and then filled, so it is in the log twice; a word is one word.
  return game.texts().slice(before).filter((word) => !word.stroke);
}

/** Where a drawn word actually is, given the alignment it was drawn with. */
function box(word) {
  const left = word.align === 'left' ? word.x
    : word.align === 'right' ? word.x - word.w : word.x - word.w / 2;
  return { left: left, right: left + word.w, y: word.y, text: word.text };
}

/**
 * The words the *screen* paints - the heading above the cards and the two asks and the cut-out line
 * under them. Everything else on this screen belongs to a card, and that is what makes the check
 * below possible: a word that belongs to a card and is not inside one has walked out of it.
 */
function belongsToTheScreen(word) {
  return /^LEVEL \d+$/.test(word) || word.startsWith('CHOOSE ONE')
    || word.includes('REROLL') || word.includes('BANISH') || word.startsWith('CUT OUT OF THE RUN');
}

/**
 * What is wrong with this word, if anything.
 *
 * Which card a word belongs to is asked of its own middle: a word that has walked out of the side of
 * a card still has its middle in the card it started in. A word with no card under it at all has
 * walked out of the rack and into the gutter, and that is a failure too.
 */
function complaint(word, rects) {
  const at = box(word);
  if (belongsToTheScreen(at.text)) return null;
  const centre = (at.left + at.right) / 2;
  // A word belongs to a card by its middle, and a rack can be more than one row deep (a narrow,
  // tall window lays it two across): the rows overlap in x, so the vertical span is what decides
  // which of the candidates a word belongs to. A word that has run out of its card is assigned to
  // the candidate whose middle is nearest, which is the card it started in.
  const candidates = rects.filter((rect) => centre >= rect.x && centre <= rect.x + rect.w);
  const home = candidates.find((rect) => at.y >= rect.y - 1 && at.y <= rect.y + rect.h)
    || candidates.reduce((best, rect) => (best === undefined
      || Math.abs(at.y - (rect.y + rect.h / 2)) < Math.abs(at.y - (best.y + best.h / 2)))
      ? rect : best, undefined);
  if (home === undefined) return '"' + at.text + '" is painted outside the rack altogether';
  if (at.y < home.y - 1) return '"' + at.text + '" starts ' + (home.y - at.y).toFixed(1) + ' px above its card';
  if (at.y > home.y + home.h) {
    return '"' + at.text + '" runs ' + (at.y - home.y - home.h).toFixed(1) + ' px below its card';
  }
  if (at.left < home.x - 1) {
    return '"' + at.text + '" starts ' + (home.x - at.left).toFixed(1) + ' px left of its card';
  }
  if (at.right > home.x + home.w + 1) {
    return '"' + at.text + '" runs ' + (at.right - home.x - home.w).toFixed(1) + ' px past its edge';
  }
  return null;
}

/** Every way the rack can be dealt, a table at a time, in table order. */
function tables() {
  const out = [];
  for (let i = 0; i < LINES.length; i += BALANCE.cards.offer) {
    out.push(LINES.slice(i, i + BALANCE.cards.offer).map((line) => line.id));
  }
  return out;
}

/** Every word of a freshly painted rack, and what is wrong with each of them. */
function checked(ids, W, H) {
  const words = paint(ids, W, H);
  const rects = cardLayout(ids.length, W, H).cards;
  return words.map((word) => complaint(word, rects)).filter((why) => why !== null);
}

// --- the fitter itself, measured with a font the test names ---

test('a paragraph is wrapped at spaces, and no row is wider than the box', () => {
  const text = 'an honest sentence about shots and bodies and the room they run out of';
  ctx.font = fontFor(10);
  const rows = wrapRows(ctx, text, 100);
  assert.ok(rows.length > 2, 'it is a paragraph, not one long row');
  for (const row of rows) {
    assert.ok(ctx.measureText(row).width <= 100, 'row too wide: ' + row);
  }
  assert.equal(rows.join(' '), text, 'and nothing was dropped on the way');
});

test('one word longer than the box gets a row to itself instead of being broken', () => {
  ctx.font = fontFor(10);
  const rows = wrapRows(ctx, 'incomprehensiblylong word', 40);
  assert.equal(rows.length, 2);
  assert.equal(rows[0], 'incomprehensiblylong');
  assert.equal(rows[1], 'word');
});

test('an ellipsis is paid for: what comes back is inside the box it was given', () => {
  ctx.font = fontFor(10);
  const cut = ellipsize(ctx, 'a description far too long for the card it was written for', 60);
  assert.ok(cut.endsWith(ELLIPSIS), 'the words that came off are admitted to: ' + cut);
  assert.ok(ctx.measureText(cut).width <= 60);
  assert.equal(ellipsize(ctx, 'short', 60), 'short', 'and a word that fits comes back untouched');
});

test('a line is shrunk before it is cut, and says which one happened', () => {
  const shrunk = fitOneLine(ctx, 'A COLD CORPSE GOES UP',
    { widest: 200, size: 20, minSize: 12, fontFor: fontFor });
  assert.equal(shrunk.cut, false);
  assert.ok(shrunk.size < 20, 'smaller type: ' + shrunk.size);
  assert.ok(shrunk.size >= 12, 'but never below the floor the caller named');
  assert.equal(shrunk.text, 'A COLD CORPSE GOES UP', 'every word still there');

  const stubborn = fitOneLine(ctx, 'A COLD CORPSE THAT WILL NOT FIT AT ANY SIZE',
    { widest: 100, size: 20, minSize: 19, fontFor: fontFor });
  assert.equal(stubborn.cut, true, 'and when even the floor will not do, it is cut honestly');
  assert.ok(stubborn.text.endsWith(ELLIPSIS));
});

test('a paragraph that will not fit its rows is cut on the last one and says so', () => {
  const text = 'word '.repeat(24).trim();
  const out = fitParagraph(ctx, text, {
    widest: 100, size: 10, minSize: 10, maxRows: 2, fontFor: fontFor,
  });
  assert.equal(out.rows.length, 2, 'it got exactly the room it was given');
  assert.equal(out.cut, true);
  assert.ok(out.rows[1].endsWith(ELLIPSIS), 'the cut is on the row that ran out: ' + out.rows[1]);
  ctx.font = fontFor(10);
  for (const row of out.rows) assert.ok(ctx.measureText(row).width <= 100);
});

test('the shrink ladder has a bottom, so a tiny card cannot ask for tiny type forever', () => {
  const out = fitOneLine(ctx, 'A DESCRIPTION THAT GOES ON FOR VERY MANY WORDS INDEED',
    { widest: 60, size: 24, minSize: 20, fontFor: fontFor });
  assert.equal(out.size, 20, 'it stops at the floor and cuts instead');
  assert.equal(out.cut, true);
});

// --- and the rack itself, painted by the code that paints it ---

test('every card on the rack keeps every word inside itself', () => {
  for (const table of tables()) {
    assert.deepEqual(checked(table, WIDE[0], WIDE[1]), [], table.join(', '));
  }
});

test('and none of it had to be cut to do that: the rack is written to fit', () => {
  for (const table of tables()) {
    const cut = paint(table).map((word) => word.text).filter((text) => text.endsWith(ELLIPSIS));
    assert.deepEqual(cut, [], table.join(', ') + ' had to be cut short: ' + cut.join(' | '));
  }
});

test('a small window shrinks the type instead of overflowing the card', () => {
  for (const [W, H] of SMALLS) {
    for (const table of tables()) {
      assert.deepEqual(checked(table, W, H), [], W + 'x' + H + ' ' + table.join(', '));
    }
  }
});

/** The words a synergy rack paints in a W x H window, depths included or not. */
function needsWordsAt(W, H) {
  return paint(['thermalShock', 'kindling', 'frostbite'], W, H).map((word) => word.text);
}

test('a synergy names both parents, and shows their marks when the card cannot hold the names', () => {
  const roomy = needsWordsAt(1280, 720);
  for (const word of ['BURN 3', 'CHILL 3', 'LEECH 3', 'DAMAGE 3']) {
    assert.ok(roomy.includes(word), 'a card with room shows the depth it needs: ' + roomy.join(' | '));
  }

  // A 320 px window lays three cards 76 px wide, and the marks row has about 52 px of that to live in.
  // `BURN + CHILL` needs 62 px there even at the ladder's eight-pixel floor, and `CHILL + DAMAGE` needs
  // 77 (measured 7 Dec 2026 against the harness's honest metric, which bounds a real proportional face
  // rather than the monospace fallback this sandbox paints in - the row looked like it fitted until the
  // metric was fixed, which is how the 6 Dec pass on it was wrong). So the depths go first, because they
  // are a receipt, and then the names, because nothing about them scales. What is left are the parents'
  // own marks in their own tints - the glyphs the codex and the hangar use - which always fit.
  const tight = needsWordsAt(320, 320);
  assert.ok(!tight.some((word) => /^[A-Z]+ 3$/.test(word)),
    'the rank numbers give way first: ' + tight.join(' | '));
  for (const name of ['BURN', 'CHILL', 'LEECH', 'DAMAGE']) {
    assert.ok(!tight.includes(name),
      `and at this width ${name}'s name is drawn as its mark, not as type that would hang over: `
      + tight.join(' | '));
  }
  assert.equal(tight.filter((word) => word === '+').length, 3,
    'each of the three synergy cards joins its two marks with one +: ' + tight.join(' | '));

  // And a card with room still spells them out, at a width between the two regimes.
  const middle = needsWordsAt(390, 844);
  assert.ok(middle.includes('BURN') || middle.includes('BURN 3'),
    'a phone held upright gets the names: ' + middle.join(' | '));
});

test('a synergy\'s marks always fit the card that carries them', () => {
  // The fallback is only an answer if it cannot itself overflow. Icons scale, so the row is built from
  // the room it was given; this proves the sums for every card width the rack is ever asked to lay.
  for (const widest of [36, 44, 52, 67, 90, 140, 200, 260]) {
    for (const count of [2, 3]) {
      const row = needsMarksRow(widest, count);
      assert.ok(row.total <= widest, `${count} marks in ${widest} px need ${row.total.toFixed(1)}`);
      assert.ok(row.each >= 4, `${count} marks in ${widest} px leave each mark ${row.each.toFixed(1)} px`);
    }
  }
});

test('the rack and the row of asks under it stay inside the window it was given', () => {
  // Every word inside its card is half the promise. The other half is that the cards and the row of
  // asks under them are on the glass at all, which nothing else here checks - and a narrow, short
  // window is exactly where two rows of cards would push the asks off the bottom.
  for (const [W, H] of [[320, 320], [320, 390], [320, 480], [320, 560], [360, 320], [420, 320],
    [480, 320], [390, 844], [844, 390], [1280, 720]]) {
    game.setViewport(W, H);
    const cards = cardLayout(3, W, H).cards;
    const row = askLayout(W, H);
    const top = cards[0].y;
    const bottom = cards[cards.length - 1].y + cards[cards.length - 1].h;
    assert.ok(top >= 0, W + 'x' + H + ': the top card starts off the glass at ' + top.toFixed(1));
    assert.ok(bottom + row.reroll.h + 8 <= H,
      W + 'x' + H + ': the cards end at ' + bottom.toFixed(1) + ', and the asks need '
      + (bottom + 8).toFixed(1) + '..' + (bottom + 8 + row.reroll.h).toFixed(1)
      + ' in a window ' + H + ' tall');
  }
});

test('a short, wide window gives the rack the height it has', () => {
  world.offer.length = 0;
  for (const id of ['damage', 'split', 'nova']) world.offer.push(id);
  const layout = cardLayout(3, 844, 390);
  assert.ok(layout.cards[0].h > 200, 'not the 179 px the 0.7 cap would leave: ' + layout.cards[0].h);
  const row = askLayout(844, 390);
  assert.ok(layout.cards[0].y + layout.cards[0].h < row.reroll.y,
    'and the taller cards still clear the asks');
});

test('a narrow, tall window lays the rack two across and one under', () => {
  const layout = cardLayout(3, 390, 844);
  assert.equal(layout.cards[0].y, layout.cards[1].y, 'the first two share a row');
  assert.ok(layout.cards[2].y > layout.cards[0].y + layout.cards[0].h, 'the third is under them');
  assert.ok(layout.w >= 150, 'two columns give the effect line room: ' + layout.w.toFixed(0));
  world.offer.length = 0;
  for (const id of ['damage', 'split', 'nova']) world.offer.push(id);
  const row = askLayout(390, 844);
  assert.ok(row.reroll.y > layout.cards[2].y + layout.cards[2].h,
    'the asks are under the lowest card, not under the first one');
});

test('on a phone the effect and the flavour are whole, not cut', () => {
  for (const table of tables()) {
    const cut = paint(table, 390, 844).map((word) => word.text)
      .filter((text) => text.endsWith(ELLIPSIS));
    assert.deepEqual(cut, [], table.join(', ') + ' had to be cut short: ' + cut.join(' | '));
  }
});

test('a synergy card fits the phone rack with both parent rows', () => {
  // KINDLING is the wide card: 21 characters of effect and two parent names under a flavour. At
  // 390x844 it takes the third, centred place in a two-across rack; the effect and flavour must both
  // fit whole, and the parent row must stay clear of them.
  const ids = ['nova', 'burn', 'kindling'];
  const words = paint(ids, 390, 844);
  const cut = words.map((word) => word.text).filter((text) => text.endsWith(ELLIPSIS));
  assert.deepEqual(cut, [], 'KINDLING had to be cut short: ' + cut.join(' | '));
  assert.deepEqual(checked(ids, 390, 844), [], 'and every word is inside its card');
});

test('FROSTBITE fits the phone rack with its two parent names', () => {
  const ids = ['nova', 'chill', 'frostbite'];
  const words = paint(ids, 390, 844);
  const cut = words.map((word) => word.text).filter((text) => text.endsWith(ELLIPSIS));
  assert.deepEqual(cut, [], 'FROSTBITE had to be cut short: ' + cut.join(' | '));
  assert.deepEqual(checked(ids, 390, 844), [], 'and every word is inside its card');
});

test('the cut-out line stays between the chips it sits under', () => {
  world.banished.length = 0;
  for (const id of ['turret', 'magnetar', 'afterimage', 'overcharge']) world.banished.push(id);
  const words = paint(tables()[0]);
  world.banished.length = 0;
  const row = askLayout(WIDE[0], WIDE[1]);
  const span = { left: row.reroll.x, right: row.banish.x + row.banish.w };
  const line = words.filter((word) => word.text.startsWith('CUT OUT OF THE RUN'));
  assert.equal(line.length, 1, 'and it is painted at all');
  const at = box(line[0]);
  assert.ok(at.left >= span.left - 1 && at.right <= span.right + 1,
    '"' + at.text + '" is ' + Math.round(at.left) + '..' + Math.round(at.right)
      + ' against the chips at ' + Math.round(span.left) + '..' + Math.round(span.right));
});

test('a name is printed whole: the longest one on the rack still fits', () => {
  const longest = LINES.reduce((a, b) => (b.name.length > a.name.length ? b : a));
  const words = paint([longest.id, 'damage', 'nova']);
  const named = words.filter((word) => word.text === longest.name);
  assert.equal(named.length, 1, longest.name + ' was not painted at all');
  assert.deepEqual(checked([longest.id, 'damage', 'nova'], WIDE[0], WIDE[1]), [],
    longest.name + ' does not fit its card');
});