import { useState } from 'react';
import type { Customer } from '../db/repository';
import { normalizeCustomerCode } from '../domain/customer';
import { useApp } from './app-context';
import { Field, Sheet, useBusy } from './components';
import { NO_POSTER, useQrScanner } from './qr-scanner';

/** Works offline. Typing the code is always possible, so a camera problem never stops the staff. */
export function ScanSheet({ onFound, onClose }: { onFound: (customer: Customer) => void; onClose: () => void }) {
  const { repo, shop, t, toast, attempt } = useApp();
  const [unknown, setUnknown] = useState(false);
  const [text, setText] = useState('');
  const [busy, run] = useBusy();
  const { video, failed } = useQrScanner(async (scanned) => {
    // Payment and other QRs are not customer codes: keep looking.
    const code = normalizeCustomerCode(scanned);
    if (!code) return null;
    const customer = await repo.customerByCode(shop.id, code);
    if (!customer) setUnknown(true);
    return customer && (() => onFound(customer));
  });

  const findTyped = () =>
    run(() => attempt(async () => {
      const customer = await repo.customerByCode(shop.id, text);
      if (customer) onFound(customer);
      else toast(t('errUnknownCode'), 'error');
    }));

  return (
    <Sheet title={t('scanQr')} onClose={onClose}>
      {/* Stays in the page after a failure, so that returning from the phone's settings can start it. */}
      <video ref={video} className="scanner" hidden={failed} poster={NO_POSTER} muted playsInline aria-label={t('scanQr')} />
      {failed ? <p className="warn">{t('cameraFailed')}</p> : (
        <p className={unknown ? 'warn' : 'muted'}>{t(unknown ? 'errUnknownCode' : 'scanHint')}</p>
      )}
      <form className="row" onSubmit={(e) => {
        e.preventDefault();
        void findTyped();
      }}>
        <div className="grow">
          <Field label={t('customerCode')} autoCapitalize="characters" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <button type="submit" className="primary" disabled={busy || !text.trim()}>{t('find')}</button>
      </form>
    </Sheet>
  );
}
