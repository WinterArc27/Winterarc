-- v6: komentarze pod treningami i ćwiczeniami, motyw (jasny/ciemny/jak urządzenie) i kolor akcentu.
-- Bezpieczne do ponownego uruchomienia. Nie zmienia ani nie usuwa istniejących danych.

-- 1. Komentarze: te same zasady co reakcje (kto widzi trening, ten może komentować)
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  workout_exercise_id uuid references public.workout_exercises(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.comments enable row level security;
create index if not exists comments_workout_idx on public.comments (workout_id, created_at);

drop policy if exists "komentarze: odczyt" on public.comments;
create policy "komentarze: odczyt" on public.comments
  for select to authenticated
  using (public.can_see_workout(workout_id));

drop policy if exists "komentarze: dodawanie" on public.comments;
create policy "komentarze: dodawanie" on public.comments
  for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_workout(workout_id));

-- usunąć komentarz może autor albo właściciel treningu
drop policy if exists "komentarze: usuwanie" on public.comments;
create policy "komentarze: usuwanie" on public.comments
  for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid())
  );

-- 2. Wygląd aplikacji (każdy ustawia dla siebie)
alter table public.profiles add column if not exists theme text not null default 'dark';
alter table public.profiles add column if not exists accent text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_theme_check') then
    alter table public.profiles add constraint profiles_theme_check check (theme in ('dark', 'light', 'system'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_accent_check') then
    alter table public.profiles add constraint profiles_accent_check check (accent is null or accent ~ '^#[0-9a-fA-F]{6}$');
  end if;
end $$;
