import type { Lang } from '../i18n';

/** The file at VERSION_URL. Unknown extra fields are ignored. */
export interface VersionInfo {
  latestVersionCode: number;
  latestVersionName: string;
  apkUrl: string;
  forceUpdate: boolean;
  releaseNotes: string | Partial<Record<Lang, string>>;
  minSupportedVersionCode: number;
}

const isCode = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

/** Returns null for anything malformed, so that a bad server file can never lock a shop out. */
export function parseVersionInfo(data: unknown): VersionInfo | null {
  let raw = data;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  if (!isCode(v.latestVersionCode) || !isCode(v.minSupportedVersionCode)) return null;
  if (typeof v.latestVersionName !== 'string' || typeof v.apkUrl !== 'string' || !v.apkUrl) return null;
  if (typeof v.forceUpdate !== 'boolean') return null;
  const notes = v.releaseNotes;
  return {
    latestVersionCode: v.latestVersionCode,
    latestVersionName: v.latestVersionName,
    apkUrl: v.apkUrl,
    forceUpdate: v.forceUpdate,
    minSupportedVersionCode: v.minSupportedVersionCode,
    releaseNotes: typeof notes === 'string' || (notes && typeof notes === 'object') ? (notes as VersionInfo['releaseNotes']) : '',
  };
}

export type Decision = 'none' | 'optional' | 'required';

/**
 * An update is only ever required when a newer APK really exists. If
 * minSupportedVersionCode is set too high by mistake, shops keep billing.
 */
export function decideUpdate(currentVersionCode: number, info: VersionInfo): Decision {
  if (info.latestVersionCode <= currentVersionCode) return 'none';
  return info.forceUpdate || currentVersionCode < info.minSupportedVersionCode ? 'required' : 'optional';
}

export function notesFor(info: VersionInfo, lang: Lang): string {
  const n = info.releaseNotes;
  const text = typeof n === 'string' ? n : (n[lang] ?? n.en ?? '');
  return typeof text === 'string' ? text : '';
}
