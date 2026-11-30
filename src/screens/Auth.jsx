import { useState } from 'react';
import { supabase, setRemember, getRemember } from '../supabase';
import { useI18n } from '../i18n';

export default function Auth() {
  const { t, lang, setLang } = useI18n();
  const [remember, setRem] = useState(getRemember());
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '', code: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    setRemember(remember);
    let error;
    if (mode === 'login') {
      ({ error } = await supabase.auth.signInWithPassword({
        email: f.email.trim(),
        password: f.password,
      }));
    } else {
      ({ error } = await supabase.auth.signUp({
        email: f.email.trim(),
        password: f.password,
        options: { data: { name: f.name.trim(), invite_code: f.code.trim() } },
      }));
    }
    setBusy(false);
    if (error) {
      // zły kod zaproszenia kończy się błędem w bazie
      setErr(
        error.message.includes('Database error')
          ? t('Nieprawidłowy kod zaproszenia.')
          : error.message
      );
    }
  }

  return (
    <div className="content" style={{ paddingTop: 48 }}>
      <h1
        style={{
          color: 'var(--lime)',
          fontFamily: 'var(--display)',
          fontWeight: 800,
          fontSize: 64,
          lineHeight: 0.95,
          margin: '0 0 6px',
        }}
      >
        {t('Siłownia')}
      </h1>
      <p className="mute" style={{ marginTop: 0 }}>
        {t('Treningi i progres ekipy.')}
      </p>

      <div className="tabs">
        <button className={`chip ${lang === 'pl' ? 'on' : ''}`} onClick={() => setLang('pl')}>
          Polski
        </button>
        <button className={`chip ${lang === 'en' ? 'on' : ''}`} onClick={() => setLang('en')}>
          English
        </button>
      </div>

      <div className="tabs">
        <button className={`chip ${mode === 'login' ? 'on' : ''}`} onClick={() => setMode('login')}>
          {t('Logowanie')}
        </button>
        <button className={`chip ${mode === 'signup' ? 'on' : ''}`} onClick={() => setMode('signup')}>
          {t('Rejestracja')}
        </button>
      </div>

      <form onSubmit={submit}>
        {mode === 'signup' && (
          <label className="field">
            {t('Imię lub ksywka (widoczne dla ekipy)')}
            <input value={f.name} onChange={set('name')} required autoComplete="nickname" />
          </label>
        )}
        <label className="field">
          {t('E-mail')}
          <input type="email" value={f.email} onChange={set('email')} required autoComplete="email" />
        </label>
        <label className="field">
          {t('Hasło (min. 6 znaków)')}
          <input
            type="password"
            value={f.password}
            onChange={set('password')}
            required
            minLength={6}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
        </label>
        {mode === 'signup' && (
          <label className="field">
            {t('Kod zaproszenia (dostajesz go od właściciela)')}
            <input value={f.code} onChange={set('code')} required autoCapitalize="off" />
          </label>
        )}
        <label className="row small" style={{ marginBottom: 14 }}>
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRem(e.target.checked)}
            style={{ width: 22, height: 22 }}
          />
          {t('Zapamiętaj mnie na tym urządzeniu')}
        </label>
        {err && <p className="err">{err}</p>}
        <button className="btn primary block" disabled={busy}>
          {busy ? t('Chwila…') : mode === 'login' ? t('Zaloguj') : t('Załóż konto')}
        </button>
      </form>
    </div>
  );
}
