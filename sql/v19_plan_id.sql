-- v19: trening zapamiętuje, z którego treningu planu był zrobiony (identyfikator zamiast nazwy).
-- Usunięcie treningu z planu zostawia zapisane treningi (plan_id = null). Bezpieczne do ponownego uruchomienia.
alter table public.workouts add column if not exists plan_id uuid references public.workout_plans(id) on delete set null;
create index if not exists workouts_plan_id_idx on public.workouts (plan_id);
