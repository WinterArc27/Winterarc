-- v43: wychodzenie z ekipy (bez usuwania ekip), powrót z zachowaniem historii, nowi widzą tylko to, co po dołączeniu.
-- Bezpieczne do ponownego uruchomienia.
--
-- Zasady (decyzja właściciela 16.12):
-- * ekipy nie da się usunąć; można z niej wyjść; gdy wyjdzie ostatnia osoba, ekipa znika sama,
-- * wyjście = członkostwo „uśpione” (left_at), nie skasowane: po powrocie wszystko jest jak przed wyjściem,
--   a data pierwszego dołączenia zostaje,
-- * w feedzie ekipy (treningi, reakcje, komentarze, zdjęcia) każdy widzi tylko to, co udostępniono od jego
--   pierwszego dołączenia; dotychczasowi członkowie „Ekipy” mają datę dołączenia = założenie konta (widzą wszystko jak dotąd).

alter table public.crew_members add column if not exists left_at timestamptz;

-- obecni członkowie pierwszej ekipy: dołączyli, gdy zakładali konto (nic im nie znika z feedu)
update public.crew_members m set joined_at = p.created_at
from public.profiles p, public.crews c
where p.id = m.user_id and c.id = m.crew_id and c.name = 'Ekipa' and p.created_at < m.joined_at;

-- aktywne członkostwo = bez left_at
create or replace function public.is_member(p_crew uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where crew_id = p_crew and user_id = auth.uid() and left_at is null);
$$;

create or replace function public.is_crewmate(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_user = auth.uid() or exists (
    select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id
    where a.user_id = auth.uid() and b.user_id = p_user and a.left_at is null and b.left_at is null
  );
$$;

-- feed: trening udostępniony ekipie widać tylko, jeśli zaczął się po moim pierwszym dołączeniu do tej ekipy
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
              exists (
                select 1 from workout_crews wc join crew_members m on m.crew_id = wc.crew_id
                where wc.workout_id = w.id and m.user_id = auth.uid() and m.left_at is null and w.started_at >= m.joined_at
              )
              -- trening zapisany starszą wersją aplikacji (bez wskazanej ekipy)
              or not exists (select 1 from workout_crews wc where wc.workout_id = w.id)
            ))
            or exists (select 1 from workout_shares s where s.workout_id = w.id and s.user_id = auth.uid())
            or exists (select 1 from workout_exercises we where we.workout_id = w.id and we.shared_to_crew)
          )
        )
      )
  );
$$;

-- dołączenie: nowy członek albo powrót (left_at czyszczone, data pierwszego dołączenia zostaje)
create or replace function public.join_crew(p_code text)
returns public.crews language plpgsql security definer set search_path = public as $$
declare
  r crews;
begin
  if auth.uid() is null then raise exception 'Zaloguj się'; end if;
  select * into r from crews where upper(code) = upper(trim(p_code));
  if r.id is null then raise exception 'Nie ma ekipy z takim kodem'; end if;
  insert into crew_members (crew_id, user_id) values (r.id, auth.uid())
  on conflict (crew_id, user_id) do update set left_at = null;
  return r;
end;
$$;

-- wyjście: członkostwo uśpione; gdy nikt aktywny nie zostanie, ekipa znika (treningi zostają u każdego)
create or replace function public.leave_crew(p_crew uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update crew_members set left_at = now() where crew_id = p_crew and user_id = auth.uid() and left_at is null;
  if not exists (select 1 from crew_members where crew_id = p_crew and left_at is null) then
    delete from crews where id = p_crew;
  end if;
end;
$$;

-- usuwania ekip nie ma (decyzja właściciela)
drop function if exists public.delete_crew(uuid);
-- bezpośrednie kasowanie członkostwa wyłączone: wychodzi się tylko przez leave_crew (zachowuje historię)
drop policy if exists "czlonkowie: wyjscie z ekipy" on public.crew_members;

-- lista członków: tylko aktywni (uśpieni nie są widoczni w ekipie)
drop policy if exists "czlonkowie: odczyt w mojej ekipie" on public.crew_members;
create policy "czlonkowie: odczyt w mojej ekipie" on public.crew_members for select using (is_member(crew_id) and (left_at is null or user_id = auth.uid()));

-- aktywność moich ekip (do kolejności „najaktywniejsza pierwsza”): treningi udostępnione w 30 dniach
create or replace function public.crew_activity()
returns table (crew_id uuid, n bigint) language sql stable security definer set search_path = public as $$
  select m.crew_id, count(wc.workout_id)
  from crew_members m
  left join workout_crews wc on wc.crew_id = m.crew_id
    and exists (select 1 from workouts w where w.id = wc.workout_id and w.started_at > now() - interval '30 days')
  where m.user_id = auth.uid() and m.left_at is null
  group by m.crew_id;
$$;
