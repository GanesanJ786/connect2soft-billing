import { useEffect, useRef, useState } from 'react';
import type { Customer } from '../db/repository';
import { normalizeCustomerCode } from '../domain/customer';
import { useApp } from './app-context';
import { Field, Sheet, useBusy } from './components';

const SCAN_EVERY_MS = 100;
/** Enough detail for a QR held at arm's length, small enough to decode quickly on a cheap phone. */
const MAX_SIDE = 640;
/** Without it Android shows a large play icon until the camera starts. */
const NO_POSTER = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/** Works offline. Typing the code is always possible, so a camera problem never stops the staff. */
export function ScanSheet({ onFound, onClose }: { onFound: (customer: Customer) => void; onClose: () => void }) {
  const { repo, shop, t, toast, attempt } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [text, setText] = useState('');
  const [busy, run] = useBusy();
  const found = useRef(onFound);
  found.current = onFound;

  useEffect(() => {
    // Every start gets its own session; a stopped one can no longer show video or report a customer.
    let stop = () => {};
    const start = () => {
      stop();
      let live = true;
      let stream: MediaStream | undefined;
      let timer: number | undefined;
      stop = () => {
        live = false;
        window.clearTimeout(timer);
        stream?.getTracks().forEach((track) => track.stop());
      };
      const open = async () => {
        const [{ default: jsQR }, camera] = await Promise.all([
          import('jsqr'),
          navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }),
        ]);
        stream = camera;
        const view = video.current;
        if (!live || !view) return stop();
        view.srcObject = camera;
        await view.play();
        setFailed(false);
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        let rejected = '';
        const scan = async () => {
          if (!live) return;
          const scale = Math.min(1, MAX_SIDE / Math.max(view.videoWidth, view.videoHeight, 1));
          const width = Math.round(view.videoWidth * scale);
          const height = Math.round(view.videoHeight * scale);
          if (width && height) {
            canvas.width = width;
            canvas.height = height;
            context.drawImage(view, 0, 0, width, height);
            const read = jsQR(context.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: 'dontInvert' });
            // Payment and other QRs are not customer codes: keep looking.
            const code = read && normalizeCustomerCode(read.data);
            if (code && code !== rejected) {
              const customer = await repo.customerByCode(shop.id, code);
              if (!live) return;
              if (customer) {
                stop();
                return found.current(customer);
              }
              rejected = code;
              setUnknown(true);
            }
          }
          timer = window.setTimeout(() => void scan().catch(fail), SCAN_EVERY_MS);
        };
        await scan();
      };
      const fail = (e: unknown) => {
        console.warn('Camera scan stopped', e);
        if (live) setFailed(true);
        stop();
      };
      open().catch(fail);
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [repo, shop.id]);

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
