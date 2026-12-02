-- v30: zdjęcia sylwetki (progres wyglądu), widoczne tylko dla właściciela
create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null default current_date,
  photo_path text not null,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now()
);
alter table public.progress_photos enable row level security;
create index if not exists progress_photos_user_idx on public.progress_photos (user_id, day desc);

drop policy if exists "progress_photos: tylko wlasne" on public.progress_photos;
create policy "progress_photos: tylko wlasne" on public.progress_photos
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- pliki: koszyk photos, ścieżka p/<user_id>/<plik>, tylko właściciel
drop policy if exists "photos: sylwetka odczyt" on storage.objects;
create policy "photos: sylwetka odczyt" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = 'p' and (storage.foldername(name))[2] = auth.uid()::text);
drop policy if exists "photos: sylwetka wgrywanie" on storage.objects;
create policy "photos: sylwetka wgrywanie" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = 'p' and (storage.foldername(name))[2] = auth.uid()::text);
