-- v22: cardio. Serie cardio mają czas (s), dystans (km), kalorie i średnie tętno zamiast ciężaru i powtórzeń.
-- Nowe wspólne ćwiczenia w partii „Cardio” (sprzęt „cardio”). replace_workout_sets przenosi nowe pola.
-- Bezpieczne do ponownego uruchomienia.
alter table public.sets add column if not exists duration_sec int check (duration_sec is null or (duration_sec >= 0 and duration_sec <= 86400));
alter table public.sets add column if not exists distance_km numeric(7, 2) check (distance_km is null or (distance_km >= 0 and distance_km < 1000));
alter table public.sets add column if not exists kcal int check (kcal is null or (kcal >= 0 and kcal < 20000));
alter table public.sets add column if not exists avg_hr int check (avg_hr is null or (avg_hr >= 30 and avg_hr <= 250));

insert into public.exercises (name, name_en, muscle_group, equipment, kind, owner_id, unilateral)
select v.name, v.name_en, 'Cardio', 'cardio', 'izolowane', null, false
from (values
  ('Bieżnia', 'Treadmill'), ('Bieg na zewnątrz', 'Outdoor run'), ('Chód', 'Walk'),
  ('Rower stacjonarny', 'Stationary bike'), ('Rower na zewnątrz', 'Outdoor cycling'),
  ('Orbitrek', 'Elliptical'), ('Wioślarz', 'Rowing machine'), ('Schody', 'Stair climber'),
  ('Skakanka', 'Jump rope'), ('Pływanie', 'Swimming')
) as v(name, name_en)
where not exists (select 1 from public.exercises e where e.owner_id is null and e.name = v.name);

create or replace function public.replace_workout_sets(p_workout_id uuid, p_items jsonb)
returns void language plpgsql set search_path to 'public' as $function$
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
    insert into workout_exercises (workout_id, exercise_id, position, note, shared_to_crew, photo_path, unilateral, superset_group, pulley_ratio)
    values (
      p_workout_id, (it->>'exercise_id')::uuid, pos,
      nullif(trim(coalesce(it->>'note', '')), ''),
      coalesce((it->>'shared_to_crew')::boolean, false),
      nullif(it->>'photo_path', ''),
      (it->>'unilateral')::boolean,
      nullif(it->>'superset_group', '')::smallint,
      least(4, greatest(1, coalesce(nullif(it->>'pulley_ratio', '')::int, 1)))
    ) returning id into we_id;
    n := 1;
    for s in select value from jsonb_array_elements(it->'sets') loop
      insert into sets (workout_exercise_id, set_number, weight_kg, reps, rpe, is_warmup, duration_sec, distance_km, kcal, avg_hr)
      values (
        we_id, n,
        coalesce((s->>'weight_kg')::numeric, 0),
        coalesce((s->>'reps')::int, 0),
        nullif(s->>'rpe', '')::numeric,
        coalesce((s->>'is_warmup')::boolean, false),
        nullif(s->>'duration_sec', '')::int,
        nullif(s->>'distance_km', '')::numeric,
        nullif(s->>'kcal', '')::int,
        nullif(s->>'avg_hr', '')::int
      );
      n := n + 1;
    end loop;
    pos := pos + 1;
  end loop;
end;
$function$;
revoke all on function public.replace_workout_sets(uuid, jsonb) from public, anon;
grant execute on function public.replace_workout_sets(uuid, jsonb) to authenticated;
