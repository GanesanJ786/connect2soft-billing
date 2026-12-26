import type { StringKey } from '../i18n';
import { LIMITED_BILLS, type Reason, type Standing } from './policy';

const WHY: Record<Reason, StringKey> = {
  trial: 'whyTrial', old: 'whyOld', copied: 'whyCopied', expired: 'whyExpired', unchecked: 'whyUnchecked', paused: 'whyPaused', revoked: 'whyRevoked', moved: 'whyMoved',
};

/** One short line for the banner; null when there is nothing to say. */
export function bannerText(s: Standing, t: (key: StringKey) => string): string | null {
  if (!s.reason) return null;
  const fill = (key: StringKey) => t(key).replace('{d}', String(s.daysLeft)).replace('{n}', String(s.billsLeft)).replace('{max}', String(LIMITED_BILLS));
  if (s.mode === 'limited') return `${t(WHY[s.reason])} ${fill('bannerLimited')}`;
  if (s.mode === 'grace') return fill(s.reason === 'unchecked' ? 'bannerUnchecked' : 'bannerGrace');
  if (s.mode === 'active') return fill('bannerEnding');
  return fill(s.reason === 'trial' ? 'bannerTrial' : s.reason === 'copied' ? 'bannerCopied' : 'bannerOld');
}
