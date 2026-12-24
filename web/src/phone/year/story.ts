/** About four lines on a phone card. */
const LEAD_LENGTH = 170;

/**
 * The crisis story in two parts: whole sentences for the card, and the rest for "Selengkapnya". The
 * first sentence always stays, however long it is.
 */
export function splitStory(text: string): { lead: string; rest: string } {
  const sentences = text.split(/(?<=[.!?]"?) (?=[A-Z"])/);
  let taken = 1;
  while (taken < sentences.length && sentences.slice(0, taken + 1).join(' ').length <= LEAD_LENGTH) taken++;
  return { lead: sentences.slice(0, taken).join(' '), rest: sentences.slice(taken).join(' ') };
}
