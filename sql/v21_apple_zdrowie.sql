-- v21: dane z Apple Zdrowie przez Skróty iOS (kroki, sen, masa ciała).
-- health_daily: dzienne kroki i sen (minuty), widzi tylko właściciel.
-- health_tokens: skrót SHA-256 osobistego klucza (sam klucz zna tylko użytkownik i jego skrót w Skrótach).
-- Zapis robi funkcja health-import (klucz serwisowy po stronie serwera). Bezpieczne do ponownego uruchomienia.
create table if not exists public.health_daily (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  steps int check (steps is null or (steps >= 0 and steps < 200000)),
  sleep_min int check (sleep_min is null or (sleep_min >= 0 and sleep_min <= 1440)),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.health_daily enable row level security;
drop policy if exists "zdrowie: tylko wlasne" on public.health_daily;
create policy "zdrowie: tylko wlasne" on public.health_daily
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.health_tokens (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.health_tokens enable row level security;
drop policy if exists "klucz zdrowia: tylko wlasny" on public.health_tokens;
create policy "klucz zdrowia: tylko wlasny" on public.health_tokens
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
