// Site settings and the hand-written content Hostfully doesn't hold.
// Facts about each home (beds, baths, photos, amenities, rates) come from Hostfully at build time.

export const site = {
  name: '12 Point Getaways',
  domain: 'https://12pointgetaways.com',
  city: 'Oklahoma City',
  region: 'OK',
  // Shown in the footer and in schema.org data.
  phone: '(405) 730-5762',
  email: 'team@12pointgetaways.com',
  googleBusinessProfileUrl: '', // the management company's GBP link
  sameAs: [], // Airbnb / Vrbo / Instagram profile URLs
  cancellation: 'Full refund if you cancel 14 or more days before check-in. 50% refund inside 14 days.',
};

// The six homes on the site, in the order shown. Anything not listed here stays off the site.
// petFee = pet fee in dollars per pet per stay, shown next to Book now and in house rules; added by hand after booking; 0 means no pets. Set by Austin (Nov 24).
// intro = the first paragraph on the page: a short, factual answer written for Google and AI assistants.
export const homes = [
  {
    uid: '7dff159e-986d-409f-9c42-7a992909525a',
    slug: 'sunset-at-65th-whole-house',
    petFee: 50,
    seoTitle: '4BR Oklahoma City Vacation Rental with Hot Tub | Sunset at 65th',
    seoDescription: '4-bedroom Oklahoma City vacation rental with a private hot tub, firepit and two kitchens. Sunset at 65th sleeps 12, 8 blocks south of Lake Hefner. Book direct.',
    name: 'Sunset at 65th: Whole House',
    headline: '4-bedroom Oklahoma City vacation rental with hot tub and firepit, sleeps 12',
    area: 'NW 65th St, near Lake Hefner',
    tag: 'Hot tub · 2 kitchens',
    intro: 'Sunset at 65th is a single-level, 4-bedroom Oklahoma City vacation rental that sleeps 12. It has a private hot tub, a firepit, a game room with shuffleboard and two full kitchens, and sits 8 blocks south of Lake Hefner.',
    goodFor: ['groups', 'families', 'events'],
    guides: ['lake-hefner'],
  },
  {
    uid: '788edebe-714a-4bd0-aec2-7d03ab65849a',
    slug: 'stratford-4br-hot-tub-pool-table',
    petFee: 50,
    seoTitle: '4BR Oklahoma City Vacation Rental with Hot Tub & Pool Table',
    seoDescription: '4-bedroom Oklahoma City vacation rental with a private hot tub and a full-size pool table. Stratford sleeps 10 in northwest OKC. Book direct for less than Airbnb.',
    name: 'Stratford',
    headline: '4-bedroom Oklahoma City vacation rental with hot tub and pool table',
    area: 'Stratford Dr, NW Oklahoma City',
    tag: 'Hot tub · pool table',
    intro: 'Stratford is a single-level, 4-bedroom Oklahoma City vacation rental that sleeps 10. It has 2.5 baths, a private hot tub, a game room with a full-size pool table, and king beds with Purple mattresses.',
    goodFor: ['groups', 'families', 'events'],
    guides: [],
  },
  {
    uid: '2e9a42f7-eeed-4cf3-b8d3-19f0b2da3eb6',
    slug: 'sunset-at-65th-unit-a',
    petFee: 50,
    seoTitle: '3BR Oklahoma City Vacation Rental with Hot Tub | Sunset Unit A',
    seoDescription: '3-bedroom Oklahoma City vacation rental with a private hot tub, firepit and shuffleboard. Unit A at Sunset at 65th sleeps 8, near Lake Hefner. Book direct.',
    name: 'Sunset at 65th: Unit A',
    headline: '3-bedroom Oklahoma City vacation rental with hot tub and firepit near Lake Hefner',
    area: 'NW 65th St, near Lake Hefner',
    tag: 'Hot tub · shuffleboard',
    intro: 'Unit A at Sunset at 65th is a 3-bedroom, 2-bath duplex vacation rental in northwest Oklahoma City that sleeps 8. It has a private hot tub, a firepit and a shuffleboard game room, minutes from Baptist Hospital and 8 blocks south of Lake Hefner.',
    goodFor: ['groups', 'families'],
    guides: ['lake-hefner'],
  },
  {
    uid: 'e30b60b5-94cc-48e2-877e-fa0512e77895',
    slug: 'cozy-nest-3br-theater-gaming',
    petFee: 50,
    seoTitle: 'Cozy Nest: Oklahoma City Vacation Rental near Chisholm Creek',
    seoDescription: '3-bedroom Oklahoma City vacation rental with a theater-style living room and a PlayStation, a couple of minutes from Chisholm Creek. Cozy Nest sleeps 7. Book direct.',
    name: 'Cozy Nest',
    headline: '3-bedroom Oklahoma City vacation rental with theater room near Chisholm Creek',
    area: 'NW 120th St, near Chisholm Creek',
    tag: 'Theater · gaming',
    intro: 'Cozy Nest is a single-level, 3-bedroom Oklahoma City vacation rental that sleeps 7. It has a theater-style living room and a PlayStation, and it is a couple of minutes from Chisholm Creek, home to Topgolf, iFLY, Main Event and Costco.',
    goodFor: ['families', 'groups'],
    guides: ['chisholm-creek'],
  },
  {
    uid: 'b502d577-0668-482d-abeb-9c7eab811132',
    slug: 'the-arches-2br-western-ave',
    petFee: 30,
    seoTitle: 'The Arches: 2BR Oklahoma City Vacation Rental near Western Ave',
    seoDescription: '2-bedroom Oklahoma City vacation rental in a restored 100-year-old home near the Western Avenue District. The Arches sleeps 6. Book direct for less than Airbnb.',
    name: 'The Arches',
    headline: 'Restored 100-year-old 2-bedroom Oklahoma City vacation rental near Western Ave',
    area: 'NW 41st St, near Western Ave',
    tag: 'Historic · firepit',
    intro: 'The Arches is a restored, 100-year-old 2-bedroom, 2-bath Oklahoma City vacation rental that sleeps 6. It is about 13 minutes from downtown, close to the Western Avenue District, and set up for couples, small families and monthly stays.',
    goodFor: ['nurses', 'families'],
    guides: [],
  },
  {
    uid: 'a0333464-42f6-4bb5-90e7-23a30515ed2f',
    slug: 'sunset-at-65th-unit-b',
    petFee: 0,
    seoTitle: '1BR Oklahoma City Vacation Rental near Baptist Hospital | Unit B',
    seoDescription: '1-bedroom Oklahoma City vacation rental about 5 minutes from Baptist Hospital. Unit B at Sunset at 65th sleeps 4, with a full kitchen and washer and dryer. Book direct.',
    name: 'Sunset at 65th: Unit B',
    headline: '1-bedroom Oklahoma City vacation rental 5 minutes from Baptist Hospital',
    area: 'NW 65th St, near Baptist Hospital',
    tag: '5 min to Baptist Hospital',
    intro: 'Unit B at Sunset at 65th is a 1-bedroom duplex vacation rental in northwest Oklahoma City that sleeps 4, about 5 minutes from Baptist Hospital and 15 minutes from OU Medical. It has a king Purple mattress, a full kitchen and a washer and dryer, and suits nurses on contract.',
    goodFor: ['nurses'],
    guides: ['lake-hefner'],
  },
];

