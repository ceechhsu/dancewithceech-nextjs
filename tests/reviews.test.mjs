import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { require as loadTsx } from 'tsx/cjs/api';

const read = (file) => fs.readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');

test('home and lesson pages pass the shared review snapshot to their displays', () => {
  const pages = [
    ['app/page.tsx', /<DeferredHomeTestimonials\b[^>]*summary=\{reviewSummary\}/],
    ['app/private-lessons/page.tsx', /<TestimonialsMarquee\b[^>]*summary=\{reviewSummary\}/],
    ['app/private-lessons/san-jose/page.tsx', /<TestimonialsMarquee\b[^>]*summary=\{reviewSummary\}/],
    ['app/private-lessons/bay-area/page.tsx', /formatReviewProof\(reviewSummary\b/],
  ];
  for (const [file, display] of pages) {
    const page = read(file);
    assert.match(page, /reviewSummary\s*=\s*await getReviewSummary\(\)/, file);
    assert.match(page, display, file);
    assert.doesNotMatch(page, /\d+ five-star reviews on Yelp/, file);
  }
  const deferred = read('components/approved-pages/DeferredHomeTestimonials.tsx');
  assert.match(deferred, /<TestimonialsMarquee\b[^>]*summary=\{summary\}/);
});

test('both testimonial displays render the supplied rating and count for each provider', () => {
  const summary = {
    google: { rating: 4.3, reviewCount: 107 },
    yelp: { rating: 4.1, reviewCount: 89 },
  };
  for (const file of ['TestimonialsMarquee.tsx', 'approved-pages/TestimonialsMarquee.tsx']) {
    const Marquee = loadTsx('../src/components/' + file, import.meta.url).default;
    const html = renderToStaticMarkup(createElement(Marquee, { summary }));
    assert.match(html, /4\.3 Google · 107 reviews/, file);
    assert.match(html, /4\.1 Yelp · 89 reviews/, file);
  }
});
