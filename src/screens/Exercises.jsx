import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { MUSCLES } from '../lib';

// Lista ćwiczeń z filtrem po partii mięśni i sprzęcie.
// Tryb wyboru (pick): kliknięcie ćwiczenia wywołuje onPick(ćwiczenie).
export default function Exercises({ me, pick = false, onPick }) {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [equip, setEquip] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', muscle_group: 'Klatka', equipment: 'sztanga', kind: 'zlozone' });
  const [err, setErr] = useState('');

  const load = async () => {
    const { data } = await supabase.from('exercises').select('*').order('name');
    setList(data || []);
  };
  useEffect(() => {
    load();
  }, []);

  const equipments = useMemo(() => [...new Set(list.map((e) => e.equipment))].sort((a, b) => a.localeCompare(b, 'pl')), [list]);

  const filtered = list.filter(
    (e) =>
      (!group || e.muscle_group === group) &&
      (!equip || e.equipment === equip) &&
      e.name.toLowerCase().includes(q.trim().toLowerCase())
  );

  async function addCustom(e) {
    e.preventDefault();
    setErr('');
    const { error } = await supabase.from('exercises').insert({ ...form, name: form.name.trim(), owner_id: me.id });
    if (error) {
      setErr(error.message);
      return;
    }
    setForm({ ...form, name: '' });
    setAdding(false);
    load();
  }

  return (
    <>
      <input placeholder="Szukaj ćwiczenia…" value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="chips">
        <button className={`chip ${group === '' ? 'on' : ''}`} onClick={() => setGroup('')}>
          Wszystkie
        </button>
        {MUSCLES.map((m) => (
          <button key={m} className={`chip ${group === m ? 'on' : ''}`} onClick={() => setGroup(m)}>
            {m}
          </button>
        ))}
      </div>

      <select value={equip} onChange={(e) => setEquip(e.target.value)} style={{ marginBottom: 12 }}>
        <option value="">Cały sprzęt</option>
        {equipments.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>

      {MUSCLES.map((m) => {
        const rows = filtered.filter((e) => e.muscle_group === m);
        if (!rows.length) return null;
        return (
          <section key={m}>
            <div className="section-title">{m}</div>
            {rows.map((ex) => (
              <button
                key={ex.id}
                className="list-item"
                onClick={() => pick && onPick(ex)}
                style={{ cursor: pick ? 'pointer' : 'default' }}
              >
                <span>
                  {ex.name}
                  {ex.owner_id && <span className="mute small"> · własne</span>}
                </span>
                <span className="mute small">{ex.equipment}</span>
              </button>
            ))}
          </section>
        );
      })}

      {filtered.length === 0 && <p className="mute">Nic nie znaleziono.</p>}

      <div className="section-title">Własne ćwiczenie</div>
      {!adding ? (
        <button className="btn block" onClick={() => setAdding(true)}>
          + Dodaj własne ćwiczenie
        </button>
      ) : (
        <form className="card" onSubmit={addCustom}>
          <label className="field">
            Nazwa
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
          <label className="field">
            Partia mięśni
            <select value={form.muscle_group} onChange={(e) => setForm({ ...form, muscle_group: e.target.value })}>
              {MUSCLES.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Sprzęt
            <select value={form.equipment} onChange={(e) => setForm({ ...form, equipment: e.target.value })}>
              {['sztanga', 'hantle', 'maszyna', 'wyciąg', 'masa ciała'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Typ
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="zlozone">złożone</option>
              <option value="izolowane">izolowane</option>
            </select>
          </label>
          {err && <p className="err">{err}</p>}
          <div className="row">
            <button className="btn primary">Zapisz</button>
            <button type="button" className="btn" onClick={() => setAdding(false)}>
              Anuluj
            </button>
          </div>
        </form>
      )}
    </>
  );
}
