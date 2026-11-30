import { useEffect, useMemo, useState } from 'react';
import { fetchAll, sessions } from '../data';
import { MUSCLES, MAIN_LIFTS, LIFT_SHORT, fmt, fmtDate, bestLabel } from '../lib';
import Chart, { Spark } from '../Chart';
import { useI18n } from '../i18n';

export default function Results({ me }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [view, setView] = useState('rekordy');

  useEffect(() => {
    fetchAll().then(setData);
  }, []);

  const sess = useMemo(() => (data ? sessions(data.workouts) : []), [data]);

  if (!data) return <p className="mute">{t('Ładuję…')}</p>;
  if (data.error) return <p className="err">{t('Błąd:')} {data.error.message}</p>;

  const names = Object.fromEntries(data.profiles.map((p) => [p.id, p.name]));

  return (
    <>
      <div className="tabs">
        {[
          ['rekordy', t('Rekordy')],
          ['ranking', t('Ranking siły')],
          ['progres', t('Progres')],
        ].map(([k, label]) => (
          <button key={k} className={`chip ${view === k ? 'on' : ''}`} onClick={() => setView(k)}>
            {label}
          </button>
        ))}
      </div>

      {view === 'rekordy' && <Records sess={sess} names={names} me={me} />}
      {view === 'ranking' && <Ranking sess={sess} profiles={data.profiles} me={me} />}
      {view === 'progres' && <Progress sess={sess} profiles={data.profiles} me={me} />}
    </>
  );
}

// ---------- Rekordy ekipy po partiach mięśni ----------
function Records({ sess, names, me }) {
  const { t, lang, exName, group: gName } = useI18n();
  const byEx = {};
  for (const s of sess) {
    if (!s.name) continue;
    const o = (byEx[s.name] ||= { name: s.name, name_en: s.name_en, group: s.group, top: null, mine: null });
    if (!o.top || s.best.score > o.top.best.score) o.top = s;
    if (s.user_id === me.id && (!o.mine || s.best.score > o.mine.best.score)) o.mine = s;
  }

  const loc = lang === 'en' ? 'en' : 'pl';
  const reps = t('powt.');
  const sections = MUSCLES.map((g) => {
    const rows = Object.values(byEx)
      .filter((o) => o.group === g)
      .sort((a, b) => exName(a).localeCompare(exName(b), loc));
    if (!rows.length) return null;
    return (
      <section key={g}>
        <div className="section-title">{gName(g)}</div>
        {rows.map((o) => (
          <div className="card" key={o.name}>
            <b>{exName(o)}</b>
            <div className="small" style={{ marginTop: 4 }}>
              {t('Rekord ekipy:')}{' '}
              <span style={{ color: 'var(--lime)' }}>{bestLabel(o.top.best, reps)}</span> · {names[o.top.user_id] || '?'}
            </div>
            {o.mine && o.mine.user_id !== o.top.user_id && (
              <div className="mute small">
                {t('Twój:')} {bestLabel(o.mine.best, reps)}
              </div>
            )}
          </div>
        ))}
      </section>
    );
  });

  if (sections.every((x) => x === null)) {
    return <p className="mute">{t('Brak wyników. Zapisz pierwszy trening, a rekordy pojawią się tutaj.')}</p>;
  }
  return <>{sections}</>;
}

// ---------- Ranking siły względem masy ciała ----------
function Ranking({ sess, profiles, me }) {
  const { t } = useI18n();
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;

  const bests = (uid, before) => {
    const out = {};
    for (const lift of MAIN_LIFTS) {
      let best = 0;
      for (const s of sess) {
        if (s.user_id !== uid || s.name !== lift) continue;
        if (before && new Date(s.date).getTime() >= before) continue;
        best = Math.max(best, s.best.e1rm);
      }
      out[lift] = best;
    }
    return out;
  };
  const total = (o) => MAIN_LIFTS.reduce((a, l) => a + o[l], 0);

  const all = profiles.map((p) => {
    const now = bests(p.id);
    const old = bests(p.id, cutoff);
    const bw = Number(p.body_weight_kg) || 0;
    return { p, now, bw, sum: total(now), ratio: bw ? total(now) / bw : 0, oldRatio: bw ? total(old) / bw : 0 };
  });

  const rows = all.filter((r) => r.ratio > 0).sort((a, b) => b.ratio - a.ratio);
  const noWeight = all.filter((r) => r.sum > 0 && !r.bw);

  return (
    <>
      <p className="mute small" style={{ marginTop: 0 }}>
        {t('Suma szacowanych maksów z wyciskania leżąc, przysiadu i martwego ciągu, podzielona przez masę ciała. Strzałka porównuje z wynikiem sprzed 30 dni.')}
      </p>

      {rows.length === 0 && (
        <p className="mute">{t('Brak danych. Potrzebna jest waga w profilu i trening z którymś z trzech bojów.')}</p>
      )}

      {rows.map((r, i) => {
        const delta = r.ratio - r.oldRatio;
        let trend = null;
        if (r.oldRatio === 0) trend = <span className="mute small">{t('nowy')}</span>;
        else if (Math.abs(delta) < 0.005) trend = <span className="mute small">=</span>;
        else if (delta > 0) trend = <span className="up small">▲ {fmt(delta, 2)}</span>;
        else trend = <span className="down small">▼ {fmt(Math.abs(delta), 2)}</span>;

        return (
          <div className={`card ${r.p.id === me.id ? 'hot' : ''}`} key={r.p.id}>
            <div className="row">
              <span className="rank-num">{i + 1}</span>
              <div style={{ flex: 1 }}>
                <b>{r.p.name}</b>
                <div className="mute small">
                  {MAIN_LIFTS.map((l) => `${t(LIFT_SHORT[l])} ${r.now[l] ? fmt(r.now[l] / r.bw, 2) + '×' : '–'}`).join(' · ')}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: 'var(--lime)', fontWeight: 800, fontSize: 18 }}>{fmt(r.ratio, 2)}×</div>
                {trend}
              </div>
            </div>
          </div>
        );
      })}

      {noWeight.length > 0 && (
        <p className="mute small">
          {t('Bez wagi w profilu (nie ma ich w rankingu):')} {noWeight.map((r) => r.p.name).join(', ')}.
        </p>
      )}
    </>
  );
}

