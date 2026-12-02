-- v28: wysyłanie planu znajomemu w aplikacji (eksport/import planu)
create table if not exists public.plan_shares (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.plan_shares enable row level security;
create index if not exists plan_shares_to_idx on public.plan_shares (to_user, created_at desc);

drop policy if exists "plan_shares: wysylam" on public.plan_shares;
create policy "plan_shares: wysylam" on public.plan_shares
  for insert to authenticated with check (from_user = auth.uid() and to_user <> auth.uid());
drop policy if exists "plan_shares: widze swoje" on public.plan_shares;
create policy "plan_shares: widze swoje" on public.plan_shares
  for select to authenticated using (to_user = auth.uid() or from_user = auth.uid());
drop policy if exists "plan_shares: usuwam swoje" on public.plan_shares;
create policy "plan_shares: usuwam swoje" on public.plan_shares
  for delete to authenticated using (to_user = auth.uid() or from_user = auth.uid());
