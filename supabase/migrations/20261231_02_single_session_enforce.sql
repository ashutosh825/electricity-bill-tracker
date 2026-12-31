-- =============================================================================
-- STAGE D: Enforce Single Active Session in public.solar_ledgers RLS
-- Target project: movbjaibtikdekitocjf (Postgres 17, Supabase Free Plan)
--
-- PREREQUISITES:
--   1. Stage A (20261231_01_single_session_prepare.sql) is applied.
--   2. v1.8.5 frontend with session registration is deployed on production.
--   3. Existing users have been verified able to register and access ledgers.
--
-- Replaces all ownership-only permissive policies so no OR-policy bypass exists.
-- =============================================================================

begin;

drop policy if exists "Read own ledger" on public.solar_ledgers;
drop policy if exists "Insert own ledger" on public.solar_ledgers;
drop policy if exists "Update own ledger" on public.solar_ledgers;

create policy "Read own ledger"
  on public.solar_ledgers
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select private.is_current_session_active())
  );

create policy "Insert own ledger"
  on public.solar_ledgers
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select private.is_current_session_active())
  );

create policy "Update own ledger"
  on public.solar_ledgers
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select private.is_current_session_active())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_current_session_active())
  );

commit;
