import { useState } from 'react';
import { LEVELS } from './levels';
import { fmt } from './lib';

// Prosta, własna sylwetka (przód i tył). Każda partia ma kolor swojego poziomu.
// Kliknięcie partii pokazuje szczegóły.
const NONE = 'var(--fill-4)';

function Part({ g, levels, onPick, picked, children }) {
  const l = levels[g];
  const fill = l && l.level >= 0 ? LEVELS[l.level].color : NONE;
  return (
    <g
      className={`bm-part ${picked === g ? 'on' : ''}`}
      style={{ fill }}
      onClick={() => onPick(g)}
      role="button"
      tabIndex={0}
      aria-label={`${g}: ${l && l.level >= 0 ? LEVELS[l.level].name : 'brak danych'}`}
      onKeyDown={(e) => e.key === 'Enter' && onPick(g)}
    >
      {children}
    </g>
  );
}

// wspólny zarys ciała (głowa, szyja, tułów, ręce, nogi) w neutralnym kolorze
const Base = () => (
  <g className="bm-base">
    <circle cx="60" cy="18" r="12" />
    <rect x="54" y="28" width="12" height="9" rx="3" />
    <path d="M34 42 Q60 34 86 42 L84 112 Q60 122 36 112 Z" />
    <path d="M38 110 Q60 120 82 110 L84 132 Q60 140 36 132 Z" />
    <ellipse cx="22" cy="121" rx="5" ry="6" />
    <ellipse cx="98" cy="121" rx="5" ry="6" />
    <ellipse cx="48" cy="236" rx="8" ry="4" />
    <ellipse cx="72" cy="236" rx="8" ry="4" />
    <ellipse cx="50" cy="181" rx="7" ry="5" />
    <ellipse cx="70" cy="181" rx="7" ry="5" />
  </g>
);

function Front(props) {
  return (
    <svg viewBox="0 0 120 245" className="bm-svg" aria-label="Przód">
      <Base />
      <Part g="Barki" {...props}>
        <ellipse cx="35" cy="49" rx="10" ry="8.5" />
        <ellipse cx="85" cy="49" rx="10" ry="8.5" />
      </Part>
      <Part g="Klatka" {...props}>
        <path d="M44 45 Q53 41 59 44 L59 64 Q50 68 43 62 Q41 52 44 45 Z" />
        <path d="M76 45 Q67 41 61 44 L61 64 Q70 68 77 62 Q79 52 76 45 Z" />
      </Part>
      <Part g="Brzuch" {...props}>
        <rect x="48" y="68" width="24" height="40" rx="7" />
      </Part>
      <Part g="Biceps" {...props}>
        <ellipse cx="29" cy="72" rx="6.5" ry="13" />
        <ellipse cx="91" cy="72" rx="6.5" ry="13" />
      </Part>
      <Part g="Przedramiona" {...props}>
        <ellipse cx="24.5" cy="100" rx="5.5" ry="13" />
        <ellipse cx="95.5" cy="100" rx="5.5" ry="13" />
      </Part>
      <Part g="Czworogłowe" {...props}>
        <path d="M38 134 Q49 128 58 134 L56 172 Q49 178 42 172 Q37 152 38 134 Z" />
        <path d="M82 134 Q71 128 62 134 L64 172 Q71 178 78 172 Q83 152 82 134 Z" />
      </Part>
      <Part g="Łydki" {...props}>
        <ellipse cx="49" cy="208" rx="6.5" ry="20" />
        <ellipse cx="71" cy="208" rx="6.5" ry="20" />
      </Part>
    </svg>
  );
}

