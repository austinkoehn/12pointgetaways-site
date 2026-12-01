// Tests for the /privacy and /terms pages (content/legal/*.md -> lib/legal-md.mjs) and the consent wording.
// Run: npm test (the built-page checks need `npm run build` first and are skipped without dist/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { parseLegal, inline } from '../lib/legal-md.mjs';
import { EMAIL_CONSENT_TEXT, SMS_CONSENT_TEXT, CONSENT_LINKS } from '../lib/signup-consent.mjs';

const root = new URL('..', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');

test('SMS and email consent text is exactly the DEV HANDOFF wording', () => {
  assert.equal(SMS_CONSENT_TEXT, 'Text me deals too. I agree to receive recurring automated marketing texts from 12 Point Getaways about deals and open dates at the mobile number above. Consent is not a condition of any purchase or booking. Msg frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help. See our Terms (12pointgetaways.com/terms) and Privacy Policy (12pointgetaways.com/privacy).');
  assert.equal(EMAIL_CONSENT_TEXT, 'Email me deals and open dates from 12 Point Getaways, a couple of emails a month. Unsubscribe anytime. See our Privacy Policy (12pointgetaways.com/privacy).');
  for (const [words] of CONSENT_LINKS) assert.ok(SMS_CONSENT_TEXT.includes(words));
});

test('renderer: headings, nested lists, bold, links, draft note, highlighted brackets', () => {
  const { meta, html, openBrackets } = parseLegal('---\ntitle: T\npath: /t\n---\n<!-- hidden -->\n> DRAFT note [BRACKETS]\n## 1. A\n\nLine one\nLine two\n- **B.** x [CONFIRM: y]\n  - sub\n- [Link](/privacy)\n');
  assert.deepEqual(meta, { title: 'T', path: '/t' });
  assert.doesNotMatch(html, /hidden/);
  assert.match(html, /<p class="draft-note" role="note">DRAFT note \[BRACKETS\]<\/p>/);
  assert.match(html, /<h2>1\. A<\/h2>/);
  assert.match(html, /<p>Line one<br>Line two<\/p>/);
  assert.match(html, /<li><strong>B\.<\/strong> x <mark class="tbd">\[CONFIRM: y\]<\/mark><ul><li>sub<\/li><\/ul><\/li>/);
  assert.match(html, /<a href="\/privacy">Link<\/a>/);
  assert.deepEqual(openBrackets, ['[CONFIRM: y]']);
  assert.equal(inline('a <b> & "c"'), 'a &lt;b&gt; &amp; &quot;c&quot;');
});

test('legal sources: effective date, final (no draft note, no open brackets), no arbitration paragraph, Austin\'s pet wording', async () => {
  for (const f of ['privacy.md', 'terms.md']) {
    const md = await read('content/legal/' + f);
    assert.match(md, /Effective date: November 30, 2026/);
    assert.doesNotMatch(md, /DRAFT for review/);
    assert.deepEqual(parseLegal(md).openBrackets, [], f + ' still has open brackets');
    assert.doesNotMatch(md, /arbitrat/i);
    assert.doesNotMatch(md, /truvi/i);
  }
  const terms = await read('content/legal/terms.md');
  assert.match(terms, /\*\*Type the number of pets in the message box when you book\.\*\* When you book, type how many pets are coming in the message box on the booking page, and we'll add the pet fee after booking\./);
  assert.doesNotMatch(terms, /Tell us how many/);
  assert.doesNotMatch(terms, /Add pets at checkout/);
});

test('built site: /privacy and /terms pages, footer links on every page, sitemap', async (t) => {
  const has = await read('dist/index.html').catch(() => null);
  if (!has) return t.skip('run `npm run build` first');
  const priv = await read('dist/privacy.html'), terms = await read('dist/terms.html');
  assert.match(priv, /<h1 class="ptitle">Privacy Policy<\/h1>/);
  assert.match(terms, /<h1 class="ptitle">Terms and Conditions<\/h1>/);
  for (const h of [priv, terms]) {
    assert.doesNotMatch(h, /class="draft-note"|<mark class="tbd/);
    assert.match(h, /<link rel="canonical" href="https:\/\/12pointgetaways\.com\/(privacy|terms)">/);
  }
  const pages = [];
  const walk = async (dir) => { for (const e of await readdir(new URL(dir, root), { withFileTypes: true })) {
    if (e.isDirectory()) await walk(dir + e.name + '/'); else if (e.name.endsWith('.html')) pages.push(dir + e.name);
  } };
  await walk('dist/');
  assert.ok(pages.length > 10);
  for (const p of pages) {
    const h = await read(p);
    assert.match(h, /<a href="\/privacy">Privacy Policy<\/a> · <a href="\/terms">Terms<\/a><\/div>\s*<\/footer>/, p);
    assert.match(h, /\(405\) 730-5762/, p);
    assert.match(h, /team@12pointgetaways\.com/, p);
  }
  const sm = await read('dist/sitemap.xml');
  assert.match(sm, /<loc>https:\/\/12pointgetaways\.com\/privacy<\/loc>/);
  assert.match(sm, /<loc>https:\/\/12pointgetaways\.com\/terms<\/loc>/);
});
