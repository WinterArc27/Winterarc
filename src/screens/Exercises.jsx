import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { MUSCLES } from '../lib';
import { useI18n } from '../i18n';

// Lista ćwiczeń z filtrem po partii mięśni i sprzęcie.
// Tryb wyboru (pick): kliknięcie ćwiczenia wywołuje onPick(ćwiczenie).
// selectedIds: zaznaczone ćwiczenia (wybór wielu, np. do superserii).
export default function Exercises({ me, pick = false, onPick, selectedIds }) {
  const { t, lang, exName, group: gName, equip: eName } = useI18n();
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

  const loc = lang === 'en' ? 'en' : 'pl';
  const equipments = useMemo(
    () => [...new Set(list.map((e) => e.equipment))].sort((a, b) => eName(a).localeCompare(eName(b), loc)),
    [list, lang]
  );

  // szukanie działa po obu nazwach (polskiej i angielskiej), niezależnie od wybranego języka
  const needle = q.trim().toLowerCase();
  const filtered = list
    .filter(
      (e) =>
        (!group || e.muscle_group === group) &&
        (!equip || e.equipment === equip) &&
        (!needle || e.name.toLowerCase().includes(needle) || (e.name_en || '').toLowerCase().includes(needle))
    )
    .sort((a, b) => exName(a).localeCompare(exName(b), loc));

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
      <input placeholder={t('Szukaj ćwiczenia…')} value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="chips">
        <button className={`chip ${group === '' ? 'on' : ''}`} onClick={() => setGroup('')}>
          {t('Wszystkie')}
        </button>
        {MUSCLES.map((m) => (
          <button key={m} className={`chip ${group === m ? 'on' : ''}`} onClick={() => setGroup(m)}>
            {gName(m)}
          </button>
        ))}
      </div>

      <select value={equip} onChange={(e) => setEquip(e.target.value)} style={{ marginBottom: 12 }}>
        <option value="">{t('Cały sprzęt')}</option>
        {equipments.map((x) => (
          <option key={x} value={x}>
            {eName(x)}
          </option>
        ))}
      </select>

      {MUSCLES.map((m) => {
        const rows = filtered.filter((e) => e.muscle_group === m);
        if (!rows.length) return null;
        return (
          <section key={m}>
            <div className="section-title">{gName(m)}</div>
            {rows.map((ex) => {
              const on = selectedIds?.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  className={`list-item ${on ? 'picked' : ''}`}
                  onClick={() => pick && onPick(ex)}
                  style={{ cursor: pick ? 'pointer' : 'default' }}
                >
                  <span>
                    {on && <span className="pick-mark">✓ </span>}
                    {exName(ex)}
                    {ex.owner_id && <span className="mute small"> · {t('własne')}</span>}
                  </span>
                  <span className="mute small">{eName(ex.equipment)}</span>
                </button>
              );
            })}
          </section>
        );
      })}

      {filtered.length === 0 && <p className="mute">{t('Nic nie znaleziono.')}</p>}

      {!selectedIds && (
        <>
          <div className="section-title">{t('Własne ćwiczenie')}</div>
          {!adding ? (
            <button className="btn block" onClick={() => setAdding(true)}>
              {t('+ Dodaj własne ćwiczenie')}
            </button>
          ) : (
            <form className="card" onSubmit={addCustom}>
              <label className="field">
                {t('Nazwa')}
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </label>
              <label className="field">
                {t('Partia mięśni')}
                <select value={form.muscle_group} onChange={(e) => setForm({ ...form, muscle_group: e.target.value })}>
                  {MUSCLES.map((m) => (
                    <option key={m} value={m}>
                      {gName(m)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {t('Sprzęt')}
                <select value={form.equipment} onChange={(e) => setForm({ ...form, equipment: e.target.value })}>
                  {['sztanga', 'hantle', 'maszyna', 'wyciąg', 'masa ciała'].map((x) => (
                    <option key={x} value={x}>
                      {eName(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {t('Typ')}
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  <option value="zlozone">{t('złożone')}</option>
                  <option value="izolowane">{t('izolowane')}</option>
                </select>
              </label>
              {err && <p className="err">{err}</p>}
              <div className="row">
                <button className="btn primary">{t('Zapisz')}</button>
                <button type="button" className="btn" onClick={() => setAdding(false)}>
                  {t('Anuluj')}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </>
  );
}
