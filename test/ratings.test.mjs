// Tests for the combined rating math (lib/ratings.mjs). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combineRatings, bookingTenPoint, tenPoint, tenPointScales, manualRating, formatAsOf, sampleRatingsAllowed, formatAverage, formatCount, listingLinks, sourceKey } from '../lib/ratings.mjs';
import { homes, manualRatings, listingLinks as configListingLinks } from '../site.config.mjs';

const rep = (source, rating, n = 1) => Array.from({ length: n }, () => ({ source, rating }));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('mixed /5 and /10: Booking.com halved, weighted by review count', () => {
  const r = combineRatings([...rep('AIRBNB', 5, 3), ...rep('VRBO', 4), ...rep('BOOKING_DOT_COM', 10), ...rep('BOOKING_DOT_COM', 8)]);
  // (5+5+5+4+5+4) / 6
  assert.equal(r.count, 6);
  close(r.average, 28 / 6);
  assert.deepEqual(r.sources, { AIRBNB: 3, VRBO: 1, BOOKING_DOT_COM: 2 });
  assert.equal(formatAverage(r.average), '4.66');
});

test('Austin example: 120 reviews averaging 4.99', () => {
  const r = combineRatings([...rep('AIRBNB', 5, 100), ...rep('VRBO', 5, 10), ...rep('BOOKING_DOT_COM', 10, 8), ...rep('BOOKING_DOT_COM', 9, 2)]);
  assert.equal(r.count, 120);
  assert.equal(formatAverage(r.average), '4.99'); // 599/120 = 4.9916
  assert.equal(formatCount(r.count), '120 reviews');
});

test('zero reviews, or none rated, hides the rating', () => {
  assert.equal(combineRatings([]), null);
  assert.equal(combineRatings(undefined), null);
  assert.equal(combineRatings([...rep('AIRBNB', null, 3), ...rep('VRBO', 0), ...rep('BOOKING_DOT_COM', '')]), null);
});

test('missing ratings are skipped, not counted as zero', () => {
  const r = combineRatings([...rep('AIRBNB', 5, 2), ...rep('AIRBNB', null), ...rep('VRBO', undefined), { source: 'VRBO' }, ...rep('AIRBNB', 'abc')]);
  assert.equal(r.count, 2);
  assert.equal(r.average, 5);
});

test('only Airbnb, Vrbo and Booking.com count', () => {
  const r = combineRatings([...rep('AIRBNB', 5), ...rep('HOSTFULLY', 1), ...rep('FACEBOOK', 1), ...rep(null, 1)]);
  assert.equal(r.count, 1);
  assert.equal(sourceKey('HOMEAWAY'), 'VRBO');
  assert.equal(sourceKey('booking.com'), 'BOOKING_DOT_COM');
  assert.equal(sourceKey('AIRBNB_OFFICIAL'), 'AIRBNB');
});

test('Booking.com ratings all <= 5 are taken as already out of 5', () => {
  const r = combineRatings(rep('BOOKING_DOT_COM', 5, 2).concat(rep('BOOKING_DOT_COM', 4)));
  close(r.average, 14 / 3);
  assert.ok(r.warnings.some((w) => /already out of 5/.test(w)));
});

test('a /5 source rating above 5 is treated as /10; above 10 is skipped', () => {
  const r = combineRatings([...rep('AIRBNB', 10), ...rep('VRBO', 4), ...rep('AIRBNB', 11)]);
  assert.equal(r.count, 2);
  close(r.average, 4.5);
});

test('average is rounded down so it never overstates', () => {
  assert.equal(formatAverage(4.996), '4.99');
  assert.equal(formatAverage(5), '5.00');
  assert.equal(formatAverage(4.9), '4.90');
  assert.equal(formatAverage(28 / 6), '4.66');
  assert.equal(formatCount(1), '1 review');
});

test('listing links: Airbnb from Hostfully id, config wins, bad links dropped', () => {
  const d = { airbnbData: { active: true, airbnbId: '642511591613620742' } };
  assert.deepEqual(listingLinks(d, {}).links.map((l) => l.href), ['https://www.airbnb.com/rooms/642511591613620742']);
  const { links, warnings } = listingLinks(d, { vrbo: 'https://www.vrbo.com/123', bookingCom: 'http://evil.example/x', airbnb: '' });
  assert.deepEqual(links.map((l) => l.key), ['airbnb', 'vrbo']);
  assert.equal(warnings.length, 1);
  assert.deepEqual(listingLinks({ airbnbData: { active: false, airbnbId: '1' } }, {}).links, []);
  assert.deepEqual(listingLinks({}, undefined).links, []);
});

