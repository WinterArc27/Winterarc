-- =====================================================
-- Etap 16: superserie, układ bloczków, język, angielskie nazwy ćwiczeń
-- Bezpieczne do ponownego uruchomienia (nic nie kasuje, nic nie nadpisuje poza name_en).
-- =====================================================

-- 1. Nowe kolumny (istniejące tabele mają już RLS i polityki, kolumny z nich korzystają)
alter table public.exercises add column if not exists name_en text;

-- superseria: ćwiczenia z tym samym numerem w jednym treningu są połączone, kolejność = position
alter table public.workout_exercises add column if not exists superset_group smallint;

-- układ bloczków 1:1 / 2:1 / 3:1 / 4:1, domyślnie 1 (jedna linka)
alter table public.workout_exercises add column if not exists pulley_ratio smallint not null default 1;

-- język aplikacji wybrany w Profilu
alter table public.profiles add column if not exists language text not null default 'pl';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'workout_exercises_pulley_ratio_chk') then
    alter table public.workout_exercises
      add constraint workout_exercises_pulley_ratio_chk check (pulley_ratio between 1 and 4);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_language_chk') then
    alter table public.profiles
      add constraint profiles_language_chk check (language in ('pl', 'en'));
  end if;
end $$;

-- 2. Nowe ćwiczenia wspólne (pomija te, które już są)
insert into public.exercises (name, name_en, muscle_group, equipment, kind)
select v.name, v.name_en, v.muscle_group, v.equipment, v.kind
from (values
('Ściąganie izolateralne wąskim chwytem na maszynie', 'Iso-Lateral Close Grip Pulldown', 'Plecy',        'maszyna',    'zlozone'),
('Wiosłowanie na maszynie neutralnym chwytem',        'Neutral Grip Seated Machine Row', 'Plecy',        'maszyna',    'zlozone'),
('Szrugsy na suwnicy Smitha',                         'Smith Machine Shrug',             'Plecy',        'maszyna',    'izolowane'),
('Martwy ciąg z trap barem',                          'Trap Bar Deadlift',               'Plecy',        'sztanga',    'zlozone'),
('Wiosłowanie sztangą podchwytem',                    'Underhand Barbell Row',           'Plecy',        'sztanga',    'zlozone'),
('Pullover na maszynie',                              'Pullover Machine',                'Plecy',        'maszyna',    'izolowane'),
('Ściąganie drążka jednorącz na wyciągu',             'Single Arm Lat Pulldown',         'Plecy',        'wyciąg',     'zlozone'),
('Wiosłowanie hantlą z podparciem klatki',            'Chest Supported Dumbbell Row',    'Plecy',        'hantle',     'zlozone'),
('Wyciskanie izolateralne nad głowę na maszynie',     'Iso-Lateral Shoulder Press',      'Barki',        'maszyna',    'zlozone'),
('Wyciskanie hantli nad głowę jednorącz',             'Single Arm Dumbbell Shoulder Press','Barki',      'hantle',     'zlozone'),
('Dipy na maszynie z talerzami',                      'Plate Loaded Machine Dip',        'Triceps',      'maszyna',    'zlozone'),
('Dipy z obciążeniem',                                'Weighted Dips',                   'Triceps',      'masa ciała', 'zlozone'),
('Prostowanie ramion liną znad głowy na wyciągu',     'Rope Overhead Extension',         'Triceps',      'wyciąg',     'izolowane'),
('Prostowanie ramion na maszynie',                    'Triceps Extension Machine',       'Triceps',      'maszyna',    'izolowane'),
('Uginanie ramion na modlitewniku na maszynie',       'Preacher Curl Machine',           'Biceps',       'maszyna',    'izolowane'),
('Uginanie hantli siedząc',                           'Seated Dumbbell Curl',            'Biceps',       'hantle',     'izolowane'),
('Uginanie młotkowe na ławce skośnej',                'Incline Dumbbell Hammer Curl',    'Biceps',       'hantle',     'izolowane'),
('Wyciskanie izolateralne na maszynie',               'Iso-Lateral Chest Press',         'Klatka',       'maszyna',    'zlozone'),
('Wyciskanie na skosie na suwnicy Smitha',            'Incline Smith Machine Bench Press','Klatka',      'maszyna',    'zlozone'),
('Wyciskanie na skosie na maszynie',                  'Incline Chest Press Machine',     'Klatka',       'maszyna',    'zlozone'),
('Rozpiętki na skosie z hantlami',                    'Incline Dumbbell Fly',            'Klatka',       'hantle',     'izolowane'),
('Uginanie nóg stojąc jednonóż',                      'Standing Single Leg Curl',        'Dwugłowe uda', 'maszyna',    'izolowane'),
('Przysiad pendulum',                                 'Pendulum Squat',                  'Czworogłowe',  'maszyna',    'zlozone'),
('Prostowanie nóg jednonóż na maszynie',              'Single Leg Extension',            'Czworogłowe',  'maszyna',    'izolowane'),
('Russian twist z obciążeniem',                       'Weighted Russian Twist',          'Brzuch',       'masa ciała', 'izolowane'),
('Brzuszki na ławce skośnej w dół',                   'Decline Sit-Up',                  'Brzuch',       'masa ciała', 'izolowane'),
('Brzuszki na ławce skośnej w dół z obciążeniem',     'Weighted Decline Sit-Up',         'Brzuch',       'masa ciała', 'izolowane'),
('Unoszenie kolan w zwisie',                          'Hanging Knee Raise',              'Brzuch',       'masa ciała', 'izolowane')
) as v(name, name_en, muscle_group, equipment, kind)
where not exists (
  select 1 from public.exercises e
  where e.name = v.name and e.owner_id is null
);

