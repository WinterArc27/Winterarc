import { useEffect, useRef, useState } from 'react';
import { supabase } from '../supabase';
import { parseNum } from '../lib';
import { fetchAll } from '../data';
import { fetchReactions, weekStreak } from '../socialData';
import { WorkoutDetail, PersonView } from '../SocialUI';
import { applyTheme, DEFAULT_ACCENT, ACCENT_PRESETS } from '../theme';
import ColorWheel from '../ColorWheel';
import { confirmDialog } from '../Confirm';
import Info from '../Info';
import Avatar from '../Avatar';
import AvatarCrop from '../AvatarCrop';
import { useI18n } from '../i18n';
import Chevron from '../Chevron';
import Icon from '../Icon';
import HealthLink from '../HealthLink';

// pole do wpisania własnego koloru HEX (np. #b6ff2e); zapisuje dopiero poprawny kod
function HexInput({ value, onChange }) {
  const { t } = useI18n();
  const [txt, setTxt] = useState(value.toUpperCase());
  useEffect(() => setTxt(value.toUpperCase()), [value]);
  return (
    <input
      className="hex-input"
      value={txt}
      maxLength={7}
      spellCheck={false}
      autoCapitalize="characters"
      aria-label={t('Kod koloru HEX')}
      onChange={(e) => {
        const v = e.target.value.trim();
        setTxt(v);
        const m = /^#?([0-9a-f]{6})$/i.exec(v);
        if (m) onChange('#' + m[1].toLowerCase());
      }}
      onBlur={() => setTxt(value.toUpperCase())}
    />
  );
}

