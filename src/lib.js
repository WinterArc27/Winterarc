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
  // twarde spacje: „RIR 2” nie przechodzi samo do nowej linii
  return mode === 'rir' ? `\u00A0· RIR\u00A0${effortText(rpe, 'rir')}` : `\u00A0@${effortText(rpe, 'rpe')}`;
};

// Język dat i liczb. Ustawia go I18nProvider (src/i18n.jsx) po wyborze języka w Profilu.
let LOCALE = 'pl-PL';
export const setLocale = (l) => {
  LOCALE = l;
};
export const getLocale = () => LOCALE;

// polska odmiana liczebników: plural(3, 'trening', 'treningi', 'treningów')
export const plural = (n, one, few, many) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (n === 1) return one;
  if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return few;
  return many;
};


export const parseNum = (v) => Number(String(v ?? '').replace(',', '.')) || 0;

// Cardio (v22): seria ma czas, dystans, kalorie i tętno zamiast ciężaru i powtórzeń
export const isCardio = (ex) => ex?.muscle_group === 'Cardio';
const pos = (v) => {
  const x = parseNum(v);
  return x > 0 ? x : null;
};
// pola serii cardio do zapisu w bazie (z pól formularza: dur = minuty, km, kcal, hr)
export const cardioRow = (s) => ({
  weight_kg: 0,
  reps: 0,
  rpe: null,
  is_warmup: false,
  duration_sec: pos(s.dur) ? Math.round(pos(s.dur) * 60) : null,
  distance_km: pos(s.km),
  kcal: pos(s.kcal) ? Math.round(pos(s.kcal)) : null,
  avg_hr: pos(s.hr) ? Math.round(pos(s.hr)) : null,
});
// suma serii cardio jednego ćwiczenia: czas (s), dystans (km), tempo (s/km), wydolność (m na uderzenie serca)
export function cardioSum(we) {
  const ss = (we.sets || []).filter((x) => x.duration_sec);
  if (!ss.length) return null;
  const dur = ss.reduce((a, x) => a + x.duration_sec, 0);
  const dist = ss.reduce((a, x) => a + (Number(x.distance_km) || 0), 0);
  const hr = ss.filter((x) => x.avg_hr && x.distance_km);
  const eff = hr.length ? Math.max(...hr.map((x) => (Number(x.distance_km) * 1000) / ((x.duration_sec / 60) * x.avg_hr))) : 0;
  return { dur, dist, pace: dist > 0 ? dur / dist : 0, eff };
}
export const paceText = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
// rekordy cardio sesji `cur` względem wcześniejszych sesji `prevs` (pierwszy raz = brak rekordów); t = tłumacz
export function cardioRecords(cur, prevs, t) {
  if (!cur || !prevs.length) return [];
  const best = { dur: 0, dist: 0, pace: Infinity, eff: 0 };
  for (const c of prevs) {
    best.dur = Math.max(best.dur, c.dur);
    best.dist = Math.max(best.dist, c.dist);
    if (c.pace) best.pace = Math.min(best.pace, c.pace);
    if (c.eff) best.eff = Math.max(best.eff, c.eff);
  }
  const out = [];
  const f = (v, d) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
  if (cur.dur > best.dur) out.push(t('najdłużej: {v} min', { v: Math.round(cur.dur / 60) }));
  if (cur.dist > best.dist && cur.dist > 0) out.push(t('najdalej: {v} km', { v: f(cur.dist, 2) }));
  if (cur.pace && cur.pace < best.pace) out.push(t('najlepsze tempo: {v}/km', { v: paceText(cur.pace) }));
  if (cur.eff && cur.eff > best.eff && best.eff > 0) out.push(t('najlepsza wydolność: {v} m/uderzenie', { v: f(cur.eff, 2) }));
  return out;
}

// opis zapisanej serii cardio: „32 min · 5,2 km · 410 kcal · 148 bpm”
export const cardioText = (s) =>
  [
    s.duration_sec != null && `${Math.round(s.duration_sec / 60)}\u00A0min`,
    s.distance_km != null && `${String(Number(s.distance_km)).replace('.', ',')}\u00A0km`,
    s.kcal != null && `${s.kcal}\u00A0kcal`,
    s.avg_hr != null && `${s.avg_hr}\u00A0bpm`,
  ]
    .filter(Boolean)
    .join('\u00A0· ');

export const fmt = (n, digits = 1) => {
  const m = 10 ** digits;
  const [int, dec] = String(Math.round(Number(n) * m) / m).split('.');
  // polska norma: liczby od pięciu cyfr dzieli się odstępem co trzy (4920, ale 12 450)
  const grouped = int.replace('-', '').length > 4 ? int.replace(/\B(?=(\d{3})+$)/g, '\u00A0') : int;
  return dec ? `${grouped},${dec}` : grouped;
};

export const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });

export const fmtDateLong = (iso) =>
  new Date(iso).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });

