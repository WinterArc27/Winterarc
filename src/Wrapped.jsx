import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchAll } from './data';
import { fetchReactions } from './socialData';
import { computeWrapped, shareImage } from './rokStats';
import { LEVELS } from './levels';
import { useI18n } from './i18n';
import { getLocale, fmt } from './lib';
import Medal, { TIER_NAMES } from './Medal';

// Podsumowanie roku (Wrapped): karty w pionie, stuknięcie = dalej, ostatnia karta do zapisania jako obraz.
// Wejście: kafelek na Start w grudniu (ten rok) i w styczniu (rok poprzedni) albo ?rok=2026 w adresie (podgląd).

// tekst, który się sam zmniejsza, żeby zmieścił się w karcie (w jednej linii albo w `lines` liniach)
function Fit({ children, max = 100, min = 26, lines = 1, className = '' }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let px = max;
    el.style.fontSize = `${px}px`;
    const cs = getComputedStyle(el.parentElement);
    const box = el.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const tooBig = () => el.scrollWidth > box + 1 || el.scrollHeight > px * 1.08 * lines + 2;
    while (tooBig() && px > min) {
      px -= 2;
      el.style.fontSize = `${px}px`;
    }
  }, [children, max, min, lines]);
  return (
    <div ref={ref} className={className} style={{ whiteSpace: lines > 1 ? 'normal' : 'nowrap', lineHeight: 1.02 }}>
      {children}
    </div>
  );
}

