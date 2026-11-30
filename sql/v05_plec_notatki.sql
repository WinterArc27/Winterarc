-- v5: płeć w profilu (do wyrównania rankingów), trening nieudostępniony,
-- udostępnianie pojedynczych ćwiczeń ekipie, notatki przy ćwiczeniach.
-- Bezpieczne do ponownego uruchomienia. Nie zmienia ani nie usuwa istniejących danych:
-- dotychczasowe treningi zostają udostępnione całej ekipie.

-- 1. Płeć (opcjonalna): 'm' mężczyzna, 'k' kobieta, null = nie podano (liczone jak dotąd)
alter table public.profiles add column if not exists sex text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_sex_check') then
    alter table public.profiles add constraint profiles_sex_check check (sex is null or sex in ('m', 'k'));
  end if;
end $$;

-- 2. Trening może być nieudostępniony ('private')
alter table public.workouts drop constraint if exists workouts_visibility_check;
alter table public.workouts
  add constraint workouts_visibility_check check (visibility in ('private', 'crew', 'selected'));

-- 3. Notatka przy ćwiczeniu i udostępnienie pojedynczego ćwiczenia ekipie
alter table public.workout_exercises add column if not exists note text;
alter table public.workout_exercises add column if not exists shared_to_crew boolean not null default false;

-- 4. Kto może oglądać trening: właściciel, cała ekipa, wybrane osoby,
--    albo ekipa, jeśli udostępniono choć jedno ćwiczenie (wtedy aplikacja pokazuje tylko te ćwiczenia)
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
        or exists (select 1 from workout_exercises we where we.workout_id = w.id and we.shared_to_crew)
      )
  );
$$;
revoke all on function public.can_see_workout(uuid) from public, anon;
grant execute on function public.can_see_workout(uuid) to authenticated;

-- 5. Edycja treningu zapisuje też notatki i udostępnienie ćwiczeń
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
    insert into workout_exercises (workout_id, exercise_id, position, note, shared_to_crew)
    values (
      p_workout_id,
      (it->>'exercise_id')::uuid,
      pos,
      nullif(trim(coalesce(it->>'note', '')), ''),
      coalesce((it->>'shared_to_crew')::boolean, false)
    )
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
