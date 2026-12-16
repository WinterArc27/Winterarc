-- v44: własne ćwiczenia osób z mojej ekipy są widoczne (nazwa w feedzie, rekordach, rankingach).
-- Wcześniej rekord na cudzym własnym ćwiczeniu pokazywał się bez nazwy („REKORD : 90 kg × 15”).
-- Bezpieczne do ponownego uruchomienia.
drop policy if exists "cwiczenia: odczyt" on public.exercises;
create policy "cwiczenia: odczyt" on public.exercises for select
  using (owner_id is null or owner_id = auth.uid() or is_crewmate(owner_id));
