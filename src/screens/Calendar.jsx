import { useEffect, useMemo, useState } from 'react';
import { fetchAll } from '../data';
import { fmtDateLong, getLocale } from '../lib';
import { useI18n } from '../i18n';
import WorkoutDetail from './WorkoutDetail';

// Ty zawsze limonkowy, reszta ekipy dostaje kolejne kolory.
const ME_COLOR = '#b6ff2e';
const COLORS = ['#ffbe3c', '#4cc9f0', '#ff6b5c', '#c77dff', '#2ee6a6', '#ff8fab', '#f7f06d', '#ffa94d', '#74c69d', '#a0a0ff', '#e0e0e0'];

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (iso) => new Date(iso).toLocaleDateString('sv-SE'); // RRRR-MM-DD w czasie lokalnym

export default function Calendar({ me }) {
  const { t, tp, group } = useI18n();
  const [data, setData] = useState(null);
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [onlyMe, setOnlyMe] = useState(false);
  const [sel, setSel] = useState(dayKey(now));
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    fetchAll().then(setData);
  }, []);

  const colorOf = useMemo(() => {
    const map = { [me.id]: ME_COLOR };
    const others = (data?.profiles || []).filter((p) => p.id !== me.id).sort((a, b) => a.id.localeCompare(b.id));
    others.forEach((p, i) => {
      map[p.id] = COLORS[i % COLORS.length];
    });
    return map;
  }, [data, me.id]);

  const byDay = useMemo(() => {
    const out = {};
    for (const w of data?.workouts || []) {
      if (onlyMe && w.user_id !== me.id) continue;
      (out[dayKey(w.started_at)] ||= []).push(w);
    }
    return out;
  }, [data, onlyMe, me.id]);

  if (!data) return <p className="mute">{t('Ładuję…')}</p>;
  if (data.error) return <p className="err">{t('Błąd:')} {data.error.message}</p>;

  const names = Object.fromEntries(data.profiles.map((p) => [p.id, p.name]));
  const nameOf = (id) => (id === me.id ? t('Ty') : names[id] || '?');

  const { y, m } = cursor;
  const offset = (new Date(y, m, 1).getDay() + 6) % 7; // tydzień zaczyna się od poniedziałku
  const total = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  const keyOf = (d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const todayKey = dayKey(now);

  const monthPrefix = `${y}-${pad(m + 1)}-`;
  let monthCount = 0;
  let monthMine = 0;
  for (const [k, list] of Object.entries(byDay)) {
    if (!k.startsWith(monthPrefix)) continue;
    monthCount += list.length;
    monthMine += list.filter((w) => w.user_id === me.id).length;
  }

  const go = (delta) => {
    const d = new Date(y, m + delta, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  const selected = [...(byDay[sel] || [])].sort((a, b) => new Date(a.started_at) - new Date(b.started_at));
  const people = data.profiles.filter((p) => !onlyMe || p.id === me.id);
  // skróty dni tygodnia z systemu (poniedziałek pierwszy): 5 stycznia 2026 to poniedziałek
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 5 + i).toLocaleDateString(getLocale(), { weekday: 'short' })
  );

  return (
    <>
      <div className="tabs">
        <button className={`chip ${!onlyMe ? 'on' : ''}`} onClick={() => setOnlyMe(false)}>
          {t('Cała ekipa')}
        </button>
        <button className={`chip ${onlyMe ? 'on' : ''}`} onClick={() => setOnlyMe(true)}>
          {t('Tylko ja')}
        </button>
      </div>

      <div className="card">
        <div className="cal-head">
          <button className="btn small" onClick={() => go(-1)} aria-label={t('Poprzedni miesiąc')}>
            ‹
          </button>
          <h3 style={{ textTransform: 'capitalize' }}>
            {new Date(y, m, 1).toLocaleDateString(getLocale(), { month: 'long', year: 'numeric' })}
          </h3>
          <button className="btn small" onClick={() => go(1)} aria-label={t('Następny miesiąc')}>
            ›
          </button>
        </div>

        <div className="cal-grid">
          {weekdays.map((d, i) => (
            <div className="cal-wd" key={i}>
              {d}
            </div>
          ))}
          {cells.map((d, i) => {
            if (!d) return <div key={`e${i}`} className="cal-day empty" />;
            const k = keyOf(d);
            const list = byDay[k] || [];
            const users = [...new Set(list.map((w) => w.user_id))];
            return (
              <button
                key={k}
                className={`cal-day ${k === todayKey ? 'today' : ''} ${k === sel ? 'sel' : ''}`}
                onClick={() => setSel(k)}
                aria-label={`${d}. ${list.length ? `${t('treningi:')} ${list.length}` : t('bez treningów')}`}
              >
                <span>{d}</span>
                <span className="dots">
                  {users.slice(0, 4).map((u) => (
                    <i key={u} className="dot" style={{ background: colorOf[u] || '#999' }} />
                  ))}
                  {users.length > 4 && <b className="more">+{users.length - 4}</b>}
                </span>
              </button>
            );
          })}
        </div>

        <p className="mute small" style={{ margin: '10px 0 0' }}>
          {t('W tym miesiącu:')} {monthCount} {tp(monthCount, 'trening', 'treningi', 'treningów')}
          {!onlyMe && `, ${t('w tym twoich')} ${monthMine}`}.
        </p>
      </div>

      <div className="legend" style={{ margin: '0 0 6px' }}>
        {people.map((p) => (
          <span key={p.id}>
            <i className="dot" style={{ background: colorOf[p.id] }} />
            {p.id === me.id ? t('Ty') : p.name}
          </span>
        ))}
      </div>

      <div className="section-title" style={{ textTransform: 'capitalize' }}>
        {fmtDateLong(`${sel}T12:00:00`)}
      </div>

      {selected.length === 0 && <p className="mute">{t('Tego dnia nikt nie trenował.')}</p>}

      {selected.map((w) => {
        const groups = [...new Set((w.workout_exercises || []).map((x) => x.exercises?.muscle_group))].filter(Boolean).map(group);
        return (
          <button className="list-item" key={w.id} onClick={() => setDetail(w)}>
            <span className="row">
              <i className="dot" style={{ background: colorOf[w.user_id] || '#999' }} />
              <span>
                <b>{nameOf(w.user_id)}</b>
                <span className="mute small"> · {groups.join(', ') || t('trening')}</span>
              </span>
            </span>
            <span className="mute small">{w.duration_min ? `${w.duration_min} min` : '›'}</span>
          </button>
        );
      })}

      {detail && (
        <WorkoutDetail w={detail} name={nameOf(detail.user_id)} mine={detail.user_id === me.id} onClose={() => setDetail(null)} />
      )}
    </>
  );
}
