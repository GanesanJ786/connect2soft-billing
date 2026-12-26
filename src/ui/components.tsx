import { useCallback, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useApp } from './app-context';
import { pushBackHandler } from './back';

/** Without `onClose` the sheet can only be left through its own buttons. */
export function Sheet({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  const { t } = useApp();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => pushBackHandler(() => close.current?.()), []);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{title}</h2>
          {onClose && <button className="icon" onClick={onClose} aria-label={t('close')}>✕</button>}
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, bad, ...input }: { label: string; bad?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={bad ? 'field bad' : 'field'}>
      <span>{label}</span>
      <input autoComplete="off" aria-invalid={bad || undefined} {...input} />
    </label>
  );
}

export function Choice<T extends string | number>({ options, value, onChange, label }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  return (
    <div className="field">
      {label && <span>{label}</span>}
      <div className="choice" role="group" aria-label={label}>
        {options.map((o) => (
          <button type="button" key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

export function Amount({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'amount strong' : 'amount'}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

/** Loads data for a screen; `reload` after a write. A late answer to an old query is dropped. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): [T | null, () => Promise<void>] {
  const { attempt } = useApp();
  const [data, setData] = useState<T | null>(null);
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const ticket = ++latest.current;
    await attempt(async () => {
      const result = await load();
      if (ticket === latest.current) setData(result);
    });
  }, deps);
  useEffect(() => {
    void reload();
    return () => void latest.current++;
  }, [reload]);
  return [data, reload];
}

/** Ignores repeat taps while an action is running, so a bill cannot be saved twice. */
export function useBusy(): [boolean, (action: () => Promise<unknown>) => Promise<void>] {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return [busy, run];
}
