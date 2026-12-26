import { supabase } from './supabase';
import { e1rm } from './lib';

// Podpowiedzi serii (prefill) z ostatniego razu.
// plan = { planId, name } (trening z planu): najpierw ostatni raz w tym treningu planu (workouts.plan_id),
// potem w starszych treningach o tej nazwie (sprzed v19), na końcu gdziekolwiek. Bez planu (Powtórz): gdziekolwiek.
// Zwraca { [exercise_id]: { sets: [...posortowane], pulley_ratio } }.
export async function lastByExercise(userId, ids, plan) {
  const out = {};
  const fetchLast = async (want, filter) => {
    if (!want.length) return;
    let q = supabase
      .from('workouts')
      .select('started_at,name,workout_exercises!inner(exercise_id,pulley_ratio,sets(set_number,weight_kg,reps,rpe,is_warmup,duration_sec,distance_km,kcal,avg_hr))')
      .eq('user_id', userId)
      .in('workout_exercises.exercise_id', want)
      .order('started_at', { ascending: false })
      .limit(40);
    if (filter) q = q.eq(filter[0], filter[1]);
    const { data } = await q;
    for (const w of data || [])
      for (const we of w.workout_exercises || [])
        if (!out[we.exercise_id]) out[we.exercise_id] = { sets: strongFirst(we.sets || []), pulley_ratio: we.pulley_ratio };
  };
  if (plan?.planId) await fetchLast(ids, ['plan_id', plan.planId]);
  if (plan?.name) await fetchLast(ids.filter((id) => !out[id]), ['name', plan.name]);
  await fetchLast(ids.filter((id) => !out[id]), null);
  return out;
}

// Kolejność podpowiedzi: rozgrzewka na początku (jak była), potem serie robocze od najsilniejszej
// (szac. max z zapasem; przy równym albo bez ciężaru: więcej kg, potem więcej powtórzeń). Cardio bez zmian.
const power = (s) => (Number(s.weight_kg) > 0 ? e1rm(Number(s.weight_kg), Number(s.reps) || 0, s.rpe) : 0);
export function strongFirst(sets) {
  const byNum = [...sets].sort((a, b) => a.set_number - b.set_number);
  if (byNum.some((s) => s.duration_sec || s.distance_km)) return byNum;
  const warm = byNum.filter((s) => s.is_warmup);
  const work = byNum
    .filter((s) => !s.is_warmup)
    .sort((a, b) => power(b) - power(a) || (Number(b.weight_kg) || 0) - (Number(a.weight_kg) || 0) || (Number(b.reps) || 0) - (Number(a.reps) || 0) || a.set_number - b.set_number);
  return [...warm, ...work];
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

// Serie robocze z treningów z ostatnich 14 dni (od najnowszego), dla każdego ćwiczenia osobno:
// { [exercise_id]: [[hint, hint, …], …] }. Podpowiedź dodatkowej serii (ponad liczbę z ostatniego razu)
// bierze ją z niedawnego treningu, w którym tych serii było więcej.
// planId: przy treningu z planu tylko treningi z tego samego treningu planu (np. push 2 nie bierze z push 1).
export async function recentByExercise(userId, ids, { days = 14, planId = null } = {}) {
  const out = {};
  if (!ids.length) return out;
  let q = supabase
    .from('workouts')
    .select('started_at,workout_exercises!inner(exercise_id,sets(set_number,weight_kg,reps,rpe,is_warmup))')
    .eq('user_id', userId)
    .in('workout_exercises.exercise_id', ids)
    .gte('started_at', new Date(Date.now() - days * 864e5).toISOString())
    .order('started_at', { ascending: false })
    .limit(60);
  if (planId) q = q.eq('plan_id', planId);
  const { data } = await q;
  for (const w of data || [])
    for (const we of w.workout_exercises || []) {
      const hs = strongFirst(we.sets || [])
        .filter((x) => !x.is_warmup && Number(x.reps) > 0)
        .map(hintOf);
      if (hs.length) (out[we.exercise_id] ||= []).push(hs);
    }
  return out;
}
