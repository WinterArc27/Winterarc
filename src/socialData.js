import { supabase } from './supabase';
import { sexFactor , setKg, volKg } from './lib';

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
const CHALLENGES = [
  { title: 'Najwięcej serii przysiadów', unit: 'serii', match: (n) => n === 'Przysiad ze sztangą', metric: 'sets' },
  { title: 'Największa objętość wyciskania leżąc', unit: 'kg', match: (n) => n === 'Wyciskanie sztangi leżąc', metric: 'volume' },
  { title: 'Najwięcej treningów', unit: 'treningów', match: null, metric: 'workouts' },
  { title: 'Najwięcej powtórzeń podciągania', unit: 'powt.', match: (n) => n.startsWith('Podciąganie'), metric: 'reps' },
  { title: 'Największa objętość martwego ciągu', unit: 'kg', match: (n) => n === 'Martwy ciąg', metric: 'volume' },
  { title: 'Najwięcej serii w miesiącu', unit: 'serii', match: () => true, metric: 'sets' },
];

export function monthChallenge(now = new Date()) {
  const c = CHALLENGES[(now.getFullYear() * 12 + now.getMonth()) % CHALLENGES.length];
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { ...c, start, end };
}

export function challengeTable(workouts, profiles, ch) {
  const rows = Object.fromEntries(profiles.map((p) => [p.id, { p, score: 0 }]));
  // serie i treningi liczymy wprost; objętość i powtórzenia z wyrównaniem płci
  for (const w of workouts) {
    const t = new Date(w.started_at);
    if (t < ch.start || t >= ch.end || !rows[w.user_id]) continue;
    if (ch.metric === 'workouts') {
      rows[w.user_id].score += 1;
      continue;
    }
    for (const s of workingSets(w)) {
      if (!ch.match(s.ex)) continue;
      if (ch.metric === 'sets') rows[w.user_id].score += 1;
      else if (ch.metric === 'reps') rows[w.user_id].score += s.reps * sexFactor(rows[w.user_id].p.sex, s.ex, s.group);
      else rows[w.user_id].score += s.vkg * s.reps * sexFactor(rows[w.user_id].p.sex, s.ex, s.group);
    }
  }
  return Object.values(rows).sort((a, b) => b.score - a.score);
}

// ---------- reakcje ----------
export const REACTIONS = [
  { kind: 'fire', emoji: '🔥', label: 'Ogień' },
  { kind: 'muscle', emoji: '💪', label: 'Mięsień' },
];

export async function fetchReactions() {
  const { data } = await supabase.from('reactions').select('id,workout_id,workout_exercise_id,user_id,kind');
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