// Local guides. Only guides with status 'published' are built. Every fact here must be checked;
// anything unconfirmed stays out rather than going in as a guess.
export const guides = [
  {
    slug: 'lake-hefner',
    status: 'published',
    title: 'Where to stay near Lake Hefner, Oklahoma City',
    place: 'Lake Hefner',
    answer: 'Our closest Oklahoma City vacation rentals to Lake Hefner are at Sunset at 65th, 8 blocks south of the lake and its 15-mile walking and running path. You can book the whole 4-bedroom house for up to 12 guests, the 3-bedroom Unit A for 8, or the 1-bedroom Unit B for 4.',
    homes: ['sunset-at-65th-whole-house', 'sunset-at-65th-unit-a', 'sunset-at-65th-unit-b'],
    sections: [
      { h: 'Why stay near Lake Hefner', p: 'The 15-mile path around the lake is a favorite for morning runs, walks and bike rides. From Sunset at 65th you can be on it in a few minutes, and Baptist Hospital and Hwy 74 are close by too.' },
    ],
    faq: [
      { q: 'How far is Sunset at 65th from Lake Hefner?', a: 'About 8 blocks south of the lake.' },
      { q: 'Which rental near Lake Hefner fits a big group?', a: 'The Sunset at 65th whole house sleeps up to 12, with a hot tub, firepit and two kitchens.' },
      { q: 'Is there a place near Lake Hefner for a traveling nurse?', a: 'Unit B is a 1-bedroom about 5 minutes from Baptist Hospital, with a full kitchen and a washer and dryer.' },
    ],
  },
  {
    slug: 'chisholm-creek',
    status: 'published',
    title: 'Where to stay near Chisholm Creek and Topgolf OKC',
    place: 'Chisholm Creek',
    answer: 'Cozy Nest, our 3-bedroom Oklahoma City vacation rental on NW 120th St, is a couple of minutes from Chisholm Creek, where you will find Topgolf, iFLY, Main Event and Costco. It sleeps 7 and has a theater-style living room and a PlayStation.',
    homes: ['cozy-nest-3br-theater-gaming'],
    sections: [
      { h: 'Why stay near Chisholm Creek', p: 'Chisholm Creek packs Topgolf, iFLY indoor skydiving and Main Event into one shopping and dining area, which makes it an easy base for families and groups. Cozy Nest is 1 mile west of the Broadway Extension (Hwy 77).' },
    ],
    faq: [
      { q: 'How close is Cozy Nest to Topgolf OKC?', a: 'Topgolf is in the Chisholm Creek area, a couple of minutes from Cozy Nest.' },
      { q: 'How many people does Cozy Nest sleep?', a: 'Up to 7, across a king, a queen, two full beds and a foldable foam mattress.' },
    ],
  },
  // Drafts: written and fact-checked by the content agent before publishing.
  { slug: 'edmond', status: 'draft' },
  { slug: 'midtown-okc', status: 'draft' },
  { slug: 'asian-district', status: 'draft' },
  { slug: 'classen-curve', status: 'draft' },
  { slug: 'penn-square-mall', status: 'draft' },
  { slug: 'the-oak', status: 'draft' },
];