test('fetchReviews: GET only, follows cursor pages, keeps only source and rating; errors throw', async () => {
  const { fetchReviews } = await import('../build/hostfully.mjs');
  const realFetch = globalThis.fetch;
  const calls = [];
  process.env.HOSTFULLY_API_KEY ||= 'test-key';
  try {
    globalThis.fetch = async (u, opts = {}) => {
      calls.push({ u: String(u), method: opts.method || 'GET' });
      const cur = new URL(u).searchParams.get('_cursor');
      const body = cur
        ? { reviews: [{ source: 'VRBO', rating: 4, content: 'secret text', author: 'x' }], _paging: {} }
        : { reviews: [{ source: 'AIRBNB', rating: 5, content: 'secret text' }], _paging: { _nextCursor: 'abc' } };
      return new Response(JSON.stringify(body), { status: 200 });
    };
    const out = await fetchReviews('uid-1');
    assert.deepEqual(out, [{ source: 'AIRBNB', rating: 5 }, { source: 'VRBO', rating: 4 }]);
    assert.equal(calls.length, 2);
    assert.ok(calls.every((c) => c.method === 'GET' && c.u.includes('/reviews?') && c.u.includes('propertyUid=uid-1') && c.u.includes('_limit=100')));
    globalThis.fetch = async () => new Response('nope', { status: 403 });
    await assert.rejects(() => fetchReviews('uid-1'), /403/);
  } finally {
    globalThis.fetch = realFetch;
    if (process.env.HOSTFULLY_API_KEY === 'test-key') delete process.env.HOSTFULLY_API_KEY;
  }
});

// ---- merged in from PR 11's first version (test/reviews.test.mjs) ----

test('Booking.com scale is decided across all homes: a home with only low 10-point scores is still halved', () => {
  const otherHome = rep('BOOKING_DOT_COM', 9);
  const thisHome = [...rep('BOOKING_DOT_COM', 5), ...rep('AIRBNB', 5)];
  const bookingTenScale = bookingTenPoint([...otherHome, ...thisHome]);
  assert.equal(bookingTenScale, true);
  close(combineRatings(thisHome, { bookingTenScale }).average, (2.5 + 5) / 2);
  // Per-home default would have read that 5 as 5/5:
  close(combineRatings(thisHome).average, 5);
});

test('if Hostfully already converts Booking.com to 5 points, it is never halved twice', () => {
  const all = [...rep('BOOKING_DOT_COM', 5, 3), ...rep('BOOKING_DOT_COM', 4)];
  assert.equal(bookingTenPoint(all), false);
  close(combineRatings(all, { bookingTenScale: false }).average, 19 / 4);
  assert.equal(bookingTenPoint(rep('AIRBNB', 5)), undefined);
  assert.equal(bookingTenPoint(undefined), undefined);
});

test('a 10-point Booking.com keeps its scale for low scores in the same home', () => {
  close(combineRatings([...rep('BOOKING_DOT_COM', 10), ...rep('BOOKING_DOT_COM', 4)]).average, 3.5);
});

test('direct (Hostfully) reviews never change the count or average', () => {
  const r = combineRatings([...rep('AIRBNB', 4), ...rep('HOSTFULLY', 5, 10), ...rep('REVYOOS', 5), ...rep('TRIPADVISOR', 1)]);
  assert.deepEqual([r.count, r.average, r.sources], [1, 4, { AIRBNB: 1 }]);
});

test('rounding is always down, including float edge cases', () => {
  assert.equal(formatAverage(14 / 3), '4.66');
  assert.equal(formatAverage(4.999999), '4.99');
  assert.equal(formatAverage(4.6), '4.60');
  assert.equal(formatAverage(4.57), '4.57');
});

test('listing links: javascript:, http and look-alike hosts are dropped', () => {
  const { links } = listingLinks({}, { airbnb: 'javascript:alert(1)', vrbo: 'http://www.vrbo.com/1', bookingCom: 'https://evil.example/booking.com' });
  assert.deepEqual(links, []);
  assert.deepEqual(listingLinks({}, { vrbo: 'https://www.vrbo.com.evil.example/1' }).links, []);
});

test('fake sample ratings only on request, and never in production', () => {
  assert.equal(sampleRatingsAllowed({}), false);
  assert.equal(sampleRatingsAllowed({ CONTEXT: 'deploy-preview' }), false);
  assert.equal(sampleRatingsAllowed({ SHOW_SAMPLE_RATINGS: '1' }), true);
  assert.equal(sampleRatingsAllowed({ SHOW_SAMPLE_RATINGS: '1', CONTEXT: 'deploy-preview' }), true);
  assert.equal(sampleRatingsAllowed({ SHOW_SAMPLE_RATINGS: '1', CONTEXT: 'production' }), false);
  assert.equal(sampleRatingsAllowed(undefined), false);
});

// ---- Vrbo now scores out of 10, handled like Booking.com ----

test('Vrbo out of 10 is halved like Booking.com, including its low scores', () => {
  // Vrbo 10 and 8 (/10) -> 5 and 4; with any Vrbo score above 5, a Vrbo 4 is 4/10 -> 2
  const r = combineRatings([...rep('AIRBNB', 5), ...rep('VRBO', 10), ...rep('VRBO', 8), ...rep('VRBO', 4)]);
  close(r.average, (5 + 5 + 4 + 2) / 4);
  assert.deepEqual(r.sources, { AIRBNB: 1, VRBO: 3 });
});

