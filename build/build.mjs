// Builds the static site into dist/. Run: node build/build.mjs
// With HOSTFULLY_API_KEY set (Netlify), listing data comes live from Hostfully; without it, from data/fixture.json.
import { mkdir, writeFile, readFile, rm, cp } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, homes, guides, amenityLabels, highlightOrder, stayTypes, listingLinks as configListingLinks, manualRatings } from '../site.config.mjs';
import { fetchProperties, fetchReviews } from './hostfully.mjs';
import { combineRatings, tenPointScales, manualRating, formatAsOf, sampleRatingsAllowed, formatAverage, formatCount, listingLinks, RATING_SOURCES } from '../lib/ratings.mjs';
import { petRuleText, petNoteHtml } from '../lib/pets.mjs';
import { EMAIL_CONSENT_TEXT, SMS_CONSENT_TEXT, CONSENT_LINKS, MESSAGES } from '../lib/signup-consent.mjs';
import { parseLegal } from '../lib/legal-md.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const today = new Date().toISOString().slice(0, 10);

// ---------- helpers ----------
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = (path) => site.domain + path;
const hour = (h) => (h == null ? '' : `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`);
const money = (n) => '$' + Math.round(Number(n)).toLocaleString('en-US');
const jsonld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const plural = (n, word) => `${n} ${word}${Number(n) === 1 ? '' : 's'}`;