// ---------- Progres ćwiczeń: lista z mini-wykresami, po kliknięciu pełny wykres ----------
function Progress({ sess, profiles, me }) {
  const { t, lang, exName, group: gName, ago } = useI18n();
  const [uid, setUid] = useState(me.id);
  const [sort, setSort] = useState('recent');
  const [open, setOpen] = useState(null);

  const rows = useMemo(() => {
    const byEx = {};
    for (const s of sess) if (s.user_id === uid && s.name) (byEx[s.exercise_id] ||= []).push(s); // od najstarszego
    return Object.entries(byEx).map(([id, list]) => {
      const first = list[0];
      const last = list[list.length - 1];
      const prevMax = list.length > 1 ? Math.max(...list.slice(0, -1).map((s) => s.best.score)) : 0;
      return {
        id,
        list,
        first,
        last,
        bw: last.best.bw,
        record: list.length > 1 && last.best.score > prevMax + 0.01,
        delta: last.best.e1rm - first.best.e1rm,
      };
    });
  }, [sess, uid]);

  const loc = lang === 'en' ? 'en' : 'pl';
  const sorted = [...rows].sort((a, b) => {
    if (sort === 'az') return exName(a.last).localeCompare(exName(b.last), loc);
    if (sort === 'strong') return b.last.best.e1rm - a.last.best.e1rm || b.last.best.r - a.last.best.r;
    return new Date(b.last.date) - new Date(a.last.date);
  });

  const reps = t('powt.');
  const cur = rows.find((r) => r.id === open);

  return (
    <>
      <label className="field">
        {t('Osoba')}
        <select value={uid} onChange={(e) => setUid(e.target.value)}>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.id === me.id ? ` (${t('Ty')})` : ''}
            </option>
          ))}
        </select>
      </label>

      <div className="tabs">
        {[
          ['recent', t('Ostatnie')],
          ['strong', t('Najsilniejsze')],
          ['az', 'A–Z'],
        ].map(([k, label]) => (
          <button key={k} className={`chip ${sort === k ? 'on' : ''}`} onClick={() => setSort(k)}>
            {label}
          </button>
        ))}
      </div>

      {rows.length === 0 && <p className="mute">{t('Ta osoba nie ma jeszcze zapisanych treningów.')}</p>}

      {sorted.map((r) => {
        const when = ago(r.last.date) || fmtDate(r.last.date);
        const down = !r.bw && r.delta < -0.05;
        const up = !r.bw && r.delta > 0.05;
        return (
          <button className="prog-row" key={r.id} onClick={() => setOpen(r.id)}>
            <span className="tile" aria-hidden="true">
              {gName(r.last.group).slice(0, 2)}
            </span>
            <span className="prog-main">
              <b>{exName(r.last)}</b>
              <span className="mute small">
                {r.record ? (
                  <span className="rec">{t('Nowy rekord')}</span>
                ) : (
                  t('Start: {v}', { v: bestLabel(r.first.best, reps) })
                )}{' '}
                · {when}
              </span>
            </span>
            <span className="prog-right">
              <span className="prog-val">
                {r.bw ? r.last.best.r : fmt(r.last.best.e1rm)}
                <small> {r.bw ? t('powt. (najlepsza seria)') : t('kg szac. max')}</small>
              </span>
              <span className="prog-line">
                <span className={`small ${up ? 'up' : down ? 'down' : 'mute'}`}>
                  {up ? `▲ ${fmt(r.delta)} kg` : down ? `▼ ${fmt(Math.abs(r.delta))} kg` : '→'}
                </span>
                <Spark ys={r.list.map((s) => s.best.score)} down={down} />
              </span>
            </span>
          </button>
        );
      })}

      {cur && (
        <div className="modal">
          <div className="modal-head">
            <span style={{ fontSize: 24 }}>{exName(cur.last)}</span>
            <button className="btn small" onClick={() => setOpen(null)}>
              {t('Zamknij')}
            </button>
          </div>
          <div className="modal-body">
            <div className="card">
              <div className="mute small" style={{ marginBottom: 6 }}>
                {cur.bw ? t('Najlepsza seria (powtórzenia)') : t('Szacowany max na jedno powtórzenie')}
              </div>
              <Chart
                pts={cur.list.map((s) => ({ x: new Date(s.date).getTime(), y: s.best.score }))}
                unit={cur.bw ? reps : 'kg'}
              />
            </div>
            {cur.list.some((s) => s.best.ratio > 1) && (
              <p className="mute small">
                {t('Przy układzie bloczków N:1 liczymy siłę na uchwycie (ciężar na stosie ÷ N), żeby zmiana układu nie wyglądała jak spadek formy.')}
              </p>
            )}
            <div className="section-title">{t('Ostatnie wpisy')}</div>
            {[...cur.list]
              .reverse()
              .slice(0, 8)
              .map((s, i) => (
                <div className="list-item" key={i}>
                  <span>{fmtDate(s.date)}</span>
                  <span>{bestLabel(s.best, reps)}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
