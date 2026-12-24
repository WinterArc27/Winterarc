import { useEffect, useMemo, useState } from 'react';
import { fetchAll, sessions } from '../data';
import { fmt, fmtDate, fmtDateTime, rpeLabel, setText, sexFactor, getLocale } from '../lib';
import Chart from '../Chart';
import Avatar from '../Avatar';
import Select from '../Select';
import { canSee, fullView, visibleExercises, visibleVolume, weekStart, addDays, weekTable, weekStreak, monthChallenge, weekChallenge, challengeTable, fetchReactions, fetchComments } from '../socialData';
import { Reactions, Comments, ExerciseSets, WorkoutDetail, Calendar, DayList, PersonView, Photo } from '../SocialUI';
import { useI18n } from '../i18n';
import ExThumb from '../ExThumb.jsx';
import Skeleton from '../Skeleton';
import Empty from '../Empty';
import Icon from '../Icon';
import Chevron from '../Chevron';
import { crewData, fetchCrews, noteFor, onCrewsChange, selectedCrew, sharedTo, sinceJoin } from '../crews';
import { CrewBar, CrewOnboard } from '../CrewBar';

// Ekipa: feed z reakcjami, tydzień, kalendarz, porównanie i wyzwanie miesiąca.
export default function Crew({ me }) {
  const { t } = useI18n();
  let [data, setData] = useState(null); // eslint-disable-line prefer-const
  const [reactions, setReactions] = useState([]);
  const [comments, setComments] = useState([]);
  const [view, setView] = useState('feed');
  const [open, setOpen] = useState(null); // trening do podglądu
  const [person, setPerson] = useState(null); // id osoby do podglądu

  // ekipy: lista, wybrana (pamiętana), odświeżenie po dołączeniu / założeniu / wyjściu
  const [crews, setCrews] = useState(null);
  const [, setTick] = useState(0);
  useEffect(() => {
    const load = () => fetchCrews().then((c) => (setCrews(c), setTick((n) => n + 1)));
    load();
    const off = onCrewsChange(load);
    return off;
  }, []);

  useEffect(() => {
    fetchAll().then(setData);
    fetchReactions().then(setReactions);
    fetchComments().then(setComments);
  }, [crews]);

  if (!data || !crews) return <Skeleton />;
  if (data.error) return <p className="err">{t('Błąd:')} {data.error.message}</p>;
  if (crews.length === 0) return <CrewOnboard />;
  const crew = selectedCrew(crews);
  const all = data;
  data = crewData(all, crew); // tylko osoby z wybranej ekipy
  const fresh = sinceJoin(data, crew, me.id); // wydarzenia ekipy od mojego dołączenia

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
      <CrewBar crews={crews} crew={crew} me={me} />
      <div className="tabs scroll">
        {[
          ['feed', t('Aktywność')],
          ['tydzien', t('Tydzień')],
          ['kalendarz', t('Kalendarz')],
          ['vs', t('Ja vs')],
          ['wyzwanie', t('Wyzwanie')],
        ].map(([k, label]) => (
          <button key={k} className={`chip ${view === k ? 'on' : ''}`} onClick={(e) => { setView(k); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}>
            {label}
          </button>
        ))}
      </div>

      {/* zmiana zakładki: delikatne pojawienie się treści */}
      <div className="tab-in" key={view}>
      {view === 'feed' && (
        <Feed data={fresh} crewId={crew.id} {...shared} comments={comments} setComments={setComments} onOpen={setOpen} onPerson={setPerson} />
      )}
      {view === 'tydzien' && <Week data={fresh} me={me} onPerson={setPerson} />}
      {view === 'kalendarz' && <CrewCalendar data={{ ...fresh, workouts: fresh.workouts.filter((w) => sharedTo(w, crew.id)) }} me={me} names={names} onOpen={setOpen} />}
      {view === 'vs' && <Versus data={data} me={me} />}
      {view === 'wyzwanie' && <Challenge data={fresh} me={me} onPerson={setPerson} />}
      </div>
    </>
  );
}