async function write(path, content) {
  const file = join(out, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

// ---------- data ----------
async function loadData() {
  const uids = homes.map((h) => h.uid);
  if (process.env.HOSTFULLY_API_KEY) {
    console.log('Pulling listings from Hostfully…');
    return fetchProperties(uids);
  }
  console.log('No HOSTFULLY_API_KEY: building from data/fixture.json');
  const fx = JSON.parse(await readFile(join(root, 'data/fixture.json'), 'utf8'));
  return uids.map((uid) => {
    const p = fx.properties.find((x) => x.uid === uid);
    if (!p) throw new Error(`fixture has no property ${uid}`);
    return p;
  });
}

function normalize(raw, cfg) {
  const d = raw.detail, a = d.availability || {}, desc = raw.description || {};
  const summaryLines = String(desc.summary || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const highlights = highlightOrder.filter((c) => raw.amenities.includes(c)).slice(0, 6).map((c) => amenityLabels[c]);
  // Curated order (highlights first, then the order of amenityLabels); plain Wi-Fi dropped when a speed is listed.
  const has = new Set(raw.amenities);
  if (has.has('HAS_WIFI_SPEED_500') || has.has('HAS_WIFI_SPEED_250')) has.delete('HAS_INTERNET_WIFI');
  if (has.has('HAS_SMART_TV')) has.delete('HAS_TV');
  const named = [...new Set([...highlightOrder, ...Object.keys(amenityLabels)])].filter((c) => has.has(c)).map((c) => amenityLabels[c]);
  const petRule = (raw.rules || []).find((r) => r.rule === 'ALLOWS_PETS' && !/not set/i.test(r.description || ''));
  return {
    ...cfg,
    url: `/stays/${cfg.slug}/`,
    bedrooms: d.bedrooms, beds: d.beds, bathrooms: d.bathrooms, guests: a.maxGuests,
    sqft: d.area?.unitType === 'SQUARE_FEET' ? d.area.size : null,
    rate: d.pricing?.dailyRate, checkIn: a.checkInTimeStart, checkOut: a.checkOutTime, minStay: a.minimumStay,
    address: d.address || {}, bookUrl: brandedBookUrl(d.webLink, raw.uid),
    photos: (raw.photos || []).filter((p) => p.largeScaleImageUrl).map((p) => ({ src: p.largeScaleImageUrl, alt: p.description || '' })),
    summaryLines: summaryLines.slice(1).filter((l) => !/^book now/i.test(l) && !/^ideal for/i.test(l)),
    space: desc.space || '', neighbourhood: desc.neighbourhood || '',
    amenityCount: raw.amenities.filter((c) => c.startsWith('HAS_') || c.startsWith('IS_')).length,
    highlights, namedAmenities: named, pets: !!petRule,
  };
}

// Hostfully hands back some links on book.hostfully.com and some on our white-labelled book.12pointgetaways.com.
// Send every guest to the branded one so checkout stays on our domain.
function brandedBookUrl(webLink, uid) {
  const tail = String(webLink || '').split(`/property-details/${uid}`)[1];
  return `https://book.12pointgetaways.com/property-details/${uid}${tail ?? ''}`;
}


// Hostfully Booking Widget (Hostfully's public script; no API key in the browser). One widget per page.
// The widget is used only for dates, guests and the live price. Our own "Book now" opens the home's page on
// book.12pointgetaways.com with arrival/departure/guests filled in (Hostfully's documented URL params).
// Resilience: the plain "Check dates and book" link is in the HTML from the start, and Hostfully's scripts load async
// in the background. The link is swapped for the widget only once the widget has really rendered (its form and date
// inputs exist). If the scripts are slow, hang, fail, or the widget's data calls fail, the link simply stays.
const HOSTFULLY_WIDGET_ROOT = 'https://platform.hostfully.com/';
const WIDGET_TIMEOUT_MS = 8000;
function bookingWidget(h) {
  const config = {
    type: 'agency', fields: [], showAvailability: true, lang: 'US', minStay: true, price: true,
    hidePriceWithoutDates: false, cc: false, emailClient: false, saveCookie: true, showDynamicMinStay: true,
    backgroundColor: '#FFFFFF', buttonSubmit: { label: 'Book now', backgroundColor: '#1F6FCC' },
    showPriceDetailsLink: true, showGetQuoteLink: false, labelColor: '#1F6FCC', showTotalWithoutSD: true,
    redirectURL: false, showDiscount: true, includeReferrerToRequest: true, customDomainName: null, source: null,
    aid: 'ORB-49587220416635719', clickID: null,
  };
  const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<a id="book-fallback" class="btn btn-blue btn-lg btn-block" href="${esc(h.bookUrl)}" rel="nofollow">Check dates and book</a>
<div id="leadWidget" class="hf-widget" data-property="${esc(h.uid)}" hidden></div>
<button type="button" id="book-continue" class="btn btn-blue btn-lg btn-block" hidden>Book now</button>
<p id="book-msg" class="muted small" role="status" aria-live="polite"></p>
<script>
(function () {
  var ROOT = ${js(HOSTFULLY_WIDGET_ROOT)}, UID = ${js(h.uid)}, CONFIG = ${js(config)}, TIMEOUT = ${WIDGET_TIMEOUT_MS};
  var bookUrl = ${js(h.bookUrl)};
  var el = document.getElementById('leadWidget');
  var link = document.getElementById('book-fallback');
  var btn = document.getElementById('book-continue');
  var msg = document.getElementById('book-msg');
  var done = false;

  // Keep (or go back to) the plain link. Used on any failure or timeout.
  function giveUp() { if (done) return; done = true; el.hidden = true; el.innerHTML = ''; btn.hidden = true; link.hidden = false; }
  // The widget really rendered: its form and both date inputs exist.
  function ready() { return !!el.querySelector('form.orbirental-capture-widget-form input[name=checkIn]') && !!el.querySelector('input[name=checkOut]'); }
  function show() { if (done) return; done = true; link.hidden = true; el.hidden = false; btn.hidden = false; }

  function load(src, next) {
    var s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = next; s.onerror = giveUp;
    document.head.appendChild(s);
  }
  function init() {
    if (done) return;
    try { if (typeof Widget !== 'function' || typeof Pikaday !== 'function') throw new Error('widget script missing'); new Widget('leadWidget', UID, CONFIG); }
    catch (e) { giveUp(); return; }
    // The widget builds its form only after its data call (getproperty) answers. Wait for it, up to the timeout.
    var t0 = Date.now();
    (function poll() { if (done) return; if (ready()) return show(); if (Date.now() - t0 > TIMEOUT) return giveUp(); setTimeout(poll, 200); })();
  }
  var timer = setTimeout(function () { if (!ready()) giveUp(); }, TIMEOUT + 4000);
  load(ROOT + 'assets/js/pikaday.js', function () { load(ROOT + 'assets/js/leadCaptureWidget_2.0.js', init); });

  function val(n) { var f = el.querySelector('[name=' + n + ']'); return f ? String(f.value || '').trim() : ''; }
  function nights(a, d) { var x = Date.parse(a + 'T00:00:00Z'), y = Date.parse(d + 'T00:00:00Z'); return Math.round((y - x) / 86400000); }
  function minStay() { var m = el.querySelector('.minimum-stay-span'); var n = m ? parseInt(m.textContent, 10) : NaN; return n > 0 ? n : 1; }
  function go() {
    msg.textContent = '';
    var a = val('checkIn'), d = val('checkOut'), g = val('guests');
    var err = el.querySelector('.orbirental-capture-widget-error-dates');
    var iso = /^\\d{4}-\\d{2}-\\d{2}$/;
    if (!iso.test(a) || !iso.test(d)) { msg.textContent = 'Pick your check-in and checkout dates first.'; var ci = el.querySelector('[name=checkIn]'); if (ci) ci.focus(); return; }
    var n = nights(a, d);
    if (!(n > 0)) { msg.textContent = 'Checkout has to be after check-in.'; return; }
    var min = minStay();
    if (n < min) { msg.textContent = 'Minimum stay is ' + min + ' nights for these dates. Pick a later checkout.'; return; }
    if (err && err.offsetParent !== null && err.textContent.trim()) { msg.textContent = err.textContent.trim(); return; }
    var u = new URL(bookUrl); u.searchParams.set('arrival', a); u.searchParams.set('departure', d); if (/^\\d+$/.test(g)) u.searchParams.set('guests', g);
    window.location.href = u.toString();
  }
  btn.addEventListener('click', go);
  el.addEventListener('change', function () { msg.textContent = ''; });
  el.addEventListener('click', function () { msg.textContent = ''; });
  // Never submit Hostfully's widget form (Enter key included); use our button instead.
  el.addEventListener('submit', function (ev) { ev.preventDefault(); ev.stopPropagation(); go(); }, true);
})();
</script>`;
}

const specs = (h) => [plural(h.bedrooms, 'bedroom'), plural(h.beds, 'bed'), plural(h.bathrooms, 'bath'), `sleeps ${h.guests}`].join(' · ');
const altFor = (h, p, i) => p.alt || `${h.name}, photo ${i + 1}`;

// ---------- footer signup ----------
// Posts to the signup function (netlify/functions/signup.mjs), which saves to the guest list in Supabase.
// Works without JS (plain form post, the function answers with a small page). With JS it stays on the page.
// See docs/signup.md.
// The consent text exactly as stored, with "Terms (...)" and "Privacy Policy (...)" turned into links (new tab, so the
// form isn't lost). Removing the tags gives back the stored string, escaped; test/signup.test.mjs checks that.
function consentHtml(text) {
  let html = esc(text);
  for (const [words, href] of CONSENT_LINKS) html = html.replace(esc(words), `<a href="${href}" target="_blank" rel="noopener">${esc(words)}</a>`);
  return html;
}

function signupBox(path) {
  return `<div class="signup">
<h2>Get direct-booking deals</h2>
<p>Open dates and returning-guest rates, a couple of emails a month.</p>
<form class="signup-form" method="post" action="/api/signup" novalidate>
<input type="hidden" name="source" value="${esc(path)}">
<div class="su-hp" aria-hidden="true"><label for="su-website">Leave this empty</label><input id="su-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>
<label class="sr" for="su-email">Email address</label>
<input id="su-email" name="email" type="email" required placeholder="you@email.com" autocomplete="email" maxlength="254">
<label class="sr" for="su-phone">Mobile phone, optional, for texts</label>
<input id="su-phone" name="phone" type="tel" placeholder="Mobile (optional, for texts)" autocomplete="tel" inputmode="tel" maxlength="20">
<label class="su-check"><input type="checkbox" name="email_consent" value="yes"><span>${consentHtml(EMAIL_CONSENT_TEXT)}</span></label>
<label class="su-check"><input type="checkbox" name="sms_consent" value="yes"><span>${consentHtml(SMS_CONSENT_TEXT)}</span></label>
<button class="btn btn-dark su-btn" type="submit">Sign up</button>
<p class="signup-msg" role="status" aria-live="polite"></p>
</form>
</div>
<script>
(function () {
  var form = document.querySelector('.signup-form');
  if (!form || !window.fetch) return;
  var msg = form.querySelector('.signup-msg'), btn = form.querySelector('.su-btn'), busy = false;
  var M = ${JSON.stringify({ ok: MESSAGES.ok, error: MESSAGES.error, badEmail: MESSAGES.badEmail, needPhone: MESSAGES.needPhone, needConsent: MESSAGES.needConsent }).replace(/</g, '\\u003c')};
  function show(text, ok) { msg.textContent = text; msg.className = 'signup-msg ' + (ok ? 'is-ok' : 'is-err'); }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (busy) return;
    var email = form.email.value.trim(), phone = form.phone.value.trim();
    if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)) return show(M.badEmail, false);
    if (form.sms_consent.checked && !phone) return show(M.needPhone, false);
    if (!form.email_consent.checked && !form.sms_consent.checked) return show(M.needConsent, false);
    busy = true; btn.disabled = true; btn.textContent = 'Signing up…'; show('', true);
    fetch(form.action, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(form)).toString() })
      .then(function (r) { return r.json().catch(function () { return { ok: false, message: M.error }; }); })
      .then(function (d) { show(d.message || M.error, !!d.ok); if (d.ok) form.reset(); })
      .catch(function () { show(M.error, false); })
      .then(function () { busy = false; btn.disabled = false; btn.textContent = 'Sign up'; });
  });
})();
</script>`;
}

// ---------- layout ----------
function layout({ title, description, path, body, schema = [], image, noindex = false }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url(path)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(path)}">
${image ? `<meta property="og:image" content="${esc(image)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
${schema.map(jsonld).join('\n')}
</head>
<body>
<header class="top"><div class="wrap top-in">
<a class="brand" href="/" aria-label="${esc(site.name)} home"><img class="logo" src="/logo-12pg-horizontal.png" alt="${esc(site.name)}" width="547" height="120"></a>
<nav class="nav" aria-label="Main">
<div class="nav-drop">
<a href="/#stays">Stays</a>
<div class="nav-drop-list">
<a href="/#stays">All stays</a>
${homesData.map((h) => `<a href="${h.url}">${esc(h.name)}</a>`).join('')}
</div>
</div>
<div class="nav-drop">
<a href="/guides/">OKC guides</a>
<div class="nav-drop-list">
<a href="/guides/">All guides</a>
${publishedGuides.map((g) => `<a href="/guides/${g.slug}/">${esc(g.place)}</a>`).join('')}
</div>
</div>
<a href="/#faq">FAQ</a>
</nav>
<a class="btn btn-dark" href="/#stays">Book direct</a>
</div></header>
<main>
${body}
</main>
<footer class="foot"><div class="wrap foot-in">
${signupBox(path)}
<div class="foot-links">
<div><h2>Stays</h2>${homesData.map((h) => `<a href="${h.url}">${esc(h.name)}</a>`).join('')}</div>
<div><h2>Guides</h2><a href="/guides/">OKC guides</a>${publishedGuides.map((g) => `<a href="/guides/${g.slug}/">${esc(g.place)}</a>`).join('')}</div>
<div><h2>More</h2>${Object.entries(stayTypes).map(([k, v]) => `<a href="/stays/for/${k}/">${esc(v.label)}</a>`).join('')}<a href="/#faq">FAQ</a></div>
</div>
</div>
<div class="wrap small">© ${new Date().getFullYear()} ${esc(site.name)} · ${esc(site.city)}, ${esc(site.region)}${site.phone ? ' · ' + esc(site.phone) : ''}${site.email ? ' · ' + `<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ''} · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms</a></div>
</footer>
</body>
</html>`;
}

