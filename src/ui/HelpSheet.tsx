import { HELP, helpText } from '../i18n/help';
import { SUPPORT_PHONE } from '../licence/licence';
import { useApp } from './app-context';
import { Sheet } from './components';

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
      <a className="support" href={`https://wa.me/${SUPPORT_PHONE}`} target="_blank" rel="noreferrer">💬 {t('whatsappHelp')}</a>
    </Sheet>
  );
}
