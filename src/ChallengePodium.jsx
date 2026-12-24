import { useEffect, useState } from 'react';
import { fetchAll } from './data';
import { finishedChallenges, challengeTable } from './socialData';
import { fmt, fmtDate } from './lib';
import Avatar from './Avatar';
import { useI18n } from './i18n';

// Okno z podium (top 3) po zakończeniu wyzwania tygodnia / miesiąca.
// Pokazuje się raz na urządzeniu, przy pierwszym uruchomieniu po zakończeniu wyzwania.
const seenKey = (uid) => 'silownia_chal_seen_' + uid;
const readSeen = (uid) => {
  try {
    return JSON.parse(localStorage.getItem(seenKey(uid)) || 'null');
  } catch {
    return null;
  }
};
const writeSeen = (uid, v) => {
  try {
    localStorage.setItem(seenKey(uid), JSON.stringify(v));
  } catch {
    /* brak localStorage: okno pokaże się ponownie */
  }
};

export default function ChallengePodium({ uid, enabled = true }) {
  const { t } = useI18n();
  const [queue, setQueue] = useState([]);

  useEffect(() => {
    let off = false;
    const fin = finishedChallenges();
    const seen = readSeen(uid);
    // wyłączone w Profilu (albo profil jeszcze się wczytuje): nic nie pokazujemy ani nie zapisujemy
    if (!enabled) return;
    const todo = fin.filter((f) => !(seen && seen[f.ch.kind] === f.key));
    if (!todo.length) return;
    fetchAll().then(({ workouts, profiles, error }) => {
      if (off || error) return;
      const shown = [];
      const next = { ...(seen || {}) };
      for (const f of todo) {
        const table = challengeTable(workouts, profiles, f.ch);
        const top = table.filter((r) => r.score > 0);
        if (top.length) shown.push({ ...f, table: top });
        else next[f.ch.kind] = f.key; // nikt nie zdobył punktów: bez okna
      }
      writeSeen(uid, next);
      setQueue(shown);
    });
    return () => {
      off = true;
    };
  }, [uid, enabled]);

  const cur = queue[0];
  if (!cur) return null;
  const { ch, table, key } = cur;
  const close = () => {
    const seen = readSeen(uid) || {};
    writeSeen(uid, { ...seen, [ch.kind]: key });
    setQueue(queue.slice(1));
  };
  const top3 = table.slice(0, 3);
  const mine = table.findIndex((r) => r.p.id === uid);
  // układ podium: 2. miejsce, 1., 3.
  const order = [top3[1], top3[0], top3[2]].map((r, i) => (r ? { r, place: [2, 1, 3][i] } : null));
  const range =
    ch.kind === 'week'
      ? `${fmtDate(ch.start)} – ${fmtDate(new Date(ch.end.getTime() - 1))}`
      : ch.start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <div className="dialog-back" onClick={close}>
      <div className="dialog podium-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="mute small center-text">{ch.kind === 'week' ? t('Wyzwanie tygodnia zakończone') : t('Wyzwanie miesiąca zakończone')}</div>
        <h3 className="center-text" style={{ margin: 'var(--sp-3) 0 var(--sp-1)' }}>{t(ch.title)}</h3>
        <div className="mute small center-text" style={{ textTransform: 'capitalize' }}>{range}</div>
        <div className="podium">
          {order.map((o, i) =>
            o ? (
              <div key={o.r.p.id} className={`pod pod-${o.place}`}>
                <Avatar profile={o.r.p} size={o.place === 1 ? 56 : 46} />
                <b className="pod-name">{o.r.p.id === uid ? t('Ty') : o.r.p.name}</b>
                <span className="pod-score">
                  {fmt(o.r.score, ch.digits ?? 0)} {t(ch.unit)}
                </span>
                <div className="pod-bar">{o.place}</div>
              </div>
            ) : (
              <div key={i} className="pod pod-empty" />
            )
          )}
        </div>
        {mine > 2 && (
          <p className="mute small center-text" style={{ margin: 'var(--sp-2) 0 0' }}>
            {t('Twoje miejsce: {n}', { n: mine + 1 })} · {fmt(table[mine].score, ch.digits ?? 0)} {t(ch.unit)}
          </p>
        )}
        {mine === -1 && (
          <p className="mute small center-text" style={{ margin: 'var(--sp-2) 0 0' }}>{t('Tym razem bez punktów. Następne wyzwanie już trwa.')}</p>
        )}
        <div className="dialog-btns" style={{ marginTop: 'var(--sp-7)' }}>
          <button className="btn primary" onClick={close} autoFocus>
            {queue.length > 1 ? t('Dalej') : t('Zamknij')}
          </button>
        </div>
      </div>
    </div>
  );
}
