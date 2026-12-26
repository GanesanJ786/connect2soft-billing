import { useState } from 'react';
import { bannerText } from '../licence/describe';
import { licence, supportLink } from '../licence/licence';
import { activationCode, scannedActivationCode } from '../licence/policy';
import { useApp } from '../ui/app-context';
import { Amount, Field, Sheet, useBusy } from '../ui/components';
import { NO_POSTER, useQrScanner } from '../ui/qr-scanner';

const date = (at: number) => new Date(at).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });

/** Trial, warnings, extra days and limited mode. Nothing is shown while a licence is simply active. */
export function LicenceBanner({ onOpen }: { onOpen: () => void }) {
  const { t, licence: { standing } } = useApp();
  const text = bannerText(standing, t);
  return text && (
    <button className={standing.urgent ? 'banner urgent' : 'banner'} onClick={onOpen}>
      <span>{standing.urgent ? '⚠️ ' : ''}{text}</span>
      <b>{t('enterCode')}</b>
    </button>
  );
}

/** Status, code and support. Used in Settings, from the banner, and when a new bill cannot be started. */
export function LicencePanel({ onDone }: { onDone?: () => void }) {
  const { shop, t, toast, attempt, licence: { facts, standing, update } } = useApp();
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [busy, run] = useBusy();
  if (!facts) return null;
  const { mode } = standing;
  const licensed = facts.licence && (mode === 'active' || mode === 'grace') ? facts.licence : null;
  const activate = (text: string) =>
    run(() => attempt(async () => {
      update(await licence.activate(text));
      setCode('');
      toast(t('activated'));
      onDone?.();
    }));
  const check = () => run(() => attempt(async () => {
    update(await licence.check(true));
    toast(t('checked'));
  }));
  const text = bannerText(standing, t);
  return (
    <>
      {text && <p className={standing.urgent ? 'warn' : 'good'}>{text}</p>}
      {mode === 'limited' && <p className="good">✓ {t('limitedSafe')}</p>}
      {licensed && (
        <>
          {!text && <p className="good">✓ {t('licenceActive')}: {licensed.shop}</p>}
          <Amount label={t('plan')} value={licensed.plan === 'Yearly' ? t('planYearly') : licensed.plan === 'Monthly' ? t('planMonthly') : t('planPilot')} />
          <Amount label={t('licenceUntil')} value={date(licensed.expires - 1)} />
          <Amount label={t('lastCheck')} value={date(facts.lastCheck)} />
        </>
      )}
      {(!licensed || standing.reason) && (
        <>
          <form className="row" onSubmit={(e) => {
            e.preventDefault();
            const typed = activationCode(code);
            if (typed) void activate(typed);
            else toast(t('errCodeFormat'), 'error');
          }}>
            <div className="grow">
              <Field label={t('cloudCode')} autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <button type="submit" className="primary" disabled={busy || !code.trim()}>{t(busy ? 'loading' : 'activate')}</button>
          </form>
          <button disabled={busy} onClick={() => setScanning(true)}>📷 {t('scanCode')}</button>
        </>
      )}
      <a className="support" href={supportLink(`Connect2Soft Billing: ${shop.name}`)} target="_blank" rel="noreferrer">💬 {t('whatsappUs')}</a>
      {facts.licence && <button disabled={busy} onClick={check}>{t(busy ? 'loading' : 'checkNow')}</button>}
      {scanning && (
        <ScanCode onClose={() => setScanning(false)} onFound={(found) => {
          setScanning(false);
          void activate(found);
        }} />
      )}
    </>
  );
}

function ScanCode({ onFound, onClose }: { onFound: (code: string) => void; onClose: () => void }) {
  const { t } = useApp();
  const { video, failed } = useQrScanner(async (text) => {
    const code = scannedActivationCode(text);
    return code ? () => onFound(code) : null;
  });
  return (
    <Sheet title={t('scanCode')} onClose={onClose}>
      <video ref={video} className="scanner" hidden={failed} poster={NO_POSTER} muted playsInline aria-label={t('scanCode')} />
      <p className={failed ? 'warn' : 'muted'}>{t(failed ? 'cameraFailedCode' : 'scanCodeHint')}</p>
    </Sheet>
  );
}

export function LicenceSheet({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  return <Sheet title={t('licence')} onClose={onClose}><LicencePanel onDone={onClose} /></Sheet>;
}

export function LicenceSettings() {
  const { t, licence: { facts } } = useApp();
  return facts && <section className="card stack"><h2>🔑 {t('licence')}</h2><LicencePanel /></section>;
}