const orgSchema = () => ({
  '@context': 'https://schema.org', '@type': 'LodgingBusiness', '@id': url('/#org'), name: site.name, url: site.domain,
  address: { '@type': 'PostalAddress', addressLocality: site.city, addressRegion: site.region, addressCountry: 'US' },
  ...(site.phone && { telephone: site.phone }), ...(site.email && { email: site.email }),
  ...(site.sameAs.length || site.googleBusinessProfileUrl ? { sameAs: [...site.sameAs, site.googleBusinessProfileUrl].filter(Boolean) } : {}),
});
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(path) })) });
const faqSchema = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

// Combined guest rating (Airbnb + Vrbo + Booking.com, on a 5-point scale). Numbers and links only, never review text.
// See docs/ratings.md. Hidden when a home has no rated reviews or the reviews call failed.
const ratingLabel = (r) => `Average ${formatAverage(r.average)} out of 5 from ${formatCount(r.count)} on ${Object.keys(r.sources).map((k) => RATING_SOURCES[k]).join(', ')}${r.asOf ? `, as of ${formatAsOf(r.asOf, 'long')}` : ''}`;
const ratingText = (r) => `<span class="star" aria-hidden="true">★</span> <strong>${formatAverage(r.average)}</strong> · ${esc(formatCount(r.count))}${r.sample ? ' <em class="sample">sample data</em>' : ''}`;
function ratingCardLine(h) {
  return h.rating ? `<span class="rating" title="${esc(ratingLabel(h.rating))}"><span class="sr">${esc(ratingLabel(h.rating))}</span><span aria-hidden="true">${ratingText(h.rating)}</span></span>` : '';
}
function ratingBlock(h) {
  if (!h.rating) return '';
  const r = h.rating;
  const from = Object.keys(r.sources).map((k) => RATING_SOURCES[k]);
  const links = h.listingLinks.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="nofollow noopener">${esc(l.label)}</a>`);
  return `<div class="prating"><p class="rating"><span class="sr">${esc(ratingLabel(r))}</span><span aria-hidden="true">${ratingText(r)}</span> <span class="muted">from guests on ${esc(from.join(', ').replace(/, ([^,]*)$/, ' and $1'))}${r.asOf ? `, as of ${esc(formatAsOf(r.asOf))}` : ''}</span></p>
${links.length ? `<p class="rating-links muted small">See reviews on ${links.join(' · ')}</p>` : ''}</div>`;
}

function card(h, eager = false) {
  const p = h.photos[0];
  return `<a class="card" href="${h.url}">
<div class="card-img">${p ? `<img src="${esc(p.src)}" alt="${esc(altFor(h, p, 0))}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">` : ''}<span class="pill">${esc(h.tag)}</span></div>
<div class="card-body"><span class="card-name">${esc(h.name)}</span><span class="muted">${esc(h.area)}</span><span class="muted">${esc(specs(h))}</span>${ratingCardLine(h)}${h.rate ? `<span class="price"><strong>from ${money(h.rate)}</strong> night</span>` : ''}</div>
</a>`;
}

const siteFaq = [
  { q: 'Why is it cheaper to book here than on Airbnb?', a: 'When you book direct there is no booking-site fee in the middle, so we pass the savings to you.' },
  { q: 'Where are your Oklahoma City vacation rentals?', a: 'All six vacation rentals are in Oklahoma City: Sunset at 65th near Lake Hefner and Baptist Hospital, Stratford in northwest Oklahoma City, Cozy Nest near Chisholm Creek, and The Arches near the Western Avenue District.' },
  { q: 'What is the cancellation policy?', a: site.cancellation },
  { q: 'Is checkout secure?', a: 'Yes. Payment runs through Stripe in our booking system. After booking you get a quick ID check and the rental agreement by email.' },
  { q: 'When are check-in and checkout?', a: 'Check-in is after 4 PM and checkout is by 11 AM.' },
];

// ---------- pages ----------
function homePage() {
  const totalGuests = Math.max(...homesData.map((h) => h.guests));
  const hero = homesData[0].photos[0];
  const body = `
<section class="wrap hero">
<div class="hero-media">${hero ? `<img src="${esc(hero.src)}" alt="${esc(altFor(homesData[0], hero, 0))}" fetchpriority="high">` : ''}</div>
<div class="hero-text">
<h1>Vacation rentals in Oklahoma City.<br>Book direct and pay less.</h1>
<p>${homesData.length} Oklahoma City vacation rentals across northwest OKC and near the Western Avenue District, from a 1-bedroom near Baptist Hospital to a 4-bedroom with a hot tub that sleeps ${totalGuests}. Same homes as on Airbnb, lower price here.</p>
<a class="btn btn-blue btn-lg" href="#stays">See the homes</a>
</div>
</section>
<section class="wrap trust">
<span>Lower price than Airbnb</span><span>Secure checkout</span><span>Full refund 14+ days before check-in</span><span>Local hosts in OKC</span>
</section>
<section id="stays" class="wrap block">
<h2>Oklahoma City vacation rentals</h2>
<div class="grid cards">${homesData.map((h, i) => card(h, i < 2)).join('')}</div>
</section>
<section class="wrap block">
<h2>Find the right stay</h2>
<div class="grid tiles">${Object.entries(stayTypes).map(([k, v]) => `<a class="tile" href="/stays/for/${k}/"><strong>${esc(v.label)}</strong><span class="muted">${esc(v.blurb)}</span></a>`).join('')}</div>
</section>
<section class="wrap block">
<h2>Explore Oklahoma City</h2>
<div class="chips">${publishedGuides.map((g) => `<a class="chip" href="/guides/${g.slug}/">${esc(g.place)}</a>`).join('')}</div>
</section>
<section id="faq" class="wrap block">
<h2>Questions before you book</h2>
<div class="grid faq">${siteFaq.map((f) => `<div><h3>${esc(f.q)}</h3><p class="muted">${esc(f.a)}</p></div>`).join('')}</div>
</section>`;
  return layout({
    title: `${site.name} | Vacation rentals in Oklahoma City, book direct`,
    description: `Book ${homesData.length} Oklahoma City vacation rentals direct and pay less than Airbnb. Homes with hot tubs and game rooms, sleeping up to ${totalGuests}. Near Lake Hefner, Chisholm Creek and Baptist Hospital.`,
    path: '/', body, image: hero?.src,
    schema: [orgSchema(), faqSchema(siteFaq), { '@context': 'https://schema.org', '@type': 'ItemList',
      itemListElement: homesData.map((h, i) => ({ '@type': 'ListItem', position: i + 1, url: url(h.url), name: h.name })) }],
  });
}

function spaceHtml(text) {
  return text.split(/\n{2,}/).map((block) => {
    const t = block.trim();
    const head = t.match(/^☆+\s*(.+?)\s*☆+$/);
    if (head) return `<h3>${esc(head[1].charAt(0) + head[1].slice(1).toLowerCase())}</h3>`;
    return t ? `<p>${esc(t).replace(/\n/g, '<br>')}</p>` : '';
  }).join('');
}

function propertyPage(h) {
  const others = homesData.filter((x) => x.slug !== h.slug).slice(0, 3);
  const g5 = h.photos.slice(0, 5);
  const faq = [
    { q: `How many people does ${h.name} sleep?`, a: `Up to ${h.guests} guests, with ${plural(h.bedrooms, 'bedroom')} and ${plural(h.beds, 'bed')}.` },
    { q: 'What time are check-in and checkout?', a: `Check-in is after ${hour(h.checkIn)} and checkout is by ${hour(h.checkOut)}.` },
    { q: 'What is the cancellation policy?', a: site.cancellation },
  ];
  const guideLinks = h.guides.map((s) => publishedGuides.find((g) => g.slug === s)).filter(Boolean);
  const body = `
<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/#stays">Oklahoma City stays</a> › ${esc(h.name)}</nav>
<h1 class="ptitle">${esc(h.name)}: ${esc(h.headline)}</h1>
<p class="muted">${esc(specs(h))}${h.sqft ? ` · ${h.sqft.toLocaleString('en-US')} sq ft` : ''}</p>
${ratingBlock(h)}
<div class="gallery">${g5.map((p, i) => `<img class="${i === 0 ? 'g-big' : 'g-sm'}" src="${esc(p.src)}" alt="${esc(altFor(h, p, i))}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`).join('')}
${h.photos.length > 5 ? `<a class="btn btn-light g-all" href="#photos">Show all ${h.photos.length} photos</a>` : ''}</div>
<div class="pgrid">
<div class="pmain">
<p class="lead">${esc(h.intro)}</p>
${h.highlights.length ? `<ul class="highlights">${h.highlights.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
${h.summaryLines.length ? `<section><h2>At a glance</h2><ul class="ticks">${h.summaryLines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></section>` : ''}
${h.space ? `<section class="prose"><h2>Inside the home</h2>${spaceHtml(h.space)}</section>` : ''}
<section><h2>What this home offers</h2><ul class="amen">${h.namedAmenities.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
${h.amenityCount > h.namedAmenities.length ? `<p class="muted">Plus ${h.amenityCount - h.namedAmenities.length} more, from kitchen basics to toiletries.</p>` : ''}</section>
<section><h2>Location</h2><p>${esc(h.area)}, ${esc(h.address.city || site.city)}, ${esc(h.address.state || site.region)}. ${esc(h.neighbourhood)}</p>
${guideLinks.length ? `<p>${guideLinks.map((g) => `<a href="/guides/${g.slug}/">Guide: staying near ${esc(g.place)}</a>`).join(' · ')}</p>` : ''}</section>
<section><h2>Things to know</h2><div class="grid know">
<div><h3>House rules</h3><p class="muted">Check-in after ${hour(h.checkIn)}<br>Checkout by ${hour(h.checkOut)}${h.minStay > 1 ? `<br>${h.minStay}-night minimum` : ''}<br>No smoking or parties<br>${petRuleText(h)}</p></div>
<div><h3>Booking</h3><p class="muted">Quick ID check and rental agreement by email after you book.<br>${esc(site.cancellation)}</p></div>
</div></section>
<section><h2>Questions about ${esc(h.name)}</h2>${faq.map((f) => `<h3>${esc(f.q)}</h3><p class="muted">${esc(f.a)}</p>`).join('')}</section>
${h.photos.length > 5 ? `<section id="photos"><h2>All photos</h2><div class="allphotos">${h.photos.map((p, i) => `<img src="${esc(p.src)}" alt="${esc(altFor(h, p, i))}" loading="lazy" decoding="async">`).join('')}</div></section>` : ''}
<section><h2>More homes nearby</h2><div class="grid cards small-cards">${others.map((o) => card(o)).join('')}</div></section>
</div>
<aside class="book" id="book">
<div class="book-top">${h.rate ? `<span class="book-price"><strong>from ${money(h.rate)}</strong> night</span>` : ''}<span class="badge">Lower than Airbnb</span></div>
${h.rating ? `<p class="book-rating small">${ratingCardLine(h)}</p>` : ''}
<p class="muted small">Pick your dates and guests to see the full price, including fees and taxes.</p>
${bookingWidget(h)}
${petNoteHtml(h)}
<p class="muted small center">Secure checkout by Stripe. <a href="${esc(h.bookUrl)}" rel="nofollow">Trouble with dates? Use our booking page.</a></p>
</aside>
</div>
</div>
<div class="mobile-bar">${h.rate ? `<span><strong>from ${money(h.rate)}</strong> night</span>` : '<span></span>'}<a class="btn btn-blue" href="#book">Check dates</a></div>`;
  const rental = {
    '@context': 'https://schema.org', '@type': 'VacationRental', '@id': url(h.url + '#rental'), name: h.name, url: url(h.url),
    identifier: h.uid, description: h.intro, brand: { '@id': url('/#org') },
    image: h.photos.slice(0, 8).map((p) => p.src),
    address: { '@type': 'PostalAddress', addressLocality: h.address.city || site.city, addressRegion: h.address.state || site.region, postalCode: h.address.zipCode, addressCountry: 'US' },
    ...(h.address.latitude && { latitude: h.address.latitude, longitude: h.address.longitude }),
    checkinTime: h.checkIn != null ? `${String(h.checkIn).padStart(2, '0')}:00:00` : undefined,
    checkoutTime: h.checkOut != null ? `${String(h.checkOut).padStart(2, '0')}:00:00` : undefined,
    containsPlace: { '@type': 'Accommodation', additionalType: 'EntirePlace', occupancy: { '@type': 'QuantitativeValue', value: h.guests },
      numberOfBedrooms: h.bedrooms, numberOfBathroomsTotal: Number(h.bathrooms),
      ...(h.sqft && { floorSize: { '@type': 'QuantitativeValue', value: h.sqft, unitCode: 'FTK' } }),
      amenityFeature: h.namedAmenities.map((n) => ({ '@type': 'LocationFeatureSpecification', name: n, value: true })) },
    ...(h.rating && !h.rating.sample ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: h.rating.average, reviewCount: h.rating.count, bestRating: 5, worstRating: 1 } } : {}),
  };
  return layout({
    title: h.seoTitle.length + site.name.length + 3 <= 65 ? `${h.seoTitle} | ${site.name}` : h.seoTitle,
    description: h.seoDescription || `${h.intro.slice(0, 150).replace(/\s+\S*$/, '')}… Book direct for less than Airbnb.`,
    path: h.url, body, image: h.photos[0]?.src,
    schema: [orgSchema(), rental, crumbs([['Home', '/'], ['Oklahoma City stays', '/#stays'], [h.name, h.url]]), faqSchema(faq)],
  });
}

