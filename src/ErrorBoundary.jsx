import React from 'react';

// Zabezpieczenie: błąd przy rysowaniu ekranu dawał czarny ekran. Teraz jest komunikat i przycisk,
// a trwający trening zostaje (zapisuje się w telefonie po każdej zmianie, patrz DRAFT_KEY w App.jsx).
export default class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    // po publikacji nowej wersji stary plik ekranu może już nie istnieć: jedno ciche odświeżenie
    if (/dynamically imported module|Importing a module script failed|module script/i.test(String(error?.message))) {
      try {
        if (Date.now() - Number(sessionStorage.getItem('beyond_reload') || 0) < 60000) return;
        sessionStorage.setItem('beyond_reload', String(Date.now()));
      } catch {
        return;
      }
      window.location.reload();
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    let en = false;
    try {
      en = document.documentElement.lang === 'en';
    } catch {
      /* zostaje polski */
    }
    return (
      <div className="crash">
        <b>{en ? 'Something went wrong' : 'Coś poszło nie tak'}</b>
        <p>{en ? 'Your workout is saved. Tap the button and keep going.' : 'Twój trening jest zapisany. Kliknij przycisk i ćwicz dalej.'}</p>
        <button className="btn primary" onClick={() => window.location.reload()}>
          {en ? 'Back to the app' : 'Wróć do aplikacji'}
        </button>
        <p className="mute small">{String(this.state.error?.message || this.state.error).slice(0, 200)}</p>
      </div>
    );
  }
}
