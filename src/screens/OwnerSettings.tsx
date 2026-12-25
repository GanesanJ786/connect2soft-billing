import { useRef, useState, type ChangeEvent } from 'react';
import { cloud } from '../cloud/cloud';
import { parseBackup, type BackupFile } from '../db/backup';
import { isValidPin } from '../domain/pin';
import { useApp } from '../ui/app-context';
import { lastBackup, shareBackup } from '../ui/backup-file';
import { Amount, Field, Sheet, useBusy, useLoad } from '../ui/components';
import { RestoreSheet } from './RestoreSheet';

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
      const wasInCloud = await repo.isInCloud();
      const shop = await repo.restore(found!.file);
      // Another shop's backup: this phone must not go on as the old shop in the cloud.
      if (wasInCloud && !(await repo.isInCloud())) await cloud.leave();
      setFound(null);
      replaceShop(shop);
      toast(t('restored'));
    }));
  return (
    <section className="card stack">
      <h2>💾 {t('backup')}</h2>
      <Amount label={t('lastBackup')} value={last ?? t('never')} />
      <p className="muted">{t('backupHelp')}</p>
      <button className="primary big" disabled={busy} onClick={save}>{t('backupNow')}</button>
      <button disabled={busy} onClick={() => input.current?.click()}>{t('restore')}</button>
      <input ref={input} type="file" hidden onChange={choose} />
      {found && <RestoreSheet {...found} busy={busy} onBack={() => setFound(null)} onRestore={restore} />}
    </section>
  );
}
