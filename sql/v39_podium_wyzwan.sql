-- v39: ustawienie „Okno z podium po zakończeniu wyzwania” (Profil → Wygląd). Domyślnie włączone (null albo true).
-- Bezpieczne do ponownego uruchomienia; reguły RLS na profiles bez zmian.
alter table public.profiles add column if not exists challenge_podium boolean default true;
