import { useEffect, useState, type ReactNode } from 'react';
import { cloud, cloudSupported, isResetCode } from '../cloud/cloud';
import { useApp } from './app-context';
import { Field, Sheet, useBusy } from './components';

const RELOCK_AFTER_MS = 5 * 60 * 1000;

function PinForm({ onUnlocked }: { onUnlocked: () => void }) {
  const { repo, shop, t, toast, attempt } = useApp();
  const [secret, setSecret] = useState('');
  const [forgot, setForgot] = useState(false);
  const [busy, run] = useBusy();
  const submit = () =>
    run(() => attempt(async () => {
      if (forgot && cloudSupported() && isResetCode(secret)) {
        await cloud.resetPin(secret);
        await repo.removePin(shop.id);
        toast(t('pinRecovered'));
        return onUnlocked();
      }
      const result = await repo.checkPin(shop.id, secret);
      setSecret('');
      if (result === 'wrong' || result === 'locked') return toast(t(result === 'wrong' ? 'errPinWrong' : 'errPinLocked'), 'error');
      if (result === 'recovered') toast(t('pinRecovered'));
      onUnlocked();
    }));
  return (
    <form className="stack" onSubmit={(e) => {
      e.preventDefault();
      if (secret) void submit();
    }}>
      {forgot
        ? <Field key="code" label={t('recoveryCode')} value={secret} onChange={(e) => setSecret(e.target.value)} />
        : <Field key="pin" label={t('enterPin')} type="password" inputMode="numeric" value={secret} onChange={(e) => setSecret(e.target.value)} />}
      <button type="submit" className="primary big" disabled={busy || !secret}>🔓 {t('unlock')}</button>
      {forgot && cloudSupported() && <p className="muted">{t('pinAskUs')}</p>}
      {!forgot && <button type="button" onClick={() => { setForgot(true); setSecret(''); }}>{t('forgotPin')}</button>}
    </form>
  );
}

/** Shows its content only after the owner PIN. Leaving the screen locks it again. */
export function OwnerGate({ children }: { children: ReactNode }) {
  const { repo, shop, t, attempt } = useApp();
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    void attempt(async () => setOpen(!(await repo.hasPin(shop.id))));
  }, [repo, shop.id]);
  useEffect(() => {
    // Short trips, such as choosing a backup file, do not lock it.
    let hiddenAt = 0;
    const onChange = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > RELOCK_AFTER_MS) {
        void attempt(async () => setOpen(!(await repo.hasPin(shop.id))));
      }
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [repo, shop.id]);
  if (open === null) return <p className="muted">{t('loading')}</p>;
  return open ? <>{children}</> : <div className="lock"><p>🔒</p><PinForm onUnlocked={() => setOpen(true)} /></div>;
}

/** Asks for the PIN before one action. */
export function PinSheet({ onUnlocked, onClose }: { onUnlocked: () => void; onClose: () => void }) {
  const { t } = useApp();
  return <Sheet title={`🔒 ${t('ownerPin')}`} onClose={onClose}><PinForm onUnlocked={onUnlocked} /></Sheet>;
}
