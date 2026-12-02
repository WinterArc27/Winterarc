import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { I18nProvider } from './i18n';
import './styles.css';
import { applySavedTheme } from './theme';

applySavedTheme();

// Widoczna część ekranu (mniejsza przy otwartej klawiaturze na iPhonie). Okna (.modal)
// dopasowują się do niej, żeby dół listy nie chował się pod klawiaturą.
// Skrót na ekranie głównym iPhone'a (standalone + viewport-fit=cover): Safari zgłasza wysokość
// mniejszą niż ekran (błąd WebKit), więc pasek zakładek wisiał nad dołem. Wtedy bierzemy
// wysokość całego ekranu (--app-h); przy otwartej klawiaturze okna dalej biorą widoczną część.
const standalone = window.navigator.standalone === true;
const fullH = () => (standalone ? (window.innerWidth > window.innerHeight ? screen.width : screen.height) : window.innerHeight);
const vv = window.visualViewport;
const sync = () => {
  const full = fullH();
  const root = document.documentElement.style;
  root.setProperty('--app-h', `${full}px`);
  if (vv) {
    const keyboard = vv.height < window.innerHeight - 80;
    root.setProperty('--vv-h', `${standalone && !keyboard ? full : vv.height}px`);
    root.setProperty('--vv-top', `${vv.offsetTop}px`);
  }
};
if (vv) {
  vv.addEventListener('resize', sync);
  vv.addEventListener('scroll', sync);
}
window.addEventListener('resize', sync);
window.addEventListener('orientationchange', () => setTimeout(sync, 300));
sync();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </React.StrictMode>
);
