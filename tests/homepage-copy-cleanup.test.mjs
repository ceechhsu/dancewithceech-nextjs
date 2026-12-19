import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const siteRoot = path.resolve(import.meta.dirname, "..");
const homepageCopyFiles = [
  "src/app/page.tsx",
  "src/components/HomeBeatFirstDemo.tsx",
  "src/components/VideoHero.tsx",
  "src/components/TestimonialsMarquee.tsx",
  "src/components/TestimonialsCarousel.tsx",
];

test("homepage copy contains no em dash punctuation", () => {
  const copy = homepageCopyFiles
    .map((file) => fs.readFileSync(path.join(siteRoot, file), "utf8"))
    .join("\n");
  assert.doesNotMatch(copy, /—/);
});

test("BeatFirst copy describes the rhythm trainer and free action plainly", () => {
  const source = fs.readFileSync(path.join(siteRoot, "src/components/HomeBeatFirstDemo.tsx"), "utf8");
  assert.doesNotMatch(source, /unlock real dance move tutorials|15 beats/);
  assert.match(source, /BeatFirst V2 is here/);
  assert.match(source, /Play BeatFirst V2/);
  assert.match(source, /Start as a guest\. Sign in with Google to save your progress\./);
  assert.doesNotMatch(source, /Sign in with Google for Levels 2–24/);
});

test("the homepage opens Challenge a Friend only when the challenge release is enabled", () => {
  const home = fs.readFileSync(path.join(siteRoot, "src/app/page.tsx"), "utf8");
  assert.match(home, /const challenges = beatFirstChallengesEnabled\(\)/);
  assert.match(home, /challenges && \(\s*<a href="\/beat-first#challenge=new"/);
  assert.match(home, /Challenge Mode is here/);
  assert.match(home, /Challenge a friend/);
});
