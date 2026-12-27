import React from 'react';
import { useI18n } from './i18n';

function Fallback() {
  const { t } = useI18n();
  return (
    <div className="crash">
      <h2>{t('Coś poszło nie tak')}</h2>
      <p className="mute">{t('Trening jest zapisany w telefonie. Wczytaj aplikację ponownie.')}</p>
      <button className="btn primary" onClick={() => location.reload()}>{t('Wczytaj ponownie')}</button>
    </div>
  );
}

// Błąd w jednym ekranie nie zostawia czarnego ekranu: pokazuje komunikat i przycisk ponownego wczytania.
export default class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.error(err);
  }
  render() {
    return this.state.failed ? <Fallback /> : this.props.children;
  }
}
