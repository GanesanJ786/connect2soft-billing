import { HELP, helpText } from '../i18n/help';
import { useApp } from './app-context';
import { Sheet } from './components';

/** Country code + number, digits only. Same number as connect2soft.com. */
const SUPPORT_WHATSAPP = '917538865687';

export function HelpSheet({ onClose }: { onClose: () => void }) {
  const { lang, t } = useApp();
  return (
    <Sheet title={t('help')} onClose={onClose}>
      {HELP.map((topic) => (
        <details key={topic.title[0]} className="card">
          <summary>{topic.icon} {helpText(topic.title, lang)}</summary>
          <ol>{topic.steps.map((s) => <li key={s[0]}>{helpText(s, lang)}</li>)}</ol>
        </details>
      ))}
      <a className="support" href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noreferrer">💬 {t('whatsappHelp')}</a>
    </Sheet>
  );
}
