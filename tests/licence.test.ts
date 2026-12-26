import { describe, expect, it } from 'vitest';
import { STRINGS, translate, type StringKey } from '../src/i18n';
import { bannerText } from '../src/licence/describe';
import { activationCode, DAY, scannedActivationCode, standing, type Facts, type Reason, type Standing } from '../src/licence/policy';
import { setup } from './helpers';

const T0 = Date.UTC(2027, 0, 10, 6);
const facts = (more: Partial<Facts> = {}): Facts => ({ now: T0, signedUp: true, kind: 'trial', start: T0, bills: 0, limitedToday: 0, lastCheck: T0, ...more });
const licensed = (more: Partial<Facts> = {}, l: Partial<NonNullable<Facts['licence']>> = {}) =>
  facts({ licence: { shop: 'S', plan: 'Monthly', expires: T0 + 20 * DAY, status: 'active', ...l }, ...more });
const mode = (f: Facts) => {
  const s = standing(f);
  return [s.mode, s.reason, s.canStartBill];
};

describe('sign-up', () => {
  it('a new install shows nothing before the mobile number is given', () => {
    const s = standing(facts({ signedUp: false, start: 0 }));
    expect([s.mode, s.canStartBill, s.askLater]).toEqual(['signup', false, false]);
  });
  it('a phone already in use may answer later and goes on billing', () => {
    const s = standing(facts({ signedUp: false, kind: 'old' }));
    expect([s.mode, s.canStartBill, s.askLater]).toEqual(['trial', true, true]);
  });
});

describe('free time', () => {
  it('a new install is on trial, not licensed', () => {
    expect(standing(facts())).toMatchObject({ mode: 'trial', reason: 'trial', daysLeft: 14, billsLeft: 100, urgent: false, canStartBill: true });
  });
  it('ends after 14 days or 100 bills, whichever is first', () => {
    expect(mode(facts({ now: T0 + 14 * DAY - 1, bills: 99 }))).toEqual(['trial', 'trial', true]);
    expect(mode(facts({ now: T0 + 14 * DAY }))).toEqual(['limited', 'trial', true]);
    expect(mode(facts({ bills: 100 }))).toEqual(['limited', 'trial', true]);
  });
  it('warns in the last 3 days or 20 bills', () => {
    const urgent = (f: Partial<Facts>) => standing(facts(f)).urgent;
    expect([urgent({ now: T0 + 11 * DAY - 1 }), urgent({ now: T0 + 11 * DAY }), urgent({ bills: 79 }), urgent({ bills: 80 })]).toEqual([false, true, false, true]);
  });
  it('gives phones from before licences 30 days without a bill limit', () => {
    expect(mode(facts({ kind: 'old', bills: 5000, now: T0 + 30 * DAY - 1 }))).toEqual(['trial', 'old', true]);
    expect(mode(facts({ kind: 'old', now: T0 + 30 * DAY }))).toEqual(['limited', 'old', true]);
  });
  it('gives copied data 7 days, with a warning from the start', () => {
    expect(standing(facts({ kind: 'copied' }))).toMatchObject({ mode: 'trial', reason: 'copied', daysLeft: 7, urgent: true });
    expect(mode(facts({ kind: 'copied', now: T0 + 7 * DAY }))).toEqual(['limited', 'copied', true]);
  });
});

