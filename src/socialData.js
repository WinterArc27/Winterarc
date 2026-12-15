import { supabase } from './supabase';
import { sexFactor , setKg, volKg, e1rm, setLoad, MAIN_LIFTS } from './lib';
import { groupLevels, progressScore } from './levels';

// ---------- widoczność treningów ----------
// Liczby (rankingi, kalendarz, wyzwania) liczą wszystkie treningi.
// Szczegóły, feed i reakcje tylko dla treningów udostępnionych danej osobie.
// cały trening widoczny: własny, dla całej ekipy albo udostępniony mi wybiórczo
export const fullView = (w, meId) =>
  w.user_id === meId ||
  (w.visibility || 'crew') === 'crew' ||
  (w.visibility === 'selected' && (w.workout_shares || []).some((s) => s.user_id === meId));

// ćwiczenia, które mogę zobaczyć: wszystkie albo tylko te udostępnione ekipie przez ⋯
export const visibleExercises = (w, meId) =>
  [...(w.workout_exercises || [])]
    .sort((a, b) => a.position - b.position)
    .filter((we) => fullView(w, meId) || we.shared_to_crew);

export const canSee = (w, meId) => fullView(w, meId) || (w.workout_exercises || []).some((we) => we.shared_to_crew);

// objętość tylko z widocznych ćwiczeń
export const visibleVolume = (w, meId) =>
  visibleExercises(w, meId).reduce(
    (a, we) => a + (we.sets || []).filter((s) => !s.is_warmup).reduce((b, s) => b + volKg(s, we) * s.reps, 0),
    0
  );

// ---------- tygodnie (od poniedziałku, czas lokalny) ----------
export const weekStart = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

// ---------- liczenie ----------
const workingSets = (w) =>
  (w.workout_exercises || []).flatMap((we) =>
    (we.sets || []).filter((s) => !s.is_warmup).map((s) => ({ ...s, kg: setKg(s, we), vkg: volKg(s, we), ex: we.exercises?.name || '', group: we.exercises?.muscle_group || '' }))
  );

// objętość z wyrównaniem płci (dla rankingów); sex: 'k', 'm' albo null
export const fairVolumeOfW = (w, sex) =>
  workingSets(w).reduce((a, s) => a + s.vkg * s.reps * sexFactor(sex, s.ex, s.group), 0);

export const volumeOfW = (w) => workingSets(w).reduce((a, s) => a + s.vkg * s.reps, 0);

// Treningi i objętość każdej osoby w tygodniu zaczynającym się w `start`
export function weekTable(workouts, profiles, start) {
  const end = addDays(start, 7).getTime();
  const from = start.getTime();
  const rows = profiles.map((p) => ({ p, count: 0, volume: 0, fair: 0 }));
  const byId = Object.fromEntries(rows.map((r) => [r.p.id, r]));
  for (const w of workouts) {
    const t = new Date(w.started_at).getTime();
    if (t < from || t >= end || !byId[w.user_id]) continue;
    byId[w.user_id].count += 1;
    byId[w.user_id].volume += volumeOfW(w);
    byId[w.user_id].fair += fairVolumeOfW(w, byId[w.user_id].p.sex);
  }
  return rows;
}

// Ile tygodni z rzędu ktoś trenował. Bieżący tydzień bez treningu nie przerywa serii
// (jeszcze trwa), liczymy wtedy od poprzedniego.
export function weekStreak(workouts, userId, now = new Date()) {
  const weeks = new Set(workouts.filter((w) => w.user_id === userId).map((w) => dayKey(weekStart(w.started_at))));
  let cur = weekStart(now);
  if (!weeks.has(dayKey(cur))) cur = addDays(cur, -7);
  let n = 0;
  while (weeks.has(dayKey(cur))) {
    n += 1;
    cur = addDays(cur, -7);
  }
  return n;
}

