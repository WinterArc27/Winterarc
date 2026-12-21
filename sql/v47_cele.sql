-- v47: cele siłowe (prywatne, tylko właściciel). Cel = ćwiczenie, ciężar × powtórzenia, termin.
-- Postęp i prognoza liczą się w aplikacji z historii treningów. Bezpieczne do ponownego uruchomienia.
create table if not exists public.strength_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  target_kg numeric not null check (target_kg > 0 and target_kg <= 1000),
  target_reps int not null default 1 check (target_reps between 1 and 30),
  deadline date not null,
  created_at timestamptz not null default now(),
  achieved_at timestamptz
);
alter table public.strength_goals enable row level security;
create index if not exists strength_goals_user_idx on public.strength_goals (user_id, created_at desc);

drop policy if exists "strength_goals: tylko wlasne" on public.strength_goals;
create policy "strength_goals: tylko wlasne" on public.strength_goals
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
