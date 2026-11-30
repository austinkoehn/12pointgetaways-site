// The exact consent wording shown next to the footer signup checkboxes.
// The build renders these strings into the page and the signup function stores the same strings
// with each consent, so the database always records exactly what the guest saw.
// If you change the wording, change it only here (code and stored text stay in step).

// Exact wording from the DEV HANDOFF (Harvey, Business Legal, Nov 30, 2026). See docs/signup.md and docs/legal-pages.md.
export const EMAIL_CONSENT_TEXT =
  'Email me deals and open dates from 12 Point Getaways, a couple of emails a month. Unsubscribe anytime. ' +
  'See our Privacy Policy (12pointgetaways.com/privacy).';

export const SMS_CONSENT_TEXT =
  'Text me deals too. I agree to receive recurring automated marketing texts from 12 Point Getaways about deals and open dates ' +
  'at the mobile number above. Consent is not a condition of any purchase or booking. Msg frequency varies. ' +
  'Msg & data rates may apply. Reply STOP to opt out, HELP for help. ' +
  'See our Terms (12pointgetaways.com/terms) and Privacy Policy (12pointgetaways.com/privacy).';

// On the page, these exact phrases inside the consent text become links. The visible words stay identical to the
// stored string; only the <a> tags are added around them (consentHtml in build/build.mjs).
export const CONSENT_LINKS = [
  ['Terms (12pointgetaways.com/terms)', '/terms'],
  ['Privacy Policy (12pointgetaways.com/privacy)', '/privacy'],
];

// Plain messages the form shows (JS) or the fallback page shows (no JS).
export const MESSAGES = {
  ok: "You're on the list. Watch for deals and open dates soon.",
  disabled: "Signups aren't available right now. Please try again later.",
  rateLimited: 'Too many tries. Please wait a minute and try again.',
  error: 'Something went wrong on our end. Please try again later.',
  badEmail: 'Please enter a valid email address.',
  badPhone: 'Please enter a 10-digit US mobile number, or leave it blank.',
  needPhone: 'Add your mobile number to get texts, or untick the text box.',
  needConsent: 'Tick at least one box so we know how to reach you.',
  tooLarge: 'That request was too large.',
  method: 'Signups only accept form posts.',
};