-- 3. Angielskie nazwy wspólnych ćwiczeń (tak, jak nazywają się naprawdę na siłowni)
update public.exercises e
set name_en = v.en
from (values
-- Barki
('Face pull', 'Face Pull'),
('Odwodzenie w tył na wyciągu', 'Cable Rear Delt Fly'),
('Odwrotne rozpiętki na maszynie', 'Rear Delt Fly Machine'),
('Przyciąganie sztangi wzdłuż tułowia', 'Barbell Upright Row'),
('Rotacja wewnętrzna ramienia na wyciągu', 'Cable Internal Rotation'),
('Rotacja zewnętrzna ramienia na wyciągu', 'Cable External Rotation'),
('Unoszenie bokiem na maszynie', 'Machine Lateral Raise'),
('Unoszenie bokiem na wyciągu', 'Cable Lateral Raise'),
('Unoszenie hantli bokiem', 'Dumbbell Lateral Raise'),
('Unoszenie hantli przodem', 'Dumbbell Front Raise'),
('Unoszenie hantli w opadzie', 'Dumbbell Rear Delt Fly'),
('Wyciskanie Arnolda', 'Arnold Press'),
('Wyciskanie hantli siedząc', 'Seated Dumbbell Shoulder Press'),
('Wyciskanie nad głowę na maszynie', 'Shoulder Press Machine'),
('Wyciskanie nad głowę na suwnicy Smitha', 'Smith Machine Shoulder Press'),
('Wyciskanie żołnierskie', 'Military Press'),
-- Biceps
('Podciąganie podchwytem wąsko', 'Close Grip Chin-Up'),
('Uginanie bayesian na wyciągu', 'Bayesian Cable Curl'),
('Uginanie hantli na ławce skośnej', 'Incline Dumbbell Curl'),
('Uginanie hantli naprzemiennie', 'Alternating Dumbbell Curl'),
('Uginanie koncentryczne', 'Concentration Curl'),
('Uginanie młotkowe', 'Hammer Curl'),
('Uginanie młotkowe na wyciągu z liną', 'Cable Rope Hammer Curl'),
('Uginanie ramion na maszynie', 'Biceps Curl Machine'),
('Uginanie ramion na modlitewniku', 'Preacher Curl'),
('Uginanie ramion na wyciągu', 'Cable Curl'),
('Uginanie ramion ze sztangą łamaną', 'EZ-Bar Curl'),
('Uginanie ramion ze sztangą stojąc', 'Barbell Curl'),
-- Brzuch
('Allahy na wyciągu', 'Standing Cable Crunch'),
('Brzuszki', 'Crunch'),
('Deska boczna', 'Side Plank'),
('Kółko do brzucha (rollout)', 'Ab Wheel Rollout'),
('Plank', 'Plank'),
('Rowerek', 'Bicycle Crunch'),
('Russian twist', 'Russian Twist'),
('Spięcia brzucha na maszynie', 'Ab Crunch Machine'),
('Spięcia brzucha na wyciągu klęcząc', 'Kneeling Cable Crunch'),
('Unoszenie nóg leżąc', 'Lying Leg Raise'),
('Unoszenie nóg w zwisie', 'Hanging Leg Raise'),
-- Czworogłowe
('Hack squat', 'Hack Squat'),
('Prostowanie nóg na maszynie', 'Leg Extension'),
('Przysiad bułgarski', 'Bulgarian Split Squat'),
('Przysiad goblet', 'Goblet Squat'),
('Przysiad na maszynie', 'Squat Machine'),
('Przysiad na suwnicy Smitha', 'Smith Machine Squat'),
('Przysiad przedni', 'Front Squat'),
('Przysiad ze sztangą', 'Barbell Back Squat'),
('Przywodzenie nóg na maszynie (adduktor)', 'Hip Adduction Machine'),
('Wejścia na podwyższenie', 'Dumbbell Step-Up'),
('Wykroki z hantlami', 'Dumbbell Lunge'),
('Wykroki ze sztangą', 'Barbell Lunge'),
('Wypychanie jednonóż na suwnicy', 'Single Leg Press'),
('Wypychanie na suwnicy', 'Leg Press'),
-- Dwugłowe uda
('Dzień dobry (good morning)', 'Good Morning'),
('Martwy ciąg na prostych nogach', 'Stiff-Leg Deadlift'),
('Martwy ciąg rumuński', 'Romanian Deadlift'),
('Martwy ciąg rumuński z hantlami', 'Dumbbell Romanian Deadlift'),
('Nordic curl', 'Nordic Hamstring Curl'),
('Uginanie nóg jednonóż na maszynie', 'Single Leg Curl Machine'),
('Uginanie nóg leżąc', 'Lying Leg Curl'),
('Uginanie nóg siedząc', 'Seated Leg Curl'),
-- Klatka
('Krzyżowanie linek wyciągu dolnego', 'Low-to-High Cable Fly'),
('Krzyżowanie linek wyciągu górnego', 'High-to-Low Cable Fly'),
('Pompki', 'Push-Up'),
('Pompki na poręczach', 'Chest Dip'),
('Pompki na skosie', 'Incline Push-Up'),
('Pullover z hantlą', 'Dumbbell Pullover'),
('Rozpiętki na maszynie (pec deck)', 'Pec Deck Machine'),
('Rozpiętki na wyciągach', 'Cable Fly'),
('Rozpiętki z hantlami', 'Dumbbell Fly'),
('Wyciskanie hantli głową w dół', 'Decline Dumbbell Press'),
('Wyciskanie hantli leżąc', 'Dumbbell Bench Press'),
('Wyciskanie hantli na skosie', 'Incline Dumbbell Press'),
('Wyciskanie hantli neutralnym chwytem', 'Neutral Grip Dumbbell Press'),
('Wyciskanie na maszynie', 'Chest Press Machine'),
('Wyciskanie na suwnicy Smitha', 'Smith Machine Bench Press'),
('Wyciskanie sztangi głową w dół', 'Decline Barbell Bench Press'),
('Wyciskanie sztangi leżąc', 'Barbell Bench Press'),
('Wyciskanie sztangi na skosie', 'Incline Barbell Bench Press'),
-- Łydki
('Wspięcia na palce jednonóż', 'Single Leg Calf Raise'),
('Wspięcia na palce na maszynie hack', 'Hack Machine Calf Raise'),
('Wspięcia na palce na suwnicy', 'Leg Press Calf Raise'),
('Wspięcia na palce siedząc', 'Seated Calf Raise'),
('Wspięcia na palce stojąc', 'Standing Calf Raise'),
('Wspięcia na palce w pochyleniu (donkey)', 'Donkey Calf Raise'),
('Wspięcia na palce z hantlami', 'Dumbbell Calf Raise'),
('Wspięcia na palce ze sztangą', 'Barbell Calf Raise'),
-- Plecy
('Martwy ciąg', 'Deadlift'),
('Podciąganie nachwytem', 'Pull-Up'),
('Podciąganie neutralnym chwytem', 'Neutral Grip Pull-Up'),
('Podciąganie podchwytem', 'Chin-Up'),
('Prostowanie grzbietu na ławce rzymskiej', 'Hyperextension'),
('Przyciąganie na maszynie', 'Machine Pulldown'),
('Pullover na wyciągu', 'Straight-Arm Pulldown'),
('Ściąganie drążka do klatki', 'Lat Pulldown'),
('Ściąganie drążka podchwytem', 'Underhand Lat Pulldown'),
('Ściąganie drążka wąskim chwytem', 'Close Grip Lat Pulldown'),
('Szrugsy Kelso', 'Kelso Shrug'),
('Szrugsy z hantlami', 'Dumbbell Shrug'),
('Szrugsy ze sztangą', 'Barbell Shrug'),
('Wiosłowanie hantlą', 'One-Arm Dumbbell Row'),
('Wiosłowanie hantlami na ławce skośnej', 'Incline Dumbbell Row'),
('Wiosłowanie jednorącz na wyciągu', 'Single Arm Cable Row'),
('Wiosłowanie na maszynie', 'Seated Row Machine'),
('Wiosłowanie na wyciągu siedząc', 'Seated Cable Row'),
('Wiosłowanie Pendlaya', 'Pendlay Row'),
('Wiosłowanie sztangą', 'Barbell Row'),
('Wiosłowanie T-bar', 'T-Bar Row'),
-- Pośladki
('Hip thrust na maszynie', 'Machine Hip Thrust'),
('Hip thrust z hantlą', 'Dumbbell Hip Thrust'),
('Hip thrust ze sztangą', 'Barbell Hip Thrust'),
('Martwy ciąg sumo', 'Sumo Deadlift'),
('Mostek biodrowy', 'Glute Bridge'),
('Odkopy na maszynie', 'Glute Kickback Machine'),
('Odkopy na wyciągu', 'Cable Glute Kickback'),
('Odwodzenie nóg na maszynie (abduktor)', 'Hip Abduction Machine'),
('Odwodzenie nogi na maszynie', 'Single Leg Hip Abduction Machine'),
('Odwodzenie nogi na wyciągu', 'Cable Hip Abduction'),
('Przysiad sumo', 'Sumo Squat'),
('Wykroki chodzone', 'Walking Lunge'),
-- Przedramiona
('Prostowanie nadgarstków', 'Barbell Wrist Extension'),
('Spacer farmera', 'Farmer''s Walk'),
('Uginanie nadgarstków', 'Barbell Wrist Curl'),
('Uginanie nadgarstków z hantlą', 'Dumbbell Wrist Curl'),
('Uginanie odwrotne ze sztangą', 'Reverse Barbell Curl'),
('Zwis na drążku', 'Dead Hang'),
('Zwis na drążku jednorącz', 'One-Arm Dead Hang'),
-- Triceps
('Dipy na ławce', 'Bench Dip'),
('Dipy na poręczach', 'Dips'),
('Pompki diamentowe', 'Diamond Push-Up'),
('Prostowanie ramienia hantlą nad głową', 'Overhead Dumbbell Triceps Extension'),
('Prostowanie ramienia jednorącz na wyciągu', 'Cable Single Arm Extension'),
('Prostowanie ramienia w opadzie z hantlą', 'Dumbbell Triceps Kickback'),
('Prostowanie ramion liną na wyciągu', 'Rope Pushdown'),
('Prostowanie ramion na wyciągu', 'Straight Bar Pushdown'),
('Prostowanie ramion na wyciągu z drążkiem V', 'V-Bar Pushdown'),
('Wyciskanie francuskie', 'Skull Crusher'),
('Wyciskanie francuskie hantlami', 'Dumbbell Skull Crusher'),
('Wyciskanie sztangi wąskim chwytem', 'Close Grip Bench Press')
) as v(pl, en)
where e.name = v.pl and e.owner_id is null and e.name_en is distinct from v.en;

-- 4. Edycja treningu przenosi też superserię i układ bloczków.
-- Pola są opcjonalne, więc starsza wersja aplikacji nadal działa.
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
    insert into workout_exercises (workout_id, exercise_id, position, note, shared_to_crew, photo_path, unilateral, superset_group, pulley_ratio)
    values (
      p_workout_id,
      (it->>'exercise_id')::uuid,
      pos,
      nullif(trim(coalesce(it->>'note', '')), ''),
      coalesce((it->>'shared_to_crew')::boolean, false),
      nullif(it->>'photo_path', ''),
      (it->>'unilateral')::boolean,
      nullif(it->>'superset_group', '')::smallint,
      least(4, greatest(1, coalesce(nullif(it->>'pulley_ratio', '')::int, 1)))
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
