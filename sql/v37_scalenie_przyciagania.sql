-- v37: „Przyciąganie na maszynie” scalone ze „Ściąganie drążka do klatki” (prośba właściciela).
-- Wyniki i plany przechodzą na ściąganie, potem stare ćwiczenie znika. Bezpieczne do ponownego uruchomienia.
do $$
declare
  old_id uuid := (select id from exercises where owner_id is null and name = 'Przyciąganie na maszynie');
  new_id uuid := (select id from exercises where owner_id is null and name = 'Ściąganie drążka do klatki');
begin
  if old_id is null or new_id is null then return; end if;
  update workout_exercises set exercise_id = new_id where exercise_id = old_id;
  update workout_plans set exercises = replace(exercises::text, old_id::text, new_id::text)::jsonb
    where exercises::text like '%' || old_id::text || '%';
  update plan_shares set payload = replace(payload::text, old_id::text, new_id::text)::jsonb
    where payload::text like '%' || old_id::text || '%';
  delete from exercises where id = old_id;
end $$;
