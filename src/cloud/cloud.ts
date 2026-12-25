import { Capacitor, registerPlugin } from '@capacitor/core';
import { AppError, type StringKey } from '../i18n';

export interface CloudStatus {
  /** False in builds without a cloud address. */
  available: boolean;
  joined: boolean;
  /** Joined, and the owner has chosen which data this phone goes on with. */
  ready: boolean;
  shop: string;
  /** Date of an earlier phone's locked backup, or empty. */
  oldBackup: string;
  /** Milliseconds, 0 = never. */
  lastSync: number;
  lastBackup: number;
  error: string;
}

/** android/app/src/main/java/com/connect2soft/billing/SyncPlugin.java */
interface SyncPlugin {
  status(): Promise<CloudStatus>;
  join(options: { code: string }): Promise<CloudStatus>;
  openBackup(options: { recovery: string }): Promise<{ text: string }>;
  start(): Promise<{ recovery: string }>;
  recovery(): Promise<{ recovery: string }>;
  sendNow(): Promise<CloudStatus>;
  resetPin(options: { code: string }): Promise<void>;
  leave(): Promise<void>;
}
const Sync = registerPlugin<SyncPlugin>('Sync');

const ERRORS: Record<string, StringKey> = {
  NO_INTERNET: 'errNoInternet',
  BAD_CODE: 'errCloudCode',
  TOO_MANY_TRIES: 'errCloudTries',
  UNKNOWN_PHONE: 'errCloudStopped',
  BAD_RECOVERY: 'errCloudRecovery',
};
export const cloudError = (code: string): StringKey => ERRORS[code] ?? 'errCloud';

/** Only Android for now. A future iOS app needs its own version of the Sync plugin. */
export const cloudSupported = () => Capacitor.getPlatform() === 'android';

const ask = async <T>(action: Promise<T>): Promise<T> => {
  try {
    return await action;
  } catch (e) {
    throw new AppError(cloudError((e as { code?: string }).code ?? ''));
  }
};
export const cloud = {
  status: () => ask(Sync.status()),
  join: (code: string) => ask(Sync.join({ code })),
  openBackup: async (recovery: string) => (await ask(Sync.openBackup({ recovery }))).text,
  start: async () => (await ask(Sync.start())).recovery,
  recovery: async () => (await ask(Sync.recovery())).recovery,
  sendNow: () => ask(Sync.sendNow()),
  resetPin: (code: string) => ask(Sync.resetPin({ code })),
  leave: () => ask(Sync.leave()),
};

/** A one-time code from Connect2Soft has 10 letters; the owner's own recovery code has 12. */
export const isResetCode = (text: string): boolean => text.replace(/[\s-]/g, '').length === 10;
