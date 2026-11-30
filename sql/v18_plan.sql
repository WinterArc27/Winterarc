-- v18: własny plan treningowy (kalendarz tygodnia na Start).
-- Każdy wpis to trening z planu: nazwa, kolor, dni tygodnia (1 = pon … 7 = nd) i lista ćwiczeń
-- [{ "id": <exercise_id>, "sets": <liczba serii> }]. Widzi i zmienia tylko właściciel.
-- Bezpieczne do ponownego uruchomienia. Nie zmienia istniejących danych.

create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  weekdays smallint[] not null default '{}',
  exercises jsonb not null default '[]'::jsonb,
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.workout_plans enable row level security;

drop policy if exists "plan: tylko wlasny" on public.workout_plans;
create policy "plan: tylko wlasny" on public.workout_plans
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
