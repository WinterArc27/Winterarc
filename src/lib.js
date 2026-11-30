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

// Wysiłek serii. W bazie zawsze zapisujemy RPE (6-10 co 0,5).
// Kto woli RIR (powtórzenia w zapasie), wybiera je w profilu: RPE = 10 - RIR.
// Dzięki temu rankingi liczą się tak samo, niezależnie od wybranej skali.
export const RPE_VALUES = [10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6];

const comma = (n) => String(n).replace('.', ',');

// etykieta wartości RPE w skali wybranej przez użytkownika
export const effortText = (rpe, mode) => (mode === 'rir' ? comma(10 - Number(rpe)) : comma(Number(rpe)));

export const effortName = (mode) => (mode === 'rir' ? 'RIR' : 'RPE');

// Powtórzenia "do upadku": zrobione + zapas (RIR = 10 - RPE).
// Seria bez RPE liczy się jak RPE 10, więc stare wyniki się nie zmieniają.
export const effectiveReps = (r, rpe) => {
  const reps = Number(r) || 0;
  if (!reps || rpe === null || rpe === undefined || rpe === '') return reps;
  const v = Number(String(rpe).replace(',', '.'));
  if (!Number.isFinite(v)) return reps;
  return reps + Math.min(10, Math.max(0, 10 - v));
};

// Szacowany ciężar na jedno powtórzenie (wzór Epleya, z uwzględnieniem RPE)
export const e1rm = (w, r, rpe) => {
  const weight = Number(w) || 0;
  const reps = effectiveReps(r, rpe);
  if (!weight || !reps) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
};

// "100 kg × 5", "100 kg × 5 @8" (RPE) albo "100 kg × 5 · RIR 2"
export const rpeLabel = (rpe, mode = 'rpe') => {
  if (rpe === null || rpe === undefined || rpe === '') return '';
  return mode === 'rir' ? ` · RIR ${effortText(rpe, 'rir')}` : ` @${effortText(rpe, 'rpe')}`;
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
