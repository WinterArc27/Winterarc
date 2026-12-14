import { e1rm, sexFactor, setLoad, MUSCLES } from './lib';
import { exThresholds, isMachine } from './standards';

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

// Progi: każde ćwiczenie ma własne mnożniki masy ciała ze Strength Level (src/standards.js):
// Novice → Średniozaawansowany, Intermediate → Zaawansowany, Advanced → Pro, Elite → Bóg.
// Wyniki kobiet są przed porównaniem mnożone przez wyrównanie płci (sexFactor). Orientacyjne.

// poziom (0–4) i postęp w nim dla mnożnika masy ciała względem progów ćwiczenia
function levelOf(ratio, t) {
  let lvl = 0;
  while (lvl < t.length && ratio >= t[lvl]) lvl += 1;
  return { lvl, next: levelProgress(ratio, t, lvl) };
}

// Dla każdej partii: najlepszy wynik względem masy ciała, poziom i postęp do następnego.
// from/to (ms): tylko treningi z tego okresu (np. ostatnie 3 miesiące albo wszystko przed nimi).
// bodyWeight: liczba albo funkcja (czas) => waga z tamtego dnia, żeby siła z przeszłości
// była porównana z wagą z przeszłości.
// freeOnly (ranking surowej siły): w partii z jakąkolwiek serią na wolnym ciężarze liczą się tylko wolne ciężary;
// partia bez wolnych ciężarów liczy się z wyciągów/maszyn.
// Pamięć przygotowanych serii: ciężka część (szacowany max, progi, poziom każdej serii) liczy się raz
// na zestaw treningów; kolejne wywołania (historia 12 punktów, „Start”, porównanie okresów) tylko filtrują po dacie.
const prepCache = new WeakMap();
function prepared(workouts, userId, bodyWeight, sex) {
  const fnKey = typeof bodyWeight === 'function' ? bodyWeight : null;
  let byWo = prepCache.get(workouts);
  if (!byWo) prepCache.set(workouts, (byWo = new Map()));
  const k = `${userId}|${sex}|${fnKey ? '' : bodyWeight}`;
  let byFn = byWo.get(k);
  if (!byFn) byWo.set(k, (byFn = new WeakMap()));
  const fk = fnKey || prepared;
  const hit = byFn.get(fk);
  if (hit) return hit;
  const bwAt = fnKey || (() => bodyWeight);
  const sets = [];
  for (const w of workouts) {
    if (w.user_id !== userId) continue;
    const t = new Date(w.started_at).getTime();
    const bw = bwAt(t);
    if (!bw) continue;
    for (const we of w.workout_exercises || []) {
      const g = we.exercises?.muscle_group;
      if (!MUSCLES.includes(g)) continue;
      const th = exThresholds(we.exercises?.name, g);
      if (!th) continue;
      const machine = isMachine(we.exercises?.equipment);
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        // wyciąg/maszyna: ciężar ze stosu ÷ układ bloczków; masa ciała: + masa ciała (setLoad)
        const raw = e1rm(setLoad(s, we.exercises, bw), s.reps, s.rpe);
        if (!raw) continue;
        const ratio = (raw * sexFactor(sex, we.exercises?.name, g)) / bw;
        // ćwiczenia porównujemy wynikiem 0–100 względem ich własnych progów
        const { lvl, next } = levelOf(ratio, th);
        sets.push({ g, t, raw, th, machine, ex: we.exercises, date: w.started_at, ratio, lvl, next, score: groupScore(lvl, next) });
      }
    }
  }
  // kolejność jak w treningach (ważna przy remisach wyniku)
  byFn.set(fk, sets);
  return sets;
}

