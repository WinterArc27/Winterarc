-- v45: szybsze zasady dostępu (te same reguły co v42/v43, liczone raz na zapytanie zamiast dla każdego wiersza).
-- Wcześniej każda seria sprawdzała osobno „czy trening jest z mojej ekipy” (wolne wczytywanie Wyników).
-- Bezpieczne do ponownego uruchomienia.

-- osoby z moich ekip (ze mną), liczone raz
create or replace function public.my_crewmates()
returns setof uuid language sql stable security definer set search_path = public as $$
  select auth.uid()
  union
  select b.user_id from crew_members a join crew_members b on a.crew_id = b.crew_id
  where a.user_id = auth.uid() and a.left_at is null and b.left_at is null;
$$;

-- treningi i ćwiczenia w treningach, które wolno mi czytać (dane do wyników i rankingów)
create or replace function public.readable_workouts()
returns setof uuid language sql stable security definer set search_path = public as $$
  select w.id from workouts w where w.user_id in (select my_crewmates());
$$;
create or replace function public.readable_workout_exercises()
returns setof uuid language sql stable security definer set search_path = public as $$
  select we.id from workout_exercises we join workouts w on w.id = we.workout_id where w.user_id in (select my_crewmates());
$$;

drop policy if exists "profile: odczyt w ekipie" on public.profiles;
create policy "profile: odczyt w ekipie" on public.profiles for select using (id in (select my_crewmates()));

drop policy if exists "treningi: odczyt w ekipie" on public.workouts;
create policy "treningi: odczyt w ekipie" on public.workouts for select using (user_id in (select my_crewmates()));

drop policy if exists "cw_w_treningu: odczyt" on public.workout_exercises;
create policy "cw_w_treningu: odczyt" on public.workout_exercises for select using (workout_id in (select readable_workouts()));

drop policy if exists "serie: odczyt" on public.sets;
create policy "serie: odczyt" on public.sets for select using (workout_exercise_id in (select readable_workout_exercises()));

drop policy if exists "cwiczenia: odczyt" on public.exercises;
create policy "cwiczenia: odczyt" on public.exercises for select
  using (owner_id is null or owner_id in (select my_crewmates()));
