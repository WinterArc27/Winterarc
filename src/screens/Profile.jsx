import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { parseNum } from '../lib';

export default function Profile({ me, profile, onSaved }) {
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [mode, setMode] = useState('rpe');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!profile) return;
    setName(profile.name || '');
    setWeight(profile.body_weight_kg ? String(profile.body_weight_kg).replace('.', ',') : '');
    setMode(profile.effort_mode || 'rpe');
  }, [profile]);

  async function save(e) {
    e.preventDefault();
    setMsg('');
    const kg = parseNum(weight);
    const { error } = await supabase
      .from('profiles')
      .update({ name: name.trim(), body_weight_kg: kg > 0 ? kg : null, effort_mode: mode })
      .eq('id', me.id);
    if (error) setMsg('Błąd: ' + error.message);
    else {
      setMsg('Zapisano.');
      onSaved();
    }
  }

  return (
    <>
      <form className="card" onSubmit={save}>
        <label className="field">
          Imię lub ksywka
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="field">
          Masa ciała (kg), potrzebna do rankingu siły
          <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="np. 82,5" />
        </label>
        <p className="mute small" style={{ marginTop: 0 }}>
          Twoja waga nie jest nigdzie wyświetlana innym, służy tylko do wyliczenia rankingu.
        </p>
        <div className="field">
          Jak wpisujesz wysiłek serii
          <div className="tabs" style={{ marginTop: 6 }}>
            {[
              ['rpe', 'RPE (6–10)'],
              ['rir', 'RIR (0–4)'],
            ].map(([k, label]) => (
              <button type="button" key={k} className={`chip ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="mute small" style={{ marginTop: 0 }}>
          RPE: jak ciężka była seria (10 = do upadku). RIR: ile powtórzeń zostało w zapasie (0 = do upadku).
          Strona przelicza jedno na drugie (RPE = 10 − RIR), więc rankingi liczą się tak samo dla wszystkich.
        </p>
        {msg && <p className={msg.startsWith('Błąd') ? 'err' : 'mute'}>{msg}</p>}
        <button className="btn primary block">Zapisz</button>
      </form>

      <p className="mute small">
        Sen i kroki dojdą w kolejnym etapie. Wskaźnik regeneracji też.
      </p>

      <button className="btn danger block" onClick={() => supabase.auth.signOut()}>
        Wyloguj
      </button>
    </>
  );
}
