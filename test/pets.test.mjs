// Tests for the pet note and house rules line (lib/pets.mjs). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homes } from '../site.config.mjs';
import { petNoteText, petNoteHtml, petRuleText } from '../lib/pets.mjs';

const bySlug = Object.fromEntries(homes.map((h) => [h.slug, h]));
const expected = {
  'sunset-at-65th-whole-house': 50,
  'stratford-4br-hot-tub-pool-table': 50,
  'sunset-at-65th-unit-a': 50,
  'cozy-nest-3br-theater-gaming': 50,
  'the-arches-2br-western-ave': 30,
  'sunset-at-65th-unit-b': 0,
};

test('all six homes have the expected petFee', () => {
  for (const [slug, fee] of Object.entries(expected)) assert.equal(bySlug[slug]?.petFee, fee, slug);
});

for (const [slug, fee] of Object.entries(expected).filter(([, f]) => f > 0)) {
  test(`${slug}: note and house rule say $${fee}, type it in the message box`, () => {
    const h = bySlug[slug];
    assert.equal(petNoteText(h), `Bringing pets? Type how many (max 4) in the message box on the next page. $${fee} per pet per stay, added after booking.`);
    assert.equal(petRuleText(h), `Pets allowed (max 4), $${fee} per pet per stay, added after booking`);
  });
}

test('The Arches is $30', () => {
  const h = bySlug['the-arches-2br-western-ave'];
  assert.match(petNoteText(h), /\$30 per pet per stay/);
  assert.match(petRuleText(h), /\$30 per pet per stay/);
});

test('Unit B: no pets', () => {
  const h = bySlug['sunset-at-65th-unit-b'];
  assert.equal(petNoteText(h), 'Sorry, no pets at this home.');
  assert.equal(petRuleText(h), 'No pets');
  assert.equal(petNoteHtml(h), '<p class="muted small center pet-note">Sorry, no pets at this home.</p>');
});

test('no pet text mentions checkout', () => {
  for (const h of homes) {
    assert.doesNotMatch(petNoteText(h), /checkout/i, h.slug);
    assert.doesNotMatch(petRuleText(h), /checkout/i, h.slug);
  }
});

test('fallback without petFee uses Hostfully rule', () => {
  assert.equal(petNoteText({ pets: true }), '');
  assert.equal(petRuleText({ pets: true }), 'Pets allowed (fee applies)');
  assert.equal(petRuleText({ pets: false }), 'No pets');
});
