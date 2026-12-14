import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const siteRoot = path.resolve(import.meta.dirname, "..");

test("the homepage mounts a VideoHero backed by a video and playback control", () => {
  const homepage = fs.readFileSync(path.join(siteRoot, "src/app/page.tsx"), "utf8");
  const hero = homepage.match(/import VideoHero from ["']@\/(components\/[^"']*VideoHero)["']/)?.[1];
  assert.ok(hero, "missing VideoHero import");
  assert.match(homepage, /<VideoHero\b/);
  const source = fs.readFileSync(path.join(siteRoot, "src", hero + ".tsx"), "utf8");
  assert.match(source, /<video\b[^>]*id="hero-background-video"/);
  assert.match(source, /<button\b[^>]*aria-controls="hero-background-video"/);
});
