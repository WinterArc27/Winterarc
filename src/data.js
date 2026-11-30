import { supabase } from './supabase';
import { e1rm, effKg } from './lib';

// Pobiera treningi całej ekipy i profile. Dla ~12 osób to małe dane,
// więc całą resztę (rekordy, ranking, wykresy) liczymy w przeglądarce.
export async function fetchAll() {
  const [w, p] = await Promise.all([
    supabase
      .from('workouts')
      .select(
        'id,user_id,started_at,duration_min,workout_exercises(position,exercise_id,superset_group,pulley_ratio,exercises(name,name_en,muscle_group,kind),sets(set_number,weight_kg,reps,is_warmup))'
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

// Jedna pozycja = najlepsza seria danego ćwiczenia w danym treningu. Serie rozgrzewkowe są pomijane.
// Ciężar w serii to ciężar na stosie/sztandze; dla układu bloczków N:1 liczymy siłę na uchwycie (stos / N).
// Ćwiczenia z masą ciała (0 kg) liczą się po powtórzeniach (bw: true, score = powtórzenia).
export function sessions(workouts) {
  const out = [];
  for (const w of workouts) {
    for (const we of w.workout_exercises || []) {
      let best = null;
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        const eff = effKg(s.weight_kg, we.pulley_ratio);
        const e = e1rm(eff, s.reps);
        const reps = Number(s.reps) || 0;
        if (!(e > 0) && !(reps > 0)) continue;
        const bw = !(e > 0);
        const cand = { e1rm: e, w: eff, r: reps, bw, score: bw ? reps : e, ratio: we.pulley_ratio || 1 };
        if (!best || (best.bw && !cand.bw) || (best.bw === cand.bw && cand.score > best.score)) best = cand;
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
      if (!s.is_warmup) v += effKg(s.weight_kg, we.pulley_ratio) * s.reps;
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
        volume += effKg(s.weight_kg, we.pulley_ratio) * s.reps;
      }
    }
  }
  return { sets, volume, exercises: (workout.workout_exercises || []).length };
};