export default function Profile({ me, profile, onSaved }) {
  const { t: tr, lang, setLang } = useI18n();
  // język zapisujemy na urządzeniu i w profilu (żeby wracał na innym telefonie)
  async function pickLang(l) {
    setLang(l);
    await supabase.from('profiles').update({ language: l }).eq('id', me.id);
    onSaved();
  }
  const [sec, setSec] = useState('Konto');
  const [adv, setAdv] = useState(false); // „Zaawansowane” w kategorii Trening
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState(''); // wzrost (cm), do kalorii
  const [born, setBorn] = useState(''); // rok urodzenia, do kalorii
  const [mode, setMode] = useState('rpe');
  const [sex, setSex] = useState('');
  const [effortInput, setEffortInput] = useState('select');
  const [showRest, setShowRest] = useState(true); // czy pokazywać odliczanie przerwy w treningu
  const [suggest, setSuggest] = useState(true); // podpowiedź ciężaru na dziś
  const [plate, setPlate] = useState(2.5); // skok ciężaru na sztandze
  const [bar, setBar] = useState(20); // waga gryfu do kalkulatora talerzy
  const [defRange, setDefRange] = useState('6-12'); // domyślny zakres powtórzeń (trening bez planu / bez zakresu)
  const [tipMode, setTipMode] = useState('sets'); // 'sets' = cała seria +1 powt., 'tip' = sam ciężar
  const [rirPlanOn, setRirPlanOn] = useState(false); // planowany RIR na tygodnie
  const [plateau, setPlateau] = useState(true); // znacznik „stoi w miejscu”
  const [podium, setPodium] = useState(true); // okno z podium po zakończeniu wyzwania
  const [badgePopup, setBadgePopup] = useState(true); // okno „Nowe trofeum” po treningu
  const [cardioGoal, setCardioGoal] = useState(''); // tygodniowy cel minut cardio ('' = wyłączony)
  const [theme, setTheme] = useState(profile?.theme || 'dark');
  const [accent, setAccent] = useState(profile?.accent || DEFAULT_ACCENT);
  const [wheel, setWheel] = useState(false);
  const [uploading, setUploading] = useState(false);

  // zdjęcie profilowe: zmniejszamy do 320×320 i wgrywamy do własnego folderu
  // wybór pliku otwiera kadrowanie (przesuwanie, przybliżanie), dopiero potem wgrywamy
  const [cropFile, setCropFile] = useState(null);
  function pickAvatar(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) setCropFile(file);
  }
  async function uploadAvatar(blob) {
    setCropFile(null);
    setUploading(true);
    setMsg('');
    try {
      const path = `${me.id}/${Date.now()}.jpg`;
      const { error } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      const old = profile?.avatar_url?.split('/avatars/')[1];
      const { error: e2 } = await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', me.id);
      if (e2) throw e2;
      if (old) await supabase.storage.from('avatars').remove([old]); // stare zdjęcie, błąd nie przeszkadza
      onSaved();
    } catch (err) {
      setMsg(tr('Błąd zdjęcia: {m}', { m: err.message || tr('nie udało się wgrać') }));
    }
    setUploading(false);
  }

  async function removeAvatar() {
    if (!(await confirmDialog(tr('Usunąć zdjęcie profilowe?'), { ok: tr('Usuń'), danger: true }))) return;
    const old = profile?.avatar_url?.split('/avatars/')[1];
    await supabase.from('profiles').update({ avatar_url: null }).eq('id', me.id);
    if (old) await supabase.storage.from('avatars').remove([old]);
    onSaved();
  }
  const [msg, setMsg] = useState('');
  const [data, setData] = useState(null);
  const [reactions, setReactions] = useState([]);
  const [open, setOpen] = useState(null);
  const [person, setPerson] = useState(null);

  // podgląd na żywo; bez zapisu po wyjściu z Profilu wraca zapisany motyw
  useEffect(() => {
    applyTheme(theme, accent, false);
  }, [theme, accent]);
  useEffect(
    () => () => {
      if (profile) applyTheme(profile.theme, profile.accent);
    },
    [profile]
  );

  useEffect(() => {
    fetchAll().then(setData);
    fetchReactions().then(setReactions);
  }, []);

  // pola wypełniamy z profilu tylko raz, żeby autozapis nie nadpisywał tego, co ktoś właśnie wpisuje
  const loaded = useRef(false);
  useEffect(() => {
    if (!profile || loaded.current) return;
    loaded.current = true;
    setName(profile.name || '');
    setWeight(profile.body_weight_kg ? String(profile.body_weight_kg).replace('.', ',') : '');
    setHeight(profile.height_cm ? String(profile.height_cm) : '');
    setBorn(profile.birth_year ? String(profile.birth_year) : '');
    setMode(profile.effort_mode || 'rpe');
    setSex(profile.sex || '');
    setEffortInput(profile.effort_input || 'select');
    setShowRest(profile.show_rest !== false);
    setSuggest(profile.suggest_weight !== false);
    setTipMode(profile.tip_mode || 'sets');
    setDefRange(profile.default_range || '6-12');
    setPlate(Number(profile.plate_step) === 1 ? 1 : 2.5);
    setBar(profile.bar_kg == null ? 20 : Number(profile.bar_kg));
    setRirPlanOn(profile.rir_plan_on === true);
    setPlateau(profile.plateau_alert !== false);
    setPodium(profile.challenge_podium !== false);
    setBadgePopup(profile.badge_popup !== false);
    setCardioGoal(profile.cardio_goal_min ? String(profile.cardio_goal_min) : '');
    setTheme(profile.theme || 'dark');
    setAccent(profile.accent || DEFAULT_ACCENT);
  }, [profile]);

  // Autozapis: chwilę po ostatniej zmianie (bez przycisku Zapisz)
  useEffect(() => {
    if (!loaded.current || !profile) return;
    const kg = parseNum(weight);
    const patch = {
      effort_mode: mode,
      effort_input: effortInput,
      show_rest: showRest,
      suggest_weight: suggest,
      tip_mode: tipMode,
      default_range: defRange,
      plate_step: plate,
      bar_kg: bar,
      rir_plan_on: rirPlanOn,
      plateau_alert: plateau,
      challenge_podium: podium,
      badge_popup: badgePopup,
      sex: sex || null,
      theme,
      accent: accent.toLowerCase() === DEFAULT_ACCENT ? null : accent.toLowerCase(),
    };
    if (name.trim()) patch.name = name.trim(); // puste imię się nie zapisuje
    const cg = Math.round(parseNum(cardioGoal));
    if (cardioGoal === '') patch.cardio_goal_min = null;
    else if (cg >= 10 && cg <= 2000) patch.cardio_goal_min = cg;
    const h = Math.round(parseNum(height));
    if (height.trim() === '') patch.height_cm = null;
    else if (h >= 100 && h <= 250) patch.height_cm = h;
    const y = Math.round(parseNum(born));
    if (born.trim() === '') patch.birth_year = null;
    else if (y >= 1920 && y <= 2020) patch.birth_year = y;
    if (weight.trim() === '') patch.body_weight_kg = null;
    else if (kg >= 20 && kg <= 400) patch.body_weight_kg = kg; // niedokończona liczba (np. „8”) czeka
    const same = Object.entries(patch).every(([k, v]) =>
      k === 'body_weight_kg' ? Number(profile[k] || 0) === Number(v || 0) : (profile[k] ?? null) === v || (k === 'effort_input' && !profile[k] && v === 'select') || (k === 'effort_mode' && !profile[k] && v === 'rpe') || (k === 'theme' && !profile[k] && v === 'dark') || (k === 'tip_mode' && !profile[k] && v === 'sets') || (k === 'default_range' && !profile[k] && v === '6-12') || (k === 'plate_step' && Number(profile[k] || 2.5) === v) || (k === 'bar_kg' && (profile[k] == null ? 20 : Number(profile[k])) === v) || (k === 'show_rest' && profile[k] == null && v === true) || ((k === 'suggest_weight' || k === 'plateau_alert' || k === 'challenge_podium' || k === 'badge_popup') && profile[k] == null && v === true)
    );
    if (same) return;
    const t = setTimeout(() => save(patch), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, weight, height, born, cardioGoal, mode, sex, effortInput, showRest, suggest, tipMode, defRange, plate, rirPlanOn, plateau, podium, badgePopup, theme, accent]);

  async function save(patch) {
    setMsg('');
    const kg = patch.body_weight_kg;
    const { error } = await supabase.from('profiles').update(patch).eq('id', me.id);
    if (error) return setMsg(tr('Błąd: {m}', { m: error.message }));
    // nowa waga z Profilu trafia też do dziennika wagi (wpis z dzisiejszym dniem)
    if (kg > 0 && Number(profile?.body_weight_kg) !== kg) {
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      await supabase.from('body_weights').upsert({ user_id: me.id, day, weight_kg: kg }, { onConflict: 'user_id,day' });
    }
    setMsg(tr('Zapisano.'));
    onSaved();
  }
  useEffect(() => {
    if (msg !== tr('Zapisano.')) return;
    const t = setTimeout(() => setMsg(''), 1500);
    return () => clearTimeout(t);
  }, [msg]);

  const isErr = msg.startsWith(tr('Błąd'));
  const names = data ? Object.fromEntries(data.profiles.map((p) => [p.id, p.name])) : {};

  if (data && person) {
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
        names={names}
        me={me}
        reactions={reactions}
        setReactions={setReactions}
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
      <form onSubmit={(e) => e.preventDefault()}>
        <div className="section-title">
          <button type="button" className="sec-toggle" onClick={() => setSec(sec === 'Konto' ? '' : 'Konto')} aria-expanded={sec === 'Konto'}>
            {tr('Konto')} <Chevron dir={sec === 'Konto' ? 'down' : 'right'} />
          </button>
        </div>
        <div className="card grouped" style={sec === 'Konto' ? undefined : { display: 'none' }}>
        {cropFile && <AvatarCrop file={cropFile} onCancel={() => setCropFile(null)} onDone={uploadAvatar} />}
        <div className="avatar-edit">
          <Avatar profile={profile} size={72} />
          <div>
            <label className="btn small">
              {uploading ? tr('Wgrywam…') : profile?.avatar_url ? tr('Zmień zdjęcie') : tr('Dodaj zdjęcie')}
              <input type="file" accept="image/*" onChange={pickAvatar} disabled={uploading} hidden />
            </label>
            {profile?.avatar_url && (
              <button type="button" className="linklike small" style={{ marginLeft: 'var(--sp-5)' }} onClick={removeAvatar}>
                {tr('usuń')}
              </button>
            )}
            <div className="mute small" style={{ marginTop: 'var(--sp-3)' }}>
              {tr('Widoczne dla ekipy.')}
            </div>
          </div>
        </div>
        <label className="field">
          {tr('Imię lub ksywka')}
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="field">
          {tr('Masa ciała (kg), potrzebna do rankingu siły')}
          <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={tr('np. 82,5')} />
        </label>
        <p className="mute small" style={{ marginTop: 0 }}>
          {tr('Waga nie jest pokazywana innym. Służy tylko do wyliczenia poziomu i rankingu.')}
        </p>
        <div className="row" style={{ gap: 'var(--sp-5)' }}>
          <label className="field" style={{ flex: 1 }}>
            {tr('Wzrost (cm)')}
            <input inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} placeholder={tr('np. 180')} />
          </label>
          <label className="field" style={{ flex: 1 }}>
            {tr('Rok urodzenia')}
            <input inputMode="numeric" value={born} onChange={(e) => setBorn(e.target.value)} placeholder={tr('np. 1998')} />
          </label>
        </div>
        <div className="field">
          {tr('Płeć (do wyrównania rankingów)')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            {[
              ['m', 'Mężczyzna'],
              ['k', 'Kobieta'],
              ['', 'Nie podaję'],
            ].map(([k, label]) => (
              <button type="button" key={k || 'none'} className={`chip ${sex === k ? 'on' : ''}`} onClick={() => setSex(k)}>
                {tr(label)}
              </button>
            ))}
          </div>
        </div>
        <p className="mute small" style={{ marginTop: 0 }}>
          {tr('Przy tej samej masie ciała kobietom trudniej zbudować siłę, najbardziej w klatce, barkach i ramionach, najmniej w pośladkach. Dlatego w rankingach wyniki kobiet są mnożone zależnie od partii, żeby wszyscy rywalizowali uczciwie.')}
        </p>
        </div>

        <div className="section-title">
          <button type="button" className="sec-toggle" onClick={() => setSec(sec === 'Trening' ? '' : 'Trening')} aria-expanded={sec === 'Trening'}>
            {tr('Trening')} <Chevron dir={sec === 'Trening' ? 'down' : 'right'} />
          </button>
        </div>
        <div className="card grouped" style={sec === 'Trening' ? undefined : { display: 'none' }}>
        <div className="field">
          {tr('Jak wpisujesz wysiłek serii')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            {[
              ['rpe', 'RPE (6–10)'],
              ['rir', 'RIR (0–4)'],
            ].map(([k, label]) => (
              <button type="button" key={k} className={`chip ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}>
                {tr(label)}
              </button>
            ))}
          </div>
          <Info short={tr('Co to RPE i RIR?')} style={{ marginTop: 'var(--sp-3)' }}>
            {tr('RIR = ile powtórzeń zostało w zapasie (0 = nie dałbyś rady zrobić ani jednego więcej). RPE = to samo od drugiej strony, w skali do 10: RPE 10 = RIR 0, RPE 8 = RIR 2. Seria bez wpisanego wysiłku liczy się jak RIR 0.')}
          </Info>
        </div>
        <div className="field">
          {tr('Sposób wpisywania')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            {[
              ['select', 'Wybór z listy'],
              ['manual', 'Wpisuję ręcznie'],
            ].map(([k, label]) => (
              <button type="button" key={k} className={`chip ${effortInput === k ? 'on' : ''}`} onClick={() => setEffortInput(k)}>
                {tr(label)}
              </button>
            ))}
          </div>
        </div>
        <p className="mute small" style={{ marginTop: 0 }}>
          {tr('RPE: jak ciężka była seria w skali do 10 (10 = do upadku). RIR: ile powtórzeń zostało w zapasie (0 = do upadku). Aplikacja przelicza jedno na drugie (RPE = 10 − RIR), więc wyniki liczą się tak samo dla wszystkich.')}
        </p>
        <div className="field" style={{ marginBottom: 0 }}>
          {tr('Odliczanie przerwy po odhaczeniu serii')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            {[
              [true, 'Pokazuj'],
              [false, 'Nie pokazuj'],
            ].map(([k, label]) => (
              <button type="button" key={String(k)} className={`chip ${showRest === k ? 'on' : ''}`} onClick={() => setShowRest(k)}>
                {tr(label)}
              </button>
            ))}
          </div>
        </div>
        {[
          ['Podpowiedź ciężaru na dziś', suggest, setSuggest, 'Podpowiada na podstawie ostatniego razu. Podpowiedź jest przygaszona w pustych polach; ptaszek ją przepisuje, wpisanie zastępuje.'],
          ['Wykrywanie plateau', plateau, setPlateau, 'Na liście progresu znacznik przy ćwiczeniu, w którym szacowany max nie wzrósł od ok. 6 tygodni (co najmniej 4 treningi).'],
        ].filter(([label]) => adv || label.startsWith('Podpowiedź')).map(([label, val, setVal, hint]) => (
          <div className="field" style={{ margin: 'var(--sp-7) 0 0' }} key={label}>
            {tr(label)}
            <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
              {[
                [true, 'Włączone'],
                [false, 'Wyłączone'],
              ].map(([k, l]) => (
                <button type="button" key={String(k)} className={`chip ${val === k ? 'on' : ''}`} onClick={() => setVal(k)}>
                  {tr(l)}
                </button>
              ))}
            </div>
            {label.startsWith('Podpowiedź') ? (
              <Info short={tr(hint)}>
                {tr('Szare liczby w polach to cel na dziś: ostatnio +1 powtórzenie, najsilniejsza seria na górze. Dodatkowa seria bierze cel z niedawnego treningu, w którym serii było więcej, a jak takiego nie ma, tyle co ostatnio najsłabsza. Ptaszek przepisuje cel do serii, wpisanie liczby go zastępuje. Zegar przy ćwiczeniu pokazuje wartości z poprzedniego treningu.')}
              </Info>
            ) : (
              <span className="mute small">{tr(hint)}</span>
            )}
            {label.startsWith('Podpowiedź') && suggest && adv && (
              <div className="sub-opts">
                <div>
                  {tr('Rodzaj podpowiedzi')}
                  <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
                    {[
                      ['sets', 'Cała seria'],
                      ['tip', 'Tylko ciężar'],
                    ].map(([k, l]) => (
                      <button type="button" key={k} className={`chip ${tipMode === k ? 'on' : ''}`} onClick={() => setTipMode(k)}>
                        {tr(l)}
                      </button>
                    ))}
                  </div>
                  <span className="mute small">
                    {tr(tipMode === 'sets' ? 'W każdej serii podpowiedź ciężaru i powtórzeń: ostatnio +1 powtórzenie, z uwzględnieniem planowanego RIR i zakresu powtórzeń.' : 'Jedna linijka nad seriami: „Spróbuj X kg” albo „Zostań przy X kg”.')}
                  </span>
                </div>
                <div style={{ marginTop: 'var(--sp-5)' }}>
                  {tr('Talerzyki na sztangę')}
                  <div className="tabs" style={{ marginTop: 'var(--sp-3)', flexWrap: 'wrap' }}>
                    {[
                      [2.5, 'Standardowe: co 2,5 kg (1,25 na stronę)'],
                      [1, 'Z małymi talerzykami (para 0,5 kg i para 1 kg)'],
                    ].map(([k, l]) => (
                      <button type="button" key={k} className={`chip ${plate === k ? 'on' : ''}`} onClick={() => setPlate(k)}>
                        {tr(l)}
                      </button>
                    ))}
                  </div>
                  <div style={{ marginTop: 'var(--sp-5)' }}>{tr('Gryf (do kalkulatora talerzy)')}</div>
                  <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
                    {[20, 15, 10].map((k) => (
                      <button type="button" key={k} className={`chip ${bar === k ? 'on' : ''}`} onClick={() => setBar(k)}>
                        {k} kg
                      </button>
                    ))}
                  </div>
                  <span className="mute small">{tr('Po kliknięciu w pole kg przy sztandze aplikacja pokazuje, jakie talerze założyć na każdą stronę.')} </span>
                  <span className="mute small">{tr('Domyślnie podpowiedź skacze co 2,5 kg. Z małymi talerzykami (jedna para 0,5 kg i jedna para 1 kg) może dołożyć także 1 albo 2 kg, więc dobiera ciężar dokładniej. Dotyczy tylko sztangi i hantli.')}</span>
                </div>
                <div style={{ marginTop: 'var(--sp-5)' }}>
                  <div className="row between">
                    <span>{tr('Zakres powtórzeń')}</span>
                    <b>{defRange.replace('-', '–')}</b>
                  </div>
                  <RangeSlider
                    min={1}
                    max={30}
                    value={defRange.split('-').map(Number)}
                    onChange={([a2, b2]) => setDefRange(`${a2}-${b2}`)}
                    label={tr('Zakres powtórzeń')}
                  />
                  <span className="mute small">{tr('Obowiązuje we wszystkich ćwiczeniach, chyba że w planie wpiszesz przy ćwiczeniu inny zakres. Gdy ostatnio dojdziesz do górnej granicy, podpowiedź da większy ciężar na dolną granicę.')}</span>
                </div>
                {[
                  ['Planowany RIR w tygodniach', rirPlanOn, setRirPlanOn, 'W oknie planu ustawiasz RIR na kolejne tygodnie cyklu (np. 3, 2, 1, lżejszy). Podpowiedź liczy ciężar pod RIR z bieżącego tygodnia.'],
                ].map(([l2, v2, set2, h2]) => (
                  <div key={l2} style={{ marginTop: 'var(--sp-5)' }}>
                    {tr(l2)}
                    <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
                      {[
                        [true, 'Włączone'],
                        [false, 'Wyłączone'],
                      ].map(([k, l]) => (
                        <button type="button" key={String(k)} className={`chip ${v2 === k ? 'on' : ''}`} onClick={() => set2(k)}>
                          {tr(l)}
                        </button>
                      ))}
                    </div>
                    <span className="mute small">{tr(h2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        <button type="button" className="btn small" style={{ marginTop: 'var(--sp-7)' }} onClick={() => setAdv(!adv)} aria-expanded={adv}>
          <Chevron dir={adv ? 'down' : 'right'} /> {tr('Zaawansowane')}
        </button>
        {!adv && <span className="mute small" style={{ display: 'block', marginTop: 'var(--sp-2)' }}>{tr('Rodzaj podpowiedzi, zakres powtórzeń, planowany RIR, plateau, cel cardio.')}</span>}
        {adv && (
        <div className="field" style={{ margin: 'var(--sp-7) 0 0' }}>
          {tr('Tygodniowy cel cardio')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            <button type="button" className={`chip ${cardioGoal ? 'on' : ''}`} onClick={() => setCardioGoal(cardioGoal || '150')}>
              {tr('Włączone')}
            </button>
            <button type="button" className={`chip ${!cardioGoal ? 'on' : ''}`} onClick={() => setCardioGoal('')}>
              {tr('Wyłączone')}
            </button>
          </div>
          {cardioGoal !== '' && (
            <label className="row" style={{ gap: 'var(--sp-4)', marginTop: 'var(--sp-4)' }}>
              <input inputMode="numeric" value={cardioGoal} onChange={(e) => setCardioGoal(e.target.value.replace(/\D/g, '') || '0')} style={{ width: 90 }} aria-label={tr('Minut tygodniowo')} />
              <span className="mute small">{tr('min tygodniowo (WHO zaleca 150)')}</span>
            </label>
          )}
          <span className="mute small">{tr('Pasek postępu minut cardio w Wyniki → Progres.')}</span>
        </div>
        )}
        <HealthLink me={me} />
        </div>

        <div className="section-title">
          <button type="button" className="sec-toggle" onClick={() => setSec(sec === 'Wygląd' ? '' : 'Wygląd')} aria-expanded={sec === 'Wygląd'}>
            {tr('Wygląd')} <Chevron dir={sec === 'Wygląd' ? 'down' : 'right'} />
          </button>
        </div>
        <div className="card grouped" style={sec === 'Wygląd' ? undefined : { display: 'none' }}>
        <div className="field">
          {tr('Język')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            <button type="button" className={`chip ${lang === 'pl' ? 'on' : ''}`} onClick={() => pickLang('pl')}>
              Polski
            </button>
            <button type="button" className={`chip ${lang === 'en' ? 'on' : ''}`} onClick={() => pickLang('en')}>
              English
            </button>
          </div>
        </div>
        <div className="field">
          {tr('Motyw')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            {[
              ['dark', 'Ciemny'],
              ['light', 'Jasny'],
              ['system', 'Jak urządzenie'],
            ].map(([k, label]) => (
              <button type="button" key={k} className={`chip ${theme === k ? 'on' : ''}`} onClick={() => setTheme(k)}>
                {tr(label)}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          {tr('Podium po zakończeniu wyzwania')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            {[
              [true, 'Włączone'],
              [false, 'Wyłączone'],
            ].map(([k, l]) => (
              <button type="button" key={String(k)} className={`chip ${podium === k ? 'on' : ''}`} onClick={() => setPodium(k)}>
                {tr(l)}
              </button>
            ))}
          </div>
          <span className="mute small">{tr('Okno z trójką najlepszych, które pokazuje się po zakończeniu wyzwania tygodnia i miesiąca.')}</span>
        </div>
        <div className="field">
          {tr('Okno „Nowe trofeum” po treningu')}
          <div className="tabs" style={{ marginTop: 'var(--sp-3)' }}>
            {[
              [true, 'Włączone'],
              [false, 'Wyłączone'],
            ].map(([k, l]) => (
              <button type="button" key={String(k)} className={`chip ${badgePopup === k ? 'on' : ''}`} onClick={() => setBadgePopup(k)}>
                {tr(l)}
              </button>
            ))}
          </div>
          <span className="mute small">{tr('Pokazuje zdobyte trofea na ekranie „Trening zakończony”.')}</span>
        </div>
        <div className="field">
          {tr('Kolor akcentu')}
          <div className="swatches" style={{ marginTop: 'var(--sp-3)' }}>
            {ACCENT_PRESETS.map((c) => (
              <button
                type="button"
                key={c}
                className={`swatch ${accent.toLowerCase() === c ? 'on' : ''}`}
                style={{ background: c }}
                onClick={() => setAccent(c)}
                aria-label={tr('Kolor {c}', { c })}
                aria-pressed={accent.toLowerCase() === c}
              />
            ))}
            <button
              type="button"
              className={`swatch picker ${wheel ? 'on' : ''}`}
              onClick={() => setWheel(!wheel)}
              aria-label={tr('Własny kolor z koła barw')}
              aria-expanded={wheel}
            />
          </div>
          {wheel && (
            <div className="wheel-box">
              <ColorWheel value={accent} onChange={setAccent} />
            </div>
          )}
          <div className="mute small hex-row" style={{ marginTop: 'var(--sp-3)' }}>
            <HexInput value={accent} onChange={setAccent} />
            {accent.toLowerCase() !== DEFAULT_ACCENT && (
              <>
                {' · '}
                <button type="button" className="linklike" onClick={() => setAccent(DEFAULT_ACCENT)}>
                  {tr('przywróć domyślny')}
                </button>
              </>
            )}
          </div>
        </div>
        </div>
        <p className="mute small" style={{ marginTop: 0 }}>
          {tr('Zmiany zapisują się automatycznie.')}
          {msg && !isErr ? ` ${msg}` : ''}
        </p>
        {isErr && <p className="err">{msg}</p>}
      </form>

      {data && !data.error && (
        <>
          <div className="section-title">{tr('Ekipa')}</div>
          {data.profiles.map((p) => {
            const n = weekStreak(data.workouts, p.id);
            return (
              <button key={p.id} className={`list-item ${p.id === me.id ? 'picked' : ''}`} onClick={() => setPerson(p.id)}>
                <span className="who">
                  <Avatar profile={p} size={32} />
                  {p.id === me.id ? tr('{name} (Ty)', { name: p.name }) : p.name}
                </span>
                <span className="mute small">{n > 0 ? <><Icon name="fire" size={14} /> {n} {tr('tyg.')}</> : ''} <Chevron /></span>
              </button>
            );
          })}
        </>
      )}

      <button className="btn danger block" onClick={() => supabase.auth.signOut()}>
        {tr('Wyloguj')}
      </button>
    </>
  );
}

// suwak z dwiema gałkami (dolna i górna granica)
function RangeSlider({ min, max, value, onChange, label }) {
  const [a, b] = value;
  const pct = (v) => ((v - min) / (max - min)) * 100;
  return (
    <div className="dual-range" style={{ '--a': `${pct(a)}%`, '--b': `${pct(b)}%` }}>
      <input type="range" min={min} max={max} value={a} aria-label={`${label}: od`} onChange={(e) => onChange([Math.min(Number(e.target.value), b - 1), b])} />
      <input type="range" min={min} max={max} value={b} aria-label={`${label}: do`} onChange={(e) => onChange([a, Math.max(Number(e.target.value), a + 1)])} />
    </div>
  );
}
