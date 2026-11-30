# Combined guest rating

Each home's page shows one rating built from all of its guest reviews on Airbnb, Vrbo and Booking.com, for example:

> ★ 4.98 · 99 reviews from guests on Airbnb, Vrbo and Booking.com, as of Nov 2026
> See reviews on Airbnb · Vrbo · Booking.com

The same "★ 4.99 · 120 reviews" line is in the home's booking box and on its card (main page, "More homes nearby",
stay-type and guide pages). Cards have no links because the whole card is already a link.
The links open the home's listing on that site in a new tab (`rel="nofollow noopener"`).

Code: `lib/ratings.mjs` (math and links), `fetchReviews()` in `build/hostfully.mjs` (data), `addRatings()`,
`ratingBlock()` and `ratingCardLine()` in `build/build.mjs` (page output), `.rating`/`.prating` in `static/styles.css`.
Tests: `test/ratings.test.mjs` (`npm test`).

## Hand-entered ratings (what the site uses now)

Hostfully's reviews API (`GET /reviews` and `/reviews/statistics`) returns **0 reviews** for all six homes, so the
numbers are read by hand off the public listings and typed into `manualRatings` in `site.config.mjs`, keyed by the
home's slug:

```js
'stratford-4br-hot-tub-pool-table': { count: 99, average: 4.98, asOf: '2026-11-30', sources: ['AIRBNB', 'VRBO', 'BOOKING_DOT_COM'] },
```

- `count`: total reviews across the sites. `average`: the combined average **out of 5**, weighted by review count.
  `asOf`: the day you read them (`YYYY-MM-DD`; the page shows "as of Nov 2026"). `sources`: the sites whose scores are
  in the number (`AIRBNB`, `VRBO`, `BOOKING_DOT_COM`). A listing with no score yet (Cozy Nest on Booking.com) is linked
  in `listingLinks` but left out of `sources`.
