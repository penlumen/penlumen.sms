/**
 * Terms in the order people expect: newest session first, and within a
 * session the latest term first (Third, Second, First). Opening and creation
 * dates only break ties, since terms often have no dates set.
 */
type TermLike = {
  session: string;
  term?: string | null;
  open_date?: Date | string | null;
  created_at?: Date | string | null;
};

/** "2026/2027" -> 2026; sessions without a year sort last. */
const sessionYear = (session: string) => {
  const year = session.match(/\d{4}/);
  return year ? Number(year[0]) : -1;
};

/** First = 1, Second = 2, Third = 3 (also "1st", "Term 2", "3"); else 0. */
export const termRank = (term: string | null | undefined) => {
  const t = (term ?? '').toLowerCase();
  if (/\b(first|1st|one)\b/.test(t) || /\b1\b/.test(t)) return 1;
  if (/\b(second|2nd|two)\b/.test(t) || /\b2\b/.test(t)) return 2;
  if (/\b(third|3rd|three)\b/.test(t) || /\b3\b/.test(t)) return 3;
  return 0;
};

const time = (value: Date | string | null | undefined) =>
  value ? new Date(value).getTime() : 0;

export function compareTerms(a: TermLike, b: TermLike) {
  return (
    sessionYear(b.session) - sessionYear(a.session) ||
    b.session.localeCompare(a.session) ||
    termRank(b.term) - termRank(a.term) ||
    time(b.open_date) - time(a.open_date) ||
    time(b.created_at) - time(a.created_at)
  );
}

/** A sorted copy, newest term first. */
export const sortTerms = <T extends TermLike>(terms: T[]) =>
  [...terms].sort(compareTerms);
