-- v11: opcjonalna nazwa treningu. Bezpieczne do ponownego uruchomienia.
alter table public.workouts add column if not exists name text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'workouts_name_len') then
    alter table public.workouts add constraint workouts_name_len check (name is null or char_length(name) <= 60);
  end if;
end $$;
