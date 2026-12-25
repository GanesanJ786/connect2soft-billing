import { describe, expect, it } from 'vitest';
import {
  billTotals, creditDue, formatRupees, lineTotal, MAX_PAISE, MAX_QTY_MILLI, paiseToInput, parseQty, parseRupees,
} from '../src/domain/money';

describe('parsing', () => {
  it.each([['12', 1200], ['12.5', 1250], ['0.05', 5], ['.5', 50], ['1,250.75', 125075], ['19.99', 1999], ['5.', 500]])(
    'rupees %s -> %i paise', (text, paise) => expect(parseRupees(text)).toBe(paise));
  it.each(['', '.', '-5', 'abc', '1.234', '1e3', '1.2.3', '99999999999'])('rejects rupees "%s"', (text) =>
    expect(parseRupees(text)).toBeNull());
  it.each([['1', 1000], ['0.25', 250], ['1.125', 1125]])('qty %s -> %i', (text, q) => expect(parseQty(text)).toBe(q));
  it.each(['', '-1', '1.2345', '99999'])('rejects qty "%s"', (text) => expect(parseQty(text)).toBeNull());
});

describe('formatting', () => {
  it.each([[0, '₹0'], [5, '₹0.05'], [1250, '₹12.50'], [12345600, '₹1,23,456'], [-50, '-₹0.50']])(
    '%i -> %s', (paise, text) => expect(formatRupees(paise)).toBe(text));
  it('editable value parses back to the same paise', () => {
    for (const p of [1, 10, 99, 100, 1250, 1999, 123456]) expect(parseRupees(paiseToInput(p))).toBe(p);
  });
});

describe('lineTotal', () => {
  it.each([
    [3000, 1000, 3000],
    [3000, 250, 750],
    [3333, 500, 1667], // 1666.5 rounds up
    [3333, 100, 333], // 333.3 rounds down
    [700, 3000, 2100],
  ])('%i paise × %i milli = %i', (price, qty, total) => expect(lineTotal(price, qty)).toBe(total));
  it('stays exact at the largest allowed values', () =>
    expect(lineTotal(MAX_PAISE, MAX_QTY_MILLI)).toBe(MAX_PAISE * 10_000));
  it('rejects zero, negative and fractional input', () => {
    expect(() => lineTotal(3000, 0)).toThrow();
    expect(() => lineTotal(3000, -1)).toThrow();
    expect(() => lineTotal(30.5, 1000)).toThrow();
    expect(() => lineTotal(-1, 1000)).toThrow();
  });
});

describe('billTotals', () => {
  it('rounds to the nearest rupee in both directions', () => {
    expect(billTotals([1049], 0, true)).toEqual({ subtotal: 1049, discount: 0, roundOff: -49, total: 1000 });
    expect(billTotals([1050], 0, true)).toEqual({ subtotal: 1050, discount: 0, roundOff: 50, total: 1100 });
  });
  it('keeps paise when rounding is off', () => expect(billTotals([1049, 1], 25, false).total).toBe(1025));
  it('always reconciles', () => {
    for (let s = 0; s < 500; s++) {
      const r = billTotals([s, 777], s % 100, true);
      expect(r.subtotal - r.discount + r.roundOff).toBe(r.total);
      expect(r.total % 100).toBe(0);
    }
  });
  it('rejects a discount above the subtotal', () => expect(() => billTotals([100], 101, true)).toThrow());
});

describe('creditDue', () => {
  it('is what cash and UPI do not cover', () => expect(creditDue(10000, 3000, 2000)).toBe(5000));
  it('is zero when fully paid', () => expect(creditDue(10000, 10000, 0)).toBe(0));
  it('rejects overpayment and negatives', () => {
    expect(() => creditDue(100, 101, 0)).toThrow();
    expect(() => creditDue(100, -1, 0)).toThrow();
  });
});
