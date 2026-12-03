import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { cardioText, cardioSum, cardioRecords, e1rm, fmt, rpeLabel, setLoad, tagRatio, effKg, getLocale, volKg } from '../lib';
import { useI18n, exLabel } from '../i18n';
import { LEVELS, groupLevels, overallLevel } from '../levels';
import { weightAt } from '../BodyMap';
import Figure from '../Figure';
import Exercises from './Exercises';
import { askSwap } from '../Confirm';

const fmtDay = (iso) => new Date(iso).toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' });

// najlepszy szacowany max ćwiczenia w jednym treningu (bez rozgrzewki)
const bestE1rm = (we, bw) =>
  Math.max(0, ...(we.sets || []).filter((s) => !s.is_warmup).map((s) => e1rm(setLoad(s, we.exercises, bw), s.reps, s.rpe)));

// Szczegóły zapisanego treningu (klik w historii na Start): ludzik z siłą z tego treningu
// (tylko zaangażowane partie), rekordy i ćwiczenia z seriami.
// actions (opcjonalnie, z historii na Start): { onRepeat, onEdit, onDelete } w menu ⋯ obok nazwy
export default function WorkoutView({ me, workoutId, onBack, actions }) {
  const { t, tp, exName, group } = useI18n();
  const tr = t; // w useMemo niżej „t” to czas treningu
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [reload, setReload] = useState(0);
  const [editDate, setEditDate] = useState(false);
  const [menu, setMenu] = useState(false);
  const [exMenu, setExMenu] = useState(null); // ⋯ przy ćwiczeniu (tylko własny trening z historii)
  const [swapI, setSwapI] = useState(null); // zamiana ćwiczenia: wybór nowego

  useEffect(() => {
    let alive = true;
    Promise.all([
      supabase
        .from('workouts')
        .select(
          'id,user_id,name,note,started_at,duration_min,workout_exercises(position,exercise_id,note,unilateral,superset_group,pulley_ratio,exercises(name,name_en,muscle_group,unilateral,equipment),sets(set_number,weight_kg,reps,rpe,is_warmup,duration_sec,distance_km,kcal,avg_hr))'
        )
        .eq('user_id', me.id)
        .order('started_at', { ascending: true }),
      supabase.from('profiles').select('sex,body_weight_kg').eq('id', me.id).single(),
      supabase.from('body_weights').select('day,weight_kg').order('day', { ascending: true }),
    ]).then(([w, p, bw]) => {
      if (!alive) return;
      if (w.error) setErr(w.error.message);
      setData({ workouts: tagRatio(w.data || []), profile: p.data || {}, weights: bw.data || [] });
    });
    return () => {
      alive = false;
    };
  }, [me.id, reload]);

  // zmiana dnia treningu: godzina zostaje ta sama
  async function changeDate(day) {
    if (!day || !view) return;
    const old = new Date(view.w.started_at);
    const [y, m, d] = day.split('-').map(Number);
    const next = new Date(y, m - 1, d, old.getHours(), old.getMinutes(), old.getSeconds());
    if (next.getTime() > Date.now()) return setErr(t('Data nie może być z przyszłości.'));
    setErr('');
    const { error } = await supabase.from('workouts').update({ started_at: next.toISOString() }).eq('id', view.w.id);
    if (error) return setErr(t('Nie udało się zmienić daty:') + ' ' + error.message);
    setEditDate(false);
    setReload((n) => n + 1);
  }
  const dayValue = (iso) => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const view = useMemo(() => {
    if (!data) return null;
    const w = data.workouts.find((x) => x.id === workoutId);
    if (!w) return null;
    const t = new Date(w.started_at).getTime();
    const bw = weightAt(data.weights, t, data.profile.body_weight_kg);
    const items = [...(w.workout_exercises || [])].sort((a, b) => a.position - b.position);

    // siła z tego jednego treningu; pozostałe partie bez koloru
    const levels = groupLevels([w], me.id, bw, data.profile.sex);

    let volume = 0;
    let reps = 0;
    let sets = 0;
    for (const we of items)
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        volume += volKg(s, we) * s.reps;
        reps += s.reps;
        sets += 1;
      }

    // rekord = szacowany max lepszy niż we wszystkich wcześniejszych treningach z tym ćwiczeniem
    const prs = [];
    for (const we of items) {
      const now = bestE1rm(we, bw);
      if (!now) continue;
      let before = 0;
      for (const x of data.workouts) {
        if (new Date(x.started_at).getTime() >= t) break;
        for (const e of x.workout_exercises || []) if (e.exercise_id === we.exercise_id) before = Math.max(before, bestE1rm(e, weightAt(data.weights, new Date(x.started_at).getTime(), data.profile.body_weight_kg)));
      }
      if (before > 0 && now > before + 0.01) prs.push({ name: exLabel(we.exercises), now, diff: now - before });
    }
    // cardio: rekordy (najdłużej, najdalej, najlepsze tempo, najlepsza wydolność) i porównanie z ostatnim razem
    const cardioPrev = {};
    for (const we of items) {
      const cur = cardioSum(we);
      if (!cur) continue;
      const prevs = [];
      for (const x of data.workouts) {
        if (new Date(x.started_at).getTime() >= t) break;
        for (const e of x.workout_exercises || []) {
          if (e.exercise_id !== we.exercise_id) continue;
          const c = cardioSum(e);
          if (c) prevs.push(c);
        }
      }
      cardioPrev[we.exercise_id] = prevs[prevs.length - 1] || null;
      for (const label of cardioRecords(cur, prevs, tr)) prs.push({ name: exLabel(we.exercises), label });
    }
    const groups = [...new Set(items.map((x) => x.exercises?.muscle_group).filter(Boolean))];
    return { w, items, levels, overall: overallLevel(levels), volume, reps, sets, prs, groups, bw, cardioPrev };
  }, [data, workoutId, me.id]);

  return (
    <>
      <button className="btn small" onClick={onBack} style={{ marginBottom: 12 }}>
        {t('‹ Wróć')}
      </button>
      {err && <p className="err">{err}</p>}
      {!data && <p className="mute">{t('Ładuję…')}</p>}
      {data && !view && <p className="mute">{t('Nie znaleziono treningu.')}</p>}
      {view && (
        <>
          <div className="row between wv-head">
            <h2 className="wv-title">{view.w.name || view.groups.map(group).join(', ') || t('Trening')}</h2>
            {actions && (
              <div className="menu-wrap">
                <button className="dots" onClick={() => setMenu(!menu)} aria-label={t('Więcej opcji treningu')} aria-expanded={menu}>
                  ⋯
                </button>
                {menu && (
                  <div className="menu" role="menu">
                    <button onClick={() => { setMenu(false); actions.onRepeat(); }}>{t('Powtórz trening')}</button>
                    <button onClick={() => { setMenu(false); actions.onEdit(); }}>{t('Edytuj')}</button>
                    <button className="danger-text" onClick={() => { setMenu(false); actions.onDelete(); }}>{t('Usuń')}</button>
                  </div>
                )}
              </div>
            )}
          </div>
          {view.w.note && <p className="wo-desc">{view.w.note}</p>}
          <div className="mute small wv-date">
            {fmtDay(view.w.started_at)}
            {view.w.duration_min ? ` · ${view.w.duration_min} ${t('min')}` : ''}
            <button className="link-btn" onClick={() => setEditDate(!editDate)}>
              {editDate ? t('Anuluj') : t('Zmień datę')}
            </button>
          </div>
          {editDate && (
            <input
              type="date"
              className="wv-date-input"
              defaultValue={dayValue(view.w.started_at)}
              max={dayValue(new Date().toISOString())}
              onChange={(e) => changeDate(e.target.value)}
              aria-label={t('Nowa data treningu')}
            />
          )}
          <div className="wv-stats">
            <span>{fmt(view.volume, 0)} kg</span>
            <span>{view.reps} {t('powt.')}</span>
            <span>{view.sets} {tp(view.sets, 'seria', 'serie', 'serii')}</span>
            {view.prs.length > 0 && <span className="wv-pr">{view.prs.length} {view.prs.length === 1 ? t('rekord') : view.prs.length < 5 ? t('rekordy') : t('rekordów')}</span>}
          </div>

          <div className="section-title">{t('Siła w tym treningu')}</div>
          <div className="card">
            {view.bw ? (
              <>
                <div className="fig-pair">
                  <div>
                    <Figure sex={data.profile.sex} level={Math.max(0, view.overall)} side="front" levels={view.levels} />
                  </div>
                  <div>
                    <Figure sex={data.profile.sex} level={Math.max(0, view.overall)} side="back" levels={view.levels} />
                  </div>
                </div>
                <div className="wv-groups">
                  {view.groups.map((g) => {
                    const l = view.levels[g]?.level ?? -1;
                    return (
                      <span key={g}>
                        <i style={{ background: l >= 0 ? LEVELS[l].color : 'var(--fill-4)' }} />
                        {group(g)}: {l >= 0 ? t(LEVELS[l].name) : t('brak danych')}
                      </span>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="mute small" style={{ margin: 0 }}>
                {t('Wpisz masę ciała w Profilu, żeby policzyć poziom.')}
              </p>
            )}
          </div>

          {view.prs.length > 0 && (
            <>
              <div className="section-title">{t('Rekordy')}</div>
              {view.prs.map((p) => (
                <div className="card wv-prow" key={p.name + (p.label || '')}>
                  <span className="wv-cup" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path d="M7 4h10v4a5 5 0 01-10 0V4zM7 6H4v1a3 3 0 003 3M17 6h3v1a3 3 0 01-3 3M12 13v4M8 20h8M9 17h6" />
                    </svg>
                  </span>
                  <div style={{ flex: 1 }}>
                    <b>{p.name}</b>
                    <div className="wv-pr small">{p.label || t('nowy rekord szac. maksa')}</div>
                  </div>
                  <div className="right-text">
                    {!p.label && (
                      <>
                        <b>{fmt(p.now, 1)} kg</b>
                        <div className="wv-pr small">▲ {fmt(p.diff, 1)} kg</div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}

          <div className="section-title">{t('Ćwiczenia')}</div>
          {view.items.map((we, i) => {
            let n = 0;
            return (
              <div className="card" key={i}>
                {we.superset_group != null && view.items.filter((x) => x.superset_group === we.superset_group).length > 1 && (
                  <span className="ss-tag">
                    {String.fromCharCode(65 + [...new Set(view.items.map((x) => x.superset_group).filter((g) => g != null))].indexOf(we.superset_group))}
                    {view.items.slice(0, i + 1).filter((x) => x.superset_group === we.superset_group).length}
                  </span>
                )}
                {actions?.onSwap && (
                  <div className="menu-wrap ex-dots">
                    <button className="dots" onClick={() => setExMenu(exMenu === i ? null : i)} aria-label={t('Więcej opcji ćwiczenia')} aria-expanded={exMenu === i}>
                      ⋯
                    </button>
                    {exMenu === i && (
                      <div className="menu" role="menu">
                        <button
                          role="menuitem"
                          onClick={() => {
                            setExMenu(null);
                            setSwapI(i);
                          }}
                        >
                          {t('Zamień ćwiczenie')}
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <b>{exName(we.exercises)}</b>
                {(we.unilateral ?? we.exercises?.unilateral) && <span className="uni-tag">{t('unilateralnie')}</span>}
                {(we.pulley_ratio || 1) > 1 && <span className="ratio-badge">{we.pulley_ratio}:1</span>}
                {we.note && <div className="mute small">{we.note}</div>}
                {(() => {
                  // cardio: porównanie z ostatnim razem
                  const cur = cardioSum(we);
                  const prev = view.cardioPrev[we.exercise_id];
                  if (!cur || !prev) return null;
                  const dm = Math.round((cur.dur - prev.dur) / 60);
                  const dk = cur.dist - prev.dist;
                  const parts = [`${dm >= 0 ? '+' : '−'}${Math.abs(dm)} min`];
                  if (cur.dist && prev.dist) parts.push(`${dk >= 0 ? '+' : '−'}${fmt(Math.abs(dk), 2)} km`);
                  if (cur.pace && prev.pace) parts.push(cur.pace < prev.pace ? t('szybsze tempo') : cur.pace > prev.pace ? t('wolniejsze tempo') : t('to samo tempo'));
                  return <div className={`small ${dm > 0 || dk > 0 ? 'up' : 'mute'}`}>{t('vs ostatnio')}: {parts.join(' · ')}</div>;
                })()}
                <div className="wv-sets">
                  {[...(we.sets || [])]
                    .sort((a, b) => a.set_number - b.set_number)
                    .map((s, j) => (
                      <div key={j} className="wv-set">
                        <span className="wv-num">{s.is_warmup ? 'R' : (n += 1)}</span>
                        <span>
                          {s.duration_sec != null ? cardioText(s) : <>{fmt(Number(s.weight_kg))} kg × {s.reps}</>}
                          {(we.pulley_ratio || 1) > 1 && <span className="mute"> → {fmt(effKg(s.weight_kg, we.pulley_ratio), 2)} kgf</span>}
                          <span className="mute">{rpeLabel(s.rpe, me.effortMode)}</span>
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            );
          })}
        </>
      )}
      {swapI != null && view && (
        <div className="modal">
          <div className="modal-head">
            <span>{t('Zamień na')}</span>
            <button className="btn small" onClick={() => setSwapI(null)}>
              {t('Zamknij')}
            </button>
          </div>
          <div className="modal-body">
            <Exercises
              me={me}
              pick
              onPick={async (ex) => {
                const i = swapI;
                setSwapI(null);
                const how = await askSwap(exName(view.items[i].exercises), exName(ex));
                if (how) actions.onSwap(i, ex, how);
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
