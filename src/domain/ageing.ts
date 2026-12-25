import { daysBetween } from './date';

/** Last day of each group; the final group is everything older. */
export const AGE_LIMITS = [7, 15, 30] as const;
export type Ages = [upTo7: number, upTo15: number, upTo30: number, older: number];

/** What is still owed, by age. Payments clear the oldest credit first. */
export function ageCredit(credits: { date: string; amount: number }[], paid: number, today: string): Ages {
  const ages: Ages = [0, 0, 0, 0];
  let left = paid;
  for (const c of [...credits].sort((a, b) => a.date.localeCompare(b.date))) {
    const cleared = Math.min(left, c.amount);
    left -= cleared;
    const days = daysBetween(c.date, today);
    const group = AGE_LIMITS.findIndex((limit) => days <= limit);
    ages[group === -1 ? 3 : (group as 0 | 1 | 2)] += c.amount - cleared;
  }
  return ages;
}