function stayTypePage(key) {
  const t = stayTypes[key];
  const list = homesData.filter((h) => h.goodFor.includes(key));
  const path = `/stays/for/${key}/`;
  const body = `<div class="wrap block">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › ${esc(t.label)}</nav>
<h1 class="ptitle">${esc(t.label)}: Oklahoma City vacation rentals</h1>
<p class="lead">${esc(t.blurb)} ${list.length === 1 ? 'This home is' : `These ${list.length} homes are`} the best fit, and booking direct costs less than Airbnb.</p>
<div class="grid cards">${list.map((h) => card(h)).join('')}</div>
</div>`;
  return { path, html: layout({ title: `${t.label} | Oklahoma City vacation rentals`, description: `${t.blurb} Oklahoma City vacation rentals from ${site.name}. Book direct.`, path, body,
    schema: [crumbs([['Home', '/'], [t.label, path]])] }) };
}

function guidePage(g) {
  const list = g.homes.map((s) => homesData.find((h) => h.slug === s)).filter(Boolean);
  const path = `/guides/${g.slug}/`;
  const body = `<article class="wrap narrow block">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/guides/">OKC guides</a> › ${esc(g.place)}</nav>
<h1 class="ptitle">${esc(g.title)}</h1>
<p class="answer">${esc(g.answer)}</p>
<p class="muted small">Updated ${today} · Written by the ${esc(site.name)} team in Oklahoma City</p>
<section><h2>Homes near ${esc(g.place)}</h2><div class="grid cards small-cards">${list.map((h) => card(h)).join('')}</div></section>
${g.sections.map((s) => `<section><h2>${esc(s.h)}</h2><p>${esc(s.p)}</p></section>`).join('')}
<section><h2>${esc(g.place)} FAQ</h2>${g.faq.map((f) => `<h3>${esc(f.q)}</h3><p class="muted">${esc(f.a)}</p>`).join('')}</section>
</article>`;
  return { path, html: layout({ title: g.title.length + site.name.length + 3 <= 65 ? `${g.title} | ${site.name}` : g.title, description: g.answer.slice(0, 155), path, body, image: list[0]?.photos[0]?.src,
    schema: [crumbs([['Home', '/'], ['OKC guides', '/guides/'], [g.place, path]]), faqSchema(g.faq)] }) };
}

