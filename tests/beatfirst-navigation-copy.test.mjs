import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');

for (const folder of ['src/components', 'src/components/approved-pages']) {
  test(`desktop and mobile menus in ${folder} feature Groove District and omit BeatFirst`, () => {
    const read = file => fs.readFileSync(path.join(root, folder, file), 'utf8');
    const nav = read('Nav.tsx');
    const mobile = read('MobileMenu.tsx');
    const learning = read('LearnFreeMenu.tsx');
    assert.match(nav, /<LearnFreeMenu \/>/);
    assert.match(learning, /Learn Free/);
    assert.match(learning, /Dance Tutorials/);
    assert.match(mobile, /freeLinks\.map/);
    assert.doesNotMatch(nav, />\s*Play Free\s*<\/Link>/);
    for (const menu of [nav, mobile]) {
      assert.match(menu, /<GrooveNavLink \/>/);
      assert.doesNotMatch(menu, /BeatFirst Rhythm Trainer|\/beat-first/);
    }
    assert.doesNotMatch(learning, /BeatFirst Rhythm Trainer|\/beat-first/);
  });
}

test('Beat First hero states the training purpose directly', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/BeatFirstGame.tsx'), 'utf8');
  assert.match(source, /Train Your Rhythm<br \/>Before You Dance/);
});
