import { Showcase } from './Trophies';
import { useEffect, useMemo, useState } from 'react';
import Lightbox from './Lightbox';
import { supabase } from './supabase';
import { createPortal } from 'react-dom';
import { fmt, fmtDateLong, fmtDateTime, rpeLabel, setText, getLocale , cardioText } from './lib';
import Avatar from './Avatar';
import { REACTIONS, canSee, fullView, visibleExercises, visibleVolume, toggleReaction, dayKey, weekStreak, addDays, fetchComments, addComment, deleteComment, photoUrls, uploadPhoto } from './socialData';
import { fitJpeg } from './Avatar';
import { confirmDialog } from './Confirm';
import { useI18n } from './i18n';
import ExThumb from './ExThumb.jsx';
import { shakeLast } from './shake';
import Chevron from './Chevron';
import Empty from './Empty';
import Icon from './Icon';

// ---------- reakcje (ogień, mięsień) ----------
export function Reactions({ reactions, setReactions, workoutId, weId = null, me, compact = false }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState(null); // lista „kto zareagował” (jak w Messengerze)
  const [whoTab, setWhoTab] = useState('all');
  const here = reactions.filter((r) => r.workout_id === workoutId && (r.workout_exercise_id || null) === weId);

  async function openWho() {
    const ids = [...new Set(here.map((x) => x.user_id))];
    const { data } = await supabase.from('profiles').select('id,name,avatar_url').in('id', ids);
    setWhoTab('all');
    setWho(Object.fromEntries((data || []).map((p) => [p.id, p])));
  }

  // od razu na ekranie (optimistic update), zapis w tle; przy błędzie wraca jak było
  async function toggle(kind) {
    if (busy) return;
    setBusy(true);
    const before = reactions;
    const mine = before.find((r) => r.workout_id === workoutId && (r.workout_exercise_id || null) === weId && r.user_id === me.id && r.kind === kind);
    setReactions(mine ? before.filter((r) => r !== mine) : [...before, { id: `tmp-${Date.now()}`, workout_id: workoutId, workout_exercise_id: weId, user_id: me.id, kind }]);
    navigator.vibrate?.(8);
    const next = await toggleReaction(before, { workoutId, weId, meId: me.id, kind });
    if (next === before) {
      setReactions(before);
      shakeLast();
    } else setReactions(next);
    setBusy(false);
  }

  return (
    <div className={`reacts ${compact ? 'compact' : ''}`} onClick={(e) => e.stopPropagation()}>
      {REACTIONS.map((r) => {
        const n = here.filter((x) => x.kind === r.kind).length;
        const mine = here.some((x) => x.kind === r.kind && x.user_id === me.id);
        return (
          <button
            key={r.kind}
            className={`react ${mine ? 'on' : ''}`}
            onClick={() => toggle(r.kind)}
            aria-label={`${t(r.label)}${mine ? t(', kliknij by cofnąć') : ''}`}
            aria-pressed={mine}
          >
            <Icon name={r.icon} size={20} />
            {n > 0 && <b>{n}</b>}
          </button>
        );
      })}
      {here.length > 0 && (
        <button className="react-who" onClick={openWho} aria-label={t('Kto zareagował')}>
          {t('Kto?')}
        </button>
      )}
      {who && createPortal(
        <div className="modal react-sheet" role="dialog" aria-modal="true" onClick={() => setWho(null)}>
          <div className="react-panel" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ marginBottom: 'var(--sp-4)' }}>
              <b>{t('Reakcje')}</b>
              <button className="btn small" onClick={() => setWho(null)}>
                {t('Zamknij')}
              </button>
            </div>
            <div className="seg">
              {[['all', `${t('Wszystkie')} ${here.length}`], ...REACTIONS.filter((r) => here.some((x) => x.kind === r.kind)).map((r) => [r.kind, <><Icon name={r.icon} size={16} /> {here.filter((x) => x.kind === r.kind).length}</>])].map(([k, l]) => (
                <button key={k} className={whoTab === k ? 'on' : ''} onClick={() => setWhoTab(k)}>
                  {l}
                </button>
              ))}
            </div>
            {(() => {
              // jedna osoba = jeden wiersz, jej reakcje obok siebie
              const by = {};
              for (const x of here) if (whoTab === 'all' || x.kind === whoTab) (by[x.user_id] ||= []).push(x.kind);
              return Object.entries(by).map(([uid, kinds]) => (
                <div className="react-person" key={uid}>
                  <span className="who">
                    <Avatar profile={who[uid]} size={32} />
                    {uid === me.id ? t('Ty') : who[uid]?.name || '?'}
                  </span>
                  <span className="row" style={{ gap: 'var(--sp-2)' }}>{REACTIONS.filter((r) => kinds.includes(r.kind)).map((r) => <Icon key={r.kind} name={r.icon} size={20} />)}</span>
                </div>
              ));
            })()}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// ---------- zdjęcie z prywatnego koszyka (link ważny godzinę) ----------
export function Photo({ path, className = '' }) {
  const { t } = useI18n();
  const [url, setUrl] = useState(null);
  const [big, setBig] = useState(false);
  useEffect(() => {
    let alive = true;
    photoUrls([path]).then((m) => alive && setUrl(m[path] || null));
    return () => {
      alive = false;
    };
  }, [path]);
  if (!path) return null;
  return url ? (
    <>
    {big && <Lightbox src={url} onClose={() => setBig(false)} />}
    <img
      className={`post-photo blurup ${className}`}
      src={url}
      alt={t('Zdjęcie')}
      loading="lazy"
      onClick={(e) => {
        e.stopPropagation();
        setBig(true);
      }}
    />
    </>
  ) : (
    <div className={`post-photo ph ${className}`} />
  );
}

// ---------- komentarze ----------
// comments/setComments: wspólna lista (wszystkie komentarze z feedu albo z jednego treningu)
export function Comments({ comments, setComments, workoutId, weId = null, ownerId, me, names, limit = 0 }) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [all, setAll] = useState(false);
  const here = comments.filter((c) => c.workout_id === workoutId && (c.workout_exercise_id || null) === weId);
  const shown = limit && !all ? here.slice(-limit) : here;

  async function send(e, photoPath = null) {
    e?.preventDefault?.();
    if (busy) return;
    if (!text.trim() && !photoPath) {
      shakeLast();
      return setErr(t('Wpisz komentarz.'));
    }
    setBusy(true);
    setErr('');
    // komentarz pojawia się od razu (wyszarzony, dopóki się nie zapisze); przy błędzie znika, tekst wraca do pola
    const body = text;
    const tmp = { id: `tmp-${Date.now()}`, workout_id: workoutId, workout_exercise_id: weId, user_id: me.id, body: body.trim(), photo_path: photoPath, pending: true };
    setComments((cs) => [...cs, tmp]);
    setText('');
    const { data, error } = await addComment({ workoutId, weId, meId: me.id, body, photoPath });
    setBusy(false);
    if (error) {
      setComments((cs) => cs.filter((c) => c.id !== tmp.id));
      setText(body);
      shakeLast();
      return setErr(t('Nie udało się dodać komentarza.'));
    }
    setComments((cs) => cs.map((c) => (c.id === tmp.id ? data : c)));
  }

  // odpowiedź zdjęciem: wgraj do c/<trening>/<ja>/, potem komentarz z tym zdjęciem (i tekstem, jeśli wpisany)
  async function sendPhoto(file) {
    if (!file || busy) return;
    setBusy(true);
    setErr('');
    try {
      const blob = await fitJpeg(file);
      const path = `c/${workoutId}/${me.id}/${Date.now()}.jpg`;
      if (await uploadPhoto(path, blob)) throw new Error();
      setBusy(false);
      await send(null, path);
    } catch {
      setBusy(false);
      setErr(t('Nie udało się dodać zdjęcia.'));
    }
  }

  async function remove(c) {
    if (!(await confirmDialog(t('Usunąć komentarz?'), { ok: t('Usuń'), danger: true }))) return;
    // znika od razu; gdyby usunięcie się nie udało, wraca na swoje miejsce
    setComments((cs) => cs.filter((x) => x.id !== c.id));
    if (await deleteComment(c.id)) setComments((cs) => [...cs, c].sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || ''))));
  }

  return (
    <div className="comments" onClick={(e) => e.stopPropagation()}>
      {limit > 0 && here.length > limit && !all && (
        <button className="linklike small mute-link" onClick={() => setAll(true)}>
          {t('Pokaż wszystkie komentarze ({n})', { n: here.length })}
        </button>
      )}
      {shown.map((c) => (
        <div className={`comment ${c.pending ? 'pending' : ''}`} key={c.id}>
          <span style={{ minWidth: 0 }}>
            <b>{c.user_id === me.id ? t('Ty') : names[c.user_id] || '?'}</b> {c.body}
            {c.photo_path && <Photo path={c.photo_path} className="in-comment" />}
          </span>
          {!c.pending && (c.user_id === me.id || ownerId === me.id) && (
            <button className="x small-x" onClick={() => remove(c)} aria-label={t('Usuń komentarz')}>
              ×
            </button>
          )}
        </div>
      ))}
      <form className="comment-form" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('Dodaj komentarz…')}
          maxLength={500}
          aria-label={t('Treść komentarza')}
        />
        <label className="cf-cam" aria-label={t('Odpowiedz zdjęciem')} title={t('Odpowiedz zdjęciem')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.4-2h5.8l1.4 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              sendPhoto(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        <button className="btn small primary" disabled={busy}>
          {busy ? '…' : t('Wyślij')}
        </button>
      </form>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

// ---------- serie ćwiczenia (używane w szczegółach i w feedzie) ----------
export function ExerciseSets({ we, me }) {
  const { t } = useI18n();
  return (
    <>
      {we.note && <p className="note-view">{we.note}</p>}
      {we.photo_path && <Photo path={we.photo_path} />}
      {[...(we.sets || [])]
        .sort((a, b) => a.set_number - b.set_number)
        .map((s, i) => (
          <div className="detail-set" key={i}>
            <span className={`setnum-mini ${s.is_warmup ? 'warm' : ''}`}>{s.is_warmup ? t('R') : s.set_number}</span>
            <span>
              {s.duration_sec != null ? (
                cardioText(s)
              ) : (
                <>
                  {setText(s.weight_kg, s.reps, we.exercises, t)}
                  <span className="mute">{rpeLabel(s.rpe, me.effortMode)}</span>
                </>
              )}
            </span>
          </div>
        ))}
    </>
  );
}

// ---------- szczegóły treningu ----------
export function WorkoutDetail({ w, names, me, reactions, setReactions, onClose, onPerson }) {
  const { t, tp, exName } = useI18n();
  const [comments, setComments] = useState([]);
  useEffect(() => {
    fetchComments(w.id).then(setComments);
  }, [w.id]);
  const who = w.user_id === me.id ? t('Ty') : names[w.user_id] || '?';
  const exercises = visibleExercises(w, me.id);
  const partial = !fullView(w, me.id);
  const sets = exercises.reduce((a, we) => a + (we.sets || []).filter((s) => !s.is_warmup).length, 0);

  return (
    <div className="modal">
      <div className="modal-head">
        <span>{t('Trening')}</span>
        <button className="btn small" onClick={onClose}>
          {t('Zamknij')}
        </button>
      </div>
      <div className="modal-body">
        <div className="card">
          <div className="row between">
            {onPerson && w.user_id !== me.id ? (
              <button className="linklike" onClick={() => onPerson(w.user_id)}>
                <b>{who}</b>
              </button>
            ) : (
              <b>{who}</b>
            )}
            <span className="mute small">{fmtDateTime(w.started_at)}</span>
          </div>
          {w.name && !partial && <div className="wo-title">{w.name}</div>}
          {w.note && !partial && <p className="wo-desc">{w.note}</p>}
          <div className="detail-stats">
            <div>
              <div className="stat">{w.duration_min ? `${w.duration_min}` : '–'}</div>
              <div className="mute small">min</div>
            </div>
            <div>
              <div className="stat">{exercises.length}</div>
              <div className="mute small">{tp(exercises.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}</div>
            </div>
            <div>
              <div className="stat">{sets}</div>
              <div className="mute small">{tp(sets, 'seria', 'serie', 'serii')}</div>
            </div>
            <div>
              <div className="stat">{fmt(visibleVolume(w, me.id), 0)}</div>
              <div className="mute small">{t('kg objętości')}</div>
            </div>
          </div>
          {!partial && w.photo_path && <Photo path={w.photo_path} />}
          {partial && <div className="mute small">{t('Udostępnione wybrane ćwiczenia z treningu')}</div>}
          {!partial && w.visibility === 'selected' && <div className="mute small">{t('Udostępniony wybranym osobom')}</div>}
          {w.user_id === me.id && w.visibility === 'private' && (
            <div className="mute small">{t('Trening nieudostępniony')}{exercises.some((we) => we.shared_to_crew) ? ` ${t('(część ćwiczeń udostępniona)')}` : ''}</div>
          )}
          <Reactions reactions={reactions} setReactions={setReactions} workoutId={w.id} me={me} />
          {!partial && (
            <Comments comments={comments} setComments={setComments} workoutId={w.id} ownerId={w.user_id} me={me} names={names} />
          )}
        </div>

        {exercises.map((we) => (
          <div className="card" key={we.id}>
            <div className="row between">
              <span className="ex-row-t"><ExThumb ex={we.exercises} size={32} /><b>{exName(we.exercises) || t('Ćwiczenie')}</b></span>
              <Reactions reactions={reactions} setReactions={setReactions} workoutId={w.id} weId={we.id} me={me} compact />
            </div>
            <ExerciseSets we={we} me={me} />
            {(partial || we.shared_to_crew) && (
            <Comments
              comments={comments}
              setComments={setComments}
              workoutId={w.id}
              weId={we.id}
              ownerId={w.user_id}
              me={me}
              names={names}
            />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- kalendarz miesiąca ----------
// Pokazuje, kto trenował w które dni (liczy wszystkie treningi).
// onDay(dzień, treningi tego dnia) po kliknięciu w dzień.
export function Calendar({ workouts, profiles, me, onlyUser = null, onDay, compact = false, onYears }) {
  const { t } = useI18n();
  const [offset, setOffset] = useState(0);
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const first = new Date(month);
  first.setDate(1 - ((month.getDay() + 6) % 7)); // poniedziałek przed 1. dniem miesiąca

  const byDay = useMemo(() => {
    const m = {};
    for (const w of workouts) {
      if (onlyUser && w.user_id !== onlyUser) continue;
      (m[dayKey(w.started_at)] ||= []).push(w);
    }
    return m;
  }, [workouts, onlyUser]);

  // dwie litery, żeby odróżnić np. „Ku” i „Ka”; przy powtórce dokładamy kolejną literę
  const initials = {};
  const used = new Set();
  for (const p of profiles) {
    const name = (p.name || '?').trim() || '?';
    let len = Math.min(2, name.length);
    let ini = name.slice(0, len);
    while (used.has(ini.toLowerCase()) && len < name.length) ini = name.slice(0, ++len);
    used.add(ini.toLowerCase());
    initials[p.id] = ini.charAt(0).toUpperCase() + ini.slice(1).toLowerCase();
  }
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const lastRowNeeded = days.slice(35).some((d) => d.getMonth() === month.getMonth());
  const shown = lastRowNeeded ? days : days.slice(0, 35);
  const today = dayKey(now);

  return (
    <div className={`card cal ${compact ? 'compact' : ''}`}>
      <div className="row between" style={{ marginBottom: 'var(--sp-4)' }}>
        <button className="btn small" onClick={() => setOffset(offset - 1)} aria-label={t('Poprzedni miesiąc')}>
          <Chevron dir="left" />
        </button>
        <b style={{ textTransform: 'capitalize' }}>
          {month.toLocaleDateString(getLocale(), { month: 'long', year: 'numeric' })}
          {onYears && (
            <button className="link-btn cal-years" onClick={onYears}>
              {t('Lata')}
            </button>
          )}
        </b>
        <button className="btn small" onClick={() => setOffset(offset + 1)} disabled={offset >= 0} aria-label={t('Następny miesiąc')}>
          <Chevron />
        </button>
      </div>
      <div className="cal-grid">
        {['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'].map((d) => (
          <div key={d} className="cal-head">
            {t(d)}
          </div>
        ))}
        {shown.map((d) => {
          const k = dayKey(d);
          const list = byDay[k] || [];
          const users = [...new Set(list.map((w) => w.user_id))];
          const inMonth = d.getMonth() === month.getMonth();
          return (
            <button
              key={k}
              className={`cal-day ${inMonth ? '' : 'out'} ${k === today ? 'today' : ''} ${list.length ? 'has' : ''}`}
              onClick={() => list.length && onDay && onDay(d, list)}
              disabled={!list.length}
              aria-label={`${d.getDate()}: ${list.length ? t('{n} os.', { n: users.length }) : t('brak treningów')}`}
            >
              <span className="cal-num">{d.getDate()}</span>
              <span className="cal-dots">
                {onlyUser
                  ? list.length > 0 && <i className="dot me" />
                  : users.slice(0, 4).map((u) => (
                      <i key={u} className={`ini ${u === me.id ? 'me' : ''}`}>
                        {initials[u] || '?'}
                      </i>
                    ))}
                {!onlyUser && users.length > 4 && <i className="ini">+</i>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// lista treningów z wybranego dnia (po kliknięciu w kalendarz)
export function DayList({ day, list, names, me, onOpen, onClose }) {
  const { t } = useI18n();
  return (
    <div className="card">
      <div className="row between">
        <b>{fmtDateLong(day.toISOString())}</b>
        <button className="x" onClick={onClose} aria-label={t('Zamknij')}>
          ×
        </button>
      </div>
      {list.map((w) => {
        const visible = canSee(w, me.id);
        return (
          <button className="list-item" key={w.id} onClick={() => visible && onOpen(w)} disabled={!visible}>
            <span>{w.user_id === me.id ? t('Ty') : names[w.user_id] || '?'}</span>
            <span className="mute small">
              {visible ? (
                <>
                  {t('{n} ćw. · {d} min', { n: (w.workout_exercises || []).length, d: w.duration_min || '–' })} <Chevron />
                </>
              ) : (
                t('nieudostępniony')
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- profil osoby z ekipy ----------
export function PersonView({ userId, workouts, profiles, me, reactions, setReactions, onClose }) {
  const [zoomAv, setZoomAv] = useState(false);
  const { t } = useI18n();
  const [open, setOpen] = useState(null);
  const [day, setDay] = useState(null);
  const names = Object.fromEntries(profiles.map((p) => [p.id, p.name]));
  const p = profiles.find((x) => x.id === userId);
  const theirs = workouts.filter((w) => w.user_id === userId);
  const visible = [...theirs].reverse().filter((w) => canSee(w, me.id));
  const streak = weekStreak(workouts, userId);
  const monthCount = theirs.filter((w) => new Date(w.started_at) >= new Date(new Date().getFullYear(), new Date().getMonth(), 1)).length;

  if (open) {
    return (
      <WorkoutDetail w={open} names={names} me={me} reactions={reactions} setReactions={setReactions} onClose={() => setOpen(null)} />
    );
  }

  return (
    <div className="modal">
      <div className="modal-head">
        <span className="who">
          {p?.avatar_url ? (
            <button className="av-btn" onClick={() => setZoomAv(true)} aria-label={t('Powiększ zdjęcie')}>
              <Avatar profile={p} size={40} />
            </button>
          ) : (
            <Avatar profile={p} size={40} />
          )}
          {zoomAv && <Lightbox src={p.avatar_url} round onClose={() => setZoomAv(false)} />}
          {userId === me.id ? t('Ty') : p?.name || '?'}
        </span>
        <button className="btn small" onClick={onClose}>
          {t('Zamknij')}
        </button>
      </div>
      <div className="modal-body">
        <div className="card detail-stats">
          <div>
            <div className="stat">{streak}</div>
            <div className="mute small">{t('tyg. z rzędu')}</div>
          </div>
          <div>
            <div className="stat">{monthCount}</div>
            <div className="mute small">{t('treningów w tym mies.')}</div>
          </div>
          <div>
            <div className="stat">{theirs.length}</div>
            <div className="mute small">{t('wszystkich')}</div>
          </div>
        </div>

        {(p?.badge_showcase || []).length > 0 && (
          <div className="card center-text">
            <Showcase items={p.badge_showcase} />
          </div>
        )}

        <Calendar workouts={workouts} profiles={profiles} me={me} onlyUser={userId} onDay={(d, list) => setDay({ d, list })} />
        {day && <DayList day={day.d} list={day.list} names={names} me={me} onOpen={setOpen} onClose={() => setDay(null)} />}

        <div className="section-title">{t('Treningi')}</div>
        {visible.length === 0 && <Empty icon="people" text={t('Brak udostępnionych treningów.')} />}
        {visible.slice(0, 20).map((w) => (
          <button className="list-item" key={w.id} onClick={() => setOpen(w)}>
            <span>
              {fmtDateLong(w.started_at)}
              <span className="mute small"> · {t('{n} ćw.', { n: (w.workout_exercises || []).length })}</span>
            </span>
            <span className="mute small">
              {fmt(visibleVolume(w, me.id), 0)}&nbsp;kg <Chevron />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- udostępnianie treningu (pole nad „Zakończ trening”) ----------
// Bez odhaczenia trening nie jest udostępniany. Odhaczenie: cała ekipa albo wybrane osoby (z wyszukiwarką).
export function ShareBox({ profiles, me, value, onChange, photo, onPhoto, onDropPhoto, note, onNote, crews = [] }) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  // zwinięcie pola na czas treningu (pamiętane na tym urządzeniu)
  const [folded, setFolded] = useState(() => {
    try {
      return localStorage.getItem('silownia_share_folded') === '1';
    } catch {
      return false;
    }
  });
  const fold = (v) => {
    setFolded(v);
    try {
      localStorage.setItem('silownia_share_folded', v ? '1' : '0');
    } catch {
      /* brak localStorage nie psuje działania */
    }
  };
  const { on, visibility, users } = value;
  // kilka ekip: wybór, którym udostępnić (każda może mieć własny opis); osoby do wyboru tylko z tych ekip
  const picked = crews.length > 1 ? (value.crews || []).filter((id) => crews.some((c) => c.id === id)) : crews.map((c) => c.id);
  // „Wybrane osoby”: ludzie ze wszystkich moich ekip
  const others = profiles.filter((p) => p.id !== me.id && (crews.length === 0 || crews.some((c) => c.members.includes(p.id))));
  // kilka ekip i „Cała ekipa”: opis wpisuje się pod każdą zaznaczoną ekipą zamiast u góry
  const perCrew = crews.length > 1 && visibility === 'crew';
  const toggleCrew = (id) => onChange({ ...value, crews: picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id] });
  const set = (patch) => onChange({ ...value, ...patch });
  const toggleUser = (id) => set({ users: users.includes(id) ? users.filter((u) => u !== id) : [...users, id] });
  const found = others.filter((p) => (p.name || '').toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className={`card share-box ${on ? 'hot' : ''} ${folded ? 'folded' : ''}`}>
      <div className="share-head">
        <label className="check-row">
          <input type="checkbox" checked={on} onChange={(e) => set({ on: e.target.checked })} />
          <span>
            <b>{t('Udostępnij trening')}</b>
            <span className="mute small"> · {on ? t('pojawi się w feedzie Ekipy') : t('tylko dla Ciebie')}</span>
          </span>
        </label>
        <button
          type="button"
          className="share-fold"
          onClick={() => fold(!folded)}
          aria-expanded={!folded}
          aria-label={folded ? t('Rozwiń udostępnianie treningu') : t('Zwiń udostępnianie treningu')}
        >
          <Chevron dir={folded ? 'down' : 'up'} />
        </button>
      </div>

      {!folded && on && (onNote || onPhoto) && (
        <div className="share-desc">
          {onNote && !perCrew && (
            <textarea
              className="wo-desc-input"
              rows={1}
              maxLength={500}
              value={note || ''}
              onChange={(e) => onNote(e.target.value)}
              placeholder={t('Opis dla ekipy (opcjonalnie)')}
              aria-label={t('Opis treningu')}
            />
          )}
          {onPhoto && !photo && (
            <label className="share-cam" aria-label={t('Dodaj zdjęcie do treningu')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  onPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>
      )}
      {!folded && on && onPhoto && photo && (
        <div className="photo-row">
          <div className="photo-pending">
            {photo === 'saved' ? <span className="mute small">{t('zdjęcie dodane wcześniej')}</span> : <img src={photo} alt="" />}
            <button className="x" onClick={onDropPhoto} aria-label={t('Usuń zdjęcie treningu')}>
              ×
            </button>
          </div>
        </div>
      )}
      {!folded && on && (
        <div style={{ marginTop: 'var(--sp-5)' }}>
          <div className="tabs">
            <button className={`chip ${visibility === 'crew' ? 'on' : ''}`} onClick={() => set({ visibility: 'crew' })}>
              {t('Cała ekipa')}
            </button>
            <button className={`chip ${visibility === 'selected' ? 'on' : ''}`} onClick={() => set({ visibility: 'selected' })}>
              {t('Wybrane osoby')}{users.length ? ` (${users.length})` : ''}
            </button>
          </div>
          {/* kilka ekip: pod „Cała ekipa” lista ekip do zaznaczenia (jak lista osób); przy drugiej i kolejnej
              zaznaczonej ekipie można wpisać inny opis */}
          {visibility === 'crew' && crews.length > 1 && (
            <div className="crew-pick">
              {crews.map((c) => {
                const on2 = picked.includes(c.id);
                const first = picked.indexOf(c.id) === 0;
                return (
                  <div key={c.id} className={`crew-pick-row ${on2 ? 'picked' : ''}`}>
                    <button type="button" className="list-item" onClick={() => toggleCrew(c.id)} aria-pressed={on2}>
                      <span>{c.name}</span>
                      <span aria-hidden="true">{on2 ? '✓' : ''}</span>
                    </button>
                    {on2 && onNote && (
                      <textarea
                        className="wo-desc-input crew-pick-note"
                        rows={1}
                        maxLength={500}
                        value={first ? note || '' : value.notes?.[c.id] || ''}
                        onChange={(e) => (first ? onNote(e.target.value) : onChange({ ...value, notes: { ...(value.notes || {}), [c.id]: e.target.value } }))}
                        placeholder={t('Opis dla ekipy {n} (opcjonalnie)', { n: c.name })}
                        aria-label={t('Opis dla: {n}', { n: c.name })}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {visibility === 'selected' && (
            <>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Szukaj osoby…')} aria-label={t('Szukaj osoby')} />
              <div style={{ marginTop: 'var(--sp-4)' }}>
                {others.length === 0 && <p className="mute small">{t('Nikogo jeszcze nie ma w ekipie.')}</p>}
                {others.length > 0 && found.length === 0 && <p className="mute small">{t('Nikogo takiego nie ma.')}</p>}
                {found.map((p) => (
                  <button key={p.id} className={`list-item ${users.includes(p.id) ? 'picked' : ''}`} onClick={() => toggleUser(p.id)}>
                    <span>{p.name}</span>
                    <span aria-hidden="true">{users.includes(p.id) ? '✓' : ''}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {!folded && !on && (
        <p className="mute small" style={{ margin: 'var(--sp-3) 0 0' }}>
          {t('Pojedyncze ćwiczenie udostępnisz przez menu ⋯ przy ćwiczeniu. Rankingi i kalendarz liczą wszystkie treningi, także nieudostępnione.')}
        </p>
      )}
    </div>
  );
}

// Widok lat (jak „heatmapa”): każdy rok w 7 wierszach (pon–nd) × tygodnie, kwadrat = dzień, kolor = trening.
export function YearsGrid({ workouts, onlyUser, onClose }) {
  const { t } = useI18n();
  const days = new Set(workouts.filter((w) => !onlyUser || w.user_id === onlyUser).map((w) => dayKey(w.started_at)));
  const yearsAll = [...days].map((k) => Number(k.slice(0, 4)));
  const now = new Date();
  const from = yearsAll.length ? Math.min(...yearsAll) : now.getFullYear();
  const years = [];
  for (let y = now.getFullYear(); y >= from; y--) years.push(y);
  const months = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString(getLocale(), { month: 'short' }).replace('.', ''));
  return (
    <div className="modal">
      <div className="modal-head">
        <span>{t('Treningi w latach')}</span>
        <button className="btn small" onClick={onClose}>
          {t('Zamknij')}
        </button>
      </div>
      <div className="modal-body">
        {years.map((y) => {
          const jan1 = new Date(y, 0, 1);
          const start = addDays(jan1, -((jan1.getDay() + 6) % 7)); // poniedziałek przed 1 stycznia
          const cells = [];
          let count = 0;
          const end = new Date(y, 11, 31);
          for (let d = start; d <= end; d = addDays(d, 1)) {
            const k = dayKey(d);
            const inY = d.getFullYear() === y;
            const has = inY && days.has(k);
            if (has) count += 1;
            cells.push(<i key={k} className={`yg-cell ${inY ? '' : 'off'} ${has ? 'on' : ''}`} title={inY ? k : ''} />);
          }
          return (
            <div className="yg-year" key={y}>
              <div className="row between">
                <b className="yg-title">{y}</b>
                <span className="mute small">{t('{n} dni z treningiem', { n: count })}</span>
              </div>
              <div className="yg-months">
                {months.map((m) => (
                  <span key={m}>{m}</span>
                ))}
              </div>
              <div className="yg-grid">{cells}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
