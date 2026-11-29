-- =====================================================
-- Aplikacja siłowa: schemat bazy dla Supabase (etap 1)
-- Wklej całość w Supabase: SQL Editor -> New query -> Run
-- =====================================================

-- ---------- USTAWIENIA (kod zaproszenia) ----------
create table public.app_settings (
  key text primary key,
  value text not null
);
alter table public.app_settings enable row level security;
-- brak polityk = nikt przez API nie odczyta tej tabeli, tylko serwer

-- !!! ZMIEŃ TEN KOD NA WŁASNY, DŁUGI, ZANIM ROZDASZ GO EKIPIE !!!
insert into public.app_settings (key, value)
values ('invite_code', 'ZMIEN-MNIE-NA-DLUGI-KOD');

-- ---------- PROFILE ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  body_weight_kg numeric(5,1),
  weight_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- ĆWICZENIA ----------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  muscle_group text not null,
  equipment text not null,
  kind text not null check (kind in ('zlozone', 'izolowane')),
  owner_id uuid references auth.users(id) on delete cascade, -- null = wspólne
  created_at timestamptz not null default now()
);
create index on public.exercises (muscle_group);

-- ---------- TRENINGI ----------
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  duration_min int,
  note text
);
create index on public.workouts (user_id, started_at desc);

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  position int not null default 0
);
create index on public.workout_exercises (workout_id);

create table public.sets (
  id uuid primary key default gen_random_uuid(),
  workout_exercise_id uuid not null references public.workout_exercises(id) on delete cascade,
  set_number int not null,
  weight_kg numeric(6,2) not null default 0,
  reps int not null default 0,
  is_warmup boolean not null default false
);
create index on public.sets (workout_exercise_id);

-- ---------- REJESTRACJA Z KODEM ZAPROSZENIA ----------
-- Przy rejestracji aplikacja wysyła w metadanych: name i invite_code.
-- Zły kod = rejestracja odrzucona, nowy profil powstaje automatycznie.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  expected text;
begin
  select value into expected from public.app_settings where key = 'invite_code';
  if expected is null or coalesce(new.raw_user_meta_data->>'invite_code', '') <> expected then
    raise exception 'Nieprawidlowy kod zaproszenia';
  end if;

  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- ZABEZPIECZENIA (RLS) ----------
alter table public.profiles          enable row level security;
alter table public.exercises         enable row level security;
alter table public.workouts          enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.sets              enable row level security;

-- profile: widzą wszyscy zalogowani, edytujesz tylko swój
create policy "profile: odczyt dla zalogowanych" on public.profiles
  for select to authenticated using (true);
create policy "profile: edycja własnego" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ćwiczenia: wspólne widzą wszyscy, własne tylko ich autor
create policy "cwiczenia: odczyt" on public.exercises
  for select to authenticated using (owner_id is null or owner_id = auth.uid());
create policy "cwiczenia: dodawanie własnych" on public.exercises
  for insert to authenticated with check (owner_id = auth.uid());
create policy "cwiczenia: edycja własnych" on public.exercises
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "cwiczenia: usuwanie własnych" on public.exercises
  for delete to authenticated using (owner_id = auth.uid());

-- treningi: widzi cała ekipa (wspólna tablica), zmieniasz tylko swoje
create policy "treningi: odczyt dla zalogowanych" on public.workouts
  for select to authenticated using (true);
create policy "treningi: dodawanie własnych" on public.workouts
  for insert to authenticated with check (user_id = auth.uid());
create policy "treningi: edycja własnych" on public.workouts
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "treningi: usuwanie własnych" on public.workouts
  for delete to authenticated using (user_id = auth.uid());

-- ćwiczenia w treningu
create policy "cw_w_treningu: odczyt" on public.workout_exercises
  for select to authenticated using (true);
create policy "cw_w_treningu: zapis własnych" on public.workout_exercises
  for all to authenticated
  using (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid()))
  with check (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid()));

-- serie
create policy "serie: odczyt" on public.sets
  for select to authenticated using (true);
create policy "serie: zapis własnych" on public.sets
  for all to authenticated
  using (exists (
    select 1 from public.workout_exercises we
    join public.workouts w on w.id = we.workout_id
    where we.id = workout_exercise_id and w.user_id = auth.uid()))
  with check (exists (
    select 1 from public.workout_exercises we
    join public.workouts w on w.id = we.workout_id
    where we.id = workout_exercise_id and w.user_id = auth.uid()));