test('Vrbo scale is decided across all homes, and never halved twice', () => {
  const all = [...rep('VRBO', 9), ...rep('VRBO', 5), ...rep('BOOKING_DOT_COM', 4)];
  assert.equal(tenPoint(all, 'VRBO'), true);
  assert.deepEqual(tenPointScales(all), { BOOKING_DOT_COM: false, VRBO: true });
  assert.deepEqual(tenPointScales(rep('AIRBNB', 5)), {});
  // this home's only Vrbo score is 5, read as 5/10 because another home's Vrbo scores are /10
  close(combineRatings([...rep('VRBO', 5), ...rep('AIRBNB', 5)], { tenScale: tenPointScales(all) }).average, (2.5 + 5) / 2);
  // if Hostfully already converted Vrbo to /5, nothing is halved
  const five = combineRatings([...rep('VRBO', 5, 3), ...rep('VRBO', 4)], { tenScale: { VRBO: false } });
  close(five.average, 19 / 4);
  assert.ok(five.warnings.some((w) => /Vrbo ratings all 5 or under/.test(w)));
});

test('the old bookingTenScale option still works', () => {
  close(combineRatings(rep('BOOKING_DOT_COM', 5), { bookingTenScale: true }).average, 2.5);
  assert.equal(bookingTenPoint(rep('BOOKING_DOT_COM', 8)), true);
});

// ---- hand-entered ratings (manualRatings in site.config.mjs) ----

test('manual rating: valid entry is used as is, with its as-of month', () => {
  const { rating, warnings } = manualRating({ count: 99, average: 4.98, asOf: '2026-11-30', sources: ['AIRBNB', 'VRBO', 'BOOKING_DOT_COM'] });
  assert.deepEqual(warnings, []);
  assert.equal(rating.count, 99);
  assert.equal(formatAverage(rating.average), '4.98');
  assert.equal(formatCount(rating.count), '99 reviews');
  assert.deepEqual(Object.keys(rating.sources), ['AIRBNB', 'VRBO', 'BOOKING_DOT_COM']);
  assert.equal(rating.manual, true);
  assert.equal(formatAsOf(rating.asOf), 'Nov 2026');
  assert.equal(formatAsOf(rating.asOf, 'long'), 'November 2026');
  assert.equal(formatAverage(manualRating({ count: 8, average: 5, asOf: '2026-11-30', sources: ['AIRBNB'] }).rating.average), '5.00');
});

test('manual rating: bad entries hide the rating with a warning instead of showing a wrong number', () => {
  const ok = { count: 10, average: 4.9, asOf: '2026-11-30', sources: ['AIRBNB'] };
  assert.deepEqual(manualRating(undefined), { rating: null, warnings: [] });
  for (const bad of [{ average: 9.8 }, { average: 0 }, { average: 'x' }, { count: 0 }, { count: 2.5 }, { asOf: 'Nov 2026' }, { asOf: '2026-13-45' }, { sources: [] }, { sources: ['TRIPADVISOR'] }]) {
    const out = manualRating({ ...ok, ...bad });
    assert.equal(out.rating, null, JSON.stringify(bad));
    assert.ok(out.warnings.length, JSON.stringify(bad));
  }
});

test('site.config manual ratings: every entry is valid, matches a home, and has the Nov 30 2026 numbers', () => {
  const slugs = homes.map((h) => h.slug);
  for (const [slug, entry] of Object.entries(manualRatings)) {
    assert.ok(slugs.includes(slug), `${slug} is not a home`);
    assert.deepEqual(manualRating(entry).warnings, [], slug);
  }
  const shown = Object.fromEntries(Object.entries(manualRatings).map(([s, e]) => [s, `${formatCount(e.count)}, ${formatAverage(e.average)}`]));
  assert.deepEqual(shown, {
    'stratford-4br-hot-tub-pool-table': '99 reviews, 4.98',
    'sunset-at-65th-whole-house': '27 reviews, 4.95',
    'sunset-at-65th-unit-a': '6 reviews, 4.83',
    'sunset-at-65th-unit-b': '8 reviews, 5.00',
    'cozy-nest-3br-theater-gaming': '7 reviews, 4.86',
    'the-arches-2br-western-ave': '308 reviews, 4.97',
  });
});

test('site.config listing links: all pass the link check, and no Vrbo link for Unit A, Unit B or Cozy Nest', () => {
  const keys = {};
  for (const [slug, cfg] of Object.entries(configListingLinks)) {
    const { links, warnings } = listingLinks({}, cfg);
    assert.deepEqual(warnings, [], slug);
    keys[slug] = links.map((l) => l.key).join(',');
  }
  assert.deepEqual(keys, {
    'sunset-at-65th-whole-house': 'airbnb,vrbo,bookingCom',
    'stratford-4br-hot-tub-pool-table': 'airbnb,vrbo,bookingCom',
    'sunset-at-65th-unit-a': 'airbnb',
    'cozy-nest-3br-theater-gaming': 'airbnb,bookingCom',
    'the-arches-2br-western-ave': 'airbnb,vrbo,bookingCom',
    'sunset-at-65th-unit-b': 'airbnb',
  });
});
