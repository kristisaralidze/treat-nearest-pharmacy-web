import type { OpeningStatus } from '../types';
import { useI18n } from '../i18n';

/** Colour + text badge for open/closed/unknown, with the note read out. */
export function OpenBadge({ status }: { status: OpeningStatus }) {
  const { t } = useI18n();
  const label =
    status.state === 'open' ? t('open') : status.state === 'closed' ? t('closed') : t('hoursUnknown');
  return (
    <span className={`badge badge--${status.state}`}>
      <span className="badge__dot" aria-hidden="true" />
      <span className="badge__label">{label}</span>
      {status.note && <span className="badge__note">{status.note}</span>}
    </span>
  );
}
