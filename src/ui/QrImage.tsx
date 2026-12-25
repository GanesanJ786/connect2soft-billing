import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export function QrImage({ data, label }: { data: string; label: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let current = true;
    QRCode.toDataURL(data, { width: 480, margin: 4, errorCorrectionLevel: 'M' }).then(
      (url) => current && setSrc(url),
      (e) => console.error(e),
    );
    return () => void (current = false);
  }, [data]);
  return src ? <img src={src} alt={label} /> : null;
}
