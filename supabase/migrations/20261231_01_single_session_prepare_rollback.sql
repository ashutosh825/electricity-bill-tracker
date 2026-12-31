-- =============================================================================
-- ROLLBACK FOR STAGE A (20261231_01_single_session_prepare.sql)
-- Safely removes session infrastructure without affecting public.solar_ledgers.
-- If Stage D has been applied, run Stage D rollback FIRST.
-- =============================================================================

begin;

drop policy if exists "Receive own session notifications" on realtime.messages;
drop function if exists public.register_active_session();
drop function if exists public.check_active_session();
drop function if exists private.is_current_session_active();
drop table if exists private.active_sessions;
-- Keep schema `private` dropped only if empty
drop schema if exists private;

commit;
