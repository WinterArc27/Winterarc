-- v26: tygodniowy cel minut cardio (null = wyłączony, domyślnie). Bezpieczne do ponownego uruchomienia.
alter table public.profiles add column if not exists cardio_goal_min smallint check (cardio_goal_min is null or (cardio_goal_min between 10 and 2000));