function Back(props) {
  return (
    <svg viewBox="0 0 120 245" className="bm-svg" aria-label="Tył">
      <Base />
      <Part g="Barki" {...props}>
        <ellipse cx="35" cy="49" rx="10" ry="8.5" />
        <ellipse cx="85" cy="49" rx="10" ry="8.5" />
      </Part>
      <Part g="Plecy" {...props}>
        <path d="M46 40 Q60 36 74 40 L80 56 Q76 92 62 104 L58 104 Q44 92 40 56 Z" />
      </Part>
      <Part g="Triceps" {...props}>
        <ellipse cx="29" cy="72" rx="6.5" ry="13" />
        <ellipse cx="91" cy="72" rx="6.5" ry="13" />
      </Part>
      <Part g="Przedramiona" {...props}>
        <ellipse cx="24.5" cy="100" rx="5.5" ry="13" />
        <ellipse cx="95.5" cy="100" rx="5.5" ry="13" />
      </Part>
      <Part g="Pośladki" {...props}>
        <ellipse cx="51" cy="122" rx="10" ry="10" />
        <ellipse cx="69" cy="122" rx="10" ry="10" />
      </Part>
      <Part g="Dwugłowe uda" {...props}>
        <path d="M39 136 Q49 132 57 136 L56 172 Q49 177 42 172 Q38 154 39 136 Z" />
        <path d="M81 136 Q71 132 63 136 L64 172 Q71 177 78 172 Q82 154 81 136 Z" />
      </Part>
      <Part g="Łydki" {...props}>
        <ellipse cx="49" cy="206" rx="7.5" ry="21" />
        <ellipse cx="71" cy="206" rx="7.5" ry="21" />
      </Part>
    </svg>
  );
}

export default function BodyMap({ levels, hasWeight, isMe }) {
  const [picked, setPicked] = useState(null);
  const p = picked ? levels[picked] : null;
  const props = { levels, onPick: (g) => setPicked(picked === g ? null : g), picked };

  return (
    <div className="card">
      <div className="row between">
        <h3>Poziom partii</h3>
      </div>
      {!hasWeight ? (
        <p className="mute small">
          {isMe ? 'Wpisz masę ciała (Profil albo Masa ciała niżej), żeby policzyć poziomy.' : 'Ta osoba nie ma wpisanej masy ciała.'}
        </p>
      ) : (
        <>
          <div className="bm-wrap">
            <div>
              <Front {...props} />
              <div className="mute small center-text">przód</div>
            </div>
            <div>
              <Back {...props} />
              <div className="mute small center-text">tył</div>
            </div>
          </div>

          {p ? (
            <div className="bm-info">
              <div className="row between">
                <b>{picked}</b>
                <span className="lvl-tag" style={{ background: p.level >= 0 ? LEVELS[p.level].color : 'var(--fill-4)' }}>
                  {p.level >= 0 ? LEVELS[p.level].name : 'brak danych'}
                </span>
              </div>
              {p.best ? (
                <div className="mute small" style={{ marginTop: 4 }}>
                  Najlepiej: {p.best.name}, szac. max {fmt(p.best.e1rm, 1)} kg ({fmt(p.ratio, 2)}× masy ciała)
                  {p.nextAt ? ` · do poziomu ${LEVELS[p.level + 1].name}: ${fmt(p.nextAt, 2)}×` : ' · najwyższy poziom'}
                </div>
              ) : (
                <div className="mute small" style={{ marginTop: 4 }}>
                  Brak serii z ciężarem w tej partii.
                </div>
              )}
              {p.best && (
                <div className="lvl-bar">
                  <i style={{ width: `${Math.round(p.next * 100)}%`, background: LEVELS[p.level].color }} />
                </div>
              )}
            </div>
          ) : (
            <p className="mute small center-text" style={{ margin: '6px 0 0' }}>
              Kliknij partię, żeby zobaczyć szczegóły.
            </p>
          )}

          <div className="lvl-legend">
            {LEVELS.map((l) => (
              <span key={l.name}>
                <i style={{ background: l.color }} />
                {l.name}
              </span>
            ))}
            <span>
              <i style={{ background: 'var(--fill-4)' }} />
              brak danych
            </span>
          </div>
          <p className="mute small" style={{ margin: '8px 0 0' }}>
            Poziom = najlepszy szacowany max w partii względem masy ciała (z uwzględnieniem RPE/RIR i płci). Progi są
            orientacyjne.
          </p>
        </>
      )}
    </div>
  );
}
