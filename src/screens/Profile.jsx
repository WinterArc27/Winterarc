import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { parseNum } from '../lib';
import Calendar from './Calendar';
import Journal from './Journal';

const TABS = [
  ['kalendarz', 'Kalendarz'],
  ['dziennik', 'Dziennik'],
  ['konto', 'Konto'],
];

export default function Profile({ me, profile, onSaved }) {
  const [tab, setTab] = useState('kalendarz');

  return (
    <>
      <div className="tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={`chip ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'kalendarz' && <Calendar me={me} />}
      {tab === 'dziennik' && <Journal me={me} />}
      {tab === 'konto' && <Account me={me} profile={profile} onSaved={onSaved} />}
    </>
  );
}

function Account({ me, profile, onSaved }) {
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!profile) return;
    setName(profile.name || '');
    setWeight(profile.body_weight_kg ? String(profile.body_weight_kg).replace('.', ',') : '');
  }, [profile]);

  async function save(e) {
    e.preventDefault();
    setMsg('');
    const kg = parseNum(weight);
    const { error } = await supabase
      .from('profiles')
      .update({ name: name.trim(), body_weight_kg: kg > 0 ? kg : null })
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
        {msg && <p className={msg.startsWith('Błąd') ? 'err' : 'mute'}>{msg}</p>}
        <button className="btn primary block">Zapisz</button>
      </form>

      <button className="btn danger block" onClick={() => supabase.auth.signOut()}>
        Wyloguj
      </button>
    </>
  );
}
