import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { fmtDateLong } from './lib';
import { confirmDialog } from './Confirm';
import { lastByExercise, recentByExercise, hintOf, hintedSets, strongFirst } from './prefill';
import { useI18n } from './i18n';
import WorkoutView from './screens/WorkoutView';

// Akcje własnego treningu (Powtórz / Edytuj / Usuń) dostępne wszędzie, gdzie otwiera się szczegóły
// treningu: ostatnie treningi na Start i historia ćwiczenia w Wynikach. Funkcje startu i edycji
// podaje App przez kontekst.
export const WorkoutActionsContext = createContext(null);

export const WORKOUT_SELECT =
  'id,user_id,name,note,started_at,duration_min,visibility,photo_path,workout_shares(user_id),workout_exercises(position,exercise_id,note,shared_to_crew,photo_path,unilateral,superset_group,pulley_ratio,exercises(id,name,name_en,muscle_group,equipment,unilateral),sets(set_number,weight_kg,reps,rpe,is_warmup,duration_sec,distance_km,kcal,avg_hr))';

// zamienia zapisany trening na listę ćwiczeń do nowej sesji (z ciężarami z ostatniego razu)
// edit = true: wczytuje trening do edycji (z RPE, serie oznaczone jako zrobione)
export const toItems = (w, edit = false) =>
  [...(w.workout_exercises || [])]
    .sort((a, b) => a.position - b.position)
    .map((we) => ({
      exercise: we.exercises,
      sets: (edit ? [...(we.sets || [])].sort((a, b) => a.set_number - b.set_number) : strongFirst(we.sets || []))
        .map((s) => {
          const v = {
            weight: String(s.weight_kg).replace('.', ','),
            reps: String(s.reps),
            rpe: s.rpe !== null && s.rpe !== undefined ? String(Number(s.rpe)) : '',
          };
          // Powtórz: wartości jako przygaszona podpowiedź; edycja: prawdziwe wartości
          // cardio: czas, dystans, kalorie, tętno
          if (s.duration_sec != null || s.distance_km != null)
            return {
              dur: s.duration_sec != null ? String(Math.round(s.duration_sec / 60)) : '',
              km: s.distance_km != null ? String(Number(s.distance_km)).replace('.', ',') : '',
              kcal: s.kcal != null ? String(s.kcal) : '',
              hr: s.avg_hr != null ? String(s.avg_hr) : '',
              warm: false,
              done: edit,
            };
          return edit ? { ...v, warm: s.is_warmup, done: true } : { weight: '', reps: '', rpe: '', hint: v, warm: s.is_warmup, done: false };
        }),
      note: edit ? we.note || '' : '',
      unilateral: we.unilateral ?? Boolean(we.exercises?.unilateral),
      ratio: we.pulley_ratio || 1,
      group: we.superset_group ?? null,
      shared: edit ? Boolean(we.shared_to_crew) : false,
      photo_path: edit ? we.photo_path || '' : '',
      key: `k${we.position}${Date.now()}`,
    }));


// szczegóły treningu; dla własnego treningu z menu ⋯ (Powtórz trening / Edytuj / Usuń)
// back: {g, name} = po zapisie albo porzuceniu edycji wróć do ekranu tego ćwiczenia w Wynikach
export function OwnWorkoutView({ me, workoutId, onBack, onDeleted, back = null }) {
  const { t } = useI18n();
  const ctx = useContext(WorkoutActionsContext);
  const [w, setW] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    supabase
      .from('workouts')
      .select(WORKOUT_SELECT)
      .eq('id', workoutId)
      .maybeSingle()
      .then(({ data }) => alive && setW(data || null));
    return () => {
      alive = false;
    };
  }, [workoutId]);

  async function remove() {
    if (!(await confirmDialog(t('Usunąć trening z {date}? Tego nie da się cofnąć.', { date: fmtDateLong(w.started_at) }), { ok: t('Usuń'), danger: true }))) return;
    setErr('');
    const { error } = await supabase.from('workouts').delete().eq('id', w.id);
    if (error) setErr(t('Nie udało się usunąć:') + ' ' + error.message);
    else (onDeleted || onBack)();
  }

  // Powtórz (bez planu): podpowiedzi z ostatniego razu z tym ćwiczeniem, w dowolnym treningu
  async function repeat() {
    const items = toItems(w);
    const ids = items.map((it) => it.exercise?.id).filter(Boolean);
    const last = await lastByExercise(me.id, ids);
    const recent = await recentByExercise(me.id, ids);
    for (const it of items) {
      const ps = last[it.exercise?.id]?.sets;
      if (!ps?.length) continue;
      it.sets = hintedSets(it.sets.length, ps);
      it.lastSets = ps.map((s) => ({ warm: s.is_warmup, hint: hintOf(s) }));
      it.recent = recent[it.exercise?.id] || [];
    }
    ctx.onRepeat(items, w.name || '');
  }

  const edit = () =>
    ctx.onEdit({
      editingId: w.id,
      startedAt: new Date(w.started_at).getTime(),
      items: toItems(w, true),
      photo_path: w.photo_path || null,
      name: w.name || '',
      note: w.note || '',
      hadPhoto: Boolean(w.photo_path),
      share: {
        on: (w.visibility || 'crew') !== 'private',
        visibility: w.visibility === 'selected' ? 'selected' : 'crew',
        users: (w.workout_shares || []).map((x) => x.user_id),
      },
    }, back);

  const own = ctx && w && w.user_id === me.id;
  return (
    <>
      {err && <p className="err">{err}</p>}
      <WorkoutView me={me} workoutId={workoutId} onBack={onBack} actions={own ? { onRepeat: repeat, onEdit: edit, onDelete: remove } : undefined} />
    </>
  );
}
