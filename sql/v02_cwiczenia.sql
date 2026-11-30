-- =====================================================
-- Dodatkowe ćwiczenia (etap 2)
-- Wklej w Supabase: SQL Editor -> New query -> Run
-- Bezpieczne do ponownego uruchomienia: pomija ćwiczenia, które już są.
-- =====================================================

insert into public.exercises (name, muscle_group, equipment, kind)
select v.name, v.muscle_group, v.equipment, v.kind
from (values
-- Klatka
('Wyciskanie sztangi głową w dół',        'Klatka', 'sztanga',    'zlozone'),
('Wyciskanie hantli głową w dół',         'Klatka', 'hantle',     'zlozone'),
('Wyciskanie hantli neutralnym chwytem',  'Klatka', 'hantle',     'zlozone'),
('Wyciskanie na suwnicy Smitha',          'Klatka', 'maszyna',    'zlozone'),
('Rozpiętki na maszynie (peck deck)',     'Klatka', 'maszyna',    'izolowane'),
('Krzyżowanie linek wyciągu górnych',     'Klatka', 'wyciąg',     'izolowane'),
('Krzyżowanie linek wyciągu dolnych',     'Klatka', 'wyciąg',     'izolowane'),
('Pompki',                                'Klatka', 'masa ciała', 'zlozone'),
('Pompki na skosie',                      'Klatka', 'masa ciała', 'zlozone'),
('Pullover z hantlą',                     'Klatka', 'hantle',     'izolowane'),
-- Plecy
('Podciąganie podchwytem',                'Plecy', 'masa ciała',  'zlozone'),
('Podciąganie neutralnym chwytem',        'Plecy', 'masa ciała',  'zlozone'),
('Ściąganie drążka podchwytem',           'Plecy', 'wyciąg',      'zlozone'),
('Ściąganie drążka wąskim chwytem',       'Plecy', 'wyciąg',      'zlozone'),
('Wiosłowanie T-bar',                     'Plecy', 'sztanga',     'zlozone'),
('Wiosłowanie na maszynie',               'Plecy', 'maszyna',     'zlozone'),
('Wiosłowanie Pendlaya',                  'Plecy', 'sztanga',     'zlozone'),
('Wiosłowanie jednorącz na wyciągu',      'Plecy', 'wyciąg',      'zlozone'),
('Pullover na wyciągu',                   'Plecy', 'wyciąg',      'izolowane'),
('Szrugsy ze sztangą',                    'Plecy', 'sztanga',     'izolowane'),
('Szrugsy z hantlami',                    'Plecy', 'hantle',      'izolowane'),
('Prostowanie grzbietu na ławce rzymskiej','Plecy', 'masa ciała', 'izolowane'),
-- Barki
('Wyciskanie Arnolda',                    'Barki', 'hantle',      'zlozone'),
('Wyciskanie na suwnicy Smitha (barki)',  'Barki', 'maszyna',     'zlozone'),
('Unoszenie hantli przodem',              'Barki', 'hantle',      'izolowane'),
('Unoszenie bokiem na wyciągu',           'Barki', 'wyciąg',      'izolowane'),
('Unoszenie bokiem na maszynie',          'Barki', 'maszyna',     'izolowane'),
('Odwrotne rozpiętki na maszynie',        'Barki', 'maszyna',     'izolowane'),
('Odwodzenie w tył na wyciągu',           'Barki', 'wyciąg',      'izolowane'),
('Przyciąganie sztangi wzdłuż tułowia',   'Barki', 'sztanga',     'zlozone'),
-- Biceps
('Uginanie ze sztangą łamaną',            'Biceps', 'sztanga',    'izolowane'),
('Uginanie hantli na ławce skośnej',      'Biceps', 'hantle',     'izolowane'),
('Uginanie koncentryczne',                'Biceps', 'hantle',     'izolowane'),
('Uginanie młotkowe na wyciągu z liną',   'Biceps', 'wyciąg',     'izolowane'),
('Uginanie na maszynie',                  'Biceps', 'maszyna',    'izolowane'),
('Podciąganie podchwytem wąsko',          'Biceps', 'masa ciała', 'zlozone'),
-- Triceps
('Prostowanie ramion liną na wyciągu',    'Triceps', 'wyciąg',    'izolowane'),
('Prostowanie ramion z drążkiem V',       'Triceps', 'wyciąg',    'izolowane'),
('Prostowanie ramienia jednorącz na wyciągu','Triceps', 'wyciąg', 'izolowane'),
('Wyciskanie francuskie hantlami',        'Triceps', 'hantle',    'izolowane'),
('Prostowanie ramienia w opadzie z hantlą','Triceps', 'hantle',   'izolowane'),
('Pompki diamentowe',                     'Triceps', 'masa ciała','zlozone'),
('Dipy na poręczach',                     'Triceps', 'masa ciała','zlozone'),
-- Przedramiona
('Uginanie odwrotne ze sztangą',          'Przedramiona', 'sztanga', 'izolowane'),
('Uginanie nadgarstków z hantlą',         'Przedramiona', 'hantle',  'izolowane'),
('Zwis na drążku jednorącz',              'Przedramiona', 'masa ciała','izolowane'),
-- Brzuch
('Allahy na wyciągu',                     'Brzuch', 'wyciąg',     'izolowane'),
('Brzuszki',                              'Brzuch', 'masa ciała', 'izolowane'),
('Unoszenie nóg leżąc',                   'Brzuch', 'masa ciała', 'izolowane'),
('Russian twist',                         'Brzuch', 'masa ciała', 'izolowane'),
('Kółko do brzucha',                      'Brzuch', 'masa ciała', 'izolowane'),
('Deska boczna',                          'Brzuch', 'masa ciała', 'izolowane'),
-- Czworogłowe
('Przysiad na suwnicy Smitha',            'Czworogłowe', 'maszyna', 'zlozone'),
('Hack squat',                            'Czworogłowe', 'maszyna', 'zlozone'),
('Przysiad na maszynie',                  'Czworogłowe', 'maszyna', 'zlozone'),
('Przysiad goblet',                       'Czworogłowe', 'hantle',  'zlozone'),
('Wykroki ze sztangą',                    'Czworogłowe', 'sztanga', 'zlozone'),
('Wejścia na podwyższenie',               'Czworogłowe', 'hantle',  'zlozone'),
('Wypychanie jednonóż na suwnicy',        'Czworogłowe', 'maszyna', 'zlozone'),
-- Dwugłowe uda
('Martwy ciąg na prostych nogach',        'Dwugłowe uda', 'sztanga', 'zlozone'),
('Martwy ciąg rumuński z hantlami',       'Dwugłowe uda', 'hantle',  'zlozone'),
('Uginanie nóg jednonóż na maszynie',     'Dwugłowe uda', 'maszyna', 'izolowane'),
('Nordic curl',                           'Dwugłowe uda', 'masa ciała','izolowane'),
-- Pośladki
('Hip thrust na maszynie',                'Pośladki', 'maszyna',  'zlozone'),
('Hip thrust z hantlą',                   'Pośladki', 'hantle',   'zlozone'),
('Przysiad sumo',                         'Pośladki', 'hantle',   'zlozone'),
('Martwy ciąg sumo',                      'Pośladki', 'sztanga',  'zlozone'),
('Odwodzenie nogi na wyciągu',            'Pośladki', 'wyciąg',   'izolowane'),
('Odkopy na maszynie',                    'Pośladki', 'maszyna',  'izolowane'),
-- Łydki
('Wspięcia na palce jednonóż',            'Łydki', 'masa ciała',  'izolowane'),
('Wspięcia z pochyleniem (donkey)',       'Łydki', 'maszyna',     'izolowane'),
('Wspięcia na maszynie hack',             'Łydki', 'maszyna',     'izolowane'),
('Wspięcia z hantlami',                   'Łydki', 'hantle',      'izolowane')
) as v(name, muscle_group, equipment, kind)
where not exists (
  select 1 from public.exercises e
  where e.name = v.name and e.owner_id is null
);
