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

export const fmt = (n, digits = 1) => {
  const m = 10 ** digits;
  return String(Math.round(Number(n) * m) / m).replace('.', ',');
};

export const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });

export const fmtDateLong = (iso) =>
  new Date(iso).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' });

export const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });

// polska odmiana liczebników: plural(3, 'trening', 'treningi', 'treningów')
export const plural = (n, one, few, many) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (n === 1) return one;
  if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return few;
  return many;
};

export const fmtInt = (n) => Math.round(Number(n) || 0).toLocaleString('pl-PL');
