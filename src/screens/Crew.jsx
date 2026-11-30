import { useEffect, useMemo, useState } from 'react';
import { fetchAll, sessions, volumeOf, statsOf } from '../data';
import { fmt, fmtDateLong, fmtInt, bestLabel } from '../lib';
import { useI18n } from '../i18n';
import WorkoutDetail from './WorkoutDetail';

const DAY = 24 * 3600 * 1000;

// poniedziałek 00:00 tygodnia, w którym jest data d
const mondayOf = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

// Aktywność ekipy: kto trenował, rekordy, ranking tygodnia i serie tygodni.
export default function Crew({ me }) {
  const { t, tp, exName } = useI18n();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('aktywnosc');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    fetchAll().then(setData);
  }, []);

  const prsByWorkout = useMemo(() => {
    if (!data) return {};
    const best = {}; // `${user}|${ćwiczenie}` -> dotychczasowy najlepszy wynik
    const out = {};
    for (const s of sessions(data.workouts)) {
      const key = `${s.user_id}|${s.exercise_id}`;
      const prev = best[key];
      if (prev && s.best.score > prev + 0.01) {
        (out[s.workout_id] ||= []).push(s);
      }
      best[key] = Math.max(prev || 0, s.best.score);
    }
    return out;
  }, [data]);

  const week = useMemo(() => {
    if (!data) return null;
    const start = mondayOf(new Date());
    const end = addDays(start, 7);
    const rows = {};
    for (const p of data.profiles) rows[p.id] = { id: p.id, name: p.name, workouts: 0, sets: 0, volume: 0 };
    const weeksByUser = {}; // user -> zbiór numerów tygodni z treningiem
    for (const w of data.workouts) {
      const t = new Date(w.started_at);
      const wk = Math.floor(mondayOf(t).getTime() / (7 * DAY));
      (weeksByUser[w.user_id] ||= new Set()).add(wk);
      if (t >= start && t < end && rows[w.user_id]) {
        const st = statsOf(w);
        rows[w.user_id].workouts += 1;
        rows[w.user_id].sets += st.sets;
        rows[w.user_id].volume += st.volume;
      }
    }
    const thisWk = Math.floor(start.getTime() / (7 * DAY));
    for (const r of Object.values(rows)) {
      const set = weeksByUser[r.id] || new Set();
      // seria: kolejne tygodnie z treningiem; bieżący tydzień jeszcze się nie liczy jako przerwa
      let k = set.has(thisWk) ? thisWk : thisWk - 1;
      let streak = 0;
      while (set.has(k)) {
        streak += 1;
        k -= 1;
      }
      r.streak = streak;
    }
    const list = Object.values(rows).sort((a, b) => b.workouts - a.workouts || b.sets - a.sets || b.volume - a.volume);
    return { list, start, end };
  }, [data]);

  if (!data) return <p className="mute">{t('Ładuję…')}</p>;
  if (data.error) return <p className="err">{t('Błąd:')} {data.error.message}</p>;

  const names = Object.fromEntries(data.profiles.map((p) => [p.id, p.name]));
  const nameOf = (id) => (id === me.id ? t('Ty') : names[id] || '?');
  const feed = [...data.workouts].reverse().slice(0, 30);

  return (
    <>
      <div className="tabs">
        <button className={`chip ${tab === 'aktywnosc' ? 'on' : ''}`} onClick={() => setTab('aktywnosc')}>
          {t('Aktywność')}
        </button>
        <button className={`chip ${tab === 'tydzien' ? 'on' : ''}`} onClick={() => setTab('tydzien')}>
          {t('Tydzień')}
        </button>
      </div>

      {tab === 'aktywnosc' && (
        <>
          {!feed.length && <p className="mute">{t('Nikt jeszcze nic nie zapisał. Pierwszy trening wpada tutaj.')}</p>}
          {feed.map((w) => {
            const exNames = (w.workout_exercises || []).map((we) => (we.exercises ? exName(we.exercises) : '')).filter(Boolean);
            const prs = prsByWorkout[w.id] || [];
            return (
              <button
                className={`card click ${w.user_id === me.id ? 'hot' : ''}`}
                key={w.id}
                onClick={() => setDetail(w)}
              >
                <div className="row between">
                  <b>{nameOf(w.user_id)}</b>
                  <span className="mute small">{fmtDateLong(w.started_at)}</span>
                </div>
                <div className="mute small" style={{ margin: '4px 0' }}>
                  {exNames.slice(0, 4).join(', ')}
                  {exNames.length > 4 ? ` +${exNames.length - 4}` : ''}
                </div>
                <div className="mute small">
                  {w.duration_min ? `${w.duration_min} min · ` : ''}{t('objętość')} {fmt(volumeOf(w), 0)} kg
                </div>
                {prs.map((s, i) => (
                  <div key={i} className="small" style={{ marginTop: 6 }}>
                    <span className="badge">{t('REKORD')}</span>
                    {exName(s)}: {bestLabel(s.best, t('powt.'))}
                  </div>
                ))}
              </button>
            );
          })}
        </>
      )}

      {tab === 'tydzien' && week && (
        <>
          <p className="mute small" style={{ marginTop: 0 }}>
            {t('Ranking od poniedziałku do niedzieli. Liczy się liczba treningów, potem serie i objętość. Seria to kolejne tygodnie z co najmniej jednym treningiem.')}
          </p>
          {week.list.map((r, i) => (
            <div className={`card ${r.id === me.id ? 'hot' : ''}`} key={r.id}>
              <div className="row between">
                <b>
                  {i + 1}. {nameOf(r.id)}
                </b>
                <span className="mute small">
                  {r.streak > 0
                    ? t('{n} {w} z rzędu', { n: r.streak, w: tp(r.streak, 'tydzień', 'tygodnie', 'tygodni') })
                    : t('bez serii')}
                </span>
              </div>
              <div className="mute small" style={{ marginTop: 4 }}>
                {r.workouts} {tp(r.workouts, 'trening', 'treningi', 'treningów')} · {r.sets}{' '}
                {tp(r.sets, 'seria', 'serie', 'serii')} · {fmtInt(r.volume)} kg
              </div>
            </div>
          ))}
        </>
      )}

      {detail && (
        <WorkoutDetail w={detail} name={nameOf(detail.user_id)} mine={detail.user_id === me.id} onClose={() => setDetail(null)} />
      )}
    </>
  );
}
