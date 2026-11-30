import { useState } from 'react';
import { useI18n } from './i18n';

// Krótki opis z przyciskiem „?”, który rozwija pełne wyjaśnienie.
export default function Info({ short, children, className = '', style }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className={`info ${className}`} style={style}>
      <div className="info-row">
        <span className="mute small">{short}</span>
        <button className={`info-q ${open ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t('Pełne wyjaśnienie')}>
          ?
        </button>
      </div>
      {open && <div className="info-full mute small">{children}</div>}
    </div>
  );
}
