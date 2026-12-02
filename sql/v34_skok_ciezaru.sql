-- v34: najmniejszy skok ciężaru na sztandze (łącznie): 2,5 (domyślnie, 1,25 na stronę), 2 albo 1 kg
alter table public.profiles add column if not exists plate_step numeric(3,1) not null default 2.5 check (plate_step in (1, 2, 2.5));