// ---------- wyzwanie miesiąca (wybierane automatycznie, co miesiąc kolejne) ----------
const LEGS = ['Czworogłowe', 'Dwugłowe uda', 'Pośladki', 'Łydki'];
const ARMS = ['Biceps', 'Triceps', 'Przedramiona'];
const CHALLENGES = [
  { title: 'Najwięcej serii przysiadów', unit: 'serii', match: (n) => n === 'Przysiad ze sztangą', metric: 'sets' },
  { title: 'Największa objętość wyciskania leżąc', unit: 'kg', match: (n) => n === 'Wyciskanie sztangi leżąc', metric: 'volume' },
  { title: 'Najwięcej treningów', unit: 'treningów', match: null, metric: 'workouts' },
  { title: 'Najwięcej powtórzeń podciągania', unit: 'powt.', match: (n) => n.startsWith('Podciąganie'), metric: 'reps' },
  { title: 'Największa objętość martwego ciągu', unit: 'kg', match: (n) => n === 'Martwy ciąg', metric: 'volume' },
  { title: 'Najwięcej serii w miesiącu', unit: 'serii', match: () => true, metric: 'sets' },
  // dalej: nowe wyzwania (kolejne miesiące, bez powtórek)
  { title: 'Najwięcej dni z treningiem', unit: 'dni', metric: 'days' },
  { title: 'Największa objętość klatki', unit: 'kg', match: (n, g) => g === 'Klatka', metric: 'volume' },
  { title: 'Największy przyrost szacowanego maksa w trójboju', unit: 'kg', metric: 'e1rmGain', digits: 1 },
  { title: 'Najwięcej minut cardio', unit: 'min', metric: 'cardioMin' },
  { title: 'Największa objętość pleców', unit: 'kg', match: (n, g) => g === 'Plecy', metric: 'volume' },
  { title: 'Najwięcej nowych rekordów życiowych', unit: 'rekordów', metric: 'prs' },
  { title: 'Najwięcej serii nóg', unit: 'serii', match: (n, g) => LEGS.includes(g), metric: 'sets' },
  { title: 'Najwięcej powtórzeń pompek i dipów', unit: 'powt.', match: (n) => n.startsWith('Pompki') || n.startsWith('Dipy'), metric: 'reps' },
  { title: 'Największa objętość barków', unit: 'kg', match: (n, g) => g === 'Barki', metric: 'volume' },
  { title: 'Najwięcej partii zaliczonych co najmniej 2 razy', unit: 'partii', metric: 'groups2' },
  { title: 'Najwięcej serii blisko upadku (RIR 0–1)', unit: 'serii', match: () => true, setOk: (s) => s.rpe !== null && s.rpe !== undefined && Number(s.rpe) >= 9, metric: 'sets' },
  { title: 'Największy wzrost wyniku 0–100', unit: 'pkt', metric: 'scoreGain' },
  { title: 'Największa objętość nóg', unit: 'kg', match: (n, g) => LEGS.includes(g), metric: 'volume' },
  { title: 'Najwięcej różnych ćwiczeń', unit: 'ćwiczeń', metric: 'distinct' },
  { title: 'Największa objętość rąk', unit: 'kg', match: (n, g) => ARMS.includes(g), metric: 'volume' },
];

