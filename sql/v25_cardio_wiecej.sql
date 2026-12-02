-- v25: więcej wspólnych ćwiczeń cardio. Bezpieczne do ponownego uruchomienia.
insert into public.exercises (name, name_en, muscle_group, equipment, kind, owner_id, unilateral)
select v.name, v.name_en, 'Cardio', 'cardio', 'izolowane', null, false
from (values
  ('Chód pod górę (incline walk)', 'Incline walk'), ('Interwały (HIIT)', 'Intervals (HIIT)'), ('Sprinty', 'Sprints'),
  ('Air bike', 'Air bike'), ('SkiErg', 'SkiErg'), ('Spinning', 'Spin class'), ('Stepper', 'Stepper'),
  ('Worek bokserski', 'Heavy bag'), ('Nordic walking', 'Nordic walking'), ('Marsz z obciążeniem (rucking)', 'Rucking'),
  ('Rolki', 'Inline skating')
) as v(name, name_en)
where not exists (select 1 from public.exercises e where e.owner_id is null and e.name = v.name);
