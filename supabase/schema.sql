create table if not exists public.solar_ledgers (user_id uuid primary key references auth.users(id) on delete cascade, payload jsonb not null, updated_at timestamptz not null default now());
alter table public.solar_ledgers enable row level security;
create policy "Read own ledger" on public.solar_ledgers for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own ledger" on public.solar_ledgers for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own ledger" on public.solar_ledgers for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.solar_ledgers from anon;
grant select, insert, update on public.solar_ledgers to authenticated;
