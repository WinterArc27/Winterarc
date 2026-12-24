import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { plural, setLocale } from './lib';

// Typografia: twarda spacja (\u00A0) po jednoliterowych spójnikach i przyimkach (a, i, o, u, w, z — „sierotki”)
// i między liczbą a jednostką, żeby „w” albo „kg” nie zostawały same na końcu/początku wiersza.
const NB = '\u00A0';
export function typo(s) {
  if (typeof s !== 'string' || s.indexOf(' ') < 0) return s;
  return s
    .replace(/(?<=^|[\s(„"])([aiouwzAIOUWZ]) /g, `$1${NB}`)
    .replace(/(?<=\s)(na|do|ze|od|po|za|we|ku|co|ok\.|np\.) (?=\S)/g, `$1${NB}`) // krótkie przyimki trzymają się następnego słowa
    .replace(/(\d) (kg|g|pkt|powt\.?|min|km|s|h|%|×|x|dni|dnia|kcal|os\.|tyg\.?|mies\.?|lat|serii|serie|seria|treningów|treningi|trening)(?=[\s.,;:!?)”]|$)/g, `$1${NB}$2`)
    .replace(/\b(RIR|RPE) (?=\d)/g, `$1${NB}`)
    .replace(/ ([–—·÷]) /g, `${NB}$1 `); // myślnik i kropka rozdzielająca nigdy nie zaczynają wiersza
}


// Angielskie teksty ładowane dopiero, gdy ktoś wybierze angielski (osobny plik, polski start lżejszy o ok. 80 KB)
let EN = {};
let PLURAL_EN = {};
let GROUP_EN = {};
let EQUIP_EN = {};
let enReady = false;
let enLoading = null;
const loadEN = () =>
  (enLoading ||= import('./en_all').then((m) => {
    EN = m.EN;
    PLURAL_EN = m.PLURAL_EN;
    GROUP_EN = m.GROUP_EN;
    EQUIP_EN = m.EQUIP_EN;
    enReady = true;
  }));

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

// Nazwa ćwiczenia w bieżącym języku także poza komponentami z hookiem (zmiana języka odświeża całą aplikację).
let CURRENT = readLang() || 'pl';
export const exLabel = (ex) => typo(CURRENT === 'en' && ex?.name_en ? ex.name_en : ex?.name || '');


// Tłumaczenie poza komponentami (stałe, funkcje pomocnicze): tt('Polski tekst', { zmienna: 1 }).
export const tt = (key, vars) => {
  let s = CURRENT === 'en' ? EN[key] ?? key : key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
  return s;
};
// Liczba mnoga poza komponentami: ttp(3, 'seria', 'serie', 'serii')
export const ttp = (n, one, few, many) => {
  if (CURRENT !== 'en') return plural(n, one, few, many);
  const f = PLURAL_EN[one];
  return f ? (n === 1 ? f[0] : f[1]) : one;
};

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(readLang() || 'pl');
  // ustawiamy od razu, żeby daty i liczby w tym samym renderze miały dobry język
  setLocale(lang === 'en' ? 'en-GB' : 'pl-PL');
  CURRENT = lang;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // angielski: najpierw dociągamy teksty (chwila przy starcie), dopiero potem rysujemy aplikację
  const [, setTick] = useState(0);
  useEffect(() => {
    if (lang === 'en' && !enReady) loadEN().then(() => setTick((n) => n + 1));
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
      return typo(s);
    };
    // tp(3, 'trening', 'treningi', 'treningów'): polska odmiana, po angielsku liczba pojedyncza/mnoga
    const tp = (n, one, few, many) => {
      if (!en) return plural(n, one, few, many);
      const f = PLURAL_EN[one];
      return f ? (n === 1 ? f[0] : f[1]) : one;
    };
    const exName = (ex) => typo(en && ex?.name_en ? ex.name_en : ex?.name || '');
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
  }, [lang, setLang, lang === 'en' && enReady]);

  if (lang === 'en' && !enReady) return null;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
