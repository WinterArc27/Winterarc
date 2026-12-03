import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { fmt, fmtDateLong, volKg, defaultRatio } from '../lib';
import Recovery from './Recovery';
import { confirmDialog } from '../Confirm';
import WorkoutView from './WorkoutView';
import MiniFigure from '../MiniFigure';
import { lastByExercise, recentByExercise, hintOf, hintedSets } from '../prefill';
import PlanWeek from './Plan';
import { useI18n } from '../i18n';

// zamienia zapisany trening na listę ćwiczeń do nowej sesji (z ciężarami z ostatniego razu)
// edit = true: wczytuje trening do edycji (z RPE, serie oznaczone jako zrobione)
const toItems = (w, edit = false) =>
  [...(w.workout_exercises || [])]
    .sort((a, b) => a.position - b.position)
    .map((we) => ({
      exercise: we.exercises,
      sets: [...(we.sets || [])]
        .sort((a, b) => a.set_number - b.set_number)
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

export default function Home({ me, draft, onResume, onRepeat, onEdit, sex, onProfileSaved }) {
  const { t, tp, group } = useI18n();
  const [list, setList] = useState(null);
  const [reload, setReload] = useState(0);
  const [err, setErr] = useState('');
  const [viewing, setViewing] = useState(null); // id treningu otwartego ze szczegółami

  async function remove(w) {
    if (!(await confirmDialog(t('Usunąć trening z {date}? Tego nie da się cofnąć.', { date: fmtDateLong(w.started_at) }), { ok: t('Usuń'), danger: true }))) return;
    setErr('');
    const { error } = await supabase.from('workouts').delete().eq('id', w.id);
    if (error) setErr(t('Nie udało się usunąć:') + ' ' + error.message);
    else {
      setViewing(null);
      setReload((n) => n + 1);
    }
  }

  // Powtórz (bez planu): podpowiedzi z ostatniego razu z tym ćwiczeniem, w dowolnym treningu
  async function repeat(w) {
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
    onRepeat(items, w.name || '');
  }

  // zamiana ćwiczenia z historii: otwiera edycję z nowym ćwiczeniem (z ciężarem = serie zostają,
  // 'alt' = puste pola z podpowiedziami z historii nowego ćwiczenia); zapis jak zwykła edycja
  async function swapIn(w, i, ex, how) {
    const items = toItems(w, true);
    const it = items[i];
    if (!it) return;
    const ps = (await lastByExercise(me.id, [ex.id]))[ex.id]?.sets || [];
    it.exercise = ex;
    it.ratio = defaultRatio(ex);
    it.unilateral = Boolean(ex.unilateral);
    it.lastSets = ps.map((s) => ({ warm: s.is_warmup, hint: hintOf(s) }));
    it.sets = it.sets.map((s, k) => {
      const hint = hintOf(ps[k] || ps[ps.length - 1]);
      return how === 'alt' ? { weight: '', reps: '', rpe: '', warm: s.warm, done: false, hint } : { ...s, hint };
    });
    edit(w, items);
  }

  const edit = (w, items) =>
    onEdit({
      editingId: w.id,
      startedAt: new Date(w.started_at).getTime(),
      items: items || toItems(w, true),
      photo_path: w.photo_path || null,
      name: w.name || '',
      note: w.note || '',
      hadPhoto: Boolean(w.photo_path),
      share: {
        on: (w.visibility || 'crew') !== 'private',
        visibility: w.visibility === 'selected' ? 'selected' : 'crew',
        users: (w.workout_shares || []).map((x) => x.user_id),
      },
    });

  useEffect(() => {
    supabase
      .from('workouts')
      .select(
        'id,name,note,started_at,duration_min,visibility,photo_path,workout_shares(user_id),workout_exercises(position,exercise_id,note,shared_to_crew,photo_path,unilateral,superset_group,pulley_ratio,exercises(id,name,name_en,muscle_group,equipment,unilateral),sets(set_number,weight_kg,reps,rpe,is_warmup,duration_sec,distance_km,kcal,avg_hr))'
      )
      .eq('user_id', me.id)
      .order('started_at', { ascending: false })
      .limit(8)
      .then(({ data, error }) => setList(error ? [] : data));
  }, [me.id, reload]);

  if (viewing) {
    const w = list?.find((x) => x.id === viewing);
    const actions = w && { onRepeat: () => repeat(w), onEdit: () => edit(w), onDelete: () => remove(w), onSwap: (i, ex, how) => swapIn(w, i, ex, how) };
    return <WorkoutView me={me} workoutId={viewing} onBack={() => setViewing(null)} actions={actions} />;
  }

  return (
    <>
      {draft && (
        <div className="card hot">
          <div className="row between">
            <div>
              <b>{draft.editingId ? t('Trwa edycja treningu') : t('Trwa trening')}</b>
              <div className="mute small">{draft.items.length} {tp(draft.items.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')} {t('w sesji')}</div>
            </div>
            <button className="btn primary" onClick={onResume}>
              {t('Wróć')}
            </button>
          </div>
        </div>
      )}

      <PlanWeek me={me} recent={list || []} onStart={onRepeat} onProfileSaved={onProfileSaved} />

      <Recovery me={me} />

      <div className="section-title">{t('Ostatnie treningi')}</div>
      {err && <p className="err">{err}</p>}

      {list === null && <p className="mute">{t('Ładuję…')}</p>}
      {list && list.length === 0 && (
        <div className="card">
          <p className="mute" style={{ margin: 0 }}>
            {t('Jeszcze nic tu nie ma. Kliknij + na dole ekranu, żeby zacząć pierwszy trening.')}
          </p>
        </div>
      )}

      {list?.map((w) => {
        const groups = [...new Set((w.workout_exercises || []).map((x) => x.exercises?.muscle_group))].filter(Boolean).map(group);
        let volume = 0;
        let sets = 0;
        for (const we of w.workout_exercises || []) {
          for (const s of we.sets || []) {
            if (!s.is_warmup) {
              volume += volKg(s, we) * s.reps;
              sets += 1;
            }
          }
        }
        const raw = [...new Set((w.workout_exercises || []).map((x) => x.exercises?.muscle_group))].filter(Boolean);
        const n = (w.workout_exercises || []).length;
        return (
          <button className="card wo-card" key={w.id} onClick={() => setViewing(w.id)} aria-label={t('Pokaż szczegóły treningu')}>
            <span className="wo-card-main">
              <b className="wo-card-name">{w.name || groups.join(', ') || t('Trening')}</b>
              <span className="mute small">
                {fmtDateLong(w.started_at)}
                {w.duration_min ? ` · ${w.duration_min} ${t('min')}` : ''}
              </span>
              <span className="wo-card-stats">
                <span>
                  <b>{n}</b>
                  <small>{tp(n, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}</small>
                </span>
                <span>
                  <b>{sets}</b>
                  <small>{tp(sets, 'seria', 'serie', 'serii')}</small>
                </span>
                <span>
                  <b>{fmt(volume, 0)} kg</b>
                  <small>{t('objętość')}</small>
                </span>
              </span>
            </span>
            <span className="wo-card-figs" aria-hidden="true">
              <MiniFigure side="front" sex={sex} groups={raw} />
              <MiniFigure side="back" sex={sex} groups={raw} />
            </span>
          </button>
        );
      })}
    </>
  );
}
