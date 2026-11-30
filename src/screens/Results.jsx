import { useEffect, useMemo, useState } from 'react';
import { fetchAll, sessions } from '../data';
import { MUSCLES, MAIN_LIFTS, LIFT_SHORT, fmt, fmtDate, rpeLabel, sexFactor, e1rm, parseNum , setLoad } from '../lib';
import { supabase } from '../supabase';
import BodyMap, { RANGES, sinceMonths, weightAt } from '../BodyMap';
import Avatar from '../Avatar';
import Select from '../Select';
import { confirmDialog } from '../Confirm';
import Info from '../Info';
import Chart from '../Chart';
import { Calendar } from '../SocialUI';
import Spark from '../Spark';
import { useI18n, exLabel } from '../i18n';

export default function Results({ me, onProfileSaved }) {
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
      {view === 'progres' && <Progress workouts={data.workouts} profiles={data.profiles} me={me} onProfileSaved={onProfileSaved} />}
    </>
  );
}

// ---------- Rekordy ekipy po partiach mięśni ----------
function Records({ sess, names, me }) {
  const byEx = {};
  for (const s of sess) {
    if (!s.name) continue;
    const o = (byEx[s.name] ||= { name: s.name, name_en: s.name_en, group: s.group, top: null, mine: null });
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
            <b>{exLabel(o)}</b>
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
      <Info short="Trójbój ÷ masa ciała" style={{ marginBottom: 10 }}>
        Suma szacowanych maksów z wyciskania leżąc, przysiadu i martwego ciągu, podzielona przez masę
        ciała. Max uwzględnia zapas powtórzeń (RIR, czyli 10 − RPE): liczy się jak zrobione powtórzenia,
        tak samo dla osób wpisujących RPE i RIR. Wyniki kobiet są mnożone (wyciskanie ×1,85, przysiad ×1,5,
        martwy ×1,48), bo przy tej samej masie ciała trudniej im zbudować siłę, zwłaszcza w górnych partiach.
        Strzałka porównuje z wynikiem sprzed 30 dni.
      </Info>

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
              <Avatar profile={r.p} size={34} />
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

// ---------- Progres: ludzik z poziomami, ćwiczenia i masa ciała ----------
function Progress({ workouts, profiles, me, onProfileSaved }) {
  const [uid, setUid] = useState(me.id);
  const [tab, setTab] = useState('cwiczenia');
  const [weights, setWeights] = useState([]); // własne wpisy wagi (tylko dla mnie)
  const person = profiles.find((p) => p.id === uid);
  const isMe = uid === me.id;

  const loadWeights = () =>
    supabase
      .from('body_weights')
      .select('id,day,weight_kg,note')
      .order('day')
      .then(({ data }) => setWeights(data || []));
  useEffect(() => {
    loadWeights();
  }, []);


  return (
    <>
      <div className="field">
        Osoba
        <Select
          value={uid}
          onChange={(v) => {
            setUid(v);
            setTab('cwiczenia');
          }}
          label="Osoba"
          options={profiles.map((p) => ({ value: p.id, label: `${p.name}${p.id === me.id ? ' (Ty)' : ''}` }))}
        />
      </div>

      <BodyMap workouts={workouts} uid={uid} person={person} weights={isMe ? weights : []} isMe={isMe} />

      {isMe && (
        <div className="tabs" style={{ marginTop: 4 }}>
          {[
            ['cwiczenia', 'Ćwiczenia'],
            ['waga', 'Masa ciała'],
          ].map(([k, label]) => (
            <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'waga' && isMe ? (
        <WeightLog me={me} weights={weights} reload={loadWeights} onProfileSaved={onProfileSaved} />
      ) : (
        <ExerciseProgress key={uid} workouts={workouts} uid={uid} me={me} person={person} weights={isMe ? weights : []} />
      )}
    </>
  );
}

// każdy trening z danym ćwiczeniem: najlepsza seria (szac. max) i notatka
function exerciseRows(workouts, uid) {
  const out = [];
  for (const w of workouts) {
    if (w.user_id !== uid) continue;
    for (const we of w.workout_exercises || []) {
      let best = null;
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        const e = e1rm(setLoad(s, we.exercises, w._bw), s.reps, s.rpe);
        if (e > 0 && (!best || e > best.e1rm)) best = { e1rm: e, w: Number(s.weight_kg), r: s.reps, rpe: s.rpe, ratio: Number(we.pulley_ratio) || 1 };
      }
      if (we.exercises?.name && (best || we.note))
        out.push({ name: we.exercises.name, name_en: we.exercises.name_en, date: w.started_at, best, note: we.note, sets: (we.sets || []).filter((s) => !s.is_warmup).length });
    }
  }
  return out;
}

// Lista ćwiczeń z ostatnich 3 miesięcy, od największego progresu do regresu.
function ExerciseProgress({ workouts, uid, me, person, weights }) {
  const { t, lang, exName, ago } = useI18n();
  const [open, setOpen] = useState(null);
  const [more, setMore] = useState(false); // pokazane wszystkie ćwiczenia, a nie tylko 3 pierwsze
  const [sort, setSort] = useState('progres');
  const [day, setDay] = useState(null); // dzień kliknięty w kalendarzu
  const rowsAll = useMemo(() => exerciseRows(workouts, uid), [workouts, uid]);

  // ćwiczenia z ostatnich 3 miesięcy: start (pierwszy trening), teraz (ostatni), zmiana i przebieg do mini-wykresu
  const list = useMemo(() => {
    const from = sinceMonths(3);
    const by = {};
    for (const r of rowsAll) {
      if (!r.best || new Date(r.date).getTime() < from) continue;
      (by[r.name] ||= []).push(r);
    }
    return Object.entries(by).map(([name, rs]) => {
      rs.sort((a, b) => new Date(a.date) - new Date(b.date));
      const first = rs[0].best.e1rm;
      const last = rs[rs.length - 1].best.e1rm;
      return {
        name,
        name_en: rs[0].name_en,
        n: rs.length,
        first,
        last,
        pct: rs.length >= 2 ? ((last - first) / first) * 100 : null,
        base: rs[0].best,
        lastDate: rs[rs.length - 1].date,
        ratio: rs[rs.length - 1].best.ratio,
        series: rs.map((r) => r.best.e1rm),
      };
    });
  }, [rowsAll]);

  const sorted = useMemo(() => {
    const byName = (a, b) => exName(a).localeCompare(exName(b), lang === 'en' ? 'en' : 'pl');
    const l = [...list];
    if (sort === 'recent') l.sort((a, b) => new Date(b.lastDate) - new Date(a.lastDate) || byName(a, b));
    else if (sort === 'strongest') l.sort((a, b) => b.last - a.last || byName(a, b));
    else if (sort === 'az') l.sort(byName);
    else l.sort((a, b) => (b.pct ?? -1e9) - (a.pct ?? -1e9) || byName(a, b));
    return l;
  }, [list, sort, lang]);

  if (open) {
    return <ExerciseDetail name={open} rowsAll={rowsAll} me={me} person={person} weights={weights} onBack={() => setOpen(null)} />;
  }

  return (
    <>
      <div className="section-title">{t('Progres ćwiczeń · 3 mies.')}</div>
      <Info short={t('Zmiana maksa w 3 mies.')} style={{ marginBottom: 10 }}>
        {t('Zmiana szacowanego maksa od pierwszego do ostatniego treningu z ostatnich 3 miesięcy. Kliknij ćwiczenie, żeby zobaczyć wykres.')}
      </Info>
      <div className="tabs">
        {[
          ['progres', 'Progres'],
          ['recent', 'Ostatnie'],
          ['strongest', 'Najsilniejsze'],
          ['az', 'A–Z'],
        ].map(([id, label]) => (
          <button key={id} className={`chip ${sort === id ? 'on' : ''}`} onClick={() => setSort(id)}>
            {t(label)}
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="mute">{t('Brak treningów z ciężarem w ostatnich 3 miesiącach.')}</p>}
      {(more ? sorted : sorted.slice(0, 3)).map((x) => {
        const dir = x.pct === null ? '' : x.pct > 0.05 ? 'up' : x.pct < -0.05 ? 'down' : '';
        return (
          <button className="list-item prog-row" key={x.name} onClick={() => setOpen(x.name)}>
            <span className="prog-main">
              <b>
                {exName(x)}
                {x.ratio > 1 && <span className="ratio-badge">{x.ratio}:1</span>}
              </b>
              <span className="mute small">
                {t('Start: {v}', { v: `${fmt(x.base.w)} kg × ${x.base.r}` })} · {ago(x.lastDate) || fmtDate(x.lastDate)}
              </span>
            </span>
            <span className="prog-side">
              <span className="prog-val">
                <b>{fmt(x.last, 1)}</b> <span className="mute small">{t('kg szac. max')}</span>
              </span>
              <span className="prog-spark">
                {x.pct === null ? (
                  <span className="mute small">{t('nowe')}</span>
                ) : (
                  <span className={`small ${dir || 'mute'}`}>
                    {dir === 'down' ? '▼' : dir === 'up' ? '▲' : '→'} {fmt(Math.abs(x.last - x.first), 1)} kg
                  </span>
                )}
                <Spark values={x.series} className={dir} />
              </span>
            </span>
          </button>
        );
      })}
      {list.length > 3 && (
        <button className="btn small block" onClick={() => setMore(!more)} style={{ marginTop: 4 }}>
          {more ? t('Pokaż mniej') : `${t('Pokaż więcej')} (${list.length - 3})`}
        </button>
      )}

      <div className="section-title">{t('Kalendarz treningów')}</div>
      <Calendar
        workouts={workouts}
        profiles={person ? [person] : []}
        me={me}
        onlyUser={uid}
        onDay={(d, l) => setDay(day && day.d.getTime() === d.getTime() ? null : { d, l })}
      />
      {day && (
        <div className="card">
          <b style={{ textTransform: 'capitalize' }}>{day.d.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}</b>
          {day.l.map((w) => (
            <div key={w.id} className="mute small" style={{ marginTop: 4 }}>
              {w.name || [...new Set((w.workout_exercises || []).map((e) => e.exercises?.muscle_group).filter(Boolean))].join(', ') || 'Trening'}
              {w.duration_min ? ` · ${w.duration_min} min` : ''}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function ExerciseDetail({ name, rowsAll, me, person, weights, onBack }) {
  const [range, setRange] = useState(3);
  const [mode, setMode] = useState('kg'); // 'kg' sucha siła, 'bw' względem masy ciała
  const from = sinceMonths(range);
  const rows = rowsAll.filter((r) => r.name === name && new Date(r.date).getTime() >= from);
  const canBw = mode === 'bw';
  const val = (r) => {
    if (!r.best) return null;
    if (!canBw) return r.best.e1rm;
    const bw = weightAt(weights, new Date(r.date).getTime(), person?.body_weight_kg);
    return bw ? r.best.e1rm / bw : null;
  };
  const pts = rows.filter((r) => val(r) !== null).map((r) => ({ x: new Date(r.date).getTime(), y: val(r) }));
  const first = pts[0]?.y;
  const last = pts[pts.length - 1]?.y;
  const noBw = canBw && !person?.body_weight_kg && !weights.some((x) => x.weight_kg);

  return (
    <>
      <div className="row between" style={{ margin: '14px 0 8px' }}>
        <b style={{ fontSize: 18 }}>{name}</b>
        <button className="btn small" onClick={onBack}>
          ‹ Lista
        </button>
      </div>

      <div className="tabs">
        {RANGES.map(([m, label]) => (
          <button key={m} className={`chip ${range === m ? 'on' : ''}`} onClick={() => setRange(m)}>
            {label}
          </button>
        ))}
      </div>
      <div className="tabs">
        <button className={`chip ${mode === 'kg' ? 'on' : ''}`} onClick={() => setMode('kg')}>
          Sucha siła (kg)
        </button>
        <button className={`chip ${mode === 'bw' ? 'on' : ''}`} onClick={() => setMode('bw')}>
          Względem masy ciała
        </button>
      </div>

      <div className="card">
        <div className="row between" style={{ marginBottom: 6 }}>
          <span className="mute small">{canBw ? 'Szacowany max ÷ masa ciała' : 'Szacowany max na jedno powtórzenie'}</span>
          {pts.length >= 2 && (
            <span className={`small ${last >= first ? 'up' : 'down'}`}>
              {last >= first ? '▲' : '▼'} {fmt(Math.abs(last - first), canBw ? 2 : 1)}
              {canBw ? '×' : ' kg'} ({last >= first ? '+' : '−'}
              {fmt(Math.abs(((last - first) / first) * 100), 1)}%)
            </span>
          )}
        </div>
        {noBw ? <p className="mute">Brak masy ciała. Wpisz ją w zakładce Masa ciała albo w Profilu.</p> : <Chart pts={pts} unit={canBw ? '× masy' : 'kg'} />}
      </div>

      <div className="section-title">Dni z tym ćwiczeniem</div>
      {rows.length === 0 && <p className="mute">Brak wpisów w tym okresie.</p>}
      {[...rows].reverse().map((r, i) => (
        <div className="card day-entry" key={i}>
          <div className="row between">
            <b>{fmtDate(r.date)}</b>
            <span className="small">
              {r.best ? (
                <>
                  {fmt(r.best.w)} kg × {r.best.r}
                  <span className="mute">{rpeLabel(r.best.rpe, me.effortMode)}</span>
                </>
              ) : (
                <span className="mute">bez ciężaru</span>
              )}
            </span>
          </div>
          <div className="mute small">
            {r.sets} {r.sets === 1 ? 'seria' : r.sets >= 2 && r.sets <= 4 ? 'serie' : 'serii'}
            {r.best ? ` · szac. max ${fmt(r.best.e1rm, 1)} kg` : ''}
          </div>
          {r.note && <p className="note-view">{r.note}</p>}
        </div>
      ))}
    </>
  );
}

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function WeightLog({ me, weights, reload, onProfileSaved }) {
  const [day, setDay] = useState(todayStr());
  const [kg, setKg] = useState('');
  const [note, setNote] = useState('');
  const [range, setRange] = useState(3);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // po wyborze dnia, który już ma wpis, wczytaj go do edycji
  useEffect(() => {
    const x = weights.find((w) => w.day === day);
    setKg(x?.weight_kg ? String(x.weight_kg).replace('.', ',') : '');
    setNote(x?.note || '');
  }, [day, weights]);

  async function save(e) {
    e.preventDefault();
    const v = parseNum(kg);
    if (!v && !note.trim()) return setMsg('Wpisz wagę albo notatkę.');
    if (v && (v <= 20 || v >= 400)) return setMsg('Podaj wagę w kilogramach, np. 82,5.');
    setBusy(true);
    setMsg('');
    const { error } = await supabase
      .from('body_weights')
      .upsert({ user_id: me.id, day, weight_kg: v || null, note: note.trim() || null }, { onConflict: 'user_id,day' });
    if (error) {
      setBusy(false);
      return setMsg('Błąd: ' + error.message);
    }
    // najnowsza waga trafia do profilu (ranking siły)
    const latest = [...weights.filter((w) => w.day !== day && w.weight_kg), ...(v ? [{ day, weight_kg: v }] : [])].sort((a, b) =>
      a.day.localeCompare(b.day)
    ).pop();
    if (latest) {
      await supabase.from('profiles').update({ body_weight_kg: latest.weight_kg }).eq('id', me.id);
      onProfileSaved && onProfileSaved();
    }
    await reload();
    setBusy(false);
    setMsg('Zapisano.');
  }

  async function remove(x) {
    if (!(await confirmDialog(`Usunąć wpis z ${x.day}?`, { ok: 'Usuń', danger: true }))) return;
    const { error } = await supabase.from('body_weights').delete().eq('id', x.id);
    if (error) return setMsg('Błąd: ' + error.message);
    reload();
  }

  const from = sinceMonths(range);
  const inRange = weights.filter((w) => new Date(w.day).getTime() >= from);
  const pts = inRange.filter((w) => w.weight_kg).map((w) => ({ x: new Date(w.day).getTime(), y: Number(w.weight_kg) }));
  const first = pts[0]?.y;
  const last = pts[pts.length - 1]?.y;
  // tempo zmian: nachylenie prostej dopasowanej do wpisów (najmniejsze kwadraty), w kg na tydzień
  let perWeek = null;
  if (pts.length >= 2) {
    const xs = pts.map((p) => p.x / (7 * 864e5));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    if (sxx > 0) perWeek = xs.reduce((a, x, i) => a + (x - mx) * (pts[i].y - my), 0) / sxx;
  }
  const monthsLabel = (m) => (m === 1 ? 'miesiąc' : m < 5 ? `${m} miesiące` : `${m} miesięcy`);

  return (
    <>
      <form className="card" onSubmit={save}>
        <div className="weight-form">
          <label className="field">
            Dzień
            <input type="date" value={day} max={todayStr()} onChange={(e) => setDay(e.target.value)} />
          </label>
          <label className="field">
            Waga (kg)
            <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="np. 82,5" />
          </label>
        </div>
        <label className="field">
          Notatka z dnia
          <textarea className="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="np. po wolnym, słabo spałem" maxLength={500} />
        </label>
        {msg && <p className={msg.startsWith('Błąd') || msg.startsWith('Wpisz') || msg.startsWith('Podaj') ? 'err' : 'mute'}>{msg}</p>}
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Zapisuję…' : 'Zapisz'}
        </button>
        <p className="mute small" style={{ margin: '8px 0 0' }}>
          Waga jest widoczna tylko dla Ciebie. Najnowszy wpis służy do rankingu siły.
        </p>
      </form>

      <div className="card">
        <label className="field" style={{ marginBottom: 6 }}>
          Okres: <b style={{ color: 'var(--text)' }}>ostatni {range === 1 ? 'miesiąc' : monthsLabel(range)}</b>
          <input
            type="range"
            className="slider"
            min={1}
            max={12}
            step={1}
            value={range}
            onChange={(e) => setRange(Number(e.target.value))}
            aria-label="Okres w miesiącach"
          />
          <span className="slider-ends">
            <span>1 mies.</span>
            <span>12 mies.</span>
          </span>
        </label>

        <div className="tempo">
          <div>
            <div className="mute small">Tempo zmian</div>
            <div className={`stat ${perWeek === null ? '' : Math.abs(perWeek) < 0.05 ? '' : perWeek > 0 ? 'up' : 'down'}`}>
              {perWeek === null ? '–' : `${perWeek > 0 ? '+' : perWeek < 0 ? '−' : ''}${fmt(Math.abs(perWeek), 2)}`}
              <span className="small mute"> kg/tydz.</span>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="mute small">Zmiana w okresie</div>
            <div className="stat">
              {pts.length >= 2 ? `${last >= first ? '+' : '−'}${fmt(Math.abs(last - first), 1)}` : '–'}
              <span className="small mute"> kg</span>
            </div>
          </div>
        </div>
        {perWeek !== null && (
          <p className="mute small" style={{ margin: '4px 0 8px' }}>
            {Math.abs(perWeek) < 0.05
              ? 'Waga stabilna.'
              : `${perWeek > 0 ? 'Przybierasz' : 'Chudniesz'} średnio ${fmt(Math.abs(perWeek), 2)} kg na tydzień (liczone z linii trendu wszystkich wpisów w okresie).`}
          </p>
        )}
        <Chart pts={pts} unit="kg" />
      </div>

      <div className="section-title">Wpisy</div>
      {inRange.length === 0 && <p className="mute">Brak wpisów w tym okresie.</p>}
      {[...inRange].reverse().map((x) => (
        <div className="card day-entry" key={x.id}>
          <div className="row between">
            <button className="linklike" onClick={() => setDay(x.day)}>
              <b>{fmtDate(x.day)}</b>
            </button>
            <span className="row">
              <span className="stat small-stat">{x.weight_kg ? `${fmt(x.weight_kg, 1)} kg` : '–'}</span>
              <button className="x" onClick={() => remove(x)} aria-label="Usuń wpis">
                ×
              </button>
            </span>
          </div>
          {x.note && <p className="note-view">{x.note}</p>}
        </div>
      ))}
    </>
  );
}
