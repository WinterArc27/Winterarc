-- v4: udostępnianie treningów (cała ekipa / wybrane osoby) i reakcje (ogień, mięsień).
-- Bezpieczne do ponownego uruchomienia. Nie zmienia ani nie usuwa istniejących danych:
-- wszystkie dotychczasowe treningi zostają widoczne dla całej ekipy.
--
-- Ważne: rankingi, kalendarz i statystyki dalej liczą wszystkie treningi
-- (liczby są wspólne dla ekipy). Udostępnienie decyduje, kto widzi trening
-- w aktywności, może otworzyć jego szczegóły i dać reakcję.

-- 1. Komu pokazać trening
alter table public.workouts
  add column if not exists visibility text not null default 'crew';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'workouts_visibility_check') then
    alter table public.workouts
      add constraint workouts_visibility_check check (visibility in ('crew', 'selected'));
  end if;
end $$;

create table if not exists public.workout_shares (
  workout_id uuid not null references public.workouts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (workout_id, user_id)
);
alter table public.workout_shares enable row level security;

-- Czy zalogowany użytkownik może oglądać szczegóły treningu.
-- security definer, żeby polityki nie odwoływały się do siebie nawzajem.
create or replace function public.can_see_workout(p_workout_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from workouts w
    where w.id = p_workout_id
      and (
        w.user_id = auth.uid()
        or w.visibility = 'crew'
        or exists (select 1 from workout_shares s where s.workout_id = w.id and s.user_id = auth.uid())
      )
  );
$$;
revoke all on function public.can_see_workout(uuid) from public, anon;
grant execute on function public.can_see_workout(uuid) to authenticated;

drop policy if exists "udostepnienia: odczyt" on public.workout_shares;
create policy "udostepnienia: odczyt" on public.workout_shares
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid())
  );

drop policy if exists "udostepnienia: zapis wlasnych" on public.workout_shares;
create policy "udostepnienia: zapis wlasnych" on public.workout_shares
  for all to authenticated
  using (exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid()))
  with check (exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid()));

-- 2. Reakcje pod treningiem albo pod konkretnym ćwiczeniem
create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  workout_exercise_id uuid references public.workout_exercises(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('fire', 'muscle')),
  created_at timestamptz not null default now()
);
alter table public.reactions enable row level security;

create unique index if not exists reactions_unique
  on public.reactions (workout_id, coalesce(workout_exercise_id, '00000000-0000-0000-0000-000000000000'::uuid), user_id, kind);

drop policy if exists "reakcje: odczyt" on public.reactions;
create policy "reakcje: odczyt" on public.reactions
  for select to authenticated
  using (public.can_see_workout(workout_id));

drop policy if exists "reakcje: dodawanie" on public.reactions;
create policy "reakcje: dodawanie" on public.reactions
  for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_workout(workout_id));

drop policy if exists "reakcje: usuwanie wlasnych" on public.reactions;
create policy "reakcje: usuwanie wlasnych" on public.reactions
  for delete to authenticated
  using (user_id = auth.uid());