const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function useCards(s, accent) {
  const { t, tp, group, exName } = useI18n();
  return useMemo(() => {
    if (!s) return [];
    const loc = getLocale();
    const month = cap1(new Date(2024, s.bestMonth.m, 1).toLocaleDateString(loc, { month: 'long' }));
    const day = cap1(new Date(2024, 0, 1 + s.favDay).toLocaleDateString(loc, { weekday: 'long' }));
    const lvColor = (l) => LEVELS[l].color;
    const cards = [];
    cards.push({
      key: 'intro',
      color: s.level?.color || '#48DDE0',
      body: (
        <>
          <div className="wr-logo">BEYOND</div>
          <Fit max={78} lines={3} className="wr-h1">{t('Twój rok {y}', { y: s.year })}</Fit>
          <p className="wr-cap">{s.name}</p>
          <p className="wr-tap">{t('Stuknij, aby zacząć ›')}</p>
        </>
      ),
    });
    const n = s.tons >= 30 ? Math.max(1, Math.round(s.tons / 6)) : Math.max(1, Math.round(s.tons / 1.5));
    const cmp = s.tons >= 1 ? t('jak {n} {w}', { n, w: s.tons >= 30 ? tp(n, 'słoń', 'słonie', 'słoni') : tp(n, 'samochód', 'samochody', 'samochodów') }) : '';
    cards.push({
      key: 'counts',
      color: '#B5E853',
      body: (
        <>
          <p className="wr-k">{t('Treningi')}</p>
          <Fit max={150} className="wr-big">{s.workouts}</Fit>
          <p className="wr-cap">{t('{w} w tym roku', { w: tp(s.workouts, 'trening', 'treningi', 'treningów') })}</p>
          <div className="wr-row"><b>{fmt(s.sets, 0)}</b><span>{tp(s.sets, 'seria', 'serie', 'serii')}</span></div>
          <div className="wr-row"><b>{s.tons >= 10 ? Math.round(s.tons) : fmt(s.tons, 1)} t</b><span>{t('podniesione łącznie')}{cmp ? `, ${cmp}` : ''}</span></div>
        </>
      ),
    });
    cards.push({
      key: 'rhythm',
      color: '#FF8A5B',
      body: (
        <>
          <p className="wr-k">{t('Twój rytm')}</p>
          <Fit max={150} className="wr-big">{s.streak}</Fit>
          <p className="wr-cap">{t('{w} z rzędu to Twoja najdłuższa seria', { w: tp(s.streak, 'tydzień', 'tygodnie', 'tygodni') })}</p>
          <div className="wr-row"><b>{month}</b><span>{t('najlepszy miesiąc ({n} {w})', { n: s.bestMonth.n, w: tp(s.bestMonth.n, 'trening', 'treningi', 'treningów') })}</span></div>
          <div className="wr-row"><b>{day}</b><span>{t('ulubiony dzień treningowy')}</span></div>
        </>
      ),
    });
    if (s.topGroup)
      cards.push({
        key: 'fav',
        color: '#F052A5',
        body: (
          <>
            <p className="wr-k">{t('Ulubione')}</p>
            <Fit max={96} className="wr-big">{group(s.topGroup.g)}</Fit>
            <p className="wr-cap">{t('najczęściej trenowana partia ({pct}% serii)', { pct: s.topGroup.pct })}</p>
            {s.topEx && (
              <div className="wr-row">
                <Fit max={34} min={18} lines={2} className="wr-rb">{exName(s.topEx.ex)}</Fit>
                <span>{t('Twoje ćwiczenie roku: {n} {w}', { n: s.topEx.n, w: tp(s.topEx.n, 'trening', 'treningi', 'treningów') })}</span>
              </div>
            )}
          </>
        ),
      });
    if (s.prs > 0 || s.jump)
      cards.push({
        key: 'records',
        color: '#D6B66F',
        body: (
          <>
            <p className="wr-k">{t('Rekordy')}</p>
            <Fit max={150} className="wr-big">{s.prs}</Fit>
            <p className="wr-cap">{t('{w} życiowych', { w: tp(s.prs, 'rekord', 'rekordy', 'rekordów') })}</p>
            {s.jump && (
              <div className="wr-row">
                <Fit max={36} min={20} className="wr-rb">{fmt(s.jump.from, 0)} → {fmt(s.jump.to, 0)} kg</Fit>
                <span>{t('największy skok szacowanego maksa: {name}', { name: exName(s.jump.ex) })}</span>
              </div>
            )}
          </>
        ),
      });
    if (s.cardioMin >= 30)
      cards.push({
        key: 'cardio',
        color: '#48DDE0',
        body: (
          <>
            <p className="wr-k">{t('Cardio')}</p>
            <Fit max={150} className="wr-big">{s.cardioMin >= 120 ? `${Math.round(s.cardioMin / 60)} h` : `${s.cardioMin} ${t('min')}`}</Fit>
            <p className="wr-cap">{t('cardio w tym roku')}</p>
          </>
        ),
      });
    if (s.body)
      cards.push({
        key: 'body',
        color: lvColor(s.body.lvTo),
        body: (
          <>
            <p className="wr-k">{t('Sylwetka')}</p>
            <Fit max={110} className="wr-big">{s.body.from} › {s.body.to}</Fit>
            <p className="wr-cap">{t('wynik sylwetki 0–100 w ciągu roku')}</p>
            <div className="wr-lv">
              <i style={{ background: lvColor(s.body.lvFrom) }}>{t(LEVELS[s.body.lvFrom].name)}</i>
              {s.body.lvFrom !== s.body.lvTo && <u>›</u>}
              {s.body.lvFrom !== s.body.lvTo && <i style={{ background: lvColor(s.body.lvTo) }}>{t(LEVELS[s.body.lvTo].name)}</i>}
            </div>
          </>
        ),
      });
    if (s.place || s.podium > 0 || s.trophies > 0)
      cards.push({
        key: 'crew',
        color: '#F052A5',
        body: (
          <>
            <p className="wr-k">{t('Ekipa')}</p>
            {s.place && (
              <>
                <Fit max={150} className="wr-big">#{s.place.n}</Fit>
                <p className="wr-cap">{t('miejsce w rankingu siły (z {n})', { n: s.place.of })}</p>
              </>
            )}
            {s.podium > 0 && <div className="wr-row"><b>{s.podium}×</b><span>{t('na podium wyzwań tygodnia i miesiąca')}</span></div>}
            {s.trophies > 0 && (
              <div className="wr-row">
                <b>{s.trophies} {tp(s.trophies, 'trofeum', 'trofea', 'trofeów')}</b>
                <span>{t('zdobytych w tym roku')}</span>
                <div className="wr-medals">
                  {s.trophyList.map((b) => (
                    <Medal key={`${b.id}${b.tier}`} shape={b.shape} icon={b.icon} tier={b.tier} size={56} />
                  ))}
                </div>
              </div>
            )}
          </>
        ),
      });
    cards.push({ key: 'end', color: accent, end: true });
    return cards;
  }, [s, accent, t, tp, group, exName]);
}

