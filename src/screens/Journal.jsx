import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { fmt, fmtDateLong, fmtInt, parseNum } from '../lib';
import { useI18n } from '../i18n';

const todayStr = () => new Date().toLocaleDateString('sv-SE');

// Dziennik snu i kroków wpisywany ręcznie. Wpisy widzi tylko ich właściciel.
export default function Journal({ me }) {
  const { t } = useI18n();
  const [day, setDay] = useState(todayStr());
  const [sleep, setSleep] = useState('');
  const [steps, setSteps] = useState('');
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState({ text: '', bad: false });

  const load = async () => {
    const { data, error } = await supabase
      .from('daily_log')
      .select('day,sleep_hours,steps')
      .eq('user_id', me.id)
      .order('day', { ascending: false })
      .limit(30);
    if (error) {
      setMsg({ text: t('Nie udało się wczytać dziennika:') + ' ' + error.message, bad: true });
      setList([]);
    } else setList(data);
  };

  useEffect(() => {
    load();
  }, [me.id]);

  // po zmianie dnia podstaw zapisane wartości, jeśli już są
  useEffect(() => {
    if (!list) return;
    const e = list.find((x) => x.day === day);
    setSleep(e?.sleep_hours != null ? String(e.sleep_hours).replace('.', ',') : '');
    setSteps(e?.steps != null ? String(e.steps) : '');
  }, [day, list]);

  async function save(ev) {
    ev.preventDefault();
    const h = parseNum(sleep);
    const st = Math.round(parseNum(steps));
    if (!h && !st) {
      setMsg({ text: t('Wpisz sen albo kroki.'), bad: true });
      return;
    }
    if (h > 24) {
      setMsg({ text: t('Sen nie może być dłuższy niż 24 godziny.'), bad: true });
      return;
    }
    const { error } = await supabase
      .from('daily_log')
      .upsert({ user_id: me.id, day, sleep_hours: h || null, steps: st || null }, { onConflict: 'user_id,day' });
    if (error) setMsg({ text: t('Nie udało się zapisać:') + ' ' + error.message, bad: true });
    else {
      setMsg({ text: t('Zapisano.'), bad: false });
      load();
    }
  }

  // średnie z ostatnich 7 dni (tylko dni z wpisem)
  const weekAgo = new Date(Date.now() - 6 * 24 * 3600 * 1000).toLocaleDateString('sv-SE');
  const recent = (list || []).filter((x) => x.day >= weekAgo);
  const avg = (key) => {
    const v = recent.map((x) => x[key]).filter((x) => x != null).map(Number);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const avgSleep = avg('sleep_hours');
  const avgSteps = avg('steps');

  return (
    <>
      <form className="card" onSubmit={save}>
        <label className="field">
          {t('Dzień')}
          <input type="date" value={day} max={todayStr()} onChange={(e) => setDay(e.target.value || todayStr())} />
        </label>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <label className="field" style={{ flex: 1 }}>
            {t('Sen (godziny)')}
            <input inputMode="decimal" value={sleep} onChange={(e) => setSleep(e.target.value)} placeholder={t('np. 7,5')} />
          </label>
          <label className="field" style={{ flex: 1 }}>
            {t('Kroki')}
            <input inputMode="numeric" value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={t('np. 8000')} />
          </label>
        </div>
        {msg.text && <p className={msg.bad ? 'err' : 'mute'}>{msg.text}</p>}
        <button className="btn primary block">{t('Zapisz')}</button>
        <p className="mute small" style={{ margin: '10px 0 0' }}>
          {t('Wpisy widzisz tylko ty, nikt z ekipy ich nie zobaczy.')}
        </p>
      </form>

      {(avgSleep != null || avgSteps != null) && (
        <div className="card">
          <h3>{t('Ostatnie 7 dni')}</h3>
          <div className="row" style={{ gap: 24, marginTop: 8 }}>
            {avgSleep != null && (
              <div>
                <div className="stat">{fmt(avgSleep)} h</div>
                <div className="mute small">{t('średni sen')}</div>
              </div>
            )}
            {avgSteps != null && (
              <div>
                <div className="stat">{fmtInt(avgSteps)}</div>
                <div className="mute small">{t('średnio kroków')}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {list && list.length > 0 && (
        <>
          <div className="section-title">{t('Wpisy')}</div>
          {list.map((x) => (
            <button className="list-item" key={x.day} onClick={() => setDay(x.day)}>
              <span style={{ textTransform: 'capitalize' }}>{fmtDateLong(`${x.day}T12:00:00`)}</span>
              <span className="mute small">
                {x.sleep_hours != null ? `${fmt(x.sleep_hours)} ${t('h snu')}` : ''}
                {x.sleep_hours != null && x.steps != null ? ' · ' : ''}
                {x.steps != null ? `${fmtInt(x.steps)} ${t('kroków')}` : ''}
              </span>
            </button>
          ))}
        </>
      )}
    </>
  );
}
