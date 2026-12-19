-- v42: wiele ekip zamiast jednej wspólnej. Bezpieczne do ponownego uruchomienia.
-- Obecni użytkownicy trafiają do jednej ekipy „Ekipa” (kod = dotychczasowy kod zaproszenia), wszystkie
-- dotychczasowe treningi udostępnione tej ekipie. Trening można udostępnić kilku ekipom, każdej z innym opisem
-- (tabela workout_crews; opis pusty = opis treningu). Nowi dołączają kodem ekipy albo zakładają własną.
-- Widoczność pilnowana w bazie (RLS): profile, treningi, ćwiczenia i serie widzą tylko osoby z tej samej ekipy.

-- ---------- tabele ----------
create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code text not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.crew_members (
  crew_id uuid not null references public.crews (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
create index if not exists crew_members_user_idx on public.crew_members (user_id);
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;

-- komu (której ekipie) udostępniony trening i z jakim opisem
create table if not exists public.workout_crews (
  workout_id uuid not null references public.workouts (id) on delete cascade,
  crew_id uuid not null references public.crews (id) on delete cascade,
  note text check (note is null or char_length(note) <= 2000),
  primary key (workout_id, crew_id)
);
create index if not exists workout_crews_crew_idx on public.workout_crews (crew_id);
alter table public.workout_crews enable row level security;

-- ---------- funkcje pomocnicze (security definer: bez zapętlenia RLS) ----------
create or replace function public.is_member(p_crew uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where crew_id = p_crew and user_id = auth.uid());
$$;

create or replace function public.is_crewmate(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_user = auth.uid() or exists (
    select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id
    where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

-- trening widoczny w danych (wyniki, rankingi): własny albo osoby z mojej ekipy
create or replace function public.can_read_workout(p_workout_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from workouts w where w.id = p_workout_id and is_crewmate(w.user_id));
$$;

-- trening widoczny w feedzie (reakcje, komentarze, zdjęcia): jak dotąd + tylko osoby z ekipy
create or replace function public.can_see_workout(p_workout_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from workouts w
    where w.id = p_workout_id
      and (
        w.user_id = auth.uid()
        or (
          is_crewmate(w.user_id)
          and (
            (w.visibility = 'crew' and (
              exists (select 1 from workout_crews wc where wc.workout_id = w.id and is_member(wc.crew_id))
              -- trening zapisany starszą wersją aplikacji (bez wskazanej ekipy): cała ekipa autora
              or not exists (select 1 from workout_crews wc where wc.workout_id = w.id)
            ))
            or exists (select 1 from workout_shares s where s.workout_id = w.id and s.user_id = auth.uid())
            or exists (select 1 from workout_exercises we where we.workout_id = w.id and we.shared_to_crew)
          )
        )
      )
  );
$$;

-- kod ekipy: 6 znaków bez mylących (0/O, 1/I/L)
create or replace function public.new_crew_code()
returns text language plpgsql volatile set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from crews where upper(code) = c);
  end loop;
  return c;
end;
$$;

create or replace function public.create_crew(p_name text)
returns public.crews language plpgsql security definer set search_path = public as $$
declare
  r crews;
begin
  if auth.uid() is null then raise exception 'Zaloguj się'; end if;
  insert into crews (name, code, created_by) values (left(trim(p_name), 40), new_crew_code(), auth.uid()) returning * into r;
  insert into crew_members (crew_id, user_id) values (r.id, auth.uid());
  return r;
end;
$$;

create or replace function public.join_crew(p_code text)
returns public.crews language plpgsql security definer set search_path = public as $$
declare
  r crews;
begin
  if auth.uid() is null then raise exception 'Zaloguj się'; end if;
  select * into r from crews where upper(code) = upper(trim(p_code));
  if r.id is null then raise exception 'Nie ma ekipy z takim kodem'; end if;
  insert into crew_members (crew_id, user_id) values (r.id, auth.uid()) on conflict do nothing;
  return r;
end;
$$;

-- ---------- zasady dostępu ----------
drop policy if exists "ekipy: odczyt czlonkow" on public.crews;
create policy "ekipy: odczyt czlonkow" on public.crews for select using (is_member(id));
drop policy if exists "ekipy: zmiana nazwy przez czlonkow" on public.crews;
create policy "ekipy: zmiana nazwy przez czlonkow" on public.crews for update using (is_member(id)) with check (is_member(id));

drop policy if exists "czlonkowie: odczyt w mojej ekipie" on public.crew_members;
create policy "czlonkowie: odczyt w mojej ekipie" on public.crew_members for select using (is_member(crew_id));
drop policy if exists "czlonkowie: wyjscie z ekipy" on public.crew_members;
create policy "czlonkowie: wyjscie z ekipy" on public.crew_members for delete using (user_id = auth.uid());

drop policy if exists "udostepnienie ekipie: odczyt" on public.workout_crews;
create policy "udostepnienie ekipie: odczyt" on public.workout_crews for select using (is_member(crew_id) and can_read_workout(workout_id));
drop policy if exists "udostepnienie ekipie: zapis autora" on public.workout_crews;
create policy "udostepnienie ekipie: zapis autora" on public.workout_crews for all
  using (exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid()))
  with check (is_member(crew_id) and exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid()));

drop policy if exists "profile: odczyt dla zalogowanych" on public.profiles;
drop policy if exists "profile: odczyt w ekipie" on public.profiles;
create policy "profile: odczyt w ekipie" on public.profiles for select using (is_crewmate(id));

drop policy if exists "treningi: odczyt dla zalogowanych" on public.workouts;
drop policy if exists "treningi: odczyt w ekipie" on public.workouts;
create policy "treningi: odczyt w ekipie" on public.workouts for select using (is_crewmate(user_id));

drop policy if exists "cw_w_treningu: odczyt" on public.workout_exercises;
create policy "cw_w_treningu: odczyt" on public.workout_exercises for select using (can_read_workout(workout_id));

drop policy if exists "serie: odczyt" on public.sets;
create policy "serie: odczyt" on public.sets for select using (
  exists (select 1 from workout_exercises we where we.id = sets.workout_exercise_id and can_read_workout(we.workout_id))
);

drop policy if exists "plan_shares: wysylam" on public.plan_shares;
create policy "plan_shares: wysylam" on public.plan_shares for insert with check (from_user = auth.uid() and to_user <> auth.uid() and is_crewmate(to_user));

-- ---------- rejestracja: kod ekipy opcjonalny ----------
-- z kodem: dołącza do tej ekipy (dotychczasowy kod zaproszenia = kod pierwszej ekipy); bez kodu: konto bez ekipy
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  c text := trim(coalesce(new.raw_user_meta_data->>'invite_code', ''));
  crew uuid;
begin
  if c <> '' then
    select id into crew from crews where upper(code) = upper(c);
    if crew is null then raise exception 'Nieprawidlowy kod ekipy'; end if;
  end if;
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)));
  if crew is not null then
    insert into crew_members (crew_id, user_id) values (crew, new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;

-- ---------- przeniesienie obecnych: jedna ekipa „Ekipa” ze wszystkimi ----------
do $$
declare
  first_crew uuid;
  old_code text;
begin
  if not exists (select 1 from crews) then
    select value into old_code from app_settings where key = 'invite_code';
    insert into crews (name, code) values ('Ekipa', coalesce(old_code, new_crew_code())) returning id into first_crew;
    insert into crew_members (crew_id, user_id) select first_crew, id from profiles on conflict do nothing;
    insert into workout_crews (workout_id, crew_id) select id, first_crew from workouts on conflict do nothing;
  end if;
end $$;
