import { assertAmount } from './money';

/** One point per full step of the bill total; the remainder earns nothing. */
export function pointsFor(totalPaise: number, paisePerPoint: number): number {
  assertAmount(totalPaise, 'bill');
  if (!Number.isSafeInteger(paisePerPoint) || paisePerPoint <= 0) throw new Error('Invalid points rate');
  return Math.floor(totalPaise / paisePerPoint);
}
