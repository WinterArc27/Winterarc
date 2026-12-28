import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useI18n } from './i18n';
import { fmtDate } from './lib';
import { confirmDialog } from './Confirm';

// Sen z Apple Zdrowie przez Skróty iOS (Profil → Trening). Osobisty klucz: w bazie tylko jego SHA-256 (health_tokens),
// sam klucz widać raz, po wygenerowaniu. Skrót wysyła próbki snu do funkcji sleep-import.
const SLEEP_URL = 'https://ylyuojjvqcfwrvawosvz.supabase.co/functions/v1/sleep-import';

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

const fmtSleep = (m) => `${Math.floor(m / 60)}\u00a0h ${String(m % 60).padStart(2, '0')}\u00a0min`;

export default function HealthLink({ me }) {
  const { t } = useI18n();
  const [info, setInfo] = useState(undefined); // wiersz health_tokens albo null
  const [nights, setNights] = useState([]);
  const [token, setToken] = useState(''); // nowy klucz (widoczny tylko teraz)
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    supabase.from('health_tokens').select('created_at,last_used_at').eq('user_id', me.id).maybeSingle().then(({ data }) => setInfo(data || null));
    supabase.from('health_daily').select('day,sleep_min').eq('user_id', me.id).not('sleep_min', 'is', null).order('day', { ascending: false }).limit(3).then(({ data }) => setNights(data || []));
  }, [me.id]);

  async function generate() {
    if (info && !(await confirmDialog(t('Nowy klucz unieważni stary. Trzeba go będzie wkleić w skrócie na nowo.'), { ok: t('Nowy klucz') }))) return;
    setErr('');
    const tok = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const row = { created_at: new Date().toISOString(), last_used_at: null };
    const { error } = await supabase.from('health_tokens').upsert({ user_id: me.id, token_hash: await sha256(tok), ...row });
    if (error) return setErr(error.message);
    setToken(tok);
    setInfo(row);
    setHelp(true);
  }

  async function disconnect() {
    if (!(await confirmDialog(t('Odłączyć Apple Zdrowie? Skrót przestanie działać, zapisane dane zostają.'), { ok: t('Odłącz'), danger: true }))) return;
    const { error } = await supabase.from('health_tokens').delete().eq('user_id', me.id);
    if (error) return setErr(error.message);
    setInfo(null);
    setToken('');
  }

  const copy = async (what, v) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopied(what);
    } catch {
      setErr(t('Nie udało się skopiować. Przytrzymaj tekst i wybierz „Kopiuj”.'));
    }
  };

  if (info === undefined) return null;
  return (
    <div className="field" style={{ margin: 'var(--sp-7) 0 0' }}>
      {t('Sen z Apple Zdrowie')}
      <div className="mute small" style={{ marginTop: 'var(--sp-2)' }}>
        {!info
          ? t('Krótki sen wydłuża regenerację mięśni. Widzisz go tylko Ty.')
          : info.last_used_at
          ? t('Połączone. Ostatnie dane: {d}', { d: new Date(info.last_used_at).toLocaleString() })
          : t('Klucz gotowy, czekam na pierwsze dane ze skrótu.')}
      </div>
      {nights.length > 0 && <div className="small" style={{ marginTop: 'var(--sp-2)' }}>{nights.map((n) => `${fmtDate(`${n.day}T12:00:00`)}: ${fmtSleep(n.sleep_min)}`).join(', ')}</div>}
      <div className="row" style={{ gap: 'var(--sp-3)', marginTop: 'var(--sp-3)', flexWrap: 'wrap' }}>
        <button type="button" className={`btn small ${info ? '' : 'primary'}`} onClick={generate}>
          {info ? t('Nowy klucz') : t('Połącz z Apple Zdrowie')}
        </button>
        <button type="button" className="btn small" onClick={() => setHelp(!help)} aria-expanded={help}>
          {t('Jak ustawić skrót')}
        </button>
        {info && (
          <button type="button" className="btn small danger" onClick={disconnect}>
            {t('Odłącz')}
          </button>
        )}
      </div>
      {token && (
        <div style={{ marginTop: 'var(--sp-5)' }}>
          <b className="small">{t('Twój klucz (widoczny tylko teraz, skopiuj go do skrótu):')}</b>
          <div className="health-key">{token}</div>
          <button type="button" className="btn small" onClick={() => copy('key', token)}>
            {copied === 'key' ? t('Skopiowano') : t('Kopiuj klucz')}
          </button>
        </div>
      )}
      {err && <p className="err">{err}</p>}
      {help && (
        <ol className="small health-steps">
          <li>{t('W aplikacji Skróty utwórz nowy skrót („+”).')}</li>
          <li>{t('Dodaj czynność „Znajdź próbki zdrowotne” (Find Health Samples). Typ: Sen (Sleep). Data początkowa: w ostatnich 5 dniach. Bez grupowania i bez limitu.')}</li>
          <li>
            {t('Dodaj „Pobierz zawartość URL” (Get Contents of URL) i wklej adres:')}
            <span className="health-key">{SLEEP_URL}</span>
            <button type="button" className="btn small" onClick={() => copy('url', SLEEP_URL)}>
              {copied === 'url' ? t('Skopiowano') : t('Kopiuj adres')}
            </button>
          </li>
          <li>{t('Rozwiń tę czynność. Metoda: POST, treść: JSON. Dodaj 4 pola typu Tekst: token, start, end, value.')}</li>
          <li>{t('W token wklej swój klucz. W pozostałe wstaw zmienną „Próbki zdrowotne” i dotknij jej, żeby wybrać: start = Data początkowa, end = Data końcowa, value = Wartość. Przy obu datach ustaw format ISO 8601 z godziną.')}</li>
          <li>{t('Uruchom skrót (▶) i zezwól na dostęp do Zdrowia. Ma się pokazać „ok: true” i Twoje noce.')}</li>
          <li>{t('Automatyzacja → „+” → Aplikacja → wybierz taką, którą otwierasz co rano → ten skrót → „Uruchom natychmiast”. Przy zablokowanym telefonie iPhone nie udostępnia danych Zdrowia.')}</li>
        </ol>
      )}
    </div>
  );
}
