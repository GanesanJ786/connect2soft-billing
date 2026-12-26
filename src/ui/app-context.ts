import { createContext, useContext } from 'react';
import type { Repository, Shop } from '../db/repository';
import type { Lang, StringKey } from '../i18n';
import type { LicenceState } from '../licence/useLicence';

export interface AppContextValue {
  repo: Repository;
  shop: Shop;
  licence: LicenceState;
  lang: Lang;
  t: (key: StringKey) => string;
  updateShop: (shop: Shop) => Promise<void>;
  /** After a restore: shows the restored shop and drops the unfinished bill. */
  replaceShop: (shop: Shop) => void;
  toast: (text: string, kind?: 'ok' | 'error') => void;
  /** Runs an action, showing any failure to the user. Resolves true on success. */
  attempt: (action: () => Promise<void>) => Promise<boolean>;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppContext missing');
  return value;
}