// Friendly labels for the Hostfully amenity codes we show. Codes not listed are counted but not named.
export const amenityLabels = {
  HAS_HOT_TUB: 'Private hot tub', HAS_FIRE_PIT: 'Firepit', HAS_POOL_TABLE: 'Pool table',
  HAS_GAME_CONSOLE: 'Game console', HAS_INDOOR_FIREPLACE: 'Indoor fireplace', HAS_RECORD_PLAYER: 'Record player',
  HAS_BOARD_GAMES: 'Board games', HAS_OFFICE: 'Dedicated workspace', HAS_WIFI_SPEED_500: 'Wi-Fi, 500 Mbps',
  HAS_WIFI_SPEED_250: 'Wi-Fi, 250 Mbps', HAS_INTERNET_WIFI: 'Wi-Fi', HAS_FREE_PARKING: 'Free parking',
  HAS_WASHER: 'Washer', HAS_DRYER: 'Dryer', HAS_PACK_N_PLAY_TRAVEL_CRIB: "Pack 'n play",
  HAS_BABY_HIGH_CHAIR: 'High chair', HAS_CHILDRENS_BOOKS_AND_TOYS: "Kids' books and toys",
  HAS_OUTDOOR_PLAY_AREA: 'Outdoor play area', HAS_FENCED_YARD: 'Fenced yard', HAS_DECK_PATIO: 'Patio',
  HAS_SINGLE_LEVEL: 'Single level, no stairs', HAS_SMART_TV: 'Smart TV', HAS_TV: 'TV', HAS_KITCHEN: 'Full kitchen',
  HAS_AIR_CONDITIONING: 'Air conditioning', HAS_RAIN_SHOWER: 'Rain shower', HAS_ROOM_DARKENING_SHADES: 'Blackout shades',
  HAS_SMOKE_DETECTOR: 'Smoke detector', HAS_CARBON_MONOXIDE_DETECTOR: 'Carbon monoxide detector',
};

// Shown first, in this order, when a home has them.
export const highlightOrder = ['HAS_HOT_TUB', 'HAS_POOL_TABLE', 'HAS_FIRE_PIT', 'HAS_GAME_CONSOLE', 'HAS_INDOOR_FIREPLACE',
  'HAS_RECORD_PLAYER', 'HAS_OFFICE', 'HAS_WIFI_SPEED_500', 'HAS_WIFI_SPEED_250', 'HAS_FENCED_YARD', 'HAS_SINGLE_LEVEL',
  'HAS_PACK_N_PLAY_TRAVEL_CRIB', 'HAS_FREE_PARKING', 'HAS_WASHER'];