function guidesIndex() {
  const body = `<div class="wrap block"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › OKC guides</nav>
<h1 class="ptitle">Oklahoma City guides</h1><p class="lead">Where to stay near the places our guests go most, with the closest homes for each.</p>
<div class="grid tiles">${publishedGuides.map((g) => `<a class="tile" href="/guides/${g.slug}/"><strong>${esc(g.place)}</strong><span class="muted">${esc(g.answer.slice(0, 110))}…</span></a>`).join('')}</div></div>`;
  return layout({ title: `Oklahoma City guides | ${site.name}`, description: 'Where to stay near Lake Hefner, Chisholm Creek and more — Oklahoma City vacation rentals from 12 Point Getaways.', path: '/guides/', body });
}

// /privacy and /terms, from content/legal/*.md (Harvey's text). See docs/legal-pages.md.
// Written as privacy.html / terms.html so the address is exactly /privacy and /terms (Netlify serves /x from x.html).
async function legalPage(file) {
  const { meta, html, openBrackets } = parseLegal(await readFile(join(root, 'content/legal', file), 'utf8'));
  if (openBrackets.length) console.warn(`Warning: ${meta.path} still has ${openBrackets.length} bracket(s) to fill before launch: ${openBrackets.join(' | ')}`);
  const body = `<article class="wrap narrow block legal">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › ${esc(meta.title)}</nav>
<h1 class="ptitle">${esc(meta.title)}</h1>
<p class="muted legal-brand">${esc(site.name)}</p>
${html}
</article>`;
  return { path: meta.path, html: layout({ title: `${meta.title} | ${site.name}`, description: meta.description, path: meta.path, body,
    schema: [crumbs([['Home', '/'], [meta.title, meta.path]])] }) };
}

