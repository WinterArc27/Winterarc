-- =====================================================
-- v12: poprawione nazwy wspólnych ćwiczeń + odwodzenie i przywodzenie nóg na maszynie
-- Bezpieczne do ponownego uruchomienia: zmienia tylko nazwy, które jeszcze są stare,
-- i dodaje ćwiczenia, których brakuje. Treningi wskazują ćwiczenia po id, więc nic się nie gubi.
-- Własnych ćwiczeń użytkowników (owner_id nie jest null) nie rusza.
-- =====================================================

update public.exercises e
set name = v.new_name
from (values
  ('Wyciskanie na maszynie barki',          'Wyciskanie nad głowę na maszynie'),
  ('Wyciskanie na suwnicy Smitha (barki)',  'Wyciskanie nad głowę na suwnicy Smitha'),
  ('Uginanie na maszynie',                  'Uginanie ramion na maszynie'),
  ('Uginanie na modlitewniku',              'Uginanie ramion na modlitewniku'),
  ('Uginanie na wyciągu',                   'Uginanie ramion na wyciągu'),
  ('Uginanie ze sztangą łamaną',            'Uginanie ramion ze sztangą łamaną'),
  ('Uginanie ze sztangą stojąc',            'Uginanie ramion ze sztangą stojąc'),
  ('Spięcia na maszynie',                   'Spięcia brzucha na maszynie'),
  ('Spięcia na wyciągu klęcząc',            'Spięcia brzucha na wyciągu klęcząc'),
  ('Kółko do brzucha',                      'Kółko do brzucha (rollout)'),
  ('Krzyżowanie linek wyciągu dolnych',     'Krzyżowanie linek wyciągu dolnego'),
  ('Krzyżowanie linek wyciągu górnych',     'Krzyżowanie linek wyciągu górnego'),
  ('Rozpiętki na maszynie (peck deck)',     'Rozpiętki na maszynie (pec deck)'),
  ('Wspięcia na maszynie hack',             'Wspięcia na palce na maszynie hack'),
  ('Wspięcia na suwnicy',                   'Wspięcia na palce na suwnicy'),
  ('Wspięcia z hantlami',                   'Wspięcia na palce z hantlami'),
  ('Wspięcia z pochyleniem (donkey)',       'Wspięcia na palce w pochyleniu (donkey)'),
  ('Wspięcia ze sztangą',                   'Wspięcia na palce ze sztangą'),
  ('Prostowanie ramion z drążkiem V',       'Prostowanie ramion na wyciągu z drążkiem V'),
  ('Wyciskanie wąskim chwytem',             'Wyciskanie sztangi wąskim chwytem'),
  ('Dzień dobry ze sztangą',                'Dzień dobry (good morning)')
) as v(old_name, new_name)
where e.name = v.old_name
  and e.owner_id is null
  and not exists (select 1 from public.exercises x where x.name = v.new_name and x.owner_id is null);

insert into public.exercises (name, muscle_group, equipment, kind)
select v.name, v.muscle_group, v.equipment, v.kind
from (values
  ('Odwodzenie nóg na maszynie (abduktor)',  'Pośladki',    'maszyna', 'izolowane'),
  ('Przywodzenie nóg na maszynie (adduktor)', 'Czworogłowe', 'maszyna', 'izolowane')
) as v(name, muscle_group, equipment, kind)
where not exists (
  select 1 from public.exercises e where e.name = v.name and e.owner_id is null
);
