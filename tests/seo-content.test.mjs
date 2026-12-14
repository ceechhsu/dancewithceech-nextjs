import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const LOCAL_PAGES = [
  "src/app/contact/page.tsx",
  "src/app/private-lessons/san-jose/page.tsx",
  "src/app/private-lessons/bay-area/page.tsx",
];

test("homepage hero uses a lightweight video with reduced-motion support", async () => {
  const source = await read("src/components/VideoHero.tsx");
  assert.match(source, /<video/);
  assert.match(source, /prefers-reduced-motion/);
  assert.match(source, /video\.pause\(\)/);
  assert.match(source, /poster="\/hero-mobile-poster\.jpg"/);
});

test("approved homepage sections, hero copy, and CTAs remain present", async () => {
  const [home, hero, deferredTestimonials] = await Promise.all([
    read("src/app/page.tsx"),
    read("src/components/VideoHero.tsx"),
    read("src/components/DeferredHomeTestimonials.tsx"),
  ]);
  for (const component of [
    "VideoHero",
    "StatsBar",
    "DeferredHomeTestimonials",
  ]) {
    assert.match(home, new RegExp(component));
  }
  for (const component of ["TestimonialsMarquee", "ManualVideoTestimonials"]) {
    assert.match(deferredTestimonials, new RegExp(component));
  }
  for (const copy of [
    "It&apos;s a skill.",
    "Not a gift.",
    "Rhythm First. Then Dance.",
    "Book a Free Call",
    "Meet Ceech",
  ]) {
    assert.ok(hero.includes(copy), `missing approved hero copy: ${copy}`);
  }
});

test("local-business pages use the verified coordinates and stable entity identifier", async () => {
  const shared = await read("src/lib/private-lesson-details.ts");
  const sources = await Promise.all(LOCAL_PAGES.map(async path => {
    const source = await read(path);
    assert.match(source, /businessSchema|buildLessonSchema|homepageSchema/);
    return source + shared;
  }));
  for (const source of sources) {
    assert.match(source, /37\.3488633/);
    assert.match(source, /-121\.8944247/);
    assert.doesNotMatch(source, /37\.3382/);
    assert.doesNotMatch(source, /-121\.8863/);
    assert.ok(source.includes('https://dancewithceech.com/#organization'));
  }
  const home = await read("src/app/page.tsx");
  assert.match(home, /homepageSchema/);
  const homepageDetails = await read("src/lib/homepage-details.ts");
  assert.match(homepageDetails, /businessSchema/);
  assert.ok(shared.includes('https://dancewithceech.com/#organization'));
});

test("college history distinguishes the four employers from guest teaching", async () => {
  const [about, sanJose, introduction, bayArea] = await Promise.all([
    read("src/app/about/page.tsx"),
    read("src/app/private-lessons/san-jose/page.tsx"),
    read("src/components/PrivateLessonDetails.tsx"),
    read("src/app/private-lessons/bay-area/page.tsx"),
  ]);
  const roles = bayArea.match(/college faculty positions at ([^.]+?)\s+and I(?:&apos;|')ve guest taught at ([^.]+)\./i);
  assert.ok(roles, "missing distinction between faculty positions and guest teaching");
  const [, faculty, guestTeaching] = roles;
  for (const employer of [
    "Mission College",
    "West Valley College",
    "Gavilan College",
    "Cabrillo College",
  ]) assert.ok(faculty.includes(employer), `missing employer ${employer}`);
  for (const guest of [
    "Stanford",
    "UC Berkeley",
    "UC Santa Cruz",
    "Santa Clara University",
    "De Anza College",
    "San Jose City College",
    "Ohlone College",
  ]) assert.ok(guestTeaching.includes(guest), `missing guest institution ${guest}`);

  // Teaching began before the college appointment.
  assert.ok(about.includes("Teaching Since 1998"));
  assert.ok(about.includes("Mission College in 2002"));
  assert.match(sanJose, /<LessonIntroduction\b/);
  assert.match(introduction, /taught dance since 1998 and began teaching at Mission College in 2002/);
  assert.ok(bayArea.includes("taught dance since 1998"));
});

test("private lessons and the Running Man article retain useful internal links", async () => {
  const [hub, footer, article] = await Promise.all([
    read("src/app/private-lessons/page.tsx"),
    read("src/components/Footer.tsx"),
    read("src/content/posts/hip-hop-dance-move-running-man.md"),
  ]);
  for (const source of [hub, footer]) {
    assert.ok(source.includes('/private-lessons/san-jose'));
    assert.ok(source.includes('/private-lessons/bay-area'));
  }
  assert.ok(article.includes('/blog/hip-hop-dance-move-roger-rabbit'));
  assert.doesNotMatch(article, /running-man-method/);
});

test("Blog, About, and Contact include complete social metadata", async () => {
  for (const path of [
    "src/app/blog/page.tsx",
    "src/app/about/page.tsx",
    "src/app/contact/page.tsx",
  ]) {
    const source = await read(path);
    assert.match(source, /openGraph:/);
    assert.match(source, /twitter:/);
    assert.match(source, /summary_large_image/);
  }
});

test("BeatFirst provides descriptive metadata, crawlable guidance, and WebApplication schema", async () => {
  const source = await read("src/app/beat-first/page.tsx");
  const guide = await read("src/components/beatfirst-preview/BeatFirstGuide.tsx");
  assert.match(source, /WebApplication/);
  assert.match(source, /<BeatFirstJourney\b[^>]*>\s*<BeatFirstGuide\s*\/>\s*<\/BeatFirstJourney>/);
  assert.match(guide, /How BeatFirst works/i);
  assert.match(guide, /Frequently asked questions/i);
  const description = source.match(/description:\s*['"]([^'"]+)/)?.[1] ?? "";
  assert.ok(description.length >= 120, `BeatFirst description is only ${description.length} characters`);
});

test("the Running Man guide can define a shorter search title", async () => {
  const [postSource, postsLib] = await Promise.all([
    read("src/content/posts/hip-hop-dance-move-running-man.md"),
    read("src/lib/posts.ts"),
  ]);
  assert.match(postSource, /seoTitle:/);
  assert.match(postsLib, /seoTitle\?:/);
  assert.match(postsLib, /data\.seoTitle/);
});

test("both public 30-day programs have canonical and social metadata", async () => {
  for (const path of [
    "src/app/locking-fundamentals-volume-1/page.tsx",
    "src/app/ftl-popping-training-series-volume-1/page.tsx",
  ]) {
    const source = await read(path);
    assert.match(source, /alternates:/);
    assert.match(source, /canonical:/);
    assert.match(source, /openGraph:/);
    assert.match(source, /twitter:/);
  }
});

test("sitemap uses stable route dates and includes both 30-day programs", async () => {
  const source = await read("src/app/sitemap.ts");
  assert.match(source, /STATIC_ROUTE_LAST_MODIFIED/);
  assert.ok(source.includes('/locking-fundamentals-volume-1'));
  assert.ok(source.includes('/ftl-popping-training-series-volume-1'));
  assert.doesNotMatch(source, /lastModified:\s*new Date\(\)/);
  assert.doesNotMatch(source, /:\s*new Date\(\),/);
});
