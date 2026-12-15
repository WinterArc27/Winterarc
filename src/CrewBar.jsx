import { useState } from 'react';
import { useI18n } from './i18n';
import { createCrew, deleteCrew, joinCrew, leaveCrew, renameCrew, selectCrew } from './crews';
import { confirmDialog } from './Confirm';
import { shakeLast } from './shake';
import Empty from './Empty';
import Chevron from './Chevron';

// Bez ekipy: dołącz kodem albo załóż własną
export function CrewOnboard({ onDone }) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn) => {
    setBusy(true);
    setErr('');
    const r = await fn();
    setBusy(false);
    if (r.error) {
      shakeLast();
      setErr(t(r.error));
    } else onDone?.();
  };
  return (
    <>
      <Empty icon="people" text={t('Nie jesteś jeszcze w żadnej ekipie. Dołącz kodem od znajomego albo załóż własną.')} />
      <div className="card">
        <b>{t('Dołącz do ekipy')}</b>
        <form
          className="crew-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!code.trim()) return shakeLast(), setErr(t('Wpisz kod ekipy.'));
            run(() => joinCrew(code));
          }}
        >
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="K7P2QX" aria-label={t('Kod ekipy')} autoCapitalize="characters" />
          <button className="btn primary" disabled={busy}>
            {t('Dołącz')}
          </button>
        </form>
      </div>
      <div className="card">
        <b>{t('Załóż ekipę')}</b>
        <form
          className="crew-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return shakeLast(), setErr(t('Wpisz nazwę ekipy.'));
            run(() => createCrew(name));
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('np. Siłownia z pracy')} maxLength={40} aria-label={t('Nazwa ekipy')} />
          <button className="btn" disabled={busy}>
            {t('Załóż')}
          </button>
        </form>
      </div>
      {err && <p className="err">{err}</p>}
    </>
  );
}

// Przełącznik ekip (gdy jest więcej niż jedna) + menu ekipy (kod, dołącz, nowa, nazwa, wyjście)
export function CrewBar({ crews, crew, me }) {
  const { t } = useI18n();
  const [menu, setMenu] = useState(false);
  const [mode, setMode] = useState(null); // 'join' | 'new' | 'rename'
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const close = () => (setMenu(false), setMode(null), setVal(''), setErr(''));

  async function submit(e) {
    e.preventDefault();
    if (!val.trim()) return shakeLast(), setErr(t(mode === 'join' ? 'Wpisz kod ekipy.' : 'Wpisz nazwę ekipy.'));
    setBusy(true);
    setErr('');
    const r = mode === 'join' ? await joinCrew(val) : mode === 'new' ? await createCrew(val) : { error: (await renameCrew(crew.id, val)) ? 'Nie udało się. Spróbuj jeszcze raz.' : null };
    setBusy(false);
    if (r.error) return shakeLast(), setErr(t(r.error));
    close();
  }
  async function share() {
    const text = t('Dołącz do mojej ekipy „{n}” w BEYOND. Kod: {c}', { n: crew.name, c: crew.code });
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(crew.code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch {
      /* anulowane udostępnianie */
    }
  }
  async function leave() {
    if (!(await confirmDialog(t('Wyjść z ekipy „{n}”? Twoje treningi zostaną, ale ta ekipa przestanie je widzieć.', { n: crew.name }), { ok: t('Wyjdź'), danger: true }))) return;
    if (await leaveCrew(crew.id)) return shakeLast(), setErr(t('Nie udało się. Spróbuj jeszcze raz.'));
    close();
  }
  async function remove() {
    if (
      !(await confirmDialog(t('Usunąć ekipę „{n}” dla wszystkich ({m} os.)? Treningi zostaną u każdego, ale ekipa, jej feed i ranking znikną. Tego nie da się cofnąć.', { n: crew.name, m: crew.members.length }), {
        ok: t('Usuń ekipę'),
        danger: true,
      }))
    )
      return;
    if (await deleteCrew(crew.id)) return shakeLast(), setErr(t('Nie udało się. Spróbuj jeszcze raz.'));
    close();
  }

  return (
    <>
      <div className="crew-bar">
        {crews.length > 1 ? (
          <div className="tabs scroll crew-switch">
            {crews.map((c) => (
              <button key={c.id} className={`chip ${c.id === crew.id ? 'on' : ''}`} onClick={() => selectCrew(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
        ) : (
          <b className="crew-name">{crew.name}</b>
        )}
        <button className="btn small crew-more" onClick={() => setMenu(true)} aria-label={t('Ustawienia ekipy')}>
          ⋯
        </button>
      </div>

      {menu && (
        <div className="sheet-back" onClick={close}>
          <div className="sheet sheet-col" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={crew.name}>
            <div className="row between" style={{ marginBottom: 'var(--sp-5)' }}>
              <h3 style={{ margin: 0 }}>{crew.name}</h3>
              <button className="btn small" onClick={close}>
                {t('Zamknij')}
              </button>
            </div>
            {!mode && (
              <>
                <div className="crew-code">
                  <span className="mute small">{t('Kod zaproszenia')}</span>
                  <b>{crew.code}</b>
                  <button className="btn small" onClick={share}>
                    {copied ? t('Skopiowano') : t('Wyślij kod')}
                  </button>
                </div>
                <p className="mute small">{t('Kto wpisze ten kod (przy zakładaniu konta albo w Ekipa → ⋯ → Dołącz), trafi do tej ekipy. W ekipie: {n} os.', { n: crew.members.length })}</p>
                {[
                  ['join', t('Dołącz do innej ekipy')],
                  ['new', t('Załóż nową ekipę')],
                  ['rename', t('Zmień nazwę ekipy')],
                ].map(([k, label]) => (
                  <button key={k} className="list-item" onClick={() => (setMode(k), setVal(k === 'rename' ? crew.name : ''))}>
                    <span>{label}</span>
                    <Chevron dir="right" className="mute" />
                  </button>
                ))}
                <button className="btn block danger" style={{ marginTop: 'var(--sp-7)' }} onClick={leave}>
                  {t('Wyjdź z ekipy')}
                </button>
                {crew.owner === me.id && (
                  <button className="btn block danger" style={{ marginTop: 'var(--sp-4)' }} onClick={remove}>
                    {t('Usuń ekipę')}
                  </button>
                )}
                <p className="mute small" style={{ margin: 'var(--sp-4) 0 0' }}>
                  {crew.owner === me.id
                    ? t('Jesteś założycielem: tylko Ty możesz usunąć ekipę. Gdy z niej wyjdziesz, założycielem zostanie osoba, która jest w niej najdłużej.')
                    : t('Usunąć ekipę może tylko jej założyciel.')}
                </p>
              </>
            )}
            {mode && (
              <form className="crew-form" onSubmit={submit}>
                <input
                  autoFocus
                  value={val}
                  maxLength={mode === 'join' ? 40 : 40}
                  onChange={(e) => setVal(mode === 'join' ? e.target.value.toUpperCase() : e.target.value)}
                  placeholder={mode === 'join' ? 'K7P2QX' : t('Nazwa ekipy')}
                  aria-label={mode === 'join' ? t('Kod ekipy') : t('Nazwa ekipy')}
                />
                <button className="btn primary" disabled={busy}>
                  {mode === 'join' ? t('Dołącz') : mode === 'new' ? t('Załóż') : t('Zapisz')}
                </button>
              </form>
            )}
            {err && <p className="err">{err}</p>}
          </div>
        </div>
      )}
    </>
  );
}
