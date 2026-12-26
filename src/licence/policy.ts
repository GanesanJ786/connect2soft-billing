/** What Licence.java knows about this phone. Times are milliseconds; `now` cannot be turned back by the user. */
export interface Facts {
  now: number;
  signedUp: boolean;
  /** trial: new install. old: already in use before licences existed. copied: the data came from another phone. */
  kind: 'trial' | 'old' | 'copied';
  /** 0 = not started: a trial starts with the sign-up. */
  start: number;
  bills: number;
  /** Bills made today in limited mode. */
  limitedToday: number;
  /** The server's time of the last answer, 0 = never. */
  lastCheck: number;
  licence?: { shop: string; plan: string; expires: number; status: 'active' | 'paused' | 'revoked' | 'moved' };
}

export type Reason = 'trial' | 'old' | 'copied' | 'expired' | 'unchecked' | 'paused' | 'revoked' | 'moved';
export interface Standing {
  /** grace: the licence is over, with some extra days of full use. */
  mode: 'signup' | 'trial' | 'active' | 'grace' | 'limited';
  /** Why it is not simply active; null when all is well. */
  reason: Reason | null;
  /** End of the present mode, if it has one. */
  until: number | null;
  daysLeft: number | null;
  /** Bills left in the trial, or today in limited mode. */
  billsLeft: number | null;
  /** Draws attention to the banner. */
  urgent: boolean;
  /** Only asked when a new bill is started. A started bill can always be finished. */
  canStartBill: boolean;
  /** The sign-up may be put off: a shop that already works is never stopped by a form. */
  askLater: boolean;
}

export const DAY = 86_400_000;
export const TRIAL_BILLS = 100;
export const LIMITED_BILLS = 5;
const FREE_DAYS = { trial: 14, old: 30, copied: 7 };
const EXTRA_DAYS = 7;
const CHECK_WITHIN_DAYS = 30;
const WARN = { trialDays: 3, trialBills: 20, licenceDays: 7 };

/** The one place that decides what this phone may do. */
export function standing(f: Facts): Standing {
  const at = (mode: Standing['mode'], reason: Reason | null, until: number | null, urgent: boolean, billsLeft: number | null = null): Standing => ({
    mode, reason, until, urgent, billsLeft,
    daysLeft: until === null ? null : Math.max(0, Math.ceil((until - f.now) / DAY)),
    canStartBill: mode !== 'signup' && (mode !== 'limited' || billsLeft! > 0),
    askLater: !f.signedUp && f.kind !== 'trial',
  });
  const limited = (reason: Reason) => at('limited', reason, null, true, Math.max(0, LIMITED_BILLS - f.limitedToday));

  if (f.licence) {
    const { status, expires } = f.licence;
    if (status !== 'active') return limited(status);
    const checkBy = f.lastCheck + CHECK_WITHIN_DAYS * DAY;
    const [end, reason] = expires <= checkBy ? [expires, 'expired' as const] : [checkBy, 'unchecked' as const];
    if (f.now >= end + EXTRA_DAYS * DAY) return limited(reason);
    if (f.now >= end) return at('grace', reason, end + EXTRA_DAYS * DAY, true);
    const soon = expires - f.now <= WARN.licenceDays * DAY;
    return at('active', soon ? 'expired' : null, expires, soon);
  }

  if (f.kind === 'trial' && !f.signedUp) return at('signup', null, null, false);
  const until = f.start + FREE_DAYS[f.kind] * DAY;
  const billsLeft = f.kind === 'trial' ? Math.max(0, TRIAL_BILLS - f.bills) : null;
  if (f.now >= until || billsLeft === 0) return limited(f.kind);
  const urgent = f.kind === 'copied' || until - f.now <= WARN.trialDays * DAY || (billsLeft !== null && billsLeft <= WARN.trialBills);
  return at('trial', f.kind, until, urgent, billsLeft);
}

/** Where the plugin does not exist: the development preview and, for now, iOS. */
export const UNCONTROLLED: Standing = {
  mode: 'active', reason: null, until: null, daysLeft: null, billsLeft: null, urgent: false, canStartBill: true, askLater: false,
};

/** From a typed code or the admin's QR ("C2S:ABCDEFGHJK"); null for anything else, such as a customer's or a payment QR. */
export function activationCode(text: string): string | null {
  const code = text.toUpperCase().replace(/^\s*C2S:/, '').replace(/[\s-]/g, '');
  return /^[A-HJ-NP-Z2-9]{10}$/.test(code) ? code : null;
}
/** A QR must carry the mark, so that no other QR is taken for a code. */
export const scannedActivationCode = (text: string): string | null => (/^C2S:/i.test(text) ? activationCode(text) : null);
