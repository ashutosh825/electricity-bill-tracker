-- =============================================================================
-- STAGE A: Prepare Single Active Session Infrastructure (Zero-Lockout)
-- Target project: movbjaibtikdekitocjf (Postgres 17, Supabase Free Plan)
-- Cost: ₹0 additional subscription cost.
--
-- Leaves existing public.solar_ledgers ownership-only RLS policies untouched so
-- the current live v1.8.4 frontend continues working normally during rollout.
-- Apply Stage D (20261231_02_single_session_enforce.sql) ONLY after v1.8.5 is
-- deployed and verified on production.
-- =============================================================================

begin;

-- 1. Unexposed private schema (not listed in PostgREST exposed schemas)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 2. Single-row-per-user authoritative active session registry
--    Stores NO passwords, access tokens, refresh tokens, IPs, or personal data.
create table if not exists private.active_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id uuid not null,
  session_created_at timestamptz not null,
  activated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

revoke all on private.active_sessions from public, anon, authenticated;

-- 3. RLS helper function (InitPlan-friendly when wrapped in SELECT inside policies)
--    Requires BOTH:
--      a) JWT session_id matches private.active_sessions.session_id for auth.uid()
--      b) The session still exists and is unexpired in auth.sessions
create or replace function private.is_current_session_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.active_sessions a
    join auth.sessions s
      on s.id = a.session_id
     and s.user_id = a.user_id
    where a.user_id = (select auth.uid())
      and a.session_id = case
        when (select auth.jwt())->>'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then ((select auth.jwt())->>'session_id')::uuid
        else null
      end
      and (s.not_after is null or s.not_after > now())
  );
$$;

revoke all on function private.is_current_session_active() from public, anon;
grant execute on function private.is_current_session_active() to authenticated;

-- 4. Server-authoritative atomic session registration RPC
--    Concurrency guarantee:
--      Acquires a per-user transaction-scoped advisory lock BEFORE reading or
--      writing private.active_sessions, fully serializing simultaneous logins
--      even when NO row exists yet for the user.
--    Ordering guarantee:
--      Uses auth.sessions.created_at (server-assigned at login), never client
--      clocks or JWT iat (so token refreshes and delayed older logins can never
--      reclaim active status or replace a newer login).
create or replace function public.register_active_session()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid;
  v_created_at timestamptz;
  v_existing private.active_sessions%rowtype;
  v_found boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  begin
    v_sid := nullif(auth.jwt()->>'session_id', '')::uuid;
  exception when invalid_text_representation then
    v_sid := null;
  end;

  if v_sid is null then
    raise exception 'Verified session identifier missing from token' using errcode = '42501';
  end if;

  -- Verify session actually exists in Supabase Auth and is not expired
  select s.created_at
  into v_created_at
  from auth.sessions s
  where s.id = v_sid
    and s.user_id = v_uid
    and (s.not_after is null or s.not_after > now());

  if v_created_at is null then
    return jsonb_build_object('status', 'invalid_session', 'replaced_previous', false);
  end if;

  -- Serialize ALL concurrent registration attempts for this user,
  -- including first-time creation when no active_sessions row exists yet.
  perform pg_advisory_xact_lock(hashtextextended('ebt_active_session:' || v_uid::text, 0));

  select *
  into v_existing
  from private.active_sessions a
  where a.user_id = v_uid;

  v_found := found;

  if not v_found then
    insert into private.active_sessions (user_id, session_id, session_created_at, activated_at, updated_at)
    values (v_uid, v_sid, v_created_at, now(), now());
    return jsonb_build_object('status', 'active', 'replaced_previous', false);
  end if;

  if v_existing.session_id = v_sid then
    -- Same active session (page reload / new tab / token refresh): idempotent no-op
    return jsonb_build_object('status', 'active', 'replaced_previous', false);
  end if;

  -- Only replace if incoming session is strictly newer than the stored authoritative session
  if v_created_at > v_existing.session_created_at
     or (v_created_at = v_existing.session_created_at and v_sid > v_existing.session_id) then
    update private.active_sessions
    set session_id = v_sid,
        session_created_at = v_created_at,
        activated_at = now(),
        updated_at = now()
    where user_id = v_uid;

    -- Best-effort minimal private Realtime Broadcast signal (no tokens/PII/session IDs)
    begin
      perform realtime.send(
        jsonb_build_object('event', 'session_changed'),
        'session_changed',
        'session:' || v_uid::text,
        true
      );
    exception when others then
      null;
    end;

    return jsonb_build_object('status', 'active', 'replaced_previous', true);
  end if;

  -- Incoming session is older than the authoritative session -> reject without modifying row
  return jsonb_build_object('status', 'replaced', 'replaced_previous', false);
end;
$$;

revoke all on function public.register_active_session() from public, anon;
grant execute on function public.register_active_session() to authenticated;

-- 5. Lightweight status check RPC (returns status string only; never leaks other session IDs)
create or replace function public.check_active_session()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_sid uuid;
  v_auth_valid boolean;
  v_current_sid uuid;
begin
  if v_uid is null then
    return 'unauthenticated';
  end if;

  begin
    v_sid := nullif(auth.jwt()->>'session_id', '')::uuid;
  exception when invalid_text_representation then
    v_sid := null;
  end;

  if v_sid is null then
    return 'invalid_session';
  end if;

  select exists (
    select 1
    from auth.sessions s
    where s.id = v_sid
      and s.user_id = v_uid
      and (s.not_after is null or s.not_after > now())
  ) into v_auth_valid;

  if not v_auth_valid then
    return 'invalid_session';
  end if;

  select a.session_id
  into v_current_sid
  from private.active_sessions a
  where a.user_id = v_uid;

  if v_current_sid is null then
    return 'unregistered';
  end if;

  if v_current_sid = v_sid then
    return 'active';
  end if;

  return 'replaced';
end;
$$;

revoke all on function public.check_active_session() from public, anon;
grant execute on function public.check_active_session() to authenticated;

-- 6. Private Realtime Broadcast authorization (SELECT only — clients cannot spoof broadcasts)
drop policy if exists "Receive own session notifications" on realtime.messages;
create policy "Receive own session notifications"
  on realtime.messages
  for select
  to authenticated
  using (
    realtime.topic() = ('session:' || (select auth.uid())::text)
  );

commit;
