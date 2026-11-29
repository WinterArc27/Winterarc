import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  // Pomaga szybko znaleźć najczęstszy błąd: brak pliku .env
  console.error('Brak VITE_SUPABASE_URL lub VITE_SUPABASE_ANON_KEY. Uzupełnij plik .env.');
}

// "Zapamiętaj mnie": sesja ląduje w localStorage (zostaje po zamknięciu aplikacji)
// albo w sessionStorage (znika po zamknięciu karty). Wybór zapisuje setRemember().
const REMEMBER_KEY = 'silownia_remember';

const safe = (fn, fallback = null) => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

const storage = {
  getItem: (k) => safe(() => localStorage.getItem(k) ?? sessionStorage.getItem(k)),
  setItem: (k, v) =>
    safe(() => {
      const remember = localStorage.getItem(REMEMBER_KEY) !== '0';
      if (remember) {
        localStorage.setItem(k, v);
        sessionStorage.removeItem(k);
      } else {
        sessionStorage.setItem(k, v);
        localStorage.removeItem(k);
      }
    }),
  removeItem: (k) =>
    safe(() => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    }),
};

export const setRemember = (on) => safe(() => localStorage.setItem(REMEMBER_KEY, on ? '1' : '0'));
export const getRemember = () => safe(() => localStorage.getItem(REMEMBER_KEY) !== '0', true);

export const supabase = createClient(url, key, {
  auth: { storage, persistSession: true, autoRefreshToken: true },
});
