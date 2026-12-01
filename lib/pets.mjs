// Pet note (under the booking widget) and house rules line, per home.
// Hostfully's checkout can't let guests pick pets, so guests type how many in the
// "Enter a brief message" box on Hostfully's booking page (saved with the booking as notes).
// On direct bookings the per-pet fee is added by hand after booking and a Hostfully payment link is sent.
// petFee (dollars per pet per stay) comes from site.config.mjs; 0 means no pets. Without it, fall back to Hostfully's rule.
export const MAX_PETS = 4;
const money = (n) => '$' + Math.round(Number(n)).toLocaleString('en-US');
export const hasPetFee = (h) => typeof h.petFee === 'number';

export function petRuleText(h) {
  if (hasPetFee(h)) return h.petFee > 0 ? `Pets allowed (max ${MAX_PETS}), ${money(h.petFee)} per pet per stay, added after booking` : 'No pets';
  return h.pets ? 'Pets allowed (fee applies)' : 'No pets';
}

export function petNoteText(h) {
  if (!hasPetFee(h)) return '';
  return h.petFee > 0
    ? `Bringing pets? Type how many (max ${MAX_PETS}) in the message box on the next page. ${money(h.petFee)} per pet per stay, added after booking.`
    : 'Sorry, no pets at this home.';
}

export function petNoteHtml(h) {
  const t = petNoteText(h);
  return t ? `<p class="muted small center pet-note">${t}</p>` : '';
}