// wyzwania tygodnia (pon.–niedz.): krótsze, więc większa szansa na wygraną; kolejne tygodnie po kolei
const WEEKLY = [
  { title: 'Najwięcej serii klatki', unit: 'serii', match: (n, g) => g === 'Klatka', metric: 'sets' },
  { title: 'Najwięcej powtórzeń podciągania', unit: 'powt.', match: (n) => n.startsWith('Podciąganie'), metric: 'reps' },
  { title: 'Najwięcej serii nóg', unit: 'serii', match: (n, g) => LEGS.includes(g), metric: 'sets' },
  { title: 'Najwięcej dni z treningiem', unit: 'dni', metric: 'days' },
  { title: 'Najwięcej serii pleców', unit: 'serii', match: (n, g) => g === 'Plecy', metric: 'sets' },
  { title: 'Najwięcej serii blisko upadku (RIR 0–1)', unit: 'serii', match: () => true, setOk: (s) => s.rpe !== null && s.rpe !== undefined && Number(s.rpe) >= 9, metric: 'sets' },
  { title: 'Najwięcej serii barków', unit: 'serii', match: (n, g) => g === 'Barki', metric: 'sets' },
  { title: 'Najwięcej nowych rekordów życiowych', unit: 'rekordów', metric: 'prs' },
  { title: 'Najwięcej serii rąk', unit: 'serii', match: (n, g) => ARMS.includes(g), metric: 'sets' },
  { title: 'Najwięcej powtórzeń pompek i dipów', unit: 'powt.', match: (n) => n.startsWith('Pompki') || n.startsWith('Dipy'), metric: 'reps' },
  { title: 'Najwięcej różnych ćwiczeń', unit: 'ćwiczeń', metric: 'distinct' },
  { title: 'Najwięcej serii przysiadów', unit: 'serii', match: (n) => n === 'Przysiad ze sztangą', metric: 'sets' },
  { title: 'Najwięcej różnych partii mięśni', unit: 'partii', metric: 'groupsAny' },
  { title: 'Najcięższa pojedyncza seria wyciskania leżąc', unit: 'kg', metric: 'maxBench', digits: 1 },
  { title: 'Najwięcej serii brzucha', unit: 'serii', match: (n, g) => g === 'Brzuch', metric: 'sets' },
  { title: 'Najwięcej serii martwego ciągu', unit: 'serii', match: (n) => n === 'Martwy ciąg', metric: 'sets' },
  { title: 'Weekend wojownika: najwięcej serii w sobotę i niedzielę', unit: 'serii', metric: 'weekend' },
  { title: 'Największy przyrost szacowanego maksa w trójboju', unit: 'kg', metric: 'e1rmGain', digits: 1 },
  { title: 'Najwięcej treningów zaczętych przed południem', unit: 'treningów', metric: 'morning' },
];

export function weekChallenge(now = new Date()) {
  const start = weekStart(now);
  const wk = Math.floor(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) / (7 * 86400000));
  return { ...WEEKLY[wk % WEEKLY.length], start, end: addDays(start, 7), kind: 'week' };
}

export function monthChallenge(now = new Date()) {
  const c = CHALLENGES[(now.getFullYear() * 12 + now.getMonth()) % CHALLENGES.length];
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { ...c, start, end, kind: 'month' };
}

