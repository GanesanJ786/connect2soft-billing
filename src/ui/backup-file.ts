import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { BackupFile } from '../db/backup';
import { businessDate } from '../domain/date';
import { licence, licenceSupported } from '../licence/licence';

const LAST_BACKUP = 'lastBackup';
/** Date of the last backup handed over from this phone, or null. */
export const lastBackup = (): string | null => localStorage.getItem(LAST_BACKUP);
export const backupIsDue = (): boolean => lastBackup() !== businessDate();

/** Opens the phone's share sheet (Drive, email, Files…). Returns false if the owner closed it. */
export async function shareBackup(backup: BackupFile): Promise<boolean> {
  const time = new Date(backup.createdAt).toTimeString().slice(0, 5).replace(':', '');
  const name = `connect2soft-backup-${businessDate(new Date(backup.createdAt))}-${time}.json`;
  const text = JSON.stringify(backup);
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: name, files: [uri] });
    } catch (e) {
      if (/cancel/i.test(e instanceof Error ? e.message : String(e))) return false;
      throw e;
    }
  } else {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }
  localStorage.setItem(LAST_BACKUP, businessDate());
  // Only the date, so that support can see whether a shop makes backups.
  if (licenceSupported()) await licence.backedUp();
  return true;
}
