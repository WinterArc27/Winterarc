import { useEffect, useMemo, useState } from 'react';
import { fetchAll } from './data';
import { supabase } from './supabase';
import { ExerciseByName, weightAt } from './BodyMap';
import MaxCalc from './MaxCalc';
import Chevron from './Chevron';
import Skeleton from './Skeleton';
import { e1rm, setLoad } from './lib';
import { useI18n, exLabel } from './i18n';

// Ćwiczenie otwarte z zakładki Ćwiczenia: kalkulator maksa („ile podniesiesz na 1, 6, 8…”) i wykres siły,
// ten sam ekran co w Wynikach. Ćwiczenie bez wyniku 0–100 (albo jeszcze nierobione) = sam kalkulator.
export default function ExerciseOpen({ me, ex, onClose }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [weights, setWeights] = useState(null);
  useEffect(() => {
    fetchAll().then(setData);
    supabase
      .from('body_weights')
      .select('day,weight_kg')
      .order('day')
      .then(({ data: d }) => setWeights(d || []));
  }, []);
  const person = data?.profiles?.find((p) => p.id === me.id);
  const bwNow = weights ? weightAt(weights, Date.now(), person?.body_weight_kg) : 0;
  // najlepsza własna seria z ostatnich 3 miesięcy (start kalkulatora)
  const best = useMemo(() => {
    if (!data || !weights) return null;
    const cut = Date.now() - 92 * 864e5;
    let b = null;
    for (const w of data.workouts) {
      if (w.user_id !== me.id) continue;
      const tm = new Date(w.started_at).getTime();
      if (tm < cut) continue;
      for (const we of w.workout_exercises || []) {
        if (we.exercise_id !== ex.id && we.exercises?.name !== ex.name) continue;
        for (const st of we.sets || []) {
          if (st.is_warmup) continue;
          const e = e1rm(setLoad(st, { ...we.exercises, pulley_ratio: we.pulley_ratio }, weightAt(weights, tm, person?.body_weight_kg)), st.reps, st.rpe);
          if (e > 0 && (!b || e > b.e)) b = { e, w: Number(st.weight_kg) || 0, r: st.reps, rpe: st.rpe };
        }
      }
    }
    return b;
  }, [data, weights, me.id, ex.id, ex.name, person?.body_weight_kg]);

  const simple = (
    <div className="modal sv mv" role="dialog" aria-modal="true">
      <div className="modal-body sv-body">
        <div className="sv-head">
          <button className="sv-back" onClick={onClose} aria-label={t('Wstecz')}>
            <Chevron dir="left" size={22} />
          </button>
          <b className="center-text" style={{ flex: 1, padding: '0 var(--sp-4)' }}>
            {exLabel(ex)}
          </b>
          <span style={{ width: 40 }} />
        </div>
        <div className="section-title">{t('Ile podniesiesz')}</div>
        {data && weights ? <MaxCalc ex={ex} best={best} bw={bwNow} /> : <Skeleton cards={1} />}
      </div>
    </div>
  );
  if (!data || !weights) return simple;
  return <ExerciseByName me={me} workouts={data.workouts} uid={me.id} person={person} weights={weights} name={ex.name} onClose={onClose} fallback={simple} />;
}
