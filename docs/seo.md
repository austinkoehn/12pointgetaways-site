# Search and landing pages

Stay pages at `/stays/...` are the public landing pages for each home. The homepage, header, footer and guides link to those pages, not to the Hostfully booking URLs on `book.12pointgetaways.com`. Booking buttons and the "Check dates and book" fallback on a stay page still go to Hostfully for checkout. Do not change that booking flow here.

## What each page should have

- A unique `<title>` and meta description, written in `site.config.mjs` (`seoTitle`, `seoDescription`, `headline`, `intro`) for homes, and in `build/build.mjs` for the homepage, stay-type pages and guides.
- A canonical tag pointing at the `https://12pointgetaways.com` address for that page (set in `layout()`).
- JSON-LD: `LodgingBusiness` for 12 Point Getaways, and `VacationRental` on each stay page (plus breadcrumbs and FAQ where we already show that text). Ratings in schema are only the combined guest ratings already shown on the page, never sample data.
- The sitemap at `/sitemap.xml` lists every public page the build writes (homes, stay-type pages, published guides, privacy and terms). Draft guides stay out.

## Copy rules

Headlines, titles and intros may use "Oklahoma City vacation rentals" / "vacation rentals in Oklahoma City" (and "OKC hot tub" only when that home actually has a hot tub). Do not add Edmond or any other city, amenity, price, review or claim that is not already a fact on the site or in Hostfully.

## After a change goes live

Request indexing in Google Search Console for any new or substantially rewritten stay or guide URL (property `sc-domain:12pointgetaways.com`). The sitemap is submitted there separately.