// wyzwania liczone inaczej niż „suma serii/objętości”: potrzebują historii albo grupowania
function specialScore(workouts, p, ch) {
  const mine = workouts.filter((w) => w.user_id === p.id); // od najstarszego
  const inMonth = (w) => {
    const t = new Date(w.started_at);
    return t >= ch.start && t < ch.end;
  };
  const best = (w, we) => Math.max(0, ...(we.sets || []).filter((x) => !x.is_warmup).map((x) => e1rm(setLoad(x, we.exercises, w._bw), x.reps, x.rpe)));
  if (ch.metric === 'days') return new Set(mine.filter(inMonth).map((w) => dayKey(w.started_at))).size;
  if (ch.metric === 'cardioMin')
    return mine.filter(inMonth).reduce((a, w) => a + workingSets(w).reduce((b, x) => b + (Number(x.duration_sec) || 0) / 60, 0), 0);
  if (ch.metric === 'distinct') return new Set(mine.filter(inMonth).flatMap((w) => workingSets(w).filter((x) => x.ex && (x.reps || x.duration_sec)).map((x) => x.ex))).size;
  if (ch.metric === 'groupsAny')
    return new Set(mine.filter(inMonth).flatMap((w) => workingSets(w).filter((x) => x.group && x.group !== 'Cardio' && (x.reps || x.duration_sec)).map((x) => x.group))).size;
  if (ch.metric === 'morning') return mine.filter((w) => inMonth(w) && new Date(w.started_at).getHours() < 12).length;
  if (ch.metric === 'weekend')
    return mine.filter(inMonth).reduce((a, w) => {
      const d = new Date(w.started_at).getDay();
      return d === 0 || d === 6 ? a + workingSets(w).filter((x) => x.reps || x.duration_sec).length : a;
    }, 0);
  if (ch.metric === 'maxBench') {
    let m = 0;
    for (const w of mine.filter(inMonth)) for (const we of w.workout_exercises || []) if (we.exercises?.name === 'Wyciskanie sztangi leżąc') m = Math.max(m, best(w, we));
    return m * sexFactor(p.sex, 'Wyciskanie sztangi leżąc');
  }
  if (ch.metric === 'groups2') {
    const days = {};
    for (const w of mine.filter(inMonth))
      for (const x of workingSets(w)) if (x.group && x.group !== 'Cardio') (days[x.group] ||= new Set()).add(dayKey(w.started_at));
    return Object.values(days).filter((d) => d.size >= 2).length;
  }
  if (ch.metric === 'prs' || ch.metric === 'e1rmGain') {
    const prev = {};
    const mon = {};
    let prs = 0;
    for (const w of mine) {
      for (const we of w.workout_exercises || []) {
        const name = we.exercises?.name;
        if (!name) continue;
        const b = best(w, we);
        if (!b) continue;
        if (inMonth(w)) {
          if (prev[name] > 0 && b > prev[name]) prs += 1;
          mon[name] = Math.max(mon[name] || 0, b);
        }
        if (new Date(w.started_at) < ch.end) prev[name] = Math.max(prev[name] || 0, b);
      }
    }
    if (ch.metric === 'prs') return prs;
    // przyrost: najlepszy w miesiącu minus najlepszy sprzed miesiąca (tylko gdy był wcześniej wynik)
    let gain = 0;
    for (const lift of MAIN_LIFTS) {
      let before = 0;
      for (const w of mine) {
        if (new Date(w.started_at) >= ch.start) break;
        for (const we of w.workout_exercises || []) if (we.exercises?.name === lift) before = Math.max(before, best(w, we));
      }
      if (before > 0 && mon[lift] > before) gain += (mon[lift] - before) * sexFactor(p.sex, lift);
    }
    return gain;
  }
  if (ch.metric === 'scoreGain') {
    const bw = Number(p.body_weight_kg) || 0;
    if (!bw) return 0;
    const a = progressScore(groupLevels(workouts, p.id, bw, p.sex, -Infinity, ch.start.getTime()));
    const b = progressScore(groupLevels(workouts, p.id, bw, p.sex, -Infinity, ch.end.getTime()));
    return a === null || b === null ? 0 : Math.max(0, b - a);
  }
  return 0;
}
const SPECIAL = ['days', 'cardioMin', 'distinct', 'groups2', 'groupsAny', 'morning', 'weekend', 'maxBench', 'prs', 'e1rmGain', 'scoreGain'];

// ostatnie zakończone wyzwania (poprzedni tydzień i poprzedni miesiąc) do okna z podium
export function finishedChallenges(now = new Date()) {
  const wk = weekChallenge(addDays(weekStart(now), -7));
  const mo = monthChallenge(new Date(now.getFullYear(), now.getMonth() - 1, 15));
  return [wk, mo].map((ch) => ({ ch, key: `${ch.kind}:${dayKey(ch.start)}` }));
}

export function challengeTable(workouts, profiles, ch) {
  const rows = Object.fromEntries(profiles.map((p) => [p.id, { p, score: 0 }]));
  if (SPECIAL.includes(ch.metric)) {
    for (const r of Object.values(rows)) r.score = specialScore(workouts, r.p, ch);
    return Object.values(rows).sort((a, b) => b.score - a.score);
  }
  // serie i treningi liczymy wprost; objętość i powtórzenia z wyrównaniem płci
  for (const w of workouts) {
    const t = new Date(w.started_at);
    if (t < ch.start || t >= ch.end || !rows[w.user_id]) continue;
    if (ch.metric === 'workouts') {
      rows[w.user_id].score += 1;
      continue;
    }
    for (const s of workingSets(w)) {
      if (!ch.match(s.ex, s.group) || (ch.setOk && !ch.setOk(s))) continue;
      if (ch.metric === 'sets') rows[w.user_id].score += 1;
      else if (ch.metric === 'reps') rows[w.user_id].score += s.reps * sexFactor(rows[w.user_id].p.sex, s.ex, s.group);
      else rows[w.user_id].score += s.vkg * s.reps * sexFactor(rows[w.user_id].p.sex, s.ex, s.group);
    }
  }
  return Object.values(rows).sort((a, b) => b.score - a.score);
}

