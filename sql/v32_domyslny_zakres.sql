-- v32: domyślny zakres powtórzeń dla podpowiedzi serii (gdy brak zakresu w planie)
alter table public.profiles add column if not exists default_range text not null default '6-12' check (default_range in ('3-5', '6-8', '6-12', '8-12', '12-15'));
