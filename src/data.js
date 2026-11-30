import { supabase } from './supabase';
import { e1rm } from './lib';

// Pobiera treningi całej ekipy i profile. Dla ~12 osób to małe dane,
// więc całą resztę (rekordy, ranking, wykresy) liczymy w przeglądarce.
export async function fetchAll() {
  const [w, p] = await Promise.all([
    supabase
      .from('workouts')
      .select(
        'id,user_id,started_at,duration_min,workout_exercises(position,exercise_id,exercises(name,muscle_group,kind),sets(set_number,weight_kg,reps,is_warmup))'
      )
      .order('started_at', { ascending: false })
      .limit(1000),
    supabase.from('profiles').select('id,name,body_weight_kg,weight_hidden'),
  ]);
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
        const e = e1rm(s.weight_kg, s.reps);
        if (e > 0 && (!best || e > best.e1rm)) {
          best = { e1rm: e, w: Number(s.weight_kg), r: s.reps };
        }
      }
      if (best) {
        out.push({
          user_id: w.user_id,
          date: w.started_at,
          workout_id: w.id,
          exercise_id: we.exercise_id,
          name: we.exercises?.name,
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

// Liczba serii roboczych (bez rozgrzewkowych), objętość i liczba ćwiczeń jednego treningu.
export const statsOf = (workout) => {
  let sets = 0;
  let volume = 0;
  for (const we of workout.workout_exercises || []) {
    for (const s of we.sets || []) {
      if (!s.is_warmup) {
        sets += 1;
        volume += Number(s.weight_kg) * s.reps;
      }
    }
  }
  return { sets, volume, exercises: (workout.workout_exercises || []).length };
};
