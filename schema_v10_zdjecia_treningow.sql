-- v10: zdjęcia przy treningach, ćwiczeniach i w komentarzach.
-- Bezpieczne do ponownego uruchomienia. Nie zmienia ani nie usuwa istniejących danych.
-- Prywatny koszyk „photos”: zdjęcie widzi tylko ten, kto może zobaczyć trening (can_see_workout).
-- Ścieżki: w/<id treningu>/<plik> (właściciel treningu), c/<id treningu>/<id autora>/<plik> (komentarze).

alter table public.workouts add column if not exists photo_path text;
alter table public.workout_exercises add column if not exists photo_path text;
alter table public.comments add column if not exists photo_path text;

-- komentarz może być samym zdjęciem
alter table public.comments drop constraint if exists comments_body_check;
alter table public.comments alter column body set default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'comments_body_or_photo') then
    alter table public.comments add constraint comments_body_or_photo
      check (char_length(body) <= 500 and (char_length(trim(body)) > 0 or photo_path is not null));
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos: odczyt" on storage.objects;
create policy "photos: odczyt" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] in ('w', 'c')
    and public.can_see_workout(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists "photos: wgrywanie" on storage.objects;
create policy "photos: wgrywanie" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (
      (
        (storage.foldername(name))[1] = 'w'
        and exists (select 1 from public.workouts w where w.id = ((storage.foldername(name))[2])::uuid and w.user_id = auth.uid())
      )
      or (
        (storage.foldername(name))[1] = 'c'
        and (storage.foldername(name))[3] = auth.uid()::text
        and public.can_see_workout(((storage.foldername(name))[2])::uuid)
      )
    )
  );

drop policy if exists "photos: usuwanie wlasnych" on storage.objects;
create policy "photos: usuwanie wlasnych" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and owner_id = auth.uid()::text);

-- edycja treningu zachowuje zdjęcia ćwiczeń
create or replace function public.replace_workout_sets(p_workout_id uuid, p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  it jsonb;
  s jsonb;
  we_id uuid;
  pos int := 0;
  n int;
begin
  if not exists (select 1 from workouts where id = p_workout_id and user_id = auth.uid()) then
    raise exception 'Brak dostępu do tego treningu';
  end if;

  delete from workout_exercises where workout_id = p_workout_id;

  for it in select value from jsonb_array_elements(p_items) loop
    insert into workout_exercises (workout_id, exercise_id, position, note, shared_to_crew, photo_path)
    values (
      p_workout_id,
      (it->>'exercise_id')::uuid,
      pos,
      nullif(trim(coalesce(it->>'note', '')), ''),
      coalesce((it->>'shared_to_crew')::boolean, false),
      nullif(it->>'photo_path', '')
    )
    returning id into we_id;

    n := 1;
    for s in select value from jsonb_array_elements(it->'sets') loop
      insert into sets (workout_exercise_id, set_number, weight_kg, reps, rpe, is_warmup)
      values (
        we_id,
        n,
        coalesce((s->>'weight_kg')::numeric, 0),
        coalesce((s->>'reps')::int, 0),
        nullif(s->>'rpe', '')::numeric,
        coalesce((s->>'is_warmup')::boolean, false)
      );
      n := n + 1;
    end loop;
    pos := pos + 1;
  end loop;
end;
$$;
revoke all on function public.replace_workout_sets(uuid, jsonb) from public, anon;
grant execute on function public.replace_workout_sets(uuid, jsonb) to authenticated;
