import type { ReceiptLine } from '../printer/receipt';
import { QrImage } from './QrImage';

export function ReceiptView({ receipt, widthMm }: { receipt: ReceiptLine[]; widthMm: 58 | 80 }) {
  return (
    <div className={`receipt mm${widthMm}`}>
      {receipt.map((l, i) => {
        if (l.kind === 'rule') return <hr key={i} />;
        if (l.kind === 'qr') {
          return (
            <figure key={i} className="qr">
              <QrImage data={l.data} label={l.caption} />
              <figcaption>{l.caption}</figcaption>
              {l.note && <small>{l.note}</small>}
            </figure>
          );
        }
        const strong = l.strong ? ' strong' : '';
        if (l.kind === 'text') return <p key={i} className={l.align + strong}>{l.text}</p>;
        return <p key={i} className={'pair' + strong}><span>{l.left}</span><span>{l.right}</span></p>;
      })}
    </div>
  );
}
