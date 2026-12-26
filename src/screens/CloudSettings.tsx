import { useState } from 'react';
import { cloud, cloudError, cloudSupported, type CloudStatus } from '../cloud/cloud';
import { parseBackup, type BackupFile } from '../db/backup';
import { formatCustomerCode } from '../domain/customer';
import { licence } from '../licence/licence';
import { useApp } from '../ui/app-context';
import { Amount, Field, Sheet, useBusy, useLoad } from '../ui/components';
import { RestoreSheet } from './RestoreSheet';

const when = (at: number | string) => new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

/** The shop's copy on connect2soft.com. Billing never depends on anything here. */
export function CloudSettings() {
  return cloudSupported() ? <CloudCard /> : null;
}

function CloudCard() {
  const { repo, shop, lang, t, toast, attempt, replaceShop, licence: { facts, standing } } = useApp();
  // A licensed phone gets its cloud code by itself, once the owner agrees.
  const licensed = !!facts?.licence && (standing.mode === 'active' || standing.mode === 'grace');
  const [status, reload] = useLoad(async (): Promise<CloudStatus & { inCloud: boolean }> => {
    const s = await cloud.status();
    const inCloud = await repo.isInCloud();
    // The phone's key is gone, for example after Android moved the app to a new phone.
    if (inCloud && !s.joined) await repo.leaveCloud();
    return { ...s, inCloud: inCloud && s.joined };
  }, [repo, shop.id]);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState('');
  const [shown, setShown] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [found, setFound] = useState<{ now: BackupFile; file: BackupFile } | null>(null);
  const [busy, run] = useBusy();
  if (!status?.available) return null;

  const act = (action: () => Promise<void>) => run(async () => {
    await attempt(action);
    await reload();
  });
  /** Sends the first copy too, but a slow or missing internet does not matter here. */
  const begin = async (shopId: string) => {
    await repo.joinCloud(shopId);
    const recoveryCode = await cloud.start();
    void cloud.sendNow().catch(() => undefined).then(reload);
    return recoveryCode;
  };
  const beginNew = async () => setShown(await begin(shop.id));
  const join = () => act(async () => {
    const joined = await cloud.join(licensed ? await licence.cloudCode(lang) : code);
    setJoining(false);
    setCode('');
    if (!joined.oldBackup) await beginNew();
  });
  const look = () => act(async () => {
    const file = parseBackup(await cloud.openBackup(recovery), true);
    setFound({ file, now: await repo.backup() });
  });
  const restore = () => act(async () => {
    const restored = await repo.restore(found!.file);
    setFound(null);
    setRecovery('');
    // The owner has just typed the code, and it stays the same.
    await begin(restored.id);
    replaceShop(restored);
    toast(t('restored'));
  });
  const send = () => act(async () => {
    await cloud.sendNow();
    toast(t('cloudSent'));
  });
  const leave = () => act(async () => {
    await repo.leaveCloud();
    await cloud.leave();
    setLeaving(false);
  });
  const stopped = status.error === 'UNKNOWN_PHONE';

  return (
    <section className="card stack">
      <h2>☁️ {t('cloud')}</h2>
      {!status.joined && (
        <>
          <p className="muted">{t('cloudAbout')}</p>
          <button onClick={() => setJoining(true)}>{t(licensed ? 'cloudTurnOn' : 'cloudJoin')}</button>
        </>
      )}
      {status.joined && !status.inCloud && (status.oldBackup ? (
        <>
          <p>{t('cloudOldData')} <b>{when(status.oldBackup)}</b></p>
          <Field label={t('cloudRecovery')} autoCapitalize="characters" value={recovery} onChange={(e) => setRecovery(e.target.value)} />
          <button className="primary big" disabled={busy || !recovery} onClick={look}>{t(busy ? 'loading' : 'cloudBringBack')}</button>
          <button disabled={busy} onClick={() => act(beginNew)}>{t('cloudKeepPhone')}</button>
        </>
      ) : (
        <button className="primary big" disabled={busy} onClick={() => act(beginNew)}>{t('cloudFinish')}</button>
      ))}
      {status.inCloud && (
        <>
          <p className={stopped ? 'warn' : 'good'}>{stopped ? `⚠️ ${t('errCloudStopped')}` : `✓ ${t('cloudOn')}: ${status.shop}`}</p>
          <Amount label={t('cloudLast')} value={status.lastSync ? when(status.lastSync) : t('never')} />
          {status.error && !stopped && <p className="warn">{t(cloudError(status.error))} {t('cloudLater')}</p>}
          {!stopped && <button className="primary big" disabled={busy} onClick={send}>{t(busy ? 'loading' : 'cloudSend')}</button>}
          <button disabled={busy} onClick={() => act(async () => setShown(await cloud.recovery()))}>{t('cloudShowCode')}</button>
          <button disabled={busy} onClick={() => setLeaving(true)}>{t('cloudStop')}</button>
        </>
      )}

      {joining && (
        <Sheet title={t(licensed ? 'cloudTurnOn' : 'cloudJoin')} onClose={() => !busy && setJoining(false)}>
          <p>{t('cloudWhat')}</p>
          <p className="good">🔒 {t('cloudNot')}</p>
          <p className="muted">{t('cloudWhen')}</p>
          {!licensed && <Field label={t('cloudCode')} autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value)} />}
          <button className="primary big" disabled={busy || (!licensed && !code.trim())} onClick={join}>{t(busy ? 'loading' : 'cloudAgree')}</button>
        </Sheet>
      )}
      {shown && (
        <Sheet title={t('cloudRecovery')}>
          <p className="code">{formatCustomerCode(shown)}</p>
          <p className="warn">{t('cloudCodeHelp')}</p>
          <button className="primary big" onClick={() => setShown('')}>{t('writtenDown')}</button>
        </Sheet>
      )}
      {leaving && (
        <Sheet title={t('cloudStop')} onClose={() => !busy && setLeaving(false)}>
          <p>{t('cloudStopHelp')}</p>
          <div className="row">
            <button className="grow" disabled={busy} onClick={() => setLeaving(false)}>{t('goBack')}</button>
            <button className="danger grow" disabled={busy} onClick={leave}>{t('cloudStop')}</button>
          </div>
        </Sheet>
      )}
      {found && <RestoreSheet {...found} busy={busy} onBack={() => setFound(null)} onRestore={restore} />}
    </section>
  );
}
