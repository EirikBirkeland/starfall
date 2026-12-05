// The release shelf: every version the menu offers must still be there, and still be playable.
//
// AGENTS says an old release stays playable exactly as it was, and `releases/index.html` is a menu of
// every one of them - so the promise is not decorative: a manifest entry whose folder is gone is a dead
// link a visitor clicks, and a folder the manifest forgot is a release nobody can reach. The release
// script can only copy what its copy list names (it says so itself: "add new folders here when the game
// starts using them"), which is how a release could ship a page that asks for a file it does not have.
//
// This is the cheap half of a check whose expensive half was actually done: session 211 booted all 153
// releases in a real browser and every one of them loaded, exposed its debug hook and painted (0 broken).
// A browser cannot live in this suite, so what is held here is the static shape of the same question -
// the shelf is whole, and nothing asks for a file that is not on the shelf. It runs in well under a
// second over all of them, which is the point of putting it here instead of in a script nobody runs.
//
// What this cannot see, said plainly: a page that asks for a missing file *through* a module it does ship.
// That is what the browser sweep is for.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHELF = path.join(ROOT, 'releases');
const manifest = JSON.parse(fs.readFileSync(path.join(SHELF, 'releases.json'), 'utf8'));
const folders = fs.readdirSync(SHELF).filter((name) => /^v/.test(name)).map((name) => name.slice(1));

/** Every local file a page names in a `src` or `href`, with data URIs and remote URLs left out. */
function pageRefs(file) {
  const html = fs.readFileSync(file, 'utf8');
  return [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((url) => !url.startsWith('data:') && !url.startsWith('http') && !url.startsWith('#'))
    .map((url) => url.split('?')[0].split('#')[0]);
}

test('the shelf and the manifest say the same thing, both ways', () => {
  const declared = manifest.map((release) => release.version);
  assert.equal(new Set(declared).size, declared.length, 'a version is released once');
  assert.deepEqual(declared.slice().sort(), folders.slice().sort(),
    'every release in the manifest has a folder and every folder is in the manifest');
  assert.ok(declared.length > 0, 'there are releases to keep');
});

test('every release the menu offers has a page to play', () => {
  const dead = manifest.filter((release) => !fs.existsSync(path.join(SHELF, 'v' + release.version, 'index.html')));
  assert.deepEqual(dead.map((release) => release.version), [],
    'a menu row that 404s is a release the owner cannot hand to anybody');
});

test('a release never asks for a file it does not ship', () => {
  const holes = [];
  for (const release of manifest) {
    const dir = path.join(SHELF, 'v' + release.version);
    for (const ref of pageRefs(path.join(dir, 'index.html'))) {
      if (!fs.existsSync(path.join(dir, ref))) holes.push('v' + release.version + ' -> ' + ref);
    }
  }
  assert.deepEqual(holes, [], 'a page whose own file is missing opens on a 404 console');
});

test('the working copy asks for nothing the release script does not copy', () => {
  // `tools/release.sh` keeps its own list of what the playable thing is. This is the AGENTS warning turned
  // into a check: when the game starts loading a new top-level folder, the script has to be told, and the
  // page is where that would show up first.
  const script = fs.readFileSync(path.join(ROOT, 'tools', 'release.sh'), 'utf8');
  const list = script.match(/playable_items="([^"]*)"/);
  assert.ok(list, 'release.sh is expected to name its copy list in playable_items');
  const copied = new Set(list[1].split(/\s+/).filter(Boolean));

  const wanted = new Set();
  for (const ref of pageRefs(path.join(ROOT, 'index.html'))) wanted.add(ref.split('/')[0]);
  const missing = [...wanted].filter((name) => !copied.has(name));
  assert.deepEqual(missing, [],
    'the page loads ' + [...wanted].join(' ') + '; release.sh copies ' + [...copied].join(' '));
});
