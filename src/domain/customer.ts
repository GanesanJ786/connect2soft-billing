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