describe('licence', () => {
  it('is quiet while active, whatever happened in the trial', () => {
    expect(standing(licensed({ bills: 5000, start: T0 - 300 * DAY }))).toMatchObject({ mode: 'active', reason: null, urgent: false, billsLeft: null, canStartBill: true });
  });
  it('warns 7 days before the end, then gives 7 extra days, then limits', () => {
    const at = (days: number, ms = 0) => mode(licensed({ now: T0 + days * DAY + ms }));
    expect(at(13, -1)).toEqual(['active', null, true]);
    expect(at(13)).toEqual(['active', 'expired', true]);
    expect(at(20, -1)).toEqual(['active', 'expired', true]);
    expect(at(20)).toEqual(['grace', 'expired', true]);
    expect(at(27, -1)).toEqual(['grace', 'expired', true]);
    expect(at(27)).toEqual(['limited', 'expired', true]);
    expect(standing(licensed({ now: T0 + 20 * DAY })).daysLeft).toBe(7);
  });
  it('works offline for 30 days after a check, plus 7 with a warning', () => {
    const at = (days: number, ms = 0) => mode(licensed({ now: T0 + days * DAY + ms }, { expires: T0 + 365 * DAY }));
    expect(at(30, -1)).toEqual(['active', null, true]);
    expect(at(30)).toEqual(['grace', 'unchecked', true]);
    expect(at(37, -1)).toEqual(['grace', 'unchecked', true]);
    expect(at(37)).toEqual(['limited', 'unchecked', true]);
  });
  it('a renewal or one check brings full use back', () => {
    const late = T0 + 40 * DAY;
    expect(mode(licensed({ now: late }))[0]).toBe('limited');
    expect(mode(licensed({ now: late, lastCheck: late }, { expires: late + 30 * DAY }))).toEqual(['active', null, true]);
  });
  it.each(['paused', 'revoked', 'moved'] as const)('%s means limited at once', (status) => {
    expect(mode(licensed({}, { status }))).toEqual(['limited', status, true]);
  });
});

it('limited mode allows 5 new bills a day', () => {
  const left = (limitedToday: number) => {
    const s = standing(licensed({ limitedToday }, { status: 'paused' }));
    return [s.billsLeft, s.canStartBill];
  };
  expect([left(0), left(4), left(5), left(9)]).toEqual([[5, true], [1, true], [0, false], [0, false]]);
});

describe('codes', () => {
  it('reads a typed code in any shape', () => {
    for (const text of ['ABCDE-FGH23', 'abcde fgh23', ' C2S:ABCDEFGH23 ']) expect(activationCode(text)).toBe('ABCDEFGH23');
    for (const text of ['', 'ABCDE', 'ABCDEFGH230', 'ABCDEFGH01', '7K3M-9QRS-T0VW']) expect(activationCode(text)).toBeNull();
  });
  it('takes a QR only with our mark', () => {
    expect(scannedActivationCode('C2S:ABCDEFGH23')).toBe('ABCDEFGH23');
    for (const text of ['ABCDEFGH23', '7K3M9QRST0VW', 'upi://pay?pa=shop@okaxis', 'https://connect2soft.com']) expect(scannedActivationCode(text)).toBeNull();
  });
});

describe('messages', () => {
  const cases: [Standing['mode'], Reason][] = [
    ['trial', 'trial'], ['trial', 'old'], ['trial', 'copied'], ['active', 'expired'], ['grace', 'expired'], ['grace', 'unchecked'],
    ...(['trial', 'old', 'copied', 'expired', 'unchecked', 'paused', 'revoked', 'moved'] as const).map((r): [Standing['mode'], Reason] => ['limited', r]),
  ];
  it.each(['en', 'hi', 'ta'] as const)('has every message in %s, with its numbers filled in', (lang) => {
    const texts = cases.map(([m, reason]) => bannerText({ mode: m, reason, until: 1, daysLeft: 6, billsLeft: 3, urgent: true, canStartBill: true, askLater: false }, (k: StringKey) => translate(lang, k))!);
    expect(new Set(texts).size).toBe(cases.length);
    for (const text of texts) {
      expect(text).not.toMatch(/[{}]|null|undefined/);
      expect(text).toMatch(/[36]/);
    }
  });
  it('says nothing while all is well', () => {
    expect(bannerText(standing(licensed()), (k) => STRINGS[k][0])).toBeNull();
  });
});

it('knows a shop in use from a new install, and never puts the licence in a backup', async () => {
  const { repo, shop, item } = await setup();
  expect(await repo.hasBills()).toBe(false);
  const bill = await repo.saveBill(shop, { lines: [{ item: item('Tomato'), qtyMilli: 1000 }], discount: 0, cash: item('Tomato').price_paise!, upi: 0, customerId: null });
  await repo.voidBill(shop.id, bill.id);
  expect(await repo.hasBills()).toBe(true);
  expect(Object.keys((await repo.backup()).tables).join()).not.toMatch(/licen|trial/);
});
