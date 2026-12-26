import { useState } from 'react';
import { normalizePhone } from '../domain/customer';
import { LANGUAGES, type Lang } from '../i18n';
import { licence, PRIVACY_VERSION } from '../licence/licence';
import { useApp } from '../ui/app-context';
import { Choice, Field, useBusy } from '../ui/components';

const TYPES = [
  { value: 'Vegetable', key: 'typeVegetable' }, { value: 'Fruit', key: 'typeFruit' }, { value: 'Grocery', key: 'typeGrocery' }, { value: 'Other', key: 'typeOther' },
] as const;

/**
 * The first screen of a new install: only the mobile number and the agreement are needed.
 * `onLater` is given only on a phone that was already in use before sign-up existed.
 */
export function SignUp({ onDone, onLater }: { onDone: (hasCode: boolean) => void; onLater?: () => void }) {
  const { shop, t, toast, attempt, updateShop, licence: { update } } = useApp();
  const [form, setForm] = useState({
    phone: onLater ? shop.phone : '', ownerName: '', shopName: onLater ? shop.name : '', shopType: '', address: onLater ? shop.address : '', town: '', pinCode: '',
  });
  const [agreed, setAgreed] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, run] = useBusy();
  const input = (key: keyof typeof form) => ({ value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }) });
  const phone = normalizePhone(form.phone);
  const pinCode = form.pinCode.replace(/\s/g, '');
  const pinOk = pinCode === '' || /^[1-9]\d{5}$/.test(pinCode);

  const send = (hasCode: boolean) =>
    run(async () => {
      setTried(true);
      if (!phone) return toast(t('errPhone'), 'error');
      if (!pinOk) return toast(t('errPinCode'), 'error');
      if (!agreed) return toast(t('errAgree'), 'error');
      const text = (value: string) => value.trim();
      await attempt(async () => {
        const facts = await licence.signUp({
          phone, ownerName: text(form.ownerName), shopName: text(form.shopName), shopType: form.shopType, address: text(form.address), town: text(form.town), pinCode,
          language: shop.language, privacy: PRIVACY_VERSION,
        });
        // Typed once: the same details go on the bills. They can be changed in Settings.
        await updateShop({ ...shop, name: text(form.shopName) || shop.name, phone: shop.phone || phone, address: text(form.address) || shop.address });
        update(facts);
        onDone(hasCode);
      });
    });

  return (
    <main className="signup">
      <form className="stack" onSubmit={(e) => {
        e.preventDefault();
        void send(false);
      }}>
        <div className="row"><img src="/logo.svg" alt="" width="56" height="56" /><div><h1>Connect2Soft</h1><p className="muted">{t('signUpTitle')}</p></div></div>
        <Choice<Lang> value={shop.language} onChange={(language) => void attempt(() => updateShop({ ...shop, language }))}
          options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} />
        <Field label={`${t('mobile')} *`} type="tel" autoComplete="tel-national" maxLength={16} bad={tried && !phone} {...input('phone')} />
        <Field label={t('ownerName')} autoComplete="name" maxLength={80} {...input('ownerName')} />
        <Field label={t('shopName')} maxLength={80} {...input('shopName')} />
        <div className="types"><Choice label={t('shopType')} value={form.shopType} onChange={(shopType) => setForm({ ...form, shopType })}
          options={TYPES.map((x) => ({ value: x.value as string, label: t(x.key) }))} /></div>
        <Field label={t('address')} maxLength={200} {...input('address')} />
        <div className="row">
          <Field label={t('town')} maxLength={60} {...input('town')} />
          <Field label={t('pinCode')} inputMode="numeric" maxLength={7} bad={!pinOk && (tried || pinCode.length >= 6)} {...input('pinCode')} />
        </div>
        <p className="muted">{t('onlyMobile')}</p>
        <label className={tried && !agreed ? 'agree bad' : 'agree'}>
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>{t('privacyNote')} <a href="https://connect2soft.com/privacy#billing-app" target="_blank" rel="noreferrer">{t('readMore')}</a></span>
        </label>
        <button type="submit" className="primary big" disabled={busy}>{t(busy ? 'loading' : onLater ? 'save' : 'startTrial')}</button>
        <button type="button" disabled={busy} onClick={() => void send(true)}>🔑 {t('haveCode')}</button>
        {onLater && <button type="button" disabled={busy} onClick={onLater}>{t('later')}</button>}
      </form>
    </main>
  );
}
