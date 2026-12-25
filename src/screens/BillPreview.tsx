import { useState } from 'react';
import type { Bill } from '../db/repository';
import { businessDate } from '../domain/date';
import { printer } from '../printer/printer';
import { buildReceipt } from '../printer/receipt';
import { useApp } from '../ui/app-context';
import { Sheet, useBusy } from '../ui/components';
import { PinSheet } from '../ui/OwnerGate';
import { QrImage } from '../ui/QrImage';

/** `onVoided` is given only where a saved bill may be cancelled (Day-end). */
export function BillPreview({ bill, onClose, onVoided }: { bill: Bill; onClose: () => void; onVoided?: () => void }) {
  const { repo, shop, t, toast, attempt } = useApp();
  const [busy, run] = useBusy();
  const [step, setStep] = useState<'view' | 'pin' | 'confirm'>('view');
  const receipt = buildReceipt(shop, bill);
  const print = () =>
    run(() => attempt(async () => {
      await printer.print({ receipt, paperWidthMm: shop.paper_width_mm });
      toast(t(printer.isMock ? 'mockPrinted' : 'saved'));
    }));
  const startCancel = () => run(() => attempt(async () => setStep((await repo.hasPin(shop.id)) ? 'pin' : 'confirm')));
  const cancelBill = () =>
    run(async () => {
      if (await attempt(() => repo.voidBill(shop.id, bill.id))) onVoided?.();
      else setStep('view');
    });

  if (step === 'pin') return <PinSheet onUnlocked={() => setStep('confirm')} onClose={() => setStep('view')} />;
  if (step === 'confirm') {
    return (
      <Sheet title={`${t('cancelBill')}: ${bill.bill_no}`} onClose={() => setStep('view')}>
        <p className="warn">⚠️ {t('cancelWarning')}</p>
        <div className="row">
          <button className="grow" onClick={() => setStep('view')}>{t('goBack')}</button>
          <button className="danger grow" disabled={busy} onClick={cancelBill}>{t('cancelBill')}</button>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title={`${t('billNo')} ${bill.bill_no}`} onClose={onClose}>
      <div className={`receipt mm${shop.paper_width_mm}`}>
        {receipt.map((l, i) => {
          if (l.kind === 'rule') return <hr key={i} />;
          if (l.kind === 'qr') return <figure key={i} className="qr"><QrImage data={l.data} label={l.caption} /><figcaption>{l.caption}</figcaption></figure>;
          const strong = l.strong ? ' strong' : '';
          if (l.kind === 'text') return <p key={i} className={l.align + strong}>{l.text}</p>;
          return <p key={i} className={'pair' + strong}><span>{l.left}</span><span>{l.right}</span></p>;
        })}
      </div>
      {printer.isMock && <p className="muted">{t('mockPrinter')}</p>}
      <div className="row">
        <button className="grow" disabled={busy} onClick={print}>🖨️ {t('print')}</button>
        <button className="primary grow" onClick={onClose}>{t(onVoided ? 'close' : 'newBill')}</button>
      </div>
      {onVoided && bill.status === 'completed' && bill.bill_date === businessDate() && (
        <button className="danger" disabled={busy} onClick={startCancel}>{t('cancelBill')}</button>
      )}
    </Sheet>
  );
}
