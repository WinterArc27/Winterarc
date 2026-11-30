-- =====================================================
-- v14: nowe wspólne ćwiczenia. Bezpieczne do ponownego uruchomienia (dodaje tylko brakujące).
-- kind: zlozone = obciąża też partie pomocnicze w regeneracji; unilateral = dwa osobne źródła
-- ciężaru albo jedna ręka naraz.
-- =====================================================
insert into public.exercises (name, muscle_group, equipment, kind, unilateral)
select v.name, v.muscle_group, v.equipment, v.kind, v.unilateral
from (values
  ('Wiosłowanie hantlami na ławce skośnej',   'Plecy',  'hantle', 'zlozone',   true),  -- incline dumbbell row
  ('Uginanie bayesian na wyciągu',            'Biceps', 'wyciąg', 'izolowane', true),  -- bayesian curl
  ('Rotacja wewnętrzna ramienia na wyciągu',  'Barki',  'wyciąg', 'izolowane', true),  -- cable internal rotation
  ('Rotacja zewnętrzna ramienia na wyciągu',  'Barki',  'wyciąg', 'izolowane', true)   -- cable external rotation
) as v(name, muscle_group, equipment, kind, unilateral)
where not exists (select 1 from public.exercises e where e.name = v.name and e.owner_id is null);
