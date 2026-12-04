-- v38: scalenie podobnych wspólnych ćwiczeń (decyzje właściciela). Wyniki i plany przechodzą na docelowe,
-- stare ćwiczenie znika. Bezpieczne do ponownego uruchomienia.
do $$
declare
  p text[];
  pairs text[][] := array[
    ['Wyciskanie hantli neutralnym chwytem', 'Wyciskanie hantli leżąc'],
    ['Wiosłowanie na maszynie neutralnym chwytem', 'Wiosłowanie na maszynie'],
    ['Pompki na poręczach', 'Dipy na poręczach'],
    ['Dipy z obciążeniem', 'Dipy na poręczach'],
    ['Brzuszki na ławce skośnej w dół z obciążeniem', 'Brzuszki na ławce skośnej w dół'],
    ['Russian twist z obciążeniem', 'Russian twist'],
    ['Wspięcia na palce na maszynie hack', 'Wspięcia na palce stojąc']
  ];
  old_id uuid; new_id uuid;
begin
  foreach p slice 1 in array pairs loop
    old_id := (select id from exercises where owner_id is null and name = p[1]);
    new_id := (select id from exercises where owner_id is null and name = p[2]);
    continue when old_id is null or new_id is null;
    update workout_exercises set exercise_id = new_id where exercise_id = old_id;
    update workout_plans set exercises = replace(exercises::text, old_id::text, new_id::text)::jsonb
      where exercises::text like '%' || old_id::text || '%';
    update plan_shares set payload = replace(payload::text, old_id::text, new_id::text)::jsonb
      where payload::text like '%' || old_id::text || '%';
    delete from exercises where id = old_id;
  end loop;
end $$;