- A home with an entry always shows it: with or without `HOSTFULLY_API_KEY`, in production, and in place of the API
  or the `SHOW_SAMPLE_RATINGS` sample data. `RATINGS_ENABLED=false` still hides everything. Homes without an entry
  keep the old behavior (API when there's a key, sample data only on request).
- An entry that doesn't check out (average above 5 or not a number, count not a whole number, bad date, no sources)
  hides that home's rating and logs `Warning: <home>: manual rating ...`, so a typo never shows a wrong number. The
  build logs each manual rating, e.g. `Rating Stratford: 4.98 from 99 on AIRBNB, VRBO, BOOKING_DOT_COM [MANUAL, as of Nov 2026]`.
- To hide one home's rating, delete its entry. To go back to the API once Hostfully returns reviews, delete the entries.

### Refreshing the numbers (monthly)

1. For each home, open its listings (the links in `listingLinks`) and note each site's score and review count.
   Airbnb scores out of 5. **Vrbo and Booking.com score out of 10: halve them** (Vrbo 9.8 → 4.9).
2. Combine, weighted by review count: (Airbnb score × Airbnb count + Vrbo/2 × Vrbo count + Booking/2 × Booking count)
   ÷ total count. **Round down** to 2 decimals (4.996 → 4.99). Sites with no score yet don't count.
   Example: Airbnb 4.98 × 80 + Vrbo 9.8/2 × 10 + Booking 9.6/2 × 5 = 398.4 + 49 + 24 = 471.4 ÷ 95 = 4.962 → 4.96.
3. Update `count`, `average` and `asOf` for each home in `site.config.mjs` (and `sources` if a site got its first
   score). If a home gets a new listing, add its link to `listingLinks`.
4. Update the expected numbers in the "site.config manual ratings" test in `test/ratings.test.mjs`, run `npm test` and
   `npm run build`, and open a PR. Check one home page on the Netlify deploy preview before merging.

Last refresh: Nov 30, 2026 (Stratford 99 / 4.98, Sunset whole house 27 / 4.95, Unit A 6 / 4.83, Unit B 8 / 5.00,
Cozy Nest 7 / 4.86, The Arches 308 / 4.97). No Vrbo listing known for Cozy Nest, Unit A or Unit B yet.

## What we do not show

- **No review text** from Airbnb, Vrbo or Booking.com. Their terms don't allow republishing guests' reviews (Hostfully
  notes Airbnb reviews it imports "cannot be shared publicly"). `fetchReviews()` throws the text away as soon as it
  arrives and keeps only `source` and `rating`; the build never sees anything else.
- **No schema.org `aggregateRating`** in the VacationRental JSON-LD. Google's review snippet guidelines say ratings must
  be collected by the site itself and not pulled in from other sites, so marking up these aggregated third-party
  numbers risks a structured-data manual action. The rating is plain visible text only.
- No browser-side API calls. Everything is computed at build time and written into the static HTML.

## Data source (API, used for homes without a hand-entered rating)

At build time, with `HOSTFULLY_API_KEY` set (Netlify), for each home:

`GET https://api.hostfully.com/api/v3.3/reviews?propertyUid=<uid>&_limit=100` and the next pages via `_cursor` /
`_paging._nextCursor` (up to 50 pages). GET only, one home at a time; 429/5xx retries honor `Retry-After`
(capped at 60 s) or back off 3, 6, 9 s. We don't pass `source`: the API's `source` filter doesn't list Airbnb, so we
read all reviews and keep the three channels ourselves.

Response shape (Hostfully OpenAPI, `ReviewApi3Dto`): `reviews[]` with `source` (string), `rating` (integer),
`content`, `author`, `date`, `ratingCategories[]`, ...; `_paging._nextCursor`.

`GET /reviews/statistics` (one `averageRating` and `totalReviewsCount` per home) is not used: it mixes every
source and its scale isn't documented, so we compute from the individual reviews to keep the math exact.

## The math

1. Keep reviews whose source is Airbnb (`AIRBNB`), Vrbo (`VRBO`, also `HOMEAWAY`) or Booking.com (`BOOKING_DOT_COM`).
   Direct (`HOSTFULLY`), Facebook, Tripadvisor and Revyoos reviews are not counted (list: `RATING_SOURCES`).
2. Skip reviews with no rating (null, empty, 0, not a number). They are not counted at all, not counted as 0.
3. Put every rating on a 5-point scale:
   - Booking.com and Vrbo score out of 10 (Vrbo switched to a 10-point score in 2026). Hostfully's API says `rating`
     is an integer but not which scale these arrive on. So for each of the two, the build looks at **every home's**
     ratings from that site together (`tenPointScales()`): if any is above 5, all of that site's ratings are treated as
     out of 10 and halved (10 → 5.0, 9 → 4.5). If none is above 5, they're taken as already out of 5 (so they are
     never halved twice) and the build logs a warning. The log lines `Booking.com ratings read as out of 10` and
     `Vrbo ratings read as out of 10` (or 5) show which one each build used. Deciding across all homes means a home
     whose few scores happen to be 5/10 or lower is still read correctly. (Remaining edge case: if every review we
     have from one of these sites is 5/10 or lower, they'd be read as out of 5. Very unlikely.)
   - Airbnb scores out of 5. A rating above 5 there can only be a 10-point score, so that one review is halved
     (warning logged).
   - Anything above 10 is invalid and skipped (warning logged).
4. Average = sum of the normalized ratings / number of rated reviews. Each review counts once, so a platform with more
   reviews weighs more (weighted by review count).
5. Shown with 2 decimals, **rounded down** (4.996 shows 4.99, never 5.00), so we never show more than guests gave.

Example: 100 Airbnb 5s, 10 Vrbo 5s, 8 Booking.com 10s and 2 Booking.com 9s = (110×5 + 8×5 + 2×4.5) / 120 = 4.9917 →
"★ 4.99 · 120 reviews".

Note: these numbers won't exactly match what each site shows. Airbnb rounds its own average and may hide old or
removed reviews; Booking.com drops reviews after 36 months. Ours covers every rated review Hostfully has imported.

## Fallback

- If the reviews call fails for a home (error, 403, timeout), the build logs `Warning: <home>: reviews not loaded,
  rating hidden` and carries on. That home simply has no rating line. The build never fails because of reviews.
- A home with no rated reviews shows no rating (log: `Rating <home>: none, hidden`).
- Every build logs each home's result, e.g. `Rating Stratford: 4.97 from 38 ({"AIRBNB":31,...})`.

### Builds without the Hostfully key

Without `HOSTFULLY_API_KEY` there are no real reviews, so by default **homes without a hand-entered rating show no
rating** (log: `No real review data ... homes without a manual rating get none`). Hand-entered ratings still show. That way made-up numbers can't reach the live site by accident, for example from a
local build deployed by hand or a missing key.

`data/fixture.json` has **fake sample ratings** (`reviews` arrays: source and score only) for seeing the design. They
are used only when you ask for them on purpose: `SHOW_SAMPLE_RATINGS=1 node build/build.mjs`. Those pages show a red
"sample data" tag next to every rating and the log says `[SAMPLE DATA]`. Even with that set, a production deploy
(`CONTEXT=production`) never uses them (`sampleRatingsAllowed()` in `lib/ratings.mjs`).

## Listing links

- **Airbnb**: automatic. Hostfully's property details include `airbnbData.airbnbId` (when `airbnbData.active` isn't
  false); the link is `https://www.airbnb.com/rooms/<airbnbId>`.
- **Vrbo and Booking.com**: Hostfully's property data has no listing id or URL for these (`vrboData` and
  `bookingDotComData` hold only settings), so they come from `listingLinks` in `site.config.mjs`, keyed by the home's
  slug. To add one: open the listing on vrbo.com / booking.com, copy the full https URL from the address bar (drop
  any `?` tracking part) and paste it in, e.g.

  ```js
  'stratford-4br-hot-tub-pool-table': { airbnb: '', vrbo: 'https://www.vrbo.com/1234567', bookingCom: 'https://www.booking.com/hotel/us/example.html' },
  ```

  A value here always wins over Hostfully (use it to fix a wrong Airbnb link). Blank = no link. Links that aren't
  https on the right site (airbnb.*, vrbo.com, booking.com) are dropped with a build warning.

## Off switch and rollback

- **Off switch:** set `RATINGS_ENABLED=false` in Netlify's environment variables and trigger a deploy. Every rating and
  listing-link line disappears and no review calls are made. Delete the variable (or set it to `true`) to bring them back.
- **Quick rollback:** in Netlify, publish the previous production deploy.
- **Full rollback:** revert the PR's merge commit on `main`. Nothing in Hostfully or Netlify settings changes either way;
  the feature only reads data.
- To hide just one home's link, blank it in `listingLinks`. There's no per-home switch for the rating.
