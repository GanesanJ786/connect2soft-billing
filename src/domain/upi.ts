/** "shopname@okaxis". Returns null when it cannot be a UPI ID. */
export function normalizeUpiId(text: string): string | null {
  const id = text.trim();
  return /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/.test(id) ? id : null;
}

/** Standard UPI link: any UPI app that scans it opens with the shop and amount filled in. */
export function upiLink(p: { upiId: string; shopName: string; amountPaise: number; note?: string }): string {
  if (!normalizeUpiId(p.upiId)) throw new Error('Invalid UPI ID');
  if (!Number.isSafeInteger(p.amountPaise) || p.amountPaise <= 0) throw new Error('Invalid UPI amount');
  const amount = `${Math.floor(p.amountPaise / 100)}.${String(p.amountPaise % 100).padStart(2, '0')}`;
  const note = p.note ? `&tn=${encodeURIComponent(p.note)}` : '';
  return `upi://pay?pa=${p.upiId}&pn=${encodeURIComponent(p.shopName)}&am=${amount}&cu=INR${note}`;
}
