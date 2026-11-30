# Privacy Policy and Terms pages (/privacy, /terms)

**Status: DRAFT for legal review.** Both pages show a "DRAFT for review" note at the top and highlight every blank that
still needs an answer. Merging this to `main` publishes the pages on the next Netlify build, so **every bracket below must be
resolved and Austin must approve before merge.** Attorney review (AB Law) is recommended before launch, especially the
service-animal wording and the text-message consent.

## Where the text comes from

- Harvey (Business Legal), final text posted in Slack `#project-direct-booking-website-launch`, Nov 30, 2026 (~1:54 PM CT):
  PRIVACY POLICY parts 1-3 and TERMS AND CONDITIONS parts 1-2. It replaces all earlier drafts. There is **no arbitration
  paragraph** (Harvey advised against naming a law firm as arbitrator; add one only if an attorney approves it).
- Harvey's DEV HANDOFF (same thread): the exact text-consent and email-consent wording, footer links, and contact details.
- Answers from Austin in the thread, filled in on Nov 30, 2026:
  - Effective date / last updated: November 30, 2026.
  - Ring cameras: audio off, video only, 24/7; some exterior cameras can see the hot tub from a distance.
  - SafeGuest is the guest screening **and damage protection** provider (no longer Truvi).
  - Camera footage can be viewed only by authorized members of the 12 Point Getaways team; video is kept about 60 days.
  - Booking and door-code messages go out by text message, email, or through the booking platform's app.
  - Insurer: Proper Insurance (added to the service-provider list).
  - Terms section 6 (Pets): "Tell us how many when you book. Let us know the number of pets when you book, and we'll add the
    pet fee after booking." (replaces "Add pets at checkout").
  - Website analytics **is** turned on, but which tool is not known yet (see the must-fix brackets below).

## Files

| File | What it is |
|---|---|
| `content/legal/privacy.md` | Privacy Policy text (page at `/privacy`) |
| `content/legal/terms.md` | Terms and Conditions text (page at `/terms`) |
| `lib/legal-md.mjs` | Turns those files into HTML (small markdown subset) and highlights open brackets |
| `build/build.mjs` → `legalPage()` | Wraps them in the site layout, writes `dist/privacy.html` and `dist/terms.html`, adds them to `sitemap.xml` |
| `static/styles.css` → `.legal`, `.draft-note`, `mark.tbd` | Look of the pages, the draft note and the highlighted blanks |
| `lib/signup-consent.mjs` | Footer signup consent wording, which links to both pages (see [signup.md](signup.md)) |
| `site.config.mjs` | `email: 'team@12pointgetaways.com'`, `phone: '(405) 730-5762'` (footer and schema.org) |
| `test/legal.test.mjs` | Checks the consent wording, the renderer, the sources and the built pages/footer/sitemap |

The pages are written as `privacy.html` / `terms.html` so the address is exactly `/privacy` and `/terms` (Netlify serves
`/privacy` from `privacy.html`). Every page's footer ends with `© 2026 12 Point Getaways · Oklahoma City, OK · (405) 730-5762 ·
team@12pointgetaways.com · Privacy Policy · Terms`.

## How to update the text

1. Edit `content/legal/privacy.md` or `terms.md`. What they support: `## 1. Heading`, `### Subheading`, paragraphs (a single line
   break stays a line break), `- ` bullets with one nested level (`  - `), the `> DRAFT ...` note, `**bold**`, `*italic*`,
   `[text](/path)` links and `<!-- comments -->` (not shown).
2. Change the "Last updated" line (and the effective date if it's a new version).
3. `npm run build` prints a warning listing every bracket still open on each page. `npm test`.
4. If you change a phrase in the text-consent string, it changes in `lib/signup-consent.mjs` only; the tests make sure the page
   and the stored text stay identical. If the program name, frequency, or opt-out method changes, update the Terms section 7
   and Privacy section 4 to match.

**When publishing for real:** resolve every bracket, then delete the `> DRAFT for review...` line at the top of both files
(Harvey's handoff says to remove it at publish). Don't remove it before then.

## Remaining brackets (must be resolved before merge)

Privacy Policy (`content/legal/privacy.md`):
1. `[MUST FIX before publishing: website analytics IS turned on, but which tool is not yet known. Name the analytics tool and what it collects here.]` (section 2, "Basic technical data")
2. `[MUST FIX before publishing: this line is now wrong, because website analytics is turned on. Rewrite it once the analytics tool is known.]` (section 2, "What we don't use": the sentence before it still says the Site uses no third-party analytics tags, which is wrong now)
3. `[CONFIRM: a two-way talk session is not saved with the video clip.]` (section 2, cameras)
4. `[OTHER PROVIDERS, e.g., accountant]` (section 5, service providers; insurer filled as Proper Insurance)

Terms and Conditions (`content/legal/terms.md`):
5. `[COUNSEL TO CONFIRM wording, and how emotional support animals are handled.]` (section 6, service animals; for AB Law)

No analytics script is in this repo (no Google Analytics/Tag Manager, Plausible, pixel or similar, and nothing in
`netlify.toml`). If analytics is on, it is most likely Netlify Analytics (turned on in the Netlify dashboard, server-side, no
code) or a tool added outside this repo. Check the Netlify site's Analytics tab.

## Off switch

Revert this PR (GitHub "Revert" on the merged PR, then let Netlify rebuild). That removes both pages, the footer links and the
sitemap entries, and puts back the previous consent wording. To pull just the pages while keeping the rest, delete the
`legalPage` loop in `build/build.mjs`, but then the consent text would link to pages that don't exist, so revert the whole PR
instead. Signups already saved keep the exact wording they were shown either way.
