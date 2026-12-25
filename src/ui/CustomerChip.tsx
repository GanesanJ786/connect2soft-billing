import type { Customer } from '../db/repository';
import { formatRupees } from '../domain/money';
import { useApp } from './app-context';

/** Who this bill is for. Tap the name to change, ✕ to remove. */
export function CustomerChip({ customer, onChange, onRemove }: { customer: Customer; onChange: () => void; onRemove: () => void }) {
  const { t } = useApp();
  return (
    <div className="chip">
      <button className="grow" onClick={onChange}>
        <b>👤 {customer.name}</b>
        <small>
          {customer.due_paise > 0 && <span className="due">{t('due')} {formatRupees(customer.due_paise)} · </span>}
          {t('points')} {customer.points}
        </small>
      </button>
      <button className="icon" aria-label={t('remove')} onClick={onRemove}>✕</button>
    </div>
  );
}
