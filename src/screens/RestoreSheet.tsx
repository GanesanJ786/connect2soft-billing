import type { BackupFile } from '../db/backup';
import { useApp } from '../ui/app-context';
import { Amount, Sheet } from '../ui/components';

const counts = (b: BackupFile) =>
  `${b.tables.bills?.length ?? 0} / ${b.tables.customers?.length ?? 0} / ${b.tables.items?.length ?? 0}`;

/** Shows what a restore would replace, before it does. */
export function RestoreSheet({ now, file, busy, onBack, onRestore }: {
  now: BackupFile;
  file: BackupFile;
  busy: boolean;
  onBack: () => void;
  onRestore: () => void;
}) {
  const { t } = useApp();
  return (
    <Sheet title={t('restore')} onClose={() => !busy && onBack()}>
      <Amount label={file.tables.shops![0]!.name as string} value={new Date(file.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} />
      <p className="muted">{`${t('bills')} / ${t('customer')} / ${t('item')}`}</p>
      <Amount label={t('inBackup')} value={counts(file)} strong />
      <Amount label={t('onPhone')} value={counts(now)} strong />
      <p className="warn">⚠️ {t('restoreWarning')}</p>
      <div className="row">
        <button className="grow" disabled={busy} onClick={onBack}>{t('goBack')}</button>
        <button className="danger grow" disabled={busy} onClick={onRestore}>{t(busy ? 'loading' : 'restore')}</button>
      </div>
    </Sheet>
  );
}
