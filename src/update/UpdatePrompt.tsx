import { useEffect, useState } from 'react';
import type { StringKey } from '../i18n';
import { useApp } from '../ui/app-context';
import { pushBackHandler } from '../ui/back';
import { useBusy } from '../ui/components';
import { notesFor } from './policy';
import { updateErrorKey, Updater, type AvailableUpdate } from './updater';

export function UpdatePrompt({ update, onLater }: { update: AvailableUpdate; onLater: () => void }) {
  const { lang, t } = useApp();
  const { info, decision } = update;
  const required = decision === 'required';
  const [busy, run] = useBusy();
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<StringKey | null>(null);

  // The back button acts as Later, and does nothing when the update is required.
  useEffect(() => pushBackHandler(() => {
    if (!required && !busy) onLater();
  }), [required, busy, onLater]);

  useEffect(() => {
    const listener = Updater.addListener('progress', (e) => setPercent(e.percent));
    return () => void listener.then((l) => l.remove());
  }, []);

  const install = () =>
    run(async () => {
      setError(null);
      try {
        // Ask before downloading, so that mobile data is not spent on an APK that cannot be installed.
        if (!(await Updater.canInstall()).allowed) return setError('errInstallPermission');
        setPercent(0);
        await Updater.downloadAndInstall({ url: info.apkUrl, versionCode: info.latestVersionCode });
      } catch (e) {
        console.error(e);
        setError(updateErrorKey(e));
      } finally {
        setPercent(null);
      }
    });

  const notes = notesFor(info, lang);
  return (
    <div className="sheet-backdrop update">
      <div className="sheet" role="alertdialog" aria-modal="true" aria-label={t('updateTitle')}>
        <div className="sheet-body">
          <h2>⬇️ {t('updateTitle')} · {info.latestVersionName}</h2>
          {notes && <p className="notes">{notes}</p>}
          <p className="good">✓ {t('updateDataSafe')}</p>
          {required && <p className="warn">{t('updateRequired')}</p>}
          {error && <p className="warn" role="alert">⚠️ {t(error)}</p>}
          {error === 'errInstallPermission' && (
            <button onClick={() => void Updater.openInstallSettings()}>{t('openSettings')}</button>
          )}
          {percent !== null && (
            <div role="status">
              <p>{t('downloading')} {percent}%</p>
              <progress max={100} value={percent} />
            </div>
          )}
          <div className="row">
            {!required && <button disabled={busy} onClick={onLater}>{t('later')}</button>}
            <button className="primary big grow" disabled={busy} onClick={install}>{t(error ? 'tryAgain' : 'update')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
