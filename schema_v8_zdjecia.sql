-- v8: zdjęcia profilowe. Bezpieczne do ponownego uruchomienia. Nie zmienia istniejących danych.
-- Pliki w Supabase Storage, w koszyku „avatars” (publiczny odczyt, żeby zdjęcia wyświetlały się ekipie).
-- Każdy może wgrywać, podmieniać i usuwać tylko pliki we własnym folderze: avatars/<id użytkownika>/...

alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: wgrywanie wlasnych" on storage.objects;
create policy "avatars: wgrywanie wlasnych" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: zmiana wlasnych" on storage.objects;
create policy "avatars: zmiana wlasnych" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: usuwanie wlasnych" on storage.objects;
create policy "avatars: usuwanie wlasnych" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- odczyt listy własnych plików (potrzebny przy usuwaniu starego zdjęcia); samo wyświetlanie idzie publicznym linkiem
drop policy if exists "avatars: odczyt wlasnych" on storage.objects;
create policy "avatars: odczyt wlasnych" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
