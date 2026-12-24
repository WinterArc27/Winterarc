import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { MUSCLES } from '../lib';
import { useI18n, tt, ttp } from '../i18n';

// Orientacyjny czas regeneracji partii (godziny) przy typowym treningu.
// To szacunek z czasu i objętości, nie nauka: sen, stres i jedzenie też mają wpływ.
const BASE = {
  Klatka: 48,
  Plecy: 48,
  Barki: 48,
  Biceps: 36,
  Triceps: 36,
  Przedramiona: 36,
  Brzuch: 36,
  Czworogłowe: 60,
  'Dwugłowe uda': 60,
  Pośladki: 48,
  Łydki: 36,
};

// Ćwiczenia złożone obciążają też partie pomocnicze (liczone jako 0,4 serii).
const SECONDARY = {
  Klatka: ['Triceps', 'Barki'],
  Plecy: ['Biceps', 'Przedramiona'],
  Barki: ['Triceps'],
  Czworogłowe: ['Pośladki'],
  'Dwugłowe uda': ['Pośladki'],
};
const SECONDARY_WEIGHT = 0.4;

const DAYS = 14;

const plSets = (n) => ttp(n, 'seria', 'serie', 'serii');

function ago(hours) {
  if (hours < 20) return tt('dziś');
  if (hours < 44) return tt('wczoraj');
  return tt('{n} dni temu', { n: Math.round(hours / 24) });
}

function compute(workouts, now) {
  const last = {}; // partia -> { at, sets }
  for (const w of workouts) {
    const eff = {};
    for (const we of w.workout_exercises || []) {
      const ex = we.exercises;
      if (!ex) continue;
      const n = (we.sets || []).filter((s) => !s.is_warmup).length;
      if (!n) continue;
      eff[ex.muscle_group] = (eff[ex.muscle_group] || 0) + n;
      if (ex.kind === 'zlozone') {
        for (const g of SECONDARY[ex.muscle_group] || []) {
          eff[g] = (eff[g] || 0) + n * SECONDARY_WEIGHT;
        }
      }
    }
    const at = new Date(w.started_at).getTime();
    for (const [g, sets] of Object.entries(eff)) {
      if (sets >= 1 && (!last[g] || at > last[g].at)) last[g] = { at, sets };
    }
  }

  return MUSCLES.map((g) => {
    const l = last[g];
    if (!l) return { g, ratio: Infinity, never: true };
    const factor = Math.min(1.5, Math.max(0.9, 0.75 + 0.05 * l.sets));
    const need = BASE[g] * factor;
    const hours = (now - l.at) / 36e5;
    return { g, ratio: hours / need, hours, need, sets: Math.round(l.sets) };
  });
}

export default function Recovery({ me, refreshKey }) {
  const { t, group } = useI18n();
  const [rows, setRows] = useState(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    const since = new Date(Date.now() - DAYS * 24 * 3600 * 1000).toISOString();
    supabase
      .from('workouts')
      .select('started_at,workout_exercises(exercises(muscle_group,kind),sets(is_warmup))')
      .eq('user_id', me.id)
      .gte('started_at', since)
      .then(({ data, error }) => setRows(error ? null : compute(data || [], Date.now())));
  }, [me.id, refreshKey]);

  if (!rows) return null;

  const trainedAny = rows.some((r) => !r.never);
  // gotowe = zielone; do gotowości mniej niż doba = żółte; więcej niż doba = czerwone
  const status = (r) => (r.ratio >= 1 ? 'ok' : r.need - r.hours < 24 ? 'mid' : 'low');
  const label = { ok: t('Gotowe') };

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
                <span className={`recov-tag ${s}`}>{s === 'ok' ? label.ok : t('za ok. {h} h', { h: Math.ceil(r.need - r.hours) })}</span>
              </div>
              <div className="recov-bar">
                <i className={s} style={{ width: `${pct}%` }} />
              </div>
              {all && <div className="mute recov-note">
                {r.never
                  ? t('bez treningu od {n} dni', { n: DAYS })
                  : r.ratio >= 1
                  ? t('ostatnio {when}, {sets}', { when: ago(r.hours), sets: `${r.sets} ${plSets(r.sets)}` })
                  : t('ostatnio {when}, {sets}, jeszcze ok. {h} h', { when: ago(r.hours), sets: `${r.sets} ${plSets(r.sets)}`, h: Math.ceil(r.need - r.hours) })}
              </div>}
            </div>
          );
        })}

      {trainedAny && sorted.length > 3 && (
        <button className="btn small block" onClick={() => setAll(!all)} style={{ marginTop: 'var(--sp-3)' }} aria-expanded={all}>
          {all ? t('Pokaż mniej') : t('Zobacz więcej ({n})', { n: sorted.length - 3 })}
        </button>
      )}

      {trainedAny && all && (
        <p className="mute small" style={{ margin: 'var(--sp-5) 0 0' }}>
          {t('Szacunek na podstawie czasu od treningu i liczby serii. Nie uwzględnia snu ani stresu, więc traktuj go orientacyjnie.')}
        </p>
      )}
    </div>
  );
}
