-- v40: trofea (odznaki). Same dane liczą się z treningów; w profilu zapisujemy tylko:
--  badge_showcase: do 3 odznak „na wystawie” (widoczne dla ekipy): [{id, tier}]
--  badge_popup: okno „Nowe trofeum” po treningu (domyślnie włączone, null = włączone)
-- Bezpieczne do ponownego uruchomienia; nie zmienia ani nie usuwa żadnych danych.
alter table public.profiles add column if not exists badge_showcase jsonb default '[]'::jsonb;
alter table public.profiles add column if not exists badge_popup boolean default true;
