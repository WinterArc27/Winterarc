import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { useI18n } from './i18n';
import { fmt, getLocale } from './lib';
import { photoUrls, uploadPhoto } from './socialData';
import { fitJpeg } from './Avatar';
import { weightAt } from './BodyMap';
import { groupLevels, progressScore, levelOfScore, LEVELS } from './levels';
import { confirmDialog } from './Confirm';
import Lightbox from './Lightbox';

// Zdjęcia sylwetki (Wyniki → Progres, tylko własne): zdjęcie z dniem i notatką; przy każdym waga z dziennika
// i wynik 0–100 z tamtego dnia, więc po czasie widać wygląd, wagę i siłę naraz. Tabela progress_photos (v30),
// pliki w prywatnym koszyku photos pod p/<user_id>/.
export default function ProgressPhotos({ me, person, workouts, weights }) {
  const { t } = useI18n();
  const [list, setList] = useState(null);
  const [urls, setUrls] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [day, setDay] = useState(() => new Date().toLocaleDateString('sv'));
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(null);
  const [cmp, setCmp] = useState(false);

  const load = async () => {
    const { data, error } = await supabase.from('progress_photos').select('id,day,photo_path,note').eq('user_id', me.id).order('day', { ascending: false }).order('created_at', { ascending: false });
    if (error) return setErr(error.message);
    setList(data || []);
    setUrls(await photoUrls((data || []).map((x) => x.photo_path)));
  };
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // waga i wynik 0–100 z dnia zdjęcia
  const stats = useMemo(() => {
    const out = {};
    for (const x of list || []) {
      const end = new Date(x.day + 'T23:59:59').getTime();
      const kg = weightAt(weights, end, person?.body_weight_kg);
      const bwAt = (ts) => weightAt(weights, ts, person?.body_weight_kg);
      const score = kg ? progressScore(groupLevels(workouts, me.id, bwAt, person?.sex, -Infinity, end)) : null;
      out[x.id] = { kg, score, level: score !== null ? levelOfScore(score) : -1 };
    }
    return out;
  }, [list, weights, workouts, person, me.id]);

  async function add(file) {
    if (!file) return;
    setBusy(true);
    setErr('');
    try {
      const blob = await fitJpeg(file, 1600);
      const path = `p/${me.id}/${crypto.randomUUID()}.jpg`;
      const e1 = await uploadPhoto(path, blob);
      if (e1) throw e1;
      const { error } = await supabase.from('progress_photos').insert({ user_id: me.id, day, photo_path: path, note: note.trim() || null });
      if (error) throw error;
      setNote('');
      await load();
    } catch (e) {
      setErr(t('Nie udało się zapisać:') + ' ' + (e.message || e));
    }
    setBusy(false);
  }

  async function remove(x) {
    if (!(await confirmDialog(t('Usunąć to zdjęcie sylwetki?'), { ok: t('Usuń'), danger: true }))) return;
    await supabase.from('progress_photos').delete().eq('id', x.id);
    // zdjęcie z treningu (w/…) zostaje przy treningu; usuwamy tylko własne pliki sylwetki (p/…)
    if (x.photo_path.startsWith('p/')) await supabase.storage.from('photos').remove([x.photo_path]);
    setOpen(null);
    load();
  }

  const fmtDay = (d) => new Date(d + 'T12:00:00').toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
  const Stats = ({ x }) => {
    const s = stats[x.id] || {};
    return (
      <div className="pp-stats">
        <b>{fmtDay(x.day)}</b>
        <span className="mute small">
          {s.kg ? `${fmt(s.kg)} kg` : ''}
          {s.score !== null && s.score !== undefined ? `${s.kg ? ' · ' : ''}${s.score}/100` : ''}
        </span>
        {s.level >= 0 && (
          <span className="lvl-tag small" style={{ background: LEVELS[s.level].color, color: LEVELS[s.level].ink }}>
            {t(LEVELS[s.level].name)}
          </span>
        )}
      </div>
    );
  };

  const oldest = list?.length > 1 ? list[list.length - 1] : null;
  const newest = list?.length > 1 ? list[0] : null;

  return (
    <>
      <div className="section-title">{t('Zdjęcia sylwetki')}</div>
      <div className="card">
        <p className="mute small" style={{ marginTop: 0 }}>
          {t('Widoczne tylko dla ciebie. Przy każdym zdjęciu zapisuje się waga i wynik z tamtego dnia.')}
        </p>
        <div className="pp-add">
          <input type="date" value={day} max={new Date().toLocaleDateString('sv')} onChange={(e) => setDay(e.target.value)} aria-label={t('Dzień')} />
          <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={t('Notatka (opcjonalnie)')} aria-label={t('Notatka')} />
          <label className="btn primary" style={busy ? { opacity: 0.6 } : undefined}>
            {busy ? t('Zapisuję…') : t('Dodaj zdjęcie')}
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={busy}
              onChange={(e) => {
                add(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        {err && <p className="err">{err}</p>}
        {oldest && (
          <button className="btn small" style={{ marginTop: 10 }} onClick={() => setCmp(!cmp)}>
            {cmp ? t('Ukryj porównanie') : t('Porównaj pierwsze z ostatnim')}
          </button>
        )}
        {cmp && oldest && (
          <div className="pp-cmp">
            {[oldest, newest].map((x) => (
              <div key={x.id}>
                {urls[x.photo_path] && <img src={urls[x.photo_path]} alt="" onClick={() => setOpen(x)} />}
                <Stats x={x} />
              </div>
            ))}
          </div>
        )}
        {list?.length > 0 && (
          <div className="pp-grid">
            {list.map((x) => (
              <button key={x.id} className="pp-item" onClick={() => setOpen(x)}>
                {urls[x.photo_path] ? <img src={urls[x.photo_path]} alt="" loading="lazy" /> : <span className="pp-ph" />}
                <Stats x={x} />
                {x.note && <span className="mute small pp-note">{x.note}</span>}
              </button>
            ))}
          </div>
        )}
        {list?.length === 0 && <p className="mute small">{t('Brak zdjęć. Dodaj pierwsze, za kilka miesięcy zobaczysz różnicę.')}</p>}
      </div>
      {open && urls[open.photo_path] && (
        <Lightbox
          src={urls[open.photo_path]}
          onClose={() => setOpen(null)}
          caption={`${fmtDay(open.day)}${stats[open.id]?.kg ? ` · ${fmt(stats[open.id].kg)} kg` : ''}${stats[open.id]?.score != null ? ` · ${stats[open.id].score}/100` : ''}${open.note ? ` · ${open.note}` : ''}`}
          onDelete={() => remove(open)}
          download
        />
      )}
    </>
  );
}
