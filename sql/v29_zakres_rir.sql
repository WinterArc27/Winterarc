-- v29: podpowiedź ciężaru z zakresem powtórzeń (z planu) i planowanym RIR na tygodnie cyklu
alter table public.profiles add column if not exists suggest_range boolean not null default false;
alter table public.profiles add column if not exists rir_plan_on boolean not null default false;
-- { "start": "YYYY-MM-DD" (poniedziałek 1. tygodnia), "weeks": [3, 2, 1, null, ...] } — cykl się powtarza
alter table public.profiles add column if not exists rir_plan jsonb;
