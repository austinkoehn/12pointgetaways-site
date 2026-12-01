# Privacy Policy and Terms pages (/privacy, /terms)

**Status: final wording from Legal (Nov 30, 2026), no open brackets.** Merging to `main` publishes the pages on the next
Netlify build. Before merging, these go-live steps have to be done:
- Austin turns Ring audio off on every camera.
- Austin updates every listing's camera / hot-tub disclosure to say video only (Booking.com Extranet included).
- Austin confirms in the Ring app that two-way talk isn't saved with clips (the policy says these conversations are not recorded).
- Austin approves the PR on GitHub.

Attorney review (AB Law) of the service-animal wording and the text-message consent is still recommended.

## Where the text comes from

- Harvey (Business Legal), final text posted in Slack `#project-direct-booking-website-launch`, Nov 30, 2026 (~1:54 PM CT):
  PRIVACY POLICY parts 1-3 and TERMS AND CONDITIONS parts 1-2. It replaces all earlier drafts. There is **no arbitration
  paragraph** (Harvey advised against naming a law firm as arbitrator; add one only if an attorney approves it).
- Harvey's DEV HANDOFF (same thread): the exact text-consent and email-consent wording, footer links, and contact details.
- Answers from Austin and Legal's final wording, Nov 30, 2026:
  - Effective date / last updated: November 30, 2026.
  - Ring cameras: audio off, video only, 24/7; some exterior cameras can see the hot tub from a distance. Two-way talk
    conversations are not recorded because audio recording is off.
  - SafeGuest is the guest screening **and damage protection** provider (no longer Truvi).
  - Footage can be viewed only by authorized 12 Point Getaways team members; video is kept about 60 days.
  - Booking and door-code messages go out by text, by email, or through the booking platform's app.
  - Website analytics: basic analytics from the website host and booking platform; no advertising pixels or ad-targeting cookies.
  - Professional advisers and insurers (accountant, lawyers, insurance company) are listed as service providers.
  - Terms section 6 (Pets): "Type the number of pets in the message box when you book. When you book, type how many pets are
    coming in the message box on the booking page, and we'll add the pet fee after booking." (replaces "Tell us how many
    when you book", which replaced "Add pets at checkout").

## Files

| File | What it is |
|---|---|
| `content/legal/privacy.md` | Privacy Policy text (page at `/privacy`) |
| `content/legal/terms.md` | Terms and Conditions text (page at `/terms`) |
| `lib/legal-md.mjs` | Turns those files into HTML (small markdown subset) and highlights open brackets |
| `build/build.mjs` → `legalPage()` | Wraps them in the site layout, writes `dist/privacy.html` and `dist/terms.html`, adds them to `sitemap.xml` |
| `static/styles.css` → `.legal`, `.draft-note`, `mark.tbd` | Look of the pages (plus a draft note and highlighted blanks, if a future draft uses them) |
| `lib/signup-consent.mjs` | Footer signup consent wording, which links to both pages (see [signup.md](signup.md)) |
| `site.config.mjs` | `email: 'team@12pointgetaways.com'`, `phone: '(405) 730-5762'` (footer and schema.org) |
| `test/legal.test.mjs` | Checks the consent wording, the renderer, the sources and the built pages/footer/sitemap |

The pages are written as `privacy.html` / `terms.html` so the address is exactly `/privacy` and `/terms` (Netlify serves
`/privacy` from `privacy.html`). Every page's footer ends with `© 2026 12 Point Getaways · Oklahoma City, OK · (405) 730-5762 ·
team@12pointgetaways.com · Privacy Policy · Terms`.

## How to update the text

1. Edit `content/legal/privacy.md` or `terms.md`. What they support: `## 1. Heading`, `### Subheading`, paragraphs (a single line
   break stays a line break), `- ` bullets with one nested level (`  - `), the `> DRAFT ...` note, `**bold**`, `*italic*`,
   `[text](/path)` links and `<!-- comments -->` (not shown). For a new draft, a `> DRAFT ...` line shows a highlighted note and
   any `[CONFIRM ...]`-style bracket is highlighted; the tests fail while either is present, so a draft can't merge by accident.
2. Change the "Last updated" line (and the effective date if it's a new version).
3. `npm run build` prints a warning listing every bracket still open on each page. `npm test`.
4. If you change a phrase in the text-consent string, it changes in `lib/signup-consent.mjs` only; the tests make sure the page
   and the stored text stay identical. If the program name, frequency, or opt-out method changes, update the Terms section 7
   and Privacy section 4 to match.

## Remaining brackets

None. `npm run build` warns if any `[CONFIRM ...]`-style bracket comes back, and `test/legal.test.mjs` fails on it.

How analytics was checked: the repo has no analytics script (no Google Analytics/Tag Manager, Plausible, pixel or similar,
and nothing in `netlify.toml`). The "basic analytics from our website host and booking platform" in the policy means the
Netlify dashboard and Hostfully, neither of which adds code to this repo. If a script is ever added, update Privacy section 2 first.

## Off switch

Revert this PR (GitHub "Revert" on the merged PR, then let Netlify rebuild). That removes both pages, the footer links and the
sitemap entries, and puts back the previous consent wording. To pull just the pages while keeping the rest, delete the
`legalPage` loop in `build/build.mjs`, but then the consent text would link to pages that don't exist, so revert the whole PR
instead. Signups already saved keep the exact wording they were shown either way.
