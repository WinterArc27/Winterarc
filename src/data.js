import { supabase, writes } from './supabase';
import { e1rm, setLoad, tagRatio } from './lib';

// Pobiera treningi całej ekipy i profile. Dla ~12 osób to małe dane,
// więc całą resztę (rekordy, ranking, wykresy) liczymy w przeglądarce.
// Pamięć podręczna: ten sam wynik przez 20 s, o ile w międzyczasie nic nie zapisano (zmiana zakładki nie pobiera wszystkiego od nowa).
// Po 20 s (bez własnych zapisów) od razu oddajemy ostatni wynik, a świeży pobieramy w tle na następne wejście:
// zakładki otwierają się natychmiast zamiast czekać na sieć.
let cache = null; // { at, n, p, done }
export function fetchAll() {
  if (cache && cache.n === writes.n) {
    if (Date.now() - cache.at < 20000 || !cache.done) return cache.p;
    const old = cache.done;
    refresh();
    return Promise.resolve(old);
  }
  return refresh();
}
function refresh() {
  const p = load();
  const entry = { at: Date.now(), n: writes.n, p, done: cache?.n === writes.n ? cache.done : null };
  cache = entry;
  p.then((r) => {
    if (r.error) {
      if (cache === entry) cache = entry.done ? { ...entry, p: Promise.resolve(entry.done) } : null; // błąd nie zostaje w pamięci
    } else entry.done = r;
  });
  return p;
}

// wpisy wagi (tylko własne): wspólna pamięć, pobierane z wyprzedzeniem razem z resztą danych
let wCache = null; // { n, p }
export function fetchWeights() {
  if (wCache && wCache.n === writes.n) return wCache.p;
  const p = supabase
    .from('body_weights')
    .select('id,day,weight_kg,note')
    .order('day')
    .then(({ data }) => data || []);
  wCache = { n: writes.n, p };
  return p;
}

async function load() {
  const [w, p] = await Promise.all([
    supabase
      .from('workouts')
      .select(
        'id,user_id,name,note,started_at,duration_min,visibility,photo_path,workout_shares(user_id),workout_crews(crew_id,note),workout_exercises(id,position,exercise_id,note,shared_to_crew,photo_path,unilateral,superset_group,pulley_ratio,exercises(name,name_en,muscle_group,equipment,unilateral),sets(set_number,weight_kg,reps,rpe,is_warmup,duration_sec,distance_km,kcal,avg_hr))'
      )
      .order('started_at', { ascending: false })
      .limit(1000),
    supabase.from('profiles').select('id,name,body_weight_kg,weight_hidden,sex,avatar_url,badge_showcase,created_at'),
  ]);
  // masa ciała osoby (z profilu) przy każdym treningu: potrzebna do ćwiczeń z masą ciała
  const bwOf = Object.fromEntries((p.data || []).map((x) => [x.id, Number(x.body_weight_kg) || 0]));
  for (const x of w.data || []) x._bw = bwOf[x.user_id] || 0;
  tagRatio(w.data); // układ bloczków do przeliczenia siły (patrz setLoad w lib.js)
  return {
    workouts: (w.data || []).slice().reverse(), // od najstarszego do najnowszego
    profiles: p.data || [],
    error: w.error || p.error || null,
  };
}

// Jedna pozycja = najlepsza seria (wg szacowanego max) danego ćwiczenia w danym treningu.
// Serie rozgrzewkowe są pomijane.
export function sessions(workouts) {
  const out = [];
  for (const w of workouts) {
    for (const we of w.workout_exercises || []) {
      let best = null;
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        const e = e1rm(setLoad(s, we.exercises, w._bw), s.reps, s.rpe);
        if (e > 0 && (!best || e > best.e1rm)) {
          best = { e1rm: e, w: Number(s.weight_kg), r: s.reps, rpe: s.rpe };
        }
      }
      if (best) {
        out.push({
          user_id: w.user_id,
          date: w.started_at,
          workout_id: w.id,
          exercise_id: we.exercise_id,
          name: we.exercises?.name,
          name_en: we.exercises?.name_en,
          group: we.exercises?.muscle_group,
          equipment: we.exercises?.equipment,
          best,
        });
      }
    }
  }
  return out;
}

