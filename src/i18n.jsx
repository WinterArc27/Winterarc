import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { plural, setLocale } from './lib';
import { EN, PLURAL_EN, GROUP_EN, EQUIP_EN } from './en';

// Klucz tłumaczenia to polski tekst. Po polsku wyświetla się on sam, po angielsku bierzemy wpis z src/en.js.
// Brak wpisu = pokazujemy polski tekst (nic się nie psuje, tylko jest po polsku).
const KEY = 'silownia_lang';

export const readLang = () => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'en' || v === 'pl' ? v : null;
  } catch {
    return null;
  }
};

const Ctx = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(readLang() || 'pl');
  // ustawiamy od razu, żeby daty i liczby w tym samym renderze miały dobry język
  setLocale(lang === 'en' ? 'en-GB' : 'pl-PL');

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l, remember = true) => {
    setLangState(l);
    if (remember) {
      try {
        localStorage.setItem(KEY, l);
      } catch {
        /* bez localStorage język działa do zamknięcia aplikacji */
      }
    }
  }, []);

  const value = useMemo(() => {
    const en = lang === 'en';
    const t = (key, vars) => {
      let s = en ? EN[key] ?? key : key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
      return s;
    };
    // tp(3, 'trening', 'treningi', 'treningów'): polska odmiana, po angielsku liczba pojedyncza/mnoga
    const tp = (n, one, few, many) => {
      if (!en) return plural(n, one, few, many);
      const f = PLURAL_EN[one];
      return f ? (n === 1 ? f[0] : f[1]) : one;
    };
    const exName = (ex) => (en && ex?.name_en ? ex.name_en : ex?.name || '');
    const group = (g) => (en ? GROUP_EN[g] || g : g);
    const equip = (e) => (en ? EQUIP_EN[e] || e : e);
    // względny czas: dziś, wczoraj, 3 dni temu, 2 tyg. temu
    const ago = (iso) => {
      const days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
      if (days <= 0) return t('dziś');
      if (days === 1) return t('wczoraj');
      if (days < 7) return t('{n} dni temu', { n: days });
      if (days < 60) return t('{n} tyg. temu', { n: Math.floor(days / 7) });
      return null;
    };
    return { lang, setLang, t, tp, exName, group, equip, ago };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
