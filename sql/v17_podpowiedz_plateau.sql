-- v17: przełączniki w Profilu: podpowiedź ciężaru na dziś i wykrywanie plateau (domyślnie włączone).
-- Bezpieczne do ponownego uruchomienia.
alter table public.profiles add column if not exists suggest_weight boolean not null default true;
alter table public.profiles add column if not exists plateau_alert boolean not null default true;
