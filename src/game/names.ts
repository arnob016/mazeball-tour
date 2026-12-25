// Which names may go on a public board.

/** Letters, numbers, spaces and . _ - only, so look-alike letters cannot slip past the filter. */
const ALLOWED = /^[A-Za-z0-9 ._-]{1,16}$/;

export const tidyName = (name: string) => name.trim().replace(/\s+/g, " ");

/** "Bob", "bob_" and "B o b" are one player, so nobody can pose as another. */
export const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

// Refused wherever they appear.
const ANYWHERE = ["fuck", "shit", "bitch", "cunt", "nigger", "nigga", "faggot", "retard", "whore", "slut", "rapist", "hitler", "porn", "penis", "vagina", "asshole", "kike", "chink", "tranny"];
// Refused only as a whole word, because they hide inside ordinary ones.
const ALONE = ["ass", "cum", "sex", "fag", "rape", "nazi", "dick", "cock", "tit", "tits", "anal", "kkk"];
// Ordinary names and words that happen to contain one of the above.
const INNOCENT = /scunthorpe|therapist|ashita|yoshit|matsushita|kinoshita/g;
// Nobody gets to sound official.
const RESERVED = ["admin", "moderator", "mazeball", "official"];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b" };
const plain = (s: string) => s.toLowerCase().replace(/[0134578]/g, (c) => LEET[c] ?? c);

/** Why this name cannot be used, or null if it can. */
export function nameProblem(raw: string): string | null {
  const name = tidyName(raw);
  if (!ALLOWED.test(name) || !nameKey(name)) return "Use up to 16 letters, numbers, spaces or . _ -";
  const squashed = plain(name).replace(/[^a-z]/g, "").replace(INNOCENT, "");
  // "fuuuck" is still the word; doubled letters are left alone.
  const single = squashed.replace(/(.)\1{2,}/g, "$1");
  const words = plain(name).split(/[^a-z]+/);
  const rude =
    ANYWHERE.some((bad) => squashed.includes(bad) || single.includes(bad)) ||
    words.some((w) => ALONE.includes(w)) ||
    ALONE.includes(squashed);
  if (rude) return "Pick a friendlier name.";
  if (RESERVED.some((r) => squashed.includes(r))) return "That name is reserved.";
  return null;
}
