import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useI18n } from './i18n';
import Info from './Info';

// Zero kaloryczne (Profil, orientacyjnie). Średnia z ostatnich 14 dni:
// BMR (Mifflin-St Jeor: masa, wzrost, wiek, płeć) + drobne czynności (10% BMR) + kroki z Apple Zdrowie
// (kroki × masa × 0,0005 kcal; bez danych 5000 kroków) + treningi × 0,3, a całość ÷ 0,9 (trawienie ok. 10%).
// Treningi × 0,3: kompensacja do 70% (spadek BMR i NEAT, lepsza ekonomia ruchu; przegląd Pontzer i Trexler 2026),
// czyli tylko ok. 30% teoretycznie spalonych kalorii z treningu zostaje.
// Trening siłowy: (MET 5 − 1) × masa × godziny (czas ≥ 2,5 min na serię roboczą); cardio: kcal z serii, a bez nich (MET 8 − 1) × masa × godziny.
const DAYS = 14;
const KEEP = 0.3;

export default function Calories({ me, profile }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);

  useEffect(() => {
    const from = new Date(Date.now() - DAYS * 864e5);
    const day = from.toISOString().slice(0, 10);
    Promise.all([
      supabase.from('health_daily').select('day,steps,active_kcal,exercise_min').eq('user_id', me.id).gte('day', day),
      supabase
        .from('workouts')
        .select('duration_min,workout_exercises(exercises(muscle_group),sets(duration_sec,kcal,is_warmup))')
        .eq('user_id', me.id)
        .gte('started_at', from.toISOString()),
    ]).then(([h, w]) => setData({ health: h.data || [], workouts: w.data || [] }));
  }, [me.id]);

  const kg = Number(profile?.body_weight_kg) || 0;
  const cm = Number(profile?.height_cm) || 0;
  const age = profile?.birth_year ? new Date().getFullYear() - profile.birth_year : 0;
  const missing = [!kg && t('masę ciała'), !cm && t('wzrost'), !age && t('rok urodzenia')].filter(Boolean);
  if (!data) return null;
  if (missing.length)
    return (
      <p className="mute small" style={{ margin: '10px 0 0' }}>
        {t('Do policzenia zera kalorycznego wpisz: {m}.', { m: missing.join(', ') })}
      </p>
    );

  const sexAdd = profile.sex === 'm' ? 5 : profile.sex === 'k' ? -161 : -78;
  const bmr = 10 * kg + 6.25 * cm - 5 * age + sexAdd;
  const stepDays = data.health.filter((d) => d.steps != null);
  const steps = stepDays.length ? stepDays.reduce((a, d) => a + d.steps, 0) / stepDays.length : 5000;
  const stepKcal = steps * kg * 0.0005;
  let train = 0;
  for (const w of data.workouts) {
    let cardioMin = 0;
    let liftSets = 0;
    for (const we of w.workout_exercises || [])
      for (const s of we.sets || []) {
        if (s.duration_sec == null) {
          if (!s.is_warmup) liftSets += 1;
          continue;
        }
        cardioMin += s.duration_sec / 60;
        train += s.kcal != null ? s.kcal : (8 - 1) * kg * (s.duration_sec / 3600);
      }
    // czas siłowy: zapisany czas treningu, ale nie mniej niż 2,5 min na serię roboczą (z przerwą),
    // bo trening wpisany po fakcie ma czas ok. 1 min
    const strengthMin = Math.max((w.duration_min || 0) - cardioMin, liftSets * 2.5);
    train += (5 - 1) * kg * (strengthMin / 60);
  }
  // Aktywna energia z zegarka (gdy jest): zastępuje szacunek z kroków. Zawiera też treningi, więc odejmujemy
  // ich szacunek i dodajemy go z powrotem tylko w 30% (kompensacja).
  // tylko dni z minutami ćwiczeń (czyli z zegarkiem): sam iPhone zapisuje zaniżoną aktywną energię
  const actDays = data.health.filter((d) => d.active_kcal != null && d.exercise_min != null);
  const active = actDays.length ? actDays.reduce((a, d) => a + d.active_kcal, 0) / actDays.length : null;
  const trainRaw = train / DAYS;
  const trainDay = trainRaw * KEEP;
  const moveKcal = active !== null ? Math.max(0, active - trainRaw) : stepKcal;
  const total = (bmr * 1.1 + moveKcal + trainDay) / 0.9;
  const r = (v) => Math.round(v / 10) * 10;

  return (
    <div className="kcal-box">
      <div className="row between">
        <span>{t('Zero kaloryczne')}</span>
        <b className="kcal-total">≈ {r(total).toLocaleString()} kcal</b>
      </div>
      <div className="mute small kcal-parts">
        <span>{t('Podstawowa przemiana (BMR)')}: {r(bmr)}</span>
        {active !== null ? (
          <span>
            {t('Ruch z zegarka (aktywna energia bez treningów)')}: {r(moveKcal)}
          </span>
        ) : (
          <span>
            {t('Kroki')} ({stepDays.length ? t('śr. {n}', { n: Math.round(steps).toLocaleString() }) : t('brak danych, przyjęto 5000')}): {r(stepKcal)}
          </span>
        )}
        <span>{t('Treningi (30% po kompensacji)')}: {r(trainDay)}</span>
        <span>{t('Drobne czynności i trawienie')}: {r(total - bmr - moveKcal - trainDay)}</span>
      </div>
      <Info short={t('Orientacyjnie, średnia z 14 dni.')}>
        {t(
          'BMR ze wzoru Mifflina-St Jeora, kroki z Apple Zdrowie, treningi z aplikacji. Z kalorii spalonych na treningach liczy się tylko ok. 30%, bo organizm kompensuje resztę (niższa przemiana i mniej ruchu poza treningiem; przegląd Pontzer i Trexler 2026).'
        )}
      </Info>
    </div>
  );
}
