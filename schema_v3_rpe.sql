-- v3: RPE przy seriach, wybór RPE/RIR w profilu, edycja zapisanych treningów.
-- Bezpieczne do ponownego uruchomienia. Nie zmienia ani nie usuwa istniejących danych.
-- (Zastosowane w bazie 30.11.2026.)

-- 1. RPE serii. W bazie zawsze RPE 6-10 co 0,5; RIR zapisujemy jako 10 - RIR.
alter table public.sets add column if not exists rpe numeric;

alter table public.sets drop constraint if exists sets_rpe_check;
alter table public.sets
  add constraint sets_rpe_check
  check (rpe is null or (rpe >= 6 and rpe <= 10 and (rpe * 2) = floor(rpe * 2)));

comment on column public.sets.rpe is 'RPE 6-10 co 0,5 (RIR zapisywane jako 10 - RIR); null = nie podano';

-- 2. Jak użytkownik wpisuje wysiłek: RPE albo RIR.
alter table public.profiles
  add column if not exists effort_mode text not null default 'rpe';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_effort_mode_check') then
    alter table public.profiles
      add constraint profiles_effort_mode_check check (effort_mode in ('rpe', 'rir'));
  end if;
end $$;

-- 3. Edycja zapisanego treningu: podmiana ćwiczeń i serii w jednej transakcji.
-- security invoker: działa z uprawnieniami użytkownika, więc RLS dalej obowiązuje
-- (można zmieniać tylko własne treningi).
create or replace function public.replace_workout_sets(p_workout_id uuid, p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  it jsonb;
  s jsonb;
  we_id uuid;
  pos int := 0;
  n int;
begin
  if not exists (select 1 from workouts where id = p_workout_id and user_id = auth.uid()) then
    raise exception 'Brak dostępu do tego treningu';
  end if;

  delete from workout_exercises where workout_id = p_workout_id;

  for it in select value from jsonb_array_elements(p_items) loop
    insert into workout_exercises (workout_id, exercise_id, position)
    values (p_workout_id, (it->>'exercise_id')::uuid, pos)
    returning id into we_id;

    n := 1;
    for s in select value from jsonb_array_elements(it->'sets') loop
      insert into sets (workout_exercise_id, set_number, weight_kg, reps, rpe, is_warmup)
      values (
        we_id,
        n,
        coalesce((s->>'weight_kg')::numeric, 0),
        coalesce((s->>'reps')::int, 0),
        nullif(s->>'rpe', '')::numeric,
        coalesce((s->>'is_warmup')::boolean, false)
      );
      n := n + 1;
    end loop;
    pos := pos + 1;
  end loop;
end;
$$;

revoke all on function public.replace_workout_sets(uuid, jsonb) from public, anon;
grant execute on function public.replace_workout_sets(uuid, jsonb) to authenticated;
