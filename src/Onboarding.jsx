import { useState } from 'react';
import { supabase } from './supabase';
import { useI18n } from './i18n';

// Krótki przewodnik przy pierwszym uruchomieniu (3 kroki). Pokazuje się, gdy w profilu nie ma wagi
// i przewodnik nie był jeszcze zamknięty na tym urządzeniu (localStorage silownia_onboard_<id>).
export const onboardKey = (uid) => `silownia_onboard_${uid}`;

export default function Onboarding({ me, profile, onDone }) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const [kg, setKg] = useState(profile?.body_weight_kg ? String(profile.body_weight_kg) : '');
  const [sex, setSex] = useState(profile?.sex || '');
  const [err, setErr] = useState('');

  const close = () => {
    try {
      localStorage.setItem(onboardKey(me.id), '1');
    } catch {}
    onDone();
  };
  async function next() {
    if (step === 0) {
      const v = Number(kg.replace(',', '.'));
      const patch = {};
      if (v >= 20 && v <= 400) patch.body_weight_kg = v;
      if (sex) patch.sex = sex;
      if (Object.keys(patch).length) {
        const { error } = await supabase.from('profiles').update(patch).eq('id', me.id);
        if (error) return setErr(t('Nie udało się zapisać:') + ' ' + error.message);
      }
    }
    if (step === 2) return close();
    setStep(step + 1);
  }

  const steps = [
    <>
      <h2>{t('Witaj w BEYOND')}</h2>
      <p className="mute">{t('Podaj wagę i płeć. Bez nich nie policzymy twojego poziomu ani miejsca w rankingu. Waga nie jest pokazywana innym.')}</p>
      <label className="field">
        {t('Masa ciała (kg)')}
        <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="80" />
      </label>
      <div className="tabs">
        {[
          ['m', 'Mężczyzna'],
          ['k', 'Kobieta'],
          ['', 'Nie podaję'],
        ].map(([k, l]) => (
          <button type="button" key={k || 'x'} className={`chip ${sex === k ? 'on' : ''}`} onClick={() => setSex(k)}>
            {t(l)}
          </button>
        ))}
      </div>
    </>,
    <>
      <h2>{t('Plan albo od razu trening')}</h2>
      <p className="mute">{t('Na Start kliknij kartę planu, żeby przypisać treningi do dni tygodnia. Możesz też od razu zacząć trening przyciskiem + na dole ekranu.')}</p>
      <p className="mute">{t('Postępy, poziom i ranking znajdziesz w Wynikach, a treningi znajomych w Ekipie.')}</p>
    </>,
    <>
      <h2>{t('W trakcie treningu')}</h2>
      <p className="mute">{t('Szare liczby w polach to podpowiedź na dziś. Ptaszek przepisuje ją do serii, a wpisanie własnej liczby ją zastępuje.')}</p>
      <p className="mute">{t('RIR to liczba powtórzeń, które zostały w zapasie (0 = do upadku). RPE to to samo od drugiej strony: RPE 8 = RIR 2.')}</p>
      <p className="mute">{t('Na koniec kliknij „Zakończ trening”, a zobaczysz swój wynik.')}</p>
    </>,
  ];

  return (
    <div className="modal onboard" role="dialog" aria-modal="true">
      <div className="modal-body">
        <div className="onboard-dots">
          {steps.map((_, k) => (
            <i key={k} className={k === step ? 'on' : ''} />
          ))}
        </div>
        {steps[step]}
        {err && <p className="err">{err}</p>}
        <div className="row between" style={{ marginTop: 'var(--sp-8)' }}>
          <button className="btn" onClick={close}>
            {t('Pomiń')}
          </button>
          <button className="btn primary" onClick={next}>
            {step === 2 ? t('Zaczynamy') : t('Dalej')}
          </button>
        </div>
      </div>
    </div>
  );
}
