import type { ReceiptLine } from '../printer/receipt';
import { normalizePhone } from './customer';

/** The code is after "#", which browsers never send to the website. */
export const qrPageLink = (code: string): string => `https://connect2soft.com/app/qr#${code}`;

/**
 * The bill as a WhatsApp message. The payment QR is left out: this bill has
 * already been settled at the counter, and nobody should pay it twice.
 */
export function receiptText(receipt: ReceiptLine[]): string {
  const bold = (text: string, strong?: boolean) => (strong ? `*${text}*` : text);
  return receipt
    .flatMap((l) => {
      if (l.kind === 'rule') return ['--------------------'];
      if (l.kind === 'text') return [bold(l.text, l.strong)];
      if (l.kind === 'pair') return [bold(`${l.left.trim()}  ${l.right}`, l.strong)];
      return l.use === 'customer' ? [`${l.caption}:`, qrPageLink(l.data)] : [];
    })
    .join('\n');
}

/** null without the customer's consent or a valid number: there is then nothing to open. */
export function whatsappLink(to: { phone: string | null; consent: boolean }, text: string): string | null {
  const phone = to.phone && normalizePhone(to.phone);
  return to.consent && phone ? `https://wa.me/91${phone}?text=${encodeURIComponent(text)}` : null;
}
