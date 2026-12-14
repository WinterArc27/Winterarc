import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Medal, { TIER_NAMES } from './Medal';
import { BADGES, BADGE_CATS, computeBadges, tierText } from './badges';
import { fetchReactions } from './socialData';
import { LEVELS } from './levels';
import { supabase } from './supabase';
import { useI18n } from './i18n';
import { fmt, getLocale } from './lib';
import Chevron from './Chevron';

const dateText = (ms) => (ms ? new Date(ms).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '');

// ---------- wystawa: do 3 wybranych odznak przy imieniu (pokazywane innym) ----------
export function Showcase({ items, size = 46 }) {
  const list = (items || []).map((x) => ({ def: BADGES.find((b) => b.id === x.id), tier: x.tier })).filter((x) => x.def);
  if (!list.length) return null;
  return (
    <div className="tr-showcase">
      {list.map(({ def, tier }) => (
        <Medal key={def.id} shape={def.shape} icon={def.icon} tier={tier} size={size} />
      ))}
    </div>
  );
}

// tekst „7/10 tyg.” albo nazwa następnego poziomu
function useProgText() {
  const { t } = useI18n();
  return (b) => {
    if (!b.next || b.single) return '';
    if (b.level) return t(LEVELS[b.next].name);
    return `${fmt(b.value, b.dec ?? 0)}/${fmt(b.next, b.dec ?? 0)} ${t(b.unit)}`;
  };
}

function Tile({ b, onClick, showcased }) {
  const { t } = useI18n();
  const prog = useProgText();
  const earned = b.got > 0;
  return (
    <button type="button" className={`tr-tile ${earned ? 'on' : ''}`} onClick={onClick}>
      <Medal shape={b.shape} icon={b.icon} tier={Math.max(0, b.got - 1)} locked={!earned} size={64} />
      <b className="tr-name">{t(b.name)}</b>
      {earned ? <span className="tr-tier small">{t(TIER_NAMES[b.got - 1])}</span> : <span className="tr-tier small mute">{t('Nie zdobyto')}</span>}
      {b.next && !b.single && (
        <span className="tr-bar" aria-hidden="true">
          <i style={{ width: `${Math.round(b.frac * 100)}%` }} />
        </span>
      )}
      {b.next && !b.single && <span className="tr-prog small mute">{prog(b)}</span>}
      {showcased && <span className="tr-star" aria-label={t('Na wystawie')}>★</span>}
    </button>
  );
}

function Detail({ b, isMe, showcased, onToggle, canAdd, onClose }) {
  const { t } = useI18n();
  const prog = useProgText();
  return (
    <div className="dialog-back" onClick={onClose}>
      <div className="dialog tr-detail" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t(b.name)}>
        <div className="center-text">
          <Medal shape={b.shape} icon={b.icon} tier={Math.max(0, b.got - 1)} locked={!b.got} size={120} />
          <h3 style={{ margin: 'var(--sp-2) 0 var(--sp-1)' }}>{t(b.name)}</h3>
          <div className="mute small">{t(b.cat)}</div>
        </div>
        <div className="tr-levels">
          {b.tiers.map((thr, k) => {
            const done = k < b.got;
            return (
              <div key={k} className={`tr-lv ${done ? 'on' : ''}`}>
                <Medal shape={b.shape} icon={b.icon} tier={b.single ? 2 : k} locked={!done} size={38} />
                <span className="tr-lv-t">
                  <b>{b.single ? t('Zdobyte') : t(TIER_NAMES[k])}</b>
                  <span className="small mute">{t(b.desc, { n: b.level ? t(LEVELS[thr].name) : fmt(thr, b.dec && thr % 1 ? b.dec : 0) })}</span>
                </span>
                <span className="small mute tr-lv-d">{done ? dateText(b.dates[k]) : k === b.got ? prog(b) : ''}</span>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ gap: 'var(--sp-4)', marginTop: 'var(--sp-6)' }}>
          {isMe && b.got > 0 && (
            <button className="btn small" disabled={!showcased && !canAdd} onClick={onToggle}>
              {showcased ? t('Zdejmij z wystawy') : canAdd ? t('Dodaj na wystawę') : t('Wystawa pełna (3)')}
            </button>
          )}
          <button className="btn small" onClick={onClose} style={{ marginLeft: 'auto' }}>
            {t('Gotowe')}
          </button>
        </div>
      </div>
    </div>
  );
}

function TrophyScreen({ badges, isMe, showcase, setShowcase, onClose }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(null);
  const got = badges.reduce((a, b) => a + b.got, 0);
  const total = badges.reduce((a, b) => a + b.tiers.length, 0);
  const b = open && badges.find((x) => x.id === open);
  const inShow = (id) => showcase.some((x) => x.id === id);
  const toggle = () => {
    if (!b) return;
    const next = inShow(b.id) ? showcase.filter((x) => x.id !== b.id) : [...showcase, { id: b.id, tier: b.got - 1 }];
    setShowcase(next);
  };
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true">
      <div className="modal-body sv-body">
        <div className="sv-head">
          <button className="sv-back" onClick={onClose} aria-label={t('Wstecz')}>
            <Chevron dir="left" size={22} />
          </button>
          <div className="center-text">
            <b>{t('Trofea')}</b>
            <div className="mute small">{t('Zdobyte: {n} z {m}', { n: got, m: total })}</div>
          </div>
          <span style={{ width: 40 }} />
        </div>
        {isMe && <p className="mute small center-text" style={{ margin: '0 0 var(--sp-4)' }}>{t('Dotknij odznaki, aby zobaczyć szczegóły albo dodać ją na wystawę (do 3, widoczne w Twoim profilu w Ekipie).')}</p>}
        {BADGE_CATS.map((c) => (
          <div key={c}>
            <div className="section-title">{t(c)}</div>
            <div className="tr-grid">
              {badges
                .filter((x) => x.cat === c)
                .map((x) => (
                  <Tile key={x.id} b={x} showcased={inShow(x.id)} onClick={() => setOpen(x.id)} />
                ))}
            </div>
          </div>
        ))}
      </div>
      {b && <Detail b={b} isMe={isMe} showcased={inShow(b.id)} canAdd={showcase.length < 3} onToggle={toggle} onClose={() => setOpen(null)} />}
    </div>,
    document.body
  );
}

