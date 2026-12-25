import { App } from '@capacitor/app';
import { Capacitor, CapacitorHttp, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { StringKey } from '../i18n';
import { decideUpdate, parseVersionInfo, type Decision, type VersionInfo } from './policy';

const VERSION_URL: string = import.meta.env.VITE_VERSION_URL || 'https://connect2soft.com/app/version.json';

/** android/app/src/main/java/com/connect2soft/billing/UpdaterPlugin.java */
interface UpdaterPlugin {
  canInstall(): Promise<{ allowed: boolean }>;
  openInstallSettings(): Promise<void>;
  downloadAndInstall(options: { url: string; versionCode: number }): Promise<void>;
  addListener(event: 'progress', fn: (e: { percent: number }) => void): Promise<PluginListenerHandle>;
}
export const Updater = registerPlugin<UpdaterPlugin>('Updater');

/** Only the Android app installs its own updates. A future iOS app will use the App Store. */
export const updatesSupported = () => Capacitor.getPlatform() === 'android';

export interface AvailableUpdate {
  info: VersionInfo;
  decision: Exclude<Decision, 'none'>;
}

export async function currentVersion(): Promise<{ code: number; name: string }> {
  const { build, version } = await App.getInfo();
  return { code: Number(build), name: version };
}

/** null = up to date. Throws when the server cannot be reached or its file is unusable. */
export async function checkForUpdate(): Promise<AvailableUpdate | null> {
  // Native HTTP: no CORS setup needed on the website. The query defeats caches.
  const response = await CapacitorHttp.get({
    url: `${VERSION_URL}?t=${Date.now()}`,
    connectTimeout: 8000,
    readTimeout: 8000,
  });
  const info = response.status === 200 ? parseVersionInfo(response.data) : null;
  if (!info) throw new Error(`No usable version file (HTTP ${response.status})`);
  const decision = decideUpdate((await currentVersion()).code, info);
  return decision === 'none' ? null : { info, decision };
}

/** Error codes rejected by UpdaterPlugin.java. */
export function updateErrorKey(error: unknown): StringKey {
  switch ((error as { code?: string } | null)?.code) {
    case 'NO_INTERNET': return 'errNoInternet';
    case 'NO_SPACE': return 'errNoSpace';
    case 'INVALID_APK': return 'errBadApk';
    case 'NEED_PERMISSION': return 'errInstallPermission';
    default: return 'errDownload';
  }
}
