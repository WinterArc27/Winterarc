import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { compute } from '../recoveryMath';
import { useI18n, tt, ttp } from '../i18n';

const DAYS = 14;

const plSets = (n) => ttp(n, 'seria', 'serie', 'serii');

function ago(hours) {
  if (hours < 20) return tt('dziś');
  if (hours < 44) return tt('wczoraj');
  return tt('{n} dni temu', { n: Math.round(hours / 24) });
}

export default function Recovery({ me, refreshKey }) {
  const { t, group } = useI18n();
  const [rows, setRows] = useState(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    const since = new Date(Date.now() - DAYS * 24 * 3600 * 1000).toISOString();
    supabase
      .from('workouts')
      .select('started_at,workout_exercises(exercises(muscle_group,kind),sets(is_warmup,rpe))')
      .eq('user_id', me.id)
      .gte('started_at', since)
      .then(({ data, error }) => setRows(error ? null : compute(data || [], Date.now())));
  }, [me.id, refreshKey]);

  if (!rows) return null;

  const trainedAny = rows.some((r) => !r.never);
  // gotowe = zielone; do gotowości mniej niż doba = żółte; więcej niż doba = czerwone
  const status = (r) => (r.ratio >= 1 ? 'ok' : r.need - r.hours < 24 ? 'mid' : 'low');
  const label = { ok: t('Gotowe'), mid: t('Prawie'), low: t('Regeneruje') };

  const ready = rows
    .filter((r) => r.ratio >= 1)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 3)
    .map((r) => r.g);

  // od najbardziej zmęczonej partii; na start widać 3, reszta po kliknięciu „Zobacz więcej”
  const sorted = [...rows].sort((a, b) => (a.ratio === Infinity ? 1e9 : a.ratio) - (b.ratio === Infinity ? 1e9 : b.ratio));
  const shown = all ? sorted : sorted.slice(0, 3);

  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 'var(--sp-4)' }}>
        <h3>{t('Gotowość do treningu')}</h3>
      </div>

      {!trainedAny ? (
        <p className="mute small" style={{ margin: 0 }}>
          {t('Zapisz pierwszy trening, a zobaczysz tu, które partie są już wypoczęte.')}
        </p>
      ) : (
        <p className="small" style={{ margin: '0 0 var(--sp-5)' }}>
          {ready.length ? (
            <>
              {t('Dziś najlepiej:')} <b>{ready.map(group).join(', ')}</b>
            </>
          ) : (
            t('Wszystkie partie jeszcze się regenerują. Dziś lepiej zrobić lżejszy trening albo odpocząć.')
          )}
        </p>
      )}

      {trainedAny &&
        shown.map((r) => {
          const s = r.never ? 'ok' : status(r);
          const pct = r.never ? 100 : Math.min(100, Math.round(r.ratio * 100));
          return (
            <div className="recov" key={r.g}>
              <div className="recov-top">
                <span>{group(r.g)}</span>
                <span className={`recov-tag ${s}`}>{label[s]}</span>
              </div>
              <div className="recov-bar">
                <i className={s} style={{ width: `${pct}%` }} />
              </div>
              <div className="mute recov-note">
                {r.never
                  ? t('bez treningu od {n} dni', { n: DAYS })
                  : r.ratio >= 1
                  ? t('ostatnio {when}, {sets}', { when: ago(r.hours), sets: `${r.sets} ${plSets(r.sets)}` })
                  : t('ostatnio {when}, {sets}, jeszcze ok. {h} h', { when: ago(r.hours), sets: `${r.sets} ${plSets(r.sets)}`, h: Math.ceil(r.need - r.hours) })}
              </div>
            </div>
          );
        })}

      {trainedAny && sorted.length > 3 && (
        <button className="btn small block" onClick={() => setAll(!all)} style={{ marginTop: 'var(--sp-3)' }} aria-expanded={all}>
          {all ? t('Pokaż mniej') : t('Zobacz więcej ({n})', { n: sorted.length - 3 })}
        </button>
      )}

      {trainedAny && (
        <p className="mute small" style={{ margin: 'var(--sp-5) 0 0' }}>
          {t('Szacunek na podstawie ostatnich treningów: liczby serii, ich ciężkości (RPE) i czasu, który minął. Nie uwzględnia snu ani stresu, więc traktuj go orientacyjnie.')}
        </p>
      )}
    </div>
  );
}
