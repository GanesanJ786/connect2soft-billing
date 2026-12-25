import { describe, expect, it } from 'vitest';
import { newCustomerCode, normalizeCustomerCode, normalizePhone, qrPayload } from '../src/domain/customer';
import { businessDate, daysBefore } from '../src/domain/date';

describe('customer code', () => {
  it('is 12 unambiguous characters and does not repeat', () => {
    const codes = Array.from({ length: 2000 }, newCustomerCode);
    for (const c of codes) expect(c).toMatch(/^[0-9A-HJKMNP-TV-Z]{12}$/);
    expect(new Set(codes).size).toBe(codes.length);
  });
  it('is the entire QR payload', () => {
    const c = { customer_code: '0123456789AB', name: 'Ravi', phone: '9876543210', due_paise: 500 };
    expect(qrPayload(c)).toBe('0123456789AB');
  });
  it('tolerates hand typing', () => {
    expect(normalizeCustomerCode(' o123-4567 89ab ')).toBe('0123456789AB');
    expect(normalizeCustomerCode('9876543210')).toBeNull();
    expect(normalizeCustomerCode('0123456789A!')).toBeNull();
  });
});

describe('phone', () => {
  it.each(['9876543210', '+91 98765 43210', '09876543210', '919876543210', '98765-43210'])('accepts %s', (p) =>
    expect(normalizePhone(p)).toBe('9876543210'));
  it('keeps a real number that starts with 91', () => expect(normalizePhone('9198765432')).toBe('9198765432'));
  it.each(['', '12345', '1234567890', '98765432101'])('rejects "%s"', (p) => expect(normalizePhone(p)).toBeNull());
});

describe('dates', () => {
  it('uses the local calendar day', () => expect(businessDate(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01'));
  it('crosses month and year ends', () => expect(daysBefore('2026-01-03', 6)).toBe('2025-12-28'));
});
