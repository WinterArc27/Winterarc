-- v27: popularne sporty w partii Cardio (czas, opcjonalnie dystans/kcal/tętno). Bezpieczne do ponownego uruchomienia.
insert into public.exercises (name, name_en, muscle_group, equipment, kind, owner_id, unilateral)
select v.name, v.name_en, 'Cardio', 'cardio', 'izolowane', null, false
from (values
  ('Piłka nożna', 'Football (soccer)'), ('Koszykówka', 'Basketball'), ('Tenis', 'Tennis'), ('Siatkówka', 'Volleyball'),
  ('Padel', 'Padel'), ('Squash', 'Squash'), ('Badminton', 'Badminton'), ('Tenis stołowy', 'Table tennis'),
  ('Piłka ręczna', 'Handball'), ('Hokej', 'Hockey'), ('Wspinaczka', 'Climbing'), ('Sztuki walki', 'Martial arts'),
  ('Narty', 'Skiing'), ('Snowboard', 'Snowboarding'), ('Golf', 'Golf'), ('Taniec', 'Dancing')
) as v(name, name_en)
where not exists (select 1 from public.exercises e where e.owner_id is null and e.name = v.name);
