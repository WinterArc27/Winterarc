import { useEffect, useMemo, useState } from 'react';
import { fetchAll, sessions } from '../data';
import { fmt, fmtDateLong, fmtDateTime, rpeLabel, sexFactor } from '../lib';
import Chart from '../Chart';
import Avatar from '../Avatar';
import Select from '../Select';
import { canSee, fullView, visibleExercises, visibleVolume, weekStart, addDays, weekTable, weekStreak, monthChallenge, challengeTable, fetchReactions, fetchComments } from '../socialData';
import { Reactions, Comments, ExerciseSets, WorkoutDetail, Calendar, DayList, PersonView, Photo } from '../SocialUI';
import { exLabel } from '../i18n';

// Ekipa: feed z reakcjami, tydzień, kalendarz, porównanie i wyzwanie miesiąca.
export default function Crew({ me }) {
  const [data, setData] = useState(null);
  const [reactions, setReactions] = useState([]);
  const [comments, setComments] = useState([]);
  const [view, setView] = useState('feed');
  const [open, setOpen] = useState(null); // trening do podglądu
  const [person, setPerson] = useState(null); // id osoby do podglądu

  useEffect(() => {
    fetchAll().then(setData);
    fetchReactions().then(setReactions);
    fetchComments().then(setComments);
  }, []);

  if (!data) return <p className="mute">Ładuję…</p>;
  if (data.error) return <p className="err">Błąd: {data.error.message}</p>;

  const names = Object.fromEntries(data.profiles.map((p) => [p.id, p.name]));
  const shared = { me, names, reactions, setReactions };

  if (person) {
    return (
      <PersonView
        userId={person}
        workouts={data.workouts}
        profiles={data.profiles}
        me={me}
        reactions={reactions}
        setReactions={setReactions}
        onClose={() => setPerson(null)}
      />
    );
  }
  if (open) {
    return (
      <WorkoutDetail
        w={open}
        {...shared}
        onClose={() => setOpen(null)}
        onPerson={(id) => {
          setOpen(null);
          setPerson(id);
        }}
      />
    );
  }

  return (
    <>
      <div className="tabs scroll">
        {[
          ['feed', 'Aktywność'],
          ['tydzien', 'Tydzień'],
          ['kalendarz', 'Kalendarz'],
          ['vs', 'Ja vs'],
          ['wyzwanie', 'Wyzwanie'],
        ].map(([k, label]) => (
          <button key={k} className={`chip ${view === k ? 'on' : ''}`} onClick={() => setView(k)}>
            {label}
          </button>
        ))}
      </div>

      {view === 'feed' && (
        <Feed data={data} {...shared} comments={comments} setComments={setComments} onOpen={setOpen} onPerson={setPerson} />
      )}
      {view === 'tydzien' && <Week data={data} me={me} onPerson={setPerson} />}
      {view === 'kalendarz' && <CrewCalendar data={data} me={me} names={names} onOpen={setOpen} />}
      {view === 'vs' && <Versus data={data} me={me} />}
      {view === 'wyzwanie' && <Challenge data={data} me={me} onPerson={setPerson} />}
    </>
  );
}

