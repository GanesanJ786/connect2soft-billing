import { useEffect, useRef, useState, type RefObject } from 'react';

const SCAN_EVERY_MS = 100;
/** Enough detail for a QR held at arm's length, small enough to decode quickly on a cheap phone. */
const MAX_SIDE = 640;
/** Without it Android shows a large play icon until the camera starts. */
export const NO_POSTER = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/**
 * Reads QRs with the camera, offline. `read` gets each new text and returns what to do
 * with it, or null to keep looking.
 */
export function useQrScanner(read: (text: string) => Promise<(() => void) | null>): { video: RefObject<HTMLVideoElement | null>; failed: boolean } {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(read);
  latest.current = read;

  useEffect(() => {
    // Every start gets its own session; a stopped one can no longer show video or report a result.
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
            const text = jsQR(context.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: 'dontInvert' })?.data;
            if (text && text !== rejected) {
              const found = await latest.current(text);
              if (!live) return;
              if (found) {
                stop();
                return found();
              }
              rejected = text;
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
  }, []);
  return { video, failed };
}
