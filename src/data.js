import { supabase } from './supabase';
import { e1rm, setLoad, tagRatio } from './lib';

// Pobiera treningi całej ekipy i profile. Dla ~12 osób to małe dane,
// więc całą resztę (rekordy, ranking, wykresy) liczymy w przeglądarce.
export async function fetchAll() {
  const [w, p] = await Promise.all([
    supabase
      .from('workouts')
      .select(
        'id,user_id,name,started_at,duration_min,visibility,photo_path,workout_shares(user_id),workout_exercises(id,position,exercise_id,note,shared_to_crew,photo_path,superset_group,pulley_ratio,exercises(name,name_en,muscle_group,equipment),sets(set_number,weight_kg,reps,rpe,is_warmup))'
      )
      .order('started_at', { ascending: false })
      .limit(1000),
    supabase.from('profiles').select('id,name,body_weight_kg,weight_hidden,sex,avatar_url'),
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
          best,
        });
      }
    }
  }
  return out;
}

export const volumeOf = (workout) => {
  let v = 0;
  for (const we of workout.workout_exercises || []) {
    for (const s of we.sets || []) {
      if (!s.is_warmup) v += Number(s.weight_kg) * s.reps;
    }
  }
  return v;
};
