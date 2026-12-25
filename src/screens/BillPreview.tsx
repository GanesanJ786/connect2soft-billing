import type { Bill } from '../db/repository';
import { printer } from '../printer/printer';
import { buildReceipt } from '../printer/receipt';
import { useApp } from '../ui/app-context';
import { Sheet, useBusy } from '../ui/components';

export function BillPreview({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const { shop, t, toast, attempt } = useApp();
  const [busy, run] = useBusy();
  const receipt = buildReceipt(shop, bill);
  const print = () =>
    run(() => attempt(async () => {
      await printer.print({ receipt, paperWidthMm: shop.paper_width_mm });
      toast(t(printer.isMock ? 'mockPrinted' : 'saved'));
    }));
  return (
    <Sheet title={`${t('billNo')} ${bill.bill_no}`} onClose={onClose}>
      <div className={`receipt mm${shop.paper_width_mm}`}>
        {receipt.map((l, i) => {
          if (l.kind === 'rule') return <hr key={i} />;
          const strong = l.strong ? ' strong' : '';
          if (l.kind === 'text') return <p key={i} className={l.align + strong}>{l.text}</p>;
          return <p key={i} className={'pair' + strong}><span>{l.left}</span><span>{l.right}</span></p>;
        })}
      </div>
      {printer.isMock && <p className="muted">{t('mockPrinter')}</p>}
      <div className="row">
        <button className="grow" disabled={busy} onClick={print}>🖨️ {t('print')}</button>
        <button className="primary grow" onClick={onClose}>{t('newBill')}</button>
      </div>
    </Sheet>
  );
}