// ---------- feed: udostępnione treningi z reakcjami ----------
function Feed({ data, me, names, reactions, setReactions, comments, setComments, onOpen, onPerson }) {
  // rekordy: najlepszy szacowany max danej osoby w danym ćwiczeniu do tej pory
  const prsByWorkout = useMemo(() => {
    const best = {};
    const out = {};
    for (const s of sessions(data.workouts)) {
      const key = `${s.user_id}|${s.exercise_id}`;
      const prev = best[key];
      if (prev && s.best.e1rm > prev + 0.01) (out[s.workout_id] ||= []).push(s);
      best[key] = Math.max(prev || 0, s.best.e1rm);
    }
    return out;
  }, [data]);

  // feed = to, co jest udostępnione; własny nieudostępniony trening bez udostępnionych ćwiczeń tu nie trafia
  const inFeed = (w) =>
    canSee(w, me.id) &&
    !(w.user_id === me.id && w.visibility === 'private' && !(w.workout_exercises || []).some((we) => we.shared_to_crew));
  const feed = [...data.workouts].reverse().filter(inFeed).slice(0, 30);
  const profilesById = Object.fromEntries(data.profiles.map((p) => [p.id, p]));
  if (!feed.length) return <p className="mute">Nikt jeszcze nic nie udostępnił. Pierwszy trening wpada tutaj.</p>;

  return feed.map((w) => {
    const partial = !fullView(w, me.id);
    // „post z ćwiczeniem”: trening nieudostępniony, ale z ćwiczeniami udostępnionymi przez ⋯.
    // Pokazujemy od razu całe ćwiczenie (serie, notatka), z reakcjami i komentarzami, bez wchodzenia.
    const exercisePost = partial || (w.user_id === me.id && w.visibility === 'private');
    const vis = visibleExercises(w, me.id).filter((we) => !exercisePost || we.shared_to_crew);
    const exNames = vis.map((we) => exLabel(we.exercises)).filter(Boolean);
    const visIds = new Set(vis.map((we) => we.exercise_id));
    const prs = (prsByWorkout[w.id] || []).filter((s) => visIds.has(s.exercise_id));
    const cProps = { comments, setComments, ownerId: w.user_id, me, names, limit: 2 };

    const head = (
      <div className="row between">
        {w.user_id === me.id ? (
          <span className="who">
            <Avatar profile={profilesById[w.user_id]} size={30} />
            <b>Ty</b>
          </span>
        ) : (
          <button
            className="linklike who"
            onClick={(e) => {
              e.stopPropagation();
              onPerson(w.user_id);
            }}
          >
            <Avatar profile={profilesById[w.user_id]} size={30} />
            <b>{names[w.user_id] || '?'}</b>
          </button>
        )}
        <span className="mute small">{fmtDateTime(w.started_at)}</span>
      </div>
    );

    if (exercisePost) {
      return (
        <div className={`card ${w.user_id === me.id ? 'hot' : ''}`} key={w.id}>
          {head}
          <div className="mute small" style={{ marginTop: 2 }}>
            {vis.length === 1 ? 'udostępnione ćwiczenie' : `udostępnione ćwiczenia (${vis.length})`}
          </div>
          {vis.map((we) => {
            const pr = prs.find((s) => s.exercise_id === we.exercise_id);
            return (
              <div className="feed-ex" key={we.id}>
                <div className="row between">
                  <b>{exLabel(we.exercises) || 'Ćwiczenie'}</b>
                  {pr && <span className="badge">REKORD</span>}
                </div>
                <ExerciseSets we={we} me={me} />
                <Reactions reactions={reactions} setReactions={setReactions} workoutId={w.id} weId={we.id} me={me} />
                <Comments {...cProps} workoutId={w.id} weId={we.id} />
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className={`card ${w.user_id === me.id ? 'hot' : ''}`} key={w.id}>
        <div className="tap" onClick={() => onOpen(w)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen(w)}>
          {head}
          {w.name && <div className="wo-title">{w.name}</div>}
          <div className="mute small" style={{ margin: '4px 0' }}>
            {exNames.slice(0, 4).join(', ')}
            {exNames.length > 4 ? ` +${exNames.length - 4}` : ''}
          </div>
          <div className="mute small">
            {w.duration_min ? `${w.duration_min} min · ` : ''}objętość {fmt(visibleVolume(w, me.id), 0)} kg
            {w.visibility === 'selected' ? ' · dla wybranych' : ''} · <span className="open-hint">szczegóły ›</span>
          </div>
          {prs.map((s, i) => (
            <div key={i} className="small" style={{ marginTop: 6 }}>
              <span className="badge">REKORD</span>
              {exLabel(s)}: {fmt(s.best.w)} kg × {s.best.r}
              {rpeLabel(s.best.rpe, me.effortMode)}
            </div>
          ))}
        </div>
        {w.photo_path && <Photo path={w.photo_path} />}
        <Reactions reactions={reactions} setReactions={setReactions} workoutId={w.id} me={me} />
        <Comments {...cProps} workoutId={w.id} />
      </div>
    );
  });
}

// ---------- ranking tygodnia i serie tygodni ----------
function Week({ data, me, onPerson }) {
  const [back, setBack] = useState(0);
  const start = addDays(weekStart(new Date()), -7 * back);
  const rows = weekTable(data.workouts, data.profiles, start);
  const byCount = [...rows].filter((r) => r.count > 0).sort((a, b) => b.count - a.count || b.volume - a.volume);
  const anyWomen = data.profiles.some((p) => p.sex === 'k');
  const byVolume = [...rows].filter((r) => r.volume > 0).sort((a, b) => b.fair - a.fair);
  const streaks = data.profiles
    .map((p) => ({ p, n: weekStreak(data.workouts, p.id) }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n);
  const label = `${start.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })} – ${addDays(start, 6).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })}`;

  const Row = ({ i, p, right }) => (
    <button className={`list-item ${p.id === me.id ? 'picked' : ''}`} onClick={() => onPerson(p.id)}>
      <span className="row">
        <span className="rank-num small-rank">{i + 1}</span>
        <Avatar profile={p} size={28} />
        {p.id === me.id ? 'Ty' : p.name}
      </span>
      <span className="mute small">{right}</span>
    </button>
  );

  return (
    <>
      <div className="row between" style={{ marginBottom: 6 }}>
        <button className="btn small" onClick={() => setBack(back + 1)} aria-label="Poprzedni tydzień">
          ‹
        </button>
        <b>{back === 0 ? 'Ten tydzień' : back === 1 ? 'Poprzedni tydzień' : label}</b>
        <button className="btn small" onClick={() => setBack(back - 1)} disabled={back === 0} aria-label="Następny tydzień">
          ›
        </button>
      </div>
      <p className="mute small" style={{ marginTop: 0 }}>
        {label}
      </p>

      <div className="section-title">Najwięcej treningów</div>
      {byCount.length === 0 && <p className="mute">W tym tygodniu jeszcze nikt nie trenował.</p>}
      {byCount.map((r, i) => (
        <Row key={r.p.id} i={i} p={r.p} right={`${r.count} ${r.count === 1 ? 'trening' : 'treningi'}`} />
      ))}

      <div className="section-title">Największa objętość</div>
      {byVolume.length === 0 && <p className="mute">Brak serii roboczych w tym tygodniu.</p>}
      {byVolume.map((r, i) => (
        <Row
          key={r.p.id}
          i={i}
          p={r.p}
          right={anyWomen && r.fair !== r.volume ? `${fmt(r.fair, 0)} pkt (${fmt(r.volume, 0)} kg)` : `${fmt(r.volume, 0)} kg`}
        />
      ))}
      {anyWomen && (
        <p className="mute small">Objętość kobiet jest liczona z mnożnikiem płci (zależnym od partii), żeby ranking był uczciwy.</p>
      )}

      <div className="section-title">Serie tygodni</div>
      <p className="mute small" style={{ marginTop: 0 }}>
        Ile tygodni z rzędu ktoś zrobił choć jeden trening. Bieżący tydzień jeszcze trwa, więc nie przerywa serii.
      </p>
      {streaks.length === 0 && <p className="mute">Nikt jeszcze nie ma serii.</p>}
      {streaks.map((r, i) => (
        <Row key={r.p.id} i={i} p={r.p} right={`🔥 ${r.n} tyg.`} />
      ))}
    </>
  );
}

// ---------- kalendarz ekipy ----------
function CrewCalendar({ data, me, names, onOpen }) {
  const [day, setDay] = useState(null);
  return (
    <>
      <Calendar workouts={data.workouts} profiles={data.profiles} me={me} onDay={(d, list) => setDay({ d, list })} />
      <p className="mute small">Literki to inicjały osób, które trenowały danego dnia. Kliknij dzień, żeby zobaczyć treningi.</p>
      {day && <DayList day={day.d} list={day.list} names={names} me={me} onOpen={onOpen} onClose={() => setDay(null)} />}
    </>
  );
}

// ---------- ja kontra znajomy ----------
function Versus({ data, me }) {
  const others = data.profiles.filter((p) => p.id !== me.id);
  const [uid, setUid] = useState(others[0]?.id || '');
  const [ex, setEx] = useState('');
  const sess = useMemo(() => sessions(data.workouts), [data]);

  if (!others.length) return <p className="mute">Nie ma jeszcze z kim się porównać.</p>;

  const mineNames = new Set(sess.filter((s) => s.user_id === me.id).map((s) => s.name));
  const theirNames = new Set(sess.filter((s) => s.user_id === uid).map((s) => s.name));
  const common = [...mineNames].filter((n) => n && theirNames.has(n)).sort((a, b) => a.localeCompare(b, 'pl'));
  const cur = common.includes(ex) ? ex : common[0];
  const pts = (u) =>
    sess.filter((s) => s.user_id === u && s.name === cur).map((s) => ({ x: new Date(s.date).getTime(), y: s.best.e1rm }));
  const best = (u) => Math.max(0, ...pts(u).map((p) => p.y));
  const other = data.profiles.find((p) => p.id === uid);
  const meP = data.profiles.find((p) => p.id === me.id);
  const group = sess.find((s) => s.name === cur)?.group;
  const mixed = (meP?.sex === 'k') !== (other?.sex === 'k');
  const fair = (u, p) => best(u) * sexFactor(p?.sex, cur, group);

  return (
    <>
      <div className="field">
        Z kim się porównujesz
        <Select value={uid} onChange={setUid} label="Z kim się porównujesz" options={others.map((p) => ({ value: p.id, label: p.name }))} />
      </div>

      {common.length === 0 ? (
        <p className="mute">Nie macie jeszcze wspólnego ćwiczenia. Porównanie pojawi się, gdy oboje zrobicie to samo ćwiczenie.</p>
      ) : (
        <>
          <div className="field">
            Ćwiczenie
            <Select value={cur} onChange={setEx} label="Ćwiczenie" options={common} />
          </div>
          <p className="mute small" style={{ marginTop: 0 }}>
            Szacowany max na jedno powtórzenie (z uwzględnieniem RPE/RIR).
          </p>
          <div className="vs-grid">
            {[
              [me.id, 'Ty'],
              [uid, other?.name || '?'],
            ].map(([u, label]) => (
              <div className="card" key={u}>
                <div className="row between">
                  <b>{label}</b>
                  <span className="stat small-stat">{fmt(best(u), 1)}</span>
                </div>
                <div className="mute small" style={{ marginBottom: 4 }}>
                  najlepszy wynik, kg
                  {mixed && ` · ${fmt(fair(u, u === me.id ? meP : other), 1)} pkt z wyrównaniem płci`}
                </div>
                <Chart pts={pts(u)} />
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

// ---------- wyzwanie miesiąca ----------
function Challenge({ data, me, onPerson }) {
  const ch = monthChallenge();
  const table = challengeTable(data.workouts, data.profiles, ch);
  const daysLeft = Math.max(0, Math.ceil((ch.end - Date.now()) / 86400000));
  const anyone = table.some((r) => r.score > 0);

  return (
    <>
      <div className="card hot">
        <div className="mute small" style={{ textTransform: 'capitalize' }}>
          {ch.start.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}
        </div>
        <h3>{ch.title}</h3>
        <div className="mute small" style={{ marginTop: 4 }}>
          {daysLeft <= 1 ? 'Ostatni dzień' : `Zostało ${daysLeft} dni (z dzisiejszym)`} · serie rozgrzewkowe się nie
          liczą
        </div>
      </div>

      {!anyone && <p className="mute">Jeszcze nikt nie ma punktów. Zacznij pierwszy.</p>}
      {table.map((r, i) => (
        <button key={r.p.id} className={`list-item ${r.p.id === me.id ? 'picked' : ''}`} onClick={() => onPerson(r.p.id)}>
          <span className="row">
            <span className="rank-num small-rank">{r.score > 0 ? i + 1 : '–'}</span>
            <Avatar profile={r.p} size={28} />
            {r.p.id === me.id ? 'Ty' : r.p.name}
          </span>
          <span className="mute small">
            {fmt(r.score, 0)} {ch.unit}
          </span>
        </button>
      ))}
      {['volume', 'reps'].includes(ch.metric) && data.profiles.some((p) => p.sex === 'k') && (
        <p className="mute small">Wyniki kobiet liczone z mnożnikiem płci zależnym od partii mięśni.</p>
      )}
      <p className="mute small">Wyzwanie zmienia się automatycznie z początkiem każdego miesiąca.</p>
    </>
  );
}
