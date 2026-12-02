// SEO and landing-page checks for the built site.
// Run: npm run build && npm test (these checks are skipped without dist/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { homes, guides } from '../site.config.mjs';

const root = new URL('..', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');
const publishedGuides = guides.filter((g) => g.status === 'published');

const stayPaths = homes.map((h) => `/stays/${h.slug}/`);
const guidePaths = ['/guides/', ...publishedGuides.map((g) => `/guides/${g.slug}/`)];
const stayTypePaths = ['/stays/for/groups/', '/stays/for/nurses/', '/stays/for/events/', '/stays/for/families/'];
const expectedSitemap = ['/', ...stayPaths, ...stayTypePaths, ...guidePaths, '/privacy', '/terms'];

const fileFor = (path) => {
  if (path === '/') return 'dist/index.html';
  if (path === '/privacy' || path === '/terms') return `dist${path}.html`;
  return `dist${path}index.html`;
};

const jsonLd = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1]));

const hrefs = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escRe = (s) => escHtml(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('site.config: every home has a unique title, description, headline and intro', () => {
  const titles = new Set(), descs = new Set();
  for (const h of homes) {
    assert.ok(h.seoTitle && h.seoTitle.includes('Oklahoma City Vacation Rental'), h.slug);
    assert.ok(h.seoDescription && h.seoDescription.includes('Oklahoma City vacation rental'), h.slug);
    assert.ok(h.headline && /oklahoma city vacation rental/i.test(h.headline), h.slug);
    assert.ok(h.intro && /vacation rental/i.test(h.intro), h.slug);
    assert.equal(titles.has(h.seoTitle), false, `duplicate title: ${h.seoTitle}`);
    assert.equal(descs.has(h.seoDescription), false, `duplicate description: ${h.seoDescription}`);
    titles.add(h.seoTitle);
    descs.add(h.seoDescription);
    assert.doesNotMatch(h.seoTitle + h.seoDescription + h.headline + h.intro, /edmond/i);
  }
  assert.ok(homes.some((h) => h.slug === 'sunset-at-65th-unit-a'));
});

test('built site: stay pages are the landing pages, with canonicals, unique titles and JSON-LD', async (t) => {
  const home = await read('dist/index.html').catch(() => null);
  if (!home) return t.skip('run `npm run build` first');

  const sm = await read('dist/sitemap.xml');
  for (const path of expectedSitemap) {
    assert.match(sm, new RegExp(`<loc>https://12pointgetaways\\.com${path.replaceAll('/', '\\/')}</loc>`), path);
  }
  assert.doesNotMatch(sm, /book\.12pointgetaways\.com/);
  assert.equal([...sm.matchAll(/<url>/g)].length, expectedSitemap.length);

  const pages = [];
  const walk = async (dir) => {
    for (const e of await readdir(new URL(dir, root), { withFileTypes: true })) {
      if (e.isDirectory()) await walk(dir + e.name + '/');
      else if (e.name.endsWith('.html') && e.name !== '404.html') pages.push(dir + e.name);
    }
  };
  await walk('dist/');

  const titles = new Set(), descriptions = new Set();
  for (const file of pages) {
    const html = await read(file);
    const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
    const canon = (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1] || '';
    assert.ok(title, file);
    assert.ok(desc, file);
    assert.match(html, /<link rel="canonical" href="https:\/\/12pointgetaways\.com/, file);
    assert.match(canon, /^https:\/\/12pointgetaways\.com/, file);
    assert.doesNotMatch(canon, /book\.12pointgetaways\.com/, file);
    assert.equal(titles.has(title), false, `duplicate title on ${file}: ${title}`);
    assert.equal(descriptions.has(desc), false, `duplicate meta on ${file}: ${desc}`);
    titles.add(title);
    descriptions.add(desc);
    // Header nav (desktop) and footer list every stay and published guide.
    for (const h of homes) {
      const stayHref = `/stays/${h.slug}/`.replaceAll('/', '\\/');
      assert.match(html, new RegExp(`<nav class="nav"[\\s\\S]*href="${stayHref}"`), file);
      assert.match(html, new RegExp(`<div class="foot-links">[\\s\\S]*href="${stayHref}"`), file);
    }
    for (const g of publishedGuides) {
      const gHref = `/guides/${g.slug}/`.replaceAll('/', '\\/');
      assert.match(html, new RegExp(`<nav class="nav"[\\s\\S]*href="${gHref}"`), file);
      assert.match(html, new RegExp(`<div class="foot-links">[\\s\\S]*href="${gHref}"`), file);
    }
  }

  // Homepage: keyword in title and H1; cards and chips point at stay/guide pages, not Hostfully.
  assert.match(home, /<title>12 Point Getaways \| Vacation rentals in Oklahoma City, book direct<\/title>/);
  assert.match(home, /<h1>Vacation rentals in Oklahoma City\.<br>Book direct and pay less\.<\/h1>/);
  assert.match(home, /<h2>Oklahoma City vacation rentals<\/h2>/);
  const homeMain = home.split('<footer')[0];
  assert.doesNotMatch(homeMain, /href="https:\/\/book\.12pointgetaways\.com/);
  for (const path of [...stayPaths, ...guidePaths.filter((p) => p !== '/guides/')]) {
    assert.match(home, new RegExp(`href="${path.replaceAll('/', '\\/')}"`));
  }
  assert.match(home, /href="\/stays\/sunset-at-65th-unit-a\/"/);
  const homeLd = jsonLd(home);
  assert.ok(homeLd.some((o) => o['@type'] === 'LodgingBusiness' && o.name === '12 Point Getaways'));

  // Stay pages: VacationRental + LodgingBusiness JSON-LD; Hostfully links only in the booking box / footer checkout link.
  for (const h of homes) {
    const html = await read(fileFor(`/stays/${h.slug}/`));
    assert.match(html, new RegExp(`<title>${escRe(h.seoTitle)}(?: \\\| 12 Point Getaways)?</title>`));
    assert.match(html, new RegExp(`<meta name="description" content="${escRe(h.seoDescription)}"`));
    assert.match(html, new RegExp(`<h1 class="ptitle">${escRe(h.name)}: ${escRe(h.headline)}</h1>`));
    const ld = jsonLd(html);
    assert.ok(ld.some((o) => o['@type'] === 'LodgingBusiness' && o.name === '12 Point Getaways'), h.slug);
    const rental = ld.find((o) => o['@type'] === 'VacationRental');
    assert.ok(rental, h.slug);
    assert.equal(rental.url, `https://12pointgetaways.com/stays/${h.slug}/`);
    // Cards in "More homes nearby" and any guide links go to /stays or /guides, not book.*
    const main = html.split('<aside class="book"')[0];
    assert.doesNotMatch(main, /href="https:\/\/book\.12pointgetaways\.com/, h.slug);
    const bookHrefs = hrefs(html).filter((u) => u.includes('book.12pointgetaways.com'));
    assert.ok(bookHrefs.length >= 1, h.slug);
    for (const u of bookHrefs) assert.match(html, new RegExp(`href="${u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" rel="nofollow"`), h.slug);
  }

  // Guide pages link to stay pages, not Hostfully listing URLs.
  for (const g of publishedGuides) {
    const html = await read(fileFor(`/guides/${g.slug}/`));
    assert.doesNotMatch(html, /href="https:\/\/book\.12pointgetaways\.com/);
    const mentioned = homes.filter((h) => (g.homes || []).includes(h.slug));
    for (const h of mentioned) assert.match(html, new RegExp(`href="/stays/${h.slug}/"`));
  }
});
