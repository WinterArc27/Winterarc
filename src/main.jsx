import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import ErrorBoundary from './ErrorBoundary';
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
// Największa widoczna wysokość przy danej szerokości = bez klawiatury (pasek Safari też zmienia wysokość, więc nie porównujemy z innerHeight)
let baseW = 0;
let baseH = 0;
const typing = () => {
  const el = document.activeElement;
  return !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|file|color)$/.test(el.type)));
};
const sync = () => {
  const full = fullH();
  const root = document.documentElement.style;
  root.setProperty('--app-h', `${full}px`);
  if (!vv) return;
  if (window.innerWidth !== baseW) {
    baseW = window.innerWidth;
    baseH = 0;
  }
  // przy otwartej klawiaturze aplikacja zajmuje tylko widoczną część nad klawiaturą (bez dolnego paska)
  const keyboard = typing() && vv.height < baseH - 120;
  if (!keyboard) baseH = Math.max(baseH, vv.height);
  document.documentElement.classList.toggle('kb', keyboard);
  root.setProperty('--vv-h', `${standalone && !keyboard ? full : vv.height}px`);
  root.setProperty('--vv-top', `${keyboard ? vv.offsetTop : 0}px`);
};
if (vv) {
  vv.addEventListener('resize', sync);
  vv.addEventListener('scroll', sync);
}
window.addEventListener('scroll', sync);
window.addEventListener('resize', sync);
window.addEventListener('orientationchange', () => setTimeout(sync, 300));
sync();

// Pole wpisywania: przewijamy tylko listę (.content), tak żeby pole było na środku widocznej części
const centerField = (el) => {
  const box = el.closest('.content, .modal-body, .modal');
  if (!box) return;
  const b = box.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  // pole widoczne nad klawiaturą = nic nie ruszamy; schowane = przesuwamy listę tak, żeby było na środku
  // lista przewija się pod rozmytym nagłówkiem: jego wysokość nie jest „widoczną” częścią
  const hdr = box.matches('.content') ? parseFloat(getComputedStyle(box.closest('.app') || box).getPropertyValue('--hdr-h')) || 0 : 0;
  const visTop = Math.max(b.top + hdr, 0) + 8;
  const visBottom = Math.min(b.bottom, vv ? vv.height : b.bottom) - 8;
  if (r.top >= visTop && r.bottom <= visBottom) return;
  const delta = r.top + r.height / 2 - (visTop + visBottom) / 2;
  box.scrollBy({ top: delta, behavior: 'smooth' });
};
// Stuknięcie w pole: fokus bez przesuwania strony przez iPhone'a (jedno przesunięcie listy zamiast dwóch skoków)
const isText = (el) => !!el?.matches?.('textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=file]):not([type=color])');
let touch = null;
document.addEventListener('touchstart', (e) => {
  const p = e.touches[0];
  touch = p ? { x: p.clientX, y: p.clientY } : null;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  const el = e.target;
  const p = e.changedTouches[0];
  if (!isText(el) || el === document.activeElement || el.disabled || el.readOnly || !touch || !p) return;
  if (Math.abs(p.clientX - touch.x) > 10 || Math.abs(p.clientY - touch.y) > 10) return;
  e.preventDefault();
  el.focus({ preventScroll: true });
});
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!el.matches?.('input, textarea')) return;
  sync();
  setTimeout(() => {
    sync();
    centerField(el);
  }, 300);
});
document.addEventListener('focusout', () => setTimeout(sync, 100));

// Notatki rosną razem z tekstem, bez przewijania w środku
document.addEventListener('input', (e) => {
  if (e.target.matches?.('textarea.note')) autoGrow(e.target);
});

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <I18nProvider>
        <App />
      </I18nProvider>
    </ErrorBoundary>
  </React.StrictMode>
);

// offline: aplikacja otwiera się bez zasięgu (public/sw.js); tylko na prawdziwej stronie, nie na localhost
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// zdjęcia: rozmyty, szary zarys do czasu wczytania, potem płynne wyostrzenie (styles.css: img:not(.loaded));
// zdarzenie „load” nie bąbelkuje, dlatego nasłuch w fazie przechwytywania
document.addEventListener(
  'load',
  (e) => {
    if (e.target?.tagName === 'IMG') e.target.classList.add('loaded');
  },
  true
);
document.addEventListener(
  'error',
  (e) => {
    if (e.target?.tagName === 'IMG') e.target.classList.add('loaded', 'broken');
  },
  true
);