function llmsTxt() {
  return `# ${site.name}

> ${site.name} rents ${homesData.length} vacation homes in northwest Oklahoma City, Oklahoma. Guests can book direct at ${site.domain} for less than on Airbnb, with secure Stripe checkout.

## Policies
- Check-in after 4 PM, checkout by 11 AM
- Cancellation: ${site.cancellation}
- Guests complete an ID check and rental agreement after booking

## Homes
${homesData.map((h) => `- [${h.name}](${url(h.url)}): ${h.intro} ${specs(h)}.${h.rate ? ` From ${money(h.rate)} a night.` : ''}`).join('\n')}

## Local guides
${publishedGuides.map((g) => `- [${g.title}](${url('/guides/' + g.slug + '/')}): ${g.answer}`).join('\n')}
`;
}

function sitemap(paths) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `<url><loc>${url(p)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
}

// Ratings and listing links. Live builds read each home's reviews from Hostfully (GET only); a failure on one home
// only hides that home's rating and never fails the build. Without the Hostfully key there are no real reviews, so
// no ratings are shown, unless SHOW_SAMPLE_RATINGS=1 asks for the fake fixture ones (labelled, never in production).
// A home with an entry in manualRatings (site.config.mjs) shows those hand-entered numbers instead, with or without the key.
async function addRatings(list, rawList) {
  // Off switch: RATINGS_ENABLED=false in Netlify hides every rating and link line (no review calls) on the next build.
  if (process.env.RATINGS_ENABLED === 'false') {
    console.log('RATINGS_ENABLED=false: ratings and listing links left off');
    for (const h of list) { h.rating = null; h.listingLinks = []; }
    return;
  }
  const live = !!process.env.HOSTFULLY_API_KEY;
  const sampleOk = !live && sampleRatingsAllowed(process.env);
  if (!live && !sampleOk) console.log('No real review data (no HOSTFULLY_API_KEY): homes without a manual rating get none. SHOW_SAMPLE_RATINGS=1 shows the fake sample ones.');
  const reviewsByHome = [];
  const manualByHome = [];
  for (const [i, h] of list.entries()) {
    const { links, warnings } = listingLinks(rawList[i].detail, configListingLinks?.[h.slug]);
    for (const w of warnings) console.warn(`Warning: ${h.name}: ${w}`);
    h.listingLinks = links;
    // Hand-entered numbers (manualRatings in site.config.mjs) win over the API and the sample data; no review call.
    const manual = manualRating(manualRatings?.[h.slug]);
    for (const w of manual.warnings) console.warn(`Warning: ${h.name}: ${w}`);
    manualByHome.push(manualRatings?.[h.slug] != null ? manual.rating : undefined);
    let reviews = [];
    if (manualRatings?.[h.slug] != null) { /* manual entry (or an invalid one, which hides the rating) */ }
    else if (live) {
      try { reviews = await fetchReviews(h.uid); } catch (e) { console.warn(`Warning: ${h.name}: reviews not loaded, rating hidden (${e.message})`); }
    } else if (sampleOk) reviews = rawList[i].reviews || [];
    reviewsByHome.push(reviews);
  }
  // Booking.com's and Vrbo's scales (out of 10 or 5) are decided once from every home's reviews (see lib/ratings.mjs).
  const tenScale = tenPointScales(reviewsByHome.flat());
  for (const [k, ten] of Object.entries(tenScale)) console.log(`${RATING_SOURCES[k]} ratings read as out of ${ten ? 10 : 5}`);
  for (const [i, h] of list.entries()) {
    if (manualByHome[i] !== undefined) {
      h.rating = manualByHome[i];
      console.log(h.rating ? `Rating ${h.name}: ${formatAverage(h.rating.average)} from ${h.rating.count} on ${Object.keys(h.rating.sources).join(', ')} [MANUAL, as of ${formatAsOf(h.rating.asOf)}]` : `Rating ${h.name}: manual entry not valid, hidden`);
      continue;
    }
    h.rating = combineRatings(reviewsByHome[i], { tenScale });
    if (h.rating && !live) h.rating.sample = true;
    for (const w of h.rating?.warnings || []) console.warn(`Warning: ${h.name}: ${w}`);
    console.log(h.rating ? `Rating ${h.name}: ${formatAverage(h.rating.average)} from ${h.rating.count} (${JSON.stringify(h.rating.sources)})${live ? '' : ' [SAMPLE DATA]'}` : `Rating ${h.name}: none, hidden`);
  }
}

// ---------- run ----------
let homesData = [];
const publishedGuides = guides.filter((g) => g.status === 'published');

const raw = await loadData();
homesData = raw.map((r, i) => normalize(r, homes[i]));
for (const h of homesData) if (!h.photos.length) console.warn(`Warning: ${h.name} has no photos`);
await addRatings(homesData, raw);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(join(root, 'static'), out, { recursive: true });

const paths = ['/'];
await write('index.html', homePage());
for (const h of homesData) { await write(join(h.url, 'index.html'), propertyPage(h)); paths.push(h.url); }
for (const key of Object.keys(stayTypes)) { const p = stayTypePage(key); await write(join(p.path, 'index.html'), p.html); paths.push(p.path); }
await write('guides/index.html', guidesIndex()); paths.push('/guides/');
for (const g of publishedGuides) { const p = guidePage(g); await write(join(p.path, 'index.html'), p.html); paths.push(p.path); }
for (const f of ['privacy.md', 'terms.md']) { const p = await legalPage(f); await write(p.path.slice(1) + '.html', p.html); paths.push(p.path); }
await write('404.html', layout({ title: `Page not found | ${site.name}`, description: 'Page not found.', path: '/404', noindex: true,
  body: `<div class="wrap block"><h1 class="ptitle">That page isn't here</h1><p><a href="/">See all homes</a></p></div>` }));
await write('sitemap.xml', sitemap(paths));
await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${url('/sitemap.xml')}\n`);
await write('llms.txt', llmsTxt());
console.log(`Built ${paths.length} pages into dist/`);
