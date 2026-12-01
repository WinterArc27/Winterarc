// health-import: odbiera dane z Apple Zdrowie wysłane przez skrót iOS (Skróty → „Pobierz zawartość URL”, POST JSON).
// Ciało: { token, day?: "RRRR-MM-DD", steps?, sleep?, weight? } — liczby mogą być tekstem z jednostką ("72,5 kg").
// token = osobisty klucz z Profilu; porównujemy jego SHA-256 z health_tokens. Zapis kluczem serwisowym (env).
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Content-Type': 'application/json' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: cors });

// pierwsza liczba z tekstu: "8 432", "72,5 kg", 7.5
function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const m = String(v).replace(/\s(?=\d{3}\b)/g, '').replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

const warsawDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw' }).format(new Date());

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'POST' });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply(400, { ok: false, error: 'Zły format (oczekiwany JSON)' });
  }
  const token = String(body.token || '').trim();
  if (token.length < 20) return reply(401, { ok: false, error: 'Brak klucza' });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: tk } = await db.from('health_tokens').select('user_id').eq('token_hash', await sha256(token)).maybeSingle();
  if (!tk) return reply(401, { ok: false, error: 'Nieznany klucz' });
  const uid = tk.user_id;

  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(body.day || '')) ? String(body.day) : warsawDay();
  // kroki: jedna liczba albo lista wpisów ze skrótu (po jednym w wierszu) — sumujemy wiersze
  const stepLines = String(body.steps ?? '').split(/[\n;]+/).map((x) => num(x)).filter((x): x is number => x !== null);
  const steps = stepLines.length ? stepLines.reduce((a, b) => a + b, 0) : null;
  // sen: > 1440 = sekundy, <= 24 = godziny, inaczej minuty
  let sleep = num(body.sleep ?? body.sleep_min ?? body.sleep_h);
  if (sleep !== null) sleep = sleep > 1440 ? sleep / 60 : sleep <= 24 ? sleep * 60 : sleep;
  const weight = num(body.weight ?? body.weight_kg);
  const saved: Record<string, number> = {};

  if (steps !== null || sleep !== null) {
    const row: Record<string, unknown> = { user_id: uid, day, updated_at: new Date().toISOString() };
    if (steps !== null && steps >= 0 && steps < 200000) row.steps = saved.steps = Math.round(steps);
    if (sleep !== null && sleep >= 0 && sleep <= 1440) row.sleep_min = saved.sleep_min = Math.round(sleep);
    const { error } = await db.from('health_daily').upsert(row, { onConflict: 'user_id,day' });
    if (error) return reply(500, { ok: false, error: error.message });
  }

  if (weight !== null && weight > 20 && weight < 400) {
    const kg = Math.round(weight * 10) / 10;
    const { error } = await db.from('body_weights').upsert({ user_id: uid, day, weight_kg: kg }, { onConflict: 'user_id,day' });
    if (error) return reply(500, { ok: false, error: error.message });
    saved.weight_kg = kg;
    // najnowszy wpis wagi = masa ciała w profilu (tak jak w aplikacji)
    const { data: last } = await db.from('body_weights').select('day').eq('user_id', uid).not('weight_kg', 'is', null).order('day', { ascending: false }).limit(1).maybeSingle();
    if (!last || last.day <= day) await db.from('profiles').update({ body_weight_kg: kg }).eq('id', uid);
  }

  await db.from('health_tokens').update({ last_used_at: new Date().toISOString() }).eq('user_id', uid);
  // podgląd tego, co przysłał skrót (bez klucza), do sprawdzania ustawień skrótu
  const received = Object.fromEntries(Object.entries(body).filter(([k]) => k !== 'token').map(([k, v]) => [k, String(v).slice(0, 300)]));
  return reply(200, { ok: true, day, saved, received });
});
