// sleep-import: sen z Apple Zdrowie przez skrót iOS (POST JSON: token, start, end, value). Zapisuje tylko health_daily.sleep_min.
// token = osobisty klucz z Profilu; porównujemy jego SHA-256 z health_tokens. Zapis kluczem serwisowym (env).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { nightsOf } from './sleep.js';

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

const warsawDay = (back: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw' }).format(new Date(Date.now() - back * 864e5));

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'POST' });
  const raw = await req.text();
  if (raw.length > 300000) return reply(413, { ok: false, error: 'Za dużo danych' });
  let body: Record<string, unknown>;
  try {
    body = Object.fromEntries(Object.entries(JSON.parse(raw)).map(([k, v]) => [k.trim().toLowerCase(), v]));
  } catch {
    return reply(400, { ok: false, error: 'Zły format (oczekiwany JSON)' });
  }
  const token = String(body.token || '').trim();
  if (token.length < 20) return reply(401, { ok: false, error: 'Brak klucza w polu token' });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: tk } = await db.from('health_tokens').select('user_id').eq('token_hash', await sha256(token)).maybeSingle();
  if (!tk) return reply(401, { ok: false, error: 'Nieznany klucz' });

  const { nights, error } = nightsOf(body as { start: unknown; end: unknown; value: unknown });
  if (error || !nights) return reply(422, { ok: false, error });
  // tylko 3 ostatnie noce: starsza mogła przyjść ucięta; poniżej 2 h = zegarek zdjęty, nie prawdziwa noc
  const days = [0, 1, 2].map(warsawDay).filter((d) => nights[d] >= 120 && nights[d] <= 1440);
  if (days.length) {
    const rows = days.map((day) => ({ user_id: tk.user_id, day, sleep_min: nights[day], updated_at: new Date().toISOString() }));
    const { error: e } = await db.from('health_daily').upsert(rows, { onConflict: 'user_id,day' });
    if (e) return reply(500, { ok: false, error: e.message });
  }
  await db.from('health_tokens').update({ last_used_at: new Date().toISOString() }).eq('user_id', tk.user_id);
  return reply(200, { ok: true, zapisane: Object.fromEntries(days.map((d) => [d, `${Math.floor(nights[d] / 60)} h ${nights[d] % 60} min`])) });
});
