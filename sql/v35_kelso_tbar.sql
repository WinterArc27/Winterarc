-- v35: „Szrugsy Kelso na T-bar” (ściąganie łopatek leżąc przodem na ławce skośnej / podporze T-bar, jeden ciężar na gryfie).
-- Bezpieczne do ponownego uruchomienia.
insert into public.exercises (name, name_en, muscle_group, equipment, kind, unilateral)
select 'Szrugsy Kelso na T-bar', 'T-Bar Kelso Shrug', 'Plecy', 'sztanga', 'izolowane', false
where not exists (select 1 from public.exercises where name = 'Szrugsy Kelso na T-bar' and owner_id is null);
