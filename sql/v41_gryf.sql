-- v41: waga gryfu do kalkulatora talerzy (Profil → Trening). Bezpieczne do ponownego uruchomienia.
-- Tabela profiles ma już RLS i polityki (właściciel zmienia swój profil); nowa kolumna je dziedziczy.
alter table public.profiles add column if not exists bar_kg numeric;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_bar_kg_check') then
    alter table public.profiles add constraint profiles_bar_kg_check check (bar_kg is null or (bar_kg >= 0 and bar_kg <= 50));
  end if;
end $$;
