-- v31: rodzaj podpowiedzi ciężaru: 'sets' = cała seria (+1 powt., domyślnie), 'tip' = sam ciężar
alter table public.profiles add column if not exists tip_mode text not null default 'sets' check (tip_mode in ('sets', 'tip'));
