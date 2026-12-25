import { useRef, useState, type ChangeEvent } from 'react';
import { parseBackup, type BackupFile } from '../db/backup';
import { isValidPin } from '../domain/pin';
import { useApp } from '../ui/app-context';
import { lastBackup, shareBackup } from '../ui/backup-file';
import { Amount, Field, Sheet, useBusy, useLoad } from '../ui/components';

export function PinSettings() {
  const { repo, shop, t, toast, attempt } = useApp();
  const [hasPin, reload] = useLoad(() => repo.hasPin(shop.id), [repo, shop.id]);
  const [editing, setEditing] = useState(false);
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [recovery, setRecovery] = useState('');
  const [busy, run] = useBusy();
  const save = () =>
    run(async () => {
      if (!isValidPin(pin) || pin !== again) return toast(t('errPinFormat'), 'error');
      await attempt(async () => {
        setRecovery(await repo.setPin(shop.id, pin));
        setEditing(false);
        await reload();
      });
      setPin('');
      setAgain('');
    });
  if (hasPin === null) return null;
  return (
    <section className="card stack">
      <h2>🔒 {t('ownerPin')}</h2>
      <p className={hasPin ? 'good' : 'warn'}>{hasPin ? `✓ ${t('pinOn')}` : t('pinOff')}</p>
      <button onClick={() => setEditing(true)}>{t(hasPin ? 'changePin' : 'setPin')}</button>
      {editing && (
        <Sheet title={t('ownerPin')} onClose={() => setEditing(false)}>
          <Field label={t('newPin')} type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value)} />
          <Field label={t('repeatPin')} type="password" inputMode="numeric" maxLength={6} value={again} onChange={(e) => setAgain(e.target.value)} />
          <button className="primary big" disabled={busy} onClick={save}>{t('save')}</button>
        </Sheet>
      )}
      {recovery && (
        <Sheet title={t('recoveryCode')}>
          <p className="code">{recovery.replace(/(.{4})(?=.)/g, '$1-')}</p>
          <p className="warn">{t('recoveryHelp')}</p>
          <button className="primary big" onClick={() => setRecovery('')}>{t('writtenDown')}</button>
        </Sheet>
      )}
    </section>
  );
}

const counts = (b: BackupFile) =>
  `${b.tables.bills?.length ?? 0} / ${b.tables.customers?.length ?? 0} / ${b.tables.items?.length ?? 0}`;

export function BackupSettings() {
  const { repo, t, toast, attempt, replaceShop } = useApp();
  const [last, setLast] = useState(lastBackup);
  const [found, setFound] = useState<{ now: BackupFile; file: BackupFile } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [busy, run] = useBusy();

  const save = () =>
    run(() => attempt(async () => {
      if (await shareBackup(await repo.backup())) setLast(lastBackup());
    }));
  const choose = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void run(() => attempt(async () => setFound({ file: parseBackup(await file.text()), now: await repo.backup() })));
  };
  const restore = () =>
    run(() => attempt(async () => {
      const shop = await repo.restore(found!.file);
      setFound(null);
      replaceShop(shop);
      toast(t('restored'));
    }));
  const what = `${t('bills')} / ${t('customer')} / ${t('item')}`;
  return (
    <section className="card stack">
      <h2>💾 {t('backup')}</h2>
      <Amount label={t('lastBackup')} value={last ?? t('never')} />
      <p className="muted">{t('backupHelp')}</p>
      <button className="primary big" disabled={busy} onClick={save}>{t('backupNow')}</button>
      <button disabled={busy} onClick={() => input.current?.click()}>{t('restore')}</button>
      <input ref={input} type="file" hidden onChange={choose} />
      {found && (
        <Sheet title={t('restore')} onClose={() => !busy && setFound(null)}>
          <Amount label={found.file.tables.shops![0]!.name as string} value={new Date(found.file.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} />
          <p className="muted">{what}</p>
          <Amount label={t('inBackup')} value={counts(found.file)} strong />
          <Amount label={t('onPhone')} value={counts(found.now)} strong />
          <p className="warn">⚠️ {t('restoreWarning')}</p>
          <div className="row">
            <button className="grow" disabled={busy} onClick={() => setFound(null)}>{t('goBack')}</button>
            <button className="danger grow" disabled={busy} onClick={restore}>{t(busy ? 'loading' : 'restore')}</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
