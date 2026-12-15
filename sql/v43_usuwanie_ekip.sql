-- v43: usuwanie ekipy (tylko założyciel), wychodzenie z przekazaniem założycielstwa, aktywność ekip do sortowania.
-- Bezpieczne do ponownego uruchomienia.

-- pierwsza ekipa: założycielem właściciel aplikacji (Kubson), żeby ktoś mógł nią zarządzać
update public.crews set created_by = '75507e96-d44d-4dd8-93bd-0f52120c5e00'
where name = 'Ekipa' and created_by is null
  and exists (select 1 from public.profiles where id = '75507e96-d44d-4dd8-93bd-0f52120c5e00');

-- usunięcie ekipy: tylko założyciel. Treningi zostają (znika tylko ich udostępnienie tej ekipie i członkostwa).
create or replace function public.delete_crew(p_crew uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from crews where id = p_crew and created_by = auth.uid()) then
    raise exception 'Tylko założyciel może usunąć ekipę';
  end if;
  delete from crews where id = p_crew;
end;
$$;

-- wyjście z ekipy: założyciel przekazuje ekipę osobie, która jest w niej najdłużej; ostatnia osoba = ekipa znika
create or replace function public.leave_crew(p_crew uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  heir uuid;
begin
  delete from crew_members where crew_id = p_crew and user_id = auth.uid();
  select user_id into heir from crew_members where crew_id = p_crew order by joined_at limit 1;
  if heir is null then
    delete from crews where id = p_crew;
  else
    update crews set created_by = heir where id = p_crew and (created_by = auth.uid() or created_by is null);
  end if;
end;
$$;

-- aktywność moich ekip: liczba treningów udostępnionych ekipie w ostatnich 30 dniach (do kolejności „najaktywniejsza pierwsza”)
create or replace function public.crew_activity()
returns table (crew_id uuid, n bigint) language sql stable security definer set search_path = public as $$
  select m.crew_id, count(wc.workout_id)
  from crew_members m
  left join workout_crews wc on wc.crew_id = m.crew_id
    and exists (select 1 from workouts w where w.id = wc.workout_id and w.started_at > now() - interval '30 days')
  where m.user_id = auth.uid()
  group by m.crew_id;
$$;
