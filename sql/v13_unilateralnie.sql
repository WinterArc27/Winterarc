-- =====================================================
-- v13: ćwiczenia unilateralne (ciężar z dwóch osobnych źródeł: 2 hantle, 2 wyciągi,
-- 2 strony maszyny, albo jedna ręka/noga naraz). Bezpieczne do ponownego uruchomienia.
-- exercises.unilateral = domyślne ustawienie ćwiczenia,
-- workout_exercises.unilateral = jak było w danym treningu (zmiana przez ⋯ na ekranie treningu).
-- =====================================================

alter table public.exercises add column if not exists unilateral boolean not null default false;
alter table public.workout_exercises add column if not exists unilateral boolean; -- null = jak domyślnie w ćwiczeniu

-- wszystkie wspólne ćwiczenia z hantlami, poza tymi z jedną hantlą trzymaną oburącz
update public.exercises set unilateral = true
where owner_id is null and equipment = 'hantle'
  and name not in ('Przysiad goblet', 'Pullover z hantlą', 'Hip thrust z hantlą', 'Przysiad sumo',
                   'Prostowanie ramienia hantlą nad głową');

-- wyciągi i maszyny z dwiema osobnymi stronami albo na jedną rękę/nogę
update public.exercises set unilateral = true
where owner_id is null and name in (
  'Rozpiętki na wyciągach', 'Krzyżowanie linek wyciągu górnego', 'Krzyżowanie linek wyciągu dolnego',
  'Unoszenie bokiem na wyciągu', 'Odwodzenie w tył na wyciągu', 'Wiosłowanie jednorącz na wyciągu',
  'Prostowanie ramienia jednorącz na wyciągu', 'Odkopy na wyciągu', 'Odwodzenie nogi na wyciągu',
  'Uginanie nóg jednonóż na maszynie', 'Wypychanie jednonóż na suwnicy', 'Odkopy na maszynie',
  'Odwodzenie nogi na maszynie', 'Wspięcia na palce jednonóż', 'Zwis na drążku jednorącz'
);

-- edycja zapisanego treningu przenosi też ustawienie unilateralnie
create or replace function public.replace_workout_sets(p_workout_id uuid, p_items jsonb)
returns void
language plpgsql
set search_path to 'public'
as $function$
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
    insert into workout_exercises (workout_id, exercise_id, position, note, shared_to_crew, photo_path, unilateral)
    values (
      p_workout_id,
      (it->>'exercise_id')::uuid,
      pos,
      nullif(trim(coalesce(it->>'note', '')), ''),
      coalesce((it->>'shared_to_crew')::boolean, false),
      nullif(it->>'photo_path', ''),
      (it->>'unilateral')::boolean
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
$function$;
