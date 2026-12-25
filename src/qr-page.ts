// Source of website/app/qr.js (npm run build:qr). Draws a customer's QR on their own phone.
import { toString } from 'qrcode';
import { formatCustomerCode, normalizeCustomerCode } from './domain/customer';

async function draw(): Promise<void> {
  const code = normalizeCustomerCode(location.hash.slice(1));
  document.body.dataset.state = code ? 'ok' : 'bad';
  if (!code) return;
  document.getElementById('qr')!.innerHTML = await toString(code, { type: 'svg', margin: 4, errorCorrectionLevel: 'M' });
  document.getElementById('code')!.textContent = formatCustomerCode(code);
}
window.addEventListener('hashchange', () => void draw());
void draw();
