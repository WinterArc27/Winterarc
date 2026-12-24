import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import Onboarding, { onboardKey } from './Onboarding';
import Auth from './screens/Auth';
import Home from './screens/Home';
import { WorkoutActionsContext } from './workoutActions';
const Workout = lazy(() => import('./screens/Workout'));
const Exercises = lazy(() => import('./screens/Exercises'));
const Results = lazy(() => import('./screens/Results'));
const Crew = lazy(() => import('./screens/Crew'));
const Profile = lazy(() => import('./screens/Profile'));
const Summary = lazy(() => import('./screens/Summary'));
// ekrany poza Startem ładują się osobno (szybszy start); po starcie dociągane w tle, więc zmiana zakładki jest natychmiastowa
const preload = () => {
  import('./screens/Workout');
  import('./screens/Exercises');
  import('./screens/Results');
  import('./screens/Crew');
  import('./screens/Profile');
  import('./screens/Summary');
  // dane do Wyników i Ekipy pobierane z wyprzedzeniem (zakładka otwiera się od razu)
  prefetchAll();
  fetchWeights();
  fetchCrews();
};
import { applyTheme } from './theme';
import { ConfirmHost, confirmDialog } from './Confirm';
import Avatar from './Avatar';
import ChallengePodium from './ChallengePodium';
import { weekStreak } from './socialData';
import { useI18n, readLang } from './i18n';
import Skeleton from './Skeleton';
import Empty from './Empty';
import ColorIcon from './Icon';
import { fetchAll as prefetchAll, fetchWeights } from './data';
import { fetchCrews } from './crews';

const DRAFT_KEY = 'silownia_draft_v1';

const ICONS = {
  start: <path d="M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10" />,
  wyniki: <path d="M5 20V11M12 20V4M19 20v-6" />,
  cwiczenia: <path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12" />,
  ekipa: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M16 5.2a3.2 3.2 0 010 5.6M18 14.4c1.8.8 3 2.6 3 5.6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
};

const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

// Stan treningu, który da się porównać (bez podpowiedzi, zwinięć itp.)
const snap = (d) =>
  JSON.stringify({
    name: (d.name || '').trim(),
    items: (d.items || []).map((it) => ({
      ex: it.exercise?.id,
      note: it.note || '',
      shared: Boolean(it.shared),
      uni: it.unilateral ?? null,
      photo: it.photo_path || '',
      sets: (it.sets || []).map((x) => [String(x.weight || ''), String(x.reps || ''), String(x.rpe ?? ''), Boolean(x.warm)]),
    })),
  });

// Trening „nietknięty”: nowy bez ćwiczeń i nazwy albo edycja bez żadnej zmiany.
// Taki znika sam po przejściu do innej zakładki albo po zamknięciu aplikacji.
const isPristine = (d) => {
  if (!d) return false;
  if (d.editingId) return d.orig !== undefined && snap(d) === d.orig;
  return !(d.items || []).length && !(d.name || '').trim();
};

const loadDraft = () => {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (isPristine(d)) {
      localStorage.removeItem(DRAFT_KEY);
      return null;
    }
    return d;
  } catch {
    return null;
  }
};

const TITLES = {
  start: 'Start',
  wyniki: 'Wyniki',
  trening: 'Trening',
  cwiczenia: 'Ćwiczenia',
  ekipa: 'Ekipa',
  profil: 'Profil',
};

// Zdjęcia tła: wrzuć pliki do public/bg/ (start.jpg, wyniki.jpg, trening.jpg) i ustaw BG_ON = true.
// Dopóki plików nie ma, tło nie jest pobierane (wcześniej każda zmiana zakładki kończyła się błędem 404).
const BG_ON = false;
const BG = {
  start: 'start',
  wyniki: 'wyniki',
  trening: 'trening',
  cwiczenia: 'trening',
  ekipa: 'wyniki',
  profil: 'start',
};

