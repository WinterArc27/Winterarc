-- v33: domyślny zakres powtórzeń z suwaka (dowolne 'a-b', 1–30); zakres z planu zawsze ma pierwszeństwo
alter table public.profiles drop constraint if exists profiles_default_range_check;
alter table public.profiles add constraint profiles_default_range_check check (default_range ~ '^[0-9]{1,2}-[0-9]{1,2}$');
