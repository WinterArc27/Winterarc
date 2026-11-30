-- =====================================================
-- v15: ustawienie odliczania przerwy + ćwiczenie „Szrugsy Kelso”.
-- Bezpieczne do ponownego uruchomienia.
-- =====================================================

-- czy po odhaczeniu serii pokazywać odliczanie przerwy (null/true = tak)
alter table public.profiles add column if not exists show_rest boolean not null default true;

-- Kelso shrug: ściąganie łopatek leżąc przodem na ławce skośnej, z hantlami (2 źródła ciężaru)
insert into public.exercises (name, muscle_group, equipment, kind, unilateral)
select 'Szrugsy Kelso', 'Plecy', 'hantle', 'izolowane', true
where not exists (select 1 from public.exercises where name = 'Szrugsy Kelso' and owner_id is null);
