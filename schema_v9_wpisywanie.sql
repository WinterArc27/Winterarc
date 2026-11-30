-- v9: sposób wpisywania RPE/RIR (z listy albo ręcznie). Bezpieczne do ponownego uruchomienia.
alter table public.profiles add column if not exists effort_input text not null default 'select';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_effort_input_check') then
    alter table public.profiles add constraint profiles_effort_input_check check (effort_input in ('select', 'manual'));
  end if;
end $$;
