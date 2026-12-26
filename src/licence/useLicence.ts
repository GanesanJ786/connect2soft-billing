import { useCallback, useEffect, useMemo, useState } from 'react';
import { licence, licenceSupported } from './licence';
import { standing, UNCONTROLLED, type Facts, type Standing } from './policy';

const HOUR = 3_600_000;

export interface LicenceState {
  standing: Standing;
  /** null where licences do not exist (browser preview, iOS for now). */
  facts: Facts | null;
  update: (facts: Facts) => void;
  /** Counts a saved bill. Never delays or fails the bill itself. */
  billSaved: () => void;
}

/** Looks at the licence when the app opens or comes back, in the background. Billing never waits for it. */
export function useLicence(first: Facts | null): LicenceState {
  const [facts, update] = useState(first);
  useEffect(() => {
    if (!licenceSupported()) return;
    const look = () => {
      if (document.hidden) return;
      // Offline is not an error; the phone's own facts still move on with the time.
      licence.check(false).catch(() => licence.facts()).then(update, (e) => console.warn('Licence check skipped', e));
    };
    look();
    const timer = window.setInterval(look, HOUR);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  const now = useMemo(() => (facts ? standing(facts) : UNCONTROLLED), [facts]);
  const limited = now.mode === 'limited';
  const billSaved = useCallback(() => {
    if (licenceSupported()) licence.billSaved(limited).then(update, (e) => console.warn('Bill not counted', e));
  }, [limited]);
  return useMemo(() => ({ facts, standing: now, update, billSaved }), [facts, now, billSaved]);
}
