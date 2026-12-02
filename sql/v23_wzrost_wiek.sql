-- v23: wzrost i rok urodzenia (do liczenia kalorii: BMR). Bezpieczne do ponownego uruchomienia.
alter table public.profiles add column if not exists height_cm smallint check (height_cm is null or (height_cm between 100 and 250));
alter table public.profiles add column if not exists birth_year smallint check (birth_year is null or (birth_year between 1920 and 2020));
