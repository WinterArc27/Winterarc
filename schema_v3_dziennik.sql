-- =====================================================
-- Dziennik snu i kroków (etap 2)
-- Wklej w Supabase: SQL Editor -> New query -> Run
-- Bezpieczne do ponownego uruchomienia.
-- Wpisy widzi tylko ich właściciel (inni w ekipie ich nie widzą).
-- =====================================================

create table if not exists public.daily_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  sleep_hours numeric(3,1) check (sleep_hours is null or (sleep_hours >= 0 and sleep_hours <= 24)),
  steps int check (steps is null or steps >= 0),
  primary key (user_id, day)
);

alter table public.daily_log enable row level security;

drop policy if exists "dziennik: odczyt własnych" on public.daily_log;
create policy "dziennik: odczyt własnych" on public.daily_log
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "dziennik: dodawanie własnych" on public.daily_log;
create policy "dziennik: dodawanie własnych" on public.daily_log
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "dziennik: edycja własnych" on public.daily_log;
create policy "dziennik: edycja własnych" on public.daily_log
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "dziennik: usuwanie własnych" on public.daily_log;
create policy "dziennik: usuwanie własnych" on public.daily_log
  for delete to authenticated using (user_id = auth.uid());