// ---------- feed: udostępnione treningi z reakcjami ----------
function Feed({ data, crewId, me, names, reactions, setReactions, comments, setComments, onOpen, onPerson }) {
  const { t, tp, exName, group } = useI18n();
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
  // tylko treningi udostępnione tej ekipie, z opisem dla tej ekipy
  const feed = [...data.workouts]
    .reverse()
    .filter((w) => inFeed(w) && sharedTo(w, crewId))
    .slice(0, 30)
    .map((w) => ({ ...w, note: noteFor(w, crewId) }));
  const profilesById = Object.fromEntries(data.profiles.map((p) => [p.id, p]));
  if (!feed.length) return <div className="card"><Empty icon="lift" text={t('Nikt jeszcze niczego nie udostępnił. Pierwszy udostępniony trening pojawi się tutaj.')} /></div>;

  return feed.map((w) => {
    const partial = !fullView(w, me.id);
    // „post z ćwiczeniem”: trening nieudostępniony, ale z ćwiczeniami udostępnionymi przez ⋯.
    // Pokazujemy od razu całe ćwiczenie (serie, notatka), z reakcjami i komentarzami, bez wchodzenia.
    const exercisePost = partial || (w.user_id === me.id && w.visibility === 'private');
    const vis = visibleExercises(w, me.id).filter((we) => !exercisePost || we.shared_to_crew);
    // trenowane partie, od największej liczby serii roboczych
    const setsBy = {};
    for (const we of vis) {
      const g = we.exercises?.muscle_group;
      if (!g) continue;
      setsBy[g] = (setsBy[g] || 0) + (we.sets || []).filter((x) => !x.is_warmup).length;
    }
    const nSets = vis.reduce((n, we) => n + (we.sets || []).filter((x) => !x.is_warmup).length, 0);
    const groupsDone = Object.keys(setsBy).sort((a, b) => setsBy[b] - setsBy[a]).map(group);
    const visIds = new Set(vis.map((we) => we.exercise_id));
    const prs = (prsByWorkout[w.id] || []).filter((s) => visIds.has(s.exercise_id));
    const cProps = { comments, setComments, ownerId: w.user_id, me, names, limit: 2 };

    const head = (
      <div className="row between">
        {w.user_id === me.id ? (
          <span className="feed-who">
            <Avatar profile={profilesById[w.user_id]} size={40} />
            <span>
              <b>{t('Ty')}</b>
              <span className="mute small">{fmtDateTime(w.started_at)}</span>
            </span>
          </span>
        ) : (
          <button
            className="linklike feed-who"
            onClick={(e) => {
              e.stopPropagation();
              onPerson(w.user_id);
            }}
          >
            <Avatar profile={profilesById[w.user_id]} size={40} />
            <span>
              <b>{names[w.user_id] || '?'}</b>
              <span className="mute small">{fmtDateTime(w.started_at)}</span>
            </span>
          </button>
        )}
        {isNew(profilesById[w.user_id]) && <span className="new-pill">{t('Nowy w ekipie')}</span>}
      </div>
    );

    if (exercisePost) {
      return (
        <div className={`card ${w.user_id === me.id ? 'hot' : ''}`} key={w.id}>
          {head}
          <div className="mute small" style={{ marginTop: 'var(--sp-1)' }}>
            {vis.length === 1 ? t('udostępnione ćwiczenie') : t('udostępnione ćwiczenia ({n})', { n: vis.length })}
          </div>
          {vis.map((we) => {
            const pr = prs.find((s) => s.exercise_id === we.exercise_id);
            return (
              <div className="feed-ex" key={we.id}>
                <div className="row between">
                  <span className="ex-row-t"><ExThumb ex={we.exercises} size={32} /><b>{exName(we.exercises) || t('Ćwiczenie')}</b></span>
                  {pr && <span className="badge">{t('REKORD')}</span>}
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
          {/* układ jak w dużych aplikacjach: tytuł, opis na całą szerokość, statystyki w kolumnach, rekordy z pucharem */}
          <div className="feed-title">{w.name || groupsDone.join(', ')}</div>
          {w.note && <div className="feed-text">{w.note}</div>}
          <div className="feed-grid">
            {[
              w.duration_min ? [w.duration_min, 'min'] : null,
              [vis.length, tp(vis.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')],
              [nSets, tp(nSets, 'seria', 'serie', 'serii')],
              [fmt(visibleVolume(w, me.id), 0), t('kg objętości')],
            ]
              .filter(Boolean)
              .map(([n, u], k) => (
                <span key={k}>
                  <b>{n}</b>
                  {u}
                </span>
              ))}
          </div>
          {(w.name || w.visibility === 'selected') && (
            <div className="mute small" style={{ marginBottom: 'var(--sp-4)' }}>
              {[w.name && groupsDone.join(', '), w.visibility === 'selected' && t('dla wybranych')].filter(Boolean).join('\u00A0· ')}
            </div>
          )}
          {prs.length > 0 && (
            <div className="feed-prs">
              {prs.map((s, i) => (
                <div key={i} className="feed-pr">
                  <Icon name="trophy" size={16} />
                  <span>
                    {exName(s)} <b>{setText(s.best.w, s.best.r, s, t)}</b>
                    <span className="mute">{rpeLabel(s.best.rpe, me.effortMode)}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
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
  const { t, tp } = useI18n();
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
  const label = `${start.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' })} – ${addDays(start, 6).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' })}`;

  const Row = ({ i, p, right }) => (
    <button className={`list-item ${p.id === me.id ? 'picked' : ''}`} onClick={() => onPerson(p.id)}>
      <span className="row">
        <span className="rank-num small-rank">{i + 1}</span>
        <Avatar profile={p} size={32} />
        {p.id === me.id ? t('Ty') : p.name}
      </span>
      <span className="mute small li-val">{right}</span>
    </button>
  );

  return (
    <>
      <div className="row between" style={{ marginBottom: 'var(--sp-3)' }}>
        <button className="btn small" onClick={() => setBack(back + 1)} aria-label={t('Poprzedni tydzień')}>
          <Chevron dir="left" />
        </button>
        <div className="week-nav">
          <b>{back === 0 ? t('Ten tydzień') : back === 1 ? t('Poprzedni tydzień') : label}</b>
          {back < 2 && <span className="mute small">{label}</span>}
        </div>
        <button className="btn small" onClick={() => setBack(back - 1)} disabled={back === 0} aria-label={t('Następny tydzień')}>
          <Chevron />
        </button>
      </div>
      <div className="section-title">{t('Najwięcej treningów')}</div>
      {byCount.length === 0 && <p className="mute">{t('W tym tygodniu jeszcze nikt nie trenował.')}</p>}
      {byCount.map((r, i) => (
        <Row key={r.p.id} i={i} p={r.p} right={`${r.count} ${tp(r.count, 'trening', 'treningi', 'treningów')}`} />
      ))}

      <div className="section-title">{t('Największa objętość')}</div>
      {byVolume.length === 0 && <Empty icon="lift" small text={t('Brak serii roboczych w tym tygodniu.')} />}
      {byVolume.map((r, i) => (
        <Row
          key={r.p.id}
          i={i}
          p={r.p}
          right={anyWomen && r.fair !== r.volume ? t('{a} pkt ({b} kg)', { a: fmt(r.fair, 0), b: fmt(r.volume, 0) }) : `${fmt(r.volume, 0)}\u00A0kg`}
        />
      ))}
      {anyWomen && (
        <p className="mute small">{t('Objętość kobiet jest mnożona przez współczynnik zależny od partii mięśni, żeby ranking był uczciwy.')}</p>
      )}

      <div className="section-title">{t('Serie tygodni')}</div>
      <p className="mute small" style={{ marginTop: 0 }}>
        {t('Ile tygodni z rzędu ktoś zrobił choć jeden trening. Bieżący tydzień jeszcze trwa, więc nie przerywa serii.')}
      </p>
      {streaks.length === 0 && <Empty icon="cal" small text={t('Nikt jeszcze nie ma serii.')} />}
      {streaks.map((r, i) => (
        <Row key={r.p.id} i={i} p={r.p} right={<><Icon name="fire" size={14} /> {t('{n} tyg.', { n: r.n })}</>} />
      ))}
    </>
  );
}

// ---------- kalendarz ekipy ----------
function CrewCalendar({ data, me, names, onOpen }) {
  const { t } = useI18n();
  const [day, setDay] = useState(null);
  return (
    <>
      <Calendar workouts={data.workouts} profiles={data.profiles} me={me} onDay={(d, list) => setDay({ d, list })} />
      <p className="mute small">{t('Litery to inicjały osób, które trenowały danego dnia. Kliknij dzień, żeby zobaczyć treningi.')}</p>
      {day && <DayList day={day.d} list={day.list} names={names} me={me} onOpen={onOpen} onClose={() => setDay(null)} />}
    </>
  );
}

// ---------- ja kontra znajomy ----------
function Versus({ data, me }) {
  const { t } = useI18n();
  const others = data.profiles.filter((p) => p.id !== me.id);
  const [uid, setUid] = useState(others[0]?.id || '');
  const [ex, setEx] = useState('');
  const sess = useMemo(() => sessions(data.workouts), [data]);

  if (!others.length) return <p className="mute">{t('Nie ma jeszcze z kim się porównać.')}</p>;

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
        {t('Z kim się porównujesz')}
        <Select value={uid} onChange={setUid} label={t('Z kim się porównujesz')} options={others.map((p) => ({ value: p.id, label: p.name }))} />
      </div>

      {common.length === 0 ? (
        <p className="mute">{t('Nie macie jeszcze wspólnego ćwiczenia. Porównanie pojawi się, gdy oboje zrobicie to samo ćwiczenie.')}</p>
      ) : (
        <>
          <div className="field">
            {t('Ćwiczenie')}
            <Select value={cur} onChange={setEx} label={t('Ćwiczenie')} options={common} />
          </div>
          <p className="mute small" style={{ marginTop: 0 }}>
            {t('Szacowany max na jedno powtórzenie (z uwzględnieniem RPE/RIR).')}
          </p>
          <div className="vs-grid">
            {[
              [me.id, t('Ty')],
              [uid, other?.name || '?'],
            ].map(([u, label]) => (
              <div className="card" key={u}>
                <div className="row between">
                  <b>{label}</b>
                  <span className="stat small-stat">{fmt(best(u), 1)}</span>
                </div>
                <div className="mute small" style={{ marginBottom: 'var(--sp-2)' }}>
                  {t('najlepszy wynik, kg')}
                  {mixed && ` · ${t('{n} pkt z wyrównaniem płci', { n: fmt(fair(u, u === me.id ? meP : other), 1) })}`}
                </div>
                <Chart pts={pts(u)} small />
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
  const { t } = useI18n();
  const [per, setPer] = useState('week'); // week = krótkie (większa szansa na wygraną), month = długie
  const ch = per === 'week' ? weekChallenge() : monthChallenge();
  const table = challengeTable(data.workouts, data.profiles, ch);
  const daysLeft = Math.max(0, Math.ceil((ch.end - Date.now()) / 86400000));
  const anyone = table.some((r) => r.score > 0);

  return (
    <>
      <div className="seg" role="tablist" aria-label={t('Okres')}>
        {[['week', 'Tygodniowe'], ['month', 'Miesięczne']].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={per === k} className={per === k ? 'on' : ''} onClick={() => setPer(k)}>
            {t(label)}
          </button>
        ))}
      </div>
      <div className="card hot">
        <div className="mute small cap-first">
          {per === 'week'
            ? `${fmtDate(ch.start)} – ${fmtDate(new Date(ch.end.getTime() - 1))}`
            : ch.start.toLocaleDateString(getLocale(), { month: 'long', year: 'numeric' })}
        </div>
        <h3>{t(ch.title)}</h3>
        <div className="mute small" style={{ marginTop: 'var(--sp-2)' }}>
          {daysLeft <= 1 ? t('Ostatni dzień') : t('Zostało {n} dni (z dzisiejszym)', { n: daysLeft })} · {t('serie rozgrzewkowe się nie liczą')}
        </div>
      </div>

      {!anyone && <p className="mute">{t('Jeszcze nikt nie ma punktów. Zacznij pierwszy.')}</p>}
      {table.map((r, i) => (
        <button key={r.p.id} className={`list-item ${r.p.id === me.id ? 'picked' : ''}`} onClick={() => onPerson(r.p.id)}>
          <span className="row">
            <span className="rank-num small-rank">{r.score > 0 ? i + 1 : '–'}</span>
            <Avatar profile={r.p} size={32} />
            {r.p.id === me.id ? t('Ty') : r.p.name}
          </span>
          <span className="mute small li-val">
            {fmt(r.score, ch.digits ?? 0)} {t(ch.unit)}
          </span>
        </button>
      ))}
      {['volume', 'reps', 'e1rmGain', 'maxBench'].includes(ch.metric) && data.profiles.some((p) => p.sex === 'k') && (
        <p className="mute small">{t('Wyniki kobiet liczone z mnożnikiem płci zależnym od partii mięśni.')}</p>
      )}
      <p className="mute small">{per === 'week' ? t('Wyzwanie tygodnia zmienia się automatycznie w każdy poniedziałek.') : t('Wyzwanie zmienia się automatycznie z początkiem każdego miesiąca.')}</p>
    </>
  );
}

// nowa osoba w ekipie (konto do 14 dni): znaczek w feedzie, żeby reszta dawała jej reakcje
function isNew(p) {
  return Boolean(p?.created_at) && Date.now() - new Date(p.created_at).getTime() < 14 * 864e5;
}
