/** Crockford base32: no I, L, O or U, so codes can be read aloud and typed. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 12;

/**
 * 60 random bits. The QR holds this string and nothing else: no phone, name,
 * balance or shop, so a photographed or lost card reveals nothing.
 */
export function newCustomerCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  // 256 is a multiple of 32, so the modulo is unbiased.
  return Array.from(bytes, (b) => ALPHABET[b % 32]).join('');
}

export function qrPayload(customer: { customer_code: string }): string {
  return customer.customer_code;
}

/** Easier to read aloud: 7K3M-9QRS-T0VW. */
export const formatCustomerCode = (code: string): string => code.replace(/(.{4})(?=.)/g, '$1-');

/** Accepts scanner output or hand-typed codes; null if it is not a customer code. */
export function normalizeCustomerCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}

/** Indian mobile number -> 10 digits, or null. */
export function normalizePhone(text: string): string | null {
  const digits = text.replace(/[\s()-]/g, '').replace(/^(\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** Finds by QR code or full phone (exact), last 4 digits, or part of a name or number. */
export function findCustomers<T extends { customer_code: string; name: string; phone: string }>(customers: T[], text: string): T[] {
  const code = normalizeCustomerCode(text);
  const byCode = code ? customers.filter((c) => c.customer_code === code) : [];
  if (byCode.length) return byCode;
  const phone = normalizePhone(text);
  if (phone) return customers.filter((c) => c.phone === phone);
  const q = text.trim().toLowerCase();
  if (/^\d{4}$/.test(q)) {
    const byEnd = customers.filter((c) => c.phone.endsWith(q));
    if (byEnd.length) return byEnd;
  }
  return customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q));
}