// ---------- wyrównanie płci w rankingach ----------
// Kobieta przy tej samej masie ciała ma średnio mniej siły, najbardziej w górnych partiach,
// najmniej w pośladkach i nogach. Wynik kobiety mnożymy, żeby rywalizacja z mężczyznami była uczciwa.
// Mnożnik ≈ 1 / (siła kobiet / siła mężczyzn przy tej samej masie ciała).
// Dane: wyniki z zawodów trójboju (wyciskanie ok. 54%, martwy ok. 68% wyniku mężczyzn
// w tej samej kategorii wagowej) i badania siły górnych/dolnych partii. To szacunek.
const FEMALE_LIFT = {
  'Wyciskanie sztangi leżąc': 1.85,
  'Przysiad ze sztangą': 1.5,
  'Martwy ciąg': 1.48,
};
const FEMALE_GROUP = {
  Klatka: 1.85,
  Barki: 1.8,
  Triceps: 1.8,
  Biceps: 1.8,
  Przedramiona: 1.75,
  Plecy: 1.6,
  Brzuch: 1.6,
  Czworogłowe: 1.5,
  'Dwugłowe uda': 1.45,
  Łydki: 1.4,
  Pośladki: 1.25,
};

export const sexFactor = (sex, exName, group) => {
  if (sex !== 'k') return 1;
  return FEMALE_LIFT[exName] ?? FEMALE_GROUP[group] ?? 1.5;
};

// „pon., 30 lis · 18:42”
export const fmtDateTime = (iso) =>
  `${fmtDateLong(iso)} · ${new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}`;

// Ćwiczenia z masą ciała (pompki, dipy, podciąganie…): wpisany ciężar to obciążenie DODATKOWE,
// a do siły liczy się masa ciała + dodatek (podciąganie 10 kg = masa ciała + 10 kg).
export const isBodyweight = (ex) => ex?.equipment === 'masa ciała';
// „80 kg × 5”; ćwiczenie z masą ciała bez dodatku: „10 powt.” zamiast mylącego „0 kg × 10”
export const setText = (w, reps, ex, t) => (isBodyweight(ex) && !Number(w) ? `${reps}\u00A0${t('powt.')}` : `${fmt(Number(w))}\u00A0kg\u00A0×\u00A0${reps}`);

// Układ bloczków N:1 (1 = zwykła jedna linka, tak jest domyślnie).
// Ciężar na uchwycie = ciężar na stosie / N. To idealna wartość z mechaniki bloczków, bez strat na tarcie.
// Dzielimy tylko w obrębie jednego ćwiczenia, według układu wybranego dla niego. Aplikacja NIE ma żadnych
// przeliczników między maszynami, wyciągiem i wolnym ciężarem: ciężar ze stosu nie jest równy ciężarowi sztangi.
export const RATIOS = [1, 2, 3, 4];
export const effKg = (stackKg, ratio) => Number(stackKg) / (Number(ratio) || 1);
// układ bloczków ma sens tylko przy wyciągach i maszynach (nie przy sztandze, hantlach, masie ciała)
export const hasPulley = (ex) => ex?.equipment === 'wyciąg' || ex?.equipment === 'maszyna';
// rzeczywisty ciężar serii do objętości: ze stosu ÷ układ bloczków ćwiczenia
export const setKg = (s, we) => effKg(Number(s.weight_kg) || 0, we?.pulley_ratio ?? s._r);
// Objętość: ciężar wpisuje się na jedną stronę, więc hantle (para albo jedna ręka po kolei), ćwiczenia
// unilateralne (obie strony) i dwa wyciągi naraz (brama, krzyżowanie linek) liczą się ×2.
export const volSides = (we) => {
  const ex = we?.exercises;
  if (ex?.equipment === 'hantle') return 2;
  if (we?.unilateral ?? ex?.unilateral) return 2;
  if (/brama|krzyżowanie linek|crossover/i.test(ex?.name || '')) return 2;
  return 1;
};
export const volKg = (s, we) => setKg(s, we) * volSides(we);

// Do każdej serii dopisuje układ bloczków jej ćwiczenia (s._r), żeby setLoad wiedział, ile dzielić.
export function tagRatio(workouts) {
  for (const w of workouts || [])
    for (const we of w.workout_exercises || [])
      for (const s of we.sets || []) s._r = Number(we.pulley_ratio) || 1;
  return workouts;
}

export const setLoad = (s, ex, bodyWeight) =>
  effKg(Number(s.weight_kg) || 0, s._r) + (isBodyweight(ex) ? Number(bodyWeight) || 0 : 0);

// domyślny układ bloczków dla ćwiczenia (decyzja właściciela: na jego siłowni ten wyciąg ma 2:1)
const DEFAULT_RATIO = { 'Uginanie ramion na wyciągu': 2 };
export const defaultRatio = (ex) => DEFAULT_RATIO[ex?.name] || 1;