export function groupLevels(workouts, userId, bodyWeight, sex, from = -Infinity, to = Infinity, freeOnly = false) {
  const out = Object.fromEntries(MUSCLES.map((g) => [g, { g, score: -1, ratio: 0, t: null, best: null, level: -1, next: 0, exs: {} }]));
  if (!bodyWeight) return out;
  const all = prepared(workouts, userId, bodyWeight, sex);
  const sets = from === -Infinity && to === Infinity ? all : all.filter((x) => x.t >= from && x.t < to);
  // Priorytet wolnego ciężaru (decyzja właściciela): seria na wyciągu/maszynie liczy się tylko wtedy,
  // gdy w ciągu 2 tygodni (przed albo po) osoba nie zrobiła w tej partii żadnej serii na wolnym ciężarze.
  const freeAt = Object.fromEntries(MUSCLES.map((g) => [g, []]));
  for (const x of sets) if (!x.machine) freeAt[x.g].push(x.t);
  // czasy posortowane: sprawdzenie „czy w ciągu 14 dni była seria na wolnym ciężarze” wyszukiwaniem binarnym
  for (const g of MUSCLES) freeAt[g].sort((a, b) => a - b);
  const freeNear = (arr, t) => {
    let lo = 0;
    let hi = arr.length;
    const lim = t - TWO_WEEKS;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid] <= lim) lo = mid + 1;
      else hi = mid;
    }
    return lo < arr.length && arr[lo] < t + TWO_WEEKS;
  };
  for (const x of sets) {
    const skipped = x.machine && (freeOnly ? freeAt[x.g].length > 0 : freeNear(freeAt[x.g], x.t));
    const { ratio, lvl, next, score } = x;
    // lista ćwiczeń partii (najlepszy wynik każdego), także tych, które nie liczą się do poziomu
    const key = x.ex?.name;
    const prev = out[x.g].exs[key];
    if (!prev || score > prev.score) out[x.g].exs[key] = { name: key, name_en: x.ex?.name_en, e1rm: x.raw, ratio, score, level: lvl, counted: (prev?.counted || false) || !skipped };
    else if (!skipped) prev.counted = true;
    if (skipped) continue;
    if (score > out[x.g].score) out[x.g] = { ...out[x.g], score, ratio, t: x.th, level: lvl, next, best: { name: x.ex?.name, name_en: x.ex?.name_en, e1rm: x.raw, date: x.date } };
  }
  for (const g of MUSCLES) {
    const o = out[g];
    if (!o.best) continue;
    // próg następnego poziomu dla najlepszego ćwiczenia (× masy ciała)
    o.nextAt = o.level >= o.t.length ? null : o.t[o.level];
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

// wynik do rankingu „Ogólna siła”: średnia z 6 najlepszych partii (nikt nie traci za słabe łydki czy brzuch),
// liczona dopiero od 4 partii z wynikiem (inaczej null = za mało danych)
export const RANK_TOP = 6;
export const RANK_MIN = 4;
export function rankScore(levels) {
  const vals = Object.values(levels).filter((l) => l.level >= 0).map((l) => groupScore(l.level, l.next));
  if (vals.length < RANK_MIN) return null;
  const top = vals.sort((a, b) => b - a).slice(0, RANK_TOP);
  return Math.min(100, Math.floor(top.reduce((a, b) => a + b, 0) / top.length));
}

// poziom całej sylwetki: z wyniku 0–100 (średnia partii), tak żeby zgadzał się ze skalą
export function overallLevel(levels) {
  const s = progressScore(levels);
  return s === null ? -1 : levelOfScore(s);
}

// wynik 0-100 dla jednej serii/ćwiczenia, w tej samej skali co ludzik
// e1rmKg: szacowany max ćwiczenia (przy wyciągach/maszynach już po układzie bloczków)
export function exerciseScore(e1rmKg, name, group, bodyWeight, sex) {
  const t = exThresholds(name, group);
  if (!t || !bodyWeight || !e1rmKg) return null;
  const ratio = (e1rmKg * sexFactor(sex, name, group)) / bodyWeight;
  const { lvl, next } = levelOf(ratio, t);
  return Math.min(100, Math.floor(groupScore(lvl, next)));
}
