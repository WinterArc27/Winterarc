import { e1rm, sexFactor, setLoad, MUSCLES } from './lib';
import { exFactor, isMachine } from './standards';

const TWO_WEEKS = 14 * 24 * 3600 * 1000;

// Poziomy siły partii mięśni: od zielonego do czerwonego.
// Kolory ustalone przez właściciela; ink = kolor napisu na tle danego poziomu.
export const LEVELS = [
  { name: 'Nowicjusz', color: '#48DDE0', ink: '#111111' },
  { name: 'Średniozaawansowany', color: '#B5E853', ink: '#111111' },
  { name: 'Zaawansowany', color: '#FF8A5B', ink: '#111111' },
  { name: 'Pro', color: '#F052A5', ink: '#111111' },
  { name: 'Bóg', color: '#D6B66F', ink: '#111111' },
];

// Progi (ustalone przez właściciela dla wyciskania leżąc): od tego szacowanego maxa ÷ masa ciała
// zaczyna się kolejny poziom (Średniozaawansowany, Zaawansowany, Pro, Bóg).
// Każde inne ćwiczenie ma progi w proporcji z norm siły (src/standards.js): progi × mnożnik ćwiczenia.
// Wyniki kobiet są przed porównaniem mnożone przez wyrównanie płci (sexFactor). Orientacyjne.
export const BASE = [1, 1.35, 1.7, 2];

// progi danego ćwiczenia (null = ćwiczenie nie liczy się do ludzika)
export function exThresholds(name, group, equipment) {
  const f = exFactor(name, group, equipment);
  return f ? BASE.map((v) => v * f) : null;
}

// Dla każdej partii: najlepszy wynik względem masy ciała, poziom i postęp do następnego.
// from/to (ms): tylko treningi z tego okresu (np. ostatnie 3 miesiące albo wszystko przed nimi).
// bodyWeight: liczba albo funkcja (czas) => waga z tamtego dnia, żeby siła z przeszłości
// była porównana z wagą z przeszłości.
export function groupLevels(workouts, userId, bodyWeight, sex, from = -Infinity, to = Infinity) {
  const bwAt = typeof bodyWeight === 'function' ? bodyWeight : () => bodyWeight;
  const out = Object.fromEntries(MUSCLES.map((g) => [g, { g, eq: 0, ratio: 0, f: 1, best: null, level: -1, next: 0 }]));
  if (!bodyWeight) return out;
  // Priorytet wolnego ciężaru (decyzja właściciela): seria na wyciągu/maszynie liczy się tylko wtedy,
  // gdy w ciągu 2 tygodni (przed albo po) osoba nie zrobiła w tej partii żadnej serii na wolnym ciężarze.
  const sets = [];
  const freeAt = Object.fromEntries(MUSCLES.map((g) => [g, []]));
  for (const w of workouts) {
    if (w.user_id !== userId) continue;
    const t = new Date(w.started_at).getTime();
    if (t < from || t >= to) continue;
    const bw = bwAt(t);
    if (!bw) continue;
    for (const we of w.workout_exercises || []) {
      const g = we.exercises?.muscle_group;
      if (!out[g]) continue;
      const f = exFactor(we.exercises?.name, g, we.exercises?.equipment);
      if (!f) continue;
      const machine = isMachine(we.exercises?.equipment);
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        // wyciąg/maszyna: ciężar ze stosu ÷ układ bloczków; masa ciała: + masa ciała (setLoad)
        const raw = e1rm(setLoad(s, we.exercises, bw), s.reps, s.rpe);
        if (!raw) continue;
        if (!machine) freeAt[g].push(t);
        sets.push({ g, t, bw, raw, f, machine, ex: we.exercises, date: w.started_at });
      }
    }
  }
  for (const x of sets) {
    if (x.machine && freeAt[x.g].some((tf) => Math.abs(tf - x.t) < TWO_WEEKS)) continue;
    const ratio = (x.raw * sexFactor(sex, x.ex?.name, x.g)) / x.bw;
    // porównanie między ćwiczeniami w skali wyciskania leżąc (ratio ÷ mnożnik ćwiczenia)
    const eq = ratio / x.f;
    if (eq > out[x.g].eq) out[x.g] = { ...out[x.g], eq, ratio, f: x.f, best: { name: x.ex?.name, name_en: x.ex?.name_en, e1rm: x.raw, date: x.date } };
  }
  for (const g of MUSCLES) {
    const o = out[g];
    if (!o.best) continue;
    const t = BASE;
    let lvl = 0;
    while (lvl < t.length && o.eq >= t[lvl]) lvl += 1;
    o.level = lvl;
    // postęp w obrębie poziomu (0-1)
    o.next = levelProgress(o.eq, t, lvl);
    // próg następnego poziomu dla najlepszego ćwiczenia (× masy ciała)
    o.nextAt = lvl >= t.length ? null : t[lvl] * o.f;
  }
  return out;
}

// Skala 0–100 (ustalona przez właściciela): Nowicjusz 0–49, Średniozaawansowany 50–69,
// Zaawansowany 70–89, Pro 90–95, Bóg 96–100.
export const BANDS = [0, 50, 70, 90, 96, 100];

// postęp w obrębie poziomu; w Bogu liczony do progu Boga + 25%
function levelProgress(ratio, t, lvl) {
  const lo = lvl === 0 ? 0 : t[lvl - 1];
  const hi = lvl >= t.length ? t[t.length - 1] * 1.25 : t[lvl];
  return Math.max(0, Math.min(1, (ratio - lo) / (hi - lo)));
}

// wynik 0–100 jednej partii z poziomu i postępu w nim
export const groupScore = (lvl, next) => BANDS[lvl] + next * (BANDS[lvl + 1] - BANDS[lvl]);

// poziom z wyniku 0–100
export const levelOfScore = (score) => {
  let l = 0;
  while (l < 4 && score >= BANDS[l + 1]) l += 1;
  return l;
};

// wynik 0-100: średnia wyników partii, które mają dane
export function progressScore(levels) {
  const vals = Object.values(levels).filter((l) => l.level >= 0).map((l) => groupScore(l.level, l.next));
  if (!vals.length) return null;
  // w dół, żeby np. 49,7 zostało Nowicjuszem (a nie wskoczyło na 50)
  return Math.min(100, Math.floor(vals.reduce((a, b) => a + b, 0) / vals.length));
}

// poziom całej sylwetki: z wyniku 0–100 (średnia partii), tak żeby zgadzał się ze skalą
export function overallLevel(levels) {
  const s = progressScore(levels);
  return s === null ? -1 : levelOfScore(s);
}

// wynik 0-100 dla jednej serii/ćwiczenia, w tej samej skali co ludzik
// e1rmKg: szacowany max ćwiczenia (przy wyciągach/maszynach już po układzie bloczków)
export function exerciseScore(e1rmKg, name, group, bodyWeight, sex, equipment) {
  const f = exFactor(name, group, equipment);
  const t = BASE;
  if (!f || !bodyWeight || !e1rmKg) return null;
  const ratio = (e1rmKg * sexFactor(sex, name, group)) / bodyWeight / f;
  let lvl = 0;
  while (lvl < t.length && ratio >= t[lvl]) lvl += 1;
  return Math.min(100, Math.floor(groupScore(lvl, levelProgress(ratio, t, lvl))));
}
