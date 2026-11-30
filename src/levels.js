import { sexFactor, MUSCLES } from './lib';
import { strengthE1rm, isFreeWeight } from './strength';

// Poziomy siły partii mięśni: od zielonego do czerwonego.
// Kolory ustalone przez właściciela; ink = kolor napisu na tle danego poziomu.
export const LEVELS = [
  { name: 'Nowicjusz', color: '#004225', ink: '#ffffff' },
  { name: 'Średniozaawansowany', color: '#FFF200', ink: '#111111' },
  { name: 'Zaawansowany', color: '#FF7E30', ink: '#111111' },
  { name: 'Pro', color: '#7B1B38', ink: '#ffffff' },
  { name: 'Bóg', color: '#332440', ink: '#ffffff' },
];

// Progi: najlepszy szacowany max w partii ÷ masa ciała, od którego zaczyna się
// kolejny poziom (Średniozaawansowany, Zaawansowany, Pro, Bóg).
// Oparte na typowych normach siły dla głównego ćwiczenia partii; to orientacyjne wartości.
// Wyniki kobiet są przed porównaniem mnożone przez wyrównanie płci (sexFactor).
export const THRESHOLDS = {
  Klatka: [0.75, 1.0, 1.25, 1.6], // wyciskanie leżąc
  Plecy: [1.25, 1.75, 2.25, 2.75], // martwy ciąg
  Barki: [0.45, 0.65, 0.85, 1.05], // wyciskanie żołnierskie
  Biceps: [0.3, 0.45, 0.6, 0.75], // uginanie ze sztangą
  Triceps: [0.6, 0.85, 1.1, 1.35], // wyciskanie wąsko / dipy z obciążeniem
  Przedramiona: [0.25, 0.4, 0.55, 0.7],
  Brzuch: [0.2, 0.35, 0.5, 0.7], // ćwiczenia z obciążeniem
  Czworogłowe: [1.0, 1.4, 1.8, 2.3], // przysiad
  'Dwugłowe uda': [0.9, 1.3, 1.7, 2.1], // martwy rumuński
  Pośladki: [1.0, 1.5, 2.0, 2.6], // hip thrust
  Łydki: [0.8, 1.2, 1.6, 2.0],
};

// Dla każdej partii: najlepszy wynik względem masy ciała, poziom i postęp do następnego.
// from/to (ms): tylko treningi z tego okresu (np. ostatnie 3 miesiące albo wszystko przed nimi).
// bodyWeight: liczba albo funkcja (czas) => waga z tamtego dnia, żeby siła z przeszłości
// była porównana z wagą z przeszłości.
export function groupLevels(workouts, userId, bodyWeight, sex, from = -Infinity, to = Infinity) {
  const bwAt = typeof bodyWeight === 'function' ? bodyWeight : () => bodyWeight;
  const out = Object.fromEntries(MUSCLES.map((g) => [g, { g, ratio: 0, best: null, level: -1, next: 0 }]));
  if (!bodyWeight) return out;
  // osobno najlepszy wynik z wolnego ciężaru i z maszyn/wyciągów; jeśli ktoś ma w partii
  // wolny ciężar, to on jest podstawą (maszyny się różnią), inaczej liczą się maszyny bez kary
  const machine = Object.fromEntries(MUSCLES.map((g) => [g, { ratio: 0, best: null }]));
  for (const w of workouts) {
    if (w.user_id !== userId) continue;
    const t = new Date(w.started_at).getTime();
    if (t < from || t >= to) continue;
    const bw = bwAt(t);
    if (!bw) continue;
    for (const we of w.workout_exercises || []) {
      const g = we.exercises?.muscle_group;
      if (!out[g]) continue;
      const slot = isFreeWeight(we.exercises?.equipment) ? out[g] : machine[g];
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        const eq = strengthE1rm(we.exercises, s, bw);
        if (!eq) continue;
        const ratio = (eq * sexFactor(sex, we.exercises?.name, g)) / bw;
        if (ratio > slot.ratio) {
          slot.ratio = ratio;
          slot.best = { name: we.exercises?.name, w: Number(s.weight_kg) || 0, r: s.reps, date: w.started_at };
        }
      }
    }
  }
  for (const g of MUSCLES) {
    const o = out[g];
    if (!o.best && machine[g].best) {
      o.ratio = machine[g].ratio;
      o.best = machine[g].best;
    }
    if (!o.best) continue;
    const t = THRESHOLDS[g];
    let lvl = 0;
    while (lvl < t.length && o.ratio >= t[lvl]) lvl += 1;
    o.level = lvl;
    // postęp w obrębie poziomu (0-1); na poziomie Bóg zawsze pełny
    const lo = lvl === 0 ? 0 : t[lvl - 1];
    const hi = t[lvl];
    o.next = lvl >= t.length ? 1 : Math.max(0, Math.min(1, (o.ratio - lo) / (hi - lo)));
    o.nextAt = lvl >= t.length ? null : hi;
  }
  return out;
}

// poziom całej sylwetki: średnia z poziomów partii, które mają dane
export function overallLevel(levels) {
  const vals = Object.values(levels).filter((l) => l.level >= 0).map((l) => l.level);
  if (!vals.length) return -1;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

// wynik 0-100: średnia z partii (poziom + postęp w poziomie) / 5 poziomów
export function progressScore(levels) {
  const vals = Object.values(levels).filter((l) => l.level >= 0).map((l) => Math.min(5, l.level + l.next));
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length / 5) * 100);
}

// wynik 0-100 dla jednej serii/ćwiczenia, w tej samej skali co ludzik
// e1rmKg: szacowany max już przeliczony na główne ćwiczenie partii (strengthE1rm)
export function exerciseScore(e1rmKg, name, group, bodyWeight, sex) {
  const t = THRESHOLDS[group];
  if (!t || !bodyWeight || !e1rmKg) return null;
  const ratio = (e1rmKg * sexFactor(sex, name, group)) / bodyWeight;
  let lvl = 0;
  while (lvl < t.length && ratio >= t[lvl]) lvl += 1;
  const lo = lvl === 0 ? 0 : t[lvl - 1];
  const next = lvl >= t.length ? 1 : Math.max(0, Math.min(1, (ratio - lo) / (t[lvl] - lo)));
  return Math.round(((lvl + next) / 5) * 100);
}