// ---------- reakcje ----------
export const REACTIONS = [
  { kind: 'fire', icon: 'fire', label: 'Ogień' },
  { kind: 'muscle', icon: 'muscle', label: 'Mięsień' },
];

export async function fetchReactions() {
  const { data } = await supabase.from('reactions').select('id,workout_id,workout_exercise_id,user_id,kind,created_at');
  return data || [];
}

// włącza/wyłącza reakcję; zwraca nową listę wszystkich reakcji
export async function toggleReaction(all, { workoutId, weId = null, meId, kind }) {
  const mine = all.find(
    (r) => r.workout_id === workoutId && (r.workout_exercise_id || null) === weId && r.user_id === meId && r.kind === kind
  );
  if (mine) {
    const { error } = await supabase.from('reactions').delete().eq('id', mine.id);
    return error ? all : all.filter((r) => r.id !== mine.id);
  }
  const { data, error } = await supabase
    .from('reactions')
    .insert({ workout_id: workoutId, workout_exercise_id: weId, user_id: meId, kind })
    .select('id,workout_id,workout_exercise_id,user_id,kind')
    .single();
  return error ? all : [...all, data];
}

// ---------- udostępnianie ----------
// zapisuje komu pokazać trening: 'crew' albo 'selected' + lista osób
export async function saveSharing(workoutId, visibility, userIds) {
  const { error: e1 } = await supabase.from('workouts').update({ visibility }).eq('id', workoutId);
  if (e1) return e1;
  const { error: e2 } = await supabase.from('workout_shares').delete().eq('workout_id', workoutId);
  if (e2) return e2;
  if (visibility === 'selected' && userIds.length) {
    const { error: e3 } = await supabase
      .from('workout_shares')
      .insert(userIds.map((u) => ({ workout_id: workoutId, user_id: u })));
    if (e3) return e3;
  }
  return null;
}

// ---------- komentarze ----------
const C_FIELDS = 'id,workout_id,workout_exercise_id,user_id,body,photo_path,created_at';

export async function fetchComments(workoutId = null) {
  let q = supabase.from('comments').select(C_FIELDS).order('created_at');
  if (workoutId) q = q.eq('workout_id', workoutId);
  const { data } = await q;
  return data || [];
}

export async function addComment({ workoutId, weId = null, meId, body, photoPath = null }) {
  const { data, error } = await supabase
    .from('comments')
    .insert({ workout_id: workoutId, workout_exercise_id: weId, user_id: meId, body: body.trim(), photo_path: photoPath })
    .select(C_FIELDS)
    .single();
  return { data, error };
}

export async function deleteComment(id) {
  const { error } = await supabase.from('comments').delete().eq('id', id);
  return error;
}

// ---------- zdjęcia (prywatny koszyk „photos”, linki ważne godzinę) ----------
const urlCache = {};
export async function photoUrls(paths) {
  const need = [...new Set(paths.filter((p) => p && !urlCache[p]))];
  if (need.length) {
    const { data } = await supabase.storage.from('photos').createSignedUrls(need, 3600);
    for (const d of data || []) if (d.signedUrl) urlCache[d.path] = d.signedUrl;
  }
  return Object.fromEntries(paths.filter(Boolean).map((p) => [p, urlCache[p]]));
}

export async function uploadPhoto(path, blob) {
  const { error } = await supabase.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' });
  return error;
}
