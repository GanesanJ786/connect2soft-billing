import { useEffect, useState } from 'react';
import type { Shop } from '../db/repository';
import { normalizeUpiId } from '../domain/upi';
import { LANGUAGES, type Lang } from '../i18n';
import { useApp } from '../ui/app-context';
import { LicenceSettings } from './Licence';
import { CloudSettings } from './CloudSettings';
import { BackupSettings, PinSettings } from './OwnerSettings';
import { Choice, Field, useBusy } from '../ui/components';
import { checkForUpdate, currentVersion, updatesSupported, type AvailableUpdate } from '../update/updater';

export function SettingsScreen({ onUpdate }: { onUpdate: (update: AvailableUpdate) => void }) {
  const { shop, t, updateShop, toast, attempt } = useApp();
  const [form, setForm] = useState(shop);
  const [busy, run] = useBusy();
  const [version, setVersion] = useState('');
  useEffect(() => {
    if (updatesSupported()) void currentVersion().then((v) => setVersion(`${v.name} (${v.code})`));
  }, []);
  const checkUpdate = () =>
    run(async () => {
      try {
        const update = await checkForUpdate();
        if (update) onUpdate(update);
        else toast(t('upToDate'));
      } catch (e) {
        console.warn(e);
        toast(t('errCheckUpdate'), 'error');
      }
    });
  /** Choices apply at once; text fields wait for Save and are kept as typed. */
  const choose = (change: Partial<Shop>) =>
    run(async () => {
      if (await attempt(() => updateShop({ ...shop, ...change }))) setForm((f) => ({ ...f, ...change }));
    });
  const save = () =>
    run(async () => {
      if (await attempt(() => updateShop(form))) toast(t('saved'));
    });
  return (
    <div className="stack">
      <LicenceSettings />
      <Choice<Lang> label={t('language')} value={shop.language} onChange={(language) => choose({ language })}
        options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} />
      <Field label={t('shopName')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Field label={t('phone')} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      <Field label={t('address')} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      <Field label={t('upiId')} inputMode="email" autoCapitalize="none" placeholder="shop@okaxis" value={form.upi_id}
        bad={form.upi_id.trim() !== '' && !normalizeUpiId(form.upi_id)} onChange={(e) => setForm({ ...form, upi_id: e.target.value })} />
      <button className="primary big" disabled={busy} onClick={save}>{t('save')}</button>
      <Choice<0 | 1> label={t('roundToRupee')} value={shop.round_to_rupee} onChange={(round_to_rupee) => choose({ round_to_rupee })}
        options={[{ value: 1, label: t('yes') }, { value: 0, label: t('no') }]} />
      <Choice<58 | 80> label={t('paperWidth')} value={shop.paper_width_mm} onChange={(paper_width_mm) => choose({ paper_width_mm })}
        options={[{ value: 58, label: '58 mm' }, { value: 80, label: '80 mm' }]} />
      <BackupSettings />
      <CloudSettings />
      <PinSettings />
      <p className="muted">{t('mockPrinter')}</p>
      {version && (
        <>
          <button disabled={busy} onClick={checkUpdate}>{t('checkUpdate')}</button>
          <p className="good">✓ {t('version')} {version}</p>
        </>
      )}
    </div>
  );
}
