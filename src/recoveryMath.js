import { MUSCLES } from './lib';

// Regeneracja partii: zmęczenie z ostatnich treningów się sumuje i z czasem wygasa.
// To szacunek, nie nauka: sen, stres i jedzenie też mają wpływ.

// Czas regeneracji (godziny) po typowym treningu partii (TYPICAL ciężkich serii).
const BASE = {
  Klatka: 48,
  Plecy: 48,
  Barki: 48,
  Biceps: 36,
  Triceps: 36,
  Przedramiona: 36,
  Brzuch: 36,
  Czworogłowe: 60,
  'Dwugłowe uda': 60,
  Pośladki: 48,
  Łydki: 36,
};

// Ćwiczenia złożone obciążają też partie pomocnicze (liczone jako 0,4 serii).
const SECONDARY = {
  Klatka: ['Triceps', 'Barki'],
  Plecy: ['Biceps', 'Przedramiona'],
  Barki: ['Triceps'],
  Czworogłowe: ['Pośladki'],
  'Dwugłowe uda': ['Pośladki'],
};
const SECONDARY_WEIGHT = 0.4;

const TYPICAL = 5; // tyle serii do upadku = dokładnie BASE godzin
const HALF = 0.5; // zmęczenie spada o połowę co HALF × BASE godzin (klatka: co 24 h)
const READY = TYPICAL / 2 ** (1 / HALF); // poniżej tego zmęczenia partia jest gotowa

// Ciężkość serii: RPE 10 = 1, RPE 8 = 0,8, RPE 6 = 0,6, najmniej 0,5. Brak RPE = RPE 10, jak w całej aplikacji.
export const effort = (rpe) => {
  const v = rpe === null || rpe === undefined || rpe === '' ? 10 : Number(rpe);
  return Number.isFinite(v) ? Math.min(1, Math.max(0.5, v / 10)) : 1;
};

// Sen: średnia z 3 ostatnich nocy wydłuża regenerację wszystkich partii (umowne progi, nie wartości z badań).
export const NIGHTS = 3;
export function sleepFactor(minutes) {
  const v = minutes.filter((m) => m > 0);
  if (!v.length) return 1;
  const h = v.reduce((a, b) => a + b, 0) / v.length / 60;
  return h >= 7 ? 1 : h >= 6 ? 1.05 : h >= 5 ? 1.1 : 1.2;
}

// slow = mnożnik czasu regeneracji ze snu (1 = bez zmian)
export function compute(workouts, now, slow = 1) {
  const half = (g) => HALF * BASE[g] * slow;
  const load = {}; // partia -> zmęczenie, które zostało do teraz
  const last = {}; // partia -> { at, sets } ostatniego treningu (co najmniej 1 seria)
  for (const w of workouts) {
    const at = new Date(w.started_at).getTime();
    const sets = {};
    const fatigue = {};
    const add = (g, n, f) => {
      sets[g] = (sets[g] || 0) + n;
      fatigue[g] = (fatigue[g] || 0) + f;
    };
    for (const we of w.workout_exercises || []) {
      const ex = we.exercises;
      if (!ex) continue;
      const work = (we.sets || []).filter((s) => !s.is_warmup);
      if (!work.length) continue;
      const f = work.reduce((sum, s) => sum + effort(s.rpe), 0);
      add(ex.muscle_group, work.length, f);
      if (ex.kind === 'zlozone')
        for (const g of SECONDARY[ex.muscle_group] || []) add(g, work.length * SECONDARY_WEIGHT, f * SECONDARY_WEIGHT);
    }
    const hours = Math.max(0, (now - at) / 36e5);
    for (const g of Object.keys(sets)) {
      if (!BASE[g]) continue;
      load[g] = (load[g] || 0) + fatigue[g] / 2 ** (hours / half(g));
      if (sets[g] >= 1 && (!last[g] || at > last[g].at)) last[g] = { at, sets: sets[g] };
    }
  }

  return MUSCLES.map((g) => {
    const l = last[g];
    if (!l) return { g, ratio: Infinity, never: true };
    const hours = (now - l.at) / 36e5;
    // need = ile godzin od ostatniego treningu mija do gotowości (razem z resztą zmęczenia z wcześniejszych)
    const need = Math.max(1, hours + half(g) * Math.log2(load[g] / READY));
    return { g, ratio: hours / need, hours, need, sets: Math.round(l.sets) };
  });
}
