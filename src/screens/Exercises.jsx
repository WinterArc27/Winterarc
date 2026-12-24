import { exSearchText } from '../exNames';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { MUSCLES as BODY } from '../lib';

// partie na liście ćwiczeń: mięśnie + cardio (cardio nie liczy się do ludzika)
const MUSCLES = [...BODY, 'Cardio'];
import Select from '../Select';
import { useI18n } from '../i18n';
import ExThumb from '../ExThumb.jsx';
import GroupIcon from '../GroupIcon.jsx';
import MiniFigure from '../MiniFigure.jsx';
import { shakeLast } from '../shake';
import ExerciseOpen from '../ExerciseOpen';
import Skeleton from '../Skeleton';

// Lista ćwiczeń z filtrem po partii mięśni i sprzęcie.
// Tryb wyboru (pick): kliknięcie ćwiczenia wywołuje onPick(ćwiczenie).
export default function Exercises({ me, pick = false, onPick }) {
  const { t, lang, exName, group: groupName, equip: equipName } = useI18n();
  const [list, setList] = useState(null); // null = wczytuje się (szkielet zamiast „Nic nie znaleziono”)
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [equip, setEquip] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', muscle_group: 'Klatka', equipment: 'sztanga', kind: 'zlozone' });
  const [err, setErr] = useState('');
  const [openEx, setOpenEx] = useState(null); // ćwiczenie otwarte z listy: kalkulator maksa + wykres siły

  const load = async () => {
    const { data } = await supabase.from('exercises').select('*').order('name');
    setList(data || []);
  };
  useEffect(() => {
    load();
  }, []);

  // w filtrze wyciąg liczy się jako maszyna
  const equipOf = (e) => (e === 'wyciąg' ? 'maszyna' : e);
  const equipments = useMemo(() => [...new Set((list || []).map((e) => equipOf(e.equipment)))].sort((a, b) => a.localeCompare(b, 'pl')), [list]);

  const filtered = (list || []).filter(
    (e) =>
      (!group || e.muscle_group === group) &&
      (!equip || equipOf(e.equipment) === equip) &&
      exSearchText(e).includes(q.trim().toLowerCase())
  );

  async function addCustom(e) {
    e.preventDefault();
    setErr('');
    if (!form.name.trim()) {
      shakeLast();
      return setErr(t('Wpisz nazwę ćwiczenia.'));
    }
    const { error } = await supabase.from('exercises').insert({ ...form, name: form.name.trim(), owner_id: me.id });
    if (error) {
      shakeLast();
      setErr(error.message);
      return;
    }
    setForm({ ...form, name: '' });
    setAdding(false);
    load();
  }

  return (
    <>
      <div className="group-tiles">
        <button className={`group-tile ${group === '' ? 'on' : ''}`} onClick={() => setGroup('')}>
          <span className="gt-img gt-all">
            <MiniFigure side="front" sex={me?.sex} groups={BODY} color={group === '' ? '#d0d0cc' : '#9c9c9c'} />
            <MiniFigure side="back" sex={me?.sex} groups={BODY} color={group === '' ? '#d0d0cc' : '#9c9c9c'} />
          </span>
          <span className="gt-label">{t('Wszystkie')}</span>
        </button>
        {MUSCLES.map((m) => (
          <button key={m} className={`group-tile ${group === m ? 'on' : ''}`} onClick={() => setGroup(m)}>
            <span className="gt-img">
              <GroupIcon group={m} sex={me?.sex} bare color={group === m ? undefined : '#9c9c9c'} />
            </span>
            <span className="gt-label">{groupName(m)}</span>
          </button>
        ))}
      </div>

      <input placeholder={t('Szukaj ćwiczenia…')} value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 'var(--sp-5)' }} />

      <div style={{ marginBottom: 'var(--sp-6)' }}>
        <Select
          value={equip}
          onChange={setEquip}
          label={t('Sprzęt')}
          options={[{ value: '', label: t('Wszystkie sprzęty') }, ...equipments.map((x) => ({ value: x, label: equipName(x) }))]}
        />
      </div>

      {MUSCLES.map((m) => {
        const rows = filtered.filter((e) => e.muscle_group === m).sort((a, b) => exName(a).localeCompare(exName(b), lang === 'en' ? 'en' : 'pl'));
        if (!rows.length) return null;
        return (
          <section key={m}>
            <div className="section-title with-icon">
              <GroupIcon group={m} sex={me?.sex} size={53} />
              {groupName(m)}
            </div>
            {rows.map((ex) => (
              <button
                key={ex.id}
                className="list-item"
                onClick={() => (pick ? onPick(ex) : setOpenEx(ex))}
              >
                <span className="ex-row-t">
                  <ExThumb ex={ex} size={40} />
                  <span>
                    {exName(ex)}
                    {ex.owner_id && <span className="mute small"> · {t('własne')}</span>}
                  </span>
                </span>
                <span className="mute small li-val">{equipName(ex.equipment)}</span>
              </button>
            ))}
          </section>
        );
      })}

      {list === null && <Skeleton cards={3} />}
      {list !== null && filtered.length === 0 && <p className="mute">{t('Nic nie znaleziono.')}</p>}
      {openEx && <ExerciseOpen me={me} ex={openEx} onClose={() => setOpenEx(null)} />}

      <div className="section-title">{t('Własne ćwiczenie')}</div>
      {!adding ? (
        <button className="btn block" onClick={() => setAdding(true)}>
          {t('+ Dodaj własne ćwiczenie')}
        </button>
      ) : (
        <form className="card" onSubmit={addCustom}>
          <label className="field">
            {t('Nazwa')}
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <div className="field">
            {t('Partia mięśni')}
            <Select value={form.muscle_group} onChange={(v) => setForm({ ...form, muscle_group: v })} label={t('Partia mięśni')} options={MUSCLES.map((m) => ({ value: m, label: groupName(m) }))} />
          </div>
          <div className="field">
            {t('Sprzęt')}
            <Select
              value={form.equipment}
              onChange={(v) => setForm({ ...form, equipment: v })}
              label={t('Sprzęt')}
              options={['sztanga', 'hantle', 'maszyna', 'wyciąg', 'masa ciała'].map((x) => ({ value: x, label: equipName(x) }))}
            />
          </div>
          <div className="field">
            {t('Typ')}
            <Select
              value={form.kind}
              onChange={(v) => setForm({ ...form, kind: v })}
              label={t('Typ ćwiczenia')}
              options={[
                { value: 'zlozone', label: t('złożone') },
                { value: 'izolowane', label: t('izolowane') },
              ]}
            />
          </div>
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
  );
}