-- ---------- STARTOWA LISTA ĆWICZEŃ (napisana od zera) ----------
insert into public.exercises (name, muscle_group, equipment, kind) values
-- Klatka
('Wyciskanie sztangi leżąc',            'Klatka', 'sztanga',  'zlozone'),
('Wyciskanie sztangi na skosie',        'Klatka', 'sztanga',  'zlozone'),
('Wyciskanie hantli leżąc',             'Klatka', 'hantle',   'zlozone'),
('Wyciskanie hantli na skosie',         'Klatka', 'hantle',   'zlozone'),
('Rozpiętki z hantlami',                'Klatka', 'hantle',   'izolowane'),
('Rozpiętki na wyciągach',              'Klatka', 'wyciąg',   'izolowane'),
('Pompki na poręczach',                 'Klatka', 'masa ciała','zlozone'),
('Wyciskanie na maszynie',              'Klatka', 'maszyna',  'zlozone'),
-- Plecy
('Podciąganie nachwytem',               'Plecy', 'masa ciała','zlozone'),
('Wiosłowanie sztangą',                 'Plecy', 'sztanga',   'zlozone'),
('Wiosłowanie hantlą',                  'Plecy', 'hantle',    'zlozone'),
('Ściąganie drążka do klatki',          'Plecy', 'wyciąg',    'zlozone'),
('Wiosłowanie na wyciągu siedząc',      'Plecy', 'wyciąg',    'zlozone'),
('Martwy ciąg',                         'Plecy', 'sztanga',   'zlozone'),
('Przyciąganie na maszynie',            'Plecy', 'maszyna',   'zlozone'),
-- Barki
('Wyciskanie żołnierskie',              'Barki', 'sztanga',   'zlozone'),
('Wyciskanie hantli siedząc',           'Barki', 'hantle',    'zlozone'),
('Unoszenie hantli bokiem',             'Barki', 'hantle',    'izolowane'),
('Unoszenie hantli w opadzie',          'Barki', 'hantle',    'izolowane'),
('Face pull',                           'Barki', 'wyciąg',    'izolowane'),
('Wyciskanie na maszynie barki',        'Barki', 'maszyna',   'zlozone'),
-- Biceps
('Uginanie ze sztangą stojąc',          'Biceps', 'sztanga',  'izolowane'),
('Uginanie hantli naprzemiennie',       'Biceps', 'hantle',   'izolowane'),
('Uginanie młotkowe',                   'Biceps', 'hantle',   'izolowane'),
('Uginanie na modlitewniku',            'Biceps', 'sztanga',  'izolowane'),
('Uginanie na wyciągu',                 'Biceps', 'wyciąg',   'izolowane'),
-- Triceps
('Prostowanie ramion na wyciągu',       'Triceps', 'wyciąg',  'izolowane'),
('Wyciskanie francuskie',               'Triceps', 'sztanga', 'izolowane'),
('Prostowanie ramienia hantlą nad głową','Triceps', 'hantle', 'izolowane'),
('Wyciskanie wąskim chwytem',           'Triceps', 'sztanga', 'zlozone'),
('Dipy na ławce',                       'Triceps', 'masa ciała','zlozone'),
-- Przedramiona
('Uginanie nadgarstków',                'Przedramiona', 'sztanga', 'izolowane'),
('Prostowanie nadgarstków',             'Przedramiona', 'sztanga', 'izolowane'),
('Spacer farmera',                      'Przedramiona', 'hantle',  'zlozone'),
('Zwis na drążku',                      'Przedramiona', 'masa ciała','izolowane'),
-- Brzuch
('Spięcia na maszynie',                 'Brzuch', 'maszyna',   'izolowane'),
('Unoszenie nóg w zwisie',              'Brzuch', 'masa ciała','izolowane'),
('Spięcia na wyciągu klęcząc',          'Brzuch', 'wyciąg',    'izolowane'),
('Plank',                               'Brzuch', 'masa ciała','izolowane'),
('Rowerek',                             'Brzuch', 'masa ciała','izolowane'),
-- Czworogłowe
('Przysiad ze sztangą',                 'Czworogłowe', 'sztanga', 'zlozone'),
('Przysiad przedni',                    'Czworogłowe', 'sztanga', 'zlozone'),
('Wypychanie na suwnicy',               'Czworogłowe', 'maszyna', 'zlozone'),
('Wykroki z hantlami',                  'Czworogłowe', 'hantle',  'zlozone'),
('Prostowanie nóg na maszynie',         'Czworogłowe', 'maszyna', 'izolowane'),
('Przysiad bułgarski',                  'Czworogłowe', 'hantle',  'zlozone'),
-- Dwugłowe uda
('Martwy ciąg rumuński',                'Dwugłowe uda', 'sztanga', 'zlozone'),
('Uginanie nóg leżąc',                  'Dwugłowe uda', 'maszyna', 'izolowane'),
('Uginanie nóg siedząc',                'Dwugłowe uda', 'maszyna', 'izolowane'),
('Dzień dobry ze sztangą',              'Dwugłowe uda', 'sztanga', 'zlozone'),
-- Pośladki
('Hip thrust ze sztangą',               'Pośladki', 'sztanga', 'zlozone'),
('Odwodzenie nogi na maszynie',         'Pośladki', 'maszyna', 'izolowane'),
('Odkopy na wyciągu',                   'Pośladki', 'wyciąg',  'izolowane'),
('Wykroki chodzone',                    'Pośladki', 'hantle',  'zlozone'),
('Mostek biodrowy',                     'Pośladki', 'masa ciała','izolowane'),
-- Łydki
('Wspięcia na palce stojąc',            'Łydki', 'maszyna',   'izolowane'),
('Wspięcia na palce siedząc',           'Łydki', 'maszyna',   'izolowane'),
('Wspięcia na suwnicy',                 'Łydki', 'maszyna',   'izolowane'),
('Wspięcia ze sztangą',                 'Łydki', 'sztanga',   'izolowane');
