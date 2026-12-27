import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const siteRoot = path.resolve(import.meta.dirname, "..");
const homepageCopyFiles = [
  "src/app/page.tsx",
  "src/components/HomeGrooveDistrict.tsx",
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

test("the beta banner leads to the game preview while coaching stays first", () => {
  const home = fs.readFileSync(path.join(siteRoot, "src/app/page.tsx"), "utf8");
  assert.match(home, /href="#groove-district"/);
  assert.match(home, /Groove District <span>Beta/);
  assert.match(home, /<VideoHero [^]*<HomePrivateCoaching [^]*Meet Ceech[^]*<HomeGrooveDistrict \/>[^]*<HomeTutorials /);
  assert.doesNotMatch(home, /HomeBeatFirstDemo|beat-first#challenge/);
});
