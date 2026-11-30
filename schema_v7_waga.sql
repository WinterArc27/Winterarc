-- v7: dziennik masy ciała z notatkami (wykres wagi w Progresie).
-- Bezpieczne do ponownego uruchomienia. Nie zmienia ani nie usuwa istniejących danych.
-- Wpisy widzi i zmienia tylko właściciel (waga nie jest pokazywana innym).
-- Najnowszy wpis aplikacja przepisuje do profiles.body_weight_kg (ranking siły).

create table if not exists public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  weight_kg numeric(5, 1) check (weight_kg is null or (weight_kg > 20 and weight_kg < 400)),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, day)
);
alter table public.body_weights enable row level security;

drop policy if exists "waga: tylko wlasna" on public.body_weights;
create policy "waga: tylko wlasna" on public.body_weights
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
