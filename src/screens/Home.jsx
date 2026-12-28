import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { fmt, fmtDateLong, volKg } from '../lib';
import Recovery from './Recovery';
import { OwnWorkoutView, WORKOUT_SELECT } from '../workoutActions';
import MiniFigure from '../MiniFigure';
import PlanWeek from './Plan';
import { useI18n } from '../i18n';
import { U } from '../Num';
import Skeleton from '../Skeleton';
import Icon from '../Icon';

// 17417 → „17 417” (twarda spacja, liczba nie dzieli się na linie)
const spaced = (n) => fmt(n, 0).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
// „Shoulders&Legs”: długa nazwa łamie się po znaku, a nie w środku słowa
const breakable = (name) => name.replace(/([&+/])(?=\S)/g, '$1\u200b');

export default function Home({ me, draft, onResume, onRepeat, onEdit, sex, onProfileSaved }) {
  const { t, tp, group } = useI18n();
  const [list, setList] = useState(null);
  const [reload, setReload] = useState(0);
  const [err, setErr] = useState('');
  const [viewing, setViewing] = useState(null); // id treningu otwartego ze szczegółami

  useEffect(() => {
    supabase
      .from('workouts')
      .select(
        WORKOUT_SELECT
      )
      .eq('user_id', me.id)
      .order('started_at', { ascending: false })
      .limit(8)
      .then(({ data, error }) => setList(error ? [] : data));
  }, [me.id, reload]);

  if (viewing)
    return (
      <OwnWorkoutView
        me={me}
        workoutId={viewing}
        onBack={() => setViewing(null)}
        onDeleted={() => {
          setViewing(null);
          setReload((n) => n + 1);
        }}
      />
    );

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

      <StarterCard me={me} list={list} />
      <Recovery me={me} />

      <div className="section-title">{t('Ostatnie treningi')}</div>
      {err && <p className="err">{err}</p>}

      {list === null && <Skeleton cards={2} />}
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
            <span className="wo-card-top">
              <span className="wo-card-main">
                <b className="wo-card-name">{breakable(w.name || groups.join(', ') || t('Trening'))}</b>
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
                    <b>{spaced(volume)}<U>kg</U></b>
                    <small>{t('objętość')}</small>
                  </span>
                </span>
              </span>
              <span className="wo-card-figs" aria-hidden="true">
                <MiniFigure side="front" sex={sex} groups={raw} />
                <MiniFigure side="back" sex={sex} groups={raw} />
              </span>
            </span>
          </button>
        );
      })}
    </>
  );
}

// „Start w ekipie”: nowa osoba (konto do 14 dni) ma przez pierwszy tydzień od pierwszego treningu cel 3 treningów
const STARTER_GOAL = 3;
function StarterCard({ me, list }) {
  const { t } = useI18n();
  if (!me.createdAt || !list) return null;
  const now = Date.now();
  if (now - new Date(me.createdAt).getTime() > 14 * 864e5) return null;
  const times = list.map((w) => new Date(w.started_at).getTime());
  const start = times.length ? Math.min(...times) : new Date(me.createdAt).getTime();
  const end = start + 7 * 864e5;
  if (now > end) return null;
  const done = times.filter((x) => x >= start && x < end).length;
  const daysLeft = Math.max(1, Math.ceil((end - now) / 864e5));
  const ok = done >= STARTER_GOAL;
  return (
    <div className={`card starter ${ok ? 'ok' : ''}`}>
      <div className="row between">
        <b>{t('Start w ekipie')}</b>
        <span className="mute small">{ok ? <><Icon name="party" size={14} /> {t('Zrobione!')}</> : t('Zostało dni: {n}', { n: daysLeft })}</span>
      </div>
      <div className="mute small">{t('{n} treningi w pierwszym tygodniu', { n: STARTER_GOAL })}</div>
      <div className="starter-dots" aria-label={`${Math.min(done, STARTER_GOAL)}/${STARTER_GOAL}`}>
        {Array.from({ length: STARTER_GOAL }, (_, k) => (
          <i key={k} className={k < done ? 'on' : ''} />
        ))}
      </div>
    </div>
  );
}