function EndCard({ s, accent }) {
  const { t, tp } = useI18n();
  const [img, setImg] = useState(null);
  const [busy, setBusy] = useState(false);
  const make = async (e) => {
    e.stopPropagation();
    setBusy(true);
    try {
      setImg(await shareImage(s, { accent, t }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="wr-logo">BEYOND</div>
      <Fit max={150} className="wr-h1">{s.year}</Fit>
      <p className="wr-cap">{s.name}</p>
      <div className="wr-sum">
        <div><b>{s.workouts}</b> {tp(s.workouts, 'trening', 'treningi', 'treningów')}</div>
        <div><b>{s.tons >= 10 ? Math.round(s.tons) : fmt(s.tons, 1)} t</b> {t('podniesione łącznie')}</div>
        <div><b>{s.prs}</b> {tp(s.prs, 'rekord', 'rekordy', 'rekordów')}</div>
        {s.level && <div style={{ color: s.level.color }}><b>{t(s.level.name)}</b> · {s.body.to}/100</div>}
      </div>
      <button className="btn primary wr-save" onClick={make} disabled={busy}>
        {busy ? t('Przygotowuję…') : t('Zapisz obraz')}
      </button>
      {img && (
        <div className="wr-img" onClick={(e) => { e.stopPropagation(); setImg(null); }}>
          <img src={img} alt={t('Twój rok {y}', { y: s.year })} />
          <p>{t('Przytrzymaj obraz, aby zapisać go w zdjęciach. Stuknij poza nim, aby zamknąć.')}</p>
          <a className="btn small" href={img} download={`beyond-${s.year}.png`} onClick={(e) => e.stopPropagation()}>{t('Pobierz')}</a>
        </div>
      )}
    </>
  );
}

export function WrappedScreen({ me, year, onClose }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [reactions, setReactions] = useState([]);
  const [i, setI] = useState(0);
  const accent = '#b6ff2e';

  useEffect(() => {
    fetchAll().then(setData);
    fetchReactions().then(setReactions);
  }, []);
  const stats = useMemo(() => (data ? computeWrapped(data.workouts, data.profiles, me.id, year, reactions) : null), [data, reactions, me.id, year]);
  const cards = useCards(stats, accent);

  const go = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const left = e.clientX - r.left < r.width / 3;
    setI((x) => Math.max(0, Math.min(cards.length - 1, x + (left ? -1 : 1))));
  };

  const body = !data ? (
    <p className="mute center-text" style={{ margin: 'auto' }}>{t('Liczę Twój rok…')}</p>
  ) : !stats ? (
    <p className="mute center-text" style={{ margin: 'auto', padding: 24 }}>{t('Brak treningów w roku {y}.', { y: year })}</p>
  ) : (
    (() => {
      const c = cards[Math.min(i, cards.length - 1)];
      return (
        <div className="wr-card" key={c.key} style={{ '--c': c.color }} onClick={go}>
          <div className="wr-bars">
            {cards.map((x, k) => (
              <i key={x.key} className={k <= i ? 'on' : ''} />
            ))}
          </div>
          {c.end ? <EndCard s={stats} accent={accent} /> : c.body}
        </div>
      );
    })()
  );

  return createPortal(
    <div className="wr" role="dialog" aria-modal="true">
      <button className="wr-x" onClick={onClose} aria-label={t('Zamknij')}>✕</button>
      {body}
    </div>,
    document.body
  );
}

// kafelek na Start: w styczniu podsumowanie poprzedniego roku; ?rok=2026 w adresie = podgląd o każdej porze
export function WrappedTile({ me }) {
  const { t } = useI18n();
  const now = new Date();
  let year = null;
  try {
    const p = new URLSearchParams(window.location.search).get('rok');
    if (p && /^\d{4}$/.test(p)) year = Number(p);
  } catch {
    /* bez adresu: tylko tryb styczniowy */
  }
  if (!year && now.getMonth() === 0) year = now.getFullYear() - 1;
  if (!year && now.getMonth() === 11) year = now.getFullYear();
  const key = `silownia_wrapped_hide_${me.id}_${year}`;
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  const [open, setOpen] = useState(false);
  if (!year || hidden) return null;
  return (
    <>
      <div className="wr-tile" onClick={() => setOpen(true)} role="button" tabIndex={0}>
        <div className="wr-tile-t">
          <span className="wr-logo small">BEYOND</span>
          <b>{t('Twój rok {y}', { y: year })}</b>
          <span className="mute small">{t('Podsumowanie Twoich treningów')}</span>
        </div>
        <span className="btn small primary">{t('Zobacz')}</span>
        <button
          className="wr-tile-x"
          aria-label={t('Ukryj')}
          onClick={(e) => {
            e.stopPropagation();
            try {
              localStorage.setItem(key, '1');
            } catch {
              /* ukrycie działa do odświeżenia */
            }
            setHidden(true);
          }}
        >
          ✕
        </button>
      </div>
      {open && <WrappedScreen me={me} year={year} onClose={() => setOpen(false)} />}
    </>
  );
}
