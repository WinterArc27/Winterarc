import { e1rm, sexFactor, setLoad, MUSCLES } from './lib';

// Poziomy siły partii mięśni: od zielonego do czerwonego.
// Kolory ustalone przez właściciela; ink = kolor napisu na tle danego poziomu.
export const LEVELS = [
  { name: 'Nowicjusz', color: '#48DDE0', ink: '#111111' },
  { name: 'Średniozaawansowany', color: '#B5E853', ink: '#111111' },
  { name: 'Zaawansowany', color: '#FF8A5B', ink: '#111111' },
  { name: 'Pro', color: '#F052A5', ink: '#111111' },
  { name: 'Bóg', color: '#D6B66F', ink: '#111111' },
];

// Progi: najlepszy szacowany max w partii ÷ masa ciała, od którego zaczyna się
// kolejny poziom (Średniozaawansowany, Zaawansowany, Pro, Bóg).
// Ustalone przez właściciela dla klatki (wyciskanie leżąc): Pro od 1,7, Bóg od 2,0; pozostałe partie
// przeskalowane w tej samej proporcji co klatka (Średnio ×1,33, Zaaw. ×1,35, Pro ×1,36, Bóg ×1,25). Orientacyjne.
// Wyniki kobiet są przed porównaniem mnożone przez wyrównanie płci (sexFactor).
export const THRESHOLDS = {
  Klatka: [1, 1.35, 1.7, 2], // wyciskanie leżąc
  Plecy: [1.67, 2.36, 3.06, 3.44], // martwy ciąg
  Barki: [0.6, 0.88, 1.16, 1.31], // wyciskanie żołnierskie
  Biceps: [0.4, 0.61, 0.82, 0.94], // uginanie ze sztangą
  Triceps: [0.8, 1.15, 1.5, 1.69], // wyciskanie wąsko / dipy z obciążeniem
  Przedramiona: [0.33, 0.54, 0.75, 0.88],
  Brzuch: [0.27, 0.47, 0.68, 0.88], // ćwiczenia z obciążeniem
  Czworogłowe: [1.33, 1.89, 2.45, 2.88], // przysiad
  'Dwugłowe uda': [1.2, 1.76, 2.31, 2.62], // martwy rumuński
  Pośladki: [1.33, 2.03, 2.72, 3.25], // hip thrust
  Łydki: [1.07, 1.62, 2.18, 2.5],
};

// Ludzik i wynik 0–100 (decyzja właściciela): wyciąg liczy się jako 50% ciężaru, maszyna jako 70%,
// wolny ciężar (sztanga, hantle, masa ciała) bez zmian. Najpierw dzielimy przez układ bloczków
// (setLoad), potem ten mnożnik. Rekordy, wykresy i objętość zostają w prawdziwych kilogramach.
export const EQUIP_FACTOR = { wyciąg: 0.5, maszyna: 0.7 };
export const equipFactor = (equipment) => EQUIP_FACTOR[equipment] ?? 1;

// Dla każdej partii: najlepszy wynik względem masy ciała, poziom i postęp do następnego.
// from/to (ms): tylko treningi z tego okresu (np. ostatnie 3 miesiące albo wszystko przed nimi).
// bodyWeight: liczba albo funkcja (czas) => waga z tamtego dnia, żeby siła z przeszłości
// była porównana z wagą z przeszłości.
export function groupLevels(workouts, userId, bodyWeight, sex, from = -Infinity, to = Infinity) {
  const bwAt = typeof bodyWeight === 'function' ? bodyWeight : () => bodyWeight;
  const out = Object.fromEntries(MUSCLES.map((g) => [g, { g, ratio: 0, best: null, level: -1, next: 0 }]));
  if (!bodyWeight) return out;
  for (const w of workouts) {
    if (w.user_id !== userId) continue;
    const t = new Date(w.started_at).getTime();
    if (t < from || t >= to) continue;
    const bw = bwAt(t);
    if (!bw) continue;
    for (const we of w.workout_exercises || []) {
      const g = we.exercises?.muscle_group;
      if (!out[g]) continue;
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        // wolny ciężar bez zmian; wyciąg/maszyna: ciężar ze stosu ÷ układ bloczków (setLoad)
        const raw = e1rm(setLoad(s, we.exercises, bw), s.reps, s.rpe);
        if (!raw) continue;
        const ratio = (raw * equipFactor(we.exercises?.equipment) * sexFactor(sex, we.exercises?.name, g)) / bw;
        if (ratio > out[g].ratio) out[g] = { ...out[g], ratio, best: { name: we.exercises?.name, name_en: we.exercises?.name_en, e1rm: raw, date: w.started_at } };
      }
    }
  }
  for (const g of MUSCLES) {
    const o = out[g];
    if (!o.best) continue;
    const t = THRESHOLDS[g];
    let lvl = 0;
    while (lvl < t.length && o.ratio >= t[lvl]) lvl += 1;
    o.level = lvl;
    // postęp w obrębie poziomu (0-1)
    o.next = levelProgress(o.ratio, t, lvl);
    o.nextAt = lvl >= t.length ? null : t[lvl];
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
  const t = THRESHOLDS[group];
  if (!t || !bodyWeight || !e1rmKg) return null;
  const ratio = (e1rmKg * equipFactor(equipment) * sexFactor(sex, name, group)) / bodyWeight;
  let lvl = 0;
  while (lvl < t.length && ratio >= t[lvl]) lvl += 1;
  return Math.min(100, Math.floor(groupScore(lvl, levelProgress(ratio, t, lvl))));
}
