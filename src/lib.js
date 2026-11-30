export const MUSCLES = [
  'Klatka', 'Plecy', 'Barki', 'Biceps', 'Triceps', 'Przedramiona',
  'Brzuch', 'Czworogłowe', 'Dwugłowe uda', 'Pośladki', 'Łydki',
];

// Trzy główne boje do rankingu siły (nazwy jak w schema.sql)
export const MAIN_LIFTS = ['Wyciskanie sztangi leżąc', 'Przysiad ze sztangą', 'Martwy ciąg'];
export const LIFT_SHORT = {
  'Wyciskanie sztangi leżąc': 'Wyciskanie',
  'Przysiad ze sztangą': 'Przysiad',
  'Martwy ciąg': 'Martwy',
};

// Szacowany ciężar na jedno powtórzenie (wzór Epleya)
export const e1rm = (w, r) => {
  const weight = Number(w) || 0;
  const reps = Number(r) || 0;
  if (!weight || !reps) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
};

export const parseNum = (v) => Number(String(v ?? '').replace(',', '.')) || 0;

// Język formatowania dat i liczb ustawia I18nProvider (pl-PL albo en-GB).
let LOCALE = 'pl-PL';
export const setLocale = (l) => {
  LOCALE = l;
};
export const getLocale = () => LOCALE;

export const fmt = (n, digits = 1) => {
  const m = 10 ** digits;
  const out = String(Math.round(Number(n) * m) / m);
  return LOCALE === 'pl-PL' ? out.replace('.', ',') : out;
};

export const fmtDate = (iso) => new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });

export const fmtDateLong = (iso) =>
  new Date(iso).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });

export const fmtTime = (iso) => new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

// Układ bloczków N:1 (1 = zwykła jedna linka). Ciężar na uchwycie = ciężar na stosie / N.
// To idealna wartość z mechaniki bloczków, bez strat. Nie służy do porównywania ćwiczeń ani sprzętu.
export const effKg = (stackKg, ratio) => Number(stackKg) / (Number(ratio) || 1);

// polska odmiana liczebników: plural(3, 'trening', 'treningi', 'treningów')
export const plural = (n, one, few, many) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (n === 1) return one;
  if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return few;
  return many;
};

export const fmtInt = (n) => Math.round(Number(n) || 0).toLocaleString(LOCALE);

// Najlepsza seria jako tekst: "93,3 kg × 5" albo "8 powt." dla ćwiczeń z masą ciała.
export const bestLabel = (best, repsWord) => (best.bw ? `${best.r} ${repsWord}` : `${fmt(best.w)} kg × ${best.r}`);