export default function App() {
  const [session, setSession] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [streak, setStreak] = useState(null); // tygodnie z rzędu z treningiem (płomyk na Start)
  const { t, setLang } = useI18n();
  const [crewNew, setCrewNew] = useState(false);
  const [onboardSeen, setOnboardSeen] = useState(false);
  // trening czekający na internet: po otwarciu aplikacji od razu ekran treningu (tam zapisze się sam)
  const [tab, setTabState] = useState(() => (loadDraft()?.pendingFinish ? 'trening' : 'start'));
  const [draft, setDraftState] = useState(loadDraft);
  const [summary, setSummary] = useState(null); // id zapisanego treningu do podsumowania
  // powrót po edycji treningu otwartej z progresu ćwiczenia: {g, name} = ekran tego ćwiczenia w Wynikach
  const [reopen, setReopen] = useState(null);
  const [summaryBack, setSummaryBack] = useState(null); // po podsumowaniu wróć do ekranu ćwiczenia

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadProfile = async (uid) => {
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).single();
    setProfile(data);
    // język z profilu, jeśli na tym urządzeniu nie wybrano go wcześniej
    if (data?.language && !readLang()) setLang(data.language, false);
  };

  useEffect(() => {
    if (session?.user) loadProfile(session.user.id);
    else setProfile(null);
  }, [session?.user?.id]);

  // po zalogowaniu, gdy telefon ma chwilę wolnego: dociągnij pozostałe ekrany w tle
  useEffect(() => {
    if (!session?.user) return;
    const id = setTimeout(preload, 1500);
    return () => clearTimeout(id);
  }, [session?.user?.id]);

  // motyw i kolor akcentu z profilu
  useEffect(() => {
    if (profile) applyTheme(profile.theme, profile.accent);
  }, [profile?.theme, profile?.accent]);

  const setDraft = (d) => {
    setDraftState(d);
    try {
      if (d) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* brak localStorage nie psuje działania */
    }
  };

  // wyjście z ekranu treningu: nietknięty trening znika
  // czerwona kropka przy Ekipie: nowy trening innej osoby albo komentarz od ostatniej wizyty w Ekipie
  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return;
    const key = 'silownia_crew_seen_' + uid;
    if (tab === 'ekipa') {
      try { localStorage.setItem(key, new Date().toISOString()); } catch {}
      setCrewNew(false);
      return;
    }
    let seen = null;
    try { seen = localStorage.getItem(key); } catch {}
    if (!seen) {
      try { localStorage.setItem(key, new Date().toISOString()); } catch {}
      return;
    }
    let off = false;
    const now = new Date().toISOString();
    Promise.all([
      supabase.from('workouts').select('id').neq('user_id', uid).neq('visibility', 'private').gt('started_at', seen).lte('started_at', now).limit(1),
      supabase.from('comments').select('id').neq('user_id', uid).gt('created_at', seen).limit(1),
    ]).then(([a, b]) => !off && setCrewNew(!!(a.data?.length || b.data?.length)));
    return () => { off = true; };
  }, [tab, session]);

  const setTab = (t) => {
    if (t !== 'trening' && draft && isPristine(draft)) setDraft(null);
    setTabState(t);
  };

  // seria tygodni: liczona na nowo przy wejściu na Start (np. po zapisaniu treningu)
  useEffect(() => {
    if (!session?.user?.id || tab !== 'start') return;
    supabase
      .from('workouts')
      .select('user_id,started_at')
      .eq('user_id', session.user.id)
      .order('started_at', { ascending: false })
      .limit(400)
      .then(({ data }) => setStreak(weekStreak(data || [], session.user.id)));
  }, [session?.user?.id, tab, summary]);

  const startWorkout = async (items = [], name = '', planId = null) => {
    if (draft && items.length && !(await confirmDialog(t('Masz trwający trening. Zastąpić go?'), { ok: t('Zastąp') }))) return;
    setDraft({ startedAt: Date.now(), items, name, planId });
    setTab('trening');
  };

  const editWorkout = async (d, back = null) => {
    if (draft && !(await confirmDialog(t('Masz trwający trening. Zastąpić go edycją zapisanego treningu?'), { ok: t('Zastąp') }))) return;
    setDraft({ ...d, orig: snap(d), back });
    setTab('trening');
  };

  // wysokości nagłówka i paska dolnego dla przewijania pod nimi (rozmycie jak w iOS).
  // Mierzone przy każdym pojawieniu się nagłówka/paska (ref jako funkcja), bo po starcie aplikacji
  // pojawiają się dopiero po wczytaniu profilu: wcześniej wysokość zostawała 0 i treść wchodziła pod nagłówek.
  const appRef = useRef(null);
  const hdrRef = useRef(null);
  const navRef = useRef(null);
  const roRef = useRef(null);
  const measure = () => {
    const app = appRef.current;
    if (!app) return;
    if (hdrRef.current) app.style.setProperty('--hdr-h', `${hdrRef.current.offsetHeight}px`);
    if (navRef.current) app.style.setProperty('--nav-h', `${navRef.current.offsetHeight}px`);
  };
  const observe = (ref) => (el) => {
    if (ref.current && roRef.current) roRef.current.unobserve(ref.current);
    ref.current = el;
    if (!el) return;
    if (!roRef.current && typeof ResizeObserver === 'function') roRef.current = new ResizeObserver(measure);
    roRef.current?.observe(el);
    measure();
  };
  const [hdrCb] = useState(() => observe(hdrRef));
  const [navCb] = useState(() => observe(navRef));
  const [appCb] = useState(() => (el) => {
    appRef.current = el;
    measure();
  });
  useEffect(() => {
    hdrRef.current?.classList.remove('scrolled');
  }, [tab]);

  if (session === undefined) return <div className="app center"><p className="mute">{t('Ładuję…')}</p></div>;
  if (!session) return <div className="app"><Auth /></div>;

  const me = {
    id: session.user.id,
    name: profile?.name || '',
    effortMode: profile?.effort_mode || 'rpe',
    effortInput: profile?.effort_input || 'select',
    showRest: profile?.show_rest !== false,
    suggest: profile?.suggest_weight !== false,
    tipMode: profile?.tip_mode || 'sets',
    bodyWeight: profile?.body_weight_kg || null,
    createdAt: profile?.created_at || null,
    plateStep: Number(profile?.plate_step) || 2.5,
    barKg: profile?.bar_kg == null ? 20 : Number(profile.bar_kg),
    defaultRange: profile?.default_range || '6-12',
    rirPlanOn: profile?.rir_plan_on === true,
    rirPlan: profile?.rir_plan || null,
    plateau: profile?.plateau_alert !== false,
    cardioGoal: profile?.cardio_goal_min || null,
  };

  return (
    <div className="app" ref={appCb} style={BG_ON ? { '--photo': `url(/bg/${BG[tab]}.jpg)` } : undefined}>
      <header className="header" ref={hdrCb}>
        <div className="row hdr-left">
          {/* logo tylko na Start (tam zamiast słowa „Start”); na innych zakładkach sam tytuł */}
          {tab === 'start' ? (
            <>
              <img className="hdr-logo" src="/logo.jpg" alt="" width="40" height="40" />
              <h1 className="hdr-brand">BEYOND</h1>
            </>
          ) : (
            <h1>{t(TITLES[tab])}</h1>
          )}
        </div>
        <div className="row hdr-right">
          {tab === 'start' && streak !== null && (
            <span className={`streak ${streak ? '' : 'off'}`} aria-label={t('Seria tygodni z treningiem: {n}', { n: streak })}>
              <ColorIcon name="fire" size={22} />
              {streak}
            </span>
          )}
          <button className="avatar" onClick={() => setTab('profil')} aria-label={t('Profil')}>
            <Avatar profile={profile} size={40} />
          </button>
        </div>
      </header>

      <WorkoutActionsContext.Provider value={{ onRepeat: (items, name, planId) => startWorkout(items, name, planId), onEdit: editWorkout }}>
      {/* key = zakładka: przy zmianie zakładki lista zaczyna od góry i delikatnie się pojawia */}
      <main className="content tab-in" key={tab} onScroll={(e) => hdrRef.current?.classList.toggle('scrolled', e.currentTarget.scrollTop > 4)}>
        <Suspense fallback={<Skeleton />}>
        {tab === 'start' && (
          <Home
            me={me}
            draft={draft}
            onResume={() => setTab('trening')}
            onRepeat={(items, name, planId) => startWorkout(items, name, planId)}
            onEdit={editWorkout}
            sex={profile?.sex}
            onProfileSaved={() => loadProfile(me.id)}
          />
        )}
        {tab === 'wyniki' && <Results me={me} onProfileSaved={() => loadProfile(me.id)} reopen={reopen} onReopened={() => setReopen(null)} />}
        {tab === 'trening' && summary && (
          <Summary
            me={me}
            workoutId={summary}
            onClose={() => {
              setSummary(null);
              if (summaryBack) {
                setReopen(summaryBack);
                setSummaryBack(null);
                setTab('wyniki');
              } else setTab('start');
            }}
          />
        )}
        {tab === 'trening' &&
          !summary &&
          (draft ? (
            <Workout
              me={me}
              draft={draft}
              setDraft={setDraft}
              onDone={() => {
                const back = draft.editingId && draft.back;
                setDraft(null);
                if (back) {
                  setReopen(back);
                  setTab('wyniki');
                } else setTab('start');
              }}
              onSaved={(id) => {
                // edycja otwarta z progresu ćwiczenia: podsumowanie, a po „Zakończ” powrót do ekranu ćwiczenia
                setSummaryBack((draft.editingId && draft.back) || null);
                setDraft(null);
                setSummary(id);
              }}
            />
          ) : (
            <div className="card">
              <Empty icon="lift" text={t('Nie masz trwającego treningu.')}>
                <button className="btn primary" onClick={() => startWorkout([])}>
                  {t('Zacznij trening')}
                </button>
              </Empty>
            </div>
          ))}
        {tab === 'cwiczenia' && <Exercises me={me} />}
        {tab === 'ekipa' && <Crew me={me} />}
        {tab === 'profil' && <Profile me={me} profile={profile} onSaved={() => loadProfile(me.id)} />}
        </Suspense>
      </main>
      </WorkoutActionsContext.Provider>

      <ConfirmHost />
      {session?.user?.id && <ChallengePodium uid={session.user.id} enabled={profile ? profile.challenge_podium !== false : false} />}
      <nav className="nav" ref={navCb}>
        <button className={tab === 'start' ? 'on' : ''} onClick={() => setTab('start')}>
          <Icon name="start" />
          {t('Start')}
        </button>
        <button className={tab === 'wyniki' ? 'on' : ''} onClick={() => setTab('wyniki')}>
          <Icon name="wyniki" />
          {t('Wyniki')}
        </button>
        <button
          className="fab"
          aria-label={t('Trening')}
          onClick={() => (draft ? setTab('trening') : startWorkout([]))}
        >
          <Icon name="plus" />
        </button>
        <button className={tab === 'cwiczenia' ? 'on' : ''} onClick={() => setTab('cwiczenia')}>
          <Icon name="cwiczenia" />
          {t('Ćwiczenia')}
        </button>
        <button className={tab === 'ekipa' ? 'on' : ''} onClick={() => setTab('ekipa')}>
          {crewNew && tab !== 'ekipa' && <span className="nav-dot" aria-label={t('Nowe w Ekipie')} />}
          <Icon name="ekipa" />
          {t('Ekipa')}
        </button>
      </nav>
      {profile && !onboardSeen && !profile.body_weight_kg && !(() => { try { return localStorage.getItem(onboardKey(me.id)); } catch { return null; } })() && (
        <Onboarding
          me={me}
          profile={profile}
          onDone={() => {
            setOnboardSeen(true);
            loadProfile(me.id);
          }}
        />
      )}
    </div>
  );
}
