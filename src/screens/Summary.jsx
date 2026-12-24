import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { fetchAll } from '../data';
import Medal, { TIER_NAMES } from '../Medal';
import { computeBadges, newBadges } from '../badges';
import { e1rm, fmt, fmtDateLong, rpeLabel, setText, setLoad , cardioSum, cardioRecords } from '../lib';
import { LEVELS, exerciseScore, groupLevels, overallLevel, progressScore } from '../levels';
import { weightAt } from '../BodyMap';
import { volumeOfW } from '../socialData';
import { useI18n, exLabel } from '../i18n';
import Info from '../Info';
import ExThumb from '../ExThumb.jsx';
import { CountUp, U } from '../Num';
import Icon from '../Icon';

const WEEK = 7 * 864e5;

// najlepsza seria ćwiczenia w treningu (szacowany max)
function bestSet(we, bw) {
  let best = null;
  for (const s of we.sets || []) {
    if (s.is_warmup) continue;
    const e = e1rm(setLoad(s, we.exercises, bw), s.reps, s.rpe);
    if (e > 0 && (!best || e > best.e1rm)) best = { e1rm: e, w: Number(s.weight_kg), r: s.reps, rpe: s.rpe };
  }
  return best;
}

// Podsumowanie po zakończeniu treningu: każde ćwiczenie w skali 0-100 (jak ludzik)
// i zmiana względem poprzedniego tygodnia (a jak wtedy go nie było: względem ostatniego razu).
export default function Summary({ me, workoutId, onClose }) {
  const { t, tp } = useI18n();
  const [data, setData] = useState(null);
  const [weights, setWeights] = useState([]);

  useEffect(() => {
    fetchAll().then(setData);
    supabase
      .from('body_weights')
      .select('day,weight_kg')
      .order('day')
      .then(({ data: d }) => setWeights(d || []));
  }, [workoutId]);

  const view = useMemo(() => {
    if (!data) return null;
    const mine = data.workouts.filter((w) => w.user_id === me.id);
    const w = mine.find((x) => x.id === workoutId);
    if (!w) return { missing: true };
    const prof = data.profiles.find((p) => p.id === me.id);
    const sex = prof?.sex;
    const bwAt = (t) => weightAt(weights, t, prof?.body_weight_kg);
    const t0 = new Date(w.started_at).getTime();
    const before = mine.filter((x) => x.id !== w.id && new Date(x.started_at).getTime() < t0);

    const rows = [...(w.workout_exercises || [])]
      .sort((a, b) => a.position - b.position)
      .map((we) => {
        const name = we.exercises?.name;
        const group = we.exercises?.muscle_group;
        // cardio: rekordy i porównanie z ostatnim razem zamiast wyniku 0–100
        const cur = cardioSum(we);
        if (cur) {
          const prevs = [];
          for (const x of before)
            for (const e of x.workout_exercises || []) if (e.exercise_id === we.exercise_id && cardioSum(e)) prevs.push(cardioSum(e));
          return { we, name, cardio: cur, cprev: prevs[prevs.length - 1] || null, records: cardioRecords(cur, prevs, t) };
        }
        const best = bestSet(we, bwAt(t0));
        const score = best ? exerciseScore(best.e1rm, name, group, bwAt(t0), sex) : null;
        // poprzedni tydzień: najlepszy wynik tego ćwiczenia z 7 dni przed tym treningiem
        let prev = null;
        let prevIso = null;
        const same = before.filter((x) => (x.workout_exercises || []).some((e) => e.exercise_id === we.exercise_id));
        const lastWeek = same.filter((x) => t0 - new Date(x.started_at).getTime() <= WEEK);
        const pool = lastWeek.length ? lastWeek : same.slice(-1);
        if (!lastWeek.length && pool.length) prevIso = pool[0].started_at;
        for (const x of pool) {
          for (const e of x.workout_exercises || []) {
            if (e.exercise_id !== we.exercise_id) continue;
            const b = bestSet(e, bwAt(new Date(x.started_at).getTime()));
            const sc = b ? exerciseScore(b.e1rm, name, group, bwAt(new Date(x.started_at).getTime()), sex) : null;
            if (sc !== null && (prev === null || sc > prev)) prev = sc;
          }
        }
        // rekord: szac. max lepszy niż kiedykolwiek wcześniej w tym ćwiczeniu (pierwszy raz = bez rekordu)
        let allBest = 0;
        for (const x of same)
          for (const e of x.workout_exercises || []) {
            if (e.exercise_id !== we.exercise_id) continue;
            const b = bestSet(e, bwAt(new Date(x.started_at).getTime()));
            if (b && b.e1rm > allBest) allBest = b.e1rm;
          }
        const pr = best && allBest > 0 && best.e1rm > allBest * 1.001 ? { gain: best.e1rm - allBest } : null;
        return { we, name, best, score, prev, prevIso, hasPrev: pool.length > 0, pr };
      })
      // od największego progresu, przez utrzymanie (i nowe), do regresu
      .map((r) => ({ ...r, d: r.cardio ? (r.cprev ? Math.round((r.cardio.dur - r.cprev.dur) / 60) : 0) : r.score !== null && r.prev !== null ? r.score - r.prev : 0 }))
      .sort((a, b) => b.d - a.d);

    const lvBefore = groupLevels(before, me.id, bwAt, sex);
    const lvAfter = groupLevels([...before, w], me.id, bwAt, sex);
    const sets = (w.workout_exercises || []).reduce((a, we) => a + (we.sets || []).filter((s) => !s.is_warmup).length, 0);
    // nowe trofea (bez wyzwań i reakcji: liczone szybko); wyłączane w Profilu → Wygląd
    const newB = me.badge_popup === false ? [] : newBadges(computeBadges(before, me.id, data.profiles, { light: true }), computeBadges([...before, w], me.id, data.profiles, { light: true }));
    return {
      newB,
      w,
      rows,
      sets,
      volume: volumeOfW(w),
      scoreBefore: progressScore(lvBefore),
      scoreAfter: progressScore(lvAfter),
      lvAfter: overallLevel(lvAfter),
    };
  }, [data, weights, workoutId, me.id]);

  if (!view) return <p className="mute">{t('Liczę podsumowanie…')}</p>;
  if (view.missing)
    return (
      <div className="card center-text">
        <p>{t('Trening zakończony.')}</p>
        <button className="btn primary" onClick={onClose}>
          {t('Gotowe')}
        </button>
      </div>
    );

  const dBody = view.scoreBefore !== null && view.scoreAfter !== null ? view.scoreAfter - view.scoreBefore : null;
  const Delta = ({ d }) =>
    d === null ? (
      <span className="mute small">{t('nowe')}</span>
    ) : (
      <span className={`delta ${d > 0 ? 'up' : d < 0 ? 'down' : 'mute'}`}>{d > 0 ? `+${d}` : d < 0 ? `${d}` : '±0'}</span>
    );

  return (
    <>
      <div className="card hot center-text celebrate">
        <div className="lvl-name" style={{ color: 'var(--accent-text)', margin: 'var(--sp-2) 0' }}>
          {t('Trening zakończony')}
        </div>
        {view.w.name && <div className="wo-title">{view.w.name}</div>}
        <div className="mute small">{fmtDateLong(view.w.started_at)}</div>
        {view.scoreAfter !== null && (
          <div className="sum-body big">
            <b
              className="lvl-tag"
              style={view.lvAfter >= 0 ? { background: LEVELS[view.lvAfter].color, color: LEVELS[view.lvAfter].ink } : {}}
            >
              {view.lvAfter >= 0 ? t(LEVELS[view.lvAfter].name) : ''} · {view.scoreAfter}/100
            </b>
            {dBody !== null && <Delta d={dBody} />}
          </div>
        )}
        <div className="detail-stats">
          <div>
            <div className="stat">{view.w.duration_min ? <CountUp value={view.w.duration_min} /> : '–'}</div>
            <div className="mute small">{t('min')}</div>
          </div>
          <div>
            <div className="stat"><CountUp value={view.rows.length} /></div>
            <div className="mute small">{tp(view.rows.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}</div>
          </div>
          <div>
            <div className="stat"><CountUp value={view.sets} /></div>
            <div className="mute small">{tp(view.sets, 'seria', 'serie', 'serii')}</div>
          </div>
          <div>
            <div className="stat"><CountUp value={view.volume} format={(v) => fmt(v, 0)} /></div>
            <div className="mute small">{t('kg objętości')}</div>
          </div>
        </div>
      </div>

      {view.rows.some((r) => r.pr) && (
        <div className="card pr-card">
          <div className="pr-head">
            <Icon name="trophy" size={30} />
            <b>{tp(view.rows.filter((r) => r.pr).length, 'nowy rekord', 'nowe rekordy', 'nowych rekordów').replace(/^/, `${view.rows.filter((r) => r.pr).length} `)}</b>
          </div>
          {view.rows
            .filter((r) => r.pr)
            .map((r) => (
              <div className="pr-row" key={r.we.id}>
                <span>{exLabel(r.we.exercises) || r.name}</span>
                <span className="pr-val">
                  {fmt(r.best.e1rm, 1)}
                  <U>kg</U>
                  <small className="pr-gain">+{fmt(r.pr.gain, 1)}</small>
                </span>
              </div>
            ))}
          <div className="mute small">{t('szac. max (z ciężaru, powtórzeń i RIR)')}</div>
        </div>
      )}

      {view.newB.length > 0 && (
        <div className="card center-text">
          <div className="lvl-name" style={{ color: 'var(--accent-text)', margin: 'var(--sp-1) 0 var(--sp-3)' }}>
            {view.newB.length === 1 ? t('Nowe trofeum!') : t('Nowe trofea!')}
          </div>
          <div className="tr-showcase" style={{ flexWrap: 'wrap' }}>
            {view.newB.map((b) => (
              <div key={`${b.id}${b.tier}`} className="tr-item" style={{ cursor: 'default' }}>
                <Medal shape={b.shape} icon={b.icon} tier={b.tier} size={84} />
                <b className="tr-name">{t(b.name)}</b>
                <span className="tr-prog small mute">{b.single ? t('Zdobyte') : t(TIER_NAMES[b.tier])}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="section-title">{t('Wynik')}</div>
      <Info short={t('Zmiana wyniku 0–100 w każdym ćwiczeniu')} style={{ marginBottom: 'var(--sp-5)' }}>
        {t('Duża liczba pokazuje, o ile zmienił się wynik 0–100 tego ćwiczenia względem najlepszego z poprzedniego tygodnia (albo ostatniego razu). Mała liczba to dzisiejszy wynik. Wynik 0–100 to siła względem masy ciała: 50 = średniozaawansowany, 70 = zaawansowany, 90 = pro. Zielony kafelek oznacza progres, czerwony regres.')}
      </Info>
      {view.rows.map((r) =>
        r.cardio ? (
          <div className={`card sum-row ${r.d > 0 ? 'sum-up' : r.d < 0 ? 'sum-down' : ''}`} key={r.we.id}>
            <ExThumb ex={r.we.exercises} size={36} />
            <div style={{ minWidth: 0 }}>
              <b>{exLabel(r.we.exercises) || r.name}</b>
              <div className="mute small">
                {Math.round(r.cardio.dur / 60)}&nbsp;min{r.cardio.dist ? ` · ${fmt(r.cardio.dist, 2)}\u00A0km` : ''}
                {r.cprev && ` · ${t('ostatnio')}: ${Math.round(r.cprev.dur / 60)}\u00A0min${r.cprev.dist ? ` · ${fmt(r.cprev.dist, 2)}\u00A0km` : ''}`}
              </div>
              {r.records.map((x) => (
                <div className="wv-pr small" key={x}>
                  <Icon name="trophy" size={16} /> {x}
                </div>
              ))}
            </div>
            <div className="sum-score">
              {r.cprev ? <Delta d={Math.round((r.cardio.dur - r.cprev.dur) / 60)} /> : <span className="mute small">{t('nowe')}</span>}
              <span className="sum-small">min</span>
            </div>
          </div>
        ) : (
        <div className={`card sum-row ${r.d > 0 ? 'sum-up' : r.d < 0 ? 'sum-down' : ''}`} key={r.we.id}>
            <ExThumb ex={r.we.exercises} size={36} />
          <div style={{ minWidth: 0 }}>
            <b>{exLabel(r.we.exercises) || r.name}</b>
            <div className="mute small">
              {r.best ? (
                <>
                  {t('najlepiej')} {setText(r.best.w, r.best.r, r.we.exercises, t)}
                  {rpeLabel(r.best.rpe, me.effortMode)}
                </>
              ) : (
                t('bez ciężaru')
              )}
              {r.hasPrev && r.prev !== null && ` · ${r.prevIso ? t('ostatnio ({date})', { date: fmtDateLong(r.prevIso) }) : t('tydzień temu')}: ${r.prev}`}
            </div>
          </div>
          <div className="sum-score">
            <Delta d={r.score !== null && r.prev !== null ? r.score - r.prev : null} />
            <span className="sum-small">{r.score ?? '–'}/100</span>
          </div>
        </div>
        )
      )}

      <button className="btn primary block" onClick={onClose} style={{ marginTop: 'var(--sp-5)' }}>
        {t('Gotowe')}
      </button>
    </>
  );
}
