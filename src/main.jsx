import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { I18nProvider } from './i18n';
import './styles.css';
import { applySavedTheme } from './theme';
import { autoGrow } from './autoGrow';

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
    const keyboard = vv.height < (standalone ? full : window.innerHeight) - 80;
    // przy otwartej klawiaturze aplikacja zajmuje tylko widoczną część (bez dolnego paska), więc ekran nie skacze
    document.documentElement.classList.toggle('kb', keyboard);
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

// Pole wpisywania: po otwarciu klawiatury przewiń tylko listę tak, żeby pole było na środku (iPhone sam przesuwał cały ekran)
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!el.matches?.('input, textarea')) return;
  setTimeout(() => {
    sync();
    if (vv) window.scrollTo(0, 0);
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 300);
});
document.addEventListener('focusout', () => setTimeout(sync, 300));

// Notatki rosną razem z tekstem, bez przewijania w środku
document.addEventListener('input', (e) => {
  if (e.target.matches?.('textarea.note')) autoGrow(e.target);
});

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </React.StrictMode>
);
