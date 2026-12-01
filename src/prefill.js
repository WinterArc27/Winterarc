import { supabase } from './supabase';

// Podpowiedzi serii (prefill) z ostatniego razu.
// name podane (trening z planu): najpierw ostatni raz w treningu o tej nazwie, czyli w tym treningu z planu;
// ćwiczenie nigdy tam nierobione → ostatni raz gdziekolwiek. Bez name (Powtórz): ostatni raz gdziekolwiek.
// Zwraca { [exercise_id]: { sets: [...posortowane], pulley_ratio } }.
export async function lastByExercise(userId, ids, name) {
  const out = {};
  const fetchLast = async (want, onlyName) => {
    if (!want.length) return;
    let q = supabase
      .from('workouts')
      .select('started_at,name,workout_exercises!inner(exercise_id,pulley_ratio,sets(set_number,weight_kg,reps,rpe,is_warmup))')
      .eq('user_id', userId)
      .in('workout_exercises.exercise_id', want)
      .order('started_at', { ascending: false })
      .limit(40);
    if (onlyName) q = q.eq('name', onlyName);
    const { data } = await q;
    for (const w of data || [])
      for (const we of w.workout_exercises || [])
        if (!out[we.exercise_id]) out[we.exercise_id] = { sets: [...(we.sets || [])].sort((a, b) => a.set_number - b.set_number), pulley_ratio: we.pulley_ratio };
  };
  if (name) await fetchLast(ids, name);
  await fetchLast(ids.filter((id) => !out[id]), null);
  return out;
}

export const hintOf = (s) =>
  s && {
    weight: String(s.weight_kg).replace('.', ','),
    reps: String(s.reps),
    rpe: s.rpe !== null && s.rpe !== undefined ? String(Number(s.rpe)) : '',
  };

// n pustych serii z podpowiedziami z ps (brak serii o tym numerze = ostatnia dostępna)
export const hintedSets = (n, ps) =>
  Array.from({ length: Math.max(1, n) }, (_, j) => {
    const s = ps[j] || ps[ps.length - 1];
    return { weight: '', reps: '', rpe: '', warm: ps[j]?.is_warmup || false, done: false, hint: hintOf(s) };
  });
