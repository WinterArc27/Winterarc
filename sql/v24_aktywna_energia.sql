-- v24: z Apple Zdrowie także aktywna energia (kcal ruchu, mierzona zegarkiem) i minuty ćwiczeń, dziennie.
-- Bezpieczne do ponownego uruchomienia.
alter table public.health_daily add column if not exists active_kcal int check (active_kcal is null or (active_kcal >= 0 and active_kcal < 20000));
alter table public.health_daily add column if not exists exercise_min int check (exercise_min is null or (exercise_min >= 0 and exercise_min <= 1440));