// ---------- sekcja w Wyniki → Progres ----------
export default function Trophies({ workouts, profiles, uid, me, person }) {
  const { t } = useI18n();
  const isMe = uid === me?.id;
  const [reactions, setReactions] = useState([]);
  const [all, setAll] = useState(false);
  const [showcase, setShowcaseState] = useState(person?.badge_showcase || []);
  const prog = useProgText();

  useEffect(() => {
    fetchReactions().then(setReactions);
  }, []);
  useEffect(() => setShowcaseState(person?.badge_showcase || []), [uid, person?.badge_showcase]);

  const badges = useMemo(() => computeBadges(workouts, uid, profiles, { reactions }), [workouts, uid, profiles, reactions]);
  const got = badges.reduce((a, b) => a + b.got, 0);
  const total = badges.reduce((a, b) => a + b.tiers.length, 0);

  // wystawa: zapis w profilu; poziomy na wystawie same rosną razem z odznaką
  const saveShowcase = (list) => {
    setShowcaseState(list);
    supabase.from('profiles').update({ badge_showcase: list }).eq('id', me.id).then(() => {});
  };
  useEffect(() => {
    if (!isMe || !showcase.length) return;
    const fresh = showcase
      .map((x) => ({ id: x.id, tier: (badges.find((b) => b.id === x.id)?.got || 0) - 1 }))
      .filter((x) => x.tier >= 0);
    if (JSON.stringify(fresh) !== JSON.stringify(showcase)) saveShowcase(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [badges]);

  const closest = badges
    .filter((b) => b.next && !b.single)
    .sort((a, b) => b.frac - a.frac)
    .slice(0, 8);
  const recent = badges
    .filter((b) => b.got > 0)
    .sort((a, b) => (b.at || 0) - (a.at || 0))
    .slice(0, 6);

  return (
    <>
      <div className="section-title row between">
        <span>
          {t('Trofea')} <span className="mute small">· {got}/{total}</span>
        </span>
        <button className="btn small" onClick={() => setAll(true)}>
          {t('Zobacz wszystkie')}
        </button>
      </div>
      {showcase.length > 0 && <Showcase items={showcase} size={52} />}
      {closest.length > 0 && (
        <>
          <div className="mute small" style={{ margin: 'var(--sp-1) 0 var(--sp-3)' }}>{t('Najbliżej zdobycia')}</div>
          <div className="tr-row">
            {closest.map((b) => (
              <button key={b.id} type="button" className="tr-item" onClick={() => setAll(true)}>
                <Medal shape={b.shape} icon={b.icon} tier={b.got} locked size={62} />
                <b className="tr-name">{t(b.name)}</b>
                <span className="tr-bar" aria-hidden="true">
                  <i style={{ width: `${Math.round(b.frac * 100)}%` }} />
                </span>
                <span className="tr-prog small mute">{prog(b)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {recent.length > 0 && (
        <>
          <div className="mute small" style={{ margin: 'var(--sp-5) 0 var(--sp-3)' }}>{t('Ostatnio zdobyte')}</div>
          <div className="tr-row">
            {recent.map((b) => (
              <button key={b.id} type="button" className="tr-item" onClick={() => setAll(true)}>
                <Medal shape={b.shape} icon={b.icon} tier={b.got - 1} size={62} />
                <b className="tr-name">{t(b.name)}</b>
                <span className="tr-prog small mute">{b.at ? dateText(b.at) : t(TIER_NAMES[b.got - 1])}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {all && <TrophyScreen badges={badges} isMe={isMe} showcase={showcase} setShowcase={saveShowcase} onClose={() => setAll(false)} />}
    </>
  );
}
