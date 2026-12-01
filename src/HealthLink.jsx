import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useI18n } from './i18n';
import { confirmDialog } from './Confirm';

// Apple Zdrowie przez Skróty iOS (Profil → Trening). Osobisty klucz: w bazie tylko jego SHA-256 (health_tokens),
// sam klucz widać raz, po wygenerowaniu. Skrót wysyła POST JSON do funkcji health-import (kroki, sen, masa ciała).
export const HEALTH_URL = 'https://ylyuojjvqcfwrvawosvz.supabase.co/functions/v1/health-import';

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export default function HealthLink({ me }) {
  const { t } = useI18n();
  const [info, setInfo] = useState(undefined); // wiersz health_tokens albo null
  const [last, setLast] = useState([]); // ostatnie dni z health_daily
  const [token, setToken] = useState(''); // nowy klucz (widoczny tylko teraz)
  const [help, setHelp] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    supabase.from('health_tokens').select('created_at,last_used_at').eq('user_id', me.id).maybeSingle().then(({ data }) => setInfo(data || null));
    supabase.from('health_daily').select('day,steps,sleep_min').eq('user_id', me.id).order('day', { ascending: false }).limit(7).then(({ data }) => setLast(data || []));
  }, [me.id]);

  async function generate() {
    if (info && !(await confirmDialog(t('Nowy klucz unieważni stary. Trzeba go będzie wkleić w skrócie na nowo.'), { ok: t('Nowy klucz') }))) return;
    setErr('');
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const tok = [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');
    const { error } = await supabase.from('health_tokens').upsert({ user_id: me.id, token_hash: await sha256(tok), created_at: new Date().toISOString(), last_used_at: null });
    if (error) return setErr(error.message);
    setToken(tok);
    setInfo({ created_at: new Date().toISOString(), last_used_at: null });
    setHelp(true);
  }

  async function disconnect() {
    if (!(await confirmDialog(t('Odłączyć Apple Zdrowie? Skrót przestanie działać, zapisane dane zostają.'), { ok: t('Odłącz'), danger: true }))) return;
    await supabase.from('health_tokens').delete().eq('user_id', me.id);
    setInfo(null);
    setToken('');
  }

  const copy = (v) => navigator.clipboard?.writeText(v);
  const fmtSleep = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
  const avg = (k) => {
    const v = last.map((d) => d[k]).filter((x) => x !== null && x !== undefined);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  };

  if (info === undefined) return null;
  return (
    <div className="field" style={{ margin: '14px 0 0' }}>
      {t('Apple Zdrowie')}
      <span className="mute small">
        {info
          ? info.last_used_at
            ? t('Połączone. Ostatnie dane: {d}', { d: new Date(info.last_used_at).toLocaleString() })
            : t('Klucz gotowy, czekam na pierwsze dane ze skrótu.')
          : t('Kroki, sen i masa ciała z iPhone’a przez aplikację Skróty.')}
      </span>
      {last.length > 0 && (
        <span className="small">
          {avg('steps') !== null && `${t('Kroki (śr. 7 dni)')}: ${avg('steps').toLocaleString()}`}
          {avg('steps') !== null && avg('sleep_min') !== null && ' · '}
          {avg('sleep_min') !== null && `${t('Sen (śr.)')}: ${fmtSleep(avg('sleep_min'))}`}
        </span>
      )}
      {token && (
        <div className="card" style={{ marginTop: 8 }}>
          <b className="small">{t('Twój klucz (widoczny tylko teraz, skopiuj go do skrótu):')}</b>
          <div className="health-key">{token}</div>
          <button className="btn small" onClick={() => copy(token)}>
            {t('Kopiuj klucz')}
          </button>
        </div>
      )}
      <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <button className="btn small primary" onClick={generate}>
          {info ? t('Nowy klucz') : t('Połącz z Apple Zdrowie')}
        </button>
        <button className="btn small" onClick={() => setHelp(!help)}>
          {t('Jak ustawić skrót')}
        </button>
        {info && (
          <button className="btn small danger" onClick={disconnect}>
            {t('Odłącz')}
          </button>
        )}
      </div>
      {err && <p className="err">{err}</p>}
      {help && (
        <ol className="small health-steps">
          <li>{t('Otwórz aplikację Skróty → zakładka Skróty → „+”.')}</li>
          <li>{t('Dodaj czynność „Znajdź próbki zdrowotne”: Typ = Kroki, Data początkowa = dzisiaj. Potem „Oblicz statystyki”: Suma.')}</li>
          <li>{t('Dodaj „Znajdź próbki zdrowotne”: Typ = Analiza snu, Wartość = Śpi, Data początkowa = w ostatnich 1 dniach. Potem „Pobierz szczegóły próbek zdrowotnych”: Czas trwania, i „Oblicz statystyki”: Suma.')}</li>
          <li>{t('Dodaj „Znajdź próbki zdrowotne”: Typ = Masa ciała, Sortuj wg Data początkowa, Od najnowszych, Limit 1.')}</li>
          <li>{t('Dodaj „Pobierz zawartość URL”: adres poniżej, Metoda POST, Treść żądania JSON z polami: token (Twój klucz), steps (suma kroków), sleep (suma snu), weight (masa ciała).')}</li>
          <li>{t('W zakładce Automatyzacja → „+” → Pora dnia, np. 22:00, codziennie → uruchom ten skrót, bez pytania.')}</li>
          <li>
            {t('Adres:')} <span className="health-key">{HEALTH_URL}</span>{' '}
            <button className="btn small" onClick={() => copy(HEALTH_URL)}>
              {t('Kopiuj adres')}
            </button>
          </li>
        </ol>
      )}
    </div>
  );
}
