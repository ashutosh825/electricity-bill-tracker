-- =============================================================================
-- ROLLBACK FOR STAGE D (20261231_02_single_session_enforce.sql)
-- Restores ownership-only RLS policies on public.solar_ledgers immediately
-- without deleting or altering any user ledger data or bills.
-- =============================================================================

begin;

drop policy if exists "Read own ledger" on public.solar_ledgers;
drop policy if exists "Insert own ledger" on public.solar_ledgers;
drop policy if exists "Update own ledger" on public.solar_ledgers;

create policy "Read own ledger"
  on public.solar_ledgers
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Insert own ledger"
  on public.solar_ledgers
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Update own ledger"
  on public.solar_ledgers
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
