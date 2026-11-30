import { useEffect, useMemo, useState } from 'react';
import { fetchAll, sessions } from '../data';
import { MUSCLES, MAIN_LIFTS, LIFT_SHORT, fmt, fmtDate, rpeLabel, sexFactor } from '../lib';
import Chart from '../Chart';

export default function Results({ me }) {
  const [data, setData] = useState(null);
  const [view, setView] = useState('rekordy');

  useEffect(() => {
    fetchAll().then(setData);
  }, []);

  const sess = useMemo(() => (data ? sessions(data.workouts) : []), [data]);

  if (!data) return <p className="mute">Ładuję…</p>;
  if (data.error) return <p className="err">Błąd: {data.error.message}</p>;

  const names = Object.fromEntries(data.profiles.map((p) => [p.id, p.name]));

  return (
    <>
      <div className="tabs">
        {[
          ['rekordy', 'Rekordy'],
          ['ranking', 'Ranking siły'],
          ['progres', 'Progres'],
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
  const byEx = {};
  for (const s of sess) {
    if (!s.name) continue;
    const o = (byEx[s.name] ||= { name: s.name, group: s.group, top: null, mine: null });
    if (!o.top || s.best.e1rm > o.top.best.e1rm) o.top = s;
    if (s.user_id === me.id && (!o.mine || s.best.e1rm > o.mine.best.e1rm)) o.mine = s;
  }

  const sections = MUSCLES.map((g) => {
    const rows = Object.values(byEx)
      .filter((o) => o.group === g)
      .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    if (!rows.length) return null;
    return (
      <section key={g}>
        <div className="section-title">{g}</div>
        {rows.map((o) => (
          <div className="card" key={o.name}>
            <b>{o.name}</b>
            <div className="small" style={{ marginTop: 4 }}>
              Rekord ekipy:{' '}
              <span style={{ color: 'var(--accent-text)' }}>
                {fmt(o.top.best.w)} kg × {o.top.best.r}{rpeLabel(o.top.best.rpe, me.effortMode)}
              </span>{' '}
              · {names[o.top.user_id] || '?'}
            </div>
            {o.mine && o.mine.user_id !== o.top.user_id && (
              <div className="mute small">
                Twój: {fmt(o.mine.best.w)} kg × {o.mine.best.r}{rpeLabel(o.mine.best.rpe, me.effortMode)}
              </div>
            )}
          </div>
        ))}
      </section>
    );
  });

  if (sections.every((x) => x === null)) {
    return <p className="mute">Brak wyników. Zapisz pierwszy trening, a rekordy pojawią się tutaj.</p>;
  }
  return <>{sections}</>;
}

// ---------- Ranking siły względem masy ciała ----------
function Ranking({ sess, profiles, me }) {
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;

  // szacowany max z mnożnikiem płci (dla kobiet), żeby można było rywalizować razem
  const bests = (uid, before, sex) => {
    const out = {};
    for (const lift of MAIN_LIFTS) {
      let best = 0;
      for (const s of sess) {
        if (s.user_id !== uid || s.name !== lift) continue;
        if (before && new Date(s.date).getTime() >= before) continue;
        best = Math.max(best, s.best.e1rm);
      }
      out[lift] = best * sexFactor(sex, lift);
    }
    return out;
  };
  const total = (o) => MAIN_LIFTS.reduce((a, l) => a + o[l], 0);

  const all = profiles.map((p) => {
    const now = bests(p.id, null, p.sex);
    const old = bests(p.id, cutoff, p.sex);
    const bw = Number(p.body_weight_kg) || 0;
    return { p, now, bw, sum: total(now), ratio: bw ? total(now) / bw : 0, oldRatio: bw ? total(old) / bw : 0 };
  });

  const rows = all.filter((r) => r.ratio > 0).sort((a, b) => b.ratio - a.ratio);
  const noWeight = all.filter((r) => r.sum > 0 && !r.bw);

  return (
    <>
      <p className="mute small" style={{ marginTop: 0 }}>
        Suma szacowanych maksów z wyciskania leżąc, przysiadu i martwego ciągu, podzielona przez masę
        ciała. Max uwzględnia zapas powtórzeń (RIR, czyli 10 − RPE): liczy się jak zrobione powtórzenia,
        tak samo dla osób wpisujących RPE i RIR. Wyniki kobiet są mnożone (wyciskanie ×1,85, przysiad ×1,5,
        martwy ×1,48), bo przy tej samej masie ciała trudniej im zbudować siłę, zwłaszcza w górnych partiach.
        Strzałka porównuje z wynikiem sprzed 30 dni.
      </p>

      {rows.length === 0 && (
        <p className="mute">Brak danych. Potrzebna jest waga w profilu i trening z którymś z trzech bojów.</p>
      )}

      {rows.map((r, i) => {
        const delta = r.ratio - r.oldRatio;
        let trend = null;
        if (r.oldRatio === 0) trend = <span className="mute small">nowy</span>;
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
                  {MAIN_LIFTS.map((l) => `${LIFT_SHORT[l]} ${r.now[l] ? fmt(r.now[l] / r.bw, 2) + '×' : '–'}`).join(' · ')}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: 'var(--accent-text)', fontWeight: 800, fontSize: 18 }}>{fmt(r.ratio, 2)}×</div>
                {trend}
              </div>
            </div>
          </div>
        );
      })}

      {noWeight.length > 0 && (
        <p className="mute small">
          Bez wagi w profilu (nie ma ich w rankingu): {noWeight.map((r) => r.p.name).join(', ')}.
        </p>
      )}
    </>
  );
}

// ---------- Wykres progresu dla dowolnego ćwiczenia ----------
function Progress({ sess, profiles, me }) {
  const [uid, setUid] = useState(me.id);
  const [ex, setEx] = useState('');

  const mine = sess.filter((s) => s.user_id === uid && s.name);
  const exNames = [...new Set(mine.map((s) => s.name))].sort((a, b) => a.localeCompare(b, 'pl'));
  const cur = exNames.includes(ex) ? ex : exNames[0];
  const rows = mine.filter((s) => s.name === cur);
  const pts = rows.map((s) => ({ x: new Date(s.date).getTime(), y: s.best.e1rm }));

  return (
    <>
      <label className="field">
        Osoba
        <select value={uid} onChange={(e) => setUid(e.target.value)}>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.id === me.id ? ' (Ty)' : ''}
            </option>
          ))}
        </select>
      </label>

      {exNames.length === 0 ? (
        <p className="mute">Ta osoba nie ma jeszcze zapisanych treningów.</p>
      ) : (
        <>
          <label className="field">
            Ćwiczenie
            <select value={cur} onChange={(e) => setEx(e.target.value)}>
              {exNames.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>

          <div className="card">
            <div className="mute small" style={{ marginBottom: 6 }}>
              Szacowany max na jedno powtórzenie
            </div>
            <Chart pts={pts} />
          </div>

          <div className="section-title">Ostatnie wpisy</div>
          {[...rows]
            .reverse()
            .slice(0, 8)
            .map((s, i) => (
              <div className="list-item" key={i}>
                <span>{fmtDate(s.date)}</span>
                <span>
                  {fmt(s.best.w)} kg × {s.best.r}{rpeLabel(s.best.rpe, me.effortMode)}
                </span>
              </div>
            ))}
        </>
      )}
    </>
  );
}
