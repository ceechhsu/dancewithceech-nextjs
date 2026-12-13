import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('homepage offers the actual playable trainer instead of a screenshot', async () => {
 const home = await read('src/app/page.tsx');
 assert.match(home, /<HomeBeatFirstDemo studioEnabled=\{beatFirstStudioEnabled\(\)\}/);
 assert.doesNotMatch(home, /beatfirst-current-ui\.png|beatfirst-results\.jpg|15 beats/);
});

test('homepage sample reuses level one and provides a stop and full-trainer path', async () => {
 const demo = await read('src/components/HomeBeatFirstDemo.tsx');
 assert.match(demo, /id="rhythm-trainer"/);
 assert.match(demo, /chart\(0\)/);
 assert.match(demo, /lessons\[0\]/);
 assert.match(demo, /audio\.start\(.*track\.id.*track\.bpm/);
 assert.match(demo, /tapRound\(run\.round, ms\)/);
 assert.match(demo, /Stop round/);
 assert.match(demo, /href="https:\/\/dancewithceech\.com\/beat-first"/);
 assert.doesNotMatch(demo, /ClapGame|\/api\/|useProgress|localStorage|signIn\(/);
});

test('sample personal best survives replay within the page', async () => {
 const demo = await read('src/components/HomeBeatFirstDemo.tsx');
 assert.match(demo, /setBest\(current => Math\.max\(current, score\.score\)\)/);
 assert.match(demo, /Best this visit/);
 assert.match(demo, /disabled=\{!canRetry\}/);
 assert.match(demo, /setCanRetry\(true\), 500/);
});

test('starting on a phone brings the tap pad into view below the fixed navigation', async () => {
 const demo = await read('src/components/HomeBeatFirstDemo.tsx');
 const css = await read('src/components/HomeBeatFirstDemo.module.css');
 assert.match(demo, /scrollIntoView\(\{ behavior: 'instant', block: 'start' \}\)/);
 assert.match(css, /scroll-margin-top: 88px/);
});