export const stayTypes = {
  groups: { label: 'Groups and celebrations', blurb: 'Hot tubs, firepits, pool table and shuffleboard. Sleeps up to 12.' },
  nurses: { label: 'Nurses and medical stays', blurb: '5 minutes from Baptist Hospital. Monthly stays welcome.' },
  events: { label: 'Game days and events', blurb: 'OU and OSU weekends, WCWS, Thunder games, concerts.' },
  families: { label: 'Families', blurb: "Pack 'n play, high chairs, board games and full kitchens." },
};

// Links to each home's listing on the booking sites, shown under its combined rating (see docs/ratings.md).
// Airbnb also comes from Hostfully automatically (the listing id Hostfully syncs); it's filled in here too (same ids,
// checked Nov 30, 2026) so the link is right even when Hostfully's id is missing. Hostfully doesn't give us Vrbo or Booking.com listing links: paste the full https link from the
// listing page (e.g. https://www.vrbo.com/1234567 or https://www.booking.com/hotel/us/....html). Blank = no link.
export const listingLinks = {
  'sunset-at-65th-whole-house': {
    airbnb: 'https://www.airbnb.com/rooms/1581386800639693198',
    vrbo: 'https://www.vrbo.com/5034789',
    bookingCom: 'https://www.booking.com/hotel/us/luxury-4br-okc-retreat-w-hot-tub-firepit.html',
  },
  'stratford-4br-hot-tub-pool-table': {
    airbnb: 'https://www.airbnb.com/rooms/1348985373737374197',
    vrbo: 'https://www.vrbo.com/4539199',
    bookingCom: 'https://www.booking.com/hotel/us/new-4-bdr-okc-hot-tub-pool-table-12-point-getaway.html',
  },
  'sunset-at-65th-unit-a': { airbnb: 'https://www.airbnb.com/rooms/1653152957051236141', vrbo: '', bookingCom: '' },
  'cozy-nest-3br-theater-gaming': {
    airbnb: 'https://www.airbnb.com/rooms/1686257666713371012',
    vrbo: '',
    bookingCom: 'https://www.booking.com/hotel/us/luxury-3br-okc-retreat-w-patio-gaming.html',
  },
  'the-arches-2br-western-ave': {
    airbnb: 'https://www.airbnb.com/rooms/642511591613620742',
    vrbo: 'https://www.vrbo.com/3557904',
    bookingCom: 'https://www.booking.com/hotel/us/the-arches-walk-to-western-ave-district.html',
  },
  'sunset-at-65th-unit-b': { airbnb: 'https://www.airbnb.com/rooms/1640843942409249322', vrbo: '', bookingCom: '' },
};

// Hand-entered combined rating per home, read off the public Airbnb, Vrbo and Booking.com listings (Hostfully's reviews
// API returns no reviews for our homes). When a home has an entry here it is shown instead of anything from the API or
// the sample data. Refresh monthly: see docs/ratings.md.
// count = total reviews across the sites; average = combined average OUT OF 5, weighted by review count (Vrbo and
// Booking.com score out of 10, so halve those before combining); asOf = the day you read them (shown as "as of Nov 2026");
// sources = the sites whose scores are in the number (a listing with no score yet is linked but not listed here).
// Delete a home's entry to hide its rating.
export const manualRatings = {
  'stratford-4br-hot-tub-pool-table': { count: 99, average: 4.98, asOf: '2026-11-30', sources: ['AIRBNB', 'VRBO', 'BOOKING_DOT_COM'] },
  'sunset-at-65th-whole-house': { count: 27, average: 4.95, asOf: '2026-11-30', sources: ['AIRBNB', 'VRBO', 'BOOKING_DOT_COM'] },
  'sunset-at-65th-unit-a': { count: 6, average: 4.83, asOf: '2026-11-30', sources: ['AIRBNB'] },
  'sunset-at-65th-unit-b': { count: 8, average: 5.0, asOf: '2026-11-30', sources: ['AIRBNB'] },
  'cozy-nest-3br-theater-gaming': { count: 7, average: 4.86, asOf: '2026-11-30', sources: ['AIRBNB'] }, // Booking.com has no score yet
  'the-arches-2br-western-ave': { count: 308, average: 4.97, asOf: '2026-11-30', sources: ['AIRBNB', 'VRBO', 'BOOKING_DOT_COM'] },
};
