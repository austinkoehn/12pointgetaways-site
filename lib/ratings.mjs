// Combined guest rating for each home, from the reviews Hostfully has imported from Airbnb, Vrbo and Booking.com.
// Pure functions only (no network) so the math can be unit tested. See docs/ratings.md.
//
// Only the numbers leave this file: a count and an average. Review text is never read here or shown on the site,
// because the platforms' terms don't allow republishing their reviews.

// Hostfully `source` values we count, and the label we show. Anything else (direct, Facebook, ...) is left out.
export const RATING_SOURCES = {
  AIRBNB: 'Airbnb',
  VRBO: 'Vrbo',
  BOOKING_DOT_COM: 'Booking.com',
};

// Map Hostfully's source string to one of RATING_SOURCES, tolerating spelling variants (HOMEAWAY, BOOKING_COM, ...).
export function sourceKey(source) {
  const s = String(source || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (s.includes('AIRBNB')) return 'AIRBNB';
  if (s.includes('VRBO') || s.includes('HOMEAWAY')) return 'VRBO';
  if (s.startsWith('BOOKING')) return 'BOOKING_DOT_COM';
  return null;
}

const usable = (r) => typeof r === 'number' ? Number.isFinite(r) && r > 0 : r != null && r !== '' && Number.isFinite(Number(r)) && Number(r) > 0;

// Sources that score guests out of 10 (Booking.com always has; Vrbo moved to a 10-point score in 2026). Hostfully's API
// doesn't say whether it passes these through as /10 or converts them, so the scale is decided from the data.
export const TEN_POINT_SOURCES = ['BOOKING_DOT_COM', 'VRBO'];

// Turns a list of reviews ({ source, rating }) into { count, average, sources: { AIRBNB: n, ... }, warnings }.
// - Reviews with no rating (null, '', 0, not a number) are skipped and not counted.
// - Everything is put on a 5-point scale. Booking.com and Vrbo score guests out of 10: for each of them, if any rating
//   is above 5, all of that source's ratings are treated as /10 and halved; if none is above 5 they're taken as already
//   /5. The build checks this across all homes together (tenPointScales below) and passes it in as `tenScale`, so a
//   home whose few scores happen to be 5/10 or lower is still read correctly. Without the option it decides from this
//   home alone. (`bookingTenScale` is still accepted for Booking.com alone.)
//   For Airbnb (/5) a rating above 5 can only mean /10, so that one review is halved.
//   Ratings above 10 are not valid on any scale and are skipped.
// - The average is weighted by review count: sum of all normalized ratings / number of rated reviews.
// Returns null when there is nothing to show.
export function combineRatings(reviews = [], { tenScale = {}, bookingTenScale } = {}) {
  const scales = { ...(tenScale || {}) };
  if (typeof bookingTenScale === 'boolean' && typeof scales.BOOKING_DOT_COM !== 'boolean') scales.BOOKING_DOT_COM = bookingTenScale;
  const warnings = [];
  const bySource = {};
  for (const r of reviews || []) {
    const key = sourceKey(r?.source);
    if (!key || !usable(r.rating)) continue;
    const n = Number(r.rating);
    if (n > 10) { warnings.push(`skipped ${key} rating ${n} (above 10)`); continue; }
    (bySource[key] ||= []).push(n);
  }
  let sum = 0, count = 0;
  const sources = {};
  for (const [key, list] of Object.entries(bySource)) {
    const tenSource = TEN_POINT_SOURCES.includes(key);
    const tenScaleHere = tenSource && (typeof scales[key] === 'boolean' ? scales[key] : list.some((n) => n > 5));
    if (tenSource && !tenScaleHere) warnings.push(`${RATING_SOURCES[key]} ratings all 5 or under, taken as already out of 5`);
    for (const n of list) {
      const halve = tenScaleHere || n > 5;
      if (halve && !tenSource) warnings.push(`${key} rating ${n} above 5, treated as out of 10`);
      sum += halve ? n / 2 : n;
    }
    count += list.length;
    sources[key] = list.length;
  }
  if (!count) return null;
  return { count, average: sum / count, sources, warnings };
}

// For one 10-point source: true when any of its ratings across all homes is above 5 (so it arrives out of 10), false
// when it has ratings but none above 5, undefined when there are none.
export function tenPoint(allReviews = [], key = 'BOOKING_DOT_COM') {
  const scores = (allReviews || []).filter((r) => sourceKey(r?.source) === key && usable(r.rating)).map((r) => Number(r.rating)).filter((n) => n <= 10);
  return scores.length ? scores.some((n) => n > 5) : undefined;
}
export const bookingTenPoint = (allReviews = []) => tenPoint(allReviews, 'BOOKING_DOT_COM');

// { BOOKING_DOT_COM: true|false, VRBO: true|false } for every 10-point source that has ratings. Pass as `tenScale`.
export function tenPointScales(allReviews = []) {
  const out = {};
  for (const key of TEN_POINT_SOURCES) { const v = tenPoint(allReviews, key); if (v !== undefined) out[key] = v; }
  return out;
}

// Hand-entered rating for one home (manualRatings in site.config.mjs), read off the public listings because Hostfully's
// reviews API returns no reviews for our homes. Entry: { count, average (already combined, out of 5), asOf: 'YYYY-MM-DD',
// sources: ['AIRBNB', 'VRBO', 'BOOKING_DOT_COM'] }. Returns a rating shaped like combineRatings' output plus
// { manual: true, asOf: Date }, or null (with warnings) when the entry is missing or not valid, so a typo hides the
// rating instead of showing a wrong number.
export function manualRating(entry) {
  const warnings = [];
  if (entry == null) return { rating: null, warnings };
  const count = Number(entry.count);
  const average = Number(entry.average);
  const asOf = /^\d{4}-\d{2}-\d{2}$/.test(String(entry.asOf || '')) ? new Date(`${entry.asOf}T12:00:00Z`) : null;
  if (!Number.isInteger(count) || count < 1) warnings.push(`manual rating count ${entry.count} is not a whole number above 0, rating hidden`);
  if (!Number.isFinite(average) || average <= 0 || average > 5) warnings.push(`manual rating average ${entry.average} is not between 0 and 5 (enter it out of 5), rating hidden`);
  if (!asOf || Number.isNaN(asOf.getTime())) warnings.push(`manual rating asOf ${entry.asOf} is not a YYYY-MM-DD date, rating hidden`);
  const keys = [...new Set((entry.sources || []).map(sourceKey).filter(Boolean))];
  if (!keys.length) warnings.push('manual rating has no sources (AIRBNB, VRBO, BOOKING_DOT_COM), rating hidden');
  if (warnings.length) return { rating: null, warnings };
  return { rating: { count, average, sources: Object.fromEntries(keys.map((k) => [k, null])), manual: true, asOf, warnings: [] }, warnings };
}

// "Nov 2026" / "November 2026" for the "as of" note.
export const formatAsOf = (d, month = 'short') => d.toLocaleDateString('en-US', { month, year: 'numeric', timeZone: 'UTC' });

// Fake sample ratings (data/fixture.json) are shown only when someone asks for them on purpose with
// SHOW_SAMPLE_RATINGS=1, and never on the production deploy. By default a build without real Hostfully data shows
// no ratings at all, so made-up numbers can't reach the live site even by accident (a local build deployed by hand,
// a missing key, a renamed context).
export function sampleRatingsAllowed(env) {
  return env?.SHOW_SAMPLE_RATINGS === '1' && env?.CONTEXT !== 'production';
}

// "4.99". Rounded DOWN to 2 decimals so we never show more than guests actually gave (4.996 shows 4.99, not 5.00).
export function formatAverage(avg) {
  const floored = Math.floor(avg * 100 + 1e-9) / 100;
  return floored.toFixed(2);
}

export const formatCount = (n) => `${Number(n).toLocaleString('en-US')} review${n === 1 ? '' : 's'}`;

// Listing links shown next to the rating. Hostfully gives us the Airbnb listing id; Vrbo and Booking.com links come
// from site.config.mjs (listingLinks) until Hostfully exposes them. A config value always wins. Blank = no link.
const HOSTS = { airbnb: /(^|\.)airbnb\.[a-z.]+$/, vrbo: /(^|\.)vrbo\.com$/, bookingCom: /(^|\.)booking\.com$/ };
export const LINK_LABELS = { airbnb: 'Airbnb', vrbo: 'Vrbo', bookingCom: 'Booking.com' };

export function listingLinks(detail = {}, configLinks = {}) {
  const out = [];
  const warnings = [];
  const airbnbId = detail?.airbnbData?.active !== false ? String(detail?.airbnbData?.airbnbId || '').trim() : '';
  const fromHostfully = { airbnb: /^\d+$/.test(airbnbId) ? `https://www.airbnb.com/rooms/${airbnbId}` : '' };
  for (const key of Object.keys(LINK_LABELS)) {
    const raw = String(configLinks?.[key] || fromHostfully[key] || '').trim();
    if (!raw) continue;
    let u;
    try { u = new URL(raw); } catch { warnings.push(`${key} link is not a URL: ${raw}`); continue; }
    if (u.protocol !== 'https:' || !HOSTS[key].test(u.hostname)) { warnings.push(`${key} link is not an https ${LINK_LABELS[key]} URL: ${raw}`); continue; }
    out.push({ key, label: LINK_LABELS[key], href: u.href });
  }
  return { links: out, warnings };
}
