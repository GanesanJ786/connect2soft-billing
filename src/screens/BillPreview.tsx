import { useState } from 'react';
import type { Bill } from '../db/repository';
import { businessDate } from '../domain/date';
import { printer } from '../printer/printer';
import { buildReceipt } from '../printer/receipt';
import { useApp } from '../ui/app-context';
import { Sheet, useBusy } from '../ui/components';
import { PinSheet } from '../ui/OwnerGate';
import { ReceiptView } from '../ui/ReceiptView';
import { receiptText, whatsappLink } from '../domain/whatsapp';

/** `onVoided` is given only where a saved bill may be cancelled (Day-end). */
export function BillPreview({ bill, onClose, onVoided }: { bill: Bill; onClose: () => void; onVoided?: () => void }) {
  const { repo, shop, t, toast, attempt } = useApp();
  const [busy, run] = useBusy();
  const [step, setStep] = useState<'view' | 'pin' | 'confirm' | 'consent'>('view');
  const [consent, setConsent] = useState(bill.whatsapp_consent === 1);
  const receipt = buildReceipt(shop, bill);
  const print = () =>
    run(() => attempt(async () => {
      await printer.print({ receipt, paperWidthMm: shop.paper_width_mm });
      toast(t(printer.isMock ? 'mockPrinted' : 'saved'));
    }));
  const openWhatsapp = (agreed: boolean) => {
    const url = whatsappLink({ phone: bill.customer_phone, consent: agreed }, receiptText(receipt));
    if (url) window.open(url, '_blank');
  };
  const agree = () =>
    run(async () => {
      if (await attempt(() => repo.setConsent(shop.id, bill.customer_id!, true))) {
        setConsent(true);
        setStep('view');
        openWhatsapp(true);
      }
    });
  const startCancel = () => run(() => attempt(async () => setStep((await repo.hasPin(shop.id)) ? 'pin' : 'confirm')));
  const cancelBill = () =>
    run(async () => {
      if (await attempt(() => repo.voidBill(shop.id, bill.id))) onVoided?.();
      else setStep('view');
    });

  if (step === 'pin') return <PinSheet onUnlocked={() => setStep('confirm')} onClose={() => setStep('view')} />;
  if (step === 'consent') {
    return (
      <Sheet title={bill.customer_name!} onClose={() => setStep('view')}>
        <p>{t('askConsent')}</p>
        <div className="row">
          <button className="grow" onClick={() => setStep('view')}>{t('no')}</button>
          <button className="primary grow" disabled={busy} onClick={agree}>{t('yes')}</button>
        </div>
      </Sheet>
    );
  }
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
      <ReceiptView receipt={receipt} widthMm={shop.paper_width_mm} />
      {printer.isMock && <p className="muted">{t('mockPrinter')}</p>}
      <div className="actions">
      {bill.customer_id && bill.status === 'completed' && (
        <button className="whatsapp" disabled={busy} onClick={() => (consent ? openWhatsapp(true) : setStep('consent'))}>💬 {t('sendWhatsapp')}</button>
      )}
      <div className="row">
        <button className="grow" disabled={busy} onClick={print}>🖨️ {t('print')}</button>
        <button className="primary grow" onClick={onClose}>{t(onVoided ? 'close' : 'newBill')}</button>
      </div>
      </div>
      {onVoided && bill.status === 'completed' && bill.bill_date === businessDate() && (
        <button className="danger" disabled={busy} onClick={startCancel}>{t('cancelBill')}</button>
      )}
    </Sheet>
  );
}
