/** The shop's calendar date (device local time), not UTC: a 00:30 bill belongs to the new day. */
export function businessDate(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysBefore(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return businessDate(new Date(y, m - 1, d - days));
}
